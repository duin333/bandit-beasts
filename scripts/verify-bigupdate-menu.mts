import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {spawnIsolatedServer} from '../apps/server/test/e2e/harness';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-menu-b-'));
const out=path.resolve('docs/reviews/bigupdate/menu-smoke');fs.mkdirSync(out,{recursive:true});
let chrome:any,cdp:any,server:any;
const results:any[]=[];
try{
  server=await spawnIsolatedServer({BIGUPDATE_WAVE1:'1',ENABLE_ADMIN_GRANT:'1',NO_START_AUG:'1',REPLAY_OFF:'1'});
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.setItem('bb.name','B menu test');localStorage.setItem('bb.settings',JSON.stringify({quality:'low',bloom:false,ambient:false}));"});
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/?admin=1&server='+encodeURIComponent(server.wsUrl)});
  for(let i=0;i<400;i++){if(await cdp.evalJs("Boolean(window.__gs&&document.body.classList.contains('ready'))").catch(()=>false))break;await delay(100);}
  for(const [width,height] of [[1280,720],[844,390]]){
    await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    const result=await cdp.evalJs(`(async()=>{
      const ui=await import('/src/ui/ui.ts');ui.go('profileScr');
      document.querySelector('#profileTabs [data-tab="overview"]').click();
      const identity=Boolean(document.querySelector('.bb-profile-banner'));
      const status=document.querySelector('[data-profile-status]')?.dataset.online;
      const emotes=document.querySelectorAll('[data-profile-emote]').length;
      const wallet=document.querySelector('[data-bottom-wallet]')?.textContent;
      const bar=document.getElementById('globalBottomBar');const barVisible=bar&&!bar.hidden;
      document.querySelector('#profileTabs [data-tab="achievements"]').click();
      const achievementImages=[...document.querySelectorAll('.bb-achievement-thumb')];
      await Promise.all(achievementImages.map(image=>{image.loading='eager';return image.decode();}));
      const achievementsStatic=achievementImages.length>0&&achievementImages.every(image=>image.getAttribute('src').includes('/assets/previews/beast-'));
      ui.go('shopScr');const shopStatic=[];
      for(const tab of ['frame','trail','emote']){
        document.querySelector('#shopTabs [data-tab="'+tab+'"]').click();
        if(tab==='emote')document.querySelector('#skins [data-emote]').click();
        const images=[...document.querySelectorAll('#skins .bb-shop-thumb')];
        await Promise.all(images.map(image=>{image.loading='eager';return image.decode();}));
        shopStatic.push(images.length>0&&images.every(image=>image.getAttribute('src').startsWith('/assets/previews/shop-')));
      }
      const failedPreview=document.querySelector('#skins .bb-shop-thumb');failedPreview.src='/missing-shop-preview-test.png';
      for(let retry=0;retry<100&&!failedPreview.src.endsWith('/icon.svg');retry++)await new Promise(resolve=>setTimeout(resolve,20));
      const shopFallback=failedPreview.src.endsWith('/icon.svg');
      ui.go('title');document.querySelector('[data-quick]').click();
      await Promise.all([...document.querySelectorAll('.bb-mode-card img')].map(img=>img.decode()));
      const images=[...document.querySelectorAll('.bb-mode-card img')].map(img=>({src:img.getAttribute('src'),loaded:img.naturalWidth>0}));
      document.querySelector('[data-game-mode="last_stand"]').click();
      const next=document.getElementById('stepNext');next.click();
      const maps=document.querySelectorAll('[data-map]').length;
      document.querySelector('[data-none]').click();const emptyDisabled=next.disabled&&document.querySelector('[data-find]').disabled;
      document.querySelector('[data-all]').click();const selectedEnabled=!next.disabled;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const ctaBottom=next.getBoundingClientRect().bottom,barTop=bar.getBoundingClientRect().top;
      ui.go('title');
      return {identity,status,emotes,wallet,barVisible,achievementsStatic,shopStatic,shopFallback,images,maps,emptyDisabled,selectedEnabled,ctaBottom,barTop};
    })()`);
    results.push({width,height,...result});
    assert.equal(result.identity,true);assert.equal(result.status,'true');assert.ok(result.emotes>0);
    assert.equal(result.barVisible,true);assert.equal(result.images.length,4);assert.ok(result.images.every((image:any)=>image.loaded&&image.src.startsWith('/assets/previews/mode-')));
    assert.equal(result.achievementsStatic,true);assert.deepEqual(result.shopStatic,[true,true,true]);assert.equal(result.shopFallback,true);
    assert.ok(result.maps>0);assert.equal(result.emptyDisabled,true);assert.equal(result.selectedEnabled,true);
    assert.ok(result.ctaBottom<=result.barTop,JSON.stringify({overlap:result}));
    await cdp.evalJs("import('/src/ui/ui.ts').then(ui=>ui.go('play'))");
    // A smoke screenshot, not a declaration that every layout meets acceptance criteria.
    const shot=await cdp.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,`wizard-${width}x${height}.png`),Buffer.from(shot.data,'base64'));
  }
  const errors=cdp.events.filter((event:any)=>event.method==='Runtime.exceptionThrown');assert.deepEqual(errors,[]);
  console.log('profile identity / real connection / bottom bar / mode PNGs / pool controls at two viewports: PASS');
}finally{
  fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({scope:'Local browser smoke, not full B acceptance',results},null,2)+'\n');
  cdp?.ws.close();chrome?.proc.kill();await server?.close();await delay(500);await removeDirRobust(profile);
}
