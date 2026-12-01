import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-palette-visual-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    const url=performance.getEntriesByType('resource').find(entry=>/\\/deps\\/three.js\\?/.test(entry.name)).name,T=await import(url),{batchPalette}=await import('/src/engine/palette-batch.ts');
    const scene=new T.Scene(),group=new T.Group();scene.add(group);group.position.x=.5;
    const camera=new T.PerspectiveCamera(40,1,.1,100);camera.position.set(10,12,23);camera.lookAt(0,4.5,0);
    scene.add(new T.HemisphereLight('#fff3db','#496386',2));const light=new T.DirectionalLight('#ffffff',2);light.position.set(3,7,5);scene.add(light);
    const sources=[];for(let row=0;row<4;row++)for(let i=0;i<4;i++){const color=['#c51234','#8fae21','#235bbf','#de8521'][i],material=row===0?new T.MeshStandardMaterial({color,roughness:.85}):row===1?new T.MeshToonMaterial({color}):row===2?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:0});if(row===3){material.name='pf-night-test-'+i;material.userData.pfNightIntensity=.3+i*.7;}const mesh=new T.Mesh(new T.BoxGeometry(1,2,1),material);mesh.position.x=i*2-3;mesh.position.y=row*3;mesh.rotation.y=i*.3;if(i===2)mesh.scale.x=-1;group.add(mesh);sources.push(mesh);}
    const renderer=__gs.renderer,target=new T.WebGLRenderTarget(256,256),prior=renderer.getRenderTarget();
    const capture=()=>{renderer.setRenderTarget(target);renderer.info.reset();renderer.render(scene,camera);const bytes=new Uint8Array(256*256*4);renderer.readRenderTargetPixels(target,0,0,256,256,bytes);return {bytes,calls:renderer.info.render.calls};};
    const setNight=on=>group.traverse(mesh=>{if(mesh.isMesh&&mesh.material.name.startsWith('pf-night-'))mesh.material.emissiveIntensity=on?mesh.material.userData.pfNightIntensity:0;});const before=capture();setNight(true);const beforeNight=capture();setNight(false);batchPalette(group);const after=capture();setNight(true);const afterNight=capture();let maxDelta=0,changed=0;for(let i=0;i<before.bytes.length;i++){const d=Math.abs(before.bytes[i]-after.bytes[i]);maxDelta=Math.max(maxDelta,d);if(d>2)changed++;}
    let nightMaxDelta=0,nightChanged=0;for(let i=0;i<beforeNight.bytes.length;i++){const d=Math.abs(beforeNight.bytes[i]-afterNight.bytes[i]);nightMaxDelta=Math.max(nightMaxDelta,d);if(d>2)nightChanged++;}renderer.setRenderTarget(prior);target.dispose();for(const mesh of sources){mesh.geometry.dispose();mesh.material.dispose();}group.traverse(mesh=>{if(mesh.isMesh){mesh.geometry.dispose();mesh.material.dispose();}});
    return {beforeCalls:before.calls,afterCalls:after.calls,maxChannelDelta:maxDelta,channelsOverTolerance:changed,nightMaxChannelDelta:nightMaxDelta,nightChannelsOverTolerance:nightChanged};
  })()`);
  fs.writeFileSync('docs/reviews/bigupdate/b5/palette-visual.json',JSON.stringify(result,null,2)+'\n');assert.equal(result.beforeCalls,16);assert.equal(result.afterCalls,4);assert.equal(result.nightChannelsOverTolerance,0);assert.equal(result.channelsOverTolerance,0);assert.deepEqual(cdp.events.filter(event=>event.method==='Runtime.exceptionThrown'),[]);console.log('Palette visual equivalence incl mirrored/transformed colors: PASS',result);
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
