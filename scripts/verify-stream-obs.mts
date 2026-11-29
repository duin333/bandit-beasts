import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { spawnIsolatedServer, WsClient } from "../apps/server/test/e2e/harness.ts";
import { connectCdp, startStaticServer } from "./render-map-thumbs.mjs";

const portable = process.argv[2];
assert.ok(portable, "Pass the path to a disposable OBS portable profile with an empty Untitled scene");
const bin = path.resolve(portable, "bin/64bit");
const sceneFile = path.resolve(portable, "config/obs-studio/basic/scenes/Untitled.json");
const original = fs.readFileSync(sceneFile, "utf8");
const settings = JSON.parse(original);
assert.equal(settings.sources?.length, 1, "Expected a disposable empty OBS collection");
const out = path.resolve("docs/reviews/track-b/browser");
const report: Record<string, unknown> = { scope: "OBS portable Browser Source and real local match; simulated gifts only; no stream or recording" };

async function until<T>(label: string, read: () => Promise<T>, timeout = 10000): Promise<NonNullable<T>> {
  for (const end = Date.now() + timeout; Date.now() < end; ) {
    const value = await read();
    if (value) return value;
    await delay(100);
  }
  throw new Error(`Timed out: ${label}`);
}

let host: WsClient | undefined, server, web, obs, cdp;
const debugPort = 49376;
const testMixer = process.argv.includes("--mixer");
const endpointScript = process.argv.includes("--endpoint-meter") ? path.join(import.meta.dirname, "measure-obs-session.ps1") : undefined;
assert.ok(!testMixer || !endpointScript, "Choose either the mixer or the Windows session meter");
const mixPort = 49377;
const password = randomBytes(32).toString("hex");
const mixerConfig = path.resolve(portable, "config/obs-studio/plugin_config/obs-websocket/config.json");
const originalMixer = testMixer ? fs.readFileSync(mixerConfig, "utf8") : undefined;
let meter: WebSocket | undefined;
let endpointMeter: ReturnType<typeof spawn> | undefined;
let identified = false;
const peaks: number[] = [];
const sha = (text: string) => createHash("sha256").update(text).digest("base64");
try {
  server = await spawnIsolatedServer({ NO_START_AUG: "1", ENABLE_STREAM_SIMULATOR: "1", SPECTATOR_DELAY_SEC: "0" });
  web = await startStaticServer(path.resolve("apps/web/dist"));
  host = await WsClient.connect(server.wsUrl); await host.waitForMsg("welcome");
  host.sendRaw({ t: "create", name: "OBS check", animal: "bear", mode: "duo", bots: true, room: { visibility: "public", durationSec: 180 } });
  const lobby = await host.waitForMsg("lobby");
  host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
  const { key } = await host.waitForMsg("overlayKey");
  const url = `http://127.0.0.1:${web.port}/overlay.html?code=${lobby.code}&key=${key}&server=${encodeURIComponent(server.wsUrl)}`;
  const source = { ...settings.sources[0], id: "browser_source", versioned_id: "browser_source", uuid: randomUUID(), name: "B3 Overlay",
    mixers: 1, hotkeys: {}, settings: { url, width: 1280, height: 720, is_local_file: false, shutdown: false, reroute_audio: testMixer } };
  for (const name of Object.keys(settings)) if (/^(DesktopAudioDevice|AuxAudioDevice)/.test(name)) delete settings[name];
  settings.sources.push(source);
  settings.sources[0].settings = { id_counter: 1, custom_size: false, items: [{ name: source.name, source_uuid: source.uuid, id: 1,
    visible: true, pos: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, align: 5, bounds_type: 0, rot: 0 }] };
  fs.writeFileSync(sceneFile, JSON.stringify(settings));
  if (testMixer) fs.writeFileSync(mixerConfig, JSON.stringify({ first_load: false, server_enabled: true,
    server_port: mixPort, alerts_enabled: false, auth_required: true, server_password: password }));
  obs = spawn(path.join(bin, "obs64.exe"), ["--portable", "--multi", "--disable-updater", "--only-bundled-plugins", "--disable-missing-files-check",
    `--remote-debugging-port=${debugPort}`], { cwd: bin, windowsHide: true, stdio: "ignore" });
  await until("Browser Source CDP endpoint", async () => {
    try {
      const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`, { signal: AbortSignal.timeout(500) }).then(r => r.json());
      return Array.isArray(targets) && targets.some(t => t.url === url);
    } catch { return false; }
  }, 45_000);
  cdp = await connectCdp(debugPort);
  if (testMixer) {
    meter = new WebSocket(`ws://127.0.0.1:${mixPort}`, "obswebsocket.json");
    meter.addEventListener("message", message => {
      const { op, d } = JSON.parse(String(message.data));
      if (op === 0 && d.authentication) {
        const { salt, challenge } = d.authentication;
        meter?.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, authentication: sha(sha(password + salt) + challenge), eventSubscriptions: 1 << 16 } }));
      }
      if (op === 2) identified = true;
      if (op === 5 && d.eventType === "InputVolumeMeters") {
        const levels = d.eventData.inputs.find(input => input.inputName === source.name)?.inputLevelsMul;
        if (Array.isArray(levels)) peaks.push(Math.max(0, ...levels.map(channel => channel[1])));
      }
    });
    await until("authenticated OBS meter", async () => identified);
  }
  await until("Overlay QR", () => cdp.evalJs(`document.querySelector('#remote-qr')?.src.startsWith('data:image/png')`));
  report.browser = await cdp.evalJs(`({ userAgent: navigator.userAgent, background: getComputedStyle(document.body).backgroundColor, width: innerWidth, height: innerHeight })`);
  assert.equal(report.browser.background, "rgba(0, 0, 0, 0)");
  if (endpointScript) {
    endpointMeter = spawn("powershell.exe", ["-NoProfile", "-File", path.resolve(endpointScript), "-Portable", path.resolve(portable)],
      { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] });
    const lines = createInterface({ input: endpointMeter.stdout! });
    lines.on("line", line => {
      if (line === "ready") identified = true;
      else if (/^\d+ [\d.eE+-]+$/.test(line)) peaks.push(Number(line.split(" ")[1]));
    });
    await until("Windows OBS process audio meter", async () => identified);
  }
  await cdp.evalJs(`window.b3Speech = [];
    if ('speechSynthesis' in window) {
      const speak = speechSynthesis.speak.bind(speechSynthesis);
      speechSynthesis.speak = utterance => {
        for (const event of ['start', 'end', 'error']) utterance.addEventListener(event, e => window.b3Speech.push(e.error ?? event));
        speak(utterance);
      };
    }`);
  host.sendRaw({ t: "start" }); await host.waitForMsg("start");
  peaks.length = 0;
  host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", eventId: "obs-check", action: "stream_drop",
    senderName: "OBS Test", rawLabel: "Test Gift", valueUsdEst: 5, message: "Xin chào" });
  await until("30-second drop banner in OBS", () => cdp.evalJs(`!document.querySelector('#stream-drop')?.hidden`));
  await until("3D alert and text in OBS", () => cdp.evalJs(`document.querySelector('#feed')?.textContent.includes('OBS Test') && !!document.querySelector('#feed canvas[data-alert-model]')`));
  const shot = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "obs-browser-source.png"), Buffer.from(shot.data, "base64"));
  report.visual = "passed";
  await delay(3500);
  report.speech = await cdp.evalJs(`({ available: 'speechSynthesis' in window, voices: window.speechSynthesis?.getVoices().length, events: window.b3Speech, button: document.querySelector('#tts-toggle')?.textContent })`);
  await cdp.evalJs(`document.querySelector('#tts-toggle').click()`);
  assert.equal(await cdp.evalJs(`document.querySelector('#tts-toggle').getAttribute('aria-pressed')`), "false");
  if (testMixer || endpointScript) {
    const speech = { samples: peaks.length, peak: Math.max(0, ...peaks) };
    peaks.length = 0;
    await cdp.send("Runtime.evaluate", { expression: `(() => {
      const audio = new AudioContext(), osc = audio.createOscillator(), gain = audio.createGain();
      gain.gain.value = .1; osc.connect(gain).connect(audio.destination);
      audio.resume().then(() => { osc.start(); osc.stop(audio.currentTime + .5); });
    })()`, userGesture: true });
    await delay(1500);
    const control = { samples: peaks.length, peak: Math.max(0, ...peaks) };
    const output = testMixer ? "OBS mixer" : "Windows audio sessions for the OBS portable executable and its helpers";
    report.audio = { output, speech, control, threshold: 0.005 };
    assert.ok(control.peak >= 0.005, `${output} did not pick up the positive-control tone`);
    assert.ok(speech.peak >= 0.005, `${output} stayed silent during native Web Speech`);
    peaks.length = 0;
    host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", eventId: "obs-check-muted", action: "cheer_burst",
      senderName: "Muted OBS Test", rawLabel: "Test Gift", valueUsdEst: 5, message: "Không phát câu này" });
    await until("Muted alert still visible", () => cdp.evalJs(`document.querySelector('#feed')?.textContent.includes('Muted OBS Test')`));
    await delay(1000);
    const muted = { samples: peaks.length, peak: Math.max(0, ...peaks) };
    Object.assign(report.audio, { muted });
    assert.ok(muted.peak < 0.005, "The muted alert produced audio");
    assert.deepEqual(await cdp.evalJs(`window.b3Speech`), report.speech.events);
  }
  assert.ok(report.speech.events?.includes("start") && report.speech.events?.includes("end"), "OBS Web Speech did not complete an utterance");
  report.status = "passed";
} catch (error) {
  report.status = "failed"; report.error = String(error); throw error;
} finally {
  cdp?.ws.close();
  meter?.close();
  endpointMeter?.kill();
  if (obs && obs.exitCode === null) {
    const closed = new Promise(resolve => obs.once("exit", resolve));
    obs.kill(); await Promise.race([closed, delay(2000)]);
  }
  fs.writeFileSync(sceneFile, original);
  if (originalMixer !== undefined) fs.writeFileSync(mixerConfig, originalMixer);
  await host?.close(); await server?.close();
  if (web) await new Promise<void>(resolve => web!.server.close(() => resolve()));
  fs.mkdirSync(out, { recursive: true });
  const reportFile = testMixer ? "obs-mixer-report.json" : endpointScript ? "obs-windows-audio-report.json" : "obs-browser-source-report.json";
  fs.writeFileSync(path.join(out, reportFile), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
}
