import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';import {emptyProg} from '@bb/shared';
import {spawnIsolatedServer} from '../apps/server/test/e2e/harness';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-profile-b-'));let chrome:any,cdp:any,server:any;
try{
  server=await spawnIsolatedServer({ENABLE_ADMIN_GRANT:'1',NO_START_AUG:'1',REPLAY_OFF:'1'});
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  const progress=emptyProg(Date.now());for(const counters of [progress.d,progress.w])for(const key of Object.keys(counters))counters[key as keyof typeof counters]=999;
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    localStorage.setItem('bb.name','Profile test');localStorage.setItem('bb.prog',${JSON.stringify(JSON.stringify(progress))});
    window.__profileKeys=null;
    window.WebSocket=class extends WebSocket{constructor(...args){super(...args);this.addEventListener('message',event=>{if(typeof event.data==='string'){const message=JSON.parse(event.data);if(message.t==='invState')window.__profileKeys=message.keys;}});}};
  `});
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/?admin=1&server='+encodeURIComponent(server.wsUrl)});
  for(let i=0;i<300;i++){if(await cdp.evalJs("Boolean(window.__gs&&document.body.classList.contains('ready'))").catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    for(let retry=0;retry<100&&!window.__profileKeys;retry++)await new Promise(resolve=>setTimeout(resolve,20));
    if(!window.__profileKeys)throw new Error('No authoritative inventory message');
    const beforeKeys={...window.__profileKeys};
    document.querySelector('#hubProfile').click();document.querySelector('#profileTabs [data-tab="overview"]').click();
    for(let index=0;index<3;index++)document.querySelector('[data-pin-add]').click();
    const pins=JSON.parse(localStorage.getItem('bb.profile.pins.v1')),pinsCapped=document.querySelector('[data-pin-add]').disabled;
    document.querySelector('#profileBody [data-ptab-go="achievements"]').click();
    const claims=[],listener=event=>claims.push(event.detail);document.addEventListener('bb:questKey',listener);
    const coins=()=>JSON.parse(localStorage.getItem('bb.prog.v1')).coins;
    const weekly=document.querySelector('[data-claim^="ch:week:"]'),beforeCoins=coins();
    weekly.click();const afterWeekly=coins();weekly.click();const afterDuplicate=coins();
    document.querySelector('[data-claim^="ch:day:"]').click();
    for(let retry=0;retry<100&&(window.__profileKeys.rare!==beforeKeys.rare+1||window.__profileKeys.common!==beforeKeys.common+1);retry++)await new Promise(resolve=>setTimeout(resolve,20));
    const afterKeys={...window.__profileKeys};document.removeEventListener('bb:questKey',listener);
    document.querySelector('#profileTabs [data-tab="album"]').click();
    const moments=document.querySelector('#profileBody>section'),emptyAlbum=Boolean(moments.querySelector('p')?.textContent)&&!moments.querySelector('img');
    document.querySelector('#profileTabs [data-tab="overview"]').click();
    const pinsPersisted=document.querySelectorAll('[data-pin-remove]:not(:disabled)').length===3;
    document.querySelector('[data-profile-select-emotes]').click();
    const emoteShortcut=document.querySelector('#shopTabs [data-tab="emote"]').classList.contains('on');
    return {beforeKeys,afterKeys,weeklyDelta:afterWeekly-beforeCoins,duplicateDelta:afterDuplicate-afterWeekly,claims,pins,pinsCapped,pinsPersisted,emptyAlbum,emoteShortcut};
  })()`);
  fs.mkdirSync('docs/reviews/bigupdate/b4-profile',{recursive:true});fs.writeFileSync('docs/reviews/bigupdate/b4-profile/rewards.json',JSON.stringify(result,null,2)+'\n');
  assert.equal(result.weeklyDelta,250);assert.equal(result.duplicateDelta,0);assert.equal(result.claims.length,2);
  assert.equal(result.claims[0].rarity,'rare');assert.equal(result.claims[1].rarity,'common');
  assert.equal(result.afterKeys.rare,result.beforeKeys.rare+1);assert.equal(result.afterKeys.common,result.beforeKeys.common+1);
  assert.equal(result.pins.length,3);assert.equal(new Set(result.pins).size,3);assert.equal(result.pinsCapped,true);assert.equal(result.pinsPersisted,true);assert.equal(result.emptyAlbum,true);assert.equal(result.emoteShortcut,true);
  assert.deepEqual(cdp.events.filter((event:any)=>event.method==='Runtime.exceptionThrown'),[]);
  console.log('weekly rare/daily common keys on server / no duplicate reward / 3 pins / emote shortcut: PASS');
}finally{cdp?.ws.close();chrome?.proc.kill();await server?.close();await delay(500);await removeDirRobust(profile);}
