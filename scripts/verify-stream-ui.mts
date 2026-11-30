import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { spawnIsolatedServer } from "../apps/server/test/e2e/harness.ts";
import { startStaticServer, findChrome, launchChrome, connectCdp, removeDirRobust } from "./render-map-thumbs.mjs";

const out = path.resolve("docs/reviews/track-b/browser"); fs.mkdirSync(out, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "bb-stream-ui-"));
const web = await startStaticServer(path.resolve("apps/web/dist"));
const srv = await spawnIsolatedServer({ NO_START_AUG: "1", PUBLIC_URL: `http://127.0.0.1:${web.port}` });
let proc: any, cdp: any;
async function until(expression: string, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await cdp.evalJs(expression)) return;
    await new Promise(r => setTimeout(r, 30));
  }
  throw new Error(`Browser timed out: ${expression}`);
}
try {
  const chrome = await launchChrome(findChrome(), profile, { hardware: true }); proc = chrome.proc;
  cdp = await connectCdp(chrome.debugPort); await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem('bb.lang','vi');window.__uiMessages=[];window.WebSocket=class extends WebSocket{constructor(){super(${JSON.stringify(srv.wsUrl)});window.__uiSocket=this;this.addEventListener('message',e=>{if(typeof e.data==='string')window.__uiMessages.push(JSON.parse(e.data));});}};` });
  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${web.port}/` });
  await until(`window.__gs && document.body.classList.contains('ready') && window.__uiMessages.some(m=>m.t==='welcome')`, 45000);
  await cdp.evalJs(`window.__uiSocket.send(JSON.stringify({t:'create',name:'UI Host',animal:'bear',bots:true,map:'moon_base'}))`);
  await until(`!!document.querySelector('#creator-open:not([hidden])')`);
  await cdp.evalJs(`document.querySelector('#creator-open').click()`);
  await until(`document.querySelector('#creator-panel')?.open`);
  const gui = await cdp.evalJs(`getComputedStyle(document.querySelector('#creator-panel')).borderImageSource`);
  assert.match(gui, /\/assets\/ui\//);
  await cdp.evalJs(`document.querySelector('[data-stream-handle="tiktok"]').value='invalid!';document.querySelector('[data-stream-connect="tiktok"]').click()`);
  await until(`window.__uiMessages.some(m=>m.t==='streamStatus'&&m.platform==='tiktok'&&m.state==='error')`);
  assert.match(await cdp.evalJs(`document.querySelector('[data-stream-state="tiktok"]').textContent`), /không hợp lệ/);
  const start = Date.now();
  await cdp.evalJs(`document.querySelector('[data-stream-test="gift"]').click()`);
  await until(`window.__uiMessages.some(m=>m.t==='streamAlert')`);
  const giftLatencyMs = Date.now() - start; assert.ok(giftLatencyMs < 1500);
  assert.equal(await cdp.evalJs(`window.__uiMessages.find(m=>m.t==='streamAlert').event.simulated`), true);
  await cdp.evalJs(`window.__uiSocket.send(JSON.stringify({t:'start'}))`);
  await until(`window.__gs?.latest?.players?.length===8`);
  await cdp.evalJs(`document.querySelector('[data-stream-test="bits"]').click()`);
  await until(`window.__uiMessages.some(m=>m.t==='crowdEvent'&&m.option==='ice_floor')`);
  // Sign SIWS in Node with an ephemeral key; no private key enters the browser or report.
  const keypair = nacl.sign.keyPair(), pubkey = bs58.encode(keypair.publicKey);
  await cdp.evalJs(`window.__uiSocket.send(JSON.stringify({t:'siwsNonce'}))`);
  await until(`window.__uiMessages.some(m=>m.t==='siwsNonce')`);
  const nonce = await cdp.evalJs(`window.__uiMessages.filter(m=>m.t==='siwsNonce').at(-1)`);
  const message = nonce.message.replace("{PUBKEY}", pubkey), signature = bs58.encode(nacl.sign.detached(new TextEncoder().encode(message), keypair.secretKey));
  await cdp.evalJs(`window.__uiSocket.send(${JSON.stringify(JSON.stringify({ t: "siwsVerify", pubkey, message, signature }))})`);
  await until(`!document.querySelector('[data-creator-register]').hidden`);
  await cdp.evalJs(`document.querySelector('#cp-creator-code').value='BROWSER_HOST';document.querySelector('[data-creator-register]').requestSubmit()`);
  await until(`!document.querySelector('[data-creator-dashboard]').hidden`);
  assert.ok((await cdp.evalJs(`document.querySelector('#cp-share-url').value`)).includes("ref=BROWSER_HOST"));
  assert.ok((await cdp.evalJs(`document.querySelector('#cp-overlay-url').value`)).includes("key="));
  const policyAt = Date.now(); await cdp.evalJs(`document.querySelector('[data-policy-toggle="paused"]').click()`);
  await until(`document.querySelector('[data-policy-toggle="paused"]').getAttribute('aria-pressed')==='true'`);
  const policyLatencyMs = Date.now() - policyAt; assert.ok(policyLatencyMs < 300);
  await cdp.evalJs(`document.querySelector('[data-policy-toggle="ttsEnabled"]').click()`);
  await until(`document.querySelector('[data-policy-toggle="ttsEnabled"]').getAttribute('aria-pressed')==='false'`);
  await cdp.evalJs(`document.querySelector('[data-policy-event="quake"]').click()`);
  await until(`document.querySelector('[data-policy-event="quake"]').getAttribute('aria-pressed')==='false'`);
  const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(out, "creator-stream-panel.png"), Buffer.from(shot.data, "base64"));
  await cdp.evalJs(`document.querySelector('[data-creator-close]').click();window.__uiSocket.send(JSON.stringify({t:'leaveRoom'}))`);
  await until(`document.querySelector('#creator-open').hidden`);
  const report = { scope: "real server + host game UI in Chrome hardware renderer", gui, giftLatencyMs, policyLatencyMs,
    checks: ["host visibility", "accessible dialog", "existing GUI asset pack", "invalid handle feedback", "Test Gift", "simulator marker", "Test Bits -> in-match effect", "real SIWS and Creator registration", "share and private OBS URLs", "pause policy round-trip <300ms", "TTS and individual event policy", "leave hides controls"] };
  fs.writeFileSync(path.join(out, "creator-panel-report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
} finally {
  cdp?.ws.close(); proc?.kill(); await srv.close();
  await new Promise<void>(r => web.server.close(() => r())); await removeDirRobust(profile);
}
