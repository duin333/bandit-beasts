import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';import {spawnIsolatedServer} from '../apps/server/test/e2e/harness';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-shop-b-'));let chrome:any,cdp:any,server:any;const results:any[]=[];
try{
  server=await spawnIsolatedServer({NO_START_AUG:'1',REPLAY_OFF:'1'});chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('bb.name','Shop guest');localStorage.setItem('bb.settings',JSON.stringify({quality:'low',bloom:false,ambient:false}));window.__shopSent=[];window.WebSocket=class extends WebSocket{send(data){if(typeof data==='string')window.__shopSent.push(JSON.parse(data));super.send(data)}};`});
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/?server='+encodeURIComponent(server.wsUrl)});
  for(let i=0;i<300;i++){if(await cdp.evalJs("Boolean(window.__gs&&document.body.classList.contains('ready'))").catch(()=>false))break;await delay(100);}
  for(const [width,height] of [[1280,720],[844,390]])for(const locale of ['vi','en','zh','ja','ko']){
    await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await cdp.evalJs(`document.querySelector('#langMenu [data-lang="${locale}"]').click()`);
    const result=await cdp.evalJs(`(async()=>{
      const ui=await import('/src/ui/ui.ts');ui.go('shopScr');const tabs=['beast','skin','trail','emote','frame'],states=[];
      for(const tab of tabs){document.querySelector('#shopTabs [data-tab="'+tab+'"]').click();await new Promise(resolve=>requestAnimationFrame(resolve));
        const board=document.querySelector('#shopScr .shopflow').getBoundingClientRect(),info=document.getElementById('shopBeastInfo').getBoundingClientRect(),bar=document.getElementById('globalBottomBar').getBoundingClientRect();
        const selected=document.querySelector('#shopTabs .on')?.getAttribute('data-tab');
        const style=getComputedStyle(document.querySelector('#shopScr .shopflow'));
        states.push({tab,selected,boardFits:board.left>=-1&&board.right<=innerWidth+1&&board.bottom<=bar.top+1,infoFits:info.bottom<=bar.top+1&&info.right<=innerWidth+1,boardBottom:board.bottom,infoBottom:info.bottom,barTop:bar.top,boardStyle:{height:style.height,minHeight:style.minHeight,maxHeight:style.maxHeight,top:board.top}});
      }
      document.querySelector('#shopTabs [data-tab="frame"]').click();document.querySelector('[data-use="frame:bronze"]').click();
      const freeFrame=localStorage.getItem('bb.frame')==='bronze'&&document.querySelector('[data-use="frame:bronze"]').disabled;
      const paid=document.querySelector('[data-cbuy]'),paidId=paid?.dataset.cbuy;
      if(!paid)throw new Error('Guest has no unowned paid card');paid.click();await new Promise(resolve=>setTimeout(resolve,50));
      const gated=document.getElementById('modal').classList.contains('hidden')===false;
      document.getElementById('modal').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
      const noPayment=__shopSent.every(message=>message.t!=='buyCos'&&message.t!=='buySkin');
      document.querySelector('#shopTabs [data-tab="skin"]').click();const unownedSkins=document.querySelectorAll('[data-skin] [data-conn]').length;
      const action=document.querySelector('[data-skin] button');action.textContent='123456789.123456 SOL';
      const longPriceFits=action.scrollWidth<=action.clientWidth+1&&action.getBoundingClientRect().right<=action.closest('[data-skin]').getBoundingClientRect().right+1;
      return {states,freeFrame,paidId,gated,noPayment,unownedSkins,longPriceFits};
    })()`);results.push({width,height,locale,...result});
    assert.equal(result.freeFrame,true);assert.equal(result.gated,true);assert.equal(result.noPayment,true);assert.ok(result.unownedSkins>0);assert.equal(result.longPriceFits,true,'Synthetic long price overflows');
    assert.ok(result.states.every((state:any)=>state.selected===state.tab&&state.boardFits&&state.infoFits),JSON.stringify(result.states));
  }
  assert.deepEqual(cdp.events.filter((event:any)=>event.method==='Runtime.exceptionThrown'),[]);console.log('Shop guest/owned free equip/unowned wallet gate/long price/5 tabs × 2 viewports × 5 locales: PASS');
}finally{
  fs.mkdirSync('docs/reviews/bigupdate/b4-shop',{recursive:true});fs.writeFileSync('docs/reviews/bigupdate/b4-shop/verification.json',JSON.stringify({scope:'Guest UI, real free equip and wallet gate; synthetic long label; no SOL transaction',results},null,2)+'\n');
  cdp?.ws.close();chrome?.proc.kill();await server?.close();await delay(500);await removeDirRobust(profile);
}
