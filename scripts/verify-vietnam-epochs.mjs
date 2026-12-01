import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-epochs-'));
assert.ok(profile.startsWith(path.join(os.tmpdir(),'bb-epochs-')));
let chrome,cdp;
try {
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    const {previewFixtures}=await import('/src/engine/preview-fixtures.ts');
    const gs=window.__gs, base=structuredClone(previewFixtures[0].snapshot);
    base.mechanics=[];base.fx=[];
    const snap=(round,time)=>({...base,time,modeState:{...base.modeState,round}});
    gs.reset();gs.pushSnapshot(snap(2,10));gs.pushSnapshot(snap(1,9));
    const lateRound=gs.latest.modeState.round;
    gs.pushSnapshot(snap(2,8));const lateTime=gs.latest.time;
    gs.replayPush(snap(1,3));const replayRound=gs.latest.modeState.round;
    gs.reset();gs.pushSnapshot(snap(1,0));const newMatch=gs.latest.modeState.round;
    return {lateRound,lateTime,replayRound,newMatch};
  })()`);
  fs.mkdirSync('docs/reviews/bigupdate/b1',{recursive:true});
  fs.writeFileSync('docs/reviews/bigupdate/b1/epochs.json',JSON.stringify(result,null,2));
  assert.deepEqual(result,{lateRound:2,lateTime:10,replayRound:1,newMatch:1});
  assert.deepEqual(cdp.events.filter(e=>e.method==='Runtime.exceptionThrown'),[]);
  console.log('renderer epoch / late snapshot / replay seek / new match: PASS');
} finally {cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
