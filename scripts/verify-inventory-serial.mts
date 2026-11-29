import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { ITEM_BY_ID } from "../packages/shared/src/loot.ts";
import { spawnIsolatedServer } from "../apps/server/test/e2e/harness.ts";
import { startStaticServer, findChrome, launchChrome, connectCdp, removeDirRobust } from "./render-map-thumbs.mjs";

const out = path.resolve("docs/reviews/b1/browser"); fs.mkdirSync(out, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "bb-serial-ui-"));
const web = await startStaticServer(path.resolve("apps/web/dist"));
let srv: Awaited<ReturnType<typeof spawnIsolatedServer>> | undefined;
let proc: any, cdp: any;
async function until(expression: string, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await cdp.evalJs(expression)) return;
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error(`Serial UI timed out: ${expression}`);
}
async function send(message: unknown) { await cdp.evalJs(`window.__serialSocket.send(${JSON.stringify(JSON.stringify(message))})`); }
async function screenshot(name: string) {
  const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(out, name), Buffer.from(shot.data, "base64"));
}
try {
  srv = await spawnIsolatedServer({ NO_START_AUG: "1", SERVER_KEYPAIR: "", ENABLE_ADMIN_GRANT: "1" });
  const chrome = await launchChrome(findChrome(), profile, { hardware: true }); proc = chrome.proc;
  cdp = await connectCdp(chrome.debugPort); await cdp.send("Page.enable");
  await cdp.send("Network.enable"); await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem('bb.lang','vi');window.__serialMessages=[];window.WebSocket=class extends WebSocket{constructor(){super(${JSON.stringify(srv.wsUrl)});window.__serialSocket=this;this.addEventListener('message',e=>{if(typeof e.data==='string')window.__serialMessages.push(JSON.parse(e.data));});}};` });
  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${web.port}/` });
  await until(`window.__gs && document.body.classList.contains('ready') && window.__serialMessages.some(m=>m.t==='welcome')`, 60000);
  const keypair = nacl.sign.keyPair(), pubkey = bs58.encode(keypair.publicKey);
  await send({ t: "siwsNonce" }); await until(`window.__serialMessages.some(m=>m.t==='siwsNonce')`);
  const nonce = await cdp.evalJs(`window.__serialMessages.filter(m=>m.t==='siwsNonce').at(-1)`);
  const message = nonce.message.replace("{PUBKEY}", pubkey);
  await send({ t: "siwsVerify", pubkey, message, signature: bs58.encode(nacl.sign.detached(new TextEncoder().encode(message), keypair.secretKey)) });
  await until(`window.__serialMessages.some(m=>m.t==='siwsOk')`);
  await send({ t: "adminGrant" });
  await until(`window.__serialMessages.some(m=>m.t==='invState'&&m.items.length===150)`);
  const inventory = await cdp.evalJs(`window.__serialMessages.filter(m=>m.t==='invState'&&m.items.length===150).at(-1)`);
  const item = inventory.items.find((i: any) => i.rarity === "legendary" && i.maxSupply === 50);
  assert.ok(item, "Legendary NFT items use their stricter category cap of 50");
  const serial = `Serial #${String(item.serialNo).padStart(3, "0")}/${item.maxSupply} · ${item.seasonId}`;
  await cdp.evalJs(`document.querySelector('[data-go="invScr"]').click();document.querySelector('[data-itab="items"]').click()`);
  await until(`document.querySelector('#invBody')?.textContent.includes(${JSON.stringify(serial)})`);
  await cdp.evalJs(`[...document.querySelectorAll('#invBody .inv-serial')].find(el=>el.textContent===${JSON.stringify(serial)}).scrollIntoView({block:'center'})`);
  await until(`(()=>{const img=[...document.querySelectorAll('#invBody .inv-serial')].find(el=>el.textContent===${JSON.stringify(serial)}).closest('.inv-card').querySelector('img');return img?.complete&&img.naturalWidth>0})()`);
  assert.match(await cdp.evalJs(`getComputedStyle(document.querySelector('#invBody .inv-card')).borderImageSource`), /\/assets\/ui\/frame-/);
  await screenshot("inventory-serial.png");
  if (process.argv.includes("--sockets") || process.argv.includes("--nft-probe")) {
    const { auditLootSockets } = await import("./audit-loot-sockets.mts");
    await auditLootSockets({ cdp, inventory, send, until, output: out, probe: process.argv.includes("--nft-probe") });
  }
  await send({ t: "marketList", instanceId: item.instanceId, kind: "fixed", priceLamports: ITEM_BY_ID[item.itemId].floorLamports, sellerName: "Serial UI" });
  await until(`window.__serialMessages.some(m=>m.t==='marketState'&&m.listings.length===1)`);
  await cdp.evalJs(`document.querySelector('[data-go="marketScr"]').click()`);
  await until(`document.querySelector('#marketBody')?.textContent.includes(${JSON.stringify(serial)})`);
  await until(`document.querySelector('#marketBody .inv-card img')?.naturalWidth>0`);
  assert.match(await cdp.evalJs(`getComputedStyle(document.querySelector('#marketBody .inv-card')).borderImageSource`), /\/assets\/ui\/frame-/);
  await screenshot("market-serial.png");
  const report = { scope: "real isolated server and Chrome hardware renderer; inventory and legacy listing UI only, no blockchain sale", serial,
    checks: ["actual cryptographic SIWS", "150 fixture items from explicitly enabled admin test mode", "capped serial and season in Inventory", "same immutable serial in Market listing", "existing GUI pack frames in both screens"] };
  fs.writeFileSync(path.join(out, "serial-report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
} catch (error) {
  if (cdp) {
    const images = await cdp.evalJs(`[...document.querySelectorAll('#invBody .inv-thumb img')].map(i=>({glb:i.dataset.glb,src:i.src.slice(0,100),width:i.naturalWidth,complete:i.complete}))`).catch(() => []);
    const errors = cdp.events.filter((e: any) => e.method === "Runtime.exceptionThrown" || e.method === "Network.loadingFailed" || (e.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(e.params.type)));
    const failures = cdp.events.filter((e: any) => e.method === "Network.responseReceived" && e.params.response.status >= 400).map((e: any) => ({ url: e.params.response.url, status: e.params.response.status }));
    fs.writeFileSync(path.join(out, "serial-diagnostics.json"), JSON.stringify({ images, failures, errors }, null, 2));
  }
  throw error;
} finally {
  cdp?.ws.close(); proc?.kill(); await srv?.close();
  await new Promise<void>(r => web.server.close(() => r())); await removeDirRobust(profile);
}
