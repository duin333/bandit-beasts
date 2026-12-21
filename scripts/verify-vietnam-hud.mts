import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';import {spawnIsolatedServer} from '../apps/server/test/e2e/harness';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-hud-b-'));let chrome:any,cdp:any,server:any;const results:any[]=[];
try{
  server=await spawnIsolatedServer({NO_START_AUG:'1',REPLAY_OFF:'1'});chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/?server='+encodeURIComponent(server.wsUrl)});
  for(let i=0;i<300;i++){if(await cdp.evalJs("Boolean(window.__gs&&document.body.classList.contains('ready'))").catch(()=>false))break;await delay(100);}
  for(const [width,height] of [[1280,720],[844,390]])for(const locale of ['vi','en','zh','ja','ko']){
    await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await cdp.evalJs(`document.querySelector('#langMenu [data-lang="${locale}"]').click()`);
    const result=await cdp.evalJs(`(async()=>{
      const {previewFixtures}=await import('/src/engine/preview-fixtures.ts'),{modeScoreMarkup,renderModeStatus}=await import('/src/ui/hud/mode-hud.ts');
      const ui=await import('/src/ui/ui.ts');ui.go('hud');
      const failures=[];let cases=0;
      const intersects=(a,b)=>a.width>0&&a.height>0&&b.width>0&&b.height>0&&a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
      for(const fixture of previewFixtures)for(const spectator of [false,true]){
        const snapshot=structuredClone(fixture.snapshot);
        if(snapshot.modeState.mode==='chaos_lab')snapshot.modeState.mutators=['low_gravity','double_knockback'];
        snapshot.players=Array.from({length:8},(_,index)=>({id:'p'+index,name:'Player '+index+' long name 漢字',team:index,animal:'bear',p:[0,1,0]}));
        document.getElementById('scores').innerHTML=modeScoreMarkup(snapshot);renderModeStatus(snapshot);
        document.getElementById('specHud').classList.toggle('hidden',!spectator);
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const status=document.getElementById('modeStatus'),rect=status.getBoundingClientRect();
        const obstacles=['#scores','#minimap',...(spectator?['.sp-top','.sp-side']:[])];
        for(const selector of obstacles){const node=document.querySelector(selector);if(node&&intersects(rect,node.getBoundingClientRect()))failures.push({fixture:fixture.id,spectator,obstacle:selector});}
        if(rect.top<0||rect.right>innerWidth+1||rect.bottom>innerHeight+1)failures.push({fixture:fixture.id,spectator,obstacle:'viewport'});
        if(snapshot.modeState.mode==='chaos_lab'&&![...status.querySelectorAll('.bb-mutator')].every(pill=>pill.dataset.tip&&pill.tabIndex===0))failures.push({fixture:fixture.id,obstacle:'tooltip'});
        const before=status.innerHTML;renderModeStatus(snapshot);if(before!==status.innerHTML)throw new Error('Duplicate snapshot changed HUD');cases++;
      }
      return {cases,failures};
    })()`);results.push({width,height,locale,...result});
  }
  fs.mkdirSync('docs/reviews/bigupdate/b4-hud',{recursive:true});fs.writeFileSync('docs/reviews/bigupdate/b4-hud/verification.json',JSON.stringify(results,null,2)+'\n');
  const failures=results.flatMap(result=>result.failures);assert.equal(failures.length,0,JSON.stringify(failures.slice(0,4)));assert.deepEqual(cdp.events.filter((event:any)=>event.method==='Runtime.exceptionThrown'),[]);
  console.log('HUD four modes/all phases/FFA/OBS/minimap, two viewports × five locales: PASS',results.reduce((sum,result)=>sum+result.cases,0));
}finally{cdp?.ws.close();chrome?.proc.kill();await server?.close();await delay(500);await removeDirRobust(profile);}
