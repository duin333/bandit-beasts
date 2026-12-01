import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-lineup-b-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    const {LineupStage}=await import('/src/engine/lineup-stage.ts');const gs=__gs,counts=[];
    const animals=['bear','cat','dog','rabbit','panda','fox','tiger','pig'];
    const players=animals.map((animal,index)=>({id:'p'+index,animal,name:'Player '+index,team:Math.floor(index/2),ready:index%2===0,bot:false,skin:index===0?'sakura':undefined}));
    let duplicateKeepsModels=false,decorLoaded=false,modelCount=0;
    for(let cycle=0;cycle<22;cycle++){
      const stage=new LineupStage();await stage.sync(players,'p0');
      const first=stage.rows[0].view;await stage.sync(players,'p0');duplicateKeepsModels=stage.rows[0].view===first;
      stage.render(gs.renderer,.016);decorLoaded=Boolean(stage.decor)&&!stage.floor.visible;modelCount=stage.rows.filter(row=>row.view.model).length;
      stage.dispose();gs.renderer.render(gs.scene,gs.camera);counts.push({...gs.renderer.info.memory});
    }
    const abandoned=new LineupStage();abandoned.dispose();await abandoned.sync(players,'p0');await Promise.resolve();
    const lateCount=abandoned.rows.length;
    const stage=new LineupStage();await stage.sync(players,'p0');gs.renderer.info.reset();stage.render(gs.renderer,.016);
    window.__lineupForReview=stage;
    return {counts,duplicateKeepsModels,decorLoaded,modelCount,lateCount,calls:gs.renderer.info.render.calls,decorCalls:stage.decor.children.length};
  })()`);
  assert.equal(result.decorLoaded,true);assert.equal(result.modelCount,8);assert.equal(result.duplicateKeepsModels,true);assert.equal(result.lateCount,0);
  const stable=result.counts.slice(2);assert.ok(stable.at(-1).geometries<=stable[0].geometries+2,JSON.stringify(result));assert.ok(stable.at(-1).textures<=stable[0].textures+2,JSON.stringify(result));
  assert.ok(result.decorCalls<=4);assert.deepEqual(cdp.events.filter(event=>event.method==='Runtime.exceptionThrown'),[]);
  fs.mkdirSync('docs/reviews/bigupdate/b3-lineup',{recursive:true});
  fs.writeFileSync('docs/reviews/bigupdate/b3-lineup/lifecycle.json',JSON.stringify(result,null,2)+'\n');
  const shot=await cdp.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('docs/reviews/bigupdate/b3-lineup/eight-players.png',Buffer.from(shot.data,'base64'));
  await cdp.evalJs('__lineupForReview.dispose()');
  console.log('Polyfork stage / 8 GLBs / duplicate state / late dispose / 20 resource cycles: PASS');
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
