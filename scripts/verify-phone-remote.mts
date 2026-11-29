import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "node:http";
import { Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import nacl from "tweetnacl";
import { spawnIsolatedServer, WsClient } from "../apps/server/test/e2e/harness.ts";
import { startStaticServer, findChrome, launchChrome, connectCdp, removeDirRobust } from "./render-map-thumbs.mjs";
const srv = await spawnIsolatedServer({ NO_START_AUG: "1", SPECTATOR_DELAY_SEC: "0" });
const web = await startStaticServer(path.resolve("apps/web/dist"));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "bb-phone-"));
let host: WsClient | undefined, proc: any, cdp: any;
const wallet = Keypair.generate(), recipient = Keypair.generate().publicKey;
const fixture = createServer(async (req, res) => {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(Buffer.from(chunk));
  const body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
  res.setHeader("content-type", "application/json");
  if (req.url === "/sign") res.end(JSON.stringify({ signature: [...nacl.sign.detached(Uint8Array.from(body.message), wallet.secretKey)] }));
  else {
    const tx = new Transaction({ feePayer: wallet.publicKey, recentBlockhash: recipient.toBase58() }).add(SystemProgram.transfer({ fromPubkey: wallet.publicKey, toPubkey: recipient, lamports: 1 }));
    res.end(JSON.stringify({ transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64") }));
  }
});
await new Promise<void>(r => fixture.listen(0, "127.0.0.1", r));
const fixtureUrl = `http://127.0.0.1:${(fixture.address() as { port: number }).port}`;
async function until(expression: string, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) { if (await cdp.evalJs(expression)) return; await new Promise(r => setTimeout(r, 30)); }
  throw new Error(`Phone remote timed out: ${expression}`);
}
try {
  host = await WsClient.connect(srv.wsUrl); await host.waitForMsg("welcome");
  host.sendRaw({ t: "create", name: "Phone Host", animal: "bear", bots: true });
  const lobby = await host.waitForMsg("lobby"); host.sendRaw({ t: "start" }); await host.waitForMsg("start");
  const chrome = await launchChrome(findChrome(), profile); proc = chrome.proc; cdp = await connectCdp(chrome.debugPort);
  await cdp.send("Page.enable"); await cdp.send("Network.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__remoteMessages=[];window.__remoteBin=0;window.WebSocket=class extends WebSocket{constructor(...args){super(...args);window.__remoteSocket=this;this.addEventListener('message',e=>{if(typeof e.data==='string')window.__remoteMessages.push(JSON.parse(e.data));else window.__remoteBin++;});}};` });
  const url = new URL(`http://127.0.0.1:${web.port}/remote.html`); url.searchParams.set("code", String(lobby.code)); url.searchParams.set("server", srv.wsUrl);
  await cdp.send("Page.navigate", { url: url.href });
  await until(`document.querySelector('#remote-state')?.textContent.includes('Đã vào phòng')`);
  await cdp.evalJs(`document.querySelector('[data-cheer="0"]').click()`);
  await until(`Number(document.querySelector('#remote-fan')?.textContent)>=123`);
  host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "stream_drop", senderName: "Phone Donor", valueUsdEst: 5, rawLabel: "Test Drop" });
  await until(`!document.querySelector('#remote-drop')?.hidden`);
  assert.ok(await cdp.evalJs(`document.querySelector('#remote-drop-button').getBoundingClientRect().bottom<=innerHeight`), "30s drop must be visible without scrolling");
  await cdp.evalJs(`document.querySelector('#remote-drop-button').click()`);
  await until(`document.querySelector('#remote-drop-button')?.textContent.includes('Đã nhận')`);
  await new Promise(r => setTimeout(r, 700));
  assert.equal(await cdp.evalJs(`window.__remoteBin`), 0);
  assert.equal(await cdp.evalJs(`document.querySelectorAll('canvas').length`), 0);
  assert.ok(await cdp.evalJs(`document.documentElement.scrollWidth<=innerWidth`));
  assert.ok(!cdp.events.some((e: any) => e.method === "Network.requestWillBeSent" && e.params.request.url.includes(".glb")));
  const action = await cdp.evalJs(`document.querySelector('#remote-donate').dataset.action`);
  assert.equal(new URL(action).pathname, "/api/actions/donate");
  assert.equal(new URL(action).searchParams.get("code"), lobby.code);
  await cdp.evalJs(`document.querySelector('#remote-donate').click()`);
  await until(`document.querySelector('#remote-message')?.textContent.includes('Chưa cài ví')`);
  // Ephemeral test wallet signs actual SIWS. Payment transaction/receipt are fixtures: no SOL is sent.
  await cdp.evalJs(`(() => {
    const fetchReal=window.fetch.bind(window), base=${JSON.stringify(fixtureUrl)}, address=${JSON.stringify(wallet.publicKey.toBase58())}, bytes=${JSON.stringify([...wallet.publicKey.toBytes()])};
    window.fetch=(url,options)=>fetchReal(String(url).includes('/api/actions/donate')?base+'/action':url,options);
    const publicKey={toString:()=>address,toBytes:()=>new Uint8Array(bytes)};
    window.__paymentCalls=0;window.__earlyReceipt=true;
    window.phantom={solana:{publicKey,connect:async()=>({publicKey}),signMessage:async message=>({signature:new Uint8Array((await (await fetchReal(base+'/sign',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:[...message]})})).json()).signature)}),
      signAndSendTransaction:async tx=>{window.__paymentCalls++;window.__signedPayer=tx.feePayer.toBase58();window.__signedInstructions=tx.instructions.length;const signature='fixture-signature-'+window.__paymentCalls;
        if(window.__earlyReceipt)window.__remoteSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({t:'donated',sig:signature,pack:'fireworks',who:'Fixture'})}));
        await new Promise(r=>setTimeout(r,80));return {signature};}}};
  })()`);
  await cdp.evalJs(`document.querySelector('#remote-donate').click()`);
  await until(`window.__paymentCalls===1 && !document.querySelector('#remote-donate').disabled`);
  assert.equal(await cdp.evalJs(`window.__signedPayer`), wallet.publicKey.toBase58());
  assert.equal(await cdp.evalJs(`window.__signedInstructions`), 1);
  assert.ok(await cdp.evalJs(`window.__remoteMessages.some(m=>m.t==='siwsOk'&&m.pubkey===${JSON.stringify(wallet.publicKey.toBase58())})`));
  assert.ok(await cdp.evalJs(`document.querySelector('#remote-message').textContent.includes('đã xác nhận')`), "early receipt is retained until wallet returns signature");
  await cdp.evalJs(`window.__earlyReceipt=false;document.querySelector('#remote-donate').click()`);
  await until(`window.__paymentCalls===2 && document.querySelector('#remote-message').textContent.includes('đang chờ')`);
  assert.ok(await cdp.evalJs(`document.querySelector('#remote-donate').disabled`), "pending transaction prevents a second payment");
  await cdp.evalJs(`document.querySelector('#remote-donate').click()`);
  assert.equal(await cdp.evalJs(`window.__paymentCalls`), 2);
  const out = path.resolve("docs/reviews/track-b/browser"); fs.mkdirSync(out, { recursive: true });
  const screenshot = await cdp.send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(out, "phone-remote.png"), Buffer.from(screenshot.data, "base64"));
  const report = { scope: "real server + mobile viewport browser", viewport: [390, 844],
    checks: ["QR target page joins room", "cheer and fan points", "30s drop visible above fold", "actual atomic drop claim", "zero 3D snapshot packets", "no canvas or GLB downloads", "no horizontal overflow", "self-hosted Solana Action target", "missing wallet feedback", "real cryptographic SIWS with ephemeral test wallet", "fixture transaction wallet signing", "early receipt race", "pending payment prevents double submission"], paymentScope: "unsigned transaction and receipt fixtures only; no real SOL payment" };
  fs.writeFileSync(path.join(out, "phone-remote-report.json"), JSON.stringify(report, null, 2) + "\n"); console.log(JSON.stringify(report));
} finally { cdp?.ws.close(); proc?.kill(); await host?.close(); await srv.close(); await new Promise<void>(r => web.server.close(() => r())); await new Promise<void>(r => fixture.close(() => r())); await removeDirRobust(profile); }
