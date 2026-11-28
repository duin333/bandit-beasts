import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import {
  REPO_ROOT,
  SERVER_DIR,
  WEB_DIR,
  WsClient,
  connectWithSiws,
  createIsolatedEnv,
  createTestKeypair,
  e2eCase,
  loadModule,
  openSqlite,
  requireExport,
  runCli,
  runRegisteredCases,
  spawnIsolatedServer,
} from "./harness.ts";

// ============================================================================
// Shared Dynamic Types & Helpers (Typecheck-Safe, Zero Static Track A/B Imports)
// ============================================================================

type V3 = [number, number, number];

interface BoxDefLike {
  pos: V3;
  size: V3;
  kind: string;
  m?: string;
  ry?: number;
  c?: string;
  hidden?: boolean;
  ghost?: boolean;
}

interface PropDefLike {
  a: string;
  p: V3;
  ry?: number;
  s?: number;
  h?: number;
}

interface ZoneDefLike {
  k: "push" | "pad" | "lift";
  c: [number, number];
  size: [number, number];
  y: [number, number];
  v: V3;
}

interface SweeperDefLike {
  a: string;
  size: V3;
  from: [number, number];
  to: [number, number];
  path?: [number, number][];
  y: number;
  period: number;
  phase: number;
  ry?: number;
}

interface MapDefLike {
  id: string;
  half: number;
  boxes: BoxDefLike[];
  props: PropDefLike[];
  zones: ZoneDefLike[];
  sweepers: SweeperDefLike[];
  movers: unknown[];
  levers: unknown[];
  vaults: V3[];
  spawns: V3[];
  coinSpawns: V3[];
  dropPoints: V3[];
  dropMinBase?: number;
}

interface PolyforkBoundLike {
  size: V3;
  min: V3;
  max: V3;
  night?: Record<string, { color: string; intensity: number; albedo: string }>;
}

const POLYFORK_ROOT = join(WEB_DIR, "public", "assets", "polyfork");
const MAP_THUMBS_DIR = join(WEB_DIR, "public", "assets", "map-thumbs");
const FIRST_4_MAPS = ["moon_base", "sky_bank", "harbor_sunset", "pirate_isle"] as const;

async function getSharedMapApi() {
  const shared = await loadModule("packages/shared/src/index.ts");
  const mapkit = await loadModule("packages/shared/src/mapkit.ts");
  const mapsIdx = await loadModule("packages/shared/src/maps/index.ts");
  const collidersMod = await loadModule("packages/shared/src/maps/colliders.ts");
  return {
    MAPS: requireExport<Record<string, MapDefLike>>(shared, "MAPS", "packages/shared/src/index.ts"),
    RAW_MAPS: requireExport<Record<string, MapDefLike>>(mapsIdx, "RAW_MAPS", "packages/shared/src/maps/index.ts"),
    MAP_IDS: requireExport<string[]>(mapsIdx, "MAP_IDS", "packages/shared/src/maps/index.ts"),
    COLLIDERS: requireExport<Record<string, unknown>>(collidersMod, "COLLIDERS", "packages/shared/src/maps/colliders.ts"),
    POLYFORK_BOUNDS: requireExport<Record<string, PolyforkBoundLike>>(
      shared,
      "POLYFORK_BOUNDS",
      "packages/shared/src/index.ts",
    ),
    PHYS: requireExport<{ ringOutY: number; gravity: number }>(shared, "PHYS", "packages/shared/src/index.ts"),
    FOAM: requireExport<{ maxGuns: number; ammo: number }>(shared, "FOAM", "packages/shared/src/index.ts"),
    PROFILES: requireExport<Record<string, unknown>>(shared, "PROFILES", "packages/shared/src/index.ts"),
    pfSolid: requireExport<
      (
        asset: string,
        x: number,
        baseY: number,
        z: number,
        opts?: { ry?: number; s?: number; kind?: string; pad?: V3 },
      ) => { box: BoxDefLike; prop: PropDefLike }
    >(mapkit, "pfSolid", "packages/shared/src/mapkit.ts"),
    pfDecor: requireExport<
      (asset: string, x: number, y: number, z: number, opts?: { ry?: number; s?: number }) => PropDefLike
    >(mapkit, "pfDecor", "packages/shared/src/mapkit.ts"),
    zoneEffect: requireExport<
      (
        zones: ZoneDefLike[],
        x: number,
        feetY: number,
        z: number,
      ) => { px: number; pz: number; pad: number; lift: number | null }
    >(mapkit, "zoneEffect", "packages/shared/src/mapkit.ts"),
    sweeperPos: requireExport<(s: SweeperDefLike, t: number) => [number, number]>(
      mapkit,
      "sweeperPos",
      "packages/shared/src/mapkit.ts",
    ),
    withMatchSweepers: requireExport<(m: MapDefLike, seed: number) => MapDefLike>(
      mapkit,
      "withMatchSweepers",
      "packages/shared/src/mapkit.ts",
    ),
    mapForMode: requireExport<(m: MapDefLike, mode: "squad" | "duo") => MapDefLike>(
      mapkit,
      "mapForMode",
      "packages/shared/src/mapkit.ts",
    ),
    groundY: requireExport<(m: MapDefLike, x: number, z: number) => number | null>(
      shared,
      "groundY",
      "packages/shared/src/index.ts",
    ),
    buildDropGrid: requireExport<(m: MapDefLike) => { cand: number[] }>(
      shared,
      "buildDropGrid",
      "packages/shared/src/index.ts",
    ),
  };
}

function readGlbJson(glbPath: string): {
  extensionsRequired?: string[];
  skins?: unknown[];
  nodes?: unknown[];
  meshes?: unknown[];
} {
  const buf = readFileSync(glbPath);
  assert.equal(buf.toString("ascii", 0, 4), "glTF", `Invalid GLB magic in ${glbPath}`);
  const totalLen = buf.readUInt32LE(8);
  let off = 12;
  while (off + 8 <= totalLen) {
    const len = buf.readUInt32LE(off);
    const typ = buf.readUInt32LE(off + 4);
    if (typ === 0x4e4f534a) {
      return JSON.parse(buf.subarray(off + 8, off + 8 + len).toString("utf8"));
    }
    off += 8 + len;
  }
  throw new Error(`Missing JSON chunk in ${glbPath}`);
}

function buildMinimalGlb(jsonObj: Record<string, unknown>, binPayload?: Buffer): Buffer {
  const rawJson = Buffer.from(JSON.stringify(jsonObj), "utf8");
  const jsonPad = (4 - (rawJson.length % 4)) % 4;
  const jsonChunk = Buffer.concat([rawJson, Buffer.alloc(jsonPad, 0x20)]);

  const chunks: Buffer[] = [];
  const jHdr = Buffer.alloc(8);
  jHdr.writeUInt32LE(jsonChunk.length, 0);
  jHdr.writeUInt32LE(0x4e4f534a, 4);
  chunks.push(jHdr, jsonChunk);

  if (binPayload && binPayload.length > 0) {
    const binPad = (4 - (binPayload.length % 4)) % 4;
    const binChunk = Buffer.concat([binPayload, Buffer.alloc(binPad, 0x00)]);
    const bHdr = Buffer.alloc(8);
    bHdr.writeUInt32LE(binChunk.length, 0);
    bHdr.writeUInt32LE(0x004e4942, 4);
    chunks.push(bHdr, binChunk);
  }

  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + body.length, 8);
  return Buffer.concat([header, body]);
}

async function withNodeWebEnv<T>(fn: () => Promise<T>): Promise<T> {
  const prevProgressEvent = (globalThis as Record<string, unknown>).ProgressEvent;
  const prevRequest = (globalThis as Record<string, unknown>).Request;
  const prevFetch = globalThis.fetch;
  const prevWindow = (globalThis as Record<string, unknown>).window;

  const BaseReq = prevRequest as typeof Request;
  (globalThis as Record<string, unknown>).ProgressEvent = class extends Event {
    lengthComputable: boolean;
    loaded: number;
    total: number;
    constructor(type: string, init: { lengthComputable?: boolean; loaded?: number; total?: number } = {}) {
      super(type);
      this.lengthComputable = !!init.lengthComputable;
      this.loaded = init.loaded ?? 0;
      this.total = init.total ?? 0;
    }
  };
  (globalThis as Record<string, unknown>).Request = class extends BaseReq {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      const next = typeof input === "string" && input.startsWith("/") ? `http://bb.local${input}` : input;
      super(next, init);
    }
  };
  (globalThis as Record<string, unknown>).window ??= globalThis;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const pathname = new URL(rawUrl, "http://bb.local").pathname;
    if (pathname.startsWith("/assets/polyfork/")) {
      const diskPath = join(WEB_DIR, "public", pathname.slice(1));
      if (existsSync(diskPath)) {
        return new Response(readFileSync(diskPath), { status: 200 });
      }
    }
    return new Response("Not Found", { status: 404 });
  }) as typeof fetch;

  try {
    return await fn();
  } finally {
    (globalThis as Record<string, unknown>).ProgressEvent = prevProgressEvent;
    (globalThis as Record<string, unknown>).Request = prevRequest;
    globalThis.fetch = prevFetch;
    if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = prevWindow;
  }
}

async function runLootSubprocess<T = unknown>(
  dbPath: string,
  env: Record<string, string>,
  scriptBody: string,
): Promise<T> {
  const fullScript = `
    import { pathToFileURL } from "node:url";
    import { resolve } from "node:path";
    const lootMod = await import(pathToFileURL(resolve("src/storage/lootstore.ts")).href);
    const sharedMod = await import(pathToFileURL(resolve("../../packages/shared/src/index.ts")).href);
    const result = await (async (loot, shared) => {
      ${scriptBody}
    })(lootMod, sharedMod);
    if (result !== undefined) {
      console.log("__E2E_JSON__:" + JSON.stringify(result));
    }
  `;
  const res = await runCli(process.execPath, ["--import", "tsx", "--input-type=module", "-e", fullScript], {
    cwd: SERVER_DIR,
    env: {
      ...env,
      BB_DB: dbPath,
      LOOTSTORE_FILE: dbPath,
    },
    timeoutMs: 30_000,
  });
  if (res.code !== 0) {
    throw new Error(`Subprocess failed (code=${res.code}):\n--- stdout ---\n${res.stdout}\n--- stderr ---\n${res.stderr}`);
  }
  const line = res.stdout
    .split(/\r?\n/)
    .reverse()
    .find((l) => l.startsWith("__E2E_JSON__:"));
  return (line ? JSON.parse(line.slice("__E2E_JSON__:".length)) : undefined) as T;
}

function seedStreamDropInDb(
  dbPath: string,
  opts: {
    dropId?: string;
    matchId?: string;
    roomCode?: string | null;
    crateId?: string;
    rarity?: string;
    totalSlots: number;
    claimedCount?: number;
    expiresAt: number;
    triggeredBy?: string;
    streamerTag?: string;
  },
): string {
  const dropId = opts.dropId ?? randomUUID();
  const db = openSqlite(dbPath);
  try {
    db.prepare(
      `INSERT INTO stream_drops (
        drop_id, match_id, room_code, crate_id, rarity, total_slots, claimed_count,
        triggered_by, streamer_tag, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      dropId,
      opts.matchId ?? randomUUID(),
      opts.roomCode ?? null,
      opts.crateId ?? "classic",
      opts.rarity ?? "common",
      opts.totalSlots,
      opts.claimedCount ?? 0,
      opts.triggeredBy ?? "E2E Trigger",
      opts.streamerTag ?? "StreamerE2E",
      opts.expiresAt,
      Date.now(),
    );
  } finally {
    db.close();
  }
  return dropId;
}

// ============================================================================
// Feature #1: A2.3 First-4-Map Density & Scale Polish Boundaries (T2-F01-1..5)
// ============================================================================

e2eCase(
  {
    id: "T2-F01-1",
    tier: 2,
    featureIds: [1],
    title: "A2.3 cover height >= 1.5m boundary: s=1.39 on <1.1m prop fails audit; all 4 maps have 0 undersized cover colliders",
  },
  async () => {
    const { MAPS, POLYFORK_BOUNDS, pfSolid } = await getSharedMapApi();
    const shortEntry = Object.entries(POLYFORK_BOUNDS).find(([, b]) => b.size[1] > 0.2 && b.size[1] <= 1.07);
    assert.ok(shortEntry, "Expected at least one short Polyfork prop (height <= 1.07m) in POLYFORK_BOUNDS");
    const [shortKey] = shortEntry;
    const undersized = pfSolid(shortKey, 0, 0, 0, { s: 1.39, kind: "crate" });
    assert.ok(
      undersized.box.size[1] < 1.5,
      `Expected s=1.39 on ${shortKey} to fall below 1.5m cover threshold, got ${undersized.box.size[1]}`,
    );

    const coverKinds = new Set(["crate", "wall", "block"]);
    for (const id of FIRST_4_MAPS) {
      const m = MAPS[id];
      const bad = m.boxes.filter((b) => coverKinds.has(b.kind) && b.size[1] < 1.5);
      assert.equal(
        bad.length,
        0,
        `${id}: found ${bad.length} undersized cover collider(s) (< 1.5m): ${JSON.stringify(bad.slice(0, 3))}`,
      );
    }
  },
);

e2eCase(
  {
    id: "T2-F01-2",
    tier: 2,
    featureIds: [1],
    title: "pfSolid on cargo-crate-696892 with ry=PI/2 and s=2.0 swaps X/Z and scales x2.0 (< 0.15m from bounds)",
  },
  async () => {
    const { POLYFORK_BOUNDS, pfSolid } = await getSharedMapApi();
    const key = "pf/space-base-kit-cf65de/cargo-crate-696892";
    const bound = POLYFORK_BOUNDS[key];
    assert.ok(bound, `Missing bound for ${key}`);

    const part = pfSolid(key, 10, 0.25, -8, { ry: Math.PI / 2, s: 2.0 });
    const expW = bound.size[2] * 2.0;
    const expH = bound.size[1] * 2.0;
    const expD = bound.size[0] * 2.0;

    assert.ok(Math.abs(part.box.size[0] - expW) < 0.15, `X size mismatch: ${part.box.size[0]} vs ${expW}`);
    assert.ok(Math.abs(part.box.size[1] - expH) < 0.15, `Y size mismatch: ${part.box.size[1]} vs ${expH}`);
    assert.ok(Math.abs(part.box.size[2] - expD) < 0.15, `Z size mismatch: ${part.box.size[2]} vs ${expD}`);
    assert.ok(Math.abs(part.box.size[0] - part.box.size[2]) > 0.05, "Asymmetric crate should keep swapped X/Z delta");
  },
);

e2eCase(
  {
    id: "T2-F01-3",
    tier: 2,
    featureIds: [1],
    title: "pfSolid on non-zero minY asset (boardwalk-railing-run-4851f1, minY=1.2) scaled s=1.5 at baseY=0.5 places bottom at 2.3m",
  },
  async () => {
    const { POLYFORK_BOUNDS, pfSolid } = await getSharedMapApi();
    const key = "pf/coast-and-boardwalk-d883fd/boardwalk-railing-run-4851f1";
    const bound = POLYFORK_BOUNDS[key];
    assert.ok(bound, `Missing bound for ${key}`);
    assert.ok(Math.abs(bound.min[1] - 1.2) < 0.01, `Expected minY=1.2, got ${bound.min[1]}`);

    const part = pfSolid(key, 0, 0.5, 0, { s: 1.5 });
    const bottomY = part.box.pos[1] - part.box.size[1] / 2;
    const expectedBottom = 0.5 + bound.min[1] * 1.5; // 2.3m
    const expectedHeight = bound.size[1] * 1.5; // 1.95m
    const expectedCenterY = expectedBottom + expectedHeight / 2; // 3.275m

    assert.ok(Math.abs(bottomY - 2.3) < 0.01, `Expected bottomY=2.3, got ${bottomY}`);
    assert.ok(Math.abs(part.box.size[1] - expectedHeight) < 0.01, `Height mismatch: ${part.box.size[1]}`);
    assert.ok(Math.abs(part.box.pos[1] - expectedCenterY) < 0.01, `pos[1] mismatch: ${part.box.pos[1]}`);
  },
);

e2eCase(
  {
    id: "T2-F01-4",
    tier: 2,
    featureIds: [1],
    title: "Return-lane choke clearance >= 4.5m on moon_base, sky_bank, harbor_sunset, pirate_isle across all 4 quadrants",
  },
  async () => {
    const { MAPS } = await getSharedMapApi();
    for (const id of FIRST_4_MAPS) {
      const m = MAPS[id];
      const obs = m.boxes.filter(
        (b) =>
          !b.ghost &&
          (b.kind === "crate" || b.kind === "wall" || b.kind === "block") &&
          b.pos[1] + b.size[1] / 2 > 0.35 &&
          b.pos[1] - b.size[1] / 2 < 2.4,
      );
      const floors = m.boxes.filter(
        (b) =>
          !b.ghost &&
          (b.kind === "floor" || b.kind === "dock" || b.kind === "island" || b.kind === "bridge" || b.kind === "platform") &&
          b.pos[1] + b.size[1] / 2 >= -0.4 &&
          b.pos[1] + b.size[1] / 2 <= 0.45,
      );
      const pad = 2.25; // >= 4.5m navigable corridor width
      const isFree = (x: number, z: number): boolean => {
        const onFloor = floors.some(
          (f) => Math.abs(x - f.pos[0]) <= f.size[0] / 2 - 0.5 && Math.abs(z - f.pos[2]) <= f.size[2] / 2 - 0.5,
        );
        if (!onFloor) return false;
        return !obs.some(
          (o) => Math.abs(x - o.pos[0]) < o.size[0] / 2 + pad && Math.abs(z - o.pos[2]) < o.size[2] / 2 + pad,
        );
      };

      const step = 0.5;
      const nCols = Math.floor((m.half * 2) / step) + 1;
      const minC = -m.half;
      const idx = (ix: number, iz: number) => iz * nCols + ix;
      const toI = (v: number) => Math.round((v - minC) / step);
      const vis = new Uint8Array(nCols * nCols);
      const q: [number, number][] = [];

      for (let a = 0; a < 32; a++) {
        const th = (a / 32) * Math.PI * 2;
        for (const r of [11, 13, 15]) {
          const sx = Math.cos(th) * r;
          const sz = Math.sin(th) * r;
          if (isFree(sx, sz)) {
            const ix = toI(sx);
            const iz = toI(sz);
            if (ix >= 0 && ix < nCols && iz >= 0 && iz < nCols && !vis[idx(ix, iz)]) {
              vis[idx(ix, iz)] = 1;
              q.push([ix, iz]);
            }
          }
        }
      }

      let head = 0;
      while (head < q.length) {
        const [cx, cz] = q[head++];
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const nx = cx + dx;
          const nz = cz + dz;
          if (nx < 0 || nx >= nCols || nz < 0 || nz >= nCols) continue;
          const ni = idx(nx, nz);
          if (vis[ni]) continue;
          if (isFree(minC + nx * step, minC + nz * step)) {
            vis[ni] = 1;
            q.push([nx, nz]);
          }
        }
      }

      assert.equal(m.vaults.length, 4, `${id}: expected 4 vaults`);
      for (let vi = 0; vi < m.vaults.length; vi++) {
        const v = m.vaults[vi];
        const vx = toI(v[0]);
        const vz = toI(v[2]);
        let reachable = false;
        for (let dz = -10; dz <= 10 && !reachable; dz++) {
          for (let dx = -10; dx <= 10 && !reachable; dx++) {
            const nx = vx + dx;
            const nz = vz + dz;
            if (nx >= 0 && nx < nCols && nz >= 0 && nz < nCols && vis[idx(nx, nz)]) {
              reachable = true;
            }
          }
        }
        assert.ok(reachable, `${id}: vault #${vi} at (${v[0]}, ${v[2]}) lacks >= 4.5m wide corridor from center`);
      }
    }
  },
);

e2eCase(
  {
    id: "T2-F01-5",
    tier: 2,
    featureIds: [1],
    title: "render-map-thumbs.mjs exits non-zero with clear error when dist is missing or unknown map ID is passed",
  },
  async () => {
    const iso = await createIsolatedEnv();
    try {
      const missingDist = join(iso.dir, "nonexistent-dist");
      const resMissing = await runCli(process.execPath, [
        join(REPO_ROOT, "scripts", "render-map-thumbs.mjs"),
        "--dist",
        missingDist,
        "--maps",
        "moon_base",
      ]);
      assert.notEqual(resMissing.code, 0, "Expected non-zero exit when dist is missing");
      assert.match(resMissing.stderr + resMissing.stdout, /Built web app not found/i);

      if (existsSync(join(WEB_DIR, "dist", "index.html"))) {
        const resUnknown = await runCli(
          process.execPath,
          [join(REPO_ROOT, "scripts", "render-map-thumbs.mjs"), "--maps", "nonexistent_map_xyz"],
          { env: { BB_THUMB_TMP: iso.dir }, timeoutMs: 45_000 },
        );
        assert.notEqual(resUnknown.code, 0, "Expected non-zero exit for unknown map ID");
        assert.match(resUnknown.stderr + resUnknown.stdout, /Unknown map id/i);
      }
    } finally {
      await iso.cleanup();
    }
  },
);

// ============================================================================
// Feature #2: A3.1 Rebuild factory & rail_yard Boundaries (T2-F02-1..5)
// ============================================================================

e2eCase(
  {
    id: "T2-F02-1",
    tier: 2,
    featureIds: [2],
    title: "factory conveyor zone y-boundary: feetY=0.2 applies push while feetY=0.81 (above 0.8) returns NONE",
  },
  async () => {
    const { MAPS, zoneEffect } = await getSharedMapApi();
    const factory = MAPS.factory;
    const pushZones = factory.zones.filter((z) => z.k === "push");
    assert.ok(pushZones.length >= 4, `Expected >= 4 push conveyor zones on factory, got ${pushZones.length}`);

    for (const z of pushZones) {
      const inside = zoneEffect(factory.zones, z.c[0], 0.2, z.c[1]);
      assert.ok(
        Math.abs(inside.px) + Math.abs(inside.pz) > 0,
        `Expected push effect at (${z.c[0]}, 0.2, ${z.c[1]})`,
      );

      const above = zoneEffect(factory.zones, z.c[0], 0.81, z.c[1]);
      assert.equal(above.px, 0, `Expected px=0 at feetY=0.81 above conveyor, got ${above.px}`);
      assert.equal(above.pz, 0, `Expected pz=0 at feetY=0.81 above conveyor, got ${above.pz}`);
      assert.equal(above.pad, 0);
      assert.equal(above.lift, null);
    }
  },
);

e2eCase(
  {
    id: "T2-F02-2",
    tier: 2,
    featureIds: [2],
    title: "factory conveyor push directions across all 4 quadrants form a closed clockwise loop with 0 dead-ends",
  },
  async () => {
    const { MAPS } = await getSharedMapApi();
    const pushZones = MAPS.factory.zones.filter((z) => z.k === "push");
    assert.equal(pushZones.length, 4, `Expected 4 rotated push zones on factory, got ${pushZones.length}`);

    const signs = pushZones.map((z) => {
      const torqueY = z.c[0] * z.v[2] - z.c[1] * z.v[0];
      assert.ok(Math.abs(torqueY) > 1, `Push zone at ${JSON.stringify(z.c)} does not drive tangential loop`);
      return Math.sign(torqueY);
    });
    assert.ok(
      signs.every((s) => s === signs[0]),
      `Conveyor push directions must all rotate consistently, got torques signs=${JSON.stringify(signs)}`,
    );

    const mags = pushZones.map((z) => Math.hypot(z.v[0], z.v[2]));
    for (const mag of mags) {
      assert.ok(Math.abs(mag - mags[0]) < 0.01, `Asymmetric conveyor push speed: ${mag} vs ${mags[0]}`);
    }
  },
);

e2eCase(
  {
    id: "T2-F02-3",
    tier: 2,
    featureIds: [2],
    title: "rail_yard sweepers at t=0, period/2, period stay within bounds, on groundY !== null, and 0 solid collisions",
  },
  async () => {
    const { MAPS, groundY, sweeperPos } = await getSharedMapApi();
    const rail = MAPS.rail_yard;
    assert.ok(rail.sweepers.length >= 3, `rail_yard expected >= 3 sweepers, got ${rail.sweepers.length}`);

    const solidObs = rail.boxes.filter(
      (b) =>
        !b.ghost &&
        (b.kind === "crate" || b.kind === "wall" || b.kind === "block") &&
        b.pos[1] + b.size[1] / 2 > 0.35 &&
        b.pos[1] - b.size[1] / 2 < 2.4,
    );

    for (const sw of rail.sweepers) {
      assert.ok(sw.a.startsWith("pf/"), `rail_yard sweeper must use pf/ asset, got "${sw.a}"`);
      for (const t of [0, sw.period / 2, sw.period]) {
        const [sx, sz] = sweeperPos(sw, t);
        assert.ok(
          Math.abs(sx) <= rail.half - 4 && Math.abs(sz) <= rail.half - 4,
          `rail_yard sweeper at t=${t} out of bounds: (${sx}, ${sz})`,
        );
        assert.ok(groundY(rail, sx, sz) !== null, `rail_yard sweeper at (${sx}, ${sz}) has null groundY`);
        for (const o of solidObs) {
          const inside =
            Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2;
          assert.ok(!inside, `rail_yard sweeper at (${sx}, ${sz}) intersects solid box at ${JSON.stringify(o.pos)}`);
        }
      }
    }
  },
);

e2eCase(
  {
    id: "T2-F02-4",
    tier: 2,
    featureIds: [2],
    title: "rail_yard stair boxes have consecutive step height rise <= 0.45m",
  },
  async () => {
    const { MAPS } = await getSharedMapApi();
    const stairBoxes = MAPS.rail_yard.boxes.filter((b) => b.kind === "stair");
    assert.ok(stairBoxes.length > 0, "Expected stair boxes on rail_yard");

    // Cluster stair steps belonging to the same flight (within 2.5m XZ of another step in cluster)
    const visited = new Set<number>();
    const flights: BoxDefLike[][] = [];
    for (let i = 0; i < stairBoxes.length; i++) {
      if (visited.has(i)) continue;
      visited.add(i);
      const flight = [stairBoxes[i]];
      const queue = [stairBoxes[i]];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (let j = 0; j < stairBoxes.length; j++) {
          if (visited.has(j)) continue;
          const cand = stairBoxes[j];
          if (Math.hypot(cand.pos[0] - cur.pos[0], cand.pos[2] - cur.pos[2]) <= 2.5) {
            visited.add(j);
            flight.push(cand);
            queue.push(cand);
          }
        }
      }
      flights.push(flight);
    }

    for (const flight of flights) {
      const sorted = [...flight].sort((a, b) => a.pos[1] + a.size[1] / 2 - (b.pos[1] + b.size[1] / 2));
      for (let i = 1; i < sorted.length; i++) {
        const prevTop = sorted[i - 1].pos[1] + sorted[i - 1].size[1] / 2;
        const curTop = sorted[i].pos[1] + sorted[i].size[1] / 2;
        const rise = curTop - prevTop;
        assert.ok(rise <= 0.45 + 1e-6, `rail_yard stair step rise ${rise.toFixed(3)}m exceeds 0.45m`);
      }
    }
  },
);

e2eCase(
  {
    id: "T2-F02-5",
    tier: 2,
    featureIds: [2],
    title: "pfSolid with non-orthogonal ry=0.3 throws explicit 'must be a multiple of π/2' error",
  },
  async () => {
    const { POLYFORK_BOUNDS, pfSolid } = await getSharedMapApi();
    const anyKey = Object.keys(POLYFORK_BOUNDS)[0];
    assert.ok(anyKey, "Expected at least one key in POLYFORK_BOUNDS");
    assert.throws(
      () => pfSolid(anyKey, 0, 0, 0, { ry: 0.3 }),
      /must be a multiple of π\/2/,
      "Expected pfSolid with ry=0.3 to throw multiple of pi/2 error",
    );
  },
);

// ============================================================================
// Feature #3: A3.2 Rebuild fairy_town & suburb Boundaries (T2-F03-1..5)
// ============================================================================

e2eCase(
  {
    id: "T2-F03-1",
    tier: 2,
    featureIds: [3],
    title: "suburb car sweepers across 20 random seeds (0..19) use pf/ models, stay on floor, and 0 solid collisions",
  },
  async () => {
    const { MAPS, groundY, sweeperPos, withMatchSweepers } = await getSharedMapApi();
    const suburb = MAPS.suburb;
    const obs = suburb.boxes.filter(
      (b) =>
        !b.ghost &&
        (b.kind === "crate" || b.kind === "wall" || b.kind === "block") &&
        b.pos[1] + b.size[1] / 2 > 0.35 &&
        b.pos[1] - b.size[1] / 2 < 2.4,
    );

    for (let seed = 0; seed < 20; seed++) {
      const seeded = withMatchSweepers(suburb, seed);
      assert.ok(seeded.sweepers.length >= 3, `suburb seed=${seed}: expected >= 3 sweepers`);
      for (const sw of seeded.sweepers) {
        assert.ok(sw.a.startsWith("pf/"), `suburb seed=${seed}: sweeper must use pf/ asset, got "${sw.a}"`);
        for (let step = 0; step < 64; step++) {
          const [sx, sz] = sweeperPos(sw, (step / 64) * sw.period);
          assert.ok(
            groundY(suburb, sx, sz) !== null,
            `suburb seed=${seed}: sweeper at (${sx.toFixed(2)}, ${sz.toFixed(2)}) over void`,
          );
          for (const o of obs) {
            const inside = Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2;
            assert.ok(!inside, `suburb seed=${seed}: sweeper collided with solid box at ${JSON.stringify(o.pos)}`);
          }
        }
      }
    }
  },
);

e2eCase(
  {
    id: "T2-F03-2",
    tier: 2,
    featureIds: [3],
    title: "fairy_town perimeter water ring-out (|x| > 55 or |z| > 55) triggers void groundY and Match ring-out",
  },
  async () => {
    const { MAPS, PHYS, PROFILES, groundY } = await getSharedMapApi();
    const fairy = MAPS.fairy_town;
    assert.equal(fairy.half, 56);
    assert.equal(groundY(fairy, 55.5, 0), null, "Expected void/water at x=55.5");
    assert.equal(groundY(fairy, 0, -55.5), null, "Expected void/water at z=-55.5");

    process.env.NO_START_AUG = "1";
    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );
    const m = new MatchCtor("FAIRYRO", "duo", "h0", false, PROFILES.hackathon_full, () => {}, "fairy_town") as {
      addPlayer: (...a: unknown[]) => unknown;
      start: (by: string) => Promise<void>;
      loop: NodeJS.Timeout;
      players: Map<string, { body?: { setTranslation: (v: { x: number; y: number; z: number }, w: boolean) => void; setLinvel: (v: { x: number; y: number; z: number }, w: boolean) => void; translation: () => { y: number } } }>;
      isDead: (p: unknown) => boolean;
      tick: (dt: number) => void;
      destroy: () => void;
      world: { free: () => void };
    };
    try {
      m.addPlayer("h0", "Hero", "bear", false, () => {});
      await m.start("h0");
      clearInterval(m.loop);
      const p = m.players.get("h0")!;
      assert.ok(p?.body, "Player body must exist");
      p.body.setTranslation({ x: 55.5, y: 0.5, z: 0 }, true);
      p.body.setLinvel({ x: 2, y: 0, z: 0 }, true);

      let rangOut = false;
      for (let i = 0; i < 180; i++) {
        m.tick(1 / 60);
        if (m.isDead(p) || p.body.translation().y <= PHYS.ringOutY) {
          rangOut = true;
          break;
        }
      }
      assert.ok(rangOut, "Player walking past |x| > 55 on fairy_town must trigger ring-out");
    } finally {
      m.destroy();
      m.world.free();
    }
  },
);

e2eCase(
  {
    id: "T2-F03-3",
    tier: 2,
    featureIds: [3],
    title: "fairy_town 4-corner symmetry: quadrant box counts, areas, vault radii (<0.01m), and 100% pf/ assets",
  },
  async () => {
    const { MAPS } = await getSharedMapApi();
    const fairy = MAPS.fairy_town;
    assert.equal(fairy.vaults.length, 4);
    assert.equal(fairy.spawns.length, 4);
    assert.equal(fairy.dropPoints.length, 4);

    for (const p of fairy.props) {
      assert.ok(p.a.startsWith("pf/"), `fairy_town prop must use pf/ asset, got "${p.a}"`);
    }
    for (const b of fairy.boxes) {
      if (b.m) assert.ok(b.m.startsWith("pf/"), `fairy_town box.m must use pf/ asset, got "${b.m}"`);
    }

    const vRadii = fairy.vaults.map((v) => Math.hypot(v[0], v[2]));
    for (const r of vRadii) {
      assert.ok(Math.abs(r - vRadii[0]) < 0.01, `Vault radial mismatch: ${r} vs ${vRadii[0]}`);
    }

    const quadCount = [0, 0, 0, 0];
    const quadArea = [0, 0, 0, 0];
    for (const b of fairy.boxes) {
      const [x, , z] = b.pos;
      if (Math.abs(x) < 0.1 && Math.abs(z) < 0.1) continue;
      const q = x < 0 && z <= 0 ? 0 : x >= 0 && z < 0 ? 1 : x > 0 && z >= 0 ? 2 : 3;
      quadCount[q]++;
      quadArea[q] += b.size[0] * b.size[2];
    }
    for (let q = 1; q < 4; q++) {
      assert.equal(quadCount[q], quadCount[0], `Quadrant ${q} box count ${quadCount[q]} != ${quadCount[0]}`);
      assert.ok(
        Math.abs(quadArea[q] - quadArea[0]) < 0.01,
        `Quadrant ${q} area ${quadArea[q]} != ${quadArea[0]}`,
      );
    }
  },
);

e2eCase(
  {
    id: "T2-F03-4",
    tier: 2,
    featureIds: [3],
    title: "suburb squad mode reduces to 2 opposite vaults ([0],[2]) and 2 opposite spawns with identical path symmetry",
  },
  async () => {
    const { MAPS, mapForMode } = await getSharedMapApi();
    const full = MAPS.suburb;
    const sq = mapForMode(full, "squad");
    assert.equal(sq.vaults.length, 2);
    assert.equal(sq.spawns.length, 2);
    assert.deepEqual(sq.vaults[0], full.vaults[0]);
    assert.deepEqual(sq.vaults[1], full.vaults[2]);
    assert.deepEqual(sq.spawns[0], full.spawns[0]);
    assert.deepEqual(sq.spawns[1], full.spawns[2]);
    assert.ok(Math.abs(sq.vaults[0][0] + sq.vaults[1][0]) < 0.01);
    assert.ok(Math.abs(sq.vaults[0][2] + sq.vaults[1][2]) < 0.01);
  },
);

e2eCase(
  {
    id: "T2-F03-5",
    tier: 2,
    featureIds: [3],
    title: "pfDecor called with s=0 or s=-1 throws explicit 'must be > 0' error",
  },
  async () => {
    const { POLYFORK_BOUNDS, pfDecor } = await getSharedMapApi();
    const anyKey = Object.keys(POLYFORK_BOUNDS)[0];
    assert.throws(() => pfDecor(anyKey, 0, 0, 0, { s: 0 }), /must be > 0/);
    assert.throws(() => pfDecor(anyKey, 0, 0, 0, { s: -1 }), /must be > 0/);
  },
);

// ============================================================================
// Feature #4: A4.1 Rebuild wild_forest, toy_room & foam_range Boundaries (T2-F04-1..5)
// ============================================================================

e2eCase(
  {
    id: "T2-F04-1",
    tier: 2,
    featureIds: [4],
    title: "wild_forest river push zone exact edge: outside half-extent +0.01 returns NONE; inside -0.01 applies push",
  },
  async () => {
    const { MAPS, zoneEffect } = await getSharedMapApi();
    const forest = MAPS.wild_forest;
    const pushZone = forest.zones.find((z) => z.k === "push");
    assert.ok(pushZone, "Expected push river zone on wild_forest");

    const midY = (pushZone.y[0] + pushZone.y[1]) / 2;
    const edgeOut = zoneEffect(
      forest.zones,
      pushZone.c[0] + pushZone.size[0] / 2 + 0.01,
      midY,
      pushZone.c[1],
    );
    assert.equal(edgeOut.px, 0);
    assert.equal(edgeOut.pz, 0);

    const edgeIn = zoneEffect(
      forest.zones,
      pushZone.c[0] + pushZone.size[0] / 2 - 0.01,
      midY,
      pushZone.c[1],
    );
    assert.ok(Math.abs(edgeIn.px) + Math.abs(edgeIn.pz) > 0, "Expected river push just inside half-extent");
  },
);

e2eCase(
  {
    id: "T2-F04-2",
    tier: 2,
    featureIds: [4],
    title: "toy_room double-stacked central blocks (y > 1.6m) are preserved by defineMap and not collapsed",
  },
  async () => {
    const { MAPS, groundY } = await getSharedMapApi();
    const toy = MAPS.toy_room;
    const centerBoxes = toy.boxes.filter((b) => Math.abs(b.pos[0]) < 1 && Math.abs(b.pos[2]) < 1);
    const maxCenterTop = Math.max(...centerBoxes.map((b) => b.pos[1] + b.size[1] / 2));
    assert.ok(
      maxCenterTop > 1.6,
      `toy_room center structure collapsed (maxCenterTop=${maxCenterTop}); keepCenter/floor/island required`,
    );
    const gy = groundY(toy, 0, 0);
    assert.ok(gy !== null && gy > 1.6, `Expected toy_room groundY(0,0) > 1.6m, got ${gy}`);
  },
);

e2eCase(
  {
    id: "T2-F04-3",
    tier: 2,
    featureIds: [4],
    title: "foam_range spawns FOAM.maxGuns=4 on valid groundY outside pfSolid cover boxes, with >=1.5m pf/ cover",
  },
  async () => {
    const { FOAM, MAPS, PROFILES, groundY } = await getSharedMapApi();
    assert.equal(FOAM.maxGuns, 4);
    const foamMap = MAPS.foam_range;
    for (const p of foamMap.props) {
      assert.ok(p.a.startsWith("pf/"), `foam_range prop must use pf/ asset, got "${p.a}"`);
    }
    const coverBoxes = foamMap.boxes.filter((b) => b.kind === "crate" || b.kind === "wall" || b.kind === "block");
    for (const cb of coverBoxes) {
      assert.ok(cb.size[1] >= 1.5, `foam_range cover box height ${cb.size[1]} < 1.5m`);
    }

    process.env.NO_START_AUG = "1";
    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );
    const sent: Array<{ t: string; guns?: [number, number, number][] }> = [];
    const m = new MatchCtor(
      "FOAM2",
      "duo",
      "h0",
      false,
      PROFILES.hackathon_full,
      () => {},
      "foam_range",
    ) as {
      addPlayer: (...a: unknown[]) => unknown;
      start: (by: string) => Promise<void>;
      loop: NodeJS.Timeout;
      tick: (dt: number) => void;
      destroy: () => void;
      world: { free: () => void };
    };
    try {
      m.addPlayer("h0", "Sniper", "bear", false, (msg: { t: string; guns?: [number, number, number][] }) => sent.push(msg));
      await m.start("h0");
      clearInterval(m.loop);
      for (let i = 0; i < 10; i++) m.tick(1 / 60);

      const foamMsg = [...sent].reverse().find((x) => x.t === "foam" && Array.isArray(x.guns) && x.guns.length > 0);
      assert.ok(foamMsg && foamMsg.guns, "Expected S2C foam message with spawned guns on foam_range");
      assert.equal(foamMsg.guns.length, FOAM.maxGuns, `Expected FOAM.maxGuns=${FOAM.maxGuns} guns`);

      for (const [gx, , gz] of foamMsg.guns) {
        assert.ok(groundY(foamMap, gx, gz) !== null, `Foam gun at (${gx}, ${gz}) over void`);
        for (const cb of coverBoxes) {
          const buried =
            Math.abs(gx - cb.pos[0]) < cb.size[0] / 2 && Math.abs(gz - cb.pos[2]) < cb.size[2] / 2;
          assert.ok(!buried, `Foam gun at (${gx}, ${gz}) buried inside solid cover ${JSON.stringify(cb.pos)}`);
        }
      }
    } finally {
      m.destroy();
      m.world.free();
    }
  },
);

e2eCase(
  {
    id: "T2-F04-4",
    tier: 2,
    featureIds: [4],
    title: "foam_range buildDropGrid candidate count > 40 and all dropPoints respect >= 18m vault clearance & groundY",
  },
  async () => {
    const { MAPS, buildDropGrid, groundY } = await getSharedMapApi();
    const foam = MAPS.foam_range;
    const grid = buildDropGrid(foam);
    assert.ok(grid.cand.length > 40, `Expected foam_range drop candidates > 40, got ${grid.cand.length}`);
    const minBase = foam.dropMinBase ?? 18;
    for (const dp of foam.dropPoints) {
      assert.ok(groundY(foam, dp[0], dp[2]) !== null, `dropPoint ${JSON.stringify(dp)} has null groundY`);
      for (const v of foam.vaults) {
        const d = Math.hypot(dp[0] - v[0], dp[2] - v[2]);
        assert.ok(d >= minBase, `dropPoint ${JSON.stringify(dp)} too close to vault (${d.toFixed(2)}m < ${minBase}m)`);
      }
    }
  },
);

e2eCase(
  {
    id: "T2-F04-5",
    tier: 2,
    featureIds: [4],
    title: "wild_forest, toy_room, foam_range headless 60s bot soak: maxY < topBox+25 and 0 NaN positions",
  },
  async () => {
    const { MAPS, PROFILES } = await getSharedMapApi();
    process.env.NO_START_AUG = "1";
    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );

    for (const id of ["wild_forest", "toy_room", "foam_range"] as const) {
      const topY = Math.max(...MAPS[id].boxes.map((b) => b.pos[1] + b.size[1] / 2));
      const m = new MatchCtor(`SK${id.slice(0, 4).toUpperCase()}`, "duo", "h0", true, PROFILES.hackathon_full, () => {}, id) as {
        state: string;
        addPlayer: (...a: unknown[]) => unknown;
        start: (by: string) => Promise<void>;
        loop: NodeJS.Timeout;
        tick: (dt: number) => void;
        isDead: (p: unknown) => boolean;
        players: Map<string, { id: string; body?: { translation: () => { x: number; y: number; z: number } } }>;
        destroy: () => void;
        world: { free: () => void };
      };
      try {
        m.addPlayer("h0", "SoakP0", "bear", false, () => {});
        await m.start("h0");
        clearInterval(m.loop);

        let maxY = -1e9;
        for (let i = 0; i < 60 * 60 && m.state === "playing"; i++) {
          m.tick(1 / 60);
          for (const p of m.players.values()) {
            if (!p.body || m.isDead(p)) continue;
            const t = p.body.translation();
            assert.ok(
              Number.isFinite(t.x) && Number.isFinite(t.y) && Number.isFinite(t.z),
              `${id}: NaN/non-finite position for ${p.id} at tick ${i}: ${JSON.stringify(t)}`,
            );
            if (t.y > maxY) maxY = t.y;
          }
        }
        assert.ok(maxY < topY + 25, `${id}: sky launch detected (maxY=${maxY.toFixed(1)}, topY=${topY.toFixed(1)})`);
      } finally {
        m.destroy();
        m.world.free();
      }
    }
  },
);

// ============================================================================
// Feature #5: A4.2 Full 11-Map Audit, Thumbnails & Cleanup Boundaries (T2-F05-1..5)
// ============================================================================

e2eCase(
  {
    id: "T2-F05-1",
    tier: 2,
    featureIds: [5],
    title: "measure-polyfork.mjs --maps-dir with missing pf/ ref exits code 1 and names file, line, and key",
  },
  async () => {
    const iso = await createIsolatedEnv();
    try {
      const mapsDir = join(iso.dir, "maps");
      mkdirSync(mapsDir, { recursive: true });
      const fakeFile = join(mapsDir, "fake_missing.ts");
      const missingKey = "pf/missing-kit-000000/fake-prop-111111";
      writeFileSync(fakeFile, `// line 1\nexport const X = "${missingKey}";\n`, "utf8");

      const res = await runCli(process.execPath, [
        join(REPO_ROOT, "scripts", "measure-polyfork.mjs"),
        "--check",
        "--maps-dir",
        mapsDir,
      ]);
      assert.equal(res.code, 1, `Expected exit code 1, got ${res.code}`);
      const out = res.stderr + res.stdout;
      assert.ok(out.includes(missingKey), `Expected missing key in output, got:\n${out}`);
      assert.ok(out.includes("fake_missing.ts:2"), `Expected file:line (fake_missing.ts:2) in output, got:\n${out}`);
    } finally {
      await iso.cleanup();
    }
  },
);

e2eCase(
  {
    id: "T2-F05-2",
    tier: 2,
    featureIds: [5],
    title: "measure-polyfork.mjs rejects GLB with KHR_draco_mesh_compression in extensionsRequired",
  },
  async () => {
    const iso = await createIsolatedEnv();
    try {
      const pfDir = join(iso.dir, "polyfork", "test-kit-000000");
      const mapsDir = join(iso.dir, "maps");
      mkdirSync(pfDir, { recursive: true });
      mkdirSync(mapsDir, { recursive: true });

      const dracoGlb = buildMinimalGlb({
        asset: { version: "2.0" },
        extensionsRequired: ["KHR_draco_mesh_compression"],
        scenes: [{ nodes: [] }],
        nodes: [],
      });
      writeFileSync(join(pfDir, "draco-cube-123456.glb"), dracoGlb);

      const res = await runCli(process.execPath, [
        join(REPO_ROOT, "scripts", "measure-polyfork.mjs"),
        "--check",
        "--polyfork-dir",
        join(iso.dir, "polyfork"),
        "--maps-dir",
        mapsDir,
      ]);
      assert.notEqual(res.code, 0, "Expected measure-polyfork.mjs to reject Draco-compressed GLB");
      assert.match(res.stderr + res.stdout, /unsupported required glTF extension/i);
    } finally {
      await iso.cleanup();
    }
  },
);

e2eCase(
  {
    id: "T2-F05-3",
    tier: 2,
    featureIds: [5],
    title: "All GLBs referenced across all 11 maps are pf/ assets on disk with 0 gltf.skins (SkinnedMesh forbidden)",
  },
  async () => {
    const { MAPS, MAP_IDS, POLYFORK_BOUNDS } = await getSharedMapApi();
    assert.equal(MAP_IDS.length, 11);

    const referenced = new Set<string>();
    for (const id of MAP_IDS) {
      const m = MAPS[id];
      for (const b of m.boxes) {
        if (b.m) {
          assert.ok(b.m.startsWith("pf/"), `${id}: non-pf box.m "${b.m}"`);
          referenced.add(b.m);
        }
      }
      for (const p of m.props) {
        assert.ok(p.a.startsWith("pf/"), `${id}: non-pf prop.a "${p.a}"`);
        referenced.add(p.a);
      }
      for (const sw of m.sweepers) {
        assert.ok(sw.a.startsWith("pf/"), `${id}: non-pf sweeper.a "${sw.a}"`);
        referenced.add(sw.a);
      }
    }

    for (const key of referenced) {
      assert.ok(POLYFORK_BOUNDS[key], `Missing POLYFORK_BOUNDS entry for ${key}`);
      const glbPath = join(POLYFORK_ROOT, ...key.slice(3).split("/")) + ".glb";
      assert.ok(existsSync(glbPath), `Missing GLB file on disk: ${glbPath}`);
      const gltf = readGlbJson(glbPath);
      assert.equal(gltf.skins?.length ?? 0, 0, `${key}: SkinnedMesh (gltf.skins) is forbidden`);
    }
  },
);

e2eCase(
  {
    id: "T2-F05-4",
    tier: 2,
    featureIds: [5],
    title: "100%-night-color mesh passed to applyPolyforkNightZones + mergeStatic leaves non-empty geometry & pf-night-* material",
  },
  async () => {
    await withNodeWebEnv(async () => {
      const assetsMod = await loadModule("apps/web/src/engine/assets.ts");
      const kitMod = await loadModule("apps/web/src/engine/scene-kit.ts");
      const applyNight = requireExport<(key: string, root: THREE.Object3D) => void>(
        assetsMod,
        "applyPolyforkNightZones",
        "apps/web/src/engine/assets.ts",
      );
      const mergeStatic = requireExport<(root: THREE.Object3D) => THREE.Object3D>(
        kitMod,
        "mergeStatic",
        "apps/web/src/engine/scene-kit.ts",
      );

      const ccKey = "pf/space-base-kit-cf65de/command-center-e65850";
      const allNightGeo = new THREE.BufferGeometry();
      const lin = new THREE.Color("#4fc4cc");
      allNightGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3),
      );
      allNightGeo.setAttribute(
        "color",
        new THREE.BufferAttribute(new Float32Array(Array.from({ length: 6 }, () => [lin.r, lin.g, lin.b]).flat()), 3),
      );
      const mesh = new THREE.Mesh(
        allNightGeo,
        new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, vertexColors: true }),
      );
      const root = new THREE.Group();
      root.add(mesh);

      applyNight(ccKey, root);

      let meshCount = 0;
      const nightMats: THREE.MeshStandardMaterial[] = [];
      root.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh) return;
        meshCount++;
        assert.ok(m.geometry.getAttribute("position").count > 0, "100%-night mesh must not have empty BufferGeometry");
        if (!Array.isArray(m.material) && m.material.name.startsWith("pf-night-")) {
          nightMats.push(m.material as THREE.MeshStandardMaterial);
        }
      });
      assert.ok(meshCount >= 1 && nightMats.length >= 1, "Expected pf-night-* material on 100%-night mesh");

      const merged = mergeStatic(root);
      let mergedNightCount = 0;
      merged.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh && !Array.isArray(m.material) && m.material.name.startsWith("pf-night-")) {
          assert.ok((m.material as THREE.MeshStandardMaterial).userData.pfNightIntensity > 0);
          mergedNightCount++;
        }
      });
      assert.equal(mergedNightCount, 1, "mergeStatic must preserve pf-night-* material");
    });
  },
);

e2eCase(
  {
    id: "T2-F05-5",
    tier: 2,
    featureIds: [5],
    title: "All 11 maps respect <= 180 draw calls budget, valid thumbnails, and COLLIDERS === {}",
  },
  async () => {
    const { COLLIDERS, MAPS, MAP_IDS, RAW_MAPS } = await getSharedMapApi();
    assert.equal(Object.keys(COLLIDERS).length, 0, "COLLIDERS in colliders.ts must be empty {}");
    for (const id of MAP_IDS) {
      assert.equal(MAPS[id].boxes.length, RAW_MAPS[id].boxes.length, `${id}: RAW_MAPS vs MAPS box count mismatch`);
    }

    await withNodeWebEnv(async () => {
      const assetsMod = await loadModule("apps/web/src/engine/assets.ts");
      const kitMod = await loadModule("apps/web/src/engine/scene-kit.ts");
      const loadMapModels = requireExport<(keys: Iterable<string>) => Promise<void>>(
        assetsMod,
        "loadMapModels",
        "apps/web/src/engine/assets.ts",
      );
      const getMissing = requireExport<() => string[]>(
        assetsMod,
        "getMissingMapModels",
        "apps/web/src/engine/assets.ts",
      );
      const mapModels = requireExport<Map<string, THREE.Object3D>>(
        assetsMod,
        "mapModels",
        "apps/web/src/engine/assets.ts",
      );
      const mergeStatic = requireExport<(root: THREE.Object3D) => THREE.Object3D>(
        kitMod,
        "mergeStatic",
        "apps/web/src/engine/scene-kit.ts",
      );

      for (const id of MAP_IDS) {
        const md = MAPS[id];
        const keys = [
          ...md.boxes.filter((b) => b.m).map((b) => b.m!),
          ...md.props.map((p) => p.a),
          ...md.sweepers.map((s) => s.a),
        ];
        await loadMapModels(keys);
        const missing = getMissing().filter((k) => keys.includes(k));
        assert.deepEqual(missing, [], `${id}: missing models: ${missing.join(", ")}`);

        const pg = new THREE.Group();
        for (const pd of md.props) {
          const src = mapModels.get(pd.a);
          assert.ok(src, `${id}: mapModels missing ${pd.a}`);
          const o = src.clone(true);
          o.scale.setScalar(pd.s ?? 1);
          const g = new THREE.Group();
          g.add(o);
          g.position.set(...pd.p);
          g.rotation.y = pd.ry ?? 0;
          pg.add(g);
        }
        const mergedProps = mergeStatic(pg);
        let propMeshes = 0;
        mergedProps.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) propMeshes++;
        });

        let sweeperMeshes = 0;
        for (const sw of md.sweepers) {
          const src = mapModels.get(sw.a);
          assert.ok(src, `${id}: mapModels missing sweeper ${sw.a}`);
          const ms = mergeStatic(src.clone(true));
          ms.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) sweeperMeshes++;
          });
        }

        const visibleNonStairBoxes = md.boxes.filter((b) => !b.hidden && b.kind !== "stair").length;
        const hasStairs = md.boxes.some((b) => !b.hidden && b.kind === "stair") ? 1 : 0;
        const estimatedDrawCalls =
          propMeshes +
          sweeperMeshes +
          visibleNonStairBoxes +
          hasStairs +
          md.vaults.length * 2 +
          md.zones.length +
          md.movers.length +
          md.levers.length * 2 +
          16;
        assert.ok(estimatedDrawCalls <= 180, `${id}: estimated draw calls ${estimatedDrawCalls} > 180`);

        const thumbPath = join(MAP_THUMBS_DIR, `${id}.jpg`);
        assert.ok(existsSync(thumbPath), `Missing map thumbnail: ${thumbPath}`);
        const thumbBuf = readFileSync(thumbPath);
        assert.ok(thumbBuf.length > 5000 && thumbBuf[0] === 0xff && thumbBuf[1] === 0xd8, `${id}: invalid JPEG`);
      }
    });
  },
);

// ============================================================================
// Feature #6: B1.1 Atomic Serial Scarcity & Provenance Boundaries (T2-F06-1..5)
// ============================================================================

e2eCase(
  {
    id: "T2-F06-1",
    tier: 2,
    featureIds: [6],
    title: "NFT supply cap (50): #50 succeeds with serialNo=50, #51 fails SUPPLY_EXHAUSTED, openCrate skips exhausted NFT",
  },
  async () => {
    const iso = await createIsolatedEnv();
    try {
      const out = await runLootSubprocess<{
        s1: { serialNo: number; maxSupply: number | null };
        s50: { serialNo: number; maxSupply: number | null };
        err51: string;
        crateOk: boolean;
        crateItemId: string;
        nftMaxSerial: number;
      }>(
        iso.dbPath,
        iso.env,
        `
          const s1 = loot.grantLootItem("w:W_CAP50", "nft_classic_1", "crate");
          let last = s1;
          for (let i = 2; i <= 50; i++) {
            last = loot.grantLootItem("w:W_CAP50", "nft_classic_1", "crate");
          }
          let err51 = "";
          try {
            loot.grantLootItem("w:W_CAP50", "nft_classic_1", "crate");
          } catch (e) {
            err51 = e.message;
          }
          loot.grantCrate("w:W_CAP50", "classic", 3);
          loot.grantKey("w:W_CAP50", "common", 3);
          const openRes = loot.openCrateAtomic("w:W_CAP50", "classic");
          const inv = loot.getInventory("w:W_CAP50");
          const nftMaxSerial = Math.max(...inv.items.filter(x => x.itemId === "nft_classic_1").map(x => x.serialNo ?? 0));
          return {
            s1: { serialNo: s1.serialNo, maxSupply: s1.maxSupply },
            s50: { serialNo: last.serialNo, maxSupply: last.maxSupply },
            err51,
            crateOk: openRes.ok,
            crateItemId: openRes.ok ? openRes.instance.itemId : "",
            nftMaxSerial,
          };
        `,
      );

      assert.equal(out.s1.serialNo, 1);
      assert.equal(out.s1.maxSupply, 50);
      assert.equal(out.s50.serialNo, 50);
      assert.equal(out.s50.maxSupply, 50);
      assert.match(out.err51, /SUPPLY_EXHAUSTED/);
      assert.equal(out.crateOk, true, "openCrate should succeed by skipping exhausted nft_classic_1");
      assert.notEqual(out.crateItemId, "nft_classic_1");
      assert.equal(out.nftMaxSerial, 50);
    } finally {
      await iso.cleanup();
    }
  },
);

e2eCase(
  {
    id: "T2-F06-2",
    tier: 2,
    featureIds: [6],
    title: "Supply cap boundaries: legendary=100, epic=250 (#250 succeeds, #251 throws SUPPLY_EXHAUSTED), nft overrides rarity",
  },
  async () => {
    const iso = await createIsolatedEnv();
    try {
      const out = await runLootSubprocess<{
        maxSupply: { nft: number; legendary: number; epic: number };
        legCap: number | null;
        epicCap: number | null;
        nftLegCap: number | null;
        epic250: { serialNo: number; maxSupply: number | null };
        epicErr251: string;
        nftLeg50: { serialNo: number; maxSupply: number | null };
        nftLegErr51: string;
      }>(
        iso.dbPath,
        iso.env,
        `
          const legCap = shared.itemMaxSupply({ id: "x_leg", crateId: "royal", name: "X", rarity: "legendary", category: "weapon_skin", floorLamports: 1, desc: "" });
          const epicCap = shared.itemMaxSupply({ id: "x_epi", crateId: "classic", name: "Y", rarity: "epic", category: "accessory", floorLamports: 1, desc: "" });
          const nftLegCap = shared.itemMaxSupply(shared.ITEM_BY_ID["nft_classic_2"]);

          let epicLast;
          for (let i = 1; i <= 250; i++) {
            epicLast = loot.grantLootItem("w:W_CAPS", "amulet_star", "crate");
          }
          let epicErr251 = "";
          try {
            loot.grantLootItem("w:W_CAPS", "amulet_star", "crate");
          } catch (e) {
            epicErr251 = e.message;
          }

          let nftLast;
          for (let i = 1; i <= 50; i++) {
            nftLast = loot.grantLootItem("w:W_CAPS", "nft_classic_2", "crate");
          }
          let nftLegErr51 = "";
          try {
            loot.grantLootItem("w:W_CAPS", "nft_classic_2", "crate");
          } catch (e) {
            nftLegErr51 = e.message;
          }

          return {
            maxSupply: shared.MAX_SUPPLY,
            legCap,
            epicCap,
            nftLegCap,
            epic250: { serialNo: epicLast.serialNo, maxSupply: epicLast.maxSupply },
            epicErr251,
            nftLeg50: { serialNo: nftLast.serialNo, maxSupply: nftLast.maxSupply },
            nftLegErr51,
          };
        `,
      );

      assert.equal(out.maxSupply.nft, 50);
      assert.equal(out.maxSupply.legendary, 100);
      assert.equal(out.maxSupply.epic, 250);
      assert.equal(out.legCap, 100);
      assert.equal(out.epicCap, 250);
      assert.equal(out.nftLegCap, 50);
      assert.equal(out.epic250.serialNo, 250);
      assert.equal(out.epic250.maxSupply, 250);
      assert.match(out.epicErr251, /SUPPLY_EXHAUSTED/);
      assert.equal(out.nftLeg50.serialNo, 50);
      assert.equal(out.nftLeg50.maxSupply, 50);
      assert.match(out.nftLegErr51, /SUPPLY_EXHAUSTED/);
    } finally {
      await iso.cleanup();
    }
  },
);

e2eCase(
  {
    id: "T2-F06-3",
    tier: 2,
    featureIds: [6],
    title: "Unlimited common/uncommon/rare beyond 250: #251 succeeds with serialNo=251 and maxSupply=null",
  },
  async () => {
    const iso = await createIsolatedEnv();
    try {
      const out = await runLootSubprocess<{
        common251: { serialNo: number; maxSupply: number | null };
        uncommon251: { serialNo: number; maxSupply: number | null };
        rare251: { serialNo: number; maxSupply: number | null };
      }>(
        iso.dbPath,
        iso.env,
        `
          let c, u, r;
          for (let i = 1; i <= 251; i++) {
            c = loot.grantLootItem("w:W_UNLIM", "wood_log", "crate");
            u = loot.grantLootItem("w:W_UNLIM", "sword_short", "crate");
            r = loot.grantLootItem("w:W_UNLIM", "sword_katana", "crate");
          }
          return {
            common251: { serialNo: c.serialNo, maxSupply: c.maxSupply },
            uncommon251: { serialNo: u.serialNo, maxSupply: u.maxSupply },
            rare251: { serialNo: r.serialNo, maxSupply: r.maxSupply },
          };
        `,
      );

      assert.equal(out.common251.serialNo, 251);
      assert.equal(out.common251.maxSupply, null);
      assert.equal(out.uncommon251.serialNo, 251);
      assert.equal(out.uncommon251.maxSupply, null);
      assert.equal(out.rare251.serialNo, 251);
      assert.equal(out.rare251.maxSupply, null);
    } finally {
      await iso.cleanup();
    }
  },
);

e2eCase(
  {
    id: "T2-F06-4",
    tier: 2,
    featureIds: [6],
    title: "Concurrent openCrate burst (20 parallel WS opens) + BEGIN IMMEDIATE serial uniqueness & contiguity",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const kp = createTestKeypair();
      const { client, pubkey } = await connectWithSiws(srv.wsUrl, kp);
      const extraClients: WsClient[] = [];
      try {
        // Grant 20 classic crates & 20 common keys via isolated DB, then open 20 concurrently over 4 WS sockets
        const db = openSqlite(srv.dbPath);
        try {
          const now = Date.now();
          db.prepare(
            `INSERT INTO player_crates (player_id, crate_id, qty, updated_at) VALUES (?, 'classic', 20, ?)
             ON CONFLICT(player_id, crate_id) DO UPDATE SET qty = 20, updated_at = ?`,
          ).run(`w:${pubkey}`, now, now);
          db.prepare(
            `INSERT INTO player_keys (player_id, rarity, qty, updated_at) VALUES (?, 'common', 20, ?)
             ON CONFLICT(player_id, rarity) DO UPDATE SET qty = 20, updated_at = ?`,
          ).run(`w:${pubkey}`, now, now);
        } finally {
          db.close();
        }

        const auth1 = await connectWithSiws(srv.wsUrl, kp);
        const auth2 = await connectWithSiws(srv.wsUrl, kp);
        const auth3 = await connectWithSiws(srv.wsUrl, kp);
        extraClients.push(auth1.client, auth2.client, auth3.client);
        const sockets = [client, auth1.client, auth2.client, auth3.client];
        for (const s of sockets) s.drain();

        const openWaiters = Array.from({ length: 20 }, (_, i) => {
          const sock = sockets[i % sockets.length];
          const p = sock.waitForMsg<{ t: "crateOpened"; instance: { itemId: string; serialNo: number } }>(
            "crateOpened",
            10_000,
          );
          sock.sendRaw({ t: "openCrate", crateId: "classic" });
          return p;
        });

        const opened = await Promise.all(openWaiters);
        assert.equal(opened.length, 20);

        const verifyDb = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const rows = verifyDb
            .prepare("SELECT item_id, season_id, serial_no FROM player_nft_items WHERE player_id = ?")
            .all(`w:${pubkey}`) as Array<{ item_id: string; season_id: string; serial_no: number }>;
          assert.equal(rows.length, 20);

          const byGroup = new Map<string, number[]>();
          for (const r of rows) {
            const k = `${r.item_id}:${r.season_id}`;
            const arr = byGroup.get(k) ?? [];
            arr.push(r.serial_no);
            byGroup.set(k, arr);
          }
          for (const [k, serials] of byGroup) {
            const sorted = [...serials].sort((a, b) => a - b);
            assert.deepEqual(
              sorted,
              Array.from({ length: sorted.length }, (_, idx) => idx + 1),
              `Non-contiguous or duplicate serials for ${k}: ${JSON.stringify(sorted)}`,
            );
          }
        } finally {
          verifyDb.close();
        }
      } finally {
        await client.close();
        for (const c of extraClients) await c.close();
      }
    } finally {
      await srv.close();
    }

    // Also verify true multi-process BEGIN IMMEDIATE contention on the exact same (item_id, season_id)
    const iso = await createIsolatedEnv();
    try {
      await runLootSubprocess(iso.dbPath, iso.env, `return true;`); // ensure schema initialized
      await Promise.all(
        Array.from({ length: 4 }, (_, w) =>
          runLootSubprocess(
            iso.dbPath,
            iso.env,
            `
              for (let i = 0; i < 5; i++) {
                loot.grantLootItem("w:W_RACE_" + ${w}, "amulet_star", "crate");
              }
              return true;
            `,
          ),
        ),
      );
      const db = openSqlite(iso.dbPath, { readOnly: true });
      try {
        const rows = db
          .prepare("SELECT serial_no FROM player_nft_items WHERE item_id = 'amulet_star' ORDER BY serial_no ASC")
          .all() as Array<{ serial_no: number }>;
        assert.deepEqual(
          rows.map((r) => r.serial_no),
          Array.from({ length: 20 }, (_, i) => i + 1),
        );
      } finally {
        db.close();
      }
    } finally {
      await iso.cleanup();
    }
  },
);

e2eCase(
  {
    id: "T2-F06-5",
    tier: 2,
    featureIds: [6],
    title: "Season boundary (season_id='S2' vs 'S1'): S2 serial sequence resets to 1 independently of S1",
  },
  async () => {
    const iso = await createIsolatedEnv();
    try {
      const out = await runLootSubprocess<{
        s1a: { serialNo: number; seasonId: string };
        s1b: { serialNo: number; seasonId: string };
        s2a: { serialNo: number; seasonId: string };
        s1c: { serialNo: number; seasonId: string };
      }>(
        iso.dbPath,
        iso.env,
        `
          const s1a = loot.grantLootItem("w:W_S", "amulet_star", "crate", { seasonId: "S1" });
          const s1b = loot.grantLootItem("w:W_S", "amulet_star", "crate", { seasonId: "S1" });
          const s2a = loot.grantLootItem("w:W_S", "amulet_star", "crate", { seasonId: "S2" });
          const s1c = loot.grantLootItem("w:W_S", "amulet_star", "crate", { seasonId: "S1" });
          return {
            s1a: { serialNo: s1a.serialNo, seasonId: s1a.seasonId },
            s1b: { serialNo: s1b.serialNo, seasonId: s1b.seasonId },
            s2a: { serialNo: s2a.serialNo, seasonId: s2a.seasonId },
            s1c: { serialNo: s1c.serialNo, seasonId: s1c.seasonId },
          };
        `,
      );

      assert.equal(out.s1a.serialNo, 1);
      assert.equal(out.s1a.seasonId, "S1");
      assert.equal(out.s1b.serialNo, 2);
      assert.equal(out.s2a.serialNo, 1);
      assert.equal(out.s2a.seasonId, "S2");
      assert.equal(out.s1c.serialNo, 3);
      assert.equal(out.s1c.seasonId, "S1");
    } finally {
      await iso.cleanup();
    }
  },
);

// ============================================================================
// Feature #7: B1.2 3D Equipped Loot Sockets Boundaries (T2-F07-1..5)
// ============================================================================

e2eCase(
  {
    id: "T2-F07-1",
    tier: 2,
    featureIds: [7],
    title: "equipLoot with unowned or another player's instanceId is rejected (EQUIP_FAILED) and roster stays empty",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const a = await connectWithSiws(srv.wsUrl);
      const b = await connectWithSiws(srv.wsUrl);
      try {
        a.client.sendRaw({ t: "adminGrant" });
        const invA = await a.client.waitForMsg<{ t: "invState"; items: Array<{ instanceId: string }> }>("invState");
        assert.ok(invA.items.length > 0);
        const itemA = invA.items[0].instanceId;

        b.client.sendRaw({ t: "equipLoot", instanceId: itemA });
        const errOther = await b.client.waitForError("EQUIP_FAILED");
        assert.equal(errOther.code, "EQUIP_FAILED");

        b.client.sendRaw({ t: "equipLoot", instanceId: "nonexistent-instance-xyz" });
        const errFake = await b.client.waitForError("EQUIP_FAILED");
        assert.equal(errFake.code, "EQUIP_FAILED");

        b.client.sendRaw({ t: "getInv" });
        const invB = await b.client.waitForMsg<{ t: "invState"; items: Array<{ equipped: boolean }> }>("invState");
        assert.equal(invB.items.filter((i) => i.equipped).length, 0);

        b.client.sendRaw({ t: "create", name: "PlayerB", animal: "bear", mode: "duo", bots: false });
        const lobby = await b.client.waitForMsg<{
          t: "lobby";
          players: Array<{ name: string; equippedItem?: unknown }>;
        }>("lobby");
        const bLobby = lobby.players.find((p) => p.name === "PlayerB");
        assert.ok(bLobby);
        assert.equal(bLobby.equippedItem ?? null, null);
      } finally {
        await a.client.close();
        await b.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F07-2",
    tier: 2,
    featureIds: [7],
    title: "equipLoot for an item listed on marketplace (listed_id IS NOT NULL) is rejected and stays unequipped",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const a = await connectWithSiws(srv.wsUrl);
      try {
        a.client.sendRaw({ t: "adminGrant" });
        const inv1 = await a.client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string; itemId: string }>;
        }>("invState");
        const target = inv1.items.find((i) => i.itemId === "sword_katana") ?? inv1.items[0];
        assert.ok(target);

        a.client.sendRaw({ t: "equipLoot", instanceId: target.instanceId });
        const invEq = await a.client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string; equipped: boolean }>;
        }>("invState");
        assert.equal(invEq.items.find((i) => i.instanceId === target.instanceId)?.equipped, true);

        a.client.sendRaw({
          t: "marketList",
          instanceId: target.instanceId,
          kind: "fixed",
          priceLamports: 50_000_000,
        });
        const invListed = await a.client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string; equipped: boolean; listedId: string | null }>;
        }>("invState");
        const listedRow = invListed.items.find((i) => i.instanceId === target.instanceId);
        assert.ok(listedRow?.listedId, "Expected listedId to be populated");
        assert.equal(listedRow.equipped, false, "Listing item must auto-unequip it");

        a.client.sendRaw({ t: "equipLoot", instanceId: target.instanceId });
        const err = await a.client.waitForError("EQUIP_FAILED");
        assert.equal(err.code, "EQUIP_FAILED");

        a.client.sendRaw({ t: "getInv" });
        const invAfter = await a.client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string; equipped: boolean }>;
        }>("invState");
        assert.equal(invAfter.items.find((i) => i.instanceId === target.instanceId)?.equipped, false);
      } finally {
        await a.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F07-3",
    tier: 2,
    featureIds: [7],
    title: "Client-spoofed equippedItem in create/join/quick/practice is ignored; server resolves exclusively from lootstore",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const host = await connectWithSiws(srv.wsUrl);
      const joiner = await connectWithSiws(srv.wsUrl);
      const spoofed = { itemId: "nft_void_2", rarity: "legendary", socket: "orbit", serialNo: 1, maxSupply: 50 };
      try {
        host.client.sendRaw({
          t: "create",
          name: "SpoofHost",
          animal: "bear",
          mode: "duo",
          bots: false,
          equippedItem: spoofed,
        });
        const lobby1 = await host.client.waitForMsg<{
          t: "lobby";
          code: string;
          players: Array<{ name: string; equippedItem?: unknown }>;
        }>("lobby");
        assert.equal(lobby1.players.find((p) => p.name === "SpoofHost")?.equippedItem ?? null, null);

        joiner.client.sendRaw({
          t: "join",
          code: lobby1.code,
          name: "SpoofJoin",
          animal: "cat",
          equippedItem: spoofed,
        });
        const lobby2 = await joiner.client.waitForMsg<{
          t: "lobby";
          players: Array<{ name: string; equippedItem?: unknown }>;
        }>("lobby");
        assert.equal(lobby2.players.find((p) => p.name === "SpoofJoin")?.equippedItem ?? null, null);

        joiner.client.sendRaw({ t: "ready", on: true });
        await host.client.waitForMsg(
          (m) => m.t === "lobby" && Array.isArray(m.players) && (m.players as Array<{ ready: boolean }>).every((p) => p.ready),
        );
        host.client.sendRaw({ t: "start" });
        const roster = await host.client.waitForMsg<{
          t: "roster";
          entries: Array<{ name: string; equippedItem?: unknown }>;
        }>("roster", 8000);
        for (const e of roster.entries) {
          assert.equal(e.equippedItem ?? null, null, `Spoofed equippedItem leaked into roster for ${e.name}`);
        }

        // Also verify practice payload spoof is ignored
        const pract = await WsClient.connect(srv.wsUrl);
        try {
          await pract.waitForMsg("welcome");
          pract.sendRaw({ t: "practice", name: "SpoofPract", animal: "fox", equippedItem: spoofed });
          const pLobby = await pract.waitForMsg<{
            t: "lobby";
            players: Array<{ name: string; equippedItem?: unknown }>;
          }>("lobby");
          assert.equal(pLobby.players.find((p) => p.name === "SpoofPract")?.equippedItem ?? null, null);
        } finally {
          await pract.close();
        }
      } finally {
        await host.client.close();
        await joiner.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F07-4",
    tier: 2,
    featureIds: [7],
    title: "Equipping an nft category item maps cleanly to orbit socket without throwing on missing GLB",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const { client } = await connectWithSiws(srv.wsUrl);
      try {
        client.sendRaw({ t: "adminGrant" });
        const inv = await client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string; itemId: string }>;
        }>("invState");
        const nft = inv.items.find((i) => i.itemId === "nft_classic_1");
        assert.ok(nft, "Expected nft_classic_1 in admin inventory");

        client.sendRaw({ t: "equipLoot", instanceId: nft.instanceId });
        const invAfter = await client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string; equipped: boolean }>;
        }>("invState");
        assert.equal(invAfter.items.find((i) => i.instanceId === nft.instanceId)?.equipped, true);

        client.sendRaw({ t: "create", name: "NftHost", animal: "bear", mode: "duo", bots: false });
        await client.waitForMsg("lobby");
        client.sendRaw({ t: "start" });
        const roster = await client.waitForMsg<{
          t: "roster";
          entries: Array<{ name: string; equippedItem?: { itemId: string; socket: string } | null }>;
        }>("roster", 8000);
        const me = roster.entries.find((e) => e.name === "NftHost");
        assert.ok(me?.equippedItem, "Expected equippedItem on roster for NFT");
        assert.equal(me.equippedItem.itemId, "nft_classic_1");
        assert.equal(me.equippedItem.socket, "orbit");
      } finally {
        await client.close();
      }
    } finally {
      await srv.close();
    }

    // Also verify assets.ts loadLootModel("nft_classic_1") resolves null cleanly without throwing
    await withNodeWebEnv(async () => {
      const assetsMod = await loadModule("apps/web/src/engine/assets.ts");
      const loadLootModel = requireExport<(id: string) => Promise<unknown>>(
        assetsMod,
        "loadLootModel",
        "apps/web/src/engine/assets.ts",
      );
      const res = await loadLootModel("nft_classic_1");
      assert.equal(res, null, "NFT item with no .glb must return null cleanly in loadLootModel");
    });
  },
);

e2eCase(
  {
    id: "T2-F07-5",
    tier: 2,
    featureIds: [7],
    title: "Binary snapshot size remains exactly 29 bytes/player across 8 players with equipped items & round-trips cleanly",
  },
  async () => {
    const codec = await loadModule("packages/shared/src/codec.ts");
    const encodeSnapshot = requireExport<(s: unknown, roster: unknown[]) => Uint8Array>(
      codec,
      "encodeSnapshot",
      "packages/shared/src/codec.ts",
    );
    const decodeSnapshot = requireExport<(buf: ArrayBuffer, roster: unknown[]) => { players: Array<{ id: string; equippedItem?: unknown }> }>(
      codec,
      "decodeSnapshot",
      "packages/shared/src/codec.ts",
    );

    const sockets = ["head", "back", "orbit", "hand"] as const;
    const rosterBase = Array.from({ length: 8 }, (_, i) => ({
      id: `p${i}`,
      name: `P${i}`,
      team: i % 4,
      animal: "bear",
      bot: false,
    }));
    const rosterEquipped = rosterBase.map((r, i) => ({
      ...r,
      equippedItem: {
        itemId: "sword_katana",
        rarity: "legendary",
        socket: sockets[i % 4],
        serialNo: i + 1,
        maxSupply: 100,
        streamerTag: "Milky",
      },
    }));

    const snap = {
      t: "snap",
      time: 12.5,
      ackSeq: 42,
      coins: [],
      vaults: [
        { team: 0, bank: 1, cracked: false },
        { team: 1, bank: 0, cracked: false },
        { team: 2, bank: 2, cracked: false },
        { team: 3, bank: 0, cracked: false },
      ],
      fx: [],
      hazards: [],
      treasures: [],
      zone: null,
      collapsed: false,
      players: rosterBase.map((r, i) => ({
        id: r.id,
        name: r.name,
        team: r.team,
        animal: r.animal,
        p: [i * 2, 1, -i],
        q: [0, 0, 0, 1],
        v: [0, 0, 0],
        carry: 0,
        dazed: false,
        dead: false,
        grabbing: null,
        punching: false,
        stealing: 0,
        marked: false,
        scale: 1,
        bot: false,
      })),
    };

    const bytesPlain = encodeSnapshot(snap, rosterBase);
    const bytesEquipped = encodeSnapshot(snap, rosterEquipped);
    assert.equal(bytesEquipped.byteLength, bytesPlain.byteLength, "equippedItem must add 0 bytes to binary snapshot");

    // Verify exact 29 bytes/player delta when adding 1 player
    const snap7 = { ...snap, players: snap.players.slice(0, 7) };
    const bytes7 = encodeSnapshot(snap7, rosterEquipped);
    assert.equal(bytesEquipped.byteLength - bytes7.byteLength, 29, "Snapshot stride per player must remain 29 bytes");

    const ab = new ArrayBuffer(bytesEquipped.byteLength);
    new Uint8Array(ab).set(bytesEquipped);
    const decoded = decodeSnapshot(ab, rosterEquipped);
    assert.equal(decoded.players.length, 8);
    assert.deepEqual(decoded.players[0].equippedItem, rosterEquipped[0].equippedItem);
  },
);

// ============================================================================
// Feature #8: B1.3 Atomic 30s Stream Drop Crates & fid Merge Boundaries (T2-F08-1..5)
// ============================================================================

e2eCase(
  {
    id: "T2-F08-1",
    tier: 2,
    featureIds: [8],
    title: "totalSlots exhaustion (totalSlots=2, 3 distinct fids): #1/#2 succeed, #3 gets DROP_EXHAUSTED, DB has 2 claims",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const dropId = seedStreamDropInDb(srv.dbPath, {
        totalSlots: 2,
        expiresAt: Date.now() + 30_000,
        crateId: "classic",
        rarity: "common",
        streamerTag: "CapTwo",
      });

      const clients = await Promise.all([
        WsClient.connect(srv.wsUrl),
        WsClient.connect(srv.wsUrl),
        WsClient.connect(srv.wsUrl),
      ]);
      try {
        for (const c of clients) await c.waitForMsg("welcome");

        clients[0].sendRaw({ t: "claimStreamDrop", dropId, fid: "fid_exhaust_01" });
        const c1 = await clients[0].waitForMsg<{ t: "streamDropClaimed"; claimedCount: number; totalSlots: number }>(
          "streamDropClaimed",
        );
        assert.equal(c1.claimedCount, 1);
        assert.equal(c1.totalSlots, 2);

        clients[1].sendRaw({ t: "claimStreamDrop", dropId, fid: "fid_exhaust_02" });
        const c2 = await clients[1].waitForMsg<{ t: "streamDropClaimed"; claimedCount: number; totalSlots: number }>(
          "streamDropClaimed",
        );
        assert.equal(c2.claimedCount, 2);
        assert.equal(c2.totalSlots, 2);

        clients[2].sendRaw({ t: "claimStreamDrop", dropId, fid: "fid_exhaust_03" });
        const err3 = await clients[2].waitForError("DROP_EXHAUSTED");
        assert.equal(err3.code, "DROP_EXHAUSTED");

        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const dropRow = db.prepare("SELECT claimed_count FROM stream_drops WHERE drop_id = ?").get(dropId) as {
            claimed_count: number;
          };
          const claimsRow = db
            .prepare("SELECT COUNT(*) as cnt FROM stream_drop_claims WHERE drop_id = ?")
            .get(dropId) as { cnt: number };
          assert.equal(dropRow.claimed_count, 2);
          assert.equal(claimsRow.cnt, 2);
        } finally {
          db.close();
        }
      } finally {
        for (const c of clients) await c.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F08-2",
    tier: 2,
    featureIds: [8],
    title: "Duplicate claim by same fid or same wallet returns ALREADY_CLAIMED without incrementing claimedCount",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const dropId = seedStreamDropInDb(srv.dbPath, {
        totalSlots: 5,
        expiresAt: Date.now() + 30_000,
      });

      const anon = await WsClient.connect(srv.wsUrl);
      const authed = await connectWithSiws(srv.wsUrl);
      try {
        await anon.waitForMsg("welcome");
        anon.sendRaw({ t: "claimStreamDrop", dropId, fid: "fid_dup_0001" });
        const ok1 = await anon.waitForMsg<{ t: "streamDropClaimed"; claimedCount: number }>("streamDropClaimed");
        assert.equal(ok1.claimedCount, 1);

        anon.sendRaw({ t: "claimStreamDrop", dropId, fid: "fid_dup_0001" });
        const errAnon = await anon.waitForError("ALREADY_CLAIMED");
        assert.equal(errAnon.code, "ALREADY_CLAIMED");

        authed.client.sendRaw({ t: "claimStreamDrop", dropId });
        const ok2 = await authed.client.waitForMsg<{ t: "streamDropClaimed"; claimedCount: number }>("streamDropClaimed");
        assert.equal(ok2.claimedCount, 2);

        authed.client.sendRaw({ t: "claimStreamDrop", dropId });
        const errWallet = await authed.client.waitForError("ALREADY_CLAIMED");
        assert.equal(errWallet.code, "ALREADY_CLAIMED");

        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const row = db.prepare("SELECT claimed_count FROM stream_drops WHERE drop_id = ?").get(dropId) as {
            claimed_count: number;
          };
          assert.equal(row.claimed_count, 2);
        } finally {
          db.close();
        }
      } finally {
        await anon.close();
        await authed.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F08-3",
    tier: 2,
    featureIds: [8],
    title: "Expired Stream Drop (now > expiresAt) returns DROP_EXPIRED and does not increment claimedCount",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const dropId = seedStreamDropInDb(srv.dbPath, {
        totalSlots: 10,
        expiresAt: Date.now() - 100,
      });

      const client = await WsClient.connect(srv.wsUrl);
      try {
        await client.waitForMsg("welcome");
        client.sendRaw({ t: "claimStreamDrop", dropId, fid: "fid_expired_01" });
        const err = await client.waitForError("DROP_EXPIRED");
        assert.equal(err.code, "DROP_EXPIRED");

        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const row = db.prepare("SELECT claimed_count FROM stream_drops WHERE drop_id = ?").get(dropId) as {
            claimed_count: number;
          };
          assert.equal(row.claimed_count, 0);
        } finally {
          db.close();
        }
      } finally {
        await client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F08-4",
    tier: 2,
    featureIds: [8],
    title: "Concurrent claimStreamDrop race (10 parallel WS clients on last 1 slot): exactly 1 succeeds, 9 get DROP_EXHAUSTED",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const dropId = seedStreamDropInDb(srv.dbPath, {
        totalSlots: 1,
        expiresAt: Date.now() + 30_000,
      });

      const clients = await Promise.all(Array.from({ length: 10 }, () => WsClient.connect(srv.wsUrl)));
      try {
        await Promise.all(clients.map((c) => c.waitForMsg("welcome")));

        const outcomes = await Promise.all(
          clients.map((c, i) => {
            const p = c.waitForMsg<{ t: string; code?: string }>((m) => m.t === "streamDropClaimed" || m.t === "error");
            c.sendRaw({ t: "claimStreamDrop", dropId, fid: `fid_race_00${i}` });
            return p;
          }),
        );

        const winners = outcomes.filter((m) => m.t === "streamDropClaimed");
        const exhausted = outcomes.filter((m) => m.t === "error" && m.code === "DROP_EXHAUSTED");
        assert.equal(winners.length, 1, `Expected exactly 1 winner, got ${JSON.stringify(outcomes)}`);
        assert.equal(exhausted.length, 9, `Expected 9 DROP_EXHAUSTED, got ${exhausted.length}`);

        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const dropRow = db
            .prepare("SELECT claimed_count, total_slots FROM stream_drops WHERE drop_id = ?")
            .get(dropId) as { claimed_count: number; total_slots: number };
          const claimsRow = db
            .prepare("SELECT COUNT(*) as cnt FROM stream_drop_claims WHERE drop_id = ?")
            .get(dropId) as { cnt: number };
          assert.equal(dropRow.claimed_count, 1);
          assert.ok(dropRow.claimed_count <= dropRow.total_slots);
          assert.equal(claimsRow.cnt, 1);
        } finally {
          db.close();
        }
      } finally {
        for (const c of clients) await c.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F08-5",
    tier: 2,
    featureIds: [8],
    title: "Invalid fid ('bad', '', '<script>') rejected (NO_OWNER); fid->wallet merge sums assets non-destructively",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const dropId = seedStreamDropInDb(srv.dbPath, {
        totalSlots: 5,
        expiresAt: Date.now() + 30_000,
        crateId: "classic",
        rarity: "common",
        streamerTag: "MergeStar",
      });

      const anon = await WsClient.connect(srv.wsUrl);
      try {
        await anon.waitForMsg("welcome");
        for (const badFid of ["bad", "", "<script>"]) {
          anon.sendRaw({ t: "getInv", fid: badFid });
          const e1 = await anon.waitForError("NO_OWNER");
          assert.equal(e1.code, "NO_OWNER");

          anon.sendRaw({ t: "claimStreamDrop", dropId, fid: badFid });
          const e2 = await anon.waitForError("NO_OWNER");
          assert.equal(e2.code, "NO_OWNER");
        }

        // Valid anonymous fid claims stream drop & opens a crate using quest key
        const validFid = "fid_merge_valid_01";
        anon.sendRaw({ t: "claimStreamDrop", dropId, fid: validFid });
        await anon.waitForMsg("streamDropClaimed");
        await anon.waitForMsg("invState");

        anon.sendRaw({ t: "claimQuestKey", rarity: "common", questKey: "q_fid_1", fid: validFid });
        await anon.waitForMsg("invState");

        // Grant an extra classic crate so after opening 1, fid still holds 1 crate + 1 item
        const db = openSqlite(srv.dbPath);
        try {
          const now = Date.now();
          db.prepare(
            `INSERT INTO player_crates (player_id, crate_id, qty, updated_at) VALUES (?, 'classic', 1, ?)
             ON CONFLICT(player_id, crate_id) DO UPDATE SET qty = qty + 1, updated_at = ?`,
          ).run(`f:${validFid}`, now, now);
        } finally {
          db.close();
        }

        anon.sendRaw({ t: "openCrate", crateId: "classic", fid: validFid });
        const openedFid = await anon.waitForMsg<{
          t: "crateOpened";
          instance: { instanceId: string; serialNo: number; origin: string; streamerTag: string | null };
        }>("crateOpened");
        await anon.waitForMsg("invState");
        assert.equal(openedFid.instance.origin, "stream_drop");
        assert.equal(openedFid.instance.streamerTag, "MergeStar");

        // Pre-populate wallet W1 with its own crate, key, and equipped item
        const kp = createTestKeypair();
        const w1 = await connectWithSiws(srv.wsUrl, kp);
        let walletItemId = "";
        try {
          const db = openSqlite(srv.dbPath);
          try {
            const now = Date.now();
            db.prepare(
              `INSERT INTO player_crates (player_id, crate_id, qty, updated_at) VALUES (?, 'classic', 2, ?)
               ON CONFLICT(player_id, crate_id) DO UPDATE SET qty = 2, updated_at = ?`,
            ).run(`w:${kp.pubkey}`, now, now);
            db.prepare(
              `INSERT INTO player_keys (player_id, rarity, qty, updated_at) VALUES (?, 'common', 2, ?)
               ON CONFLICT(player_id, rarity) DO UPDATE SET qty = 2, updated_at = ?`,
            ).run(`w:${kp.pubkey}`, now, now);
          } finally {
            db.close();
          }
          w1.client.sendRaw({ t: "openCrate", crateId: "classic" });
          const openedW = await w1.client.waitForMsg<{ t: "crateOpened"; instance: { instanceId: string } }>(
            "crateOpened",
          );
          await w1.client.waitForMsg("invState");
          walletItemId = openedW.instance.instanceId;

          w1.client.sendRaw({ t: "equipLoot", instanceId: walletItemId });
          await w1.client.waitForMsg("invState");
        } finally {
          await w1.client.close();
        }

        // Now connect W1 with validFid via SIWS -> must merge non-destructively!
        const mergedConn = await connectWithSiws(srv.wsUrl, kp, validFid);
        try {
          const invMerged = await mergedConn.client.waitForMsg<{
            t: "invState";
            crates: Record<string, number>;
            keys: Record<string, number>;
            items: Array<{ instanceId: string; equipped: boolean; origin?: string; streamerTag?: string | null }>;
          }>("invState");

          // Wallet had 1 classic crate left + fid had 1 classic crate left => 2
          assert.equal(invMerged.crates.classic, 2, `Expected summed classic crates=2, got ${invMerged.crates.classic}`);
          // Wallet had 1 common key left + fid had 0 => 1
          assert.equal(invMerged.keys.common, 1, `Expected common keys=1, got ${invMerged.keys.common}`);

          const hasWalletItem = invMerged.items.find((i) => i.instanceId === walletItemId);
          const hasFidItem = invMerged.items.find((i) => i.instanceId === openedFid.instance.instanceId);
          assert.ok(hasWalletItem && hasWalletItem.equipped === true, "Existing wallet equipped item must remain equipped");
          assert.ok(hasFidItem, "Merged fid item must be present under wallet");
          assert.equal(hasFidItem.equipped, false, "Merged fid item must not overwrite existing equipped item");
          assert.equal(hasFidItem.origin, "stream_drop");
          assert.equal(hasFidItem.streamerTag, "MergeStar");

          // Original fid inventory must be emptied (0 duplication)
          const checkDb = openSqlite(srv.dbPath, { readOnly: true });
          try {
            const fidItems = checkDb
              .prepare("SELECT COUNT(*) as cnt FROM player_nft_items WHERE player_id = ?")
              .get(`f:${validFid}`) as { cnt: number };
            const fidCrates = checkDb
              .prepare("SELECT COALESCE(SUM(qty), 0) as s FROM player_crates WHERE player_id = ?")
              .get(`f:${validFid}`) as { s: number };
            assert.equal(fidItems.cnt, 0);
            assert.equal(fidCrates.s, 0);
          } finally {
            checkDb.close();
          }
        } finally {
          await mergedConn.client.close();
        }
      } finally {
        await anon.close();
      }
    } finally {
      await srv.close();
    }
  },
);

await runRegisteredCases("tier2-maps-b1");
