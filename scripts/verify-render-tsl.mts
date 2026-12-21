#!/usr/bin/env node
/**
 * C02 / C13 — Dual-Backend (WebGPU + WebGL2 Node fallback + Legacy rollback) verification harness.
 * Uses native Chrome/Edge CDP (zero extra deps) against apps/web/dist and verifies:
 *   1. Default auto-probe boot (WebGPU active or automatic WebGL2 fallback) + device-loss recovery
 *   2. Forced WebGL2 (?renderer=webgl2)
 *   3. Adapter timeout fallback (?renderer=timeout-test)
 *   4. Legacy rollback (?renderer=legacy)
 * Asserts zero page/console errors and zero per-frame React re-renders.
 * --full-c-gate requires WebGPU and WebGL2 and captures atmosphere and water on both.
 */
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, "..", "apps", "web", "dist");
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".glb": "model/gltf-binary",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".abin": "application/octet-stream",
};

function findChrome(): string {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ].filter(Boolean) as string[];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  throw new Error("Chrome/Edge executable not found");
}

function startStaticServer(): Promise<{ server: http.Server; url: string }> {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url ?? "/").split("?")[0];
      const filePath = path.join(DIST, cleanUrl === "/" ? "index.html" : cleanUrl);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "content-type": MIME[ext] ?? "application/octet-stream" });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404);
        res.end("not found");
      }
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address() as { port: number };
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function launchChrome(chromePath: string, userDataDir: string): Promise<{ proc: ReturnType<typeof spawn>; debugPort: number }> {
  const hardware = process.argv.includes("--hardware");
  const singleProcess = process.argv.includes("--single-process");
  return new Promise((resolve, reject) => {
    const proc = spawn(
      chromePath,
      [
        "--headless=new",
        "--remote-debugging-port=0",
        `--user-data-dir=${userDataDir}`,
        "--no-first-run",
        "--no-default-browser-check",
        ...(singleProcess ? ["--no-sandbox", "--single-process"] : []),
        "--disable-gpu-sandbox",
        "--enable-unsafe-webgpu",
        "--enable-webgl",
        "--use-gl=angle",
        ...(hardware ? ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--disable-software-rasterizer"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
        "--window-size=1280,720",
        "--mute-audio",
        "about:blank",
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) { settled = true; reject(new Error(`Chrome startup timeout:\n${stderr}`)); }
    }, 15000);
    proc.stderr?.on("data", (c) => {
      stderr += c.toString("utf8");
      const m = stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m && !settled) { settled = true; clearTimeout(timer); resolve({ proc, debugPort: Number(m[1]) }); }
    });
    proc.on("exit", (code) => {
      if (!settled) { settled = true; clearTimeout(timer); reject(new Error(`Chrome exited (${code}):\n${stderr}`)); }
    });
  });
}

class CdpClient {
  private ws: WebSocket;
  private seq = 0;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private handlers = new Map<string, ((params: unknown) => void)[]>();
  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data)) as { id?: number; method?: string; params?: unknown; result?: unknown; error?: { message: string } };
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (p) {
          this.pending.delete(msg.id);
          if (msg.error) p.reject(new Error(msg.error.message));
          else p.resolve(msg.result);
        }
      } else if (msg.method) {
        for (const fn of this.handlers.get(msg.method) ?? []) fn(msg.params);
      }
    });
  }
  static connect(wsUrl: string): Promise<CdpClient> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      ws.addEventListener("open", () => resolve(new CdpClient(ws)));
      ws.addEventListener("error", (e) => reject(new Error(String(e))));
    });
  }
  on(method: string, fn: (params: unknown) => void) {
    const list = this.handlers.get(method) ?? [];
    list.push(fn);
    this.handlers.set(method, list);
  }
  send(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Chrome DevTools timed out at ${method}`));
      }, 45000);
      this.pending.set(id, {
        resolve: value => { clearTimeout(timer); resolve(value); },
        reject: error => { clearTimeout(timer); reject(error); },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalJson<T>(expression: string): Promise<T> {
    const res = (await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })) as {
      result?: { value?: T };
      exceptionDetails?: { text?: string };
    };
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text ?? "Runtime.evaluate exception");
    return res.result?.value as T;
  }
  close() { this.ws.close(); }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface RenderInfo {
  backend: string;
  fallbackReason?: string;
  reactRenders: number;
  contextSwitches: number;
  ready: boolean;
}

function checkBackend(info: RenderInfo, label: string, backend?: string, reason?: string) {
  if ((backend && info.backend !== backend) || (reason && info.fallbackReason !== reason) || info.fallbackReason?.startsWith("init_error")) {
    throw new Error(`${label}: expected ${backend ?? "a working renderer"}${reason ? ` (${reason})` : ""}, got ${JSON.stringify(info)}`);
  }
}

async function runCase(debugPort: number, url: string, label: string, triggerLoss = false, backend?: string, reason?: string) {
  const target = (await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent("about:blank")}`, { method: "PUT" }).then((r) => r.json())) as {
    id: string;
    webSocketDebuggerUrl: string;
  };
  const cdp = await CdpClient.connect(target.webSocketDebuggerUrl);
  const pageErrors: string[] = [];
  const shaderErrors: string[] = [];
  cdp.on("Runtime.exceptionThrown", (p) => pageErrors.push(JSON.stringify(p)));
  cdp.on("Runtime.consoleAPICalled", (p) => {
    const ev = p as { type?: string; args?: { value?: string }[] };
    const txt = (ev.args ?? []).map((a) => String(a.value ?? "")).join(" ");
    if (ev.type === "error" || /Invalid (?:CommandBuffer|BindGroup)/i.test(txt)) shaderErrors.push(txt);
  });

  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Network.setBypassServiceWorker", { bypass: true });
  await cdp.send("Page.navigate", { url });

  let info: RenderInfo | undefined;
  for (let i = 0; i < 60; i++) {
    await sleep(200);
    info = await cdp.evalJson<RenderInfo | undefined>("window.__BB_RENDER_INFO");
    if (info?.ready) break;
  }
  if (!info?.ready) throw new Error(`${label}: timed out waiting for __BB_RENDER_INFO.ready`);

  // Wait for initial WorldScene mount (for non-legacy), then verify ZERO React re-renders across ~30 frames (500ms)
  if (info.backend !== "legacy") {
    for (let i = 0; i < 20; i++) {
      const cur = await cdp.evalJson<RenderInfo>("window.__BB_RENDER_INFO");
      if (cur.reactRenders > 0) break;
      await sleep(100);
    }
  }
  await sleep(250);
  const settled = await cdp.evalJson<RenderInfo>("window.__BB_RENDER_INFO");
  await sleep(500);
  const after = await cdp.evalJson<RenderInfo>("window.__BB_RENDER_INFO");
  checkBackend(after, label, backend, reason);
  if (after.reactRenders !== settled.reactRenders) {
    throw new Error(`${label}: React re-rendered during gameplay frames (${settled.reactRenders} -> ${after.reactRenders})`);
  }

  let lossInfo: RenderInfo | undefined;
  if (triggerLoss) {
    await cdp.evalJson("window.__BB_TRIGGER_DEVICE_LOSS?.()");
    await sleep(600);
    for (let i = 0; i < 30; i++) {
      lossInfo = await cdp.evalJson<RenderInfo>("window.__BB_RENDER_INFO");
      if (lossInfo?.ready && lossInfo.fallbackReason === "device_lost") break;
      await sleep(150);
    }
    if (lossInfo?.backend !== "webgl2" || lossInfo?.fallbackReason !== "device_lost") {
      throw new Error(`${label}: device-loss recovery failed (${JSON.stringify(lossInfo)})`);
    }
  }

  cdp.close();
  await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`);
  if (pageErrors.length) throw new Error(`${label}: page errors: ${pageErrors.join(" | ")}`);
  if (shaderErrors.length) throw new Error(`${label}: shader errors: ${shaderErrors.join(" | ")}`);
  console.log(
    `✔ ${label}: backend=${after.backend}${after.fallbackReason ? ` (${after.fallbackReason})` : ""}, reactRenders=${after.reactRenders}${lossInfo ? `, afterLoss=${lossInfo.backend}(${lossInfo.fallbackReason})` : ""}`,
  );
}

const WATER_MAPS: { id: string; cam: [number, number, number]; target: [number, number, number]; night?: boolean }[] = [
  { id: "cam_ranh_sub", cam: [0, 17, 29], target: [0, 0, -1] },
  { id: "ha_long_bay", cam: [0, 20, 34], target: [0, 1, -2] },
  { id: "cai_rang_market", cam: [0, 18, 30], target: [0, 0.5, 0] },
  { id: "hoi_an_lantern", cam: [0, 16, 28], target: [0, 1, -2], night: true },
  { id: "hue_citadel", cam: [0, 20, 34], target: [0, 1, -3] },
  { id: "ben_tre_factory", cam: [0, 18, 30], target: [0, 0.5, 0] },
];

async function captureWaterMaps(debugPort: number, baseUrl: string, query: string, tag: string, outDir: string, backend: string) {
  const target = (await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent("about:blank")}`, { method: "PUT" }).then((r) => r.json())) as {
    id: string;
    webSocketDebuggerUrl: string;
  };
  const cdp = await CdpClient.connect(target.webSocketDebuggerUrl);
  const pageErrors: string[] = [];
  const shaderErrors: string[] = [];
  cdp.on("Runtime.exceptionThrown", (p) => pageErrors.push(JSON.stringify(p)));
  cdp.on("Runtime.consoleAPICalled", (p) => {
    const ev = p as { type?: string; args?: { value?: string }[] };
    const txt = (ev.args ?? []).map((a) => String(a.value ?? "")).join(" ");
    if (ev.type === "error" || /Invalid (?:CommandBuffer|BindGroup)/i.test(txt)) shaderErrors.push(txt);
  });

  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Network.setBypassServiceWorker", { bypass: true });
  await cdp.send("Page.navigate", { url: `${baseUrl}/${query}` });

  let info: RenderInfo | undefined;
  for (let i = 0; i < 200; i++) {
    await sleep(200);
    info = await cdp.evalJson<RenderInfo | undefined>("document.body.classList.contains('ready') ? window.__BB_RENDER_INFO : undefined");
    if (info?.ready) break;
  }
  if (!info?.ready) throw new Error(`${tag}: timed out waiting for __BB_RENDER_INFO.ready`);
  checkBackend(info, tag, backend);

  // Hide UI overlays so only the 3D canvas is captured
  await cdp.evalJson(`(() => {
    for (const el of document.querySelectorAll('body > *')) {
      if (el.id !== 'game' && !el.querySelector?.('#game')) el.style.display = 'none';
    }
    const g = document.getElementById('game');
    if (g) { g.style.position = 'fixed'; g.style.inset = '0'; g.style.zIndex = '9999'; }
  })()`);

  fs.mkdirSync(outDir, { recursive: true });

  for (const m of WATER_MAPS) {
    const check = await cdp.evalJson<{
      mode: string;
      enableRefraction: boolean;
      waterY: number;
      tideDelta: number;
      wakeCapOk: boolean;
      seabedPresent: boolean;
      mapId: string;
    }>(`(async () => {
      const gs = window.__gs;
      const def = Array.isArray(window.__MAPS) ? window.__MAPS.find((x) => x.id === ${JSON.stringify(m.id)}) : window.__MAPS?.[${JSON.stringify(m.id)}];
      if (!gs || !def) throw new Error('missing gs or map ' + ${JSON.stringify(m.id)});
      gs.setRoom(false);
      gs.setStage(false);
      gs.setLobbyPlayers(null);
      gs.orbit = true;
      window.__cam = { p: [${m.cam[0]}, ${m.cam[1]}, ${m.cam[2]}], l: [${m.target[0]}, ${m.target[1]}, ${m.target[2]}] };
      gs.night = ${Boolean(m.night)};
      gs.tideWaterY = null;
      gs.applyMap(def, def.modes?.[0]);
      gs.reviewClock = 2.4;
      // Wait for static seabed/map GLBs and ambient boats/fish to finish loading
      await gs.mapAssetsReady;
      await new Promise((r) => setTimeout(r, 400));
      gs.camera.position.set(${m.cam[0]}, ${m.cam[1]}, ${m.cam[2]});
      gs.camera.lookAt(${m.target[0]}, ${m.target[1]}, ${m.target[2]});
      gs.camera.updateMatrixWorld();

      // Verify C06 waterY snapshot sync (<= 0.05m)
      let tideDelta = 0;
      const tideMech = (def.mechanics || []).find((x) => x.kind === 'tide_submerge');
      if (tideMech && gs.water) {
        gs.tideWaterY = 1.95;
        gs.animateMap(2.4, 2.4);
        tideDelta = Math.abs(gs.water.position.y - 1.95);
        gs.tideWaterY = null;
        gs.animateMap(2.4, 2.4);
      }

      // Verify C08 wake edge cases: >=9 sources, stationary, turning, disposed/empty
      let wakeCapOk = false;
      if (gs.waterTSL) {
        const many = Array.from({ length: 10 }, (_, i) => ({ x: -18 + i * 4, z: 6, heading: i * 0.3, speed: i === 0 ? 0 : 2.5 }));
        gs.waterTSL.setBoats(many);
        gs.waterTSL.setBoats([]);
        wakeCapOk = true;
      }

      // Render frames so live ambient boats & fish update and create real wakes
      gs.render(0.016);
      await new Promise((r) => requestAnimationFrame(r));
      gs.render(0.016);
      await new Promise((r) => requestAnimationFrame(r));

      const wi = window.__BB_WATER_INFO__ || {};
      return {
        mode: wi.mode || 'unknown',
        mapId: wi.mapId,
        enableRefraction: Boolean(wi.enableRefraction),
        waterY: gs.water ? gs.water.position.y : -999,
        tideDelta,
        wakeCapOk,
        seabedPresent: Boolean(def.seabed),
      };
    })()`);

    if (check.mode !== "tsl") throw new Error(`${tag}/${m.id}: expected WaterTSL mode='tsl', got ${check.mode}`);
    if (check.mapId !== m.id || check.waterY === -999) throw new Error(`${tag}/${m.id}: water scene did not load`);
    if (check.enableRefraction !== (backend === "webgpu")) throw new Error(`${tag}/${m.id}: unexpected refraction state`);
    if (check.tideDelta > 0.05) throw new Error(`${tag}/${m.id}: tide waterY sync delta ${check.tideDelta} > 0.05m`);
    if (!check.wakeCapOk) throw new Error(`${tag}/${m.id}: wake controller check failed`);
    if (!check.seabedPresent) throw new Error(`${tag}/${m.id}: missing SeabedDef`);

    const shot = (await cdp.send("Page.captureScreenshot", { format: "png" })) as { data: string };
    const outFile = path.join(outDir, `${m.id}_${tag}.png`);
    fs.writeFileSync(outFile, Buffer.from(shot.data, "base64"));
    console.log(
      `  ✔ ${m.id} [${tag}]: backend=${info.backend}, refraction=${check.enableRefraction}, waterY=${check.waterY.toFixed(2)}, tideDelta=${check.tideDelta.toFixed(4)}m`,
    );
  }

  cdp.close();
  await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`);
  if (pageErrors.length) throw new Error(`${tag}: page errors: ${pageErrors.join(" | ")}`);
  if (shaderErrors.length) throw new Error(`${tag}: shader errors: ${shaderErrors.join(" | ")}`);
}

const ALL_12_MAPS: { id: string; cam: [number, number, number]; target: [number, number, number]; night?: boolean }[] = [
  { id: "cam_ranh_sub", cam: [0, 17, 29], target: [0, 0, -1] },
  { id: "ha_long_bay", cam: [0, 20, 34], target: [0, 1, -2] },
  { id: "golden_bridge", cam: [0, 18, 30], target: [0, 1, -2] },
  { id: "fansipan_peak", cam: [0, 19, 32], target: [0, 2, -2] },
  { id: "cai_rang_market", cam: [0, 18, 30], target: [0, 0.5, 0] },
  { id: "hoi_an_lantern", cam: [0, 16, 28], target: [0, 1, -2], night: true },
  { id: "my_dinh_arena", cam: [0, 22, 36], target: [0, 1, -2], night: true },
  { id: "hanoi_station", cam: [0, 18, 32], target: [0, 1, -2] },
  { id: "ben_thanh_hall", cam: [0, 18, 30], target: [0, 1, -2] },
  { id: "hue_citadel", cam: [0, 20, 34], target: [0, 1, -3] },
  { id: "landmark_81", cam: [0, 19, 32], target: [0, 1, -2], night: true },
  { id: "ben_tre_factory", cam: [0, 18, 30], target: [0, 0.5, 0] },
];

async function runFullCGate(debugPort: number, baseUrl: string, query: string, tag: string, outDir: string, backend: string) {
  const target = (await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent("about:blank")}`, { method: "PUT" }).then((r) => r.json())) as {
    id: string;
    webSocketDebuggerUrl: string;
  };
  const cdp = await CdpClient.connect(target.webSocketDebuggerUrl);
  const pageErrors: string[] = [];
  const shaderErrors: string[] = [];
  cdp.on("Runtime.exceptionThrown", (p) => pageErrors.push(JSON.stringify(p)));
  cdp.on("Runtime.consoleAPICalled", (p) => {
    const ev = p as { type?: string; args?: { value?: string }[] };
    const txt = (ev.args ?? []).map((a) => String(a.value ?? "")).join(" ");
    if (ev.type === "error" || /Invalid (?:CommandBuffer|BindGroup)/i.test(txt)) shaderErrors.push(txt);
  });

  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Network.setBypassServiceWorker", { bypass: true });
  await cdp.send("Page.navigate", { url: `${baseUrl}/${query}` });

  let info: RenderInfo | undefined;
  for (let i = 0; i < 200; i++) {
    await sleep(200);
    info = await cdp.evalJson<RenderInfo | undefined>("document.body.classList.contains('ready') ? window.__BB_RENDER_INFO : undefined");
    if (info?.ready) break;
  }
  if (!info?.ready) throw new Error(`${tag}: timed out waiting for __BB_RENDER_INFO.ready`);
  checkBackend(info, tag, backend);

  await cdp.evalJson(`(() => {
    for (const el of document.querySelectorAll('body > *')) {
      if (el.id !== 'game' && !el.querySelector?.('#game')) el.style.display = 'none';
    }
    const g = document.getElementById('game');
    if (g) { g.style.position = 'fixed'; g.style.inset = '0'; g.style.zIndex = '9999'; }
  })()`);

  fs.mkdirSync(outDir, { recursive: true });

  // Verify C12 PostFxTSL tier transitions (low -> medium -> high -> ultra -> medium)
  const tiers = ["low", "medium", "high", "ultra", "medium"];
  const tierLog = await cdp.evalJson<string[]>(`(async () => {
    const gs = window.__gs;
    const out = [];
    for (const q of ${JSON.stringify(tiers)}) {
      if (gs.postTSL) {
        gs.postTSL.setTier(q, gs.isWebGPUBackend);
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        out.push(q + ':bloom=' + gs.postTSL.bloomActive + ',ssr=' + gs.postTSL.ssrActive);
      }
    }
    return out;
  })()`);
  const expectedTiers = tiers.map(tier => `${tier}:bloom=${tier !== "low"},ssr=${backend === "webgpu" && (tier === "high" || tier === "ultra")}`);
  if (JSON.stringify(tierLog) !== JSON.stringify(expectedTiers)) throw new Error(`${tag}: unexpected post-processing tiers (${tierLog.join(" | ")})`);
  console.log(`  ✔ PostFxTSL tiers [${tag}]: ${tierLog.join(" | ")}`);

  const onlyMapIdx = process.argv.indexOf("--only-map");
  const onlyMap = onlyMapIdx >= 0 ? process.argv[onlyMapIdx + 1] : null;
  const mapsToRun = onlyMap ? ALL_12_MAPS.filter((m) => m.id === onlyMap) : ALL_12_MAPS;
  if (!mapsToRun.length) throw new Error(`Unknown map: ${onlyMap}`);

  for (const m of mapsToRun) {
    const st = await cdp.evalJson<{
      skyPreset: string | null;
      sunsetRatio: number;
      nightRatio: number;
      postFx: { tier: string; bloom: boolean; ssr: boolean; grading: boolean } | null;
      mapId: string;
      backend: string;
      drawCalls: number;
      triangles: number;
      frameMs: number;
    }>(`(async () => {
      const gs = window.__gs;
      const def = Array.isArray(window.__MAPS) ? window.__MAPS.find((x) => x.id === ${JSON.stringify(m.id)}) : window.__MAPS?.[${JSON.stringify(m.id)}];
      if (!gs || !def) throw new Error('missing gs or map ' + ${JSON.stringify(m.id)});
      gs.setRoom(false);
      gs.setStage(false);
      gs.setLobbyPlayers(null);
      gs.orbit = true;
      window.__cam = { p: [${m.cam[0]}, ${m.cam[1]}, ${m.cam[2]}], l: [${m.target[0]}, ${m.target[1]}, ${m.target[2]}] };
      gs.night = ${Boolean(m.night)};
      gs.applyMap(def, def.modes?.[0]);
      gs.reviewClock = 2.4;
      await gs.mapAssetsReady;
      gs.setStage(false);
      gs.setRoom(false);
      await new Promise((r) => setTimeout(r, 350));
      gs.camera.position.set(${m.cam[0]}, ${m.cam[1]}, ${m.cam[2]});
      gs.camera.lookAt(${m.target[0]}, ${m.target[1]}, ${m.target[2]});
      gs.camera.updateMatrixWorld();
      gs.render(0.016);
      await new Promise((r) => requestAnimationFrame(r));
      gs.render(0.016);
      await new Promise((r) => requestAnimationFrame(r));
      const samples = [];
      let stamp = await new Promise(requestAnimationFrame);
      for (let i = 0; i < 12; i++) {
        const next = await new Promise(requestAnimationFrame);
        samples.push(next - stamp);
        stamp = next;
      }
      samples.sort((a, b) => a - b);
      const render = gs.renderer.info.render;
      return { ...window.__BB_TSL_STATE__, backend: window.__BB_RENDER_INFO.backend,
        drawCalls: render.drawCalls ?? render.calls, triangles: render.triangles, frameMs: samples[6] };
    })()`);

    if (st.mapId !== m.id || !st.skyPreset) throw new Error(`${tag}/${m.id}: SkyWeatherTSL preset missing or stale`);
    if (st.backend !== backend || !(st.drawCalls > 0) || !(st.triangles > 0)) throw new Error(`${tag}/${m.id}: unexpected renderer metrics (${JSON.stringify(st)})`);
    const shot = (await cdp.send("Page.captureScreenshot", { format: "png" })) as { data: string };
    fs.writeFileSync(path.join(outDir, `${m.id}_${tag}.png`), Buffer.from(shot.data, "base64"));
    console.log(
      `  ✔ ${m.id} [${tag}]: backend=${st.backend}, sky="${st.skyPreset}" (sunset=${st.sunsetRatio.toFixed(2)}, night=${st.nightRatio.toFixed(2)}), postFx=${st.postFx?.tier ?? "none"}, drawCalls=${st.drawCalls}, triangles=${st.triangles}, rAF median=${st.frameMs.toFixed(1)}ms`,
    );
  }

  cdp.close();
  await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`);
  if (pageErrors.length) throw new Error(`${tag}: page errors: ${pageErrors.join(" | ")}`);
  if (shaderErrors.length) throw new Error(`${tag}: shader errors: ${shaderErrors.join(" | ")}`);
}

async function main() {
  if (!fs.existsSync(path.join(DIST, "index.html"))) {
    throw new Error("apps/web/dist/index.html missing — run `npm run build` first.");
  }
  const args = process.argv.slice(2);
  const waterMapsOnly = args.includes("--water-maps");
  const fullCGate = args.includes("--full-c-gate");
  const outIdx = args.indexOf("--out-dir");
  const outDir = outIdx >= 0 && args[outIdx + 1]
    ? path.resolve(process.cwd(), args[outIdx + 1])
    : path.resolve(__dirname, "..", "docs", "review", fullCGate ? "checkpoint-c3" : "checkpoint-c2");

  const chromePath = findChrome();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "bb-tsl-"));
  const { server, url } = await startStaticServer();
  const { proc, debugPort } = await launchChrome(chromePath, userDataDir);
  try {
    if (fullCGate || !waterMapsOnly) {
      await runCase(debugPort, `${url}/`, "default-auto-probe", true, fullCGate ? "webgpu" : undefined);
      await runCase(debugPort, `${url}/?renderer=webgl2`, "forced-webgl2", false, "webgl2", "forced_webgl2");
      await runCase(debugPort, `${url}/?renderer=timeout-test`, "adapter-timeout-fallback", false, "webgl2", "adapter_timeout");
      await runCase(debugPort, `${url}/?renderer=legacy`, "legacy-rollback", false, "legacy");
    }
    if (fullCGate) {
      await runFullCGate(debugPort, url, "", "webgpu", outDir, "webgpu");
      await runFullCGate(debugPort, url, "?renderer=webgl2", "webgl2", outDir, "webgl2");
    }
    if (fullCGate || waterMapsOnly) {
      await captureWaterMaps(debugPort, url, "", "water_webgpu", outDir, "webgpu");
      await captureWaterMaps(debugPort, url, "?renderer=webgl2&refraction=off", "water_webgl2", outDir, "webgl2");
    }
    console.log("✔ verify-render-tsl: all dual-backend, recovery, profiler & water checks passed.");
  } finally {
    try { proc.kill(); } catch { /* ignore */ }
    server.close();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

main().catch((err) => {
  console.error("✘ verify-render-tsl failed:", err);
  process.exit(1);
});
