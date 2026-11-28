import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import { join, resolve } from "node:path";
import type {
  BoxDef,
  EquippedLootVisual,
  InvItemView,
  LootRarity,
  LootSocket,
  MapDef,
  MapId,
  PredState,
  PropDef,
  RosterEntry,
  Snapshot,
  SolanaItemDef,
  StreamDropEvent,
  SweeperDef,
  V3,
  ZoneDef,
} from "@bb/shared";
import {
  REPO_ROOT,
  WEB_DIR,
  WsClient,
  connectWithSiws,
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
// Shared Helpers (Typecheck-Safe Dynamic Loaders & Geometry Oracles)
// ============================================================================

const FIRST_FOUR_MAPS: readonly MapId[] = ["moon_base", "sky_bank", "harbor_sunset", "pirate_isle"];
const COVER_KINDS = new Set(["crate", "block", "wall"]);
const POLYFORK_ROOT = join(WEB_DIR, "public", "assets", "polyfork");
const THUMBS_ROOT = join(WEB_DIR, "public", "assets", "map-thumbs");

async function loadSharedMaps() {
  const mod = await loadModule("packages/shared/src/index.ts");
  return {
    MAPS: requireExport<Record<MapId, MapDef>>(mod, "MAPS", "packages/shared/src/index.ts"),
    RAW_MAPS: requireExport<Record<MapId, MapDef>>(mod, "RAW_MAPS", "packages/shared/src/index.ts"),
    MAP_IDS: requireExport<MapId[]>(mod, "MAP_IDS", "packages/shared/src/index.ts"),
    POLYFORK_BOUNDS: requireExport<Record<string, { size: V3; min: V3; max: V3 }>>(
      mod,
      "POLYFORK_BOUNDS",
      "packages/shared/src/index.ts",
    ),
    PHYS: requireExport<{ gravity: number }>(mod, "PHYS", "packages/shared/src/index.ts"),
    PROFILES: requireExport<Record<string, unknown>>(mod, "PROFILES", "packages/shared/src/index.ts"),
    pfSolid: requireExport<(asset: string, x: number, baseY: number, z: number, opts?: { ry?: number; s?: number }) => { box: BoxDef; prop: PropDef }>(
      mod,
      "pfSolid",
      "packages/shared/src/index.ts",
    ),
    pfDecor: requireExport<(asset: string, x: number, y: number, z: number, opts?: { ry?: number; s?: number }) => PropDef>(
      mod,
      "pfDecor",
      "packages/shared/src/index.ts",
    ),
    rot90: requireExport<(p: V3, k: number) => V3>(mod, "rot90", "packages/shared/src/index.ts"),
    mapForMode: requireExport<(m: MapDef, mode: "squad" | "duo") => MapDef>(mod, "mapForMode", "packages/shared/src/index.ts"),
    zoneEffect: requireExport<(zones: ZoneDef[], x: number, feetY: number, z: number) => { px: number; pz: number; pad: number; lift: number | null }>(
      mod,
      "zoneEffect",
      "packages/shared/src/index.ts",
    ),
    sweeperPos: requireExport<(s: SweeperDef, t: number) => [number, number]>(mod, "sweeperPos", "packages/shared/src/index.ts"),
    withMatchSweepers: requireExport<(m: MapDef, seed: number) => MapDef>(mod, "withMatchSweepers", "packages/shared/src/index.ts"),
    buildWindingSweepers: requireExport<
      (id: string, half: number, boxes: BoxDef[], vaults: V3[], existing: SweeperDef[], seed?: number) => SweeperDef[]
    >(mod, "buildWindingSweepers", "packages/shared/src/index.ts"),
    groundY: requireExport<(m: MapDef, x: number, z: number) => number | null>(mod, "groundY", "packages/shared/src/index.ts"),
    buildDropGrid: requireExport<(m: MapDef) => { cand: number[] }>(mod, "buildDropGrid", "packages/shared/src/index.ts"),
    resolveStats: requireExport<(mods: unknown[]) => unknown>(mod, "resolveStats", "packages/shared/src/index.ts"),
    predictStep: requireExport<(s: PredState, dt: number, inp: Record<string, unknown>, prevJump: boolean, p: Record<string, unknown>) => void>(
      mod,
      "predictStep",
      "packages/shared/src/index.ts",
    ),
  };
}

function glbPathForKey(key: string): string {
  assert.ok(key.startsWith("pf/"), `Expected pf/ asset key, got "${key}"`);
  return join(POLYFORK_ROOT, ...key.slice(3).split("/")) + ".glb";
}

function assertAllPolyforkAssetsExist(
  md: MapDef,
  bounds: Record<string, { size: V3; min: V3; max: V3 }>,
): void {
  const keys = new Set<string>();
  for (const b of md.boxes) {
    if (b.m) {
      assert.ok(b.m.startsWith("pf/"), `${md.id}: box.m must start with "pf/", got "${b.m}"`);
      keys.add(b.m);
    }
  }
  for (const p of md.props) {
    assert.ok(p.a.startsWith("pf/"), `${md.id}: prop.a must start with "pf/", got "${p.a}"`);
    keys.add(p.a);
  }
  assert.ok(md.sweepers.length >= 3, `${md.id}: expected >= 3 sweepers, got ${md.sweepers.length}`);
  for (const sw of md.sweepers) {
    assert.ok(sw.a.startsWith("pf/"), `${md.id}: sweeper.a must start with "pf/", got "${sw.a}"`);
    keys.add(sw.a);
  }
  assert.ok(keys.size > 0, `${md.id}: expected at least 1 pf/ asset reference`);
  for (const key of keys) {
    assert.ok(bounds[key], `${md.id}: missing POLYFORK_BOUNDS entry for "${key}"`);
    const file = glbPathForKey(key);
    assert.ok(existsSync(file), `${md.id}: missing GLB file on disk: ${file}`);
  }
}

function getCoverBoxes(md: MapDef): BoxDef[] {
  return md.boxes.filter((b) => !b.ghost && COVER_KINDS.has(b.kind));
}

function returnLaneObstacles(md: MapDef, vault: V3): Array<{ box: BoxDef; proj: number; perp: number }> {
  const L = Math.hypot(vault[0], vault[2]);
  assert.ok(L > 1, `${md.id}: vault too close to origin`);
  const ux = vault[0] / L;
  const uz = vault[2] / L;
  const px = -uz;
  const pz = ux;
  const out: Array<{ box: BoxDef; proj: number; perp: number }> = [];
  for (const b of getCoverBoxes(md)) {
    const top = b.pos[1] + b.size[1] / 2;
    const base = b.pos[1] - b.size[1] / 2;
    if (base > 1.5 || top < 1.5) continue;
    const proj = b.pos[0] * ux + b.pos[2] * uz;
    const perp = b.pos[0] * px + b.pos[2] * pz;
    if (proj >= 14 && proj <= 42 && Math.abs(perp) <= 12) {
      out.push({ box: b, proj, perp });
    }
  }
  return out;
}

function assertReturnLaneChicanesAndAStar(
  md: MapDef,
  groundY: (m: MapDef, x: number, z: number) => number | null,
): void {
  assert.equal(md.vaults.length, 4, `${md.id}: expected 4 vaults`);

  // Check each of the 4 diagonal return lanes has >= 2 staggered cover obstacles spanning radial bands
  for (let vi = 0; vi < md.vaults.length; vi++) {
    const v = md.vaults[vi];
    const laneObs = returnLaneObstacles(md, v);
    assert.ok(
      laneObs.length >= 2,
      `${md.id} vault[${vi}]: expected >= 2 cover obstacles in return lane [14..42m], got ${laneObs.length}`,
    );
    const projs = laneObs.map((o) => o.proj);
    const radialSpan = Math.max(...projs) - Math.min(...projs);
    assert.ok(
      radialSpan >= 6,
      `${md.id} vault[${vi}]: return-lane obstacles should be staggered across radial bands (span=${radialSpan.toFixed(1)}m)`,
    );
    const perps = laneObs.map((o) => o.perp);
    const hasLeftOrCenter = perps.some((d) => d <= 2.5);
    const hasRightOrCenter = perps.some((d) => d >= -2.5);
    assert.ok(hasLeftOrCenter && hasRightOrCenter, `${md.id} vault[${vi}]: return lane should not block only one side`);
  }

  // 1m grid A* from near-center to each vault requiring >= 4.5m corridor width (half-width clearance >= 2.25m)
  const STEP = 1;
  const half = md.half;
  const cols = Math.floor((half * 2) / STEP) + 1;
  const ox = -half;
  const obs = md.boxes.filter((b) => {
    if (b.ghost) return false;
    const base = b.pos[1] - b.size[1] / 2;
    const top = b.pos[1] + b.size[1] / 2;
    return top > 0.35 && base < 2.2;
  });
  const pad = 2.15; // corridor width ~ 4.3-4.5m (accounts for 1m grid quantization)
  const isNavigable = (x: number, z: number, goal: V3): boolean => {
    if (groundY(md, x, z) === null) return false;
    // Allow close approach right onto the vault pad
    if (Math.hypot(x - goal[0], z - goal[2]) < 4.5) return true;
    for (const o of obs) {
      if (Math.abs(x - o.pos[0]) < o.size[0] / 2 + pad && Math.abs(z - o.pos[2]) < o.size[2] / 2 + pad) {
        return false;
      }
    }
    return true;
  };
  const snapCell = (tx: number, tz: number, goal: V3): [number, number] | null => {
    const cx = Math.max(0, Math.min(cols - 1, Math.round((tx - ox) / STEP)));
    const cz = Math.max(0, Math.min(cols - 1, Math.round((tz - ox) / STEP)));
    for (let r = 0; r <= 12; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const ix = cx + dx;
          const iz = cz + dz;
          if (ix < 0 || iz < 0 || ix >= cols || iz >= cols) continue;
          if (isNavigable(ox + ix * STEP, ox + iz * STEP, goal)) return [ix, iz];
        }
      }
    }
    return null;
  };

  for (let vi = 0; vi < md.vaults.length; vi++) {
    const v = md.vaults[vi];
    // Start outside any central monument (at ~10m along the lane toward vault)
    const L = Math.hypot(v[0], v[2]);
    const sx = (v[0] / L) * 10;
    const sz = (v[2] / L) * 10;
    const start = snapCell(sx, sz, v) ?? snapCell(0, 0, v);
    const goal = snapCell(v[0], v[2], v);
    assert.ok(start && goal, `${md.id} vault[${vi}]: failed to snap start/goal on navigable grid`);

    const total = cols * cols;
    const gScore = new Float32Array(total).fill(1e9);
    const closed = new Uint8Array(total);
    const sIdx = start[1] * cols + start[0];
    const gIdx = goal[1] * cols + goal[0];
    gScore[sIdx] = 0;
    const open: Array<[number, number]> = [[sIdx, Math.hypot(goal[0] - start[0], goal[1] - start[1])]];
    let reached = false;
    let iters = 0;
    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];
    while (open.length > 0 && iters++ < 30_000) {
      let best = 0;
      for (let i = 1; i < open.length; i++) if (open[i][1] < open[best][1]) best = i;
      const cur = open[best][0];
      open[best] = open[open.length - 1];
      open.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === gIdx) {
        reached = true;
        break;
      }
      const cx = cur % cols;
      const cz = Math.floor(cur / cols);
      for (const [dx, dz, cost] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= cols || nz >= cols) continue;
        const ni = nz * cols + nx;
        if (closed[ni] || !isNavigable(ox + nx * STEP, ox + nz * STEP, v)) continue;
        const ng = gScore[cur] + cost;
        if (ng < gScore[ni]) {
          gScore[ni] = ng;
          open.push([ni, ng + Math.hypot(goal[0] - nx, goal[1] - nz)]);
        }
      }
    }
    assert.ok(reached, `${md.id} vault[${vi}]: no >= 4.5m wide A* return corridor from center to vault ${JSON.stringify(v)}`);
  }
}

async function runNpm(args: string[], timeoutMs = 120_000): Promise<{ code: number; stdout: string; stderr: string }> {
  if (process.platform === "win32") {
    return await runCli("cmd.exe", ["/c", "npm", ...args], { cwd: REPO_ROOT, timeoutMs });
  }
  return await runCli("npm", args, { cwd: REPO_ROOT, timeoutMs });
}

function verifyJpegThumb(id: string): void {
  const thumbPath = join(THUMBS_ROOT, `${id}.jpg`);
  assert.ok(existsSync(thumbPath), `Missing map thumbnail: ${thumbPath}`);
  const buf = readFileSync(thumbPath);
  assert.ok(buf.length > 5000, `${id}: thumbnail size too small (${buf.length} bytes)`);
  assert.equal(buf[0], 0xff, `${id}: thumbnail missing JPEG SOI 0xFF`);
  assert.equal(buf[1], 0xd8, `${id}: thumbnail missing JPEG SOI 0xD8`);
}

function createMock2dCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (t: string) => ({ width: t.length * 14 }),
    createLinearGradient: () => grad,
    beginPath: noop,
    roundRect: noop,
    arc: noop,
    clip: noop,
    drawImage: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    moveTo: noop,
    lineTo: noop,
    fill: noop,
    stroke: noop,
    font: "",
    lineWidth: 1,
    strokeStyle: "#000",
    fillStyle: "#fff",
    shadowColor: "#000",
    shadowBlur: 0,
    textAlign: "center",
    textBaseline: "middle",
  };
}

interface FakeEl {
  id: string;
  innerHTML: string;
  dataset: Record<string, string>;
  attributes: Map<string, string>;
  classList: {
    contains: (c: string) => boolean;
    add: (c: string) => void;
    remove: (c: string) => void;
    toggle: (c: string, force?: boolean) => void;
  };
  querySelectorAll: (sel: string) => FakeEl[];
  setAttribute: (k: string, v: string) => void;
  removeAttribute: (k: string) => void;
  getAttribute: (k: string) => string | null;
  onclick: (() => void) | null;
  isConnected: boolean;
  style: Record<string, string>;
}

function makeFakeElement(id: string): FakeEl {
  const classes = new Set<string>();
  const attributes = new Map<string, string>();
  return {
    id,
    innerHTML: "",
    dataset: {},
    attributes,
    classList: {
      contains: (c) => classes.has(c),
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) classes.add(c);
        else classes.delete(c);
      },
    },
    querySelectorAll: () => [],
    setAttribute: (k, v) => attributes.set(k, v),
    removeAttribute: (k) => attributes.delete(k),
    getAttribute: (k) => attributes.get(k) ?? null,
    onclick: null,
    isConnected: false,
    style: {},
  };
}

async function setupActiveMatchWithOverlayAndHost(
  wsUrl: string,
  roomName: string,
): Promise<{
  host: WsClient;
  overlay: WsClient;
  code: string;
  closeAll: () => Promise<void>;
}> {
  const host = await WsClient.connect(wsUrl);
  let overlay: WsClient | null = null;
  try {
    await host.waitForMsg("welcome");
    host.sendRaw({
      t: "create",
      name: roomName,
      animal: "bear",
      mode: "duo",
      bots: true,
      map: "moon_base",
      room: { name: roomName, visibility: "public" },
    });
    const lobby = await host.waitForMsg<{ t: "lobby"; code: string }>("lobby");
    const code = lobby.code;

    host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
    const okMsg = await host.waitForMsg<{ t: "overlayKey"; code: string; key: string }>("overlayKey");

    overlay = await WsClient.connect(wsUrl);
    await overlay.waitForMsg("welcome");
    overlay.sendRaw({ t: "overlaySub", code: okMsg.code, key: okMsg.key });
    await overlay.waitForMsg("hype");

    host.sendRaw({ t: "start" });
    await host.waitForMsg("start");
    const augVote = await host.waitForMsg<{ t: "augVote"; cards: Array<{ id: string }> }>("augVote");
    assert.ok(augVote.cards.length > 0, "Expected at least 1 card in augVote");
    host.sendRaw({ t: "voteAug", cardId: augVote.cards[0].id });
    await host.waitForMsg("augResult");

    return {
      host,
      overlay,
      code,
      closeAll: async () => {
        await overlay?.close();
        await host.close();
      },
    };
  } catch (err) {
    await overlay?.close();
    await host.close();
    throw err;
  }
}

async function pushHypeToTriggerStreamDrop(
  wsUrl: string,
  code: string,
  spectators: WsClient[],
): Promise<void> {
  // Each spectator joining gives +5 hype, cheering gives +2, specChaos("hype") gives +14 (= +21 each; 5 spectators => 105 >= 100)
  for (let i = 0; i < 5; i++) {
    const sp = await WsClient.connect(wsUrl);
    spectators.push(sp);
    await sp.waitForMsg("welcome");
    sp.sendRaw({ t: "spectate", code, fid: `hype_pusher_fid_${i}_0000` });
    await sp.waitForMsg("start");
    sp.sendRaw({ t: "cheer", team: 0 });
    sp.sendRaw({ t: "specChaos", kind: "hype" });
  }
}

// ============================================================================
// Feature #1: A2.3 First-4-Map Density & Scale Polish (T1-F01-1 .. T1-F01-5)
// ============================================================================

e2eCase(
  {
    id: "T1-F01-1",
    tier: 1,
    featureIds: [1],
    title: "First 4 maps have >= 2 staggered return-lane chicanes & >= 4.5m A* corridor to each vault",
  },
  async () => {
    const { MAPS, groundY } = await loadSharedMaps();
    for (const id of FIRST_FOUR_MAPS) {
      assertReturnLaneChicanesAndAStar(MAPS[id], groundY);
    }
  },
);

e2eCase(
  {
    id: "T1-F01-2",
    tier: 1,
    featureIds: [1],
    title: "Every cover solid collider (crate/block/wall) on first 4 maps has vertical height >= 1.5m",
  },
  async () => {
    const { MAPS } = await loadSharedMaps();
    for (const id of FIRST_FOUR_MAPS) {
      const covers = getCoverBoxes(MAPS[id]);
      assert.ok(covers.length > 0, `${id}: expected cover solid colliders`);
      for (const b of covers) {
        assert.ok(
          b.size[1] >= 1.5,
          `${id}: undersized cover collider ${b.kind} at ${JSON.stringify(b.pos)} has height ${b.size[1]}m < 1.5m`,
        );
      }
    }
  },
);

e2eCase(
  {
    id: "T1-F01-3",
    tier: 1,
    featureIds: [1],
    title: "Uniform scale s in [1.4, 2.0] on naturally <1.5m cover models & pfSolid parity <0.15m",
  },
  async () => {
    const { MAPS, POLYFORK_BOUNDS, pfSolid } = await loadSharedMaps();
    const HALF_PI = Math.PI / 2;
    for (const id of FIRST_FOUR_MAPS) {
      const md = MAPS[id];
      const hidden = md.boxes.filter((b) => b.hidden);
      assert.ok(hidden.length > 0, `${id}: expected hidden pfSolid colliders`);
      for (const hb of hidden) {
        const match = md.props.find((p) => {
          const q = Math.round((p.ry ?? 0) / HALF_PI);
          if (Math.abs((p.ry ?? 0) - q * HALF_PI) > 1e-4) return false;
          const cand = pfSolid(p.a, p.p[0], p.p[1], p.p[2], { ry: p.ry, s: p.s }).box;
          return (
            Math.abs(cand.pos[0] - hb.pos[0]) < 0.15 &&
            Math.abs(cand.pos[1] - hb.pos[1]) < 0.15 &&
            Math.abs(cand.pos[2] - hb.pos[2]) < 0.15 &&
            Math.abs(cand.size[0] - hb.size[0]) < 0.15 &&
            Math.abs(cand.size[1] - hb.size[1]) < 0.15 &&
            Math.abs(cand.size[2] - hb.size[2]) < 0.15
          );
        });
        assert.ok(match, `${id}: hidden box at ${JSON.stringify(hb.pos)} lacks matching pfSolid prop within 0.15m`);
        if (COVER_KINDS.has(hb.kind)) {
          const naturalH = POLYFORK_BOUNDS[match.a]?.size[1] ?? 0;
          if (naturalH > 0 && naturalH < 1.5) {
            const s = match.s ?? 1;
            assert.ok(
              (s >= 1.4 && s <= 2.0) || hb.size[1] >= 1.5,
              `${id}: naturally <1.5m cover "${match.a}" (h=${naturalH}) must have s in 1.4..2.0, got s=${s}`,
            );
          }
        }
      }
    }
  },
);

e2eCase(
  {
    id: "T1-F01-4",
    tier: 1,
    featureIds: [1],
    title: "Symmetric 4-quadrant flank & base-gate cover on first 4 maps with clear spawns (>=3.4m) & vaults (>=4.5m)",
  },
  async () => {
    const { MAPS } = await loadSharedMaps();
    for (const id of FIRST_FOUR_MAPS) {
      const md = MAPS[id];
      const covers = getCoverBoxes(md).filter((b) => b.pos[1] - b.size[1] / 2 < 2.2);
      // Verify 4 quadrants each have base-gate / flank cover within 10..20m of vault
      for (let vi = 0; vi < md.vaults.length; vi++) {
        const v = md.vaults[vi];
        const nearGateOrFlank = covers.filter((b) => {
          const d = Math.hypot(b.pos[0] - v[0], b.pos[2] - v[2]);
          return d >= 4.5 && d <= 22;
        });
        assert.ok(
          nearGateOrFlank.length >= 2,
          `${id} vault[${vi}]: expected >= 2 flank/gate cover obstacles near base, got ${nearGateOrFlank.length}`,
        );
      }
      // Verify no cover box blocks any spawn (< 3.4m) or vault (< 4.5m)
      for (const b of covers) {
        for (const s of md.spawns) {
          const dx = Math.max(0, Math.abs(s[0] - b.pos[0]) - b.size[0] / 2);
          const dz = Math.max(0, Math.abs(s[2] - b.pos[2]) - b.size[2] / 2);
          const edgeDist = Math.hypot(dx, dz);
          const centerDist = Math.hypot(s[0] - b.pos[0], s[2] - b.pos[2]);
          assert.ok(
            centerDist >= 3.4 || edgeDist >= 2.0,
            `${id}: cover at ${JSON.stringify(b.pos)} too close to spawn ${JSON.stringify(s)}`,
          );
        }
        for (const v of md.vaults) {
          const dx = Math.max(0, Math.abs(v[0] - b.pos[0]) - b.size[0] / 2);
          const dz = Math.max(0, Math.abs(v[2] - b.pos[2]) - b.size[2] / 2);
          const edgeDist = Math.hypot(dx, dz);
          const centerDist = Math.hypot(v[0] - b.pos[0], v[2] - b.pos[2]);
          assert.ok(
            centerDist >= 4.5 || edgeDist >= 2.5,
            `${id}: cover at ${JSON.stringify(b.pos)} too close to vault ${JSON.stringify(v)}`,
          );
        }
      }
    }
  },
);

e2eCase(
  {
    id: "T1-F01-5",
    tier: 1,
    featureIds: [1],
    title: "render-map-thumbs.mjs regenerates first 4 thumbnails with missing=0, drawCalls<=180 & valid JPEG",
  },
  async () => {
    const tmpDir = mkdtempSync(join(os.tmpdir(), "bb-e2e-t1f01-"));
    try {
      const res = await runCli(
        process.execPath,
        [join(REPO_ROOT, "scripts", "render-map-thumbs.mjs"), "--maps", FIRST_FOUR_MAPS.join(",")],
        { cwd: REPO_ROOT, env: { BB_THUMB_TMP: tmpDir }, timeoutMs: 90_000 },
      );
      assert.equal(res.code, 0, `render-map-thumbs.mjs failed (${res.code}):\n${res.stdout}\n${res.stderr}`);
      for (const id of FIRST_FOUR_MAPS) {
        const line = res.stdout.split(/\r?\n/).find((l) => l.includes(`${id}:`));
        assert.ok(line, `Missing stdout line for ${id}:\n${res.stdout}`);
        assert.ok(line.includes("missing=0"), `${id}: expected missing=0 in "${line}"`);
        const m = line.match(/drawCalls=(\d+)/);
        assert.ok(m, `${id}: expected drawCalls=<n> in "${line}"`);
        const calls = Number(m[1]);
        assert.ok(calls <= 180, `${id}: drawCalls=${calls} exceeds budget 180`);
        verifyJpegThumb(id);
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  },
);

// ============================================================================
// Feature #2: A3.1 Rebuild factory & rail_yard (T1-F02-1 .. T1-F02-5)
// ============================================================================

e2eCase(
  {
    id: "T1-F02-1",
    tier: 1,
    featureIds: [2],
    title: "factory & rail_yard use 100% pf/ assets in boxes, props & sweepers with 0 missing GLBs",
  },
  async () => {
    const { MAPS, POLYFORK_BOUNDS } = await loadSharedMaps();
    assertAllPolyforkAssetsExist(MAPS.factory, POLYFORK_BOUNDS);
    assertAllPolyforkAssetsExist(MAPS.rail_yard, POLYFORK_BOUNDS);
  },
);

e2eCase(
  {
    id: "T1-F02-2",
    tier: 1,
    featureIds: [2],
    title: "factory push conveyors apply clockwise velocity and translate player smoothly in Rapier Match",
  },
  async () => {
    const { MAPS, PROFILES, zoneEffect } = await loadSharedMaps();
    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );

    const pushZones = MAPS.factory.zones.filter((z) => z.k === "push");
    assert.ok(pushZones.length >= 4, `factory: expected >= 4 push zones, got ${pushZones.length}`);
    for (const zn of pushZones) {
      const ze = zoneEffect(MAPS.factory.zones, zn.c[0], 0.2, zn.c[1]);
      assert.ok(Math.hypot(ze.px, ze.pz) > 0, `factory: push zone at ${JSON.stringify(zn.c)} returned zero push`);
      // Clockwise around (0,0) in XZ plane: cx * pz - cz * px > 0
      const cross = zn.c[0] * ze.pz - zn.c[1] * ze.px;
      assert.ok(cross > 0, `factory: push zone at ${JSON.stringify(zn.c)} not clockwise (cross=${cross})`);
    }

    const prevNoAug = process.env.NO_START_AUG;
    process.env.NO_START_AUG = "1";
    const m = new MatchCtor("F2CONV", "duo", "h0", false, PROFILES.hackathon_full, () => {}, "factory") as {
      addPlayer: (id: string, name: string, animal: string, bot: boolean, send: () => void) => unknown;
      start: (by: string) => Promise<void>;
      loop?: NodeJS.Timeout;
      map: MapDef;
      players: Map<string, { body?: { setTranslation: (p: { x: number; y: number; z: number }, w: boolean) => void; setLinvel: (v: { x: number; y: number; z: number }, w: boolean) => void; translation: () => { x: number; y: number; z: number } } }>;
      setInput: (id: string, inp: Record<string, unknown>) => void;
      tick: (dt: number) => void;
      destroy: () => void;
      world?: { free: () => void };
    };
    try {
      m.addPlayer("h0", "ConvTest", "bear", false, () => {});
      await m.start("h0");
      if (m.loop) clearInterval(m.loop);
      m.map.sweepers = [];
      const z0 = pushZones[0];
      const ze0 = zoneEffect(MAPS.factory.zones, z0.c[0], 0.2, z0.c[1]);
      const p = m.players.get("h0")!;
      p.body!.setTranslation({ x: z0.c[0], y: 1.15, z: z0.c[1] }, true);
      p.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
      m.setInput("h0", { seq: 1, mx: 0, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false });
      for (let i = 0; i < 30; i++) m.tick(1 / 60);
      const after = p.body!.translation();
      const dispX = after.x - z0.c[0];
      const dispZ = after.z - z0.c[1];
      const dot = dispX * ze0.px + dispZ * ze0.pz;
      assert.ok(dot > 1.0, `factory: player did not translate along conveyor push vector (disp=[${dispX.toFixed(2)},${dispZ.toFixed(2)}], push=[${ze0.px},${ze0.pz}])`);
    } finally {
      m.destroy();
      m.world?.free();
      if (prevNoAug === undefined) delete process.env.NO_START_AUG;
      else process.env.NO_START_AUG = prevNoAug;
    }
  },
);

e2eCase(
  {
    id: "T1-F02-3",
    tier: 1,
    featureIds: [2],
    title: "rail_yard elevated bridge (>=3.0m), stairs, launch pads (vy>10) & collision-free rail sweepers",
  },
  async () => {
    const { MAPS, PROFILES, groundY, sweeperPos, withMatchSweepers } = await loadSharedMaps();
    const rail = MAPS.rail_yard;
    const bridges = rail.boxes.filter((b) => b.kind === "bridge" && b.pos[1] + b.size[1] / 2 >= 3.0);
    assert.ok(bridges.length >= 1, "rail_yard: expected elevated bridge top >= 3.0m");
    const stairs = rail.boxes.filter((b) => b.kind === "stair");
    assert.ok(stairs.length >= 4, "rail_yard: expected stairs leading to overpass");
    const pads = rail.zones.filter((z) => z.k === "pad" && z.v[1] > 10);
    assert.ok(pads.length >= 1, "rail_yard: expected launch pad with vy > 10");

    const seeded = withMatchSweepers(rail, 1);
    assert.ok(seeded.sweepers.length >= 3, `rail_yard: expected >= 3 sweepers, got ${seeded.sweepers.length}`);
    const solidObs = rail.boxes.filter(
      (b) => !b.ghost && COVER_KINDS.has(b.kind) && b.pos[1] + b.size[1] / 2 > 0.35 && b.pos[1] - b.size[1] / 2 < 2.4,
    );
    for (const sw of seeded.sweepers) {
      assert.ok(sw.a.startsWith("pf/"), `rail_yard sweeper must use pf/ model, got ${sw.a}`);
      for (let step = 0; step < 64; step++) {
        const [sx, sz] = sweeperPos(sw, (step / 64) * sw.period);
        assert.ok(groundY(rail, sx, sz) !== null, `rail_yard: sweeper over void at (${sx.toFixed(2)}, ${sz.toFixed(2)})`);
        for (const o of solidObs) {
          const hit = Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2;
          assert.ok(!hit, `rail_yard: sweeper collides with static box at ${JSON.stringify(o.pos)}`);
        }
      }
    }

    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );
    const prevNoAug = process.env.NO_START_AUG;
    process.env.NO_START_AUG = "1";
    const m = new MatchCtor("F2RAIL", "duo", "h0", false, PROFILES.hackathon_full, () => {}, "rail_yard") as {
      addPlayer: (id: string, name: string, animal: string, bot: boolean, send: () => void) => unknown;
      start: (by: string) => Promise<void>;
      loop?: NodeJS.Timeout;
      players: Map<string, { body?: { setTranslation: (p: { x: number; y: number; z: number }, w: boolean) => void; setLinvel: (v: { x: number; y: number; z: number }, w: boolean) => void; linvel: () => { x: number; y: number; z: number } } }>;
      setInput: (id: string, inp: Record<string, unknown>) => void;
      tick: (dt: number) => void;
      destroy: () => void;
      world?: { free: () => void };
    };
    try {
      m.addPlayer("h0", "RailTest", "bear", false, () => {});
      await m.start("h0");
      if (m.loop) clearInterval(m.loop);
      const p = m.players.get("h0")!;
      const pad = pads[0];
      const gy = groundY(rail, pad.c[0], pad.c[1]) ?? 0;
      p.body!.setTranslation({ x: pad.c[0], y: gy + 0.96, z: pad.c[1] }, true);
      p.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
      m.setInput("h0", { seq: 1, mx: 0, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false });
      m.tick(1 / 60);
      assert.ok(p.body!.linvel().y > 10, `rail_yard: pad did not launch player (vy=${p.body!.linvel().y})`);
    } finally {
      m.destroy();
      m.world?.free();
      if (prevNoAug === undefined) delete process.env.NO_START_AUG;
      else process.env.NO_START_AUG = prevNoAug;
    }
  },
);

e2eCase(
  {
    id: "T1-F02-4",
    tier: 1,
    featureIds: [2],
    title: "factory & rail_yard satisfy >= 2 staggered return-lane chicanes, >= 1.5m cover & 4-corner symmetry",
  },
  async () => {
    const { MAPS, groundY, rot90 } = await loadSharedMaps();
    for (const id of ["factory", "rail_yard"] as const) {
      const md = MAPS[id];
      assertReturnLaneChicanesAndAStar(md, groundY);
      const covers = getCoverBoxes(md);
      assert.ok(covers.length > 0, `${id}: expected cover colliders`);
      for (const b of covers) {
        assert.ok(b.size[1] >= 1.5, `${id}: cover ${b.kind} height ${b.size[1]}m < 1.5m`);
      }
      for (let k = 0; k < 4; k++) {
        const expV = rot90(md.vaults[0], k);
        assert.ok(Math.hypot(md.vaults[k][0] - expV[0], md.vaults[k][2] - expV[2]) < 0.01, `${id}: vaults not sym4`);
        const expS = rot90(md.spawns[0], k);
        assert.ok(Math.hypot(md.spawns[k][0] - expS[0], md.spawns[k][2] - expS[2]) < 0.01, `${id}: spawns not sym4`);
      }
    }
  },
);

e2eCase(
  {
    id: "T1-F02-5",
    tier: 1,
    featureIds: [2],
    title: "factory & rail_yard pfSolid colliders stop player within <0.15m in predictStep & Rapier while pfDecor is pass-through",
  },
  async () => {
    const { MAPS, PHYS, PROFILES, pfDecor, pfSolid, predictStep, resolveStats } = await loadSharedMaps();
    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );

    const prevNoAug = process.env.NO_START_AUG;
    process.env.NO_START_AUG = "1";
    try {
      for (const id of ["factory", "rail_yard"] as const) {
        const md = MAPS[id];
        const hiddenBoxes = md.boxes.filter((b) => b.hidden && COVER_KINDS.has(b.kind) && b.pos[1] - b.size[1] / 2 < 1.0);
        assert.ok(hiddenBoxes.length > 0, `${id}: expected pfSolid hidden cover colliders`);

        // Pick a pfSolid prop and test predictStep + Rapier parity against an isolated single-obstacle surface
        const sampleProp = md.props.find((p) => {
          const b = pfSolid(p.a, p.p[0], p.p[1], p.p[2], { ry: p.ry, s: p.s }).box;
          return hiddenBoxes.some(
            (hb) =>
              Math.abs(hb.pos[0] - b.pos[0]) < 0.15 &&
              Math.abs(hb.pos[2] - b.pos[2]) < 0.15 &&
              Math.abs(hb.size[0] - b.size[0]) < 0.15 &&
              b.size[1] >= 1.5,
          );
        });
        assert.ok(sampleProp, `${id}: could not match any hidden box to a pfSolid prop`);
        const solidPart = pfSolid(sampleProp.a, 0, 0, 0, { ry: sampleProp.ry, s: sampleProp.s });
        const expectedEdgeX = solidPart.box.pos[0] + solidPart.box.size[0] / 2 + 0.45;
        const startX = expectedEdgeX + 3.0;

        // 1) predictStep against solid box
        const predBoxes: BoxDef[] = [
          { kind: "floor", pos: [0, -1, 0], size: [60, 2, 60] },
          solidPart.box,
        ];
        const stats = resolveStats([]);
        const pSolid: PredState = { x: startX, y: 0.95, z: solidPart.box.pos[2], vx: 0, vy: 0, vz: 0, grounded: true, jumps: 0 };
        for (let i = 0; i < 120; i++) {
          predictStep(pSolid, 1 / 60, { mx: -1, mz: 0, run: false, jump: false }, false, {
            animal: "bear",
            stats,
            carry: 0,
            scale: 1,
            gravity: PHYS.gravity,
            slippery: false,
            zones: [],
            boxes: predBoxes,
          });
        }
        assert.ok(
          Math.abs(pSolid.x - expectedEdgeX) < 0.15,
          `${id}: predictStep edge mismatch (${pSolid.x.toFixed(3)} vs ${expectedEdgeX.toFixed(3)})`,
        );

        // 2) pfDecor pass-through in predictStep
        const decor = pfDecor(sampleProp.a, 14, 0, 0);
        assert.equal(decor.a, sampleProp.a);
        const pDecor: PredState = { x: 17, y: 0.95, z: 0, vx: 0, vy: 0, vz: 0, grounded: true, jumps: 0 };
        for (let i = 0; i < 120; i++) {
          predictStep(pDecor, 1 / 60, { mx: -1, mz: 0, run: false, jump: false }, false, {
            animal: "bear",
            stats,
            carry: 0,
            scale: 1,
            gravity: PHYS.gravity,
            slippery: false,
            zones: [],
            boxes: [{ kind: "floor", pos: [0, -1, 0], size: [60, 2, 60] }],
          });
        }
        assert.ok(pDecor.x < 12.0, `${id}: pfDecor obstructed player (x=${pDecor.x})`);

        // 3) Rapier Match check on actual map (verify Match boots and solid collider blocks player within <0.15m)
        const m = new MatchCtor(`F2P_${id.slice(0, 3)}`, "duo", "h0", false, PROFILES.hackathon_full, () => {}, id) as {
          addPlayer: (id: string, name: string, animal: string, bot: boolean, send: () => void) => unknown;
          start: (by: string) => Promise<void>;
          loop?: NodeJS.Timeout;
          map: MapDef;
          players: Map<string, { body?: { setTranslation: (p: { x: number; y: number; z: number }, w: boolean) => void; setLinvel: (v: { x: number; y: number; z: number }, w: boolean) => void; translation: () => { x: number; y: number; z: number } } }>;
          setInput: (id: string, inp: Record<string, unknown>) => void;
          tick: (dt: number) => void;
          destroy: () => void;
          world?: { free: () => void };
        };
        try {
          m.addPlayer("h0", "EdgeTest", "bear", false, () => {});
          await m.start("h0");
          if (m.loop) clearInterval(m.loop);
          m.map.sweepers = [];
          // Find an unobstructed approach outside sampleProp's +X face or use world body directly
          const b = pfSolid(sampleProp.a, sampleProp.p[0], sampleProp.p[1], sampleProp.p[2], { ry: sampleProp.ry, s: sampleProp.s }).box;
          const p = m.players.get("h0")!;
          const edge = b.pos[0] + b.size[0] / 2 + 0.45;
          p.body!.setTranslation({ x: edge + 1.2, y: b.pos[1] - b.size[1] / 2 + 0.96, z: b.pos[2] }, true);
          p.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
          m.setInput("h0", { seq: 1, mx: -1, mz: 0, yaw: -Math.PI / 2, jump: false, run: false, punch: false, grab: false, dive: false, interact: false });
          for (let i = 0; i < 60; i++) m.tick(1 / 60);
          const xNow = p.body!.translation().x;
          assert.ok(xNow >= edge - 0.15, `${id}: Rapier penetrated pfSolid collider (${xNow.toFixed(3)} < ${edge.toFixed(3)})`);
        } finally {
          m.destroy();
          m.world?.free();
        }
      }
    } finally {
      if (prevNoAug === undefined) delete process.env.NO_START_AUG;
      else process.env.NO_START_AUG = prevNoAug;
    }
  },
);

// ============================================================================
// Feature #3: A3.2 Rebuild fairy_town & suburb (T1-F03-1 .. T1-F03-5)
// ============================================================================

e2eCase(
  {
    id: "T1-F03-1",
    tier: 1,
    featureIds: [3],
    title: "fairy_town & suburb use 100% pf/ assets with 0 missing GLBs",
  },
  async () => {
    const { MAPS, POLYFORK_BOUNDS } = await loadSharedMaps();
    assertAllPolyforkAssetsExist(MAPS.fairy_town, POLYFORK_BOUNDS);
    assertAllPolyforkAssetsExist(MAPS.suburb, POLYFORK_BOUNDS);
  },
);

e2eCase(
  {
    id: "T1-F03-2",
    tier: 1,
    featureIds: [3],
    title: "fairy_town & suburb preserve 4-corner symmetry (vaults, spawns, dropPoints, sym4 cover, squad opposite vaults)",
  },
  async () => {
    const { MAPS, mapForMode, rot90 } = await loadSharedMaps();
    for (const id of ["fairy_town", "suburb"] as const) {
      const md = MAPS[id];
      assert.equal(md.vaults.length, 4, `${id}: expected 4 vaults`);
      assert.equal(md.spawns.length, 4, `${id}: expected 4 spawns`);
      assert.equal(md.dropPoints.length, 4, `${id}: expected 4 dropPoints`);
      const r0 = Math.hypot(md.vaults[0][0], md.vaults[0][2]);
      for (let k = 0; k < 4; k++) {
        const rv = rot90(md.vaults[0], k);
        const rs = rot90(md.spawns[0], k);
        const rd = rot90(md.dropPoints[0], k);
        assert.ok(Math.hypot(md.vaults[k][0] - rv[0], md.vaults[k][2] - rv[2]) < 0.01, `${id}: vaults not rot90`);
        assert.ok(Math.hypot(md.spawns[k][0] - rs[0], md.spawns[k][2] - rs[2]) < 0.01, `${id}: spawns not rot90`);
        assert.ok(Math.hypot(md.dropPoints[k][0] - rd[0], md.dropPoints[k][2] - rd[2]) < 0.01, `${id}: dropPoints not rot90`);
        assert.ok(Math.abs(Math.hypot(md.vaults[k][0], md.vaults[k][2]) - r0) < 0.01, `${id}: unequal vault radius`);
      }
      const squad = mapForMode(md, "squad");
      assert.deepEqual(squad.vaults, [md.vaults[0], md.vaults[2]], `${id}: squad mode must use opposite vaults [0, 2]`);
    }
  },
);

e2eCase(
  {
    id: "T1-F03-3",
    tier: 1,
    featureIds: [3],
    title: "fairy_town launch pads propel player (vy >= 11) and pfSolid colliders match prop footprints <0.15m",
  },
  async () => {
    const { MAPS, PROFILES, groundY, pfSolid } = await loadSharedMaps();
    const fairy = MAPS.fairy_town;
    const pads = fairy.zones.filter((z) => z.k === "pad");
    assert.ok(pads.length >= 4, `fairy_town: expected >= 4 launch pads, got ${pads.length}`);

    const HALF_PI = Math.PI / 2;
    const hidden = fairy.boxes.filter((b) => b.hidden);
    assert.ok(hidden.length > 0, "fairy_town: expected pfSolid hidden colliders");
    for (const hb of hidden) {
      const ok = fairy.props.some((p) => {
        const q = Math.round((p.ry ?? 0) / HALF_PI);
        if (Math.abs((p.ry ?? 0) - q * HALF_PI) > 1e-4) return false;
        const c = pfSolid(p.a, p.p[0], p.p[1], p.p[2], { ry: p.ry, s: p.s }).box;
        return (
          Math.abs(c.pos[0] - hb.pos[0]) < 0.15 &&
          Math.abs(c.pos[1] - hb.pos[1]) < 0.15 &&
          Math.abs(c.pos[2] - hb.pos[2]) < 0.15 &&
          Math.abs(c.size[0] - hb.size[0]) < 0.15 &&
          Math.abs(c.size[1] - hb.size[1]) < 0.15 &&
          Math.abs(c.size[2] - hb.size[2]) < 0.15
        );
      });
      assert.ok(ok, `fairy_town: hidden box ${JSON.stringify(hb.pos)} lacks matching pfSolid prop within 0.15m`);
    }

    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );
    const prevNoAug = process.env.NO_START_AUG;
    process.env.NO_START_AUG = "1";
    const m = new MatchCtor("F3FAIR", "duo", "h0", false, PROFILES.hackathon_full, () => {}, "fairy_town") as {
      addPlayer: (id: string, name: string, animal: string, bot: boolean, send: () => void) => unknown;
      start: (by: string) => Promise<void>;
      loop?: NodeJS.Timeout;
      players: Map<string, { body?: { setTranslation: (p: { x: number; y: number; z: number }, w: boolean) => void; setLinvel: (v: { x: number; y: number; z: number }, w: boolean) => void; linvel: () => { x: number; y: number; z: number } } }>;
      setInput: (id: string, inp: Record<string, unknown>) => void;
      tick: (dt: number) => void;
      destroy: () => void;
      world?: { free: () => void };
    };
    try {
      m.addPlayer("h0", "FairyPad", "bear", false, () => {});
      await m.start("h0");
      if (m.loop) clearInterval(m.loop);
      const pad = pads[0];
      const gy = groundY(fairy, pad.c[0], pad.c[1]) ?? 0;
      const p = m.players.get("h0")!;
      p.body!.setTranslation({ x: pad.c[0], y: gy + 0.96, z: pad.c[1] }, true);
      p.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
      m.setInput("h0", { seq: 1, mx: 0, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false });
      m.tick(1 / 60);
      assert.ok(p.body!.linvel().y >= 11, `fairy_town: pad vy=${p.body!.linvel().y} < 11`);
    } finally {
      m.destroy();
      m.world?.free();
      if (prevNoAug === undefined) delete process.env.NO_START_AUG;
      else process.env.NO_START_AUG = prevNoAug;
    }
  },
);

e2eCase(
  {
    id: "T1-F03-4",
    tier: 1,
    featureIds: [3],
    title: "suburb car sweepers use pf/ models, stay on walkable groundY & never penetrate solid boxes",
  },
  async () => {
    const { MAPS, groundY, sweeperPos, withMatchSweepers } = await loadSharedMaps();
    const sub = MAPS.suburb;
    const seeded = withMatchSweepers(sub, 1);
    assert.ok(seeded.sweepers.length >= 3, `suburb: expected >= 3 sweepers, got ${seeded.sweepers.length}`);
    const obs = sub.boxes.filter(
      (b) => !b.ghost && COVER_KINDS.has(b.kind) && b.pos[1] + b.size[1] / 2 > 0.35 && b.pos[1] - b.size[1] / 2 < 2.4,
    );
    for (const sw of seeded.sweepers) {
      assert.ok(sw.a.startsWith("pf/"), `suburb sweeper must use pf/ model, got ${sw.a}`);
      for (let step = 0; step < 64; step++) {
        const [sx, sz] = sweeperPos(sw, (step / 64) * sw.period);
        assert.ok(groundY(sub, sx, sz) !== null, `suburb: sweeper over void at (${sx.toFixed(2)}, ${sz.toFixed(2)})`);
        for (const o of obs) {
          const inside = Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2;
          assert.ok(!inside, `suburb: sweeper inside solid box ${JSON.stringify(o.pos)}`);
        }
      }
    }
  },
);

e2eCase(
  {
    id: "T1-F03-5",
    tier: 1,
    featureIds: [3],
    title: "fairy_town & suburb have >= 2 staggered return-lane chicanes, >= 1.5m cover & open A* paths",
  },
  async () => {
    const { MAPS, groundY } = await loadSharedMaps();
    for (const id of ["fairy_town", "suburb"] as const) {
      const md = MAPS[id];
      assertReturnLaneChicanesAndAStar(md, groundY);
      const covers = getCoverBoxes(md);
      assert.ok(covers.length > 0, `${id}: expected cover boxes`);
      for (const b of covers) {
        assert.ok(b.size[1] >= 1.5, `${id}: cover ${b.kind} height ${b.size[1]}m < 1.5m`);
      }
    }
  },
);

// ============================================================================
// Feature #4: A4.1 Rebuild wild_forest, toy_room & foam_range (T1-F04-1 .. 5)
// ============================================================================

e2eCase(
  {
    id: "T1-F04-1",
    tier: 1,
    featureIds: [4],
    title: "wild_forest, toy_room & foam_range use 100% pf/ assets with 0 missing GLBs",
  },
  async () => {
    const { MAPS, POLYFORK_BOUNDS } = await loadSharedMaps();
    assertAllPolyforkAssetsExist(MAPS.wild_forest, POLYFORK_BOUNDS);
    assertAllPolyforkAssetsExist(MAPS.toy_room, POLYFORK_BOUNDS);
    assertAllPolyforkAssetsExist(MAPS.foam_range, POLYFORK_BOUNDS);
  },
);

e2eCase(
  {
    id: "T1-F04-2",
    tier: 1,
    featureIds: [4],
    title: "wild_forest river push zones push players in water while elevated bridges avoid push",
  },
  async () => {
    const { MAPS, zoneEffect } = await loadSharedMaps();
    const forest = MAPS.wild_forest;
    const riverZones = forest.zones.filter((z) => z.k === "push");
    assert.ok(riverZones.length >= 1, "wild_forest: expected push river zones");
    const bridges = forest.boxes.filter((b) => b.kind === "bridge" && b.pos[1] + b.size[1] / 2 > 0.45);
    assert.ok(bridges.length >= 1, "wild_forest: expected elevated bridge boxes above river height (y > 0.45)");

    for (const rz of riverZones) {
      const inWater = zoneEffect(forest.zones, rz.c[0], 0.1, rz.c[1]);
      assert.ok(Math.hypot(inWater.px, inWater.pz) > 0, "wild_forest: river push zone must apply non-zero push at y=0.1");
    }
    for (const br of bridges) {
      const brTop = br.pos[1] + br.size[1] / 2;
      const onBridge = zoneEffect(forest.zones, br.pos[0], brTop, br.pos[2]);
      assert.equal(onBridge.px, 0, "wild_forest: bridge top should not receive river push px");
      assert.equal(onBridge.pz, 0, "wild_forest: bridge top should not receive river push pz");
    }
  },
);

e2eCase(
  {
    id: "T1-F04-3",
    tier: 1,
    featureIds: [4],
    title: "toy_room launch pads propel player in Match & pf/ sweepers traverse without solid penetration",
  },
  async () => {
    const { MAPS, PROFILES, groundY, sweeperPos, withMatchSweepers } = await loadSharedMaps();
    const toy = MAPS.toy_room;
    const pads = toy.zones.filter((z) => z.k === "pad");
    assert.ok(pads.length >= 2, "toy_room: expected launch pad zones");

    const seeded = withMatchSweepers(toy, 1);
    assert.ok(seeded.sweepers.length >= 3, `toy_room: expected >= 3 sweepers`);
    const obs = toy.boxes.filter(
      (b) => !b.ghost && COVER_KINDS.has(b.kind) && b.pos[1] + b.size[1] / 2 > 0.35 && b.pos[1] - b.size[1] / 2 < 2.4,
    );
    for (const sw of seeded.sweepers) {
      assert.ok(sw.a.startsWith("pf/"), `toy_room sweeper must use pf/ model, got ${sw.a}`);
      for (let step = 0; step < 64; step++) {
        const [sx, sz] = sweeperPos(sw, (step / 64) * sw.period);
        assert.ok(groundY(toy, sx, sz) !== null, `toy_room: sweeper over void at (${sx.toFixed(2)}, ${sz.toFixed(2)})`);
        for (const o of obs) {
          assert.ok(
            !(Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2),
            `toy_room: sweeper inside solid box ${JSON.stringify(o.pos)}`,
          );
        }
      }
    }

    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );
    const prevNoAug = process.env.NO_START_AUG;
    process.env.NO_START_AUG = "1";
    const m = new MatchCtor("F4TOY", "duo", "h0", false, PROFILES.hackathon_full, () => {}, "toy_room") as {
      addPlayer: (id: string, name: string, animal: string, bot: boolean, send: () => void) => unknown;
      start: (by: string) => Promise<void>;
      loop?: NodeJS.Timeout;
      players: Map<string, { body?: { setTranslation: (p: { x: number; y: number; z: number }, w: boolean) => void; setLinvel: (v: { x: number; y: number; z: number }, w: boolean) => void; linvel: () => { x: number; y: number; z: number } } }>;
      setInput: (id: string, inp: Record<string, unknown>) => void;
      tick: (dt: number) => void;
      destroy: () => void;
      world?: { free: () => void };
    };
    try {
      m.addPlayer("h0", "ToyPad", "bear", false, () => {});
      await m.start("h0");
      if (m.loop) clearInterval(m.loop);
      const pad = pads[0];
      const gy = groundY(toy, pad.c[0], pad.c[1]) ?? 0;
      const p = m.players.get("h0")!;
      p.body!.setTranslation({ x: pad.c[0], y: gy + 0.96, z: pad.c[1] }, true);
      p.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
      m.setInput("h0", { seq: 1, mx: 0, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false });
      m.tick(1 / 60);
      assert.ok(p.body!.linvel().y >= 10, `toy_room: pad vy=${p.body!.linvel().y} < 10`);
    } finally {
      m.destroy();
      m.world?.free();
      if (prevNoAug === undefined) delete process.env.NO_START_AUG;
      else process.env.NO_START_AUG = prevNoAug;
    }
  },
);

e2eCase(
  {
    id: "T1-F04-4",
    tier: 1,
    featureIds: [4],
    title: "foam_range preserves 3-lane sniper arena (center >=1.8m, balconies, pf/ cover >=1.5m, foam_drop guns)",
  },
  async () => {
    const { MAPS, PROFILES } = await loadSharedMaps();
    const foam = MAPS.foam_range;
    const centerPlatform = foam.boxes.find(
      (b) => Math.abs(b.pos[0]) < 1 && Math.abs(b.pos[2]) < 1 && b.pos[1] + b.size[1] / 2 >= 1.8,
    );
    assert.ok(centerPlatform, "foam_range: expected center sniper platform top >= 1.8m");
    assert.ok(foam.boxes.filter((b) => b.kind === "stair").length >= 4, "foam_range: expected stairs to center");
    assert.ok(foam.zones.filter((z) => z.k === "pad").length >= 4, "foam_range: expected launch pads");
    assert.ok(
      foam.boxes.filter((b) => b.kind === "platform" && Math.hypot(b.pos[0], b.pos[2]) > 20).length >= 4,
      "foam_range: expected 4 symmetrical balcony platforms",
    );
    for (const b of getCoverBoxes(foam)) {
      assert.ok(b.size[1] >= 1.5, `foam_range: cover height ${b.size[1]}m < 1.5m`);
    }
    assertAllPolyforkAssetsExist(foam, (await loadSharedMaps()).POLYFORK_BOUNDS);

    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );
    const msgs: Array<Record<string, unknown>> = [];
    const prevNoAug = process.env.NO_START_AUG;
    process.env.NO_START_AUG = "1";
    const m = new MatchCtor("F4FOAM", "duo", "h0", false, PROFILES.hackathon_full, () => {}, "foam_range") as {
      addPlayer: (id: string, name: string, animal: string, bot: boolean, send: (msg: Record<string, unknown>) => void) => unknown;
      start: (by: string) => Promise<void>;
      loop?: NodeJS.Timeout;
      activateEvent: (id: string) => void;
      tick: (dt: number) => void;
      destroy: () => void;
      world?: { free: () => void };
    };
    try {
      m.addPlayer("h0", "FoamTest", "bear", false, (msg) => msgs.push(msg));
      await m.start("h0");
      if (m.loop) clearInterval(m.loop);
      m.activateEvent("foam_drop");
      for (let i = 0; i < 15; i++) m.tick(1 / 60);
      const foamMsgs = msgs.filter((x) => x.t === "foam" && Array.isArray(x.guns) && (x.guns as unknown[]).length > 0);
      assert.ok(foamMsgs.length > 0, "foam_range: activateEvent('foam_drop') must spawn foam guns and emit S2C foam");
    } finally {
      m.destroy();
      m.world?.free();
      if (prevNoAug === undefined) delete process.env.NO_START_AUG;
      else process.env.NO_START_AUG = prevNoAug;
    }
  },
);

e2eCase(
  {
    id: "T1-F04-5",
    tier: 1,
    featureIds: [4],
    title: "wild_forest, toy_room & foam_range meet chicane density, >=1.5m cover & buildDropGrid.cand > 40",
  },
  async () => {
    const { MAPS, buildDropGrid, groundY } = await loadSharedMaps();
    for (const id of ["wild_forest", "toy_room", "foam_range"] as const) {
      const md = MAPS[id];
      assertReturnLaneChicanesAndAStar(md, groundY);
      const covers = getCoverBoxes(md);
      assert.ok(covers.length > 0, `${id}: expected cover colliders`);
      for (const b of covers) {
        assert.ok(b.size[1] >= 1.5, `${id}: cover ${b.kind} height ${b.size[1]}m < 1.5m`);
      }
      const grid = buildDropGrid(md);
      assert.ok(grid.cand.length > 40, `${id}: buildDropGrid.cand.length=${grid.cand.length} <= 40`);
    }
  },
);

// ============================================================================
// Feature #5: A4.2 Full 11-Map Audit, Thumbnails & Cleanup (T1-F05-1 .. 5)
// ============================================================================

e2eCase(
  {
    id: "T1-F05-1",
    tier: 1,
    featureIds: [5],
    title: "node scripts/measure-polyfork.mjs --check exits 0 with 0 missing map refs",
  },
  async () => {
    const res = await runCli(process.execPath, [join(REPO_ROOT, "scripts", "measure-polyfork.mjs"), "--check"], {
      cwd: REPO_ROOT,
      timeoutMs: 60_000,
    });
    assert.equal(res.code, 0, `measure-polyfork.mjs --check failed (${res.code}):\n${res.stdout}\n${res.stderr}`);
    assert.match(res.stdout, /polyfork-bounds\.ts is up-to-date/i);
    assert.match(res.stdout, /0 missing map refs/i);
  },
);

e2eCase(
  {
    id: "T1-F05-2",
    tier: 1,
    featureIds: [5],
    title: "render-map-thumbs.mjs renders all 11 maps with missing=0, drawCalls<=180 & valid JPEGs",
  },
  async () => {
    const { MAP_IDS } = await loadSharedMaps();
    assert.equal(MAP_IDS.length, 11);
    const tmpDir = mkdtempSync(join(os.tmpdir(), "bb-e2e-t1f05-"));
    try {
      const res = await runCli(
        process.execPath,
        [join(REPO_ROOT, "scripts", "render-map-thumbs.mjs"), "--maps", MAP_IDS.join(",")],
        { cwd: REPO_ROOT, env: { BB_THUMB_TMP: tmpDir }, timeoutMs: 120_000 },
      );
      assert.equal(res.code, 0, `render-map-thumbs.mjs failed (${res.code}):\n${res.stdout}\n${res.stderr}`);
      for (const id of MAP_IDS) {
        const line = res.stdout.split(/\r?\n/).find((l) => l.includes(`${id}:`));
        assert.ok(line, `Missing stdout line for ${id}:\n${res.stdout}`);
        assert.ok(line.includes("missing=0"), `${id}: expected missing=0 in "${line}"`);
        const m = line.match(/drawCalls=(\d+)/);
        assert.ok(m, `${id}: expected drawCalls=<n> in "${line}"`);
        assert.ok(Number(m[1]) <= 180, `${id}: drawCalls=${m[1]} exceeds 180`);
        verifyJpegThumb(id);
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  },
);

e2eCase(
  {
    id: "T1-F05-3",
    tier: 1,
    featureIds: [5],
    title: "All 11 maps SWEEPER_FALLBACK & withMatchSweepers(seed 0..19) use pf/, >=3 routes & 0 penetrations",
  },
  async () => {
    const { MAPS, MAP_IDS, buildWindingSweepers, groundY, sweeperPos, withMatchSweepers } = await loadSharedMaps();
    assert.equal(MAP_IDS.length, 11);
    for (const id of MAP_IDS) {
      const md = MAPS[id];
      const fb = buildWindingSweepers(id, md.half, md.boxes, md.vaults, [], 0);
      assert.ok(fb.length >= 3, `${id}: SWEEPER_FALLBACK returned ${fb.length} < 3 sweepers`);
      for (const sw of fb) {
        assert.ok(sw.a.startsWith("pf/"), `${id}: SWEEPER_FALLBACK uses non-pf asset "${sw.a}"`);
      }

      const obs = md.boxes.filter(
        (b) => !b.ghost && COVER_KINDS.has(b.kind) && b.pos[1] + b.size[1] / 2 > 0.35 && b.pos[1] - b.size[1] / 2 < 2.4,
      );
      for (let seed = 0; seed < 20; seed++) {
        const seeded = withMatchSweepers(md, seed);
        assert.ok(seeded.sweepers.length >= 3, `${id} seed=${seed}: expected >= 3 sweepers, got ${seeded.sweepers.length}`);
        for (const sw of seeded.sweepers) {
          assert.ok(sw.a.startsWith("pf/"), `${id} seed=${seed}: non-pf sweeper "${sw.a}"`);
          for (let step = 0; step < 64; step++) {
            const [sx, sz] = sweeperPos(sw, (step / 64) * sw.period);
            assert.ok(groundY(md, sx, sz) !== null, `${id} seed=${seed}: sweeper over void at (${sx.toFixed(2)}, ${sz.toFixed(2)})`);
            for (const o of obs) {
              assert.ok(
                !(Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2),
                `${id} seed=${seed}: sweeper inside solid box ${JSON.stringify(o.pos)}`,
              );
            }
          }
        }
      }
    }
  },
);

e2eCase(
  {
    id: "T1-F05-4",
    tier: 1,
    featureIds: [5],
    title: "COLLIDERS === {}, MAPS === RAW_MAPS box counts & 0 non-pf assets across all 11 maps",
  },
  async () => {
    const { MAPS, RAW_MAPS, MAP_IDS, POLYFORK_BOUNDS } = await loadSharedMaps();
    const colMod = await loadModule("packages/shared/src/maps/colliders.ts");
    const COLLIDERS = requireExport<Record<string, unknown>>(colMod, "COLLIDERS", "packages/shared/src/maps/colliders.ts");
    assert.equal(Object.keys(COLLIDERS).length, 0, "COLLIDERS in colliders.ts must be empty {}");
    assert.equal(MAP_IDS.length, 11);
    for (const id of MAP_IDS) {
      assert.equal(MAPS[id].boxes.length, RAW_MAPS[id].boxes.length, `${id}: MAPS box count diverges from RAW_MAPS`);
      assertAllPolyforkAssetsExist(MAPS[id], POLYFORK_BOUNDS);
    }
  },
);

e2eCase(
  {
    id: "T1-F05-5",
    tier: 1,
    featureIds: [5],
    title: "typecheck, @bb/web build, polyfork.test.ts & stress.test.ts all exit 0 across 11/11 maps",
  },
  async () => {
    const tc = await runNpm(["run", "typecheck"], 120_000);
    assert.equal(tc.code, 0, `npm run typecheck failed:\n${tc.stdout}\n${tc.stderr}`);

    const wb = await runNpm(["--workspace=@bb/web", "run", "build"], 120_000);
    assert.equal(wb.code, 0, `web build failed:\n${wb.stdout}\n${wb.stderr}`);

    const pf = await runCli(process.execPath, ["--import", "tsx", join(REPO_ROOT, "apps", "server", "test", "polyfork.test.ts")], {
      cwd: REPO_ROOT,
      timeoutMs: 120_000,
    });
    assert.equal(pf.code, 0, `polyfork.test.ts failed:\n${pf.stdout}\n${pf.stderr}`);

    const st = await runCli(process.execPath, ["--import", "tsx", join(REPO_ROOT, "apps", "server", "test", "stress.test.ts")], {
      cwd: REPO_ROOT,
      timeoutMs: 120_000,
    });
    assert.equal(st.code, 0, `stress.test.ts failed:\n${st.stdout}\n${st.stderr}`);
    assert.ok(!/NaN/.test(st.stdout), `stress.test.ts reported NaN:\n${st.stdout}`);
  },
);

// ============================================================================
// Feature #6: B1.1 Atomic Serial Scarcity & Provenance (T1-F06-1 .. T1-F06-5)
// ============================================================================

e2eCase(
  {
    id: "T1-F06-1",
    tier: 1,
    featureIds: [6],
    title: "Supply cap precedence: nft->50, legendary->100, epic->250, rare/uncommon/common->null",
  },
  async () => {
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const MAX_SUPPLY = requireExport<{ nft: number; legendary: number; epic: number }>(lootMod, "MAX_SUPPLY", "loot.ts");
    const SEASON_ID = requireExport<string>(lootMod, "SEASON_ID", "loot.ts");
    const SOLANA_ITEMS = requireExport<SolanaItemDef[]>(lootMod, "SOLANA_ITEMS", "loot.ts");
    const itemMaxSupply = requireExport<(def: SolanaItemDef) => number | null>(lootMod, "itemMaxSupply", "loot.ts");

    assert.equal(SEASON_ID, "S1");
    assert.equal(MAX_SUPPLY.nft, 50);
    assert.equal(MAX_SUPPLY.legendary, 100);
    assert.equal(MAX_SUPPLY.epic, 250);

    const nftEpic = SOLANA_ITEMS.find((i) => i.category === "nft" && i.rarity === "epic");
    const nftLeg = SOLANA_ITEMS.find((i) => i.category === "nft" && i.rarity === "legendary");
    const nonNftLeg = SOLANA_ITEMS.find((i) => i.category !== "nft" && i.rarity === "legendary");
    const nonNftEpic = SOLANA_ITEMS.find((i) => i.category !== "nft" && i.rarity === "epic");
    const rare = SOLANA_ITEMS.find((i) => i.rarity === "rare");
    const uncommon = SOLANA_ITEMS.find((i) => i.rarity === "uncommon");
    const common = SOLANA_ITEMS.find((i) => i.rarity === "common");

    assert.ok(nftEpic && nftLeg && nonNftEpic && rare && uncommon && common);
    assert.equal(itemMaxSupply(nftEpic), 50, "category=nft must override epic rarity -> 50");
    assert.equal(itemMaxSupply(nftLeg), 50, "category=nft must override legendary rarity -> 50");
    if (nonNftLeg) assert.equal(itemMaxSupply(nonNftLeg), 100);
    assert.equal(itemMaxSupply(nonNftEpic), 250);
    assert.equal(itemMaxSupply(rare), null);
    assert.equal(itemMaxSupply(uncommon), null);
    assert.equal(itemMaxSupply(common), null);
  },
);

e2eCase(
  {
    id: "T1-F06-2",
    tier: 1,
    featureIds: [6],
    title: "Sequential serialNo per (itemId, seasonId) via adminGrant & openCrate with S1/crate metadata",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      // Connect 3 distinct wallets -> adminGrant allocates sequential serialNo 1, 2, 3 per (itemId, "S1")
      const clients: Array<{ client: WsClient; inv: { items: InvItemView[] } }> = [];
      try {
        for (let k = 0; k < 3; k++) {
          const { client } = await connectWithSiws(srv.wsUrl);
          client.sendRaw({ t: "adminGrant" });
          const inv = await client.waitForMsg<{ t: "invState"; items: InvItemView[] }>("invState");
          clients.push({ client, inv });
        }

        const item0 = clients[0].inv.items.find((i) => i.itemId === "amulet_star");
        const item1 = clients[1].inv.items.find((i) => i.itemId === "amulet_star");
        const item2 = clients[2].inv.items.find((i) => i.itemId === "amulet_star");
        assert.ok(item0 && item1 && item2);
        assert.equal(item0.serialNo, 1);
        assert.equal(item1.serialNo, 2);
        assert.equal(item2.serialNo, 3);
        assert.equal(item0.maxSupply, 250);
        assert.equal(item0.seasonId, "S1");

        // Now open 3 classic crates sequentially on client 0 and verify serialNo increments & invState matches
        const c0 = clients[0].client;
        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          for (let n = 0; n < 3; n++) {
            const beforeRows = db
              .prepare("SELECT item_id, last_serial FROM item_serial_counters WHERE season_id = 'S1'")
              .all() as Array<{ item_id: string; last_serial: number }>;
            const beforeMap = new Map(beforeRows.map((r) => [r.item_id, r.last_serial]));

            c0.sendRaw({ t: "openCrate", crateId: "classic" });
            const opened = await c0.waitForMsg<{ t: "crateOpened"; crateId: string; instance: InvItemView }>("crateOpened");
            const invAfter = await c0.waitForMsg<{ t: "invState"; items: InvItemView[] }>("invState");

            assert.equal(opened.crateId, "classic");
            assert.equal(opened.instance.seasonId, "S1");
            assert.equal(opened.instance.origin, "crate");
            const prevSerial = beforeMap.get(opened.instance.itemId) ?? 0;
            assert.equal(opened.instance.serialNo, prevSerial + 1, "openCrate must allocate next sequential serialNo");

            const inInv = invAfter.items.find((x) => x.instanceId === opened.instance.instanceId);
            assert.ok(inInv, "Opened instance must appear in invState.items");
            assert.equal(inInv.serialNo, opened.instance.serialNo);
            assert.equal(inInv.seasonId, "S1");
            assert.equal(inInv.origin, "crate");
          }
        } finally {
          db.close();
        }
      } finally {
        for (const c of clients) await c.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F06-3",
    tier: 1,
    featureIds: [6],
    title: "Stream Drop claim + openCrate preserves origin='stream_drop' & streamerTag='milkywayyy'",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    const spectators: WsClient[] = [];
    let session: Awaited<ReturnType<typeof setupActiveMatchWithOverlayAndHost>> | null = null;
    try {
      session = await setupActiveMatchWithOverlayAndHost(srv.wsUrl, "milkywayyy");
      const viewerFid = "viewer_f06_3_fid";
      const viewer = await WsClient.connect(srv.wsUrl);
      spectators.push(viewer);
      await viewer.waitForMsg("welcome");
      viewer.sendRaw({ t: "spectate", code: session.code, fid: viewerFid });
      await viewer.waitForMsg("start");

      await pushHypeToTriggerStreamDrop(srv.wsUrl, session.code, spectators);
      const dropMsg = await viewer.waitForMsg<{ t: "streamDrop"; drop: StreamDropEvent }>("streamDrop", 8000);
      assert.equal(dropMsg.drop.streamerTag, "milkywayyy");

      viewer.sendRaw({ t: "claimStreamDrop", dropId: dropMsg.drop.dropId, fid: viewerFid });
      const claimed = await viewer.waitForMsg<{ t: "streamDropClaimed"; crateId: string; rarity: LootRarity; streamerTag: string }>(
        "streamDropClaimed",
      );
      assert.equal(claimed.streamerTag, "milkywayyy");

      viewer.sendRaw({ t: "claimQuestKey", rarity: claimed.rarity, questKey: "f06-3-key", fid: viewerFid });
      await viewer.waitForMsg("invState");

      viewer.sendRaw({ t: "openCrate", crateId: claimed.crateId, fid: viewerFid });
      const opened = await viewer.waitForMsg<{ t: "crateOpened"; instance: InvItemView }>("crateOpened");
      const inv = await viewer.waitForMsg<{ t: "invState"; items: InvItemView[] }>("invState");

      assert.equal(opened.instance.origin, "stream_drop");
      assert.equal(opened.instance.streamerTag, "milkywayyy");
      const found = inv.items.find((x) => x.instanceId === opened.instance.instanceId);
      assert.ok(found);
      assert.equal(found.origin, "stream_drop");
      assert.equal(found.streamerTag, "milkywayyy");
    } finally {
      for (const s of spectators) await s.close();
      await session?.closeAll();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F06-4",
    tier: 1,
    featureIds: [6],
    title: "spinWheel item reward carries origin='wheel', serialNo>=1, seasonId='S1' & matching maxSupply",
  },
  async () => {
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const ITEM_BY_ID = requireExport<Record<string, SolanaItemDef>>(lootMod, "ITEM_BY_ID", "loot.ts");
    const itemMaxSupply = requireExport<(def: SolanaItemDef) => number | null>(lootMod, "itemMaxSupply", "loot.ts");

    const srv = await spawnIsolatedServer();
    try {
      let wonItem: InvItemView | undefined;
      for (let attempt = 0; attempt < 3 && !wonItem; attempt++) {
        const { client } = await connectWithSiws(srv.wsUrl);
        try {
          client.sendRaw({ t: "adminGrant" });
          const inv = await client.waitForMsg<{ t: "invState"; spinTickets: number }>("invState");
          const tickets = inv.spinTickets;
          for (let s = 0; s < tickets; s++) {
            client.sendRaw({ t: "spinWheel" });
            const wr = await client.waitForMsg<{ t: "wheelResult"; instance?: InvItemView }>("wheelResult");
            await client.waitForMsg("invState");
            if (wr.instance) {
              wonItem = wr.instance;
              break;
            }
          }
        } finally {
          await client.close();
        }
      }

      assert.ok(wonItem, "Expected Lucky Wheel to land on an item slot within 150 spins");
      assert.equal(wonItem.origin, "wheel");
      assert.equal(wonItem.seasonId, "S1");
      assert.ok(typeof wonItem.serialNo === "number" && wonItem.serialNo >= 1, `Expected serialNo >= 1, got ${wonItem.serialNo}`);
      const def = ITEM_BY_ID[wonItem.itemId];
      assert.ok(def);
      assert.equal(wonItem.maxSupply, itemMaxSupply(def));
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F06-5",
    tier: 1,
    featureIds: [6],
    title: "InventoryScreen renders #007/50, S1 & Stream Drop @milkywayyy provenance badge",
  },
  async () => {
    const g = globalThis as Record<string, unknown>;
    const prevDoc = g.document;
    const prevWin = g.window;
    const prevLs = g.localStorage;
    const prevAddEv = g.addEventListener;
    const prevRemEv = g.removeEventListener;

    const elements = new Map<string, FakeEl>();
    const getEl = (id: string) => {
      let el = elements.get(id);
      if (!el) {
        el = makeFakeElement(id);
        elements.set(id, el);
      }
      return el;
    };
    const store = new Map<string, string>();
    try {
      g.localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      };
      if (!g.addEventListener) g.addEventListener = () => {};
      if (!g.removeEventListener) g.removeEventListener = () => {};
      g.window = g;
      g.document = {
        getElementById: (id: string) => getEl(id),
        createElement: () => ({
          width: 0,
          height: 0,
          getContext: () => {
            throw new Error("no webgl in node");
          },
        }),
      };

      const invMod = await loadModule("apps/web/src/ui/screens/InventoryScreen.ts");
      const setInventoryData = requireExport<(d: Record<string, unknown>) => void>(invMod, "setInventoryData", "InventoryScreen.ts");
      const setInvTab = requireExport<(t: "crates" | "keys" | "items" | "wheel") => void>(invMod, "setInvTab", "InventoryScreen.ts");
      const renderInventory = requireExport<() => void>(invMod, "renderInventory", "InventoryScreen.ts");

      setInventoryData({
        crates: {},
        keys: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 },
        spinTickets: 0,
        items: [
          {
            instanceId: "e2e-inst-007",
            itemId: "nft_classic_1",
            rarity: "epic",
            mintAddress: null,
            mintTxSig: null,
            equipped: false,
            listedId: null,
            acquiredVia: "crate",
            acquiredAt: Date.now(),
            serialNo: 7,
            maxSupply: 50,
            seasonId: "S1",
            origin: "stream_drop",
            streamerTag: "milkywayyy",
          },
        ],
      });
      setInvTab("items");
      renderInventory();

      const html = getEl("invBody").innerHTML;
      assert.match(html, /#0*7\/50/, `Expected #007/50 or #7/50 in rendered inventory HTML:\n${html}`);
      assert.ok(html.includes("S1"), "Expected seasonId S1 in rendered inventory HTML");
      assert.match(html, /milkywayyy/i, "Expected streamerTag milkywayyy in rendered inventory HTML");
      assert.match(html, /stream\s*drop/i, "Expected Stream Drop provenance badge in rendered inventory HTML");
    } finally {
      g.document = prevDoc;
      g.window = prevWin;
      g.localStorage = prevLs;
      g.addEventListener = prevAddEv;
      g.removeEventListener = prevRemEv;
    }
  },
);

// ============================================================================
// Feature #7: B1.2 3D Equipped Loot Sockets (T1-F07-1 .. T1-F07-5)
// ============================================================================

e2eCase(
  {
    id: "T1-F07-1",
    tier: 1,
    featureIds: [7],
    title: "CATEGORY_SOCKET maps accessory->head, armor->back, relic->orbit, weapon_skin->hand",
  },
  async () => {
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const CATEGORY_SOCKET = requireExport<Record<string, LootSocket>>(lootMod, "CATEGORY_SOCKET", "loot.ts");
    const itemSocket = requireExport<(id: string) => LootSocket>(lootMod, "itemSocket", "loot.ts");

    assert.equal(CATEGORY_SOCKET.accessory, "head");
    assert.equal(CATEGORY_SOCKET.armor, "back");
    assert.equal(CATEGORY_SOCKET.relic, "orbit");
    assert.equal(CATEGORY_SOCKET.weapon_skin, "hand");
    assert.equal(itemSocket("tiara"), "head");
    assert.equal(itemSocket("shield_tower"), "back");
    assert.equal(itemSocket("gem_ruby"), "orbit");
    assert.equal(itemSocket("sword_katana"), "hand");
  },
);

e2eCase(
  {
    id: "T1-F07-2",
    tier: 1,
    featureIds: [7],
    title: "equipLoot syncs RosterEntry.equippedItem to both equipping player and other players in match",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const a = await connectWithSiws(srv.wsUrl);
      const b = await connectWithSiws(srv.wsUrl);
      try {
        a.client.sendRaw({ t: "adminGrant" });
        const invA = await a.client.waitForMsg<{ t: "invState"; items: InvItemView[] }>("invState");
        const katana = invA.items.find((i) => i.itemId === "sword_katana");
        assert.ok(katana, "Expected sword_katana in admin inventory");

        a.client.sendRaw({ t: "equipLoot", instanceId: katana.instanceId });
        const invEq = await a.client.waitForMsg<{ t: "invState"; items: InvItemView[] }>("invState");
        assert.equal(invEq.items.find((i) => i.instanceId === katana.instanceId)?.equipped, true);

        a.client.sendRaw({ t: "create", name: "PlayerA", animal: "bear", mode: "squad", bots: true });
        const lobbyA = await a.client.waitForMsg<{ t: "lobby"; code: string }>("lobby");

        b.client.sendRaw({ t: "join", code: lobbyA.code, name: "PlayerB", animal: "fox" });
        await b.client.waitForMsg("lobby");

        b.client.sendRaw({ t: "ready", on: true });
        a.client.sendRaw({ t: "ready", on: true });
        a.client.sendRaw({ t: "start" });
        await Promise.all([a.client.waitForMsg("start"), b.client.waitForMsg("start")]);

        const augA = await a.client.waitForMsg<{ t: "augVote"; cards: Array<{ id: string }> }>("augVote");
        const augB = await b.client.waitForMsg<{ t: "augVote"; cards: Array<{ id: string }> }>("augVote");
        a.client.sendRaw({ t: "voteAug", cardId: augA.cards[0].id });
        b.client.sendRaw({ t: "voteAug", cardId: augB.cards[0].id });
        await Promise.all([a.client.waitForMsg("augResult"), b.client.waitForMsg("augResult")]);

        const rosterA = await a.client.waitForMsg<{ t: "roster"; entries: RosterEntry[] }>("roster");
        const rosterB = await b.client.waitForMsg<{ t: "roster"; entries: RosterEntry[] }>("roster");

        for (const r of [rosterA, rosterB]) {
          const entryA = r.entries.find((e) => e.name === "PlayerA");
          assert.ok(entryA, "Expected PlayerA in roster");
          assert.ok(entryA.equippedItem, "Expected equippedItem on PlayerA RosterEntry");
          assert.equal(entryA.equippedItem.itemId, "sword_katana");
          assert.equal(entryA.equippedItem.rarity, "rare");
          assert.equal(entryA.equippedItem.socket, "hand");
          assert.equal(entryA.equippedItem.serialNo, katana.serialNo);
        }
      } finally {
        await b.client.close();
        await a.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F07-3",
    tier: 1,
    featureIds: [7],
    title: "equipLoot { instanceId: null } unequips item and omits equippedItem in lobby & roster",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const { client } = await connectWithSiws(srv.wsUrl);
      try {
        client.sendRaw({ t: "adminGrant" });
        const inv = await client.waitForMsg<{ t: "invState"; items: InvItemView[] }>("invState");
        const target = inv.items[0];
        assert.ok(target);

        client.sendRaw({ t: "equipLoot", instanceId: target.instanceId });
        await client.waitForMsg("invState");

        client.sendRaw({ t: "create", name: "UnequipMe", animal: "bear", mode: "duo", bots: true });
        await client.waitForMsg("lobby");

        client.sendRaw({ t: "equipLoot", instanceId: null });
        const invUn = await client.waitForMsg<{ t: "invState"; items: InvItemView[] }>("invState");
        assert.ok(invUn.items.every((i) => !i.equipped), "All items must have equipped=false after unequip");

        const lobbyUn = await client.waitForMsg<{ t: "lobby"; players: Array<{ name: string; equippedItem?: unknown }> }>("lobby");
        const meLobby = lobbyUn.players.find((p) => p.name === "UnequipMe");
        assert.ok(meLobby);
        assert.equal(meLobby.equippedItem ?? undefined, undefined, "Lobby player should omit equippedItem after unequip");

        client.sendRaw({ t: "start" });
        await client.waitForMsg("start");
        const aug = await client.waitForMsg<{ t: "augVote"; cards: Array<{ id: string }> }>("augVote");
        client.sendRaw({ t: "voteAug", cardId: aug.cards[0].id });
        await client.waitForMsg("augResult");

        const roster = await client.waitForMsg<{ t: "roster"; entries: RosterEntry[] }>("roster");
        const meRoster = roster.entries.find((e) => e.name === "UnequipMe");
        assert.ok(meRoster);
        assert.equal(meRoster.equippedItem ?? undefined, undefined, "RosterEntry must omit equippedItem after unequip");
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
    id: "T1-F07-4",
    tier: 1,
    featureIds: [7],
    title: "Equipped legendary item causes 0 physics/stat delta and keeps 29-byte binary snapshot stride",
  },
  async () => {
    const sharedMod = await loadModule("packages/shared/src/index.ts");
    const encodeSnapshot = requireExport<(s: Snapshot, r: RosterEntry[]) => Uint8Array>(sharedMod, "encodeSnapshot", "@bb/shared");
    const decodeSnapshot = requireExport<(buf: ArrayBuffer, r: RosterEntry[]) => Snapshot>(sharedMod, "decodeSnapshot", "@bb/shared");
    const PROFILES = requireExport<Record<string, unknown>>(sharedMod, "PROFILES", "@bb/shared");

    const equipped: EquippedLootVisual = {
      itemId: "nft_void_2",
      rarity: "legendary",
      socket: "orbit",
      serialNo: 1,
      maxSupply: 50,
    };
    const rPlain: RosterEntry[] = [{ id: "p1", name: "A", team: 0, animal: "bear", bot: false }];
    const rTwo: RosterEntry[] = [
      { id: "p1", name: "A", team: 0, animal: "bear", bot: false, equippedItem: equipped },
      { id: "p2", name: "B", team: 1, animal: "bear", bot: false },
    ];
    const mkPlayerSnap = (id: string, eq?: EquippedLootVisual) => ({
      id,
      name: id,
      team: 0,
      animal: "bear" as const,
      equippedItem: eq,
      p: [1, 1, 1] as V3,
      q: [0, 0, 0, 1] as [number, number, number, number],
      v: [0, 0, 0] as V3,
      carry: 0,
      dazed: false,
      dead: false,
      grabbing: null,
      punching: false,
      stealing: 0,
      marked: false,
      scale: 1,
      bot: false,
    });
    const snap1: Snapshot = {
      t: "snap",
      time: 1,
      players: [mkPlayerSnap("p1")],
      coins: [],
      vaults: [{ team: 0, bank: 0, cracked: false }],
      fx: [],
      hazards: [],
      treasures: [],
      zone: null,
      collapsed: false,
      ackSeq: 1,
    };
    const snap2: Snapshot = {
      ...snap1,
      players: [mkPlayerSnap("p1", equipped), mkPlayerSnap("p2")],
    };
    const b1 = encodeSnapshot(snap1, rPlain);
    const b1Eq = encodeSnapshot({ ...snap1, players: [mkPlayerSnap("p1", equipped)] }, [{ ...rPlain[0], equippedItem: equipped }]);
    const b2 = encodeSnapshot(snap2, rTwo);
    assert.deepEqual(b1Eq, b1, "equippedItem must not alter binary snapshot bytes");
    assert.equal(b2.length - b1.length, 29, `Expected exact 29-byte per-player snapshot stride, got ${b2.length - b1.length}`);
    const decoded = decodeSnapshot(b1Eq.buffer.slice(b1Eq.byteOffset, b1Eq.byteOffset + b1Eq.byteLength) as ArrayBuffer, [
      { ...rPlain[0], equippedItem: equipped },
    ]);
    assert.equal(decoded.players[0].equippedItem?.itemId, "nft_void_2");

    // Verify 0 gameplay/physics stat impact in Rapier Match
    const matchMod = await loadModule("apps/server/src/game/match.ts");
    const MatchCtor = requireExport<new (...args: unknown[]) => Record<string, unknown>>(
      matchMod,
      "Match",
      "apps/server/src/game/match.ts",
    );
    const prevNoAug = process.env.NO_START_AUG;
    process.env.NO_START_AUG = "1";
    const runPhysicsProbe = async (withEq: boolean) => {
      const m = new MatchCtor(withEq ? "EQ1" : "EQ0", "duo", "h0", false, PROFILES.hackathon_full, () => {}, "harbor_sunset") as {
        addPlayer: (id: string, name: string, animal: string, bot: boolean, send: () => void) => { equippedItem?: EquippedLootVisual };
        start: (by: string) => Promise<void>;
        loop?: NodeJS.Timeout;
        map: MapDef;
        players: Map<string, { body?: { setTranslation: (p: { x: number; y: number; z: number }, w: boolean) => void; setLinvel: (v: { x: number; y: number; z: number }, w: boolean) => void; translation: () => { x: number; y: number; z: number }; linvel: () => { x: number; y: number; z: number } } }>;
        setInput: (id: string, inp: Record<string, unknown>) => void;
        tick: (dt: number) => void;
        destroy: () => void;
        world?: { free: () => void };
      };
      try {
        const pl = m.addPlayer("h0", "Phys", "bear", false, () => {});
        if (withEq) pl.equippedItem = equipped;
        await m.start("h0");
        if (m.loop) clearInterval(m.loop);
        m.map.sweepers = [];
        const body = m.players.get("h0")!.body!;
        body.setTranslation({ x: 0, y: 1.0, z: 32 }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        let peakY = -1e9;
        for (let i = 0; i < 40; i++) {
          m.setInput("h0", { seq: i + 1, mx: 1, mz: 0, yaw: Math.PI / 2, jump: i === 0, run: true, punch: false, grab: false, dive: false, interact: false });
          m.tick(1 / 60);
          peakY = Math.max(peakY, body.translation().y);
        }
        return { pos: body.translation(), vel: body.linvel(), peakY };
      } finally {
        m.destroy();
        m.world?.free();
      }
    };
    try {
      const a = await runPhysicsProbe(false);
      const b = await runPhysicsProbe(true);
      assert.ok(Math.abs(a.pos.x - b.pos.x) < 1e-5, `Equipped loot altered move distance: ${a.pos.x} vs ${b.pos.x}`);
      assert.ok(Math.abs(a.peakY - b.peakY) < 1e-5, `Equipped loot altered jump height: ${a.peakY} vs ${b.peakY}`);
      assert.ok(Math.abs(a.vel.x - b.vel.x) < 1e-5, `Equipped loot altered velocity: ${a.vel.x} vs ${b.vel.x}`);
    } finally {
      if (prevNoAug === undefined) delete process.env.NO_START_AUG;
      else process.env.NO_START_AUG = prevNoAug;
    }
  },
);

e2eCase(
  {
    id: "T1-F07-5",
    tier: 1,
    featureIds: [7],
    title: "@bb/web builds cleanly and scene-kit attaches EquippedLootVisual to all 4 sockets (head/back/orbit/hand)",
  },
  async () => {
    const wb = await runNpm(["--workspace=@bb/web", "run", "build"], 120_000);
    assert.equal(wb.code, 0, `@bb/web build failed:\n${wb.stdout}\n${wb.stderr}`);

    const g = globalThis as Record<string, unknown>;
    const prevDoc = g.document;
    const prevWin = g.window;
    const prevLs = g.localStorage;
    const prevAddEv = g.addEventListener;
    const prevRemEv = g.removeEventListener;
    const prevFetch = g.fetch;
    const store = new Map<string, string>();
    try {
      g.localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      };
      if (!g.addEventListener) g.addEventListener = () => {};
      if (!g.removeEventListener) g.removeEventListener = () => {};
      g.window = g;
      g.document = {
        createElement: () => ({ width: 320, height: 68, getContext: () => createMock2dCtx() }),
        dispatchEvent: () => true,
      };
      g.fetch = async () => new Response("Not Found", { status: 404 });

      const kitMod = await loadModule("apps/web/src/engine/scene-kit.ts");
      const makeAnimal = requireExport<
        (animal: string, team: number, name: string) => {
          sockets: Record<LootSocket, { children: unknown[]; parent?: unknown }>;
          body: { geometry: unknown };
          equippedNode?: unknown;
          equippedAura?: unknown;
        }
      >(kitMod, "makeAnimal", "scene-kit.ts");
      const syncEquippedLoot = requireExport<(v: unknown, eq: EquippedLootVisual | null) => void>(
        kitMod,
        "syncEquippedLoot",
        "scene-kit.ts",
      );

      const v = makeAnimal("bear", 0, "SocketCheck");
      const origBodyGeo = v.body.geometry;
      const samples: Array<{ socket: LootSocket; itemId: string; rarity: LootRarity }> = [
        { socket: "head", itemId: "tiara", rarity: "rare" },
        { socket: "back", itemId: "shield_tower", rarity: "rare" },
        { socket: "orbit", itemId: "nft_classic_1", rarity: "epic" },
        { socket: "hand", itemId: "sword_katana", rarity: "rare" },
      ];
      for (const s of samples) {
        assert.ok(v.sockets[s.socket], `Missing socket "${s.socket}" on AnimalView`);
        syncEquippedLoot(v, { itemId: s.itemId, rarity: s.rarity, socket: s.socket, serialNo: 1 });
        assert.ok(v.equippedNode, `Expected equippedNode for socket ${s.socket}`);
        assert.ok(v.equippedAura, `Expected equippedAura for socket ${s.socket}`);
        assert.ok(v.sockets[s.socket].children.length >= 2, `Socket ${s.socket} must hold aura + visual node`);
      }
      syncEquippedLoot(v, null);
      assert.equal(v.equippedNode, undefined);
      assert.equal(v.body.geometry, origBodyGeo, "Cosmetic socket attachment must not alter body geometry");
    } finally {
      g.document = prevDoc;
      g.window = prevWin;
      g.localStorage = prevLs;
      g.addEventListener = prevAddEv;
      g.removeEventListener = prevRemEv;
      g.fetch = prevFetch;
    }
  },
);

// ============================================================================
// Feature #8: B1.3 Atomic 30s Stream Drop Crates & fid Merge (T1-F08-1 .. 5)
// ============================================================================

e2eCase(
  {
    id: "T1-F08-1",
    tier: 1,
    featureIds: [8],
    title: "100% Hype auto-triggers Stream Drop broadcast (<500ms) with ~30_000ms window to spectator & overlay",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    const spectators: WsClient[] = [];
    let session: Awaited<ReturnType<typeof setupActiveMatchWithOverlayAndHost>> | null = null;
    try {
      session = await setupActiveMatchWithOverlayAndHost(srv.wsUrl, "hype_streamer");
      const viewer = await WsClient.connect(srv.wsUrl);
      spectators.push(viewer);
      await viewer.waitForMsg("welcome");
      viewer.sendRaw({ t: "spectate", code: session.code, fid: "viewer_fid_001" });
      await viewer.waitForMsg("start");

      // Push hype to 98 first (4 * 21 = 84 + 5 from viewer = 89 -> + 2 + 14? Wait: 4 * 21 = 84 + 5 = 89, plus 1 cheer = 91)
      for (let i = 0; i < 4; i++) {
        const sp = await WsClient.connect(srv.wsUrl);
        spectators.push(sp);
        await sp.waitForMsg("welcome");
        sp.sendRaw({ t: "spectate", code: session.code, fid: `hype_prep_${i}_0000` });
        await sp.waitForMsg("start");
        sp.sendRaw({ t: "cheer", team: 0 });
        sp.sendRaw({ t: "specChaos", kind: "hype" });
      }
      // Threshold crossing trigger
      const tSent = Date.now();
      viewer.sendRaw({ t: "specChaos", kind: "hype" });

      const [specDrop, ovDrop] = await Promise.all([
        viewer.waitForMsg<{ t: "streamDrop"; drop: StreamDropEvent }>("streamDrop", 5000),
        session.overlay.waitForMsg<{ t: "streamDrop"; drop: StreamDropEvent }>("streamDrop", 5000),
      ]);
      const tRecv = Date.now();
      assert.ok(tRecv - tSent < 500, `Expected Stream Drop broadcast in < 500ms, took ${tRecv - tSent}ms`);
      assert.equal(specDrop.drop.dropId, ovDrop.drop.dropId);
      assert.equal(specDrop.drop.claimedCount, 0);
      assert.ok(specDrop.drop.totalSlots >= 1);
      assert.equal(specDrop.drop.streamerTag, "hype_streamer");
      assert.ok(specDrop.drop.claimUrl.includes(specDrop.drop.dropId));
      const ttl = specDrop.drop.expiresAt - tRecv;
      assert.ok(ttl >= 28_000 && ttl <= 31_000, `Expected ~30_000ms window, got ${ttl}ms`);
    } finally {
      for (const s of spectators) await s.close();
      await session?.closeAll();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F08-2",
    tier: 1,
    featureIds: [8],
    title: "Big donation via streamTestTrigger (>= 500 coins/bits) broadcasts streamDrop with donor & streamerTag",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    let session: Awaited<ReturnType<typeof setupActiveMatchWithOverlayAndHost>> | null = null;
    let viewer: WsClient | null = null;
    try {
      session = await setupActiveMatchWithOverlayAndHost(srv.wsUrl, "milkywayyy");
      viewer = await WsClient.connect(srv.wsUrl);
      await viewer.waitForMsg("welcome");
      viewer.sendRaw({ t: "spectate", code: session.code, fid: "viewer_fid_002" });
      await viewer.waitForMsg("start");

      session.host.sendRaw({
        t: "streamTestTrigger",
        platform: "tiktok",
        action: "stream_drop",
        senderName: "BigWhale500",
        valueUsdEst: 10,
        rawLabel: "TikTok · Lion (500+)",
      });

      const [specDrop, ovDrop] = await Promise.all([
        viewer.waitForMsg<{ t: "streamDrop"; drop: StreamDropEvent }>("streamDrop", 3000),
        session.overlay.waitForMsg<{ t: "streamDrop"; drop: StreamDropEvent }>("streamDrop", 3000),
      ]);
      assert.equal(specDrop.drop.dropId, ovDrop.drop.dropId);
      assert.equal(specDrop.drop.streamerTag, "milkywayyy");
      assert.match(specDrop.drop.triggeredBy, /BigWhale500/i);
    } finally {
      await viewer?.close();
      await session?.closeAll();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F08-3",
    tier: 1,
    featureIds: [8],
    title: "Anonymous fid spectator claims Stream Drop atomically -> streamDropClaimed & +1 crate in invState",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    const spectators: WsClient[] = [];
    let session: Awaited<ReturnType<typeof setupActiveMatchWithOverlayAndHost>> | null = null;
    try {
      session = await setupActiveMatchWithOverlayAndHost(srv.wsUrl, "claim_streamer");
      const viewerFid = "viewer_fid_003";
      const viewer = await WsClient.connect(srv.wsUrl);
      spectators.push(viewer);
      await viewer.waitForMsg("welcome");
      viewer.sendRaw({ t: "spectate", code: session.code, fid: viewerFid });
      await viewer.waitForMsg("start");

      await pushHypeToTriggerStreamDrop(srv.wsUrl, session.code, spectators);
      const dropMsg = await viewer.waitForMsg<{ t: "streamDrop"; drop: StreamDropEvent }>("streamDrop", 8000);

      viewer.sendRaw({ t: "claimStreamDrop", dropId: dropMsg.drop.dropId, fid: viewerFid });
      const claimed = await viewer.waitForMsg<{
        t: "streamDropClaimed";
        dropId: string;
        crateId: string;
        claimedCount: number;
      }>("streamDropClaimed");
      assert.equal(claimed.dropId, dropMsg.drop.dropId);
      assert.equal(claimed.claimedCount, 1);

      viewer.sendRaw({ t: "getInv", fid: viewerFid });
      const inv = await viewer.waitForMsg<{ t: "invState"; crates: Record<string, number> }>("invState");
      assert.equal(inv.crates[claimed.crateId], 1);
    } finally {
      for (const s of spectators) await s.close();
      await session?.closeAll();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F08-4",
    tier: 1,
    featureIds: [8],
    title: "siwsVerify merges f:<fid> crates, keys & items (preserving serialNo/origin/streamerTag) into w:<wallet> with 0 duplication",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    const spectators: WsClient[] = [];
    let session: Awaited<ReturnType<typeof setupActiveMatchWithOverlayAndHost>> | null = null;
    try {
      session = await setupActiveMatchWithOverlayAndHost(srv.wsUrl, "merge_streamer");
      const viewerFid = "viewer_fid_004";
      const anon = await WsClient.connect(srv.wsUrl);
      spectators.push(anon);
      await anon.waitForMsg("welcome");
      anon.sendRaw({ t: "spectate", code: session.code, fid: viewerFid });
      await anon.waitForMsg("start");

      await pushHypeToTriggerStreamDrop(srv.wsUrl, session.code, spectators);
      const dropMsg = await anon.waitForMsg<{ t: "streamDrop"; drop: StreamDropEvent }>("streamDrop", 8000);

      anon.sendRaw({ t: "claimStreamDrop", dropId: dropMsg.drop.dropId, fid: viewerFid });
      const claimed = await anon.waitForMsg<{ t: "streamDropClaimed"; crateId: string; rarity: LootRarity }>("streamDropClaimed");
      await anon.waitForMsg("invState");

      // Give 2 quest keys: open crate with 1st key -> item, keep 2nd key unspent to test key merge too
      anon.sendRaw({ t: "claimQuestKey", rarity: claimed.rarity, questKey: "merge-k1", fid: viewerFid });
      await anon.waitForMsg("invState");
      anon.sendRaw({ t: "openCrate", crateId: claimed.crateId, fid: viewerFid });
      const opened = await anon.waitForMsg<{ t: "crateOpened"; instance: InvItemView }>("crateOpened");
      await anon.waitForMsg("invState");
      anon.sendRaw({ t: "claimQuestKey", rarity: "rare", questKey: "merge-k2", fid: viewerFid });
      await anon.waitForMsg("invState");

      // Connect Solana wallet via SIWS with same fid
      const kp = createTestKeypair();
      const siws = await connectWithSiws(srv.wsUrl, kp, viewerFid);
      try {
        const wInv = await siws.client.waitForMsg<{
          t: "invState";
          keys: Record<LootRarity, number>;
          items: InvItemView[];
        }>("invState");
        assert.equal(wInv.keys.rare, 1, "Expected rare key merged into wallet inventory");
        const mergedItem = wInv.items.find((i) => i.instanceId === opened.instance.instanceId);
        assert.ok(mergedItem, "Expected opened item merged into wallet inventory");
        assert.equal(mergedItem.serialNo, opened.instance.serialNo);
        assert.equal(mergedItem.origin, "stream_drop");
        assert.equal(mergedItem.streamerTag, "merge_streamer");

        // Verify original f:<fid> is completely emptied (0 duplication)
        anon.sendRaw({ t: "getInv", fid: viewerFid });
        const fInv = await anon.waitForMsg<{
          t: "invState";
          crates: Record<string, number>;
          keys: Record<LootRarity, number>;
          spinTickets: number;
          items: InvItemView[];
        }>("invState");
        assert.equal(Object.keys(fInv.crates).length, 0);
        assert.equal(fInv.keys.rare, 0);
        assert.equal(fInv.spinTickets, 0);
        assert.equal(fInv.items.length, 0);
      } finally {
        await siws.client.close();
      }
    } finally {
      for (const s of spectators) await s.close();
      await session?.closeAll();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F08-5",
    tier: 1,
    featureIds: [8],
    title: "siwsResume executes atomic f:<fid> -> w:<wallet> merge when reconnecting with valid SIWS JWT",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    const spectators: WsClient[] = [];
    let session: Awaited<ReturnType<typeof setupActiveMatchWithOverlayAndHost>> | null = null;
    try {
      const kp = createTestKeypair();
      const initial = await connectWithSiws(srv.wsUrl, kp);
      const token = initial.token;
      await initial.client.close();

      session = await setupActiveMatchWithOverlayAndHost(srv.wsUrl, "resume_streamer");
      const viewerFid = "viewer_fid_005";
      const anon = await WsClient.connect(srv.wsUrl);
      spectators.push(anon);
      await anon.waitForMsg("welcome");
      anon.sendRaw({ t: "spectate", code: session.code, fid: viewerFid });
      await anon.waitForMsg("start");

      await pushHypeToTriggerStreamDrop(srv.wsUrl, session.code, spectators);
      const dropMsg = await anon.waitForMsg<{ t: "streamDrop"; drop: StreamDropEvent }>("streamDrop", 8000);

      anon.sendRaw({ t: "claimStreamDrop", dropId: dropMsg.drop.dropId, fid: viewerFid });
      const claimed = await anon.waitForMsg<{ t: "streamDropClaimed"; crateId: string }>("streamDropClaimed");
      await anon.waitForMsg("invState");

      const resumed = await WsClient.connect(srv.wsUrl);
      try {
        await resumed.waitForMsg("welcome");
        resumed.sendRaw({ t: "siwsResume", token, fid: viewerFid });
        const ok = await resumed.waitForMsg<{ t: "siwsOk"; pubkey: string }>("siwsOk");
        assert.equal(ok.pubkey, kp.pubkey);
        const wInv = await resumed.waitForMsg<{ t: "invState"; crates: Record<string, number> }>("invState");
        assert.equal(wInv.crates[claimed.crateId], 1, "siwsResume must merge f:<fid> crate into w:<wallet>");

        anon.sendRaw({ t: "getInv", fid: viewerFid });
        const fInv = await anon.waitForMsg<{ t: "invState"; crates: Record<string, number> }>("invState");
        assert.equal(fInv.crates[claimed.crateId] ?? 0, 0, "f:<fid> must be emptied after siwsResume merge");
      } finally {
        await resumed.close();
      }
    } finally {
      for (const s of spectators) await s.close();
      await session?.closeAll();
      await srv.close();
    }
  },
);

await runRegisteredCases("tier1-maps-b1");
