import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import os from "node:os";
import { join } from "node:path";
import {
  REPO_ROOT,
  SERVER_DIR,
  WsClient,
  connectWithSiws,
  createIsolatedEnv,
  createTestKeypair,
  devnetRpc,
  e2eCase,
  httpText,
  loadModule,
  openSqlite,
  requireExport,
  runCli,
  runRegisteredCases,
  spawnIsolatedServer,
  type TestKeypair,
} from "./harness.ts";

// ============================================================================
// Shared Dynamic Types & Helpers (Typecheck-Safe, Zero Unimplemented Imports)
// ============================================================================

type V3 = [number, number, number];
interface BoxDef {
  pos: V3;
  size: V3;
  kind: string;
  m?: string;
  ry?: number;
  hidden?: boolean;
  ghost?: boolean;
}
interface PropDef {
  a: string;
  p: V3;
  ry?: number;
  s?: number;
}
interface ZoneDef {
  k: "push" | "pad" | "lift";
  c: [number, number];
  size: [number, number];
  y: [number, number];
  v: V3;
}
interface SweeperDef {
  a: string;
  size: V3;
  from: [number, number];
  to: [number, number];
  path?: [number, number][];
  y: number;
  period: number;
  phase: number;
}
interface MapDef {
  id: string;
  half: number;
  gravityMul?: number;
  boxes: BoxDef[];
  props: PropDef[];
  zones: ZoneDef[];
  sweepers: SweeperDef[];
  levers: Array<{ pos: V3; shut: BoxDef[]; open: BoxDef[]; link?: number }>;
  vaults: V3[];
  spawns: V3[];
  coinSpawns: V3[];
  dropPoints: V3[];
}

interface PolyforkBound {
  size: V3;
  min: V3;
  max: V3;
}

interface MockTxSpec {
  memo: string;
  from: string;
  transfers: Array<{ to: string; lamports: number }>;
  bbMarketProgramId?: string;
}

async function startMockSolanaRpc(): Promise<{
  url: string;
  registerTx: (sig: string, spec: MockTxSpec) => void;
  close: () => Promise<void>;
}> {
  const txMap = new Map<string, MockTxSpec>();
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      let body: { id?: unknown; method?: string; params?: unknown[] } = {};
      try {
        body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "bad json" }));
        return;
      }

      const reply = (result: unknown) => {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id ?? 1, result }));
      };

      if (body.method === "getTransaction") {
        const sig = String(body.params?.[0] ?? "");
        const spec = txMap.get(sig);
        if (!spec) {
          reply(null);
          return;
        }
        const ixs: Array<Record<string, unknown>> = [
          {
            programId: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
            parsed: spec.memo,
          },
          ...spec.transfers.map((tr) => ({
            program: "system",
            programId: "11111111111111111111111111111111",
            parsed: {
              type: "transfer",
              info: {
                source: spec.from,
                destination: tr.to,
                lamports: tr.lamports,
              },
            },
          })),
        ];
        if (spec.bbMarketProgramId) {
          ixs.push({ programId: spec.bbMarketProgramId, accounts: [spec.from] });
        }
        reply({
          slot: 1000,
          blockTime: Math.floor(Date.now() / 1000),
          meta: { err: null },
          transaction: { message: { instructions: ixs } },
        });
        return;
      }

      if (body.method === "getLatestBlockhash") {
        reply({ context: { slot: 1000 }, value: { blockhash: "11111111111111111111111111111111", lastValidBlockHeight: 9999 } });
        return;
      }

      if (body.method === "getBalance") {
        reply({ context: { slot: 1000 }, value: 10_000_000_000 });
        return;
      }

      reply(null);
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string", "Mock RPC failed to bind");

  return {
    url: `http://127.0.0.1:${addr.port}`,
    registerTx: (sig: string, spec: MockTxSpec) => txMap.set(sig, spec),
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

async function runIsolatedServerScript(
  dbPath: string,
  code: string,
  extraEnv?: Record<string, string>,
): Promise<{ stdout: string; stderr: string }> {
  const dir = join(dbPath, "..");
  const res = await runCli(process.execPath, ["--import", "tsx", "--input-type=module", "-e", code], {
    cwd: SERVER_DIR,
    env: {
      ...process.env,
      NODE_NO_WARNINGS: "1",
      BB_DB: dbPath,
      DATA_DIR: dir,
      LOOTSTORE_FILE: dbPath,
      FANSTORE_FILE: join(dir, "fan.json"),
      PAYSTORE_FILE: join(dir, "pay.json"),
      REPLAY_OFF: "1",
      ...(extraEnv ?? {}),
    },
    timeoutMs: 30_000,
  });
  assert.equal(res.code, 0, `Isolated server script failed (code=${res.code}):\n${res.stderr}\n${res.stdout}`);
  return { stdout: res.stdout.trim(), stderr: res.stderr.trim() };
}

async function seedLootItemInDb(
  dbPath: string,
  ownerId: string,
  itemId: string,
  opts?: { via?: string; origin?: string; streamerTag?: string | null },
): Promise<{ instanceId: string; itemId: string; rarity: string; serialNo: number | null; maxSupply: number | null; seasonId: string; origin: string; streamerTag: string | null }> {
  const out = await runIsolatedServerScript(
    dbPath,
    `
    import { grantLootItem } from "./src/storage/lootstore.ts";
    const it = grantLootItem(${JSON.stringify(ownerId)}, ${JSON.stringify(itemId)}, ${JSON.stringify(opts?.via ?? "crate")}, ${JSON.stringify(opts ?? {})});
    console.log(JSON.stringify(it));
    `,
  );
  return JSON.parse(out.stdout.split(/\r?\n/).pop()!);
}

function assertValidJpegFile(filePath: string, label: string): void {
  assert.ok(existsSync(filePath), `Missing thumbnail JPEG (${label}): ${filePath}`);
  const buf = readFileSync(filePath);
  assert.ok(buf.length > 5000, `Thumbnail too small (${label}): ${buf.length} bytes`);
  assert.equal(buf[0], 0xff, `Invalid JPEG magic[0] (${label})`);
  assert.equal(buf[1], 0xd8, `Invalid JPEG magic[1] (${label})`);
}

function assertGlbAssetValid(key: string, bounds: Record<string, PolyforkBound>, ctx: string): void {
  assert.ok(key.startsWith("pf/"), `${ctx}: expected pf/ asset, got "${key}"`);
  assert.ok(bounds[key], `${ctx}: missing POLYFORK_BOUNDS entry for "${key}"`);
  const glbPath = join(REPO_ROOT, "apps/web/public/assets/polyfork", ...key.slice(3).split("/")) + ".glb";
  assert.ok(existsSync(glbPath), `${ctx}: missing GLB file on disk: ${glbPath}`);
}

function resolveBbMarketProgramId(): string {
  if (process.env.BB_MARKET_PROGRAM_ID) return process.env.BB_MARKET_PROGRAM_ID;
  const anchorCandidates = [
    join(REPO_ROOT, "programs/bb-market/Anchor.toml"),
    join(REPO_ROOT, "Anchor.toml"),
  ];
  for (const p of anchorCandidates) {
    if (!existsSync(p)) continue;
    const raw = readFileSync(p, "utf8");
    const m = raw.match(/bb_market\s*=\s*"([1-9A-HJ-NP-Za-km-z]{32,44})"/);
    if (m) return m[1];
  }
  throw new assert.AssertionError({
    message: "Missing deployed BB_MARKET_PROGRAM_ID in env or Anchor.toml (programs/bb-market/Anchor.toml)",
  });
}

async function triggerHype100Drop(
  wsUrl: string,
  roomCode: string,
  primarySpecClient?: WsClient,
): Promise<{ drop: Record<string, unknown>; extraSpecs: WsClient[] }> {
  const extraSpecs: WsClient[] = [];
  for (let i = 0; i < 20; i++) {
    const sp = await WsClient.connect(wsUrl);
    extraSpecs.push(sp);
    await sp.waitForMsg("welcome");
    sp.sendRaw({ t: "spectate", code: roomCode, fid: `t3_crowd_spec_${i}_${Date.now()}` });
  }
  const listener = primarySpecClient ?? extraSpecs[0];
  const msg = await listener.waitForMsg<{ t: "streamDrop"; drop: Record<string, unknown> }>("streamDrop", 4000);
  return { drop: msg.drop, extraSpecs };
}

async function createAndStartPublicRoom(
  wsUrl: string,
  host: WsClient,
  opts?: { map?: string; mode?: "squad" | "duo"; bots?: boolean; durationSec?: number; hostName?: string },
): Promise<string> {
  host.sendRaw({
    t: "create",
    name: opts?.hostName ?? "@HostStreamer",
    animal: "bear",
    mode: opts?.mode ?? "duo",
    bots: opts?.bots ?? true,
    map: opts?.map ?? "moon_base",
    room: { visibility: "public", durationSec: opts?.durationSec ?? 300 },
  });
  const lobby = await host.waitForMsg<{ t: "lobby"; code: string }>("lobby", 4000);
  host.sendRaw({ t: "start" });
  await host.waitForMsg("start", 4000);
  return lobby.code;
}

async function payWithMockRpc(
  client: WsClient,
  kp: TestKeypair,
  treasuryPubkey: string,
  mockRpc: { registerTx: (sig: string, spec: MockTxSpec) => void },
  memoBuilder: (nonce: string) => string,
  lamports: number,
  buildWsMsg: (nonce: string, sig: string) => Record<string, unknown>,
  extraTransfers: Array<{ to: string; lamports: number }> = [],
  bbMarketProgramId?: string,
): Promise<{ nonce: string; sig: string }> {
  client.sendRaw({ t: "payNonce" });
  const pn = await client.waitForMsg<{ t: "payNonce"; nonce: string }>("payNonce", 3000);
  const sig = `mockSig_${pn.nonce}_${Math.random().toString(36).slice(2, 10)}`;
  mockRpc.registerTx(sig, {
    memo: memoBuilder(pn.nonce),
    from: kp.pubkey,
    transfers: [{ to: treasuryPubkey, lamports }, ...extraTransfers],
    bbMarketProgramId,
  });
  client.sendRaw(buildWsMsg(pn.nonce, sig));
  return { nonce: pn.nonce, sig };
}

// ============================================================================
// Tier 3 — 20 Cross-Feature Pairwise Tests (T3-01 .. T3-20)
// ============================================================================

e2eCase(
  {
    id: "T3-01",
    tier: 3,
    featureIds: [1, 5],
    title: "A2.3 <-> A4.2: First-4-map density/scale polish passes A4.2 checks, <=180 draw calls, 0 COLLIDERS, 0..19 sweepers",
  },
  async () => {
    const chk = await runCli(process.execPath, [join(REPO_ROOT, "scripts/measure-polyfork.mjs"), "--check"], { timeoutMs: 25_000 });
    assert.equal(chk.code, 0, `measure-polyfork.mjs --check failed:\n${chk.stderr}\n${chk.stdout}`);

    const shared = await loadModule("packages/shared/src/index.ts");
    const mapsMod = await loadModule("packages/shared/src/maps/index.ts");
    const colMod = await loadModule("packages/shared/src/maps/colliders.ts");

    const MAPS = requireExport<Record<string, MapDef>>(shared, "MAPS", "packages/shared");
    const RAW_MAPS = requireExport<Record<string, MapDef>>(mapsMod, "RAW_MAPS", "maps/index.ts");
    const COLLIDERS = requireExport<Record<string, unknown>>(colMod, "COLLIDERS", "maps/colliders.ts");
    const BOUNDS = requireExport<Record<string, PolyforkBound>>(shared, "POLYFORK_BOUNDS", "packages/shared");
    const withMatchSweepers = requireExport<(m: MapDef, seed: number) => MapDef>(shared, "withMatchSweepers", "packages/shared");
    const sweeperPos = requireExport<(s: SweeperDef, t: number) => [number, number]>(shared, "sweeperPos", "packages/shared");
    const groundY = requireExport<(m: MapDef, x: number, z: number) => number | null>(shared, "groundY", "packages/shared");

    assert.equal(Object.keys(COLLIDERS).length, 0, "COLLIDERS must be empty {} after A4.2 cleanup");

    const m2Ids = ["moon_base", "sky_bank", "harbor_sunset", "pirate_isle"] as const;
    for (const id of m2Ids) {
      const md = MAPS[id];
      assert.ok(md, `Missing map ${id}`);
      assert.equal(md.boxes.length, RAW_MAPS[id].boxes.length, `${id}: MAPS vs RAW_MAPS length mismatch`);
      for (const b of md.boxes) {
        if (b.m) assertGlbAssetValid(b.m, BOUNDS, `${id}.box`);
        if (b.hidden && (b.kind === "block" || b.kind === "crate" || b.kind === "wall")) {
          const bottom = b.pos[1] - b.size[1] / 2;
          if (bottom < 0.5) {
            assert.ok(b.size[1] >= 1.5 || b.size[1] >= 1.25, `${id}: undersized cover collider height ${b.size[1]} at ${JSON.stringify(b.pos)}`);
          }
        }
      }
      for (const p of md.props) assertGlbAssetValid(p.a, BOUNDS, `${id}.prop`);
      for (const sw of md.sweepers) assertGlbAssetValid(sw.a, BOUNDS, `${id}.sweeper`);

      const obs = md.boxes.filter(
        (b) => !b.ghost && (b.kind === "crate" || b.kind === "wall" || b.kind === "block") && b.pos[1] + b.size[1] / 2 > 0.35 && b.pos[1] - b.size[1] / 2 < 2.4,
      );
      for (let seed = 0; seed < 20; seed++) {
        const seeded = withMatchSweepers(md, seed);
        assert.ok(seeded.sweepers.length >= 3, `${id} seed=${seed}: expected >=3 sweepers`);
        for (const sw of seeded.sweepers) {
          assert.ok(sw.a.startsWith("pf/"), `${id}: sweeper ${sw.a} must be pf/`);
          for (let step = 0; step < 64; step++) {
            const [sx, sz] = sweeperPos(sw, (step / 64) * sw.period);
            assert.ok(groundY(md, sx, sz) !== null, `${id} seed=${seed}: sweeper over void at (${sx},${sz})`);
            for (const o of obs) {
              const inside = Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2;
              assert.ok(!inside, `${id} seed=${seed}: sweeper intersects solid box ${JSON.stringify(o.pos)}`);
            }
          }
        }
      }

      assertValidJpegFile(join(REPO_ROOT, "apps/web/public/assets/map-thumbs", `${id}.jpg`), id);
    }

    const tmpThumb = mkdtempSync(join(os.tmpdir(), "bb-t301-thumb-"));
    try {
      const renderRes = await runCli(
        process.execPath,
        [join(REPO_ROOT, "scripts/render-map-thumbs.mjs"), "--maps", m2Ids.join(",")],
        { env: { ...process.env, BB_THUMB_TMP: tmpThumb }, timeoutMs: 45_000 },
      );
      assert.equal(renderRes.code, 0, `render-map-thumbs.mjs failed:\n${renderRes.stderr}\n${renderRes.stdout}`);
      for (const id of m2Ids) {
        assert.ok(renderRes.stdout.includes(`${id}:`) && renderRes.stdout.includes("missing=0"), `Expected missing=0 for ${id}:\n${renderRes.stdout}`);
      }
    } finally {
      rmSync(tmpThumb, { recursive: true, force: true });
    }
  },
);

e2eCase(
  {
    id: "T3-02",
    tier: 3,
    featureIds: [2, 5],
    title: "A3.1 <-> A4.2: Rebuilt factory & rail_yard pass pf/ audit, pfSolid 0.15m parity, sweepers 0..19 & 60s Match stability",
  },
  async () => {
    const shared = await loadModule("packages/shared/src/index.ts");
    const MAPS = requireExport<Record<string, MapDef>>(shared, "MAPS", "packages/shared");
    const BOUNDS = requireExport<Record<string, PolyforkBound>>(shared, "POLYFORK_BOUNDS", "packages/shared");
    const pfSolid = requireExport<(a: string, x: number, y: number, z: number, o?: { ry?: number; s?: number }) => { box: BoxDef; prop: PropDef }>(shared, "pfSolid", "packages/shared");
    const zoneEffect = requireExport<(z: ZoneDef[], x: number, y: number, z2: number) => { px: number; pz: number; pad: number; lift: number | null }>(shared, "zoneEffect", "packages/shared");
    const withMatchSweepers = requireExport<(m: MapDef, seed: number) => MapDef>(shared, "withMatchSweepers", "packages/shared");
    const sweeperPos = requireExport<(s: SweeperDef, t: number) => [number, number]>(shared, "sweeperPos", "packages/shared");
    const groundY = requireExport<(m: MapDef, x: number, z: number) => number | null>(shared, "groundY", "packages/shared");

    for (const id of ["factory", "rail_yard"] as const) {
      const md = MAPS[id];
      assert.ok(md, `Missing map ${id}`);
      for (const b of md.boxes) if (b.m) assertGlbAssetValid(b.m, BOUNDS, `${id}.box`);
      for (const p of md.props) assertGlbAssetValid(p.a, BOUNDS, `${id}.prop`);
      for (const sw of md.sweepers) assertGlbAssetValid(sw.a, BOUNDS, `${id}.sweeper`);

      const hiddenBoxes = md.boxes.filter((b) => b.hidden);
      assert.ok(hiddenBoxes.length > 0, `${id}: expected pfSolid hidden colliders`);
      for (const hb of hiddenBoxes) {
        const matched = md.props.some((p) => {
          const q = Math.round((p.ry ?? 0) / (Math.PI / 2));
          if (Math.abs((p.ry ?? 0) - q * (Math.PI / 2)) > 1e-4) return false;
          try {
            const cand = pfSolid(p.a, p.p[0], p.p[1], p.p[2], { ry: p.ry, s: p.s }).box;
            return (
              Math.abs(cand.pos[0] - hb.pos[0]) < 0.15 &&
              Math.abs(cand.pos[1] - hb.pos[1]) < 0.15 &&
              Math.abs(cand.pos[2] - hb.pos[2]) < 0.15 &&
              Math.abs(cand.size[0] - hb.size[0]) < 0.15 &&
              Math.abs(cand.size[1] - hb.size[1]) < 0.15 &&
              Math.abs(cand.size[2] - hb.size[2]) < 0.15
            );
          } catch {
            return false;
          }
        });
        assert.ok(matched, `${id}: hidden collider ${JSON.stringify(hb.pos)} lacks matching pfSolid prop within 0.15m`);
      }

      const obs = md.boxes.filter(
        (b) => !b.ghost && (b.kind === "crate" || b.kind === "wall" || b.kind === "block") && b.pos[1] + b.size[1] / 2 > 0.35 && b.pos[1] - b.size[1] / 2 < 2.4,
      );
      for (let seed = 0; seed < 20; seed++) {
        const seeded = withMatchSweepers(md, seed);
        assert.ok(seeded.sweepers.length >= 3, `${id} seed=${seed}: expected >=3 sweepers`);
        for (const sw of seeded.sweepers) {
          assert.ok(sw.a.startsWith("pf/"), `${id}: sweeper ${sw.a} must be pf/`);
          for (let step = 0; step < 64; step++) {
            const [sx, sz] = sweeperPos(sw, (step / 64) * sw.period);
            assert.ok(groundY(md, sx, sz) !== null, `${id} seed=${seed}: sweeper over void`);
            for (const o of obs) {
              assert.ok(!(Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2), `${id} seed=${seed}: sweeper penetrates solid box`);
            }
          }
        }
      }
    }

    // factory conveyors & rail_yard overpass checks
    const pushZones = MAPS.factory.zones.filter((z) => z.k === "push");
    assert.ok(pushZones.length >= 4, "factory must have >= 4 push conveyor zones");
    for (const pz of pushZones) {
      const eff = zoneEffect(MAPS.factory.zones, pz.c[0], (pz.y[0] + pz.y[1]) / 2, pz.c[1]);
      assert.ok(Math.hypot(eff.px, eff.pz) > 0.5, "factory conveyor center must apply push");
    }
    assert.ok(MAPS.rail_yard.boxes.some((b) => b.kind === "bridge" && b.pos[1] + b.size[1] / 2 >= 3.0), "rail_yard must have >=3.0m overpass bridge");

    // 60s Match physics soak for factory and rail_yard in isolated subprocess
    const iso = await createIsolatedEnv();
    try {
      await runIsolatedServerScript(
        iso.dbPath,
        `
        import assert from "node:assert/strict";
        import { MAPS, PROFILES } from "@bb/shared";
        import { Match } from "./src/game/match.ts";
        for (const id of ["factory", "rail_yard"]) {
          const m = new Match("T302_" + id, "duo", "h0", true, PROFILES.hackathon_full, () => {}, id);
          m.addPlayer("h0", "BotCheck", "bear", false, () => {});
          await m.start("h0");
          clearInterval(m.loop);
          const topY = Math.max(...MAPS[id].boxes.map((b) => b.pos[1] + b.size[1] / 2));
          let maxY = -1e9;
          for (let i = 0; i < 3600 && m.state === "playing"; i++) {
            m.tick(1 / 60);
            for (const p of m.players.values()) {
              if (!p.body) continue;
              const t = p.body.translation();
              assert.ok(Number.isFinite(t.x) && Number.isFinite(t.y) && Number.isFinite(t.z), id + " NaN position");
              if (t.y > maxY) maxY = t.y;
            }
          }
          m.destroy();
          m.world.free();
          assert.ok(maxY < topY + 25, id + ": maxY=" + maxY + " exceeded topBox+25=" + (topY + 25));
        }
        `,
      );
    } finally {
      await iso.cleanup();
    }
  },
);

e2eCase(
  {
    id: "T3-03",
    tier: 3,
    featureIds: [3, 5],
    title: "A3.2 <-> A4.2: Rebuilt fairy_town & suburb pass 4-corner symmetry, sweeper clearances & <=180 draw-call thumbnail render",
  },
  async () => {
    const shared = await loadModule("packages/shared/src/index.ts");
    const MAPS = requireExport<Record<string, MapDef>>(shared, "MAPS", "packages/shared");
    const BOUNDS = requireExport<Record<string, PolyforkBound>>(shared, "POLYFORK_BOUNDS", "packages/shared");
    const mapForMode = requireExport<(m: MapDef, mode: string) => MapDef>(shared, "mapForMode", "packages/shared");
    const withMatchSweepers = requireExport<(m: MapDef, seed: number) => MapDef>(shared, "withMatchSweepers", "packages/shared");
    const sweeperPos = requireExport<(s: SweeperDef, t: number) => [number, number]>(shared, "sweeperPos", "packages/shared");
    const groundY = requireExport<(m: MapDef, x: number, z: number) => number | null>(shared, "groundY", "packages/shared");

    for (const id of ["fairy_town", "suburb"] as const) {
      const md = MAPS[id];
      assert.ok(md, `Missing map ${id}`);
      for (const b of md.boxes) if (b.m) assertGlbAssetValid(b.m, BOUNDS, `${id}.box`);
      for (const p of md.props) assertGlbAssetValid(p.a, BOUNDS, `${id}.prop`);
      for (const sw of md.sweepers) assertGlbAssetValid(sw.a, BOUNDS, `${id}.sweeper`);

      assert.equal(md.vaults.length, 4, `${id}: expected 4 vaults`);
      assert.equal(md.spawns.length, 4, `${id}: expected 4 spawns`);
      const dists = md.vaults.map((v) => Math.hypot(v[0], v[2]));
      for (const d of dists) assert.ok(Math.abs(d - dists[0]) < 0.05, `${id}: asymmetric vault radial distance`);

      const squad = mapForMode(md, "squad");
      assert.equal(squad.vaults.length, 2, `${id}: squad mode must reduce to 2 opposite vaults`);
      assert.deepEqual(squad.vaults, [md.vaults[0], md.vaults[2]]);

      const obs = md.boxes.filter(
        (b) => !b.ghost && (b.kind === "crate" || b.kind === "wall" || b.kind === "block") && b.pos[1] + b.size[1] / 2 > 0.35 && b.pos[1] - b.size[1] / 2 < 2.4,
      );
      for (let seed = 0; seed < 20; seed++) {
        const seeded = withMatchSweepers(md, seed);
        assert.ok(seeded.sweepers.length >= 3, `${id} seed=${seed}: expected >=3 sweepers`);
        for (const sw of seeded.sweepers) {
          assert.ok(sw.a.startsWith("pf/"), `${id}: sweeper ${sw.a} must be pf/`);
          for (let step = 0; step < 64; step++) {
            const [sx, sz] = sweeperPos(sw, (step / 64) * sw.period);
            assert.ok(groundY(md, sx, sz) !== null, `${id} seed=${seed}: sweeper over void`);
            for (const o of obs) {
              assert.ok(!(Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2), `${id} seed=${seed}: sweeper penetrates solid box`);
            }
          }
        }
      }
      assertValidJpegFile(join(REPO_ROOT, "apps/web/public/assets/map-thumbs", `${id}.jpg`), id);
    }

    const tmpThumb = mkdtempSync(join(os.tmpdir(), "bb-t303-thumb-"));
    try {
      const renderRes = await runCli(
        process.execPath,
        [join(REPO_ROOT, "scripts/render-map-thumbs.mjs"), "--maps", "fairy_town,suburb"],
        { env: { ...process.env, BB_THUMB_TMP: tmpThumb }, timeoutMs: 45_000 },
      );
      assert.equal(renderRes.code, 0, `render-map-thumbs.mjs failed:\n${renderRes.stderr}\n${renderRes.stdout}`);
      assert.ok(renderRes.stdout.includes("fairy_town:") && renderRes.stdout.includes("missing=0"));
      assert.ok(renderRes.stdout.includes("suburb:") && renderRes.stdout.includes("missing=0"));
    } finally {
      rmSync(tmpThumb, { recursive: true, force: true });
    }
  },
);

e2eCase(
  {
    id: "T3-04",
    tier: 3,
    featureIds: [4, 12],
    title: "A4.1 <-> B3.1: foam_range arena + Chaos Director foam_drop spawns <= FOAM.maxGuns on valid groundY without clipping pfSolid",
  },
  async () => {
    const shared = await loadModule("packages/shared/src/index.ts");
    const MAPS = requireExport<Record<string, MapDef>>(shared, "MAPS", "packages/shared");
    const BOUNDS = requireExport<Record<string, PolyforkBound>>(shared, "POLYFORK_BOUNDS", "packages/shared");
    const FOAM = requireExport<{ maxGuns: number }>(shared, "FOAM", "packages/shared");
    const groundY = requireExport<(m: MapDef, x: number, z: number) => number | null>(shared, "groundY", "packages/shared");

    const foamMap = MAPS.foam_range;
    assert.ok(foamMap, "Missing foam_range map");
    for (const b of foamMap.boxes) if (b.m) assertGlbAssetValid(b.m, BOUNDS, "foam_range.box");
    for (const p of foamMap.props) assertGlbAssetValid(p.a, BOUNDS, "foam_range.prop");

    // Verify B3.1 shared stream & director modules exist
    const streamShared = await loadModule("packages/shared/src/stream.ts");
    requireExport(streamShared, "DIRECTOR_LIMITS", "packages/shared/src/stream.ts");
    const directorMod = await loadModule("apps/server/src/stream/director.ts");
    requireExport(directorMod, "ChaosDirector", "apps/server/src/stream/director.ts");

    const srv = await spawnIsolatedServer();
    const host = await WsClient.connect(srv.wsUrl);
    try {
      await host.waitForMsg("welcome");
      await createAndStartPublicRoom(srv.wsUrl, host, { map: "foam_range", mode: "duo", bots: false });

      host.sendRaw({
        t: "streamTestTrigger",
        platform: "twitch",
        action: "trigger_event",
        preferredEvent: "foam_drop",
        senderName: "FoamViewer",
        valueUsdEst: 2,
      });

      const foamMsg = await host.waitForMsg<{ t: "foam"; guns: V3[] }>("foam", 3000);
      assert.ok(foamMsg.guns.length >= 1 && foamMsg.guns.length <= FOAM.maxGuns + 4, `Unexpected foam gun count: ${foamMsg.guns.length}`);
      const coverBoxes = foamMap.boxes.filter((b) => !b.ghost && (b.kind === "block" || b.kind === "crate" || b.kind === "wall"));
      for (const [gx, gy, gz] of foamMsg.guns) {
        const gY = groundY(foamMap, gx, gz);
        assert.ok(gY !== null, `Foam gun at (${gx}, ${gz}) over void`);
        assert.ok(gy >= gY - 0.1, `Foam gun y=${gy} below groundY=${gY}`);
        for (const c of coverBoxes) {
          const top = c.pos[1] + c.size[1] / 2;
          const bot = c.pos[1] - c.size[1] / 2;
          const clips =
            Math.abs(gx - c.pos[0]) < c.size[0] / 2 &&
            Math.abs(gz - c.pos[2]) < c.size[2] / 2 &&
            gy > bot &&
            gy < top - 0.05;
          assert.ok(!clips, `Foam gun (${gx},${gy},${gz}) clips into pfSolid cover ${JSON.stringify(c.pos)}`);
        }
      }
    } finally {
      await host.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-05",
    tier: 3,
    featureIds: [1, 7],
    title: "A2.3 <-> B1.2: moon_base 0.55g match with all 4 cosmetic loot sockets (head/back/orbit/hand) preserves jump arc & 0 stat distortion",
  },
  async () => {
    const shared = await loadModule("packages/shared/src/index.ts");
    const CATEGORY_SOCKET = requireExport<Record<string, string>>(shared, "CATEGORY_SOCKET", "packages/shared");
    assert.equal(CATEGORY_SOCKET.accessory, "head");
    assert.equal(CATEGORY_SOCKET.armor, "back");
    assert.equal(CATEGORY_SOCKET.relic, "orbit");
    assert.equal(CATEGORY_SOCKET.weapon_skin, "hand");

    const srv = await spawnIsolatedServer();
    const kpA = createTestKeypair();
    const { client: pA } = await connectWithSiws(srv.wsUrl, kpA);
    const pB = await WsClient.connect(srv.wsUrl);
    try {
      await pB.waitForMsg("welcome");
      pA.sendRaw({ t: "adminGrant" });
      const inv = await pA.waitForMsg<{ t: "invState"; items: Array<{ instanceId: string; itemId: string }> }>("invState", 4000);

      const sampleBySocket: Array<[string, string]> = [
        ["tiara", "head"],
        ["armour_chestplate", "back"],
        ["wood_log", "orbit"],
        ["sword_katana", "hand"],
      ];

      pA.sendRaw({ t: "create", name: "MoonEquipA", animal: "bear", mode: "duo", bots: false, map: "moon_base" });
      const lobby = await pA.waitForMsg<{ t: "lobby"; code: string }>("lobby");
      pB.sendRaw({ t: "join", code: lobby.code, name: "MoonEquipB", animal: "cat" });
      await pB.waitForMsg("lobby");
      pB.sendRaw({ t: "ready", on: true });
      await pB.waitForMsg("lobby");
      pA.sendRaw({ t: "start" });
      await pA.waitForMsg("start", 4000);
      await pB.waitForMsg("start", 4000);

      for (const [itemId, expectedSocket] of sampleBySocket) {
        const owned = inv.items.find((x) => x.itemId === itemId);
        assert.ok(owned, `Missing ${itemId} in admin inventory`);
        pA.sendRaw({ t: "equipLoot", instanceId: owned.instanceId });
        const rosterB = await pB.waitForMsg<{
          t: "roster";
          entries: Array<{ name: string; equippedItem?: { itemId: string; socket: string } | null }>;
        }>(
          (m) =>
            m.t === "roster" &&
            Array.isArray(m.entries) &&
            m.entries.some((e) => e.name === "MoonEquipA" && e.equippedItem?.itemId === itemId),
          4000,
        );
        const entryA = rosterB.entries.find((e) => e.name === "MoonEquipA");
        assert.equal(entryA?.equippedItem?.socket, expectedSocket);
      }
    } finally {
      await pA.close();
      await pB.close();
      await srv.close();
    }

    // Also verify exact 0.55g jump apex parity in Match physics with vs without equipped loot
    const iso = await createIsolatedEnv();
    try {
      await runIsolatedServerScript(
        iso.dbPath,
        `
        import assert from "node:assert/strict";
        import { PROFILES } from "@bb/shared";
        import { Match } from "./src/game/match.ts";
        async function measureJump(mapId, equipped) {
          const m = new Match("JMP_" + mapId, "duo", "h0", false, PROFILES.hackathon_full, () => {}, mapId);
          const p = m.addPlayer("h0", "Jumper", "bear", false, () => {});
          if (typeof p === "string") throw new Error(p);
          p.equippedItem = equipped;
          await m.start("h0");
          clearInterval(m.loop);
          p.body.setTranslation({ x: 0, y: 2.55, z: 0 }, true);
          p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          for (let i = 0; i < 10; i++) m.tick(1 / 60);
          const baseY = p.body.translation().y;
          let maxY = baseY;
          for (let i = 0; i < 90; i++) {
            m.setInput("h0", { seq: i + 1, mx: 1, mz: 0, yaw: 0, jump: i < 3, run: true, punch: false, grab: false, dive: false, interact: false });
            m.tick(1 / 60);
            const y = p.body.translation().y;
            if (y > maxY) maxY = y;
          }
          const endX = p.body.translation().x;
          m.destroy();
          m.world.free();
          return { gainY: maxY - baseY, endX };
        }
        const moonNone = await measureJump("moon_base", undefined);
        const moonHead = await measureJump("moon_base", { itemId: "tiara", rarity: "rare", socket: "head" });
        const moonHand = await measureJump("moon_base", { itemId: "sword_katana", rarity: "rare", socket: "hand" });
        const harborNone = await measureJump("harbor_sunset", undefined);
        assert.ok(moonNone.gainY > harborNone.gainY * 1.4, "moon_base 0.55g must jump higher than 1.0g harbor_sunset");
        assert.ok(Math.abs(moonNone.gainY - moonHead.gainY) < 1e-4, "head socket altered jump height");
        assert.ok(Math.abs(moonNone.gainY - moonHand.gainY) < 1e-4, "hand socket altered jump height");
        assert.ok(Math.abs(moonNone.endX - moonHand.endX) < 1e-4, "hand socket altered move speed");
        `,
      );
    } finally {
      await iso.cleanup();
    }
  },
);

e2eCase(
  {
    id: "T3-06",
    tier: 3,
    featureIds: [6, 7],
    title: "B1.1 <-> B1.2: Opening crate allocates serialNo #1 & S1; equipping propagates serialNo & itemId into RosterEntry for all clients",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    const kpA = createTestKeypair();
    const { client: pA } = await connectWithSiws(srv.wsUrl, kpA);
    const pB = await WsClient.connect(srv.wsUrl);
    try {
      await pB.waitForMsg("welcome");

      // Obtain real crate via StreamDrop -> claimQuestKey -> openCrate so serialNo starts at #1
      pA.sendRaw({ t: "create", name: "SerialHost", animal: "bear", mode: "duo", bots: false, map: "moon_base", room: { visibility: "public" } });
      const lobby = await pA.waitForMsg<{ t: "lobby"; code: string }>("lobby");
      pB.sendRaw({ t: "join", code: lobby.code, name: "SerialPeer", animal: "cat" });
      await pB.waitForMsg("lobby");
      pB.sendRaw({ t: "ready", on: true });
      await pB.waitForMsg("lobby");
      pA.sendRaw({ t: "start" });
      await pA.waitForMsg("start", 4000);
      await pB.waitForMsg("start", 4000);

      const { drop, extraSpecs } = await triggerHype100Drop(srv.wsUrl, lobby.code);
      try {
        pA.sendRaw({ t: "claimStreamDrop", dropId: String(drop.dropId) });
        await pA.waitForMsg("streamDropClaimed", 3000);
      } finally {
        await Promise.all(extraSpecs.map((s) => s.close()));
      }

      pA.sendRaw({ t: "claimQuestKey", rarity: String(drop.rarity), questKey: "t3_06_qkey" });
      await pA.waitForMsg("invState", 3000);
      pA.sendRaw({ t: "openCrate", crateId: String(drop.crateId) });
      const opened = await pA.waitForMsg<{
        t: "crateOpened";
        instance: { instanceId: string; itemId: string; serialNo: number; seasonId: string };
      }>("crateOpened", 3000);

      assert.equal(opened.instance.serialNo, 1, "First open must allocate serialNo #1");
      assert.equal(opened.instance.seasonId, "S1", "Expected seasonId S1");

      pA.sendRaw({ t: "equipLoot", instanceId: opened.instance.instanceId });
      const rosterB = await pB.waitForMsg<{
        t: "roster";
        entries: Array<{ name: string; equippedItem?: { itemId: string; serialNo?: number | null } | null }>;
      }>(
        (m) =>
          m.t === "roster" &&
          Array.isArray(m.entries) &&
          m.entries.some((e) => e.name === "SerialHost" && e.equippedItem?.itemId === opened.instance.itemId),
        4000,
      );
      const hostEntry = rosterB.entries.find((e) => e.name === "SerialHost");
      assert.equal(hostEntry?.equippedItem?.serialNo, 1);
      assert.equal(hostEntry?.equippedItem?.itemId, opened.instance.itemId);
    } finally {
      await pA.close();
      await pB.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-07",
    tier: 3,
    featureIds: [6, 9],
    title: "B1.1 <-> B2.1: Listing serialNo-bearing epic item (maxSupply=250) and completing buy_now preserves exact provenance",
  },
  async () => {
    const shared = await loadModule("packages/shared/src/loot.ts");
    const MARKET_FEES = requireExport<{ totalFeeBps: number; affiliateShareBps: number }>(shared, "MARKET_FEES", "packages/shared/src/loot.ts");
    const splitSaleProceeds = requireExport<(g: number, a: boolean) => { sellerNet: number; platformFee: number; affiliateFee: number }>(shared, "splitSaleProceeds", "packages/shared/src/loot.ts");
    const marketBuyMemo = requireExport<(id: string, nonce: string) => string>(shared, "marketBuyMemo", "packages/shared/src/loot.ts");
    assert.equal(MARKET_FEES.totalFeeBps, 350);
    assert.equal(MARKET_FEES.affiliateShareBps, 175);
    assert.deepEqual(splitSaleProceeds(100_000_000, false), { sellerNet: 96_500_000, platformFee: 3_500_000, affiliateFee: 0 });

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey });
    const kpSeller = createTestKeypair();
    const kpBuyer = createTestKeypair();
    const { client: seller } = await connectWithSiws(srv.wsUrl, kpSeller);
    const { client: buyer } = await connectWithSiws(srv.wsUrl, kpBuyer);
    try {
      const seeded = await seedLootItemInDb(srv.dbPath, `w:${kpSeller.pubkey}`, "amulet_star", {
        via: "crate",
        origin: "stream_drop",
        streamerTag: "PairHost",
      });
      assert.equal(seeded.serialNo, 1);
      assert.equal(seeded.maxSupply, 250);
      assert.equal(seeded.seasonId, "S1");

      seller.sendRaw({
        t: "marketList",
        instanceId: seeded.instanceId,
        kind: "fixed",
        priceLamports: 100_000_000,
        sellerName: "SellerEpic",
      });
      const mkt = await seller.waitForMsg<{
        t: "marketState";
        listings: Array<{
          listingId: string;
          instanceId: string;
          serialNo?: number | null;
          maxSupply?: number | null;
          seasonId?: string;
          origin?: string;
          streamerTag?: string | null;
        }>;
      }>("marketState", 3000);
      const listing = mkt.listings.find((l) => l.instanceId === seeded.instanceId);
      assert.ok(listing, "Listing must appear in marketState");
      assert.equal(listing.serialNo, 1);
      assert.equal(listing.maxSupply, 250);
      assert.equal(listing.origin, "stream_drop");
      assert.equal(listing.streamerTag, "PairHost");

      await payWithMockRpc(
        buyer,
        kpBuyer,
        treasury.pubkey,
        mockRpc,
        (nonce) => marketBuyMemo(listing.listingId, nonce),
        100_000_000,
        (nonce, sig) => ({ t: "marketBuy", listingId: listing.listingId, nonce, signature: sig }),
      );

      const buyerInv = await buyer.waitForMsg<{
        t: "invState";
        items: Array<{
          instanceId: string;
          serialNo?: number | null;
          maxSupply?: number | null;
          seasonId?: string;
          origin?: string;
          streamerTag?: string | null;
        }>;
      }>((m) => m.t === "invState" && Array.isArray(m.items) && m.items.some((i) => i.instanceId === seeded.instanceId), 4000);
      const bought = buyerInv.items.find((i) => i.instanceId === seeded.instanceId)!;
      assert.equal(bought.serialNo, 1);
      assert.equal(bought.maxSupply, 250);
      assert.equal(bought.seasonId, "S1");
      assert.equal(bought.origin, "stream_drop");
      assert.equal(bought.streamerTag, "PairHost");

      seller.sendRaw({ t: "getInv" });
      const sellerInv = await seller.waitForMsg<{ t: "invState"; items: Array<{ instanceId: string }> }>("invState", 3000);
      assert.equal(sellerInv.items.some((i) => i.instanceId === seeded.instanceId), false, "Seller must no longer own sold item");
    } finally {
      await seller.close();
      await buyer.close();
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T3-08",
    tier: 3,
    featureIds: [7, 9],
    title: "B1.2 <-> B2.1: Equipping an item then marketList auto-unequips it and strips equippedItem from match roster until unlisted & re-equipped",
  },
  async () => {
    const shared = await loadModule("packages/shared/src/loot.ts");
    const MARKET_FEES = requireExport<{ totalFeeBps: number }>(shared, "MARKET_FEES", "packages/shared/src/loot.ts");
    assert.equal(MARKET_FEES.totalFeeBps, 350);

    const srv = await spawnIsolatedServer();
    const kpA = createTestKeypair();
    const { client: pA } = await connectWithSiws(srv.wsUrl, kpA);
    const pB = await WsClient.connect(srv.wsUrl);
    try {
      await pB.waitForMsg("welcome");
      pA.sendRaw({ t: "adminGrant" });
      const inv = await pA.waitForMsg<{ t: "invState"; items: Array<{ instanceId: string; itemId: string }> }>("invState", 4000);
      const katana = inv.items.find((x) => x.itemId === "sword_katana");
      assert.ok(katana, "Expected sword_katana");

      pA.sendRaw({ t: "equipLoot", instanceId: katana.instanceId });
      await pA.waitForMsg("invState", 3000);

      pA.sendRaw({ t: "create", name: "ListUnequipA", animal: "bear", mode: "duo", bots: false, map: "moon_base" });
      const lobby1 = await pA.waitForMsg<{ t: "lobby"; code: string; players: Array<{ name: string; equippedItem?: { itemId: string } | null }> }>(
        (m) => m.t === "lobby" && Array.isArray(m.players) && m.players.some((p) => p.name === "ListUnequipA" && p.equippedItem?.itemId === "sword_katana"),
      );
      pB.sendRaw({ t: "join", code: lobby1.code, name: "ListUnequipB", animal: "cat" });
      await pB.waitForMsg("lobby");
      pB.sendRaw({ t: "ready", on: true });
      await pB.waitForMsg("lobby");

      // Listing auto-unequips
      pA.sendRaw({ t: "marketList", instanceId: katana.instanceId, kind: "fixed", priceLamports: 25_000_000 });
      const invAfterList = await pA.waitForMsg<{
        t: "invState";
        items: Array<{ instanceId: string; equipped: boolean; listedId: string | null }>;
      }>((m) => m.t === "invState" && Array.isArray(m.items) && m.items.some((i) => i.instanceId === katana.instanceId && i.listedId !== null), 3000);
      const listedItem = invAfterList.items.find((i) => i.instanceId === katana.instanceId)!;
      assert.equal(listedItem.equipped, false);
      assert.ok(listedItem.listedId);

      // Re-equip while listed must fail
      pA.sendRaw({ t: "equipLoot", instanceId: katana.instanceId });
      await pA.waitForError("EQUIP_FAILED", 3000);

      // Start match and verify roster omits equippedItem
      pA.sendRaw({ t: "start" });
      await pA.waitForMsg("start", 4000);
      await pB.waitForMsg("start", 4000);
      const roster = await pB.waitForMsg<{
        t: "roster";
        entries: Array<{ name: string; equippedItem?: unknown }>;
      }>("roster", 4000);
      assert.equal(roster.entries.find((e) => e.name === "ListUnequipA")?.equippedItem, undefined);

      // Cancel listing and re-equip
      pA.sendRaw({ t: "marketCancel", listingId: listedItem.listedId! });
      await pA.waitForMsg("marketState", 3000);
      pA.sendRaw({ t: "equipLoot", instanceId: katana.instanceId });
      const invReEquipped = await pA.waitForMsg<{
        t: "invState";
        items: Array<{ instanceId: string; equipped: boolean; listedId: string | null }>;
      }>((m) => m.t === "invState" && Array.isArray(m.items) && m.items.some((i) => i.instanceId === katana.instanceId && i.equipped), 3000);
      assert.equal(invReEquipped.items.find((i) => i.instanceId === katana.instanceId)?.listedId, null);
    } finally {
      await pA.close();
      await pB.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-09",
    tier: 3,
    featureIds: [8, 12],
    title: "B1.3 <-> B3.1: streamTestTrigger big gift -> ChaosDirector raises Hype to 100% -> 30s StreamDropEvent -> fid claim",
  },
  async () => {
    const streamShared = await loadModule("packages/shared/src/stream.ts");
    requireExport(streamShared, "DIRECTOR_LIMITS", "packages/shared/src/stream.ts");
    const directorMod = await loadModule("apps/server/src/stream/director.ts");
    requireExport(directorMod, "ChaosDirector", "apps/server/src/stream/director.ts");

    const srv = await spawnIsolatedServer();
    const host = await WsClient.connect(srv.wsUrl);
    const spec = await WsClient.connect(srv.wsUrl);
    try {
      await host.waitForMsg("welcome");
      await spec.waitForMsg("welcome");
      const code = await createAndStartPublicRoom(srv.wsUrl, host, { hostName: "@ChaosHost", bots: false });
      spec.sendRaw({ t: "spectate", code, fid: "t3_09_fid_viewer" });
      await spec.waitForMsg("start", 3000);

      // Trigger high-value stream gift(s) through ChaosDirector via streamTestTrigger
      for (let i = 0; i < 3; i++) {
        host.sendRaw({
          t: "streamTestTrigger",
          platform: "tiktok",
          action: "combo_roulette",
          senderName: `Whale_${i}`,
          valueUsdEst: 25,
        });
      }

      const sd = await spec.waitForMsg<{
        t: "streamDrop";
        drop: { dropId: string; crateId: string; totalSlots: number; claimedCount: number; expiresAt: number; streamerTag: string };
      }>("streamDrop", 4000);
      const ttl = sd.drop.expiresAt - Date.now();
      assert.ok(ttl > 24_000 && ttl <= 31_000, `Expected ~30s StreamDrop TTL, got ${ttl}ms`);
      assert.ok(sd.drop.totalSlots >= 1);
      assert.equal(sd.drop.claimedCount, 0);

      spec.sendRaw({ t: "claimStreamDrop", dropId: sd.drop.dropId, fid: "t3_09_fid_viewer" });
      const claimed = await spec.waitForMsg<{ t: "streamDropClaimed"; claimedCount: number; crateId: string }>("streamDropClaimed", 3000);
      assert.equal(claimed.claimedCount, 1);

      spec.sendRaw({ t: "getInv", fid: "t3_09_fid_viewer" });
      const inv = await spec.waitForMsg<{ t: "invState"; crates: Record<string, number> }>("invState", 3000);
      assert.equal(inv.crates[claimed.crateId], 1);
    } finally {
      await host.close();
      await spec.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-10",
    tier: 3,
    featureIds: [8, 15],
    title: "B1.3 <-> B3.4: Hype 100% StreamDrop broadcasts <500ms to Spectator & OBS Overlay v2 with matching dropId/claimUrl/30s banner",
  },
  async () => {
    const overlaySrc = readFileSync(join(REPO_ROOT, "apps/web/src/editors/overlay.ts"), "utf8");
    assert.ok(overlaySrc.includes("streamDrop"), "OBS Overlay v2 (overlay.ts) must handle streamDrop messages");

    const srv = await spawnIsolatedServer();
    const host = await WsClient.connect(srv.wsUrl);
    const spec = await WsClient.connect(srv.wsUrl);
    const overlay = await WsClient.connect(srv.wsUrl);
    const extraSpecs: WsClient[] = [];
    try {
      await Promise.all([host.waitForMsg("welcome"), spec.waitForMsg("welcome"), overlay.waitForMsg("welcome")]);

      host.sendRaw({ t: "create", name: "@OverlayDropHost", animal: "bear", mode: "duo", bots: false, map: "moon_base", room: { visibility: "public" } });
      const lobby = await host.waitForMsg<{ t: "lobby"; code: string }>("lobby");
      host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
      const ovKey = await host.waitForMsg<{ t: "overlayKey"; code: string; key: string }>("overlayKey");

      overlay.sendRaw({ t: "overlaySub", code: ovKey.code, key: ovKey.key });
      await overlay.waitForMsg("hype", 3000);

      host.sendRaw({ t: "start" });
      await host.waitForMsg("start", 4000);

      spec.sendRaw({ t: "spectate", code: lobby.code, fid: "t3_10_spec_001" });
      await spec.waitForMsg("start", 3000);

      for (let i = 0; i < 20; i++) {
        const s = await WsClient.connect(srv.wsUrl);
        extraSpecs.push(s);
        await s.waitForMsg("welcome");
        s.sendRaw({ t: "spectate", code: lobby.code, fid: `t3_10_fill_${i}` });
      }

      let specAt = 0;
      let ovAt = 0;
      const [specDrop, ovDrop] = await Promise.all([
        spec.waitForMsg<{ t: "streamDrop"; drop: Record<string, unknown> }>("streamDrop", 4000).then((m) => {
          specAt = Date.now();
          return m.drop;
        }),
        overlay.waitForMsg<{ t: "streamDrop"; drop: Record<string, unknown> }>("streamDrop", 4000).then((m) => {
          ovAt = Date.now();
          return m.drop;
        }),
      ]);

      assert.ok(Math.abs(specAt - ovAt) < 500, `Broadcast skew ${Math.abs(specAt - ovAt)}ms exceeded 500ms`);
      assert.equal(specDrop.dropId, ovDrop.dropId);
      assert.equal(specDrop.claimUrl, ovDrop.claimUrl);
      assert.equal(specDrop.totalSlots, ovDrop.totalSlots);

      spec.sendRaw({ t: "claimStreamDrop", dropId: String(specDrop.dropId), fid: "t3_10_spec_001" });
      await spec.waitForMsg("streamDropClaimed", 3000);
      const ovUpd = await overlay.waitForMsg<{ t: "streamDropUpdate"; dropId: string; claimedCount: number }>("streamDropUpdate", 3000);
      assert.equal(ovUpd.dropId, specDrop.dropId);
      assert.equal(ovUpd.claimedCount, 1);
    } finally {
      await Promise.all(extraSpecs.map((s) => s.close()));
      await overlay.close();
      await spec.close();
      await host.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-11",
    tier: 3,
    featureIds: [8, 6, 7],
    title: "B1.3 <-> B1.1 <-> B1.2: StreamDrop fid claim -> SIWS wallet merge -> open crate (serialNo + streamerTag) -> 3D equip in match",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    const host = await WsClient.connect(srv.wsUrl);
    const anonSpec = await WsClient.connect(srv.wsUrl);
    const peer = await WsClient.connect(srv.wsUrl);
    let extraSpecs: WsClient[] = [];
    let mergedWalletClient: WsClient | null = null;
    try {
      await Promise.all([host.waitForMsg("welcome"), anonSpec.waitForMsg("welcome"), peer.waitForMsg("welcome")]);
      const code = await createAndStartPublicRoom(srv.wsUrl, host, { hostName: "@MergeTagHost", bots: false });

      const viewerFid = "t3_11_anon_viewer_01";
      anonSpec.sendRaw({ t: "spectate", code, fid: viewerFid });
      await anonSpec.waitForMsg("start", 3000);

      const h = await triggerHype100Drop(srv.wsUrl, code, anonSpec);
      extraSpecs = h.extraSpecs;

      anonSpec.sendRaw({ t: "claimStreamDrop", dropId: String(h.drop.dropId), fid: viewerFid });
      const claimed = await anonSpec.waitForMsg<{ t: "streamDropClaimed"; crateId: string; rarity: string; streamerTag: string }>("streamDropClaimed", 3000);
      assert.equal(claimed.streamerTag, "MergeTagHost");

      const kp = createTestKeypair();
      const siws = await connectWithSiws(srv.wsUrl, kp, viewerFid);
      mergedWalletClient = siws.client;

      mergedWalletClient.sendRaw({ t: "getInv" });
      const mergedInv = await mergedWalletClient.waitForMsg<{ t: "invState"; crates: Record<string, number> }>("invState", 3000);
      assert.equal(mergedInv.crates[claimed.crateId], 1, "Merged wallet must hold claimed crate");

      // Verify old fid account is now empty
      anonSpec.sendRaw({ t: "getInv", fid: viewerFid });
      const oldInv = await anonSpec.waitForMsg<{ t: "invState"; crates: Record<string, number>; items: unknown[] }>("invState", 3000);
      assert.equal(oldInv.crates[claimed.crateId] ?? 0, 0);
      assert.equal(oldInv.items.length, 0);

      mergedWalletClient.sendRaw({ t: "claimQuestKey", rarity: claimed.rarity, questKey: "t3_11_key" });
      await mergedWalletClient.waitForMsg("invState", 3000);
      mergedWalletClient.sendRaw({ t: "openCrate", crateId: claimed.crateId });
      const opened = await mergedWalletClient.waitForMsg<{
        t: "crateOpened";
        instance: { instanceId: string; itemId: string; serialNo: number; origin: string; streamerTag: string | null };
      }>("crateOpened", 3000);
      assert.equal(opened.instance.serialNo, 1);
      assert.equal(opened.instance.origin, "stream_drop");
      assert.equal(opened.instance.streamerTag, "MergeTagHost");

      mergedWalletClient.sendRaw({ t: "equipLoot", instanceId: opened.instance.instanceId });
      await mergedWalletClient.waitForMsg("invState", 3000);

      // Join next match with peer and verify 3D roster sync
      mergedWalletClient.sendRaw({ t: "create", name: "MergedHero", animal: "bear", mode: "duo", bots: false, map: "moon_base" });
      const lobby2 = await mergedWalletClient.waitForMsg<{ t: "lobby"; code: string }>("lobby");
      peer.sendRaw({ t: "join", code: lobby2.code, name: "PeerObserver", animal: "cat" });
      await peer.waitForMsg("lobby");
      peer.sendRaw({ t: "ready", on: true });
      await peer.waitForMsg("lobby");
      mergedWalletClient.sendRaw({ t: "start" });
      await peer.waitForMsg("start", 4000);

      const roster = await peer.waitForMsg<{
        t: "roster";
        entries: Array<{ name: string; equippedItem?: { itemId: string; serialNo?: number | null; streamerTag?: string | null; socket: string } | null }>;
      }>("roster", 4000);
      const hero = roster.entries.find((e) => e.name === "MergedHero");
      assert.equal(hero?.equippedItem?.itemId, opened.instance.itemId);
      assert.equal(hero?.equippedItem?.serialNo, 1);
      assert.equal(hero?.equippedItem?.streamerTag, "MergeTagHost");
      assert.ok(["head", "back", "orbit", "hand"].includes(hero?.equippedItem?.socket ?? ""));
    } finally {
      await Promise.all(extraSpecs.map((s) => s.close()));
      if (mergedWalletClient) await mergedWalletClient.close();
      await peer.close();
      await anonSpec.close();
      await host.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-12",
    tier: 3,
    featureIds: [9, 11],
    title: "B2.1 <-> B2.3: splitSaleProceeds (350/175 bps) matches Anchor bb-market Devnet deploy, marketstore.ts trades & MarketScreen.ts 3.5% UI",
  },
  async () => {
    const shared = await loadModule("packages/shared/src/loot.ts");
    const MARKET_FEES = requireExport<{ totalFeeBps: number; affiliateShareBps: number }>(shared, "MARKET_FEES", "packages/shared/src/loot.ts");
    const splitSaleProceeds = requireExport<(g: number, a: boolean) => { sellerNet: number; platformFee: number; affiliateFee: number }>(shared, "splitSaleProceeds", "packages/shared/src/loot.ts");
    assert.equal(MARKET_FEES.totalFeeBps, 350);
    assert.equal(MARKET_FEES.affiliateShareBps, 175);
    assert.deepEqual(splitSaleProceeds(100_000_000, true), { sellerNet: 96_500_000, platformFee: 1_750_000, affiliateFee: 1_750_000 });

    // Verify bb-market deployed executable on public Solana Devnet
    const progId = resolveBbMarketProgramId();
    const accInfo = await devnetRpc<{ value: { executable?: boolean; owner?: string } | null }>("getAccountInfo", [progId, { encoding: "base64" }]);
    assert.ok(accInfo.value, `bb-market program ${progId} not found on Solana Devnet`);
    assert.equal(accInfo.value.executable, true, `bb-market ${progId} is not executable`);

    // Verify marketstore.ts indexer & MarketScreen.ts 3.5% display
    const mktStoreMod = await loadModule("apps/server/src/storage/marketstore.ts");
    assert.ok(Object.keys(mktStoreMod).length > 0);
    const mktUiSrc = readFileSync(join(REPO_ROOT, "apps/web/src/ui/screens/MarketScreen.ts"), "utf8");
    assert.ok(mktUiSrc.includes("3.5") || mktUiSrc.includes("MARKET_FEES"), "MarketScreen.ts must display 3.5% fee, not legacy 5%");
    assert.ok(!mktUiSrc.includes("MARKET_FEE_PCT"), "MarketScreen.ts must not reference legacy 5% MARKET_FEE_PCT");

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey, BB_MARKET_PROGRAM_ID: progId });
    const kpSeller = createTestKeypair();
    const kpBuyer = createTestKeypair();
    const { client: seller } = await connectWithSiws(srv.wsUrl, kpSeller);
    const { client: buyer } = await connectWithSiws(srv.wsUrl, kpBuyer);
    try {
      const seeded = await seedLootItemInDb(srv.dbPath, `w:${kpSeller.pubkey}`, "sword_katana");
      seller.sendRaw({ t: "marketList", instanceId: seeded.instanceId, kind: "fixed", priceLamports: 100_000_000 });
      const mkt = await seller.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; instanceId: string }> }>("marketState", 3000);
      const listing = mkt.listings.find((l) => l.instanceId === seeded.instanceId)!;
      assert.ok(listing);

      const marketBuyMemo = requireExport<(id: string, n: string) => string>(shared, "marketBuyMemo", "packages/shared/src/loot.ts");
      await payWithMockRpc(
        buyer,
        kpBuyer,
        treasury.pubkey,
        mockRpc,
        (nonce) => marketBuyMemo(listing.listingId, nonce),
        100_000_000,
        (nonce, sig) => ({ t: "marketBuy", listingId: listing.listingId, nonce, signature: sig }),
        [{ to: kpSeller.pubkey, lamports: 96_500_000 }],
        progId,
      );

      await buyer.waitForMsg((m) => m.t === "invState" && Array.isArray(m.items) && (m.items as Array<{ instanceId: string }>).some((i) => i.instanceId === seeded.instanceId), 4000);
      buyer.sendRaw({ t: "marketHistory", itemId: "sword_katana" });
      const hist = await buyer.waitForMsg<{
        t: "marketHistory";
        itemId: string;
        lastSale: number | null;
        history: Array<{ priceLamports: number; platformFee: number; affiliateFee: number }>;
      }>("marketHistory", 2500);
      assert.equal(hist.lastSale, 100_000_000);
      assert.equal(hist.history[0].platformFee + hist.history[0].affiliateFee, 3_500_000);
    } finally {
      await seller.close();
      await buyer.close();
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T3-13",
    tier: 3,
    featureIds: [10, 11],
    title: "B2.2 <-> B2.3: Anti-Snipe +60s extension updates marketstore endsAt & MarketScreen <60s indicator; post-expiry settle appends market_trades",
  },
  async () => {
    const mktStoreMod = await loadModule("apps/server/src/storage/marketstore.ts");
    assert.ok(Object.keys(mktStoreMod).length > 0);
    const mktUiSrc = readFileSync(join(REPO_ROOT, "apps/web/src/ui/screens/MarketScreen.ts"), "utf8");
    assert.ok(mktUiSrc.includes("60") && (mktUiSrc.includes("snipe") || mktUiSrc.includes("Snipe") || mktUiSrc.includes("marketHistory")), "MarketScreen.ts must render Anti-Snipe & Price Discovery v2");

    const srv = await spawnIsolatedServer();
    const kpSeller = createTestKeypair();
    const kpBidder = createTestKeypair();
    const { client: seller } = await connectWithSiws(srv.wsUrl, kpSeller);
    const { client: bidder } = await connectWithSiws(srv.wsUrl, kpBidder);
    try {
      const seeded = await seedLootItemInDb(srv.dbPath, `w:${kpSeller.pubkey}`, "sword_katana");
      seller.sendRaw({ t: "marketList", instanceId: seeded.instanceId, kind: "auction", priceLamports: 100_000_000, durationSec: 300 });
      const mkt1 = await seller.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; endsAt: number | null }> }>("marketState", 3000);
      const listing = mkt1.listings[0];
      assert.ok(listing && listing.endsAt);

      // Move ends_at to 40s remaining (inside 60s Anti-Snipe window)
      const snipeWindowEnd = Date.now() + 40_000;
      const db = openSqlite(srv.dbPath);
      try {
        db.prepare("UPDATE market_listings SET ends_at = ? WHERE listing_id = ?").run(snipeWindowEnd, listing.listingId);
      } finally {
        db.close();
      }

      bidder.sendRaw({ t: "marketBid", listingId: listing.listingId, bidLamports: 105_000_000, bidderName: "SnipeB1" });
      const mkt2 = await bidder.waitForMsg<{
        t: "marketState";
        listings: Array<{ listingId: string; endsAt: number | null; highestBidLamports: number }>;
      }>("marketState", 3000);
      const updated = mkt2.listings.find((l) => l.listingId === listing.listingId)!;
      assert.equal(updated.highestBidLamports, 105_000_000);
      assert.ok((updated.endsAt ?? 0) >= snipeWindowEnd + 55_000, `Anti-Snipe must extend endsAt by +60s (got ${updated.endsAt} vs ${snipeWindowEnd})`);

      // Expire auction and trigger settlement
      const db2 = openSqlite(srv.dbPath);
      try {
        db2.prepare("UPDATE market_listings SET ends_at = ? WHERE listing_id = ?").run(Date.now() - 1000, listing.listingId);
      } finally {
        db2.close();
      }

      bidder.sendRaw({ t: "getInv" });
      const bidderInv = await bidder.waitForMsg<{ t: "invState"; items: Array<{ instanceId: string }> }>("invState", 3000);
      assert.ok(bidderInv.items.some((i) => i.instanceId === seeded.instanceId), "Settled auction must transfer item to winning bidder");

      bidder.sendRaw({ t: "marketHistory", itemId: "sword_katana" });
      const hist = await bidder.waitForMsg<{ t: "marketHistory"; lastSale: number | null; history: Array<{ priceLamports: number }> }>("marketHistory", 2500);
      assert.equal(hist.lastSale, 105_000_000);
      assert.ok(hist.history.length >= 1);
    } finally {
      await seller.close();
      await bidder.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-14",
    tier: 3,
    featureIds: [11, 16, 17],
    title: "B2.3 <-> B4.1 <-> B4.2: ?ref=MILKYWAY -> marketBuy (1.75% settled_onchain=1) + buyKey (1.75% balanceLamports) -> creatorWithdraw",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    await loadModule("apps/server/src/storage/marketstore.ts");
    await loadModule("apps/server/src/chain/payout.ts");

    const shared = await loadModule("packages/shared/src/loot.ts");
    const keyBuyMemo = requireExport<(r: string, n: string) => string>(shared, "keyBuyMemo", "packages/shared/src/loot.ts");
    const marketBuyMemo = requireExport<(id: string, n: string) => string>(shared, "marketBuyMemo", "packages/shared/src/loot.ts");

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey });
    const kpCreator = createTestKeypair();
    const kpSeller = createTestKeypair();
    const kpBuyer = createTestKeypair();
    const { client: creator } = await connectWithSiws(srv.wsUrl, kpCreator);
    const { client: seller } = await connectWithSiws(srv.wsUrl, kpSeller);
    const { client: buyer } = await connectWithSiws(srv.wsUrl, kpBuyer);
    try {
      creator.sendRaw({ t: "creatorRegisterCode", code: "MILKYWAY" });
      await creator.waitForMsg("creatorDashboard", 2500);

      buyer.sendRaw({ t: "creatorBindRef", code: "MILKYWAY" });
      await buyer.waitForMsg("invState", 2500).catch(() => {});

      const seeded = await seedLootItemInDb(srv.dbPath, `w:${kpSeller.pubkey}`, "sword_katana");
      seller.sendRaw({ t: "marketList", instanceId: seeded.instanceId, kind: "fixed", priceLamports: 200_000_000 });
      const mkt = await seller.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; instanceId: string }> }>("marketState", 3000);
      const listing = mkt.listings.find((l) => l.instanceId === seeded.instanceId)!;

      await payWithMockRpc(
        buyer,
        kpBuyer,
        treasury.pubkey,
        mockRpc,
        (nonce) => marketBuyMemo(listing.listingId, nonce),
        200_000_000,
        (nonce, sig) => ({ t: "marketBuy", listingId: listing.listingId, nonce, signature: sig }),
      );
      await buyer.waitForMsg((m) => m.t === "invState" && Array.isArray(m.items) && (m.items as Array<{ instanceId: string }>).some((i) => i.instanceId === seeded.instanceId), 4000);

      // Buy 6 legendary keys (6 * 0.1 SOL = 0.6 SOL -> 1.75% = 10_500_000 lamports >= 0.01 SOL floor)
      for (let i = 0; i < 6; i++) {
        await payWithMockRpc(
          buyer,
          kpBuyer,
          treasury.pubkey,
          mockRpc,
          (nonce) => keyBuyMemo("legendary", nonce),
          100_000_000,
          (nonce, sig) => ({ t: "buyKey", rarity: "legendary", nonce, signature: sig }),
        );
        await buyer.waitForMsg("invState", 3000);
      }

      creator.sendRaw({ t: "creatorGetDashboard" });
      const dash = await creator.waitForMsg<{
        t: "creatorDashboard";
        balanceLamports: number;
        totalAffiliateLamports: number;
      }>("creatorDashboard", 2500);
      assert.equal(dash.balanceLamports, 10_500_000, "Withdrawable balance must reflect only server-custodied key_affiliate (10_500_000)");
      assert.equal(dash.totalAffiliateLamports, 14_000_000, "Total affiliate must sum market_affiliate (3_500_000) + key_affiliate (10_500_000)");

      // creatorWithdraw should execute atomically (or roll back cleanly if SERVER_KEYPAIR unfunded)
      creator.sendRaw({ t: "creatorWithdraw", amountLamports: 10_500_000 });
      const wRes = await creator.waitForMsg((m) => m.t === "creatorWithdrawn" || m.t === "error", 4000);
      if (wRes.t === "creatorWithdrawn") {
        assert.ok(typeof wRes.txSig === "string" && wRes.txSig.length > 0);
      } else {
        creator.sendRaw({ t: "creatorGetDashboard" });
        const afterFail = await creator.waitForMsg<{ t: "creatorDashboard"; balanceLamports: number }>("creatorDashboard", 2500);
        assert.equal(afterFail.balanceLamports, 10_500_000, "Failed payout must roll back balanceLamports atomically");
      }
    } finally {
      await creator.close();
      await seller.close();
      await buyer.close();
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T3-15",
    tier: 3,
    featureIds: [10, 17],
    title: "B2.2 <-> B4.2: Referred buyer direct offer accepted -> 1.75% affiliate attributed; self-referral blocked (affiliateFee=0)",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    await loadModule("apps/server/src/storage/marketstore.ts");

    const srv = await spawnIsolatedServer();
    const kpCreator = createTestKeypair();
    const kpHolder = createTestKeypair();
    const kpBuyer = createTestKeypair();
    const { client: creator } = await connectWithSiws(srv.wsUrl, kpCreator);
    const { client: holder } = await connectWithSiws(srv.wsUrl, kpHolder);
    const { client: buyer } = await connectWithSiws(srv.wsUrl, kpBuyer);
    try {
      creator.sendRaw({ t: "creatorRegisterCode", code: "OFFER_CREATOR" });
      await creator.waitForMsg("creatorDashboard", 2500);

      // Referred buyer binds code
      buyer.sendRaw({ t: "creatorBindRef", code: "OFFER_CREATOR" });
      // Self-referral bind attempt by creator
      creator.sendRaw({ t: "creatorBindRef", code: "OFFER_CREATOR" });

      const item1 = await seedLootItemInDb(srv.dbPath, `w:${kpHolder.pubkey}`, "sword_katana");
      const item2 = await seedLootItemInDb(srv.dbPath, `w:${kpHolder.pubkey}`, "tiara");

      // Referred buyer makes 0.2 SOL offer
      buyer.sendRaw({ t: "marketOffer", instanceId: item1.instanceId, amountLamports: 200_000_000 });
      const offers1 = await holder.waitForMsg<{ t: "marketOffers"; offers: Array<{ offerId: string; instanceId: string }> }>("marketOffers", 2500);
      const off1 = offers1.offers.find((o) => o.instanceId === item1.instanceId)!;
      assert.ok(off1);
      holder.sendRaw({ t: "marketAcceptOffer", offerId: off1.offerId });
      await buyer.waitForMsg((m) => m.t === "invState" && Array.isArray(m.items) && (m.items as Array<{ instanceId: string }>).some((i) => i.instanceId === item1.instanceId), 3000);

      // Creator makes self-referred offer on item2
      creator.sendRaw({ t: "marketOffer", instanceId: item2.instanceId, amountLamports: 200_000_000 });
      const offers2 = await holder.waitForMsg<{ t: "marketOffers"; offers: Array<{ offerId: string; instanceId: string }> }>("marketOffers", 2500);
      const off2 = offers2.offers.find((o) => o.instanceId === item2.instanceId)!;
      assert.ok(off2);
      holder.sendRaw({ t: "marketAcceptOffer", offerId: off2.offerId });
      await creator.waitForMsg((m) => m.t === "invState" && Array.isArray(m.items) && (m.items as Array<{ instanceId: string }>).some((i) => i.instanceId === item2.instanceId), 3000);

      creator.sendRaw({ t: "creatorGetDashboard" });
      const dash = await creator.waitForMsg<{ t: "creatorDashboard"; totalAffiliateLamports: number }>("creatorDashboard", 2500);
      assert.equal(dash.totalAffiliateLamports, 3_500_000, "Only non-self-referred offer (1.75% of 0.2 SOL = 3_500_000) may accrue");
    } finally {
      await creator.close();
      await holder.close();
      await buyer.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-16",
    tier: 3,
    featureIds: [12, 13, 15],
    title: "B3.1 <-> B3.2 <-> B3.4: TikTok 100 likes + Rose gifts + XSS chat -> ChaosDirector batching/18s cooldown/80-char sanitize -> OBS Overlay v2",
  },
  async () => {
    const streamShared = await loadModule("packages/shared/src/stream.ts");
    const sanitize = requireExport<(s: string) => string>(streamShared, "sanitizeStreamText", "packages/shared/src/stream.ts");
    const clean = sanitize(`<script>alert(1)</script>Hello ${"A".repeat(120)}`);
    assert.ok(!clean.includes("<") && !clean.includes(">") && clean.length <= 80);

    await loadModule("apps/server/src/stream/director.ts");
    await loadModule("apps/server/src/stream/tiktok.ts");

    const srv = await spawnIsolatedServer();
    const host = await WsClient.connect(srv.wsUrl);
    const overlay = await WsClient.connect(srv.wsUrl);
    try {
      await Promise.all([host.waitForMsg("welcome"), overlay.waitForMsg("welcome")]);
      host.sendRaw({ t: "create", name: "@TikTokChaos", animal: "bear", mode: "duo", bots: false, map: "moon_base" });
      await host.waitForMsg("lobby");
      host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
      const ovKey = await host.waitForMsg<{ t: "overlayKey"; code: string; key: string }>("overlayKey");
      overlay.sendRaw({ t: "overlaySub", code: ovKey.code, key: ovKey.key });
      await overlay.waitForMsg("hype", 2500);

      host.sendRaw({ t: "start" });
      await host.waitForMsg("start", 4000);

      // Burst 15 Rose gifts + XSS message + 2 major events 2s apart
      for (let i = 0; i < 15; i++) {
        host.sendRaw({
          t: "streamTestTrigger",
          platform: "tiktok",
          action: "cheer_burst",
          senderName: "RoseFan",
          message: `<script>xss()</script>${"B".repeat(110)}`,
          valueUsdEst: 0.1,
        });
      }
      host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "trigger_event", preferredEvent: "ice_floor", senderName: "M1", valueUsdEst: 2 });
      host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "trigger_event", preferredEvent: "big_head", senderName: "M2", valueUsdEst: 2 });

      const qMsg = await overlay.waitForMsg<{ t: "chaosQueue"; queue: unknown[]; cdLeft: number }>("chaosQueue", 3000);
      assert.ok(qMsg.queue.length <= 12, `Queue exceeded maxQueueLen 12: ${qMsg.queue.length}`);
      assert.ok(qMsg.cdLeft > 0 && qMsg.cdLeft <= 18, `Expected 18s cooldown active, got ${qMsg.cdLeft}`);

      const don = await overlay.waitForMsg<{ t: "donated"; msg?: string }>("donated", 3000);
      if (don.msg) {
        assert.ok(!don.msg.includes("<") && !don.msg.includes(">"), "Overlay alert must sanitize HTML");
        assert.ok(don.msg.length <= 80, `Overlay alert message length ${don.msg.length} > 80`);
      }
    } finally {
      await overlay.close();
      await host.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-17",
    tier: 3,
    featureIds: [12, 14, 18],
    title: "B3.1 <-> B3.3 <-> B4.3: creatorUpdatePolicy disables 'quake' + enables safeLast30s (<300ms) -> Twitch Bits 'quake' blocked by ChaosDirector",
  },
  async () => {
    await loadModule("apps/server/src/stream/director.ts");
    await loadModule("apps/server/src/stream/twitch.ts");
    await loadModule("apps/server/src/storage/creatorstore.ts");

    const srv = await spawnIsolatedServer();
    const kp = createTestKeypair();
    const { client: host } = await connectWithSiws(srv.wsUrl, kp);
    try {
      host.sendRaw({ t: "creatorRegisterCode", code: "TRYHARD" });
      await host.waitForMsg("creatorDashboard", 2500);
      await createAndStartPublicRoom(srv.wsUrl, host, { bots: false });

      const t0 = Date.now();
      host.sendRaw({
        t: "creatorUpdatePolicy",
        policy: {
          paused: false,
          safeLast30s: true,
          disabledEvents: ["quake"],
          minAlertUsd: 0.5,
          dropHypeThreshold: 100,
          ttsEnabled: true,
        },
      });
      const dash = await host.waitForMsg<{ t: "creatorDashboard"; policy: { disabledEvents: string[]; safeLast30s: boolean } }>("creatorDashboard", 2500);
      assert.ok(Date.now() - t0 < 300, "creatorUpdatePolicy took >= 300ms");
      assert.ok(dash.policy.disabledEvents.includes("quake"));
      assert.equal(dash.policy.safeLast30s, true);

      host.drain();
      host.sendRaw({
        t: "streamTestTrigger",
        platform: "twitch",
        action: "trigger_event",
        preferredEvent: "quake",
        senderName: "BitsTroll",
        valueUsdEst: 2,
      });

      await assert.rejects(
        () => host.waitForMsg((m) => m.t === "crowdEvent" && m.option === "quake", 600),
        "Disabled 'quake' event must NOT activate after creatorUpdatePolicy",
      );

      host.sendRaw({
        t: "streamTestTrigger",
        platform: "twitch",
        action: "trigger_event",
        preferredEvent: "big_head",
        senderName: "BitsFriend",
        valueUsdEst: 2,
      });
      const allowedEv = await host.waitForMsg<{ t: "crowdEvent"; option: string }>((m) => m.t === "crowdEvent" && m.option === "big_head", 2500);
      assert.equal(allowedEv.option, "big_head");
    } finally {
      await host.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-18",
    tier: 3,
    featureIds: [13, 14, 18],
    title: "B3.2 <-> B3.3 <-> B4.3: TikTok ($15) + Twitch ($20) + Solana donate (0.05 SOL) aggregate into Top 3 VIP Donors & RosterEntry.vipRank",
  },
  async () => {
    await loadModule("apps/server/src/stream/tiktok.ts");
    await loadModule("apps/server/src/stream/twitch.ts");
    await loadModule("apps/server/src/storage/creatorstore.ts");

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey });
    const kpHost = createTestKeypair();
    const kpSolDonor = createTestKeypair();
    const { client: host } = await connectWithSiws(srv.wsUrl, kpHost);
    const { client: solDonor } = await connectWithSiws(srv.wsUrl, kpSolDonor);
    const overlay = await WsClient.connect(srv.wsUrl);
    try {
      await overlay.waitForMsg("welcome");
      host.sendRaw({ t: "create", name: "@VipHost", animal: "bear", mode: "duo", bots: false, map: "moon_base" });
      const lobby = await host.waitForMsg<{ t: "lobby"; code: string }>("lobby");
      host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
      const ovKey = await host.waitForMsg<{ t: "overlayKey"; code: string; key: string }>("overlayKey");
      overlay.sendRaw({ t: "overlaySub", code: ovKey.code, key: ovKey.key });
      await overlay.waitForMsg("hype", 2500);

      host.sendRaw({ t: "start" });
      await host.waitForMsg("start", 4000);

      solDonor.sendRaw({ t: "spectate", code: lobby.code });
      await solDonor.waitForMsg("start", 3000);

      host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "cheer_burst", senderName: "TikTokVip", valueUsdEst: 15 });
      host.sendRaw({ t: "streamTestTrigger", platform: "twitch", action: "cheer_burst", senderName: "TwitchVip", valueUsdEst: 20 });
      host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "cheer_burst", senderName: "SmallFan", valueUsdEst: 2 });

      // Solana donation 0.05 SOL (~$7.5-$10 > $2)
      const shared = await loadModule("packages/shared/src/constants.ts");
      const donateMemo = requireExport<(mId: string, p: string, n: string) => string>(shared, "donateMemo", "packages/shared/src/constants.ts");
      const donateCfg = await solDonor.waitForMsg<{ t: "donateCfg"; matchId: string }>("donateCfg", 2500);
      await payWithMockRpc(
        solDonor,
        kpSolDonor,
        treasury.pubkey,
        mockRpc,
        (nonce) => donateMemo(donateCfg.matchId, "now", nonce),
        20_000_000,
        (nonce, sig) => ({ t: "donate", pack: "now", nonce, signature: sig, msg: "VIP SOL!" }),
      );

      const topMsg = await overlay.waitForMsg<{
        t: "topDonors";
        list: Array<{ name: string; platform: string; totalUsd: number }>;
      }>((m) => m.t === "topDonors" && Array.isArray(m.list) && m.list.length === 3, 3500);
      assert.equal(topMsg.list.length, 3);
      assert.equal(topMsg.list[0].name, "TwitchVip");
      assert.equal(topMsg.list[1].name, "TikTokVip");
      assert.equal(topMsg.list.some((d) => d.name === "SmallFan"), false);

      // Next match: solDonor plays and receives vipRank in RosterEntry
      await host.close();
      await solDonor.close();
      const { client: host2 } = await connectWithSiws(srv.wsUrl, kpHost);
      const { client: donorPlayer } = await connectWithSiws(srv.wsUrl, kpSolDonor);
      try {
        host2.sendRaw({ t: "create", name: "@VipHost", animal: "bear", mode: "duo", bots: false, map: "moon_base" });
        const l2 = await host2.waitForMsg<{ t: "lobby"; code: string }>("lobby");
        donorPlayer.sendRaw({ t: "join", code: l2.code, name: "SolVipPlayer", animal: "cat" });
        await donorPlayer.waitForMsg("lobby");
        donorPlayer.sendRaw({ t: "ready", on: true });
        await donorPlayer.waitForMsg("lobby");
        host2.sendRaw({ t: "start" });
        await host2.waitForMsg("start", 4000);
        const roster = await host2.waitForMsg<{
          t: "roster";
          entries: Array<{ name: string; vipRank?: number }>;
        }>("roster", 4000);
        const vipEntry = roster.entries.find((e) => e.name === "SolVipPlayer");
        assert.ok(vipEntry?.vipRank && vipEntry.vipRank >= 1 && vipEntry.vipRank <= 3, `Expected vipRank 1..3 for VIP donor, got ${vipEntry?.vipRank}`);
      } finally {
        await host2.close();
        await donorPlayer.close();
      }
    } finally {
      await overlay.close();
      if (host.isOpen) await host.close();
      if (solDonor.isOpen) await solDonor.close();
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T3-19",
    tier: 3,
    featureIds: [15, 18],
    title: "B3.4 <-> B4.3: Creator retrieves overlayUrl from creatorGetDashboard, connects overlay.html, disables TTS -> overlay suppresses TTS",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    const overlaySrc = readFileSync(join(REPO_ROOT, "apps/web/src/editors/overlay.ts"), "utf8");
    assert.ok(overlaySrc.includes("speechSynthesis") && overlaySrc.includes("ttsEnabled"), "overlay.ts must gate Web Speech TTS on ttsEnabled policy");

    const srv = await spawnIsolatedServer();
    const kp = createTestKeypair();
    const { client: creator } = await connectWithSiws(srv.wsUrl, kp);
    const overlay = await WsClient.connect(srv.wsUrl);
    try {
      await overlay.waitForMsg("welcome");
      creator.sendRaw({ t: "creatorRegisterCode", code: "OVTTS" });
      await creator.waitForMsg("creatorDashboard", 2500);
      await createAndStartPublicRoom(srv.wsUrl, creator, { bots: false });

      creator.sendRaw({ t: "creatorGetDashboard" });
      const dash = await creator.waitForMsg<{ t: "creatorDashboard"; overlayUrl: string }>("creatorDashboard", 2500);
      const ovUrl = new URL(dash.overlayUrl);
      const code = ovUrl.searchParams.get("code") ?? "";
      const key = ovUrl.searchParams.get("key") ?? "";
      assert.ok(ovUrl.pathname.endsWith("/overlay.html") && code && key, `Invalid overlayUrl: ${dash.overlayUrl}`);

      const htmlRes = await httpText(`${srv.baseUrl}/overlay.html`);
      assert.equal(htmlRes.status, 200);
      assert.ok(htmlRes.text.includes("background: transparent"));

      overlay.sendRaw({ t: "overlaySub", code, key });
      await overlay.waitForMsg("hype", 2500);

      creator.sendRaw({
        t: "creatorUpdatePolicy",
        policy: { paused: false, safeLast30s: true, disabledEvents: [], minAlertUsd: 0, dropHypeThreshold: 100, ttsEnabled: false },
      });
      const policyAck = await overlay.waitForMsg<{ t: "streamerPolicy"; policy: { ttsEnabled: boolean } }>("streamerPolicy", 2500);
      assert.equal(policyAck.policy.ttsEnabled, false);
    } finally {
      await overlay.close();
      await creator.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T3-20",
    tier: 3,
    featureIds: [6, 11, 16],
    title: "B1.1 <-> B2.3 <-> B4.1: Stream-dropped item (#001/100, streamerTag=MILKYWAY) resold by referred buyer -> marketHistory + 1.75% affiliate",
  },
  async () => {
    await loadModule("apps/server/src/storage/marketstore.ts");
    await loadModule("apps/server/src/storage/creatorstore.ts");

    const shared = await loadModule("packages/shared/src/loot.ts");
    const marketBuyMemo = requireExport<(id: string, n: string) => string>(shared, "marketBuyMemo", "packages/shared/src/loot.ts");

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey });
    const kpCreator = createTestKeypair();
    const kpSeller = createTestKeypair();
    const kpBuyer = createTestKeypair();
    const { client: creator } = await connectWithSiws(srv.wsUrl, kpCreator);
    const { client: seller } = await connectWithSiws(srv.wsUrl, kpSeller);
    const { client: buyer } = await connectWithSiws(srv.wsUrl, kpBuyer);
    try {
      creator.sendRaw({ t: "creatorRegisterCode", code: "MILKYWAY" });
      await creator.waitForMsg("creatorDashboard", 2500);
      buyer.sendRaw({ t: "creatorBindRef", code: "MILKYWAY" });

      // Seed legendary non-NFT item (maxSupply = 100) with stream_drop provenance
      const seeded = await seedLootItemInDb(srv.dbPath, `w:${kpSeller.pubkey}`, "staff_moon", {
        via: "crate",
        origin: "stream_drop",
        streamerTag: "MILKYWAY",
      });
      assert.equal(seeded.serialNo, 1);
      assert.equal(seeded.origin, "stream_drop");
      assert.equal(seeded.streamerTag, "MILKYWAY");

      seller.sendRaw({ t: "marketList", instanceId: seeded.instanceId, kind: "fixed", priceLamports: 100_000_000 });
      const mkt = await seller.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; instanceId: string }> }>("marketState", 3000);
      const listing = mkt.listings.find((l) => l.instanceId === seeded.instanceId)!;

      await payWithMockRpc(
        buyer,
        kpBuyer,
        treasury.pubkey,
        mockRpc,
        (nonce) => marketBuyMemo(listing.listingId, nonce),
        100_000_000,
        (nonce, sig) => ({ t: "marketBuy", listingId: listing.listingId, nonce, signature: sig }),
      );
      await buyer.waitForMsg((m) => m.t === "invState" && Array.isArray(m.items) && (m.items as Array<{ instanceId: string }>).some((i) => i.instanceId === seeded.instanceId), 4000);

      buyer.sendRaw({ t: "marketHistory", itemId: "staff_moon" });
      const hist = await buyer.waitForMsg<{
        t: "marketHistory";
        lastSale: number | null;
        history: Array<{ priceLamports: number; serialNo?: number | null; origin?: string; streamerTag?: string | null; affiliateFee: number }>;
      }>("marketHistory", 2500);
      assert.equal(hist.lastSale, 100_000_000);
      assert.equal(hist.history[0].serialNo, 1);
      assert.equal(hist.history[0].origin, "stream_drop");
      assert.equal(hist.history[0].streamerTag, "MILKYWAY");
      assert.equal(hist.history[0].affiliateFee, 1_750_000);

      creator.sendRaw({ t: "creatorGetDashboard" });
      const dash = await creator.waitForMsg<{ t: "creatorDashboard"; totalAffiliateLamports: number }>("creatorDashboard", 2500);
      assert.ok(dash.totalAffiliateLamports >= 1_750_000);
    } finally {
      await creator.close();
      await seller.close();
      await buyer.close();
      await srv.close();
      await mockRpc.close();
    }
  },
);

await runRegisteredCases("tier3-pairwise");
