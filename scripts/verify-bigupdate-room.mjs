import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-room-b-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    const {loadModel}=await import('/src/engine/models.ts');await loadModel('bear');
    const {FRAMES}=await import('/@fs/'+${JSON.stringify(process.cwd().replaceAll('\\','/')+'/packages/shared/src/index.ts')});
    const gs=__gs,counts=[],frames=Object.keys(FRAMES).slice(0,3);gs.roomCentered=true;
    // Exclude progressively loading map props from the room resource measurement.
    gs.buildMap({...__MAPS.harbor_sunset,id:'custom_lifecycle_fixture',boxes:[],props:[],vaults:[],zones:[],sweepers:[],movers:[],levers:[],mechanics:[],below:'void',sky:'none'});
    for(let cycle=0;cycle<22;cycle++){
      gs.setRoom(true,'bear');
      for(const frame of frames){gs.setRoomFrame(frame);gs.render(.016);}
      gs.setRoom(false);gs.render(.016);
      counts.push({...gs.renderer.info.memory});
    }
    gs.setRoom(true,'bear');gs.render(.016);const model=Boolean(gs.room.view.model);gs.setRoom(false);
    return {counts,model};
  })()`);
  assert.equal(result.model,true);
  const stable=result.counts.slice(2),first=stable[0],last=stable.at(-1);
  assert.ok(last.geometries<=first.geometries+2,JSON.stringify(result));
  assert.ok(last.textures<=first.textures+2,JSON.stringify(result));
  assert.deepEqual(cdp.events.filter(event=>event.method==='Runtime.exceptionThrown'),[]);
  fs.writeFileSync('docs/reviews/bigupdate/b2/room-lifecycle.json',JSON.stringify(result,null,2)+'\n');
  console.log('20 room open/close + frame replacement + return to cached GLB: PASS');
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
