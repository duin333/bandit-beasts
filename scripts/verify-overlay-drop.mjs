import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { startStaticServer, findChrome, launchChrome, connectCdp, removeDirRobust } from './render-map-thumbs.mjs';

// Browser regression with a local protocol fixture. Backend transport is tested separately.
const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'docs/reviews/b1');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-overlay-'));
const { server, port } = await startStaticServer(path.join(root, 'apps/web/dist'));
const socketServer = new WebSocketServer({ port: 0, host: '127.0.0.1' });
await new Promise(resolve => socketServer.once('listening', resolve));
let peer, cdp, proc;
socketServer.on('connection', socket => {
  socket.on('message', raw => {
    if (JSON.parse(String(raw)).t === 'overlaySub') peer = socket;
  });
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(fn, message, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await fn()) return;
    await delay(25);
  }
  throw new Error(message);
}
const drop = (id, ttl = 30000) => ({ dropId: id, crateId: 'epic_crate', rarity: 'epic', totalSlots: 10, claimedCount: 0,
  expiresAt: Date.now() + ttl, triggeredBy: '<img src=x onerror="window.injected=1">', streamerTag: 'test_streamer',
  claimUrl: `/?spectate=TEST&drop=${id}` });
const send = msg => peer.send(JSON.stringify(msg));
try {
  const chrome = await launchChrome(findChrome(), profile); proc = chrome.proc;
  cdp = await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__spoken=[];window.__utterances=[];window.__speechCancelled=0;window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak:u=>{window.__spoken.push(u.text);window.__utterances.push(u);},cancel:()=>{window.__speechCancelled++;}}});window.WebSocket = class extends WebSocket { constructor() { super('ws://127.0.0.1:${socketServer.address().port}'); } };` });
  const publicServer = `ws://127.0.0.1:${socketServer.address().port}/ws`;
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/overlay.html?code=TEST&key=fixture&server=${encodeURIComponent(publicServer)}` });
  await until(() => !!peer, 'Overlay did not subscribe');
  const started = Date.now();
  send({ t: 'streamDrop', drop: drop('first') });
  await until(() => cdp.evalJs(`!!document.querySelector('#stream-drop:not([hidden])')`), 'Stream Drop banner was not displayed');
  const latencyMs = Date.now() - started;
  assert.ok(latencyMs < 500, `Banner latency ${latencyMs}ms`);
  const state = await cdp.evalJs(`({ text: document.querySelector('#stream-drop').textContent, injected: !!window.injected, images: document.querySelectorAll('#stream-drop img').length, href: document.querySelector('#drop-link').getAttribute('href') })`);
  assert.match(state.text, /10.*suất/);
  assert.match(state.text, /test_streamer/);
  assert.equal(state.injected, false); assert.equal(state.images, 0);
  assert.match(state.href, /drop=first/);
  const gui = await cdp.evalJs(`({panel:getComputedStyle(document.querySelector('#stream-drop')).borderImageSource,button:getComputedStyle(document.querySelector('#drop-link')).borderImageSource})`);
  assert.match(gui.panel, /\/assets\/ui\/btn-grey\.png/);
  assert.match(gui.button, /\/assets\/ui\/btn-yellow\.png/);
  send({ t: 'streamDropUpdate', dropId: 'stale', claimedCount: 10, totalSlots: 10 });
  send({ t: 'streamDropUpdate', dropId: 'first', claimedCount: 3, totalSlots: 10 });
  await until(() => cdp.evalJs(`document.querySelector('#stream-drop').textContent.includes('7 suất')`), 'Slot count not updated');
  fs.mkdirSync(out, { recursive: true });
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(out, 'overlay-drop.png'), Buffer.from(shot.data, 'base64'));
  send({ t: 'streamDropUpdate', dropId: 'first', claimedCount: 10, totalSlots: 10 });
  await until(() => cdp.evalJs(`document.querySelector('#stream-drop').hidden`), 'Exhausted banner stayed visible');
  send({ t: 'streamDrop', drop: drop('expires', 600) });
  await until(() => cdp.evalJs(`!document.querySelector('#stream-drop').hidden`), 'New drop not shown');
  await until(() => cdp.evalJs(`document.querySelector('#stream-drop').hidden`), 'Expired banner stayed visible', 2000);
  send({ t: 'streamDrop', drop: { ...drop('bad-link'), claimUrl: 'javascript:window.injected=1' } });
  await until(() => cdp.evalJs(`!document.querySelector('#stream-drop').hidden`), 'Next drop not shown');
  assert.equal(await cdp.evalJs(`document.querySelector('#drop-link').hasAttribute('href')`), false);
  send({t:'chaosQueue',items:[{platform:'twitch',eventId:'pending',senderName:'<b>Queue Fan</b>',action:'trigger_event',valueUsdEst:2,rawLabel:'200 Bits',count:1,readyInSec:18}],paused:false,cooldownLeftSec:18});
  await until(()=>cdp.evalJs(`document.querySelector('#chaos-queue')?.textContent.includes('Queue Fan')`),'OBS queue did not render');
  assert.equal(await cdp.evalJs(`document.querySelectorAll('#chaos-queue b').length`),0);
  send({t:'streamVote',vote:{options:['ice_floor'],counts:[1],endsAt:Date.now()+20000}});
  await until(()=>cdp.evalJs(`!document.querySelector('#stream-vote').hidden && document.querySelector('#stream-vote').textContent.includes('!vote 1')`),'OBS chat vote did not render');
  send({t:'streamVote',vote:null});
  await until(()=>cdp.evalJs(`document.querySelector('#stream-vote').hidden`),'OBS chat vote did not close');
  await until(()=>cdp.evalJs(`document.querySelector('#remote-qr')?.src.startsWith('data:image/png')`),'QR did not render');
  const remoteUrl=await cdp.evalJs(`document.querySelector('#remote-link').href`);
  assert.ok(remoteUrl.includes('remote.html?code=TEST')&&!remoteUrl.includes('key='));
  assert.equal(new URL(remoteUrl).searchParams.get('server'),publicServer,'QR must preserve the explicit public server override');
  const alert={platform:'twitch',eventId:'speech-first',senderName:'<b>Fan</b>',action:'combo_roulette',valueUsdEst:5,rawLabel:'500 Bits',message:'<img src=x onerror=boom> hello'};
  send({t:'streamAlert',event:alert});
  send({t:'donated',who:'Fan',pack:'now',sig:alert.eventId,msg:alert.message});
  await until(()=>cdp.evalJs(`window.__spoken.length===1`),'TTS not requested');
  assert.ok(!(await cdp.evalJs(`window.__spoken[0]`)).includes('<'));
  await until(()=>cdp.evalJs(`!!document.querySelector('#feed canvas[data-alert-model]')&&document.querySelector('#feed canvas').toDataURL().length>1000`),'3D alert model not rendered',10000);
  for(let i=0;i<20;i++){send({t:'streamAlert',event:{...alert,eventId:'burst-'+i}});send({t:'donated',who:'Fan',pack:'now',sig:'burst-'+i});}
  await delay(150);
  assert.ok(await cdp.evalJs(`document.querySelector('#feed').children.length<=4`));
  await cdp.evalJs(`for(let i=0;i<10;i++)window.__utterances[i]?.onend?.()`);
  assert.ok(await cdp.evalJs(`window.__spoken.length<=5`),'TTS backlog exceeded 4 queued + 1 active');
  await cdp.evalJs(`document.querySelector('#tts-toggle').click()`);
  assert.ok(await cdp.evalJs(`window.__speechCancelled>0`));
  const afterMute=await cdp.evalJs(`window.__spoken.length`);
  send({t:'streamAlert',event:{...alert,eventId:'muted'}});await delay(100);
  assert.equal(await cdp.evalJs(`window.__spoken.length`),afterMute);
  await cdp.evalJs(`document.querySelector('#tts-toggle').click()`);
  send({t:'streamAlert',event:{...alert,eventId:'resumed-1'}});send({t:'streamAlert',event:{...alert,eventId:'resumed-2'}});
  await until(()=>cdp.evalJs(`window.__spoken.length>${afterMute}`),'TTS did not resume');
  const beforeStaleEnd=await cdp.evalJs(`window.__spoken.length`);
  await cdp.evalJs(`window.__utterances[0].onend?.()`);await delay(50);
  assert.equal(await cdp.evalJs(`window.__spoken.length`),beforeStaleEnd,'A stale cancelled speech callback started a second voice');
  send({t:'streamAlert',event:{...alert,eventId:'under-alert-minimum',senderName:'LowValueViewer',valueUsdEst:0.01}});
  send({t:'donated',who:'LowValueViewer',pack:'fireworks',sig:'under-alert-minimum'}); await delay(100);
  assert.ok(!(await cdp.evalJs(`document.querySelector('#feed').textContent`)).includes('LowValueViewer'),'Minimum alert amount applies to visible cards as well as TTS');
  const streamShot=await cdp.send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(path.join(out,'overlay-stream-v2.png'),Buffer.from(streamShot.data,'base64'));
  peer = undefined;
  await cdp.send('Page.navigate', {url:`http://127.0.0.1:${port}/overlay.html?code=TEST&key=fixture&server=${encodeURIComponent(publicServer+'?key=private-server-key')}`});
  await until(()=>!!peer,'Overlay did not subscribe after navigation');
  const secretQr=await cdp.evalJs(`document.querySelector('#remote-link').href`);
  assert.ok(!secretQr.includes('private-server-key')&&!new URL(secretQr).searchParams.has('server'),'QR must omit server URLs containing secret query parameters');
  const report = { scope: 'OBS browser UI with local WebSocket fixture; Web Speech calls intercepted', latencyMs, gui, remoteUrl, checks: ['subscribe', 'visible banner', 'existing GUI pack', 'slots', 'stale updates', 'exhaustion', 'expiry', 'escaped text', 'safe link','queue','QR public remote URL without overlay key','actual GLB 3D alert','bounded TTS requests','TTS sanitization and mute','feed cap','stale cancelled speech callback ignored','minimum alert amount filters cards and TTS','public server override retained in QR','credential query excluded from QR'] };
  fs.writeFileSync(path.join(out, 'overlay-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
} finally {
  cdp?.ws.close(); proc?.kill();
  for (const client of socketServer.clients) client.terminate();
  await new Promise(resolve => socketServer.close(resolve));
  await new Promise(resolve => server.close(resolve));
  await removeDirRobust(profile);
}
