import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-wave2-life-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    const gs=__gs,life=gs.ambientLife;
    const ready=async()=>{for(let i=0;i<300&&!life.group.children.length;i++)await new Promise(r=>setTimeout(r,50));if(!life.group.children.length)throw new Error('No ambient actors loaded');};
    gs.buildMap(__MAPS.my_dinh_arena);await ready();
    const resources=new Set(),owned=new Map();let disposed=0;
    life.group.traverse(mesh=>{if(!mesh.isMesh)return;for(const item of [mesh.geometry,...(Array.isArray(mesh.material)?mesh.material:[mesh.material])])if(item.userData.shared&&!resources.has(item)){resources.add(item);item.addEventListener('dispose',()=>disposed++);}else if(!item.userData.shared&&!owned.has(item)){owned.set(item,0);item.addEventListener('dispose',()=>owned.set(item,owned.get(item)+1));}});
    for(let i=0;i<20;i++){gs.buildMap(__MAPS.my_dinh_arena);await ready();}
    const actorCount=life.actors.length;
    gs.buildMap(__MAPS.ben_thanh_hall);gs.buildMap(__MAPS.cam_ranh_sub);
    await new Promise(r=>setTimeout(r,1000));
    return {cycles:20,cachedResources:resources.size,disposed,ownedDisposals:[...owned.values()],actorCount,staleActors:life.group.children.length};
  })()`);
  fs.mkdirSync('docs/reviews/bigupdate/b5',{recursive:true});fs.writeFileSync('docs/reviews/bigupdate/b5/ambient-lifecycle.json',JSON.stringify(result,null,2)+'\n');
  assert.equal(result.disposed,0,'Map switches must preserve cache-owned actor geometry/materials');
  assert.ok(result.ownedDisposals.every(count=>count===1),'Each owned batch releases GPU resources exactly once');
  assert.equal(result.actorCount,9);assert.equal(result.staleActors,0,'Late loads must not populate another map');
  assert.deepEqual(cdp.events.filter(event=>event.method==='Runtime.exceptionThrown'),[]);
  console.log('Wave2 actor cache/20 switches/late load cleanup: PASS',result);
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
