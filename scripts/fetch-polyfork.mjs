#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_ROOT = path.join(ROOT, "apps", "web", "public", "assets", "polyfork");
const CDN_BASE = "https://polyfork.dev/cdn";

const STARTER_ASSETS = [
  "space-base-kit-cf65de/command-center-e65850",
  "space-base-kit-cf65de/landing-pad-781932",
  "chrome-arcology-transit-kit-87a0e1/composite-plaza-tile-618067",
  "space-base-kit-cf65de/cargo-crate-696892",
  "pirate-cove-2ebea4/dock-lantern-post-5e58a4",
  "coast-and-boardwalk-d883fd/boardwalk-railing-run-4851f1",
];

function normalizeSpec(raw) {
  let s = String(raw).trim().replace(/\\/g, "/");
  if (s.startsWith("pf/")) s = s.slice(3);
  if (s.endsWith(".glb")) s = s.slice(0, -4);
  const parts = s.split("/").filter(Boolean);
  if (parts.length !== 2) {
    throw new Error(`Invalid asset spec "${raw}". Expected "<kit>/<asset>" or "pf/<kit>/<asset>".`);
  }
  const [kit, asset] = parts;
  if (!/^[a-z0-9-]+$/i.test(kit) || !/^[a-z0-9-]+$/i.test(asset)) {
    throw new Error(`Invalid characters in asset spec "${raw}".`);
  }
  return { kit, asset, key: `${kit}/${asset}` };
}

function parseArgs(argv) {
  const specs = [];
  let force = false;
  let concurrency = 6;
  let kitArg = null;
  let assetsArg = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--starter") {
      specs.push(...STARTER_ASSETS);
    } else if (arg === "--force") {
      force = true;
    } else if (arg === "--concurrency") {
      const val = Number(argv[++i]);
      if (!Number.isInteger(val) || val < 1 || val > 32) {
        throw new Error(`Invalid --concurrency value: ${val}`);
      }
      concurrency = val;
    } else if (arg === "--kit") {
      kitArg = argv[++i];
      if (!kitArg) throw new Error("Missing value after --kit");
    } else if (arg === "--assets") {
      assetsArg = argv[++i];
      if (!assetsArg) throw new Error("Missing value after --assets");
    } else if (arg === "--manifest") {
      const mPath = path.resolve(ROOT, argv[++i] ?? "");
      const raw = JSON.parse(fs.readFileSync(mPath, "utf8"));
      if (Array.isArray(raw)) {
        specs.push(...raw);
      } else if (raw && Array.isArray(raw.assets)) {
        specs.push(...raw.assets);
      } else if (raw && typeof raw === "object") {
        for (const [k, list] of Object.entries(raw)) {
          if (Array.isArray(list)) {
            for (const a of list) specs.push(String(a).includes("/") ? a : `${k}/${a}`);
          }
        }
      } else {
        throw new Error(`Unsupported manifest format in ${mPath}`);
      }
    } else if (arg === "--help" || arg === "-h") {
      console.log(`Usage:
  node scripts/fetch-polyfork.mjs --starter
  node scripts/fetch-polyfork.mjs <kit>/<asset> [pf/<kit>/<asset> ...]
  node scripts/fetch-polyfork.mjs --kit <kit> --assets <a,b,c>
  node scripts/fetch-polyfork.mjs --manifest <path.json>
Flags:
  --force            Re-download existing files and clean stale .night.json
  --concurrency <n>  Parallel downloads (default 6)`);
      process.exit(0);
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown flag: ${arg}`);
    } else {
      specs.push(arg);
    }
  }

  if (kitArg || assetsArg) {
    if (!kitArg || !assetsArg) {
      throw new Error("--kit and --assets must be provided together.");
    }
    for (const a of assetsArg.split(",").map((x) => x.trim()).filter(Boolean)) {
      specs.push(a.includes("/") ? a : `${kitArg}/${a}`);
    }
  }

  const dedup = new Map();
  for (const s of specs) {
    const n = normalizeSpec(s);
    dedup.set(n.key, n);
  }
  return { items: [...dedup.values()], force, concurrency };
}

function validateGlbBuffer(buf, label) {
  if (buf.length < 12) {
    throw new Error(`${label}: GLB too small (${buf.length} bytes)`);
  }
  const magic = buf.toString("ascii", 0, 4);
  if (magic !== "glTF") {
    throw new Error(`${label}: invalid GLB magic "${magic}" (expected "glTF")`);
  }
  const version = buf.readUInt32LE(4);
  if (version !== 2) {
    throw new Error(`${label}: unsupported GLB version ${version} (expected 2)`);
  }
  const declaredLen = buf.readUInt32LE(8);
  if (declaredLen > buf.length) {
    throw new Error(`${label}: truncated GLB (header length ${declaredLen} > buffer ${buf.length})`);
  }
}

async function fetchOne(item, force) {
  const dir = path.join(OUT_ROOT, item.kit);
  const glbPath = path.join(dir, `${item.asset}.glb`);
  const nightPath = path.join(dir, `${item.asset}.night.json`);

  if (!force && fs.existsSync(glbPath)) {
    const existing = fs.readFileSync(glbPath);
    validateGlbBuffer(existing, item.key);
    return { status: "skipped", key: item.key, bytes: existing.length };
  }

  const glbUrl = `${CDN_BASE}/${item.asset}.glb`;
  const paramsUrl = `${CDN_BASE}/${item.asset}-params.json`;

  const [glbRes, paramsRes] = await Promise.all([fetch(glbUrl), fetch(paramsUrl)]);
  if (glbRes.status !== 200) {
    throw new Error(`${item.key}: GET ${glbUrl} returned HTTP ${glbRes.status}`);
  }
  if (paramsRes.status !== 200 && paramsRes.status !== 404) {
    throw new Error(`${item.key}: GET ${paramsUrl} returned HTTP ${paramsRes.status}`);
  }

  const glbBuf = Buffer.from(await glbRes.arrayBuffer());
  validateGlbBuffer(glbBuf, item.key);

  const params = paramsRes.status === 200 ? await paramsRes.json() : null;
  const nightObj =
    params && typeof params === "object" && params.night && typeof params.night === "object" && !Array.isArray(params.night)
      ? params.night
      : null;
  const hasNight = nightObj !== null && Object.keys(nightObj).length > 0;

  fs.mkdirSync(dir, { recursive: true });
  const tmpGlb = `${glbPath}.tmp-${process.pid}`;
  fs.writeFileSync(tmpGlb, glbBuf);
  fs.renameSync(tmpGlb, glbPath);

  if (hasNight) {
    const tmpNight = `${nightPath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpNight, JSON.stringify(nightObj, null, 2) + "\n", "utf8");
    fs.renameSync(tmpNight, nightPath);
  } else if (fs.existsSync(nightPath)) {
    fs.unlinkSync(nightPath);
  }

  return { status: "downloaded", key: item.key, bytes: glbBuf.length, hasNight };
}

async function main() {
  const { items, force, concurrency } = parseArgs(process.argv.slice(2));
  if (items.length === 0) {
    console.error("No assets specified. Pass --starter, <kit>/<asset>, --kit/--assets, or --manifest.");
    process.exit(1);
  }

  let idx = 0;
  const results = [];
  const errors = [];

  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      const item = items[i];
      try {
        const res = await fetchOne(item, force);
        results.push(res);
        if (res.status === "downloaded") {
          console.log(`✔ ${res.key} (${(res.bytes / 1024).toFixed(1)} KB${res.hasNight ? ", +night" : ""})`);
        } else {
          console.log(`• ${res.key} (cached, ${(res.bytes / 1024).toFixed(1)} KB)`);
        }
      } catch (err) {
        errors.push({ key: item.key, err });
        console.error(`✘ ${item.key}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);

  if (errors.length > 0) {
    console.error(`\nFailed ${errors.length}/${items.length} Polyfork asset(s).`);
    process.exit(1);
  }
  console.log(`\nDone (${results.length} assets). Run: node scripts/measure-polyfork.mjs`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
