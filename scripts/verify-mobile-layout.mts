import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import { AUGMENTS, EVENTS } from "@bb/shared";
import { RAW } from "../apps/web/src/i18n/i18n-dict";
import { MOBILE_EVENT_HINTS } from "../apps/web/src/i18n/mobile-copy";
import { spawnIsolatedServer } from "../apps/server/test/e2e/harness";
import { connectCdp, findChrome, launchChrome, removeDirRobust, startStaticServer } from "./render-map-thumbs.mjs";

// node --import tsx scripts/verify-mobile-layout.mts apps/web/dist docs/reviews/mobile-feedback/before
const [build, output, mode] = process.argv.slice(2);
assert.ok(build && output, "Pass the built web app and output directory");
const verify = mode === "--verify";
const lobbyOnly = mode === "--lobby";
const tutorialOnly = mode === "--tutorial";
const homeOnly = mode === "--home";
const homeReconnect = mode === "--home-reconnect";
const coreStress = mode === "--core-stress";
const expiredResume = mode === "--resume-expired";
const copyAudit = process.env.BB_MOBILE_COPY_AUDIT === "1" || coreStress;
const profiles = (copyAudit ? ["vi", "en", "zh", "ja", "ko"].map((lang, i) => ({
  name: `copy-${lang}`, width: coreStress || i === 0 ? 568 : 844, height: coreStress || i === 0 ? 320 : 390,
  mobile: true, lang, uiScale: 1.4, touchScale: 1.5,
})) : [
  { name: "compact-vi", width: 568, height: 320, mobile: true, lang: "vi", uiScale: 1, touchScale: 1 },
  { name: "landscape-en", width: 844, height: 390, mobile: true, lang: "en", uiScale: 1.4, touchScale: 1.5 },
  { name: "wide-vi", width: 932, height: 430, mobile: true, lang: "vi", uiScale: 1, touchScale: 1 },
  { name: "desktop-en", width: 1440, height: 900, mobile: false, lang: "en", uiScale: 1, touchScale: 1 },
]).filter(profile => !process.env.BB_MOBILE_LAYOUT_PROFILE || profile.name === process.env.BB_MOBILE_LAYOUT_PROFILE);
assert.ok(profiles.length, "No matching QA profile");
const web = await startStaticServer(path.resolve(build));
const server = await spawnIsolatedServer({ NO_START_AUG: "1", SPECTATOR_DELAY_SEC: "0" });
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "bb-mobile-layout-"));
const reports: object[] = [];
const bundle = fs.readFileSync(path.join(build, "index.html"), "utf8").match(/src="\/assets\/(main-[^"]+\.js)"/)?.[1];
const replayHeader = Buffer.from(JSON.stringify({ mapId: "foam_range", night: false }));
const replayPrefix = Buffer.from([0x42, 0x42, 0x52, 0x31, 0, 0, 0, 0]);
replayPrefix.writeUInt32LE(replayHeader.length, 4);
const replayFixture = Array.from(gzipSync(Buffer.concat([replayPrefix, replayHeader])));
const locales = ["vi", "en", "zh", "ja", "ko"];
const translations = new Map(RAW.split("\n").map(row => row.split(" | ").map(value => value.trim())).map(row => [row[0], row]));
const ROOM_NAME = "WWWWWWWWWWWWWWWWWWWWWWWW";
type Bounds = { x: number; y: number; width: number; height: number; hit: boolean; opacity: string; visibility: string };
type Scene = { file: string; bounds: Record<string, Bounds>; assets: Record<string, boolean>; width: number; height: number; toasts: number };
function inside(scene: Scene, selector: string, left = 0, right = 0, bottom = 0) {
  const r = scene.bounds[selector];
  assert.ok(r && r.x >= left && r.y >= 0 && r.x + r.width <= scene.width - right &&
    r.y + r.height <= scene.height - bottom, `${scene.file} ${selector} outside viewport`);
  return r;
}
function disjoint(scene: Scene, first: string, second: string) {
  const a = scene.bounds[first], b = scene.bounds[second];
  if (!a || !b || a.opacity === "0" || b.opacity === "0" || a.visibility === "hidden" || b.visibility === "hidden") return;
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  assert.ok(width < 1 || height < 1, `${scene.file}: ${first} overlaps ${second} by ${width}×${height}`);
}
let chrome, cdp;
try {
  fs.mkdirSync(output, { recursive: true });
  chrome = await launchChrome(findChrome(), temp, {
    hardware: process.env.BB_MOBILE_LAYOUT_GPU === "1" || process.env.BB_CHROME_NO_SANDBOX !== "1",
    noSandbox: process.env.BB_CHROME_NO_SANDBOX === "1",
  });
  cdp = await connectCdp(chrome.debugPort);
  const browser = cdp;
  await browser.send("Page.enable");
  await browser.send("Runtime.enable");
  const until = async (condition: string, timeout = 50000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (await browser.evalJs(condition).catch(() => false)) return;
      await delay(80);
    }
    const exceptions = browser.events.filter(e => e.method === "Runtime.exceptionThrown").slice(-5)
      .map(e => e.params.exceptionDetails.exception?.description ?? e.params.exceptionDetails.text);
    const state = await browser.evalJs("({ ready: document.body?.className, online: navigator.onLine, audit: window.audit })").catch(() => null);
    throw new Error(`Timed out: ${condition}\n${JSON.stringify({ exceptions, state })}`);
  };
  for (const profile of profiles) {
    const expected = (source: string, lang = profile.lang) => {
      const value = translations.get(source)?.[locales.indexOf(lang)];
      assert.ok(value, `Missing ${lang} translation for ${source}`);
      return value;
    };
    await browser.send("Emulation.setDeviceMetricsOverride", {
      width: profile.width, height: profile.height, deviceScaleFactor: 1, mobile: profile.mobile,
    });
    await browser.send("Emulation.setTouchEmulationEnabled", { enabled: profile.mobile });
    const init = await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      sessionStorage.removeItem("bb.resume");
      localStorage.setItem("bb.lang", ${JSON.stringify(profile.lang)});
      localStorage.setItem("bb.name", "Mobile QA");
      localStorage.setItem("bb.settings", ${JSON.stringify(JSON.stringify({
        uiScale: profile.uiScale, touchScale: profile.touchScale, reduceMotion: true,
        quality: "low", fpsCap: 20, thermal: true,
      }))});
      window.audit = { sockets: 0, trace: [], inputBatches: 0 };
      window.WebSocket = class extends WebSocket {
        constructor() {
          super(${JSON.stringify(server.wsUrl)});
          audit.sockets++;
          auditSocket = this;
          this.addEventListener("close", e => audit.trace.push({ type: "close", code: e.code }));
          this.addEventListener("message", e => {
            if (typeof e.data !== "string") return;
            const m = JSON.parse(e.data);
            if (["welcome", "start", "resumed", "resumeToken", "error"].includes(m.t)) {
              audit.trace.push({ type: m.t, id: m.id, code: m.t === "error" ? m.code : undefined });
            }
          });
        }
        send(data) {
          if (typeof data === "string") {
            const m = JSON.parse(data);
            if (m.t === "inputs") audit.inputBatches++;
            if (m.t === "resume") audit.trace.push({ type: "resume" });
          }
          super.send(data);
        }
      };
      window.auditSocket = null;
      window.auditMessage = m => auditSocket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(m) }));
    ` });
    await browser.send("Page.navigate", { url: `http://127.0.0.1:${web.port}/?server=${encodeURIComponent(server.wsUrl)}` });
    await until('document.body?.classList.contains("ready") && window.audit?.trace.some(x => x.type === "welcome")');
    await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: init.identifier });
    const capture = async (scene: string, selectors: string[]): Promise<Scene> => {
      const measures = await browser.evalJs(`(async () => {
        await document.fonts.ready;
        const bounds = {};
        const sources = new Set();
        for (const selector of ${JSON.stringify(selectors)}) {
          const el = document.querySelector(selector);
          if (!el || !el.getClientRects().length) continue;
          const {x, y, width, height} = el.getBoundingClientRect();
          const style = getComputedStyle(el), hit = document.elementFromPoint(x + width / 2, y + height / 2);
          bounds[selector] = { x, y, width, height, hit: el.contains(hit), scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight, opacity: style.opacity, visibility: style.visibility, frame: style.borderImageSource };
          const images = [style.borderImageSource, ...Array.from(el.querySelectorAll(".ic"), icon => getComputedStyle(icon).maskImage)];
          for (const source of images) {
            const url = source.match(/url\\("([^"]+)"\\)/)?.[1];
            if (url && /\\/assets\\/(ui|icons)\\//.test(url)) sources.add(url);
          }
        }
        return { bounds, width: innerWidth, height: innerHeight,
          sources: Array.from(sources),
          toasts: document.querySelector("#toasts").childElementCount };
      })()`);
      const shot = await browser.send("Page.captureScreenshot", { format: "jpeg", quality: 86 });
      const file = `${profile.name}-${scene}.jpg`;
      fs.writeFileSync(path.join(output, file), Buffer.from(shot.data, "base64"));
      const { sources, ...geometry } = measures;
      const assets = Object.fromEntries(await Promise.all((sources as string[]).map(async url => [
        new URL(url).pathname, await fetch(url, { method: "HEAD" }).then(r => r.ok, () => false),
      ])));
      return { file, ...geometry, assets };
    };
    const send = (message: object) => browser.evalJs(`window.auditSocket.send(${JSON.stringify(JSON.stringify(message))})`);
    const inject = (message: object) => browser.evalJs(`window.auditMessage(${JSON.stringify(message)})`);
    const scenes: Record<string, Scene> = {};
    if (homeReconnect) {
      await browser.evalJs(`(() => {
        Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
        window.auditSocket.close(4000);
      })()`);
      await until('document.querySelector("#title:not(.hidden) .logo") && document.querySelector("#connectionStatus:not(.hidden)")');
      scenes.homeReconnect = await capture("home-reconnect", ["#connectionStatus", ".hub-brand .logo", ".hub-top", ".hub-bottom"]);
      reports.push({ ...profile, bundle, scenes });
      fs.writeFileSync(path.join(output, "home-reconnect-report.json"), JSON.stringify(reports, null, 2) + "\n");
      inside(scenes.homeReconnect, "#connectionStatus");
      for (const selector of [".hub-brand .logo", ".hub-top", ".hub-bottom"]) {
        disjoint(scenes.homeReconnect, "#connectionStatus", selector);
      }
      assert.equal(await browser.evalJs('document.querySelector("#connectionText").textContent.trim()'), expected("Đang kết nối lại…"));
      continue;
    }
    if (copyAudit && (verify || homeOnly)) {
      await browser.evalJs('window.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true }))');
      await until('!document.querySelector("#pwaBanner").classList.contains("hidden")');
      await delay(1000);
      scenes.homeInstall = await capture("home-install", ["#pwaBanner", "#titleMenu", ".hub-left-dock"]);
      if (verify) {
        inside(scenes.homeInstall, "#titleMenu");
        inside(scenes.homeInstall, "#pwaBanner");
        disjoint(scenes.homeInstall, "#pwaBanner", "#titleMenu");
        disjoint(scenes.homeInstall, "#pwaBanner", ".hub-left-dock");
        assert.equal(await browser.evalJs('document.querySelector("#pwaBanner span").textContent.trim()'), expected("Cài Bandit Beasts"));
      }
      if (homeOnly) {
        reports.push({ ...profile, bundle, scenes });
        fs.writeFileSync(path.join(output, "home-report.json"), JSON.stringify(reports, null, 2) + "\n");
        continue;
      }
    }
    if (tutorialOnly) {
      await browser.evalJs('document.querySelector("[data-practice]").click()');
      await until('document.querySelector("#tutor:not(.hidden) .tut-now")');
      scenes.tutorial = await capture("tutorial", ["#tutor", "#timer", "#carry", "#stick", "#hudSet", "#minimap"]);
      inside(scenes.tutorial, "#tutor");
      disjoint(scenes.tutorial, "#tutor", "#stick");
      disjoint(scenes.tutorial, "#tutor", "#carry");
      reports.push({ ...profile, bundle, scenes });
      fs.writeFileSync(path.join(output, "tutorial-report.json"), JSON.stringify(reports, null, 2) + "\n");
      continue;
    }
    await send({ t: "create", name: "Mobile QA", animal: "bear", mode: "duo", map: "foam_range", bots: true,
      room: copyAudit ? { name: ROOM_NAME } : undefined });
    await until('!document.querySelector("#lobby").classList.contains("hidden")');
    scenes.lobby = await capture("lobby", ["#btnLeave", "#lbStudio", "#creator-open", "#lobby .flow", "#btnStart", "#lobbyName", "#lobbyCode", "#lobby .flow-title"]);
    if (lobbyOnly) {
      reports.push({ ...profile, bundle, scenes });
      fs.writeFileSync(path.join(output, "lobby-report.json"), JSON.stringify(reports, null, 2) + "\n");
      continue;
    }
    await send({ t: "start" });
    await until('window.audit.inputBatches > 5 && document.querySelectorAll(".score").length > 1');

    if (expiredResume) {
      await browser.evalJs(`(() => {
        Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
        window.auditSocket.close(4000);
      })()`);
      await until('window.audit.trace.some(event => event.type === "close")');
      await delay(31_000);
      assert.equal(await browser.evalJs("window.audit.sockets"), 1, "no retry while offline");
      await browser.evalJs('delete navigator.onLine; window.dispatchEvent(new Event("online"))');
      await until('window.audit.trace.some(event => event.code === "RESUME_FAILED") && !document.querySelector("#title").classList.contains("hidden")');
      const trace = await browser.evalJs("window.audit");
      assert.equal(trace.sockets, 2);
      assert.equal(trace.trace.filter((event: { code?: string }) => event.code === "RESUME_FAILED").length, 1);
      scenes.expired = await capture("resume-expired", ["#titleMenu", "#toasts", "#connectionStatus"]);
      assert.equal(scenes.expired.bounds["#connectionStatus"], undefined, "reconnect status clears when resume expires");
      reports.push({ ...profile, bundle, trace, scenes });
      fs.writeFileSync(path.join(output, "resume-expired-report.json"), JSON.stringify(reports, null, 2) + "\n");
      continue;
    }

    if (coreStress) {
      for (const tier of ["map", "silver", "gold", "diamond"] as const) {
        const size = (card: typeof AUGMENTS[number]) => expected(card.desc).length + expected(card.name).length;
        const cards = AUGMENTS.filter(card => card.tier === tier).sort((a, b) => size(b) - size(a)).slice(0, 3);
        await inject({ t: "augVote", cards, phase: 1, endsAt: 90, tier, tally: {} });
        await until('Number(getComputedStyle(document.querySelector("#vote .vpanel")).opacity) >= 0.99');
        const scene = await capture(`core-stress-${tier}`, ["#vote .vpanel", "#vote .vcard:first-child", "#vote .vcard:last-child"]);
        assert.ok(inside(scene, "#vote .vcard:first-child").hit && inside(scene, "#vote .vcard:last-child").hit, scene.file);
        const text = await browser.evalJs(`Array.from(document.querySelectorAll("#vote .vcard"), card => {
          const name = card.querySelector(".vc-title"), desc = card.querySelector(".desc"), footer = card.querySelector(".vc-foot");
          return { name: name.textContent.trim(), desc: desc.textContent.trim(),
            overflow: [name, desc].some(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1),
            overlapsFooter: desc.getBoundingClientRect().bottom > footer.getBoundingClientRect().top + 1 };
        })`);
        assert.deepEqual(text, cards.map(card => ({ name: expected(card.name), desc: expected(card.desc), overflow: false, overlapsFooter: false })));
        scenes[tier] = scene;
      }
      reports.push({ ...profile, bundle, scenes });
      fs.writeFileSync(path.join(output, "core-stress-report.json"), JSON.stringify(reports, null, 2) + "\n");
      console.log(profile.name, "long copy fits in all four tiers");
      continue;
    }

    const hud = ["#timer", "#scores", "#minimap", "#hudSet", "#carry", "#effects", "#chat", "#stick", ".tb[data-k=punch]",
      ".tb[data-k=interact]", ".tb[data-k=jump]", ".tb[data-k=grab]", ".tb[data-k=dive]",
      "#skillBtn", "#creator-open", "#tbChat", "#tbPing", "#tbQc", "#tbEmote", "#toasts", "#connectionStatus"];
    const burst = Array.from({ length: 5 }, () => [
      { t: "chat", from: "fixture", team: 0, name: "Mobile QA", text: "Giữ góc trái, mình mang kho báu về két." },
      { t: "toast", kind: "info", msg: "Gom xu → mang về két. Giữ E ở két địch để cướp!" },
    ]).flat().concat({ t: "toast", kind: "warn", msg: `Sự kiện: ${EVENTS.low_grav.name}!` });
    await browser.evalJs(`${JSON.stringify(burst)}.forEach(window.auditMessage)`);
    await until('getComputedStyle(document.querySelector("#chat")).opacity > 0.9', 5000);
    scenes.hud = await capture("hud", hud);
    if (profile.mobile) {
      await browser.evalJs('document.querySelector("#tbQc").dispatchEvent(new Event("touchstart", { cancelable: true }))');
      const replies = Array.from({ length: 8 }, (_, i) => `#qcWheel button:nth-of-type(${i + 1})`);
      scenes.quickChat = await capture("quick-chat", [...hud, "#qcWheel", ...replies]);
      if (verify) {
        for (const reply of replies) assert.ok(inside(scenes.quickChat, reply).hit, `Quick reply covered: ${reply}`);
        disjoint(scenes.quickChat, "#qcWheel", "#toasts");
      }
      await browser.evalJs('document.querySelector("#tbQc").dispatchEvent(new Event("touchstart", { cancelable: true }))');
    }
    const eventOptions = ["low_grav", "fog", "turbo_rush"] as const;
    await inject({ t: "eventVote", options: eventOptions, endsAt: 22, matchId: "fixture", window: "fixture", round: 1 });
    scenes.vote = await capture("vote", [...hud, "#eventVote", "#eventVote .evcard:last-child"]);
    if (verify && copyAudit) {
      const options = await browser.evalJs('Array.from(document.querySelectorAll("#eventVote .evcard"), row => [row.querySelector("b").textContent, row.querySelector(".small").textContent])');
      assert.deepEqual(options, eventOptions.map(id => [expected(EVENTS[id].name), expected(MOBILE_EVENT_HINTS[id])]));
    }
    await inject({ t: "eventResult", option: "low_grav", tally: {} });
    if ((verify || copyAudit) && profile.mobile) {
      const cards = AUGMENTS.filter(card => card.tier === "map").slice(0, 3);
      await inject({ t: "augVote", cards, phase: 1, endsAt: 60, tier: "map", tally: {} });
      await until('Number(getComputedStyle(document.querySelector("#vote .vpanel")).opacity) >= 0.99');
      scenes.coreVote = await capture("core-vote", ["#vote .vpanel", "#vote .vcard:first-child", "#vote .vcard:last-child"]);
      if (copyAudit) {
        await browser.evalJs('document.querySelector("#vote .vcard").click()');
        await until('document.querySelector("#vote .vcard.on") && Number(getComputedStyle(document.querySelector("#vote .vpanel")).opacity) >= 0.99');
        scenes.corePicked = await capture("core-picked", ["#vote .vpanel", "#vote .vcard.on", "#vote .vcard.on .vc-title", "#vote .vcard.on .desc"]);
        if (verify) {
          const copy = await browser.evalJs(`Array.from(document.querySelectorAll("#vote .vcard"), card => {
            const title = card.querySelector(".vc-title"), desc = card.querySelector(".desc");
            return { title: title.textContent.trim(), desc: desc.textContent.trim(),
              overflow: [title, desc].some(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) };
          })`);
          assert.deepEqual(copy, cards.map(card => ({ title: expected(card.name), desc: expected(card.desc), overflow: false })));
          const panel = scenes.corePicked.bounds["#vote .vpanel"];
          const card = scenes.corePicked.bounds["#vote .vcard.on"];
          assert.ok(panel.width < profile.width * .85 && card.height > card.width * 1.25, "Core cards must stay portrait");
          const alternate = profile.lang === "vi" ? "en" : "vi";
          for (const lang of [alternate, profile.lang]) {
            await browser.evalJs(`document.querySelector('#langMenu [data-lang="${lang}"]').click()`);
            assert.equal(await browser.evalJs('document.querySelector("#vote .vcard.on .vc-title").textContent.trim()'), expected(cards[0].name, lang));
          }
        }
      }
      await inject({ t: "augResult", teamPicks: [], mapPick: null });
    }
    const setSafeArea = (left: number, right: number, bottom: number) =>
      browser.evalJs(`(async () => {
        document.body.style.setProperty("--mobile-safe-left", "${left}px");
        document.body.style.setProperty("--mobile-safe-right", "${right}px");
        document.body.style.setProperty("--mobile-safe-bottom", "${bottom}px");
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      })()`);
    if (verify && profile.name === "landscape-en") {
      await setSafeArea(44, 0, 20);
      scenes.hudSafeLeft = await capture("hud-safe-left", hud);
      await setSafeArea(0, 44, 20);
      scenes.hudSafeRight = await capture("hud-safe-right", hud);
      await setSafeArea(0, 0, 0);
      const resize = (width: number, height: number) => browser.send("Emulation.setDeviceMetricsOverride", {
        width, height, deviceScaleFactor: 1, mobile: true,
      });
      await resize(profile.height, profile.width);
      await until('getComputedStyle(document.querySelector("#rotateHint")).display !== "none"');
      scenes.portrait = await capture("portrait", ["#rotateHint"]);
      await resize(profile.width, profile.height);
      await until('getComputedStyle(document.querySelector("#rotateHint")).display === "none"');
    }

    await browser.evalJs('window.dispatchEvent(new Event("online")); window.dispatchEvent(new Event("online"));');
    await browser.evalJs('window.auditSocket.close(4000)');
    await delay(1050);
    scenes.disconnect = await capture("disconnect", hud);
    await until('window.audit.sockets > 1 && auditSocket.readyState === 1');
    await delay(350);
    if (verify) {
      await until('window.audit.trace.some(x => x.type === "resumed")').catch(async error => {
        console.error(await browser.evalJs("window.audit"));
        throw error;
      });
      const batches = await browser.evalJs("window.audit.inputBatches");
      await until("window.audit.inputBatches > " + (batches + 3));
    }
    const trace = await browser.evalJs("window.audit");

    const result = ["#end .flow", "#endTitle", "#endBanks", "#endBody", "#funAwards", "#endSeed", "#btnReplay", "#btnAgain", "#pwaBanner", "#creator-open"];
    await inject({ t: "end", winner: 0, banks: [25, 13, 4, 0], seedReveal: "mobile-qa", replayId: "fixture", awards: [
      { id: "bowlingHits", playerName: "Mobile QA Team With A Long Name", count: 3 },
      { id: "ringOuts", playerName: "Mobile QA Team With A Long Name", count: 2 },
      { id: "bombsPassed", playerName: "Mobile QA Team With A Long Name", count: 1 },
    ] });
    await until('!document.querySelector("#end").classList.contains("hidden") && document.querySelector("#endSeed").textContent.length > 0');
    scenes.result = await capture("result", result);
    await inject({ t: "mapVote", auto: true, options: [], tally: {}, endsAt: 60 });
    await browser.evalJs('void document.querySelector("#mapVote").scrollIntoView({ block: "end" })');
    scenes.resultScrolled = await capture("result-scrolled", [...result, "#mapVote"]);
    if (verify && copyAudit) {
      disjoint(scenes.lobby, "#lobbyName", "#lobbyCode");
      disjoint(scenes.lobby, "#lobbyName", "#lobby .flow-title");
      assert.equal(await browser.evalJs('document.querySelector("#btnAgain").textContent.trim()'), expected("Về trang chủ"));
      assert.equal(await browser.evalJs('document.querySelector("#endVerification summary").textContent.trim()'), expected("Kiểm tra kết quả"));
      assert.ok(await browser.evalJs('!document.querySelector("#endVerification").open'));
      await browser.evalJs('document.querySelector("#endVerification summary").click(); document.querySelector("#endSeed").scrollIntoView({ block: "end" })');
      assert.equal(await browser.evalJs('document.querySelector("#endSeed span").textContent.trim()'), expected("Mã xác minh không khớp"));
      scenes.resultVerification = await capture("result-verification", result);
      await browser.evalJs('document.querySelector("#endVerification summary").click()');
    }
    if (verify && profile.name === "landscape-en") {
      await setSafeArea(44, 0, 20);
      scenes.resultSafeLeft = await capture("result-safe-left", result);
      await setSafeArea(0, 44, 20);
      scenes.resultSafeRight = await capture("result-safe-right", result);
      await setSafeArea(0, 0, 0);
    }
    if (verify) {
      await browser.evalJs(`(() => {
        const fetchReal = window.fetch;
        window.fetch = (url, options) => String(url).endsWith("/replay/fixture")
          ? Promise.resolve(new Response(new Uint8Array(${JSON.stringify(replayFixture)}))) : fetchReal(url, options);
        document.querySelector("#btnReplay").click();
      })()`);
      await until('document.querySelector("#replayBar [data-a=exit]")');
      await browser.evalJs('document.querySelector("#replayBar [data-a=exit]").click()');
      await until('!document.querySelector("#end").classList.contains("hidden")');
      scenes.resultReplayReturn = await capture("result-replay-return", result);
      await inject({ t: "end", winner: -1, banks: [3, 3], seedReveal: "mobile-qa-draw", partyMid: true });
      await until('!document.querySelector("#funAwards").getClientRects().length');
      scenes.resultDraw = await capture("result-draw", result);
    }
    reports.push({ ...profile, bundle, trace, scenes });
    fs.writeFileSync(path.join(output, "report.json"), JSON.stringify(reports, null, 2) + "\n");

    if (verify) {
      assert.ok(scenes.hud.toasts <= 1, profile.name + " single toast");
      assert.equal(trace.sockets, 2, profile.name + " reconnect socket count");
      assert.ok(scenes.disconnect.bounds["#connectionStatus"], profile.name + " reconnect indicator");
      assert.equal(trace.trace.find((e: { type: string }) => e.type === "resumed").id, trace.trace[0].id, "same player after resume");
      for (const scene of [scenes.result, scenes.resultScrolled, scenes.resultReplayReturn, scenes.resultDraw]) {
        assert.ok(inside(scene, "#btnAgain").hit, scene.file + " result exit hit");
        if (profile.mobile) {
          assert.equal(scene.bounds["#creator-open"], undefined, "Studio button in results");
          if (scene.bounds["#pwaBanner"]) assert.equal(scene.bounds["#pwaBanner"].visibility, "hidden", "Install banner in results");
        }
      }
      assert.ok(inside(scenes.lobby, "#btnStart").hit, "Start button clipped");
      if (profile.mobile) {
        assert.equal(scenes.lobby.bounds["#creator-open"], undefined, "Duplicate studio button in lobby");
        const touch = [...hud.filter(s => s.startsWith(".tb") || ["#stick", "#skillBtn", "#tbChat", "#tbPing", "#tbQc", "#tbEmote"].includes(s))];
        const separate = [...touch, "#scores", "#chat", "#minimap", "#hudSet", "#creator-open", "#timer", "#carry", "#toasts"];
        for (let i = 0; i < separate.length; i++) {
          for (const other of separate.slice(i + 1)) disjoint(scenes.hud, separate[i], other);
        }
        for (const selector of touch) {
          inside(scenes.hud, selector);
          disjoint(scenes.quickChat, "#qcWheel", selector);
          disjoint(scenes.vote, "#eventVote", selector);
          disjoint(scenes.disconnect, "#connectionStatus", selector);
        }
        inside(scenes.quickChat, "#qcWheel");
        inside(scenes.vote, "#eventVote");
        assert.ok(inside(scenes.vote, "#eventVote .evcard:last-child").hit);
        assert.ok(inside(scenes.coreVote, "#vote .vcard:first-child").hit);
        assert.ok(inside(scenes.coreVote, "#vote .vcard:last-child").hit);
        if (scenes.hudSafeLeft) {
          for (const selector of touch) {
            inside(scenes.hudSafeLeft, selector, 44, 0, 20);
            inside(scenes.hudSafeRight, selector, 0, 44, 20);
          }
          assert.ok(inside(scenes.resultSafeLeft, "#btnAgain", 44, 0, 20).hit);
          assert.ok(inside(scenes.resultSafeRight, "#btnAgain", 0, 44, 20).hit);
        }
      }
      const button = scenes.resultDraw.bounds["#btnAgain"];
      const x = Math.round(button.x + button.width / 2), y = Math.round(button.y + button.height / 2);
      if (profile.mobile) {
        await browser.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        await browser.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } else {
        await browser.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
        await browser.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
      }
      await until('!document.querySelector("#title").classList.contains("hidden")');
    }
    console.log(profile.name, Object.keys(scenes).join(", "), "sockets", trace.sockets);
  }
} finally {
  cdp?.ws.close();
  chrome?.proc.kill();
  await server.close();
  await new Promise<void>(resolve => web.server.close(() => resolve()));
  await removeDirRobust(temp);
}
