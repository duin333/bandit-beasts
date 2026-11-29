import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnIsolatedServer, WsClient } from '../apps/server/test/e2e/harness.ts';
import { startStaticServer, findChrome, launchChrome, connectCdp, removeDirRobust } from './render-map-thumbs.mjs';

const out = path.resolve('docs/reviews/b1');
fs.mkdirSync(out, { recursive: true });
const srv = await spawnIsolatedServer({ NO_START_AUG: "1", SERVER_KEYPAIR: "", ENABLE_ADMIN_GRANT: "1" });
const { server, port } = await startStaticServer(path.resolve('apps/web/dist'));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-drop-e2e-'));
const clients: WsClient[] = [];
let proc: any, cdp: any;
const pause = (ms: number) => new Promise(r => setTimeout(r, ms));
async function until(expression: string, timeout = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await cdp.evalJs(expression)) return;
    await pause(25);
  }
  const state = await cdp.evalJs(`({ready:document.body.classList.contains('ready'),messages:window.__messages?.slice(-12),text:document.body.innerText.slice(-1500)})`);
  throw new Error(`Browser timed out: ${expression}; ${JSON.stringify(state)}`);
}
async function client() {
  const c = await WsClient.connect(srv.wsUrl); clients.push(c); await c.waitForMsg('welcome'); return c;
}
try {
  const host = await client();
  host.sendRaw({ t: 'create', name: 'B1Streamer', animal: 'bear', mode: 'duo', bots: true, map: 'moon_base', room: { visibility: 'public' } });
  const lobby = await host.waitForMsg('lobby');
  host.sendRaw({ t: 'hostCmd', cmd: 'overlayLink' });
  const overlay = await host.waitForMsg('overlayKey');
  host.sendRaw({ t: 'start' }); await host.waitForMsg('start');
  const chrome = await launchChrome(findChrome(), profile, { hardware: true }); proc = chrome.proc;
  cdp = await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__messages=[]; window.WebSocket = class extends WebSocket { constructor() { super(${JSON.stringify(srv.wsUrl)}); window.__testSocket=this; this.addEventListener('message', e => { if(typeof e.data==='string') window.__messages.push({msg:JSON.parse(e.data),at:Date.now()}); }); } };` });
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/overlay.html?code=${lobby.code}&key=${overlay.key}` });
  await until(`window.__messages?.some(x=>x.msg.t==='hype')`);
  const viewers: WsClient[] = [];
  for (let i = 0; i < 5; i++) {
    const c = await client(); viewers.push(c);
    c.sendRaw({ t: 'spectate', code: lobby.code, fid: `b1-browser-viewer-${i}` }); await c.waitForMsg('start');
    if (i < 4) { c.sendRaw({ t: 'cheer', team: 0 }); c.sendRaw({ t: 'specChaos', kind: 'hype' }); }
  }
  // Four helpers contribute 84 hype; primary joins (+5) then boosts (+14).
  const started = Date.now();
  viewers[4].sendRaw({ t: 'specChaos', kind: 'hype' });
  const drops = await Promise.all(viewers.map(async v => ({ message: await v.waitForMsg('streamDrop'), at: Date.now() })));
  await until(`!!document.querySelector('#stream-drop:not([hidden])')`);
  const bannerLatencyMs = Date.now() - started;
  const drop: any = drops[0].message.drop;
  for (const received of drops) {
    assert.equal((received.message.drop as any).dropId, drop.dropId);
    assert.ok(received.at - started < 500, `Spectator latency ${received.at - started}ms`);
  }
  assert.ok(bannerLatencyMs < 500, `OBS visible latency ${bannerLatencyMs}ms`);
  assert.ok(drop.expiresAt - Date.now() > 28000);
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(out, 'overlay-live-drop.png'), Buffer.from(shot.data, 'base64'));
  // Following the actual claim URL must grant a crate to this browser's fid.
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}${drop.claimUrl}` });
  await until(`window.__messages?.some(x=>x.msg.t==='streamDropClaimed')`, 25000);
  const claim = await cdp.evalJs(`window.__messages.find(x=>x.msg.t==='streamDropClaimed').msg`);
  assert.equal(claim.dropId, drop.dropId);
  await until(`window.__messages?.some(x=>x.msg.t==='invState' && x.msg.crates[${JSON.stringify(drop.crateId)}]>=1)`);
  await cdp.evalJs(`window.__testSocket.send(JSON.stringify({t:'claimStreamDrop',dropId:${JSON.stringify(drop.dropId)}}))`);
  await until(`window.__messages.some(x=>x.msg.t==='error' && x.msg.code==='ALREADY_CLAIMED')`);
  // Fill every remaining slot with distinct identities through the real WS handler.
  for (let i = 1; i < drop.totalSlots; i++) {
    const c = await client();
    c.sendRaw({ t: 'claimStreamDrop', dropId: drop.dropId, fid: `slot-viewer-${i}` });
    const accepted = await c.waitForMsg('streamDropClaimed');
    assert.equal(accepted.claimedCount, i + 1);
  }
  const overflow = await client();
  overflow.sendRaw({ t: 'claimStreamDrop', dropId: drop.dropId, fid: 'overflow-viewer' });
  assert.equal((await overflow.waitForMsg('error')).code, 'DROP_EXHAUSTED');
  const report = { scope: 'isolated real server + actual OBS browser + claim URL', spectators: viewers.length,
    spectatorLatenciesMs: drops.map(d => d.at - started), bannerLatencyMs, totalSlots: drop.totalSlots,
    checks: ['Hype trigger', 'all connected spectators', 'OBS visible under 500ms', '30s window', 'browser claim link', 'crate inventory', 'ALREADY_CLAIMED', 'DROP_EXHAUSTED'] };
  fs.writeFileSync(path.join(out, 'drop-e2e-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
} finally {
  cdp?.ws.close(); proc?.kill();
  await Promise.all(clients.map(c=>c.close()));
  await srv.close(); await new Promise<void>(resolve=>server.close(()=>resolve()));
  await removeDirRobust(profile);
}
