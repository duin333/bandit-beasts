import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-shadow-visual-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    const T=await import(performance.getEntriesByType('resource').find(entry=>/\\/deps\\/three.js\\?/.test(entry.name)).name),{batchStaticShadows}=await import('/src/engine/shadow-batch.ts');
    const scene=new T.Scene(),group=new T.Group(),children=[new T.Group(),new T.Group()];scene.add(group);children.forEach((child,i)=>{child.position.z=i*3;group.add(child);});scene.add(new T.AmbientLight('#ffffff',.5));
    const light=new T.DirectionalLight('#ffffff',2);light.position.set(4,8,3);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:30});scene.add(light);
    const ground=new T.Mesh(new T.PlaneGeometry(20,20),new T.MeshStandardMaterial({color:'#ffffff'}));ground.rotation.x=-Math.PI/2;ground.position.y=-1.01;ground.receiveShadow=true;scene.add(ground);
    for(const child of children)for(let i=0;i<4;i++){const mesh=new T.Mesh(new T.BoxGeometry(1,2,1),new T.MeshStandardMaterial({color:['#c51234','#8fae21','#235bbf','#de8521'][i]}));mesh.position.x=i*2-3;mesh.castShadow=true;mesh.receiveShadow=true;child.add(mesh);}
    const renderer=__gs.renderer,target=new T.WebGLRenderTarget(256,256),prior=renderer.getRenderTarget(),camera=new T.PerspectiveCamera(40,1,.1,100);camera.position.set(10,9,16);camera.lookAt(0,0,0);renderer.shadowMap.enabled=true;
    const capture=()=>{renderer.setRenderTarget(target);renderer.info.reset();renderer.render(scene,camera);const bytes=new Uint8Array(256*256*4);renderer.readRenderTargetPixels(target,0,0,256,256,bytes);return {bytes,calls:renderer.info.render.calls};};
    const before=capture();children.forEach(batchStaticShadows);const after=capture();let maxDelta=0,changed=0;for(let i=0;i<before.bytes.length;i++){const d=Math.abs(before.bytes[i]-after.bytes[i]);maxDelta=Math.max(maxDelta,d);if(d>2)changed++;}
    const proxies=[];group.traverse(child=>{if(child.name==='bb-static-shadow-batch')proxies.push(child);});const proxyInstances=proxies.map(proxy=>proxy.count);
    renderer.setRenderTarget(prior);target.dispose();scene.traverse(mesh=>{if(mesh.isMesh){mesh.userData.disposeShadowBatch?.();mesh.geometry.dispose();mesh.material.dispose();}});light.shadow.map?.dispose();
    return {beforeCalls:before.calls,afterCalls:after.calls,maxChannelDelta:maxDelta,channelsOverTolerance:changed,proxyInstances};
  })()`);
  fs.writeFileSync('docs/reviews/bigupdate/b5/shadow-visual.json',JSON.stringify(result,null,2)+'\n');assert.ok(result.afterCalls<result.beforeCalls);assert.equal(result.channelsOverTolerance,0);assert.deepEqual(result.proxyInstances,[1,1]);assert.deepEqual(cdp.events.filter(event=>event.method==='Runtime.exceptionThrown'),[]);console.log('Shadow/color pass equivalence: PASS',result);
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
