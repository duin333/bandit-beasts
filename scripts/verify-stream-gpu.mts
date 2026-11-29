import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { spawnIsolatedServer, WsClient } from "../apps/server/test/e2e/harness.ts";
import { connectCdp, findChrome, launchChrome, removeDirRobust, startStaticServer } from "./render-map-thumbs.mjs";

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "bb-stream-gpu-"));
const output = path.resolve("docs/reviews/track-b/stream-gpu.json");
const report: Record<string, unknown> = { scenario: "1080p medium, eight actors, actual local match, 50 simulated small gifts in five seconds" };
let host: WsClient | undefined, server, web, browser, cdp;
try {
  server = await spawnIsolatedServer({ NO_START_AUG: "1", ENABLE_STREAM_SIMULATOR: "1", SPECTATOR_DELAY_SEC: "0" });
  web = await startStaticServer(path.resolve("apps/web/dist"));
  browser = await launchChrome(findChrome(), profile, { hardware: true });
  cdp = await connectCdp(browser.debugPort);
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.streamBenchAlerts = [];
    localStorage.setItem('bb.settings', JSON.stringify({quality:'medium',dynamicRes:false,fpsCap:0,motionBlur:false}));
    window.WebSocket = class extends WebSocket {
      constructor() { super(${JSON.stringify(server.wsUrl)}); this.addEventListener('message', e => {
        if(typeof e.data === 'string') { const m = JSON.parse(e.data); if(m.t === 'streamAlert') window.streamBenchAlerts.push(m.event); }
      }); }
    };
  ` });
  host = await WsClient.connect(server.wsUrl); await host.waitForMsg("welcome");
  host.sendRaw({ t: "create", name: "Stream GPU", animal: "bear", mode: "duo", bots: true, map: "moon_base", room: { visibility: "public", durationSec: 180 } });
  const lobby = await host.waitForMsg("lobby");
  host.sendRaw({ t: "start" }); await host.waitForMsg("start");
  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${web.port}/?watch=${lobby.code}` });
  const deadline = Date.now() + 60_000;
  while (!await cdp.evalJs(`window.__gs?.latest?.players?.length === 8 && window.__getMissingMapModels().length === 0`)) {
    if (Date.now() > deadline) throw new Error("The eight-actor match did not render");
    await delay(100);
  }
  report.renderer = await cdp.evalJs(`(() => { const gl=window.__gs.renderer.getContext(); const ext=gl.getExtension('WEBGL_debug_renderer_info'); return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL); })()`);
  assert.ok(report.renderer && !/swiftshader|software|llvmpipe|basic render|warp/i.test(String(report.renderer)), "Expected hardware WebGL");
  await delay(10_000);
  const frameSample = () => cdp!.evalJs(`new Promise(resolve => {
    const frames=[]; let start=performance.now(), last=start;
    function frame(now) {
      frames.push(now-last); last=now;
      if(now-start < 8000) { requestAnimationFrame(frame); return; }
      frames.shift(); frames.sort((a,b)=>a-b);
      resolve({fps:1000*frames.length/frames.reduce((a,b)=>a+b,0),p95Ms:frames[Math.floor(frames.length*.95)],p99Ms:frames[Math.floor(frames.length*.99)],maxMs:frames.at(-1),over33Ms:frames.filter(n=>n>33.34).length});
    }
    requestAnimationFrame(frame);
  })`);
  const baseline = await frameSample(); report.baseline = baseline;
  const sample = frameSample();
  const burstStart = performance.now();
  for (let i = 0; i < 50; i++) {
    await delay(Math.max(0, burstStart + 90 * i - performance.now()));
    host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "cheer_burst", senderName: "GPU test viewer", rawLabel: "Small Gift", eventId: `gpu-${i}`, valueUsdEst: .01 });
  }
  report.burstMs = performance.now() - burstStart;
  const burst = await sample; report.burst = burst;
  const batches: number[] = await cdp.evalJs(`window.streamBenchAlerts.filter(e=>e.simulated && e.eventId.startsWith('sim:gpu-')).map(e=>e.count)`);
  report.batches = batches;
  assert.ok(Number(report.burstMs) < 5000, "The sender must deliver all 50 gifts within five seconds");
  assert.equal(batches.reduce((sum, n) => sum + n, 0), 50, "Every gift appears in a rendered batch");
  assert.ok(batches.length < 50, "Director batches small gifts");
  assert.ok(baseline.fps >= 60 && burst.fps >= 60 && burst.p99Ms <= 33.34 && burst.fps >= baseline.fps * .95, "Gift burst must sustain 60 FPS without a material regression versus baseline");
  report.status = "passed";
} catch (error) {
  report.status = "failed"; report.error = String(error); throw error;
} finally {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
  cdp?.ws.close(); browser?.proc.kill(); await host?.close(); await server?.close();
  if (web) await new Promise<void>(resolve => web!.server.close(() => resolve()));
  await removeDirRobust(profile);
}
