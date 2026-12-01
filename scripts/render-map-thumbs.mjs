#!/usr/bin/env node
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT, "apps", "web", "dist");
const OUT_DIR = path.join(ROOT, "apps", "web", "public", "assets", "map-thumbs");

const DEFAULT_MAPS = ["moon_base", "sky_bank", "harbor_sunset", "pirate_isle", "factory", "rail_yard", "fairy_town", "suburb", "wild_forest", "toy_room", "foam_range"];
const WIDTH = 512;
const HEIGHT = 384;
const MAX_DRAW_CALLS = 180;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".glb": "model/gltf-binary",
  ".wasm": "application/wasm",
  ".abin": "application/octet-stream",
  ".clips": "application/octet-stream",
};

function parseArgs(argv) {
  let maps = DEFAULT_MAPS;
  let distDir = DIST_DIR;
  let outDir = OUT_DIR;
  let night = false;
  let wave1 = false;
  let statesFile;
  let quality;
  let phases;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--maps") {
      maps = (argv[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    } else if (arg === "--dist") {
      distDir = path.resolve(ROOT, argv[++i] ?? "");
    } else if (arg === "--out-dir") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error("Missing directory after --out-dir");
      outDir = path.resolve(ROOT, argv[++i]);
    } else if (arg === "--wave1") {
      wave1 = true;
    } else if (arg === "--states") {
      statesFile = path.resolve(ROOT, argv[++i]);
    } else if (arg === "--phases") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error("Missing phases after --phases");
      phases = new Set(argv[++i].split(","));
    } else if (arg === "--quality") {
      quality = argv[++i];
      if (quality !== "low" && quality !== "high") throw new Error("Expected --quality low or high");
    } else if (arg === "--night") {
      night = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log("Usage: node scripts/render-map-thumbs.mjs [--maps id,...] [--dist apps/web/dist] [--night] [--wave1] [--quality low|high] [--phases warning,active,colliders] [--states file.json] [--out-dir directory]");
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (maps.length === 0) throw new Error("No map IDs specified.");
  // Keep night reviews separate from the daytime thumbnails used in the game.
  if (night && outDir === OUT_DIR) throw new Error("Use --out-dir with --night to preserve daytime map thumbnails.");
  return { maps, distDir, outDir, night, wave1, statesFile, quality, phases };
}

function findChrome() {
  const candidates = process.platform === "win32"
    ? [
        process.env.CHROME_PATH,
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      ]
    : [
        process.env.CHROME_PATH,
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
      ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  throw new Error("Could not find Chrome/Edge executable. Set CHROME_PATH env var.");
}

function startStaticServer(distDir) {
  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    throw new Error(`Built web app not found at ${distDir}. Run: npm --workspace=@bb/web run build`);
  }
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = req.url ?? "/";
      const pathname = decodeURIComponent(new URL(rawUrl, "http://127.0.0.1").pathname);
      let filePath = path.join(distDir, pathname === "/" ? "index.html" : pathname.replace(/^\/+/, ""));
      if (!filePath.startsWith(distDir)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] ?? "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function launchChrome(chromePath, userDataDir, { hardware = false, noSandbox = false, singleProcess = false, fakeMedia = false, preferDiscrete = false } = {}) {
  return new Promise((resolve, reject) => {
    const args = [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      ...(noSandbox ? ["--no-sandbox"] : []),
      ...(singleProcess ? ["--single-process"] : []),
      ...(fakeMedia ? ['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'] : []),
      ...(preferDiscrete ? ['--force-high-performance-gpu'] : []),
      "--disable-gpu-sandbox",
      "--enable-webgl",
      "--use-gl=angle",
      ...(hardware
        ? ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--disable-software-rasterizer"]
        : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
      `--window-size=${WIDTH},${HEIGHT}`,
      "--mute-audio",
      "about:blank",
    ];
    const proc = spawn(chromePath, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`Timed out waiting for Chrome DevTools URL. stderr:\n${stderr}`));
      }
    }, 15000);

    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
      const m = stderr.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:(\d+)\/\S+)/);
      if (m && !settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ proc, debugPort: Number(m[2]) });
      }
    });
    proc.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });
    proc.on("exit", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Chrome exited prematurely (${code}). stderr:\n${stderr}`));
      }
    });
  });
}

async function connectCdp(debugPort) {
  let pageTarget = null;
  for (let i = 0; i < 30; i++) {
    const list = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((r) => r.json());
    pageTarget = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
    if (pageTarget) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!pageTarget) throw new Error("No Chrome page target found.");

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const events = [];
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id !== undefined) {
      const p = pending.get(msg.id);
      if (p) {
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message}`));
        else p.resolve(msg.result);
      }
    } else {
      events.push(msg);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
        const deadline = setTimeout(() => {
      pending.delete(id);
      reject(new Error("Chrome DevTools timed out at " + method));
    }, 45000);
    pending.set(id, { method, resolve: r => { clearTimeout(deadline); resolve(r); }, reject: e => { clearTimeout(deadline); reject(e); } });
    ws.send(JSON.stringify({ id, method, params }));
    });

  const evalJs = async (expression) => {
    const res = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Runtime.evaluate exception: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  };

  return { ws, send, evalJs, events };
}

async function removeDirRobust(dir) {
  for (let i = 0; i < 10; i++) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}

async function main() {
  const { maps, distDir, outDir, night, wave1, statesFile, quality, phases } = parseArgs(process.argv.slice(2));
  const states = statesFile ? JSON.parse(fs.readFileSync(statesFile, "utf8")) : {};
  const chromePath = findChrome();
  const tmpBase = process.env.BB_THUMB_TMP || os.tmpdir();
  fs.mkdirSync(tmpBase, { recursive: true });
  const userDataDir = fs.mkdtempSync(path.join(tmpBase, "bb-thumb-"));
  fs.mkdirSync(outDir, { recursive: true });

  const { server, port } = await startStaticServer(distDir);
  let proc = null;
  let ws = null;

  try {
    const singleProcess = wave1 && process.env.BB_THUMB_LOCAL_SINGLE_PROCESS === "1";
    const chrome = await launchChrome(chromePath, userDataDir, {
      hardware: process.env.BB_THUMB_HARDWARE === "1", noSandbox: singleProcess, singleProcess,
    });
    proc = chrome.proc;
    const cdp = await connectCdp(chrome.debugPort);
    ws = cdp.ws;

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: wave1 ? 768 : WIDTH,
      height: wave1 ? 432 : HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const page = wave1 && fs.existsSync(path.join(distDir, "map-review.html")) ? "map-review.html" : "";
    if (quality && !page) throw new Error("Build with --mode map-review to capture a specific preset");
    const qs = quality ? "?quality=" + quality : "";
    await cdp.send("Page.navigate", { url: `http://127.0.0.1:${port}/${page}${qs}` });

    // Wait for app globals AND main.ts boot completion (body.ready after await loadAssets + setShowcase)
    await cdp.evalJs(`new Promise((resolve, reject) => {
      const t0 = Date.now();
      const tick = () => {
        if (window.__gs && window.__MAPS && window.__getMissingMapModels && document.body.classList.contains("ready")) return resolve(true);
        if (Date.now() - t0 > 30000) return reject(new Error("Timed out waiting for app ready: " +
          JSON.stringify({ scene: !!window.__gs, maps: !!window.__MAPS, ready: document.body.className })));
        setTimeout(tick, 50);
      };
      tick();
    })`).catch(error => {
      for (const event of cdp.events.filter(e => e.method === "Runtime.exceptionThrown").slice(-5)) {
        console.error(event.params.exceptionDetails.exception?.description ?? event.params.exceptionDetails.text);
      }
      throw error;
    });

    // Hide all UI overlays, disable showcase stage, and instrument fetch to detect map model/sky completion
    await cdp.evalJs(`(() => {
      document.querySelectorAll("body > *:not(#game)").forEach((el) => {
        el.style.setProperty("display", "none", "important");
      });
      const gs = window.__gs;
      if (!${Boolean(page)}) gs.setShowcase(false);
      gs.orbit = true;
      gs.setNight(${night});

      window.__pendingFetches = 0;
      const origFetch = window.fetch.bind(window);
      window.fetch = (...args) => {
        window.__pendingFetches++;
        return origFetch(...args).finally(() => {
          window.__pendingFetches = Math.max(0, window.__pendingFetches - 1);
        });
      };
    })()`);

    for (const id of maps) {
      const info = await cdp.evalJs(`(async () => {
        const gs = window.__gs;
        const def = window.__MAPS[${JSON.stringify(id)}];
        if (!def) throw new Error("Unknown map id: " + ${JSON.stringify(id)});

        const half = def.half;
        window.__cam = ${wave1}
          ? def.enclosed && def.indoorBounds
            ? { p: [def.indoorBounds.max[0] * 0.45, Math.min(13.5, (def.ceilingY ?? 16) - 3.2), def.indoorBounds.max[2] - 2.2], l: [0, 2.0, -def.indoorBounds.max[2] * 0.25] }
            : def.enclosed ? { p: [8, 11, 37], l: [0, 5.5, -4] } :
              def.id === "cam_ranh_sub" ? { p: [13, 14, 36], l: [0, 0, -3] } :
                def.id === "golden_bridge" ? { p: [11, 10, -36], l: [0, -1, 0] } :
                { p: [half * 0.35, half * 0.85, half * 1.25], l: [0, 0, 0] }
          : { p: [half * 0.92, half * 0.92, half * 0.92], l: [0, 1.5, 0] };
        gs.buildMap(def);
        if (def.modes?.length && gs.showSellVaults) throw new Error("Tagged arena has legacy vault markers");

        // Wait until all in-flight fetches settle AND loadMapModels().then(...) populates sweepViews
        let idleStreak = 0;
        const t0 = Date.now();
        while (idleStreak < 4) {
          await new Promise((r) => setTimeout(r, 75));
          const modelsDone = def.sweepers.length === 0 || (gs.sweepViews && gs.sweepViews.length >= def.sweepers.length);
          if (window.__pendingFetches === 0 && modelsDone) idleStreak++;
          else idleStreak = 0;
          if (Date.now() - t0 > 30000) throw new Error("Timed out waiting for map assets on " + ${JSON.stringify(id)});
        }

        // Wait a few animation frames so skybox, shadows, and post-processing render cleanly
        for (let i = 0; i < 6; i++) {
          await new Promise((r) => requestAnimationFrame(r));
        }
        gs.render(0.016);

        const frameCalls = gs.renderer.info.render.calls;
        if (${wave1}) {
          const shadows = gs.renderer.shadowMap.enabled;
          gs.renderer.shadowMap.enabled = false;
          gs.renderer.info.reset();
          gs.renderer.render(gs.scene, gs.camera);
          gs.renderer.shadowMap.enabled = shadows;
        }
        const calls = gs.renderer.info.render.calls;
        const result = {
          calls,
          frameCalls,
          triangles: gs.renderer.info.render.triangles,
          missing: window.__getMissingMapModels(),
        };
        if (${wave1}) gs.render(0.016);
        return result;
      })()`);

      if (info.missing.length > 0) {
        throw new Error(`${id}: missing map models: ${info.missing.join(", ")}`);
      }
      if (info.calls > MAX_DRAW_CALLS) {
        throw new Error(`${id}: draw calls ${info.calls} exceeds budget ${MAX_DRAW_CALLS}`);
      }

      const shot = await cdp.send("Page.captureScreenshot", wave1 ? { format: "png" } : { format: "jpeg", quality: 88 });
      const buf = Buffer.from(shot.data, "base64");
      const outPath = path.join(outDir, id + (wave1 ? ".png" : ".jpg"));
      fs.writeFileSync(outPath, buf);
      console.log(`✔ ${id}: ${(buf.length / 1024).toFixed(1)} KB, drawCalls=${info.calls}, frameCalls=${info.frameCalls}, tris=${info.triangles}, missing=0`);
      if (states[id]) {
        const phaseDir = path.join(outDir, id);
        fs.mkdirSync(phaseDir, { recursive: true });
        for (const [phase, snapshots] of Object.entries(states[id])) {
          if (phases && !phases.has(phase)) continue;
          await cdp.evalJs(`(async () => {
            const snapshots = ${JSON.stringify(snapshots)};
            const gs = window.__gs;
            gs.setArenaStates(snapshots);
            const gate = snapshots.find(s => s.kind === "escape_gate");
            if (gate) {
              const visible = gs.arenaMarkers.get(gate.id)?.flatMap((mesh, i) => mesh.visible ? [i] : []);
              if (!visible || visible.length !== Number(gate.open) || (gate.open && visible[0] !== gate.activeGateIdx)) {
                throw new Error("Escape gate marker differs from the authoritative phase");
              }
            }
            window.__gs.render(0.016);
          })()`);
          const phaseShot = await cdp.send("Page.captureScreenshot", { format: "png" });
          fs.writeFileSync(path.join(phaseDir, phase + ".png"), Buffer.from(phaseShot.data, "base64"));
        }
        if (phases && !phases.has("colliders")) continue;
        await cdp.evalJs(`(async () => {
          window.__gs.setArenaStates([]);
          window.__gs.showArenaColliders();
          window.__gs.render(0.016);
        })()`);
        const colliderShot = await cdp.send("Page.captureScreenshot", { format: "png" });
        fs.writeFileSync(path.join(phaseDir, "colliders.png"), Buffer.from(colliderShot.data, "base64"));
      }
    }
  } finally {
    try { ws?.close(); } catch {}
    if (proc && !proc.killed) {
      proc.kill("SIGKILL");
    }
    proc?.stdout?.destroy();
    proc?.stderr?.destroy();
    server.close();
    server.closeAllConnections();
    await removeDirRobust(userDataDir);
  }
}

export { startStaticServer, findChrome, launchChrome, connectCdp, removeDirRobust };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((err) => {
  console.error(err instanceof Error ? err.stack || err.message : String(err));
  process.exit(1);
});
