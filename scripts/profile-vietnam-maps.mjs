import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-map-profile-'));let chrome,cdp;
const output=process.argv.find(arg=>arg.startsWith('--output='))?.slice(9)??'docs/reviews/bigupdate/b5/map-profile.json';
const quality=process.argv.find(arg=>arg.startsWith('--quality='))?.slice(10)??'high';
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html?quality='+encodeURIComponent(quality)});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const filter=process.argv.find(arg=>arg.startsWith('--maps='))?.slice(7).split(',');
  const ids=(await cdp.evalJs('Object.getOwnPropertyNames(__MAPS).filter(id=>__MAPS[id].modes?.length)')).filter(id=>!filter||filter.includes(id));const results=[];const phases=JSON.parse(fs.readFileSync('docs/reviews/bigupdate/b5/authoritative-phases.json','utf8')).maps;
  for(const id of ids){
    const result=await cdp.evalJs(`(async()=>{
      const gs=__gs,def=__MAPS[${JSON.stringify(id)}];gs.reset();gs.setRoom(false);gs.setStage(false);gs.buildMap(def,def.modes[0]);
      await gs.mapAssetsReady;
      for(let i=0;i<400&&(gs.sweepViews.length<def.sweepers.length||__getMissingMapModels().length);i++)await new Promise(r=>setTimeout(r,50));
      await new Promise(r=>setTimeout(r,500));
      let postCalls=0;const originalRender=gs.renderer.render;gs.renderer.render=function(scene,camera){const before=this.info.render.calls;const result=originalRender.call(this,scene,camera);if(scene!==gs.scene)postCalls+=this.info.render.calls-before;return result;};
      gs.orbit=true;window.__cam={p:[def.half*.35,def.half*.85,def.half*1.25],l:[0,0,0]};gs.render(.016);const fullFrame=gs.renderer.info.render.calls,globalPostPassCalls=postCalls;gs.renderer.render=originalRender;
      let meshes=0;const materials=new Map();gs.mapGroup.traverse(mesh=>{if(!mesh.isMesh)return;meshes++;for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){const key=material.type;materials.set(key,(materials.get(key)??0)+1);}});
      const actors=gs.ambientLife.group.children.map(actor=>{const parts=[];actor.traverse(mesh=>{if(mesh.isMesh)parts.push({skinned:Boolean(mesh.isSkinnedMesh),bind:mesh.bindMatrix?.elements,bones:mesh.skeleton?.bones.map(bone=>bone.uuid),matrix:mesh.matrixWorld.elements,materials:(Array.isArray(mesh.material)?mesh.material:[mesh.material]).map(m=>({type:m.type,color:m.color?.getHex(),metal:m.metalness,rough:m.roughness,texture:Boolean(m.map),emissive:m.emissive?.getHex(),intensity:m.emissiveIntensity,name:m.name}))});});return {parts};});
      return {id:def.id,mapOnlyCalls:fullFrame,mapSubmissionCalls:fullFrame-globalPostPassCalls,globalPostPassCalls,triangles:gs.renderer.info.render.triangles,meshes,materialTypes:Object.fromEntries(materials),ambientActors:gs.ambientLife.group.children.length,actors,missingAmbient:gs.missingAmbientAssets,missingModels:__getMissingMapModels(),indoorBounds:def.indoorBounds??null,ceilingY:def.ceilingY??null};
    })()`);result.phases=[];for(const record of phases.filter(record=>record.map===id))for(const phase of ['warning','active','reset']){const value=await cdp.evalJs(`(async()=>{const gs=__gs;gs.buildMap(__MAPS[${JSON.stringify(id)}],${JSON.stringify(record.mode)});await gs.mapAssetsReady;gs.setArenaStates(${JSON.stringify(record[phase])});let post=0;const render=gs.renderer.render;gs.renderer.render=function(scene,camera){const before=this.info.render.calls;const result=render.call(this,scene,camera);if(scene!==gs.scene)post+=this.info.render.calls-before;return result;};gs.render(.016);const calls=gs.renderer.info.render.calls;gs.renderer.render=render;return {fullFrameCalls:calls,mapSubmissionCalls:calls-post,globalPostPassCalls:post};})()`);result.phases.push({mode:record.mode,phase,...value});}results.push(result);console.log(id,result.mapOnlyCalls,'full-frame;',Math.max(result.mapSubmissionCalls,...result.phases.map(phase=>phase.mapSubmissionCalls)),'max map submissions');
    assert.deepEqual(result.missingAmbient,[]);assert.deepEqual(result.missingModels,[]);
  }
  fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify({quality,scope:'Map-only rendered frame including shadow/post passes, no player roster',results,runtimeErrors:cdp.events.filter(event=>event.method==='Runtime.exceptionThrown')},null,2)+'\n');
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
