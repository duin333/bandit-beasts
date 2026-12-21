import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {setTimeout as delay} from 'node:timers/promises';
import {spawnIsolatedServer,connectWithSiws} from '../apps/server/test/e2e/harness';import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
let server:any;const browsers:any[]=[],authClients:any[]=[];const results:Record<string,unknown>={};
async function wait(browser:any,expression:string,label:string,seconds=20){const end=Date.now()+seconds*1000;while(Date.now()<end){if(await browser.cdp.evalJs(expression).catch(()=>false))return;await delay(100);}throw new Error('Timed out: '+label);}
async function open(pubkey:string,token:string,name:string){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-contact-ui-')),chrome=await launchChrome(findChrome(),profile,{hardware:true,fakeMedia:true}),cdp=await connectCdp(chrome.debugPort);
  const browser={profile,chrome,cdp};browsers.push(browser);await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    localStorage.setItem('bb.name',${JSON.stringify(name)});localStorage.setItem('bb.wallet',${JSON.stringify(pubkey)});localStorage.setItem('bb.token',${JSON.stringify(token)});localStorage.setItem('bb.settings',JSON.stringify({quality:'low',renderScale:.5,shadowQ:'off',water:'simple',outline:false,bloom:false,grading:false,ambient:false,dynamicRes:false,motionBlur:false}));
    window.__contactTracks=[];window.__contactPcs=[];window.__contactLobby=null;
    const acquire=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async options=>{const stream=await acquire(options);__contactTracks.push(...stream.getTracks());return stream;};
    window.RTCPeerConnection=class extends RTCPeerConnection{constructor(...args){super(...args);__contactPcs.push(this);}};
    window.WebSocket=class extends WebSocket{constructor(...args){super(...args);this.addEventListener('message',event=>{if(typeof event.data!=='string')return;const m=JSON.parse(event.data);if(m.t==='lobby')__contactLobby=m;if(m.t==='friendsState')window.__contactFriends=m;if(m.t==='siwsOk')window.__contactAuthenticated=true;});}};
  `});
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/?server='+encodeURIComponent(server.wsUrl)});await wait(browser,"Boolean(window.__contactAuthenticated&&document.body.classList.contains('ready'))",'app SIWS resume');return browser;
}
try{
  server=await spawnIsolatedServer({BIGUPDATE_WAVE1:'1',NO_START_AUG:'1',REPLAY_OFF:'1',VOICE_ICE_SERVERS:'[]'});
  const wa=await connectWithSiws(server.wsUrl),wb=await connectWithSiws(server.wsUrl);authClients.push(wa.client,wb.client);
  const a=await open(wa.pubkey,wa.token,'Voice A'),b=await open(wb.pubkey,wb.token,'Voice B');await Promise.all(authClients.map(client=>client.close()));
  assert.equal(await a.cdp.evalJs('__contactTracks.length'),0,'no microphone before opt-in');
  await a.cdp.evalJs(`document.querySelector('[data-bottom-friends]').click();document.querySelector('[data-friend-wallet]').value=${JSON.stringify(wb.pubkey)};document.querySelector('[data-friend-send]').click()`);
  await b.cdp.evalJs("document.querySelector('[data-bottom-friends]').click()");await wait(b,"Boolean(document.querySelector('[data-friend-action=friendAccept]'))",'incoming friend request');
  assert.equal(await b.cdp.evalJs("document.querySelector('.bb-friend-badge').textContent"),'1');results.requestBadge=true;
  await b.cdp.evalJs("document.querySelector('[data-friend-action=friendAccept]').click()");await wait(a,"__contactFriends.state.friends.some(friend=>friend.online)",'mutual accepted presence');results.friendConsent=true;
  results.layouts=[];await a.cdp.evalJs("document.querySelector('[data-friends-close]').click()");
  for(const [width,height] of [[1280,720],[844,390]])for(const locale of ['vi','en','zh','ja','ko']){
    await a.cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await a.cdp.evalJs(`document.querySelector('#langMenu [data-lang="${locale}"]').click();document.querySelector('[data-bottom-friends]').click()`);
    const layout=await a.cdp.evalJs(`(async()=>{await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const box=document.querySelector('[role=dialog]').getBoundingClientRect(),bar=document.getElementById('globalBottomBar');return {dialogFits:box.top>=-1&&box.bottom<=innerHeight+1&&box.left>=-1&&box.right<=innerWidth+1,barFits:bar.scrollWidth<=bar.clientWidth+1,focused:document.activeElement.hasAttribute('data-friend-wallet')};})()`);
    (results.layouts as unknown[]).push({width,height,locale,...layout});assert.equal(layout.dialogFits,true);assert.equal(layout.barFits,true);assert.equal(layout.focused,true);
    await a.cdp.evalJs("document.querySelector('[data-friends-close]').click()");
  }
  await a.cdp.evalJs("document.querySelector('[data-bottom-friends]').click()");
  await a.cdp.evalJs("document.querySelector('[data-friends-close]').click();document.querySelector('[data-quick]').click();document.querySelector('[data-game-mode=last_stand]').click();document.getElementById('stepNext').click();document.querySelector('[data-none]').click();document.querySelector('[data-map=cam_ranh_sub]').click();document.getElementById('stepNext').click()");
  await wait(a,'Boolean(__contactLobby)','create lobby');const code=await a.cdp.evalJs('__contactLobby.code');
  await b.cdp.evalJs(`(async()=>{document.querySelector('[data-friends-close]').click();const ui=await import('/src/ui/ui.ts');ui.prefillCode(${JSON.stringify(code)});document.getElementById('fJoin').click();})()`);
  await wait(b,"Boolean(document.getElementById('mOk'))",'join prompt');await b.cdp.evalJs("document.getElementById('mOk').click()");await wait(b,'Boolean(__contactLobby?.players.length===2)','second participant');
  await a.cdp.evalJs("document.querySelector('[data-bottom-mic]').click()");await b.cdp.evalJs("document.querySelector('[data-bottom-mic]').click()");
  for(const browser of [a,b])await wait(browser,"__contactPcs.some(pc=>pc.connectionState==='connected')",'WebRTC connected',30);
  const stats=async(browser:any)=>browser.cdp.evalJs(`(async()=>{let incoming=0,outgoing=0,energy=0;for(const pc of __contactPcs.filter(pc=>pc.connectionState==='connected'))for(const report of(await pc.getStats()).values()){if(report.type==='inbound-rtp'&&report.kind==='audio'){incoming+=report.bytesReceived??0;energy+=report.totalAudioEnergy??0;}if(report.type==='outbound-rtp'&&report.kind==='audio')outgoing+=report.bytesSent??0;}return {incoming,outgoing,energy,tracks:__contactTracks.filter(track=>track.readyState==='live').length};})()`);
  for(let i=0;i<100;i++){const values=await Promise.all([stats(a),stats(b)]);if(values.every(value=>value.incoming>200&&value.outgoing>200&&value.energy>0)){results.audio=values;break;}await delay(100);}
  assert.ok(results.audio,'Two-way audio RTP and energy required; a connected SDP alone is insufficient');
  await a.cdp.evalJs("document.querySelector('[data-bottom-audio]').click()");assert.equal(await a.cdp.evalJs("[...document.querySelectorAll('audio')].filter(audio=>audio.srcObject).every(audio=>audio.muted)"),true);results.masterMute=true;
  await b.cdp.evalJs("document.getElementById('btnLeave').click()");await wait(a,"__contactPcs.every(pc=>pc.connectionState==='closed')",'remote peer cleanup');
  assert.equal(await b.cdp.evalJs("__contactTracks.every(track=>track.readyState==='ended')"),true);results.leaveStopsMicrophone=true;
  await a.cdp.evalJs("document.querySelector('[data-bottom-mic]').click()");assert.equal(await a.cdp.evalJs("__contactTracks.every(track=>track.readyState==='ended')"),true);results.toggleStopsMicrophone=true;
  const errors=browsers.flatMap(browser=>browser.cdp.events.filter((event:any)=>event.method==='Runtime.exceptionThrown'));assert.deepEqual(errors,[]);results.status='passed';console.log('SIWS friends consent + two-way WebRTC audio/energy + master mute + leave/track cleanup: PASS');
}catch(error){results.status='failed';results.error=String(error);results.runtimeErrors=browsers.flatMap(browser=>browser.cdp.events.filter((event:any)=>event.method==='Runtime.exceptionThrown'));results.peers=await Promise.all(browsers.map(browser=>browser.cdp.evalJs(`({tracks:__contactTracks.map(track=>({state:track.readyState,muted:track.muted})),pcs:__contactPcs.map(pc=>({connection:pc.connectionState,ice:pc.iceConnectionState,signaling:pc.signalingState})),mic:document.querySelector('[data-bottom-mic]')?.outerHTML})`).catch(()=>null)));throw error;}
finally{fs.mkdirSync('docs/reviews/bigupdate/b4-contacts',{recursive:true});fs.writeFileSync('docs/reviews/bigupdate/b4-contacts/verification.json',JSON.stringify(results,null,2)+'\n');for(const browser of browsers){browser.cdp.ws.close();browser.chrome.proc.kill();}await Promise.all(authClients.map(client=>client.close()));await server?.close();await delay(500);for(const browser of browsers)await removeDirRobust(browser.profile);}
