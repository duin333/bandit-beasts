import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { connectCdp, findChrome, launchChrome, removeDirRobust, startStaticServer } from "./render-map-thumbs.mjs";

// node --import tsx scripts/verify-chaos-c4.mts <checkout> <web-build> <output>
const [, , checkout, build, output] = process.argv;
if (!checkout || !build || !output) throw new Error("Provide a checkout, built app and output directory");

const { spawnIsolatedServer } = await import(pathToFileURL(path.resolve(checkout, "apps/server/test/e2e/harness.ts")).href);
const web = await startStaticServer(path.resolve(build));
const server = await spawnIsolatedServer({ NO_START_AUG: "1", REPLAY_OFF: "1", SPECTATOR_DELAY_SEC: "0" });
const profiles = [
  { name: "desktop-vi", lang: "vi", width: 1440, height: 900, mobile: false, reduceMotion: false },
  { name: "landscape-en", lang: "en", width: 844, height: 390, mobile: true, reduceMotion: true },
];
const results: object[] = [];
fs.mkdirSync(output, { recursive: true });

try {
  for (const profile of profiles) {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), "bb-c4-"));
    let chrome, cdp;
    try {
      chrome = await launchChrome(findChrome(), temp, { hardware: true });
      cdp = await connectCdp(chrome.debugPort);
      await cdp.send("Page.enable");
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: profile.width, height: profile.height, deviceScaleFactor: 1, mobile: profile.mobile,
      });
      await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: profile.mobile });
      const init = [
        'localStorage.setItem("bb.lang", ' + JSON.stringify(profile.lang) + ');',
        'localStorage.setItem("bb.settings", ' + JSON.stringify(JSON.stringify({ reduceMotion: profile.reduceMotion })) + ');',
        'window.__c4 = { steps: 0, binary: 0, started: false };',
        'window.WebSocket = class extends WebSocket {',
        '  constructor() { super(' + JSON.stringify(server.wsUrl) + '); window.__c4Socket = this;',
        '    this.addEventListener("message", e => {',
        '      if (typeof e.data !== "string") window.__c4.binary++;',
        '      else if (JSON.parse(e.data).t === "start") window.__c4.started = true;',
        '    });',
        '  }',
        '  send(data) { if (typeof data === "string") { const m = JSON.parse(data); if (m.t === "inputs") window.__c4.steps += m.l.length; } super.send(data); }',
        '};',
        'window.__c4Message = m => window.__c4Socket.dispatchEvent(new MessageEvent("message", {data: JSON.stringify(m)}));',
        'window.__c4Cue = (k, slowmo) => {',
        '  const scene = window.__gs, snap = scene.latest;',
        '  window.__c4Message({...snap, fx: [{k, slowmo, p: snap.players[0].p, v: 4.5}]});',
        '};',
      ].join("\n");
      await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: init });
      await cdp.send("Page.navigate", { url: "http://127.0.0.1:" + web.port + "/" });
      const until = async (condition: string, timeout = 15000) => {
        const end = Date.now() + timeout;
        while (Date.now() < end) {
          if (await cdp!.evalJs(condition).catch(() => false)) return;
          await delay(60);
        }
        throw new Error("Timed out: " + condition);
      };
      await until('document.body.classList.contains("ready") && window.__c4Socket?.readyState === 1', 45000);
      await cdp.evalJs('window.__c4Socket.send(JSON.stringify({t:"create",name:"Chaos C4",animal:"bear",mode:"duo",map:"foam_range",bots:true}))');
      await until('!document.querySelector("#lobby").classList.contains("hidden")');
      await cdp.evalJs('window.__c4Socket.send(JSON.stringify({t:"start"}))');
      await until("window.__c4.started && window.__gs.latest?.players?.length === 8 && window.__c4.steps > 8");
      const slow = await cdp.evalJs(
        '(() => { const gs = window.__gs, now = performance.now(); const before = {...window.__c4}, snap = gs.latest.time;' +
        ' window.__c4Cue("explosion", true); const start = gs.slowMotion.startedAt;' +
        ' const duration = Number.isFinite(start) ? gs.slowMotion.remaining(start) : 0;' +
        ' const advancement = duration ? gs.slowMotion.at(start + duration) - gs.slowMotion.at(start) : null;' +
        ' return {duration, advancement, before, snap, realClock: gs.serverTime(), frameClock: now}; })()',
      );
      assert.equal(slow.duration, profile.reduceMotion ? 0 : 400);
      if (!profile.reduceMotion) assert.ok(Math.abs(slow.advancement - 140) < 0.01);
      await delay(260);
      const during = await cdp.evalJs(
        '({ ...window.__c4, snap: window.__gs.latest.time, realClock: window.__gs.serverTime() })',
      );
      assert.ok(during.steps > slow.before.steps && during.binary > slow.before.binary);
      assert.ok(during.snap > slow.snap && during.realClock > slow.realClock);
      await until("performance.now() - window.__gs.slowMotion.at(performance.now()) < 1");
      const result = await cdp.evalJs(
        '(() => { window.__c4Cue("photo_finish", true); const gs = window.__gs;' +
        ' const remaining = gs.photoFinishRemaining();' +
        ' window.__c4Message({t:"end",winner:0,banks:[3,0,0,0],seedReveal:"audit:seed",awards:[' +
        ' {id:"bowlingHits",playerName:"Chaos C4",count:3},' +
        ' {id:"ringOuts",playerName:"<b>Audit Rival</b>",count:2},' +
        ' {id:"bombsPassed",playerName:"Chaos C4",count:1}]});' +
        ' return {remaining, hidden:document.querySelector("#end").classList.contains("hidden")}; })()',
      );
      assert.equal(result.hidden, !profile.reduceMotion);
      assert.ok(profile.reduceMotion ? result.remaining === 0 : result.remaining > 350);
      await until('document.querySelector("#end:not(.hidden) #funAwards:not(.hidden)")?.querySelectorAll("li").length === 3');
      const awards = await cdp.evalJs(
        'Array.from(document.querySelectorAll("#funAwards li"), li => ({ title: li.querySelector("b").textContent.trim(),' +
        ' player: li.querySelector(":scope > span").textContent, count: +li.querySelector("strong").textContent,' +
        ' icon: getComputedStyle(li.querySelector(".ic")).maskImage }))',
      );
      assert.equal(awards[0].title, profile.lang === "vi" ? "Cú Strike Bowling" : "Bowling Strike");
      assert.equal(awards[1].player, "<b>Audit Rival</b>");
      assert.deepEqual(awards.map((entry: {count: number}) => entry.count), [3, 2, 1]);
      assert.ok(awards.every((entry: {icon: string}) => entry.icon.includes("/assets/icons/")));
      await cdp.evalJs('document.querySelector("#funAwards").scrollIntoView({ block: "center" })');
      await until('Array.from(document.querySelectorAll("#funAwards li")).every(li => {const r=li.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})');
      await until('document.querySelector("#toasts").childElementCount === 0');
      const screenshot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 82 });
      fs.writeFileSync(path.join(output, profile.name + ".jpg"), Buffer.from(screenshot.data, "base64"));
      const renderer = await cdp.evalJs(
        '(() => { const gl = document.querySelector("#game").getContext("webgl2");' +
        ' const ext = gl?.getExtension("WEBGL_debug_renderer_info"); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null; })()',
      );
      results.push({
        ...profile, renderer, visualDurationMs: slow.duration, visualTimeAdvancedMs: slow.advancement,
        networkInputSteps: during.steps - slow.before.steps, binaryPackets: during.binary - slow.before.binary,
        photoFinishRemainingMs: result.remaining, awards,
      });
    } finally {
      cdp?.ws.close();
      chrome?.proc.kill();
      if (path.dirname(path.resolve(temp)) === path.resolve(os.tmpdir())) await removeDirRobust(temp);
    }
  }
  fs.writeFileSync(path.join(output, "report.json"), JSON.stringify(results, null, 2) + "\n");
  console.log(JSON.stringify(results, null, 2));
} finally {
  await server.close();
  await new Promise<void>(resolve => web.server.close(() => resolve()));
}
