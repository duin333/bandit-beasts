import assert from "node:assert/strict";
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
  boxes: BoxDef[];
  props: PropDef[];
  sweepers: SweeperDef[];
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
    timeoutMs: 35_000,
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

function assertGlbAssetValid(key: string, bounds: Record<string, PolyforkBound>, ctx: string): void {
  assert.ok(key.startsWith("pf/"), `${ctx}: expected pf/ asset, got "${key}"`);
  assert.ok(bounds[key], `${ctx}: missing POLYFORK_BOUNDS entry for "${key}"`);
  const glbPath = join(REPO_ROOT, "apps/web/public/assets/polyfork", ...key.slice(3).split("/")) + ".glb";
  assert.ok(existsSync(glbPath), `${ctx}: missing GLB file on disk: ${glbPath}`);
}

function assertValidJpegFile(filePath: string, label: string): void {
  assert.ok(existsSync(filePath), `Missing thumbnail JPEG (${label}): ${filePath}`);
  const buf = readFileSync(filePath);
  assert.ok(buf.length > 5000, `Thumbnail too small (${label}): ${buf.length} bytes`);
  assert.equal(buf[0], 0xff, `Invalid JPEG magic[0] (${label})`);
  assert.equal(buf[1], 0xd8, `Invalid JPEG magic[1] (${label})`);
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
// Tier 4 — 10 Real-World Application Scenarios (T4-01 .. T4-10)
// ============================================================================

e2eCase(
  {
    id: "T4-01",
    tier: 4,
    featureIds: [1, 2, 3, 4, 5],
    title: "Full Polyfork 11-Map Match Playability, Thumbnail Render (<=180 draw calls), Sweeper & Physics Soak",
  },
  async () => {
    const chk = await runCli(process.execPath, [join(REPO_ROOT, "scripts/measure-polyfork.mjs"), "--check"], { timeoutMs: 25_000 });
    assert.equal(chk.code, 0, `measure-polyfork.mjs --check failed:\n${chk.stderr}\n${chk.stdout}`);

    const shared = await loadModule("packages/shared/src/index.ts");
    const mapsMod = await loadModule("packages/shared/src/maps/index.ts");
    const colMod = await loadModule("packages/shared/src/maps/colliders.ts");

    const MAP_IDS = requireExport<string[]>(shared, "MAP_IDS", "packages/shared");
    const MAPS = requireExport<Record<string, MapDef>>(shared, "MAPS", "packages/shared");
    const RAW_MAPS = requireExport<Record<string, MapDef>>(mapsMod, "RAW_MAPS", "maps/index.ts");
    const COLLIDERS = requireExport<Record<string, unknown>>(colMod, "COLLIDERS", "maps/colliders.ts");
    const BOUNDS = requireExport<Record<string, PolyforkBound>>(shared, "POLYFORK_BOUNDS", "packages/shared");
    const groundY = requireExport<(m: MapDef, x: number, z: number) => number | null>(shared, "groundY", "packages/shared");
    const buildDropGrid = requireExport<(m: MapDef) => { cand: number[] }>(shared, "buildDropGrid", "packages/shared");
    const withMatchSweepers = requireExport<(m: MapDef, seed: number) => MapDef>(shared, "withMatchSweepers", "packages/shared");
    const sweeperPos = requireExport<(s: SweeperDef, t: number) => [number, number]>(shared, "sweeperPos", "packages/shared");

    assert.equal(MAP_IDS.length, 11, `Expected 11 MAP_IDS, got ${MAP_IDS.length}`);
    assert.equal(Object.keys(COLLIDERS).length, 0, "COLLIDERS must be empty {} across all 11 maps");

    for (const id of MAP_IDS) {
      const md = MAPS[id];
      assert.ok(md, `Missing map ${id}`);
      assert.equal(md.boxes.length, RAW_MAPS[id].boxes.length, `${id}: legacy COLLIDERS patch detected`);
      for (const b of md.boxes) if (b.m) assertGlbAssetValid(b.m, BOUNDS, `${id}.box`);
      for (const p of md.props) assertGlbAssetValid(p.a, BOUNDS, `${id}.prop`);
      for (const sw of md.sweepers) assertGlbAssetValid(sw.a, BOUNDS, `${id}.sweeper`);

      for (const pt of [...md.vaults, ...md.spawns, ...md.coinSpawns, ...md.dropPoints]) {
        assert.ok(groundY(md, pt[0], pt[2]) !== null, `${id}: point ${JSON.stringify(pt)} has null groundY`);
      }
      assert.ok(buildDropGrid(md).cand.length > 40, `${id}: buildDropGrid candidates <= 40`);

      const obs = md.boxes.filter(
        (b) => !b.ghost && (b.kind === "crate" || b.kind === "wall" || b.kind === "block") && b.pos[1] + b.size[1] / 2 > 0.35 && b.pos[1] - b.size[1] / 2 < 2.4,
      );
      for (let seed = 0; seed < 5; seed++) {
        const seeded = withMatchSweepers(md, seed);
        assert.ok(seeded.sweepers.length >= 3, `${id} seed=${seed}: expected >=3 sweepers`);
        for (const sw of seeded.sweepers) {
          assert.ok(sw.a.startsWith("pf/"), `${id}: sweeper ${sw.a} must start with pf/`);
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

    const tmpThumb = mkdtempSync(join(os.tmpdir(), "bb-t401-thumb-"));
    try {
      const renderRes = await runCli(
        process.execPath,
        [join(REPO_ROOT, "scripts/render-map-thumbs.mjs"), "--maps", MAP_IDS.join(",")],
        { env: { ...process.env, BB_THUMB_TMP: tmpThumb }, timeoutMs: 60_000 },
      );
      assert.equal(renderRes.code, 0, `render-map-thumbs.mjs failed:\n${renderRes.stderr}\n${renderRes.stdout}`);
      for (const id of MAP_IDS) {
        assert.ok(renderRes.stdout.includes(`${id}:`) && renderRes.stdout.includes("missing=0"), `Expected missing=0 for ${id}`);
      }
    } finally {
      rmSync(tmpThumb, { recursive: true, force: true });
    }

    // Isolated 11-map headless Match soak (duo & squad) + stress.test.ts
    const iso = await createIsolatedEnv();
    try {
      await runIsolatedServerScript(
        iso.dbPath,
        `
        import assert from "node:assert/strict";
        import { MAP_IDS, MAPS, PROFILES } from "@bb/shared";
        import { Match } from "./src/game/match.ts";
        for (const id of MAP_IDS) {
          for (const mode of ["duo", "squad"]) {
            const m = new Match("T401_" + id + "_" + mode, mode, "h0", true, PROFILES.hackathon_full, () => {}, id);
            m.addPlayer("h0", "BotRunner", "bear", false, () => {});
            await m.start("h0");
            clearInterval(m.loop);
            const topY = Math.max(...MAPS[id].boxes.map((b) => b.pos[1] + b.size[1] / 2));
            let maxY = -1e9;
            for (let i = 0; i < 600 && m.state === "playing"; i++) {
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
            assert.ok(maxY < topY + 25, id + " (" + mode + "): abnormal sky launch maxY=" + maxY);
          }
        }
        `,
      );

      const stress = await runCli(
        process.execPath,
        ["--import", "tsx", join(SERVER_DIR, "test/stress.test.ts")],
        {
          cwd: SERVER_DIR,
          env: { ...process.env, ...iso.env, STRESS_SEC: "10" },
          timeoutMs: 60_000,
        },
      );
      assert.equal(stress.code, 0, `stress.test.ts failed:\n${stress.stderr}\n${stress.stdout}`);
    } finally {
      await iso.cleanup();
    }
  },
);

e2eCase(
  {
    id: "T4-02",
    tier: 4,
    featureIds: [12, 13, 14, 15],
    title: "Streamer Room Setup -> TikTok & Twitch Connect -> Chaos Live Session -> Clean Teardown",
  },
  async () => {
    await loadModule("packages/shared/src/stream.ts");
    await loadModule("apps/server/src/stream/director.ts");
    await loadModule("apps/server/src/stream/tiktok.ts");
    await loadModule("apps/server/src/stream/twitch.ts");

    const srv = await spawnIsolatedServer();
    const kp = createTestKeypair();
    const { client: streamer } = await connectWithSiws(srv.wsUrl, kp);
    const spec1 = await WsClient.connect(srv.wsUrl);
    const spec2 = await WsClient.connect(srv.wsUrl);
    const overlay = await WsClient.connect(srv.wsUrl);
    try {
      await Promise.all([spec1.waitForMsg("welcome"), spec2.waitForMsg("welcome"), overlay.waitForMsg("welcome")]);

      streamer.sendRaw({ t: "creatorRegisterCode", code: "STREAM1" });
      await streamer.waitForMsg("creatorDashboard", 2500);

      streamer.sendRaw({ t: "create", name: "@STREAM1", animal: "bear", mode: "duo", bots: false, map: "moon_base", room: { visibility: "public" } });
      const lobby = await streamer.waitForMsg<{ t: "lobby"; code: string }>("lobby");

      streamer.sendRaw({ t: "creatorGetDashboard" });
      const dash = await streamer.waitForMsg<{ t: "creatorDashboard"; overlayUrl: string }>("creatorDashboard", 2500);
      const ovUrl = new URL(dash.overlayUrl);
      const ovRes = await httpText(`${srv.baseUrl}/overlay.html`);
      assert.equal(ovRes.status, 200);

      overlay.sendRaw({ t: "overlaySub", code: ovUrl.searchParams.get("code") ?? lobby.code, key: ovUrl.searchParams.get("key") ?? "" });
      await overlay.waitForMsg("hype", 2500);

      streamer.sendRaw({ t: "start" });
      await streamer.waitForMsg("start", 4000);
      spec1.sendRaw({ t: "spectate", code: lobby.code, fid: "t4_02_spec_1" });
      spec2.sendRaw({ t: "spectate", code: lobby.code, fid: "t4_02_spec_2" });
      await Promise.all([spec1.waitForMsg("start", 3000), spec2.waitForMsg("start", 3000)]);

      streamer.sendRaw({ t: "streamConnect", platform: "tiktok", handle: "@stream1" });
      streamer.sendRaw({ t: "streamConnect", platform: "twitch", channel: "stream1_tv" });
      const ttStatus = await streamer.waitForMsg<{ t: "streamStatus"; platform: string; state: string }>(
        (m) => m.t === "streamStatus" && m.platform === "tiktok",
        3000,
      );
      const twStatus = await streamer.waitForMsg<{ t: "streamStatus"; platform: string; state: string }>(
        (m) => m.t === "streamStatus" && m.platform === "twitch",
        3000,
      );
      assert.ok(["connecting", "connected"].includes(ttStatus.state));
      assert.ok(["connecting", "connected"].includes(twStatus.state));

      // Live Chaos Session: 50 small gifts + 200 Bits major events + XSS payload
      for (let i = 0; i < 50; i++) {
        streamer.sendRaw({
          t: "streamTestTrigger",
          platform: "tiktok",
          action: "cheer_burst",
          senderName: `Fan_${i % 5}`,
          message: i === 0 ? `<img src=x onerror=alert(1)>${"Z".repeat(120)}` : "GG!",
          valueUsdEst: 0.1,
        });
      }
      streamer.sendRaw({ t: "streamTestTrigger", platform: "twitch", action: "trigger_event", preferredEvent: "ice_floor", senderName: "Bits200", valueUsdEst: 2 });
      streamer.sendRaw({ t: "streamTestTrigger", platform: "twitch", action: "trigger_event", preferredEvent: "big_head", senderName: "Bits201", valueUsdEst: 2 });

      const qMsg = await overlay.waitForMsg<{ t: "chaosQueue"; queue: unknown[]; cdLeft: number }>("chaosQueue", 3000);
      assert.ok(qMsg.queue.length <= 12);
      assert.ok(qMsg.cdLeft > 0);

      const don = await overlay.waitForMsg<{ t: "donated"; msg?: string }>("donated", 3000);
      if (don.msg) {
        assert.ok(!don.msg.includes("<") && !don.msg.includes(">"));
        assert.ok(don.msg.length <= 80);
      }

      // Clean teardown
      streamer.sendRaw({ t: "leaveRoom" });
      await streamer.waitForMsg("left", 2500);
      await spec1.close();
      await spec2.close();
      await overlay.close();

      // Give match.destroy() a brief tick to settle
      await new Promise((r) => setTimeout(r, 150));
      const healthText = await httpText(`${srv.baseUrl}/health`);
      const health = JSON.parse(healthText.text) as { ok: boolean; matches: number };
      assert.equal(health.ok, true);
      assert.equal(health.matches, 0, "Room must close and clean up adapters/timers on destroy");
    } finally {
      if (overlay.isOpen) await overlay.close();
      if (spec2.isOpen) await spec2.close();
      if (spec1.isOpen) await spec1.close();
      await streamer.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T4-03",
    tier: 4,
    featureIds: [6, 7, 8, 12, 15],
    title: "Hype 100% -> 30s StreamDrop -> Anonymous fid Claim & Exhaustion -> SIWS Merge -> 3D Equip in Next Match",
  },
  async () => {
    const shared = await loadModule("packages/shared/src/loot.ts");
    const keyBuyMemo = requireExport<(r: string, n: string) => string>(shared, "keyBuyMemo", "packages/shared/src/loot.ts");
    const RARITY_META = requireExport<Record<string, { keyLamports: number }>>(shared, "RARITY_META", "packages/shared/src/loot.ts");

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey });
    const host = await WsClient.connect(srv.wsUrl);
    const overlay = await WsClient.connect(srv.wsUrl);
    const specPool: WsClient[] = [];
    let w1Client: WsClient | null = null;
    const opp = await WsClient.connect(srv.wsUrl);
    try {
      await Promise.all([host.waitForMsg("welcome"), overlay.waitForMsg("welcome"), opp.waitForMsg("welcome")]);
      host.sendRaw({ t: "create", name: "@STREAM1", animal: "bear", mode: "duo", bots: false, map: "moon_base", room: { visibility: "public" } });
      const lobby = await host.waitForMsg<{ t: "lobby"; code: string }>("lobby");
      host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
      const ovKey = await host.waitForMsg<{ t: "overlayKey"; code: string; key: string }>("overlayKey");
      overlay.sendRaw({ t: "overlaySub", code: ovKey.code, key: ovKey.key });
      await overlay.waitForMsg("hype", 2500);
      host.sendRaw({ t: "start" });
      await host.waitForMsg("start", 4000);

      for (let i = 0; i < 20; i++) {
        const s = await WsClient.connect(srv.wsUrl);
        specPool.push(s);
        await s.waitForMsg("welcome");
        s.sendRaw({ t: "spectate", code: lobby.code, fid: `t4_03_fid_${String(i).padStart(2, "0")}` });
      }

      const ovDrop = await overlay.waitForMsg<{
        t: "streamDrop";
        drop: { dropId: string; crateId: string; rarity: string; totalSlots: number; streamerTag: string; expiresAt: number };
      }>("streamDrop", 4000);
      assert.equal(ovDrop.drop.streamerTag, "STREAM1");
      assert.ok(ovDrop.drop.expiresAt - Date.now() <= 31_000);

      // Fill all slots up to totalSlots
      const slots = ovDrop.drop.totalSlots;
      for (let i = 0; i < slots; i++) {
        const fid = i < specPool.length ? `t4_03_fid_${String(i).padStart(2, "0")}` : `t4_03_extra_${i}`;
        const client = specPool[i % specPool.length];
        client.sendRaw({ t: "claimStreamDrop", dropId: ovDrop.drop.dropId, fid });
        await client.waitForMsg("streamDropClaimed", 3000);
      }

      // Retry by fid_00 -> ALREADY_CLAIMED
      specPool[0].sendRaw({ t: "claimStreamDrop", dropId: ovDrop.drop.dropId, fid: "t4_03_fid_00" });
      await specPool[0].waitForError("ALREADY_CLAIMED", 2500);

      // Extra fid -> DROP_EXHAUSTED
      specPool[0].sendRaw({ t: "claimStreamDrop", dropId: ovDrop.drop.dropId, fid: "t4_03_overflow_fid" });
      await specPool[0].waitForError("DROP_EXHAUSTED", 2500);

      // fid_00 connects wallet W1 -> merges crate
      const kpW1 = createTestKeypair();
      const siws = await connectWithSiws(srv.wsUrl, kpW1, "t4_03_fid_00");
      w1Client = siws.client;
      w1Client.sendRaw({ t: "getInv" });
      const invMerged = await w1Client.waitForMsg<{ t: "invState"; crates: Record<string, number> }>("invState", 3000);
      assert.equal(invMerged.crates[ovDrop.drop.crateId], 1);

      // W1 buys key and opens StreamDrop crate
      const rar = ovDrop.drop.rarity;
      await payWithMockRpc(
        w1Client,
        kpW1,
        treasury.pubkey,
        mockRpc,
        (nonce) => keyBuyMemo(rar, nonce),
        RARITY_META[rar].keyLamports,
        (nonce, sig) => ({ t: "buyKey", rarity: rar, nonce, signature: sig }),
      );
      await w1Client.waitForMsg("invState", 3000);

      w1Client.sendRaw({ t: "openCrate", crateId: ovDrop.drop.crateId });
      const opened = await w1Client.waitForMsg<{
        t: "crateOpened";
        instance: { instanceId: string; itemId: string; serialNo: number; seasonId: string; origin: string; streamerTag: string | null };
      }>("crateOpened", 3000);
      assert.equal(opened.instance.serialNo, 1);
      assert.equal(opened.instance.seasonId, "S1");
      assert.equal(opened.instance.origin, "stream_drop");
      assert.equal(opened.instance.streamerTag, "STREAM1");

      // Equip and enter next match with Opponent B
      w1Client.sendRaw({ t: "equipLoot", instanceId: opened.instance.instanceId });
      await w1Client.waitForMsg("invState", 2500);

      w1Client.sendRaw({ t: "create", name: "W1Merged", animal: "bear", mode: "duo", bots: false, map: "moon_base" });
      const l2 = await w1Client.waitForMsg<{ t: "lobby"; code: string }>("lobby");
      opp.sendRaw({ t: "join", code: l2.code, name: "OppB", animal: "cat" });
      await opp.waitForMsg("lobby");
      opp.sendRaw({ t: "ready", on: true });
      await opp.waitForMsg("lobby");
      w1Client.sendRaw({ t: "start" });
      await w1Client.waitForMsg("start", 4000);

      const roster = await opp.waitForMsg<{
        t: "roster";
        entries: Array<{ name: string; equippedItem?: { itemId: string; serialNo?: number | null; streamerTag?: string | null; socket: string } | null }>;
      }>("roster", 4000);
      const w1Entry = roster.entries.find((e) => e.name === "W1Merged");
      assert.equal(w1Entry?.equippedItem?.itemId, opened.instance.itemId);
      assert.equal(w1Entry?.equippedItem?.serialNo, 1);
      assert.equal(w1Entry?.equippedItem?.streamerTag, "STREAM1");
      assert.ok(["head", "back", "orbit", "hand"].includes(w1Entry?.equippedItem?.socket ?? ""));
    } finally {
      await Promise.all(specPool.map((s) => s.close()));
      if (w1Client) await w1Client.close();
      await opp.close();
      await overlay.close();
      await host.close();
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T4-04",
    tier: 4,
    featureIds: [9, 11, 16, 17],
    title: "P2P Reselling Fixed-Price Flow (bb-market Devnet + Indexer + 3.5%/1.75% Affiliate Split + 300s Wash Cooldown)",
  },
  async () => {
    const shared = await loadModule("packages/shared/src/loot.ts");
    const splitSaleProceeds = requireExport<(g: number, a: boolean) => { sellerNet: number; platformFee: number; affiliateFee: number }>(shared, "splitSaleProceeds", "packages/shared/src/loot.ts");
    const marketBuyMemo = requireExport<(id: string, n: string) => string>(shared, "marketBuyMemo", "packages/shared/src/loot.ts");
    const split = splitSaleProceeds(200_000_000, true);
    assert.deepEqual(split, { sellerNet: 193_000_000, platformFee: 3_500_000, affiliateFee: 3_500_000 });
    assert.equal(split.sellerNet + split.platformFee + split.affiliateFee, 200_000_000);

    const progId = resolveBbMarketProgramId();
    const accInfo = await devnetRpc<{ value: { executable?: boolean } | null }>("getAccountInfo", [progId, { encoding: "base64" }]);
    assert.equal(accInfo.value?.executable, true, `bb-market ${progId} must be executable on Devnet`);

    await loadModule("apps/server/src/storage/marketstore.ts");
    await loadModule("apps/server/src/storage/creatorstore.ts");

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey, BB_MARKET_PROGRAM_ID: progId });
    const kpCreator = createTestKeypair();
    const kpSeller = createTestKeypair();
    const kpBuyer = createTestKeypair();
    const { client: creator } = await connectWithSiws(srv.wsUrl, kpCreator);
    const { client: seller } = await connectWithSiws(srv.wsUrl, kpSeller);
    const { client: buyer } = await connectWithSiws(srv.wsUrl, kpBuyer);
    try {
      creator.sendRaw({ t: "creatorRegisterCode", code: "STREAM1" });
      await creator.waitForMsg("creatorDashboard", 2500);
      buyer.sendRaw({ t: "creatorBindRef", code: "STREAM1" });

      const seeded = await seedLootItemInDb(srv.dbPath, `w:${kpSeller.pubkey}`, "staff_moon");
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
        [
          { to: kpSeller.pubkey, lamports: 193_000_000 },
          { to: kpCreator.pubkey, lamports: 3_500_000 },
        ],
        progId,
      );
      await buyer.waitForMsg((m) => m.t === "invState" && Array.isArray(m.items) && (m.items as Array<{ instanceId: string }>).some((i) => i.instanceId === seeded.instanceId), 4000);

      buyer.sendRaw({ t: "marketHistory", itemId: "staff_moon" });
      const hist = await buyer.waitForMsg<{ t: "marketHistory"; lastSale: number | null }>("marketHistory", 2500);
      assert.equal(hist.lastSale, 200_000_000);

      creator.sendRaw({ t: "creatorGetDashboard" });
      const dash = await creator.waitForMsg<{ t: "creatorDashboard"; balanceLamports: number; totalAffiliateLamports: number }>("creatorDashboard", 2500);
      assert.equal(dash.totalAffiliateLamports, 3_500_000);
      assert.equal(dash.balanceLamports, 0, "On-chain settled market_affiliate must NOT inflate server balanceLamports");

      // Immediate relist blocked by 300s anti-wash-trading cooldown
      buyer.sendRaw({ t: "marketList", instanceId: seeded.instanceId, kind: "fixed", priceLamports: 200_000_000 });
      const err = await buyer.waitForError(undefined, 2500);
      assert.ok(err.code === "LIST_FAILED" || err.code === "RESELL_COOLDOWN", `Unexpected cooldown error code: ${err.code}`);

      // Advance acquired_at past 300s and confirm relist succeeds
      const db = openSqlite(srv.dbPath);
      try {
        db.prepare("UPDATE player_nft_items SET acquired_at = ? WHERE instance_id = ?").run(Date.now() - 301_000, seeded.instanceId);
      } finally {
        db.close();
      }
      buyer.sendRaw({ t: "marketList", instanceId: seeded.instanceId, kind: "fixed", priceLamports: 200_000_000 });
      const mkt2 = await buyer.waitForMsg<{ t: "marketState"; listings: Array<{ instanceId: string }> }>("marketState", 3000);
      assert.ok(mkt2.listings.some((l) => l.instanceId === seeded.instanceId));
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
    id: "T4-05",
    tier: 4,
    featureIds: [10, 11],
    title: "Escrowed Auction with Outbid Refund, Anti-Snipe +60s/+600s Cap & Automated Settlement",
  },
  async () => {
    await loadModule("apps/server/src/storage/marketstore.ts");

    const srv = await spawnIsolatedServer();
    const kpSeller = createTestKeypair();
    const kpB1 = createTestKeypair();
    const kpB2 = createTestKeypair();
    const { client: seller } = await connectWithSiws(srv.wsUrl, kpSeller);
    const { client: b1 } = await connectWithSiws(srv.wsUrl, kpB1);
    const { client: b2 } = await connectWithSiws(srv.wsUrl, kpB2);
    try {
      const seeded = await seedLootItemInDb(srv.dbPath, `w:${kpSeller.pubkey}`, "sword_katana");
      seller.sendRaw({ t: "marketList", instanceId: seeded.instanceId, kind: "auction", priceLamports: 100_000_000, durationSec: 300 });
      const mkt1 = await seller.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; endsAt: number | null }> }>("marketState", 3000);
      const listing = mkt1.listings[0];
      assert.ok(listing && listing.endsAt);

      // B1 bids start_price 0.1 SOL
      b1.sendRaw({ t: "marketBid", listingId: listing.listingId, bidLamports: 100_000_000, bidderName: "B1" });
      await b1.waitForMsg("marketState", 2500);

      // Seller self-bid rejected
      seller.sendRaw({ t: "marketBid", listingId: listing.listingId, bidLamports: 120_000_000, bidderName: "Self" });
      await seller.waitForError("BID_FAILED", 2500);

      // B2 under-increment (< +5%) rejected
      b2.sendRaw({ t: "marketBid", listingId: listing.listingId, bidLamports: 104_000_000, bidderName: "Low" });
      await b2.waitForError("BID_FAILED", 2500);

      // B2 bids 0.11 SOL -> outbids B1 cleanly
      b2.sendRaw({ t: "marketBid", listingId: listing.listingId, bidLamports: 110_000_000, bidderName: "B2" });
      const mkt2 = await b2.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; highestBidLamports: number; highestBidderWallet: string | null }> }>("marketState", 2500);
      assert.equal(mkt2.listings[0].highestBidLamports, 110_000_000);
      assert.equal(mkt2.listings[0].highestBidderWallet, kpB2.pubkey);

      // Move ends_at inside 60s Anti-Snipe window -> B1 snipes 0.12 SOL -> extends +60s
      const snipeAt = Date.now() + 20_000;
      const db = openSqlite(srv.dbPath);
      try {
        db.prepare("UPDATE market_listings SET ends_at = ? WHERE listing_id = ?").run(snipeAt, listing.listingId);
      } finally {
        db.close();
      }
      b1.sendRaw({ t: "marketBid", listingId: listing.listingId, bidLamports: 120_000_000, bidderName: "B1Snipe" });
      const mkt3 = await b1.waitForMsg<{ t: "marketState"; listings: Array<{ endsAt: number | null; highestBidderWallet: string | null }> }>("marketState", 2500);
      assert.equal(mkt3.listings[0].highestBidderWallet, kpB1.pubkey);
      assert.ok((mkt3.listings[0].endsAt ?? 0) >= snipeAt + 55_000, "Anti-Snipe must extend endsAt by +60s");

      // Expire auction -> settle -> B1 receives item + market_trades logs 3.5% split
      const db2 = openSqlite(srv.dbPath);
      try {
        db2.prepare("UPDATE market_listings SET ends_at = ? WHERE listing_id = ?").run(Date.now() - 1000, listing.listingId);
      } finally {
        db2.close();
      }
      b1.sendRaw({ t: "getInv" });
      const b1Inv = await b1.waitForMsg<{ t: "invState"; items: Array<{ instanceId: string }> }>("invState", 3000);
      assert.ok(b1Inv.items.some((i) => i.instanceId === seeded.instanceId), "Winning bidder B1 must own settled auction item");

      b1.sendRaw({ t: "marketHistory", itemId: "sword_katana" });
      const hist = await b1.waitForMsg<{
        t: "marketHistory";
        lastSale: number | null;
        history: Array<{ priceLamports: number; sellerNet: number; platformFee: number; affiliateFee: number }>;
      }>("marketHistory", 2500);
      assert.equal(hist.lastSale, 120_000_000);
      const tr = hist.history[0];
      assert.equal(tr.sellerNet + tr.platformFee + tr.affiliateFee, 120_000_000);
    } finally {
      await seller.close();
      await b1.close();
      await b2.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T4-06",
    tier: 4,
    featureIds: [10, 11, 17],
    title: "Direct Offer Negotiation on Unlisted Collectible Item (#001/50 NFT -> Cancel Offer -> Accept Offer + 1.75% Affiliate)",
  },
  async () => {
    await loadModule("apps/server/src/storage/marketstore.ts");
    await loadModule("apps/server/src/storage/creatorstore.ts");

    const srv = await spawnIsolatedServer();
    const kpCreator = createTestKeypair();
    const kpHolder = createTestKeypair();
    const kpBuyer = createTestKeypair();
    const { client: creator } = await connectWithSiws(srv.wsUrl, kpCreator);
    const { client: holder } = await connectWithSiws(srv.wsUrl, kpHolder);
    const { client: buyer } = await connectWithSiws(srv.wsUrl, kpBuyer);
    try {
      creator.sendRaw({ t: "creatorRegisterCode", code: "OFFER_VIP" });
      await creator.waitForMsg("creatorDashboard", 2500);
      buyer.sendRaw({ t: "creatorBindRef", code: "OFFER_VIP" });

      const nft = await seedLootItemInDb(srv.dbPath, `w:${kpHolder.pubkey}`, "nft_classic_1");
      assert.equal(nft.serialNo, 1);
      assert.equal(nft.maxSupply, 50);

      // 1st offer 0.5 SOL -> cancel
      buyer.sendRaw({ t: "marketOffer", instanceId: nft.instanceId, amountLamports: 500_000_000 });
      const off1List = await buyer.waitForMsg<{ t: "marketOffers"; offers: Array<{ offerId: string; amountLamports: number }> }>("marketOffers", 2500);
      const off1 = off1List.offers.find((o) => o.amountLamports === 500_000_000)!;
      assert.ok(off1);

      buyer.sendRaw({ t: "marketCancelOffer", offerId: off1.offerId });
      const afterCancel = await buyer.waitForMsg<{ t: "marketOffers"; offers: Array<{ offerId: string }> }>("marketOffers", 2500);
      assert.equal(afterCancel.offers.some((o) => o.offerId === off1.offerId), false);

      // 2nd offer 0.6 SOL -> holder accepts
      buyer.sendRaw({ t: "marketOffer", instanceId: nft.instanceId, amountLamports: 600_000_000 });
      const holderOffers = await holder.waitForMsg<{ t: "marketOffers"; offers: Array<{ offerId: string; amountLamports: number }> }>("marketOffers", 2500);
      const off2 = holderOffers.offers.find((o) => o.amountLamports === 600_000_000)!;
      assert.ok(off2);

      holder.sendRaw({ t: "marketAcceptOffer", offerId: off2.offerId });
      const buyerInv = await buyer.waitForMsg<{
        t: "invState";
        items: Array<{ instanceId: string; serialNo?: number | null; maxSupply?: number | null }>;
      }>((m) => m.t === "invState" && Array.isArray(m.items) && m.items.some((i) => i.instanceId === nft.instanceId), 3000);
      const acquired = buyerInv.items.find((i) => i.instanceId === nft.instanceId)!;
      assert.equal(acquired.serialNo, 1);
      assert.equal(acquired.maxSupply, 50);

      buyer.sendRaw({ t: "marketHistory", itemId: "nft_classic_1" });
      const hist = await buyer.waitForMsg<{
        t: "marketHistory";
        lastSale: number | null;
        history: Array<{ priceLamports: number; sellerNet: number; platformFee: number; affiliateFee: number }>;
      }>("marketHistory", 2500);
      assert.equal(hist.lastSale, 600_000_000);
      assert.equal(hist.history[0].sellerNet, 579_000_000);
      assert.equal(hist.history[0].platformFee, 10_500_000);
      assert.equal(hist.history[0].affiliateFee, 10_500_000);

      creator.sendRaw({ t: "creatorGetDashboard" });
      const dash = await creator.waitForMsg<{ t: "creatorDashboard"; totalAffiliateLamports: number }>("creatorDashboard", 2500);
      assert.equal(dash.totalAffiliateLamports, 10_500_000);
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
    id: "T4-07",
    tier: 4,
    featureIds: [16, 17],
    title: "Creator Affiliate Funnel, Self-Referral Block, Donate Isolation & Concurrent creatorWithdraw Race",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    await loadModule("apps/server/src/chain/payout.ts");

    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const constMod = await loadModule("packages/shared/src/constants.ts");
    const keyBuyMemo = requireExport<(r: string, n: string) => string>(lootMod, "keyBuyMemo", "packages/shared/src/loot.ts");
    const donateMemo = requireExport<(mId: string, p: string, n: string) => string>(constMod, "donateMemo", "packages/shared/src/constants.ts");

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey });
    const kpCreator = createTestKeypair();
    const kpViewer = createTestKeypair();
    const { client: creator } = await connectWithSiws(srv.wsUrl, kpCreator);
    const { client: viewer } = await connectWithSiws(srv.wsUrl, kpViewer);
    try {
      creator.sendRaw({ t: "creatorRegisterCode", code: "MYCODE" });
      await creator.waitForMsg("creatorDashboard", 2500);

      // Self-referral attempt
      creator.sendRaw({ t: "creatorBindRef", code: "MYCODE" });
      await payWithMockRpc(
        creator,
        kpCreator,
        treasury.pubkey,
        mockRpc,
        (nonce) => keyBuyMemo("legendary", nonce),
        100_000_000,
        (nonce, sig) => ({ t: "buyKey", rarity: "legendary", nonce, signature: sig }),
      );
      await creator.waitForMsg("invState", 3000);

      creator.sendRaw({ t: "creatorGetDashboard" });
      const dashAfterSelf = await creator.waitForMsg<{ t: "creatorDashboard"; balanceLamports: number; totalAffiliateLamports: number }>("creatorDashboard", 2500);
      assert.equal(dashAfterSelf.balanceLamports, 0, "Self-referral must credit 0");
      assert.equal(dashAfterSelf.totalAffiliateLamports, 0);

      // Viewer binds MYCODE and buys 6 legendary keys (0.6 SOL -> 1.75% = 10_500_000)
      viewer.sendRaw({ t: "creatorBindRef", code: "MYCODE" });
      for (let i = 0; i < 6; i++) {
        await payWithMockRpc(
          viewer,
          kpViewer,
          treasury.pubkey,
          mockRpc,
          (nonce) => keyBuyMemo("legendary", nonce),
          100_000_000,
          (nonce, sig) => ({ t: "buyKey", rarity: "legendary", nonce, signature: sig }),
        );
        await viewer.waitForMsg("invState", 3000);
      }

      // Host creates match & viewer sends 0.05 SOL on-chain donation (70% = 35_000_000 direct to creator)
      creator.sendRaw({ t: "create", name: "@MyCreator", animal: "bear", mode: "duo", bots: false, map: "moon_base", room: { visibility: "public" } });
      const lobby = await creator.waitForMsg<{ t: "lobby"; code: string }>("lobby");
      creator.sendRaw({ t: "start" });
      await creator.waitForMsg("start", 4000);

      viewer.sendRaw({ t: "spectate", code: lobby.code });
      const donCfg = await viewer.waitForMsg<{ t: "donateCfg"; matchId: string }>("donateCfg", 3000);
      await payWithMockRpc(
        viewer,
        kpViewer,
        treasury.pubkey,
        mockRpc,
        (nonce) => donateMemo(donCfg.matchId, "now", nonce),
        15_000_000,
        (nonce, sig) => ({ t: "donate", pack: "now", nonce, signature: sig }),
        [{ to: kpCreator.pubkey, lamports: 35_000_000 }],
      );
      await viewer.waitForMsg("donated", 3000);

      creator.sendRaw({ t: "creatorGetDashboard" });
      const dash = await creator.waitForMsg<{
        t: "creatorDashboard";
        balanceLamports: number;
        totalDonateLamports: number;
        totalAffiliateLamports: number;
      }>("creatorDashboard", 2500);
      assert.equal(dash.totalAffiliateLamports, 10_500_000);
      assert.equal(dash.totalDonateLamports, 35_000_000);
      assert.equal(dash.balanceLamports, 10_500_000, "On-chain donate must NOT be withdrawable from SERVER_KEYPAIR");

      // Concurrent creatorWithdraw race: 2 parallel clients for same creator
      const { client: creator2 } = await connectWithSiws(srv.wsUrl, kpCreator);
      try {
        creator.sendRaw({ t: "creatorWithdraw", amountLamports: 10_500_000 });
        creator2.sendRaw({ t: "creatorWithdraw", amountLamports: 10_500_000 });
        const [r1, r2] = await Promise.all([
          creator.waitForMsg((m) => m.t === "creatorWithdrawn" || m.t === "error", 5000),
          creator2.waitForMsg((m) => m.t === "creatorWithdrawn" || m.t === "error", 5000),
        ]);
        const wins = [r1, r2].filter((r) => r.t === "creatorWithdrawn");
        assert.ok(wins.length <= 1, "Concurrent creatorWithdraw must never succeed twice");
        if (wins.length === 1) {
          const loser = [r1, r2].find((r) => r.t === "error");
          assert.equal(loser?.code, "INSUFFICIENT_BALANCE");
          assert.ok(String(wins[0].explorerUrl ?? "").includes("cluster=devnet"));
          creator.sendRaw({ t: "creatorGetDashboard" });
          const finalDash = await creator.waitForMsg<{ t: "creatorDashboard"; balanceLamports: number }>("creatorDashboard", 2500);
          assert.equal(finalDash.balanceLamports, 0);
        }
      } finally {
        await creator2.close();
      }
    } finally {
      await viewer.close();
      await creator.close();
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T4-08",
    tier: 4,
    featureIds: [12, 15, 18],
    title: "Mid-Match Tryhard StreamerPolicy Intervention (Safe Mode + Event Toggle + TTS Mute < 300ms)",
  },
  async () => {
    await loadModule("apps/server/src/stream/director.ts");
    await loadModule("apps/server/src/storage/creatorstore.ts");

    const srv = await spawnIsolatedServer();
    const kp = createTestKeypair();
    const { client: streamer } = await connectWithSiws(srv.wsUrl, kp);
    const overlay = await WsClient.connect(srv.wsUrl);
    try {
      await overlay.waitForMsg("welcome");
      streamer.sendRaw({ t: "creatorRegisterCode", code: "CLUTCH" });
      await streamer.waitForMsg("creatorDashboard", 2500);

      streamer.sendRaw({ t: "create", name: "@ClutchHost", animal: "bear", mode: "duo", bots: false, map: "moon_base", room: { durationSec: 120 } });
      await streamer.waitForMsg("lobby");
      streamer.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
      const ovKey = await streamer.waitForMsg<{ t: "overlayKey"; code: string; key: string }>("overlayKey");
      overlay.sendRaw({ t: "overlaySub", code: ovKey.code, key: ovKey.key });
      await overlay.waitForMsg("hype", 2500);
      streamer.sendRaw({ t: "start" });
      await streamer.waitForMsg("start", 4000);

      const t0 = Date.now();
      streamer.sendRaw({
        t: "creatorUpdatePolicy",
        policy: {
          paused: false,
          safeLast30s: true,
          disabledEvents: ["quake"],
          minAlertUsd: 1,
          dropHypeThreshold: 100,
          ttsEnabled: false,
        },
      });
      const dash = await streamer.waitForMsg<{ t: "creatorDashboard"; policy: { ttsEnabled: boolean; safeLast30s: boolean } }>("creatorDashboard", 2500);
      assert.ok(Date.now() - t0 < 300, "Policy update exceeded 300ms");
      assert.equal(dash.policy.ttsEnabled, false);
      assert.equal(dash.policy.safeLast30s, true);

      const ovPol = await overlay.waitForMsg<{ t: "streamerPolicy"; policy: { ttsEnabled: boolean } }>("streamerPolicy", 2500);
      assert.equal(ovPol.policy.ttsEnabled, false);

      // Disabled quake blocked
      streamer.drain();
      streamer.sendRaw({ t: "streamTestTrigger", platform: "twitch", action: "trigger_event", preferredEvent: "quake", senderName: "QuakeGuy", valueUsdEst: 2 });
      await assert.rejects(() => streamer.waitForMsg((m) => m.t === "crowdEvent" && m.option === "quake", 600));

      // Non-disabled big_head succeeds
      streamer.sendRaw({ t: "streamTestTrigger", platform: "twitch", action: "trigger_event", preferredEvent: "big_head", senderName: "HeadGuy", valueUsdEst: 2 });
      const okEv = await streamer.waitForMsg<{ t: "crowdEvent"; option: string }>((m) => m.t === "crowdEvent" && m.option === "big_head", 2500);
      assert.equal(okEv.option, "big_head");

      // Safe Mode pause blocks chaos firing until unpaused
      streamer.sendRaw({
        t: "creatorUpdatePolicy",
        policy: { paused: true, safeLast30s: true, disabledEvents: ["quake"], minAlertUsd: 1, dropHypeThreshold: 100, ttsEnabled: false },
      });
      await streamer.waitForMsg("creatorDashboard", 2500);
      streamer.drain();
      streamer.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "trigger_event", preferredEvent: "wind", senderName: "WindGuy", valueUsdEst: 2 });
      await assert.rejects(() => streamer.waitForMsg((m) => m.t === "crowdEvent" && m.option === "wind", 600));
    } finally {
      await overlay.close();
      await streamer.close();
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T4-09",
    tier: 4,
    featureIds: [13, 14, 15, 18],
    title: "Multi-Platform Top 3 VIP Donors Leaderboard & In-Match VIP Badges",
  },
  async () => {
    await loadModule("apps/server/src/stream/tiktok.ts");
    await loadModule("apps/server/src/stream/twitch.ts");
    await loadModule("apps/server/src/storage/creatorstore.ts");

    const kitSrc = readFileSync(join(REPO_ROOT, "apps/web/src/engine/scene-kit.ts"), "utf8");
    const sceneSrc = readFileSync(join(REPO_ROOT, "apps/web/src/engine/scene.ts"), "utf8");
    assert.ok(kitSrc.includes("vipRank") || sceneSrc.includes("vipRank"), "Client 3D view must render vipRank VIP badges");

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey });
    const kpHost = createTestKeypair();
    const kpD3 = createTestKeypair();
    const kpD4 = createTestKeypair();
    const { client: host } = await connectWithSiws(srv.wsUrl, kpHost);
    const { client: d3Spec } = await connectWithSiws(srv.wsUrl, kpD3);
    const overlay = await WsClient.connect(srv.wsUrl);
    try {
      await overlay.waitForMsg("welcome");
      host.sendRaw({ t: "create", name: "@VipLeaderHost", animal: "bear", mode: "duo", bots: false, map: "moon_base" });
      const lobby = await host.waitForMsg<{ t: "lobby"; code: string }>("lobby");
      host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
      const ovKey = await host.waitForMsg<{ t: "overlayKey"; code: string; key: string }>("overlayKey");
      overlay.sendRaw({ t: "overlaySub", code: ovKey.code, key: ovKey.key });
      await overlay.waitForMsg("hype", 2500);
      host.sendRaw({ t: "start" });
      await host.waitForMsg("start", 4000);

      d3Spec.sendRaw({ t: "spectate", code: lobby.code });
      const donCfg = await d3Spec.waitForMsg<{ t: "donateCfg"; matchId: string }>("donateCfg", 2500);

      host.sendRaw({ t: "streamTestTrigger", platform: "twitch", action: "cheer_burst", senderName: "Donor1_TW", valueUsdEst: 50 });
      host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "cheer_burst", senderName: "Donor2_TT", valueUsdEst: 30 });
      host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "cheer_burst", senderName: "Donor4_Small", valueUsdEst: 5 });

      const constMod = await loadModule("packages/shared/src/constants.ts");
      const donateMemo = requireExport<(m: string, p: string, n: string) => string>(constMod, "donateMemo", "packages/shared/src/constants.ts");
      await payWithMockRpc(
        d3Spec,
        kpD3,
        treasury.pubkey,
        mockRpc,
        (nonce) => donateMemo(donCfg.matchId, "now", nonce),
        100_000_000, // 0.1 SOL >= $15
        (nonce, sig) => ({ t: "donate", pack: "now", nonce, signature: sig }),
      );

      const top = await overlay.waitForMsg<{
        t: "topDonors";
        list: Array<{ name: string; totalUsd: number }>;
      }>((m) => m.t === "topDonors" && Array.isArray(m.list) && m.list.length === 3, 3500);
      assert.equal(top.list.length, 3);
      assert.equal(top.list[0].name, "Donor1_TW");
      assert.equal(top.list[1].name, "Donor2_TT");
      assert.equal(top.list.some((x) => x.name === "Donor4_Small"), false);

      // Next room: D3 (VIP #3) and D4 (non-VIP) join
      await host.close();
      await d3Spec.close();
      const { client: host2 } = await connectWithSiws(srv.wsUrl, kpHost);
      const { client: pD3 } = await connectWithSiws(srv.wsUrl, kpD3);
      const { client: pD4 } = await connectWithSiws(srv.wsUrl, kpD4);
      try {
        host2.sendRaw({ t: "create", name: "@VipLeaderHost", animal: "bear", mode: "duo", bots: false, map: "moon_base" });
        const l2 = await host2.waitForMsg<{ t: "lobby"; code: string }>("lobby");
        pD3.sendRaw({ t: "join", code: l2.code, name: "D3_Player", animal: "cat" });
        pD4.sendRaw({ t: "join", code: l2.code, name: "D4_Player", animal: "rabbit" });
        await pD3.waitForMsg("lobby");
        await pD4.waitForMsg("lobby");
        pD3.sendRaw({ t: "ready", on: true });
        pD4.sendRaw({ t: "ready", on: true });
        await pD4.waitForMsg("lobby");
        host2.sendRaw({ t: "start" });
        await host2.waitForMsg("start", 4000);

        const roster = await host2.waitForMsg<{
          t: "roster";
          entries: Array<{ name: string; vipRank?: number }>;
        }>("roster", 4000);
        assert.equal(roster.entries.find((e) => e.name === "D3_Player")?.vipRank, 3);
        assert.equal(roster.entries.find((e) => e.name === "D4_Player")?.vipRank, undefined);
      } finally {
        await host2.close();
        await pD3.close();
        await pD4.close();
      }
    } finally {
      await overlay.close();
      if (d3Spec.isOpen) await d3Spec.close();
      if (host.isOpen) await host.close();
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T4-10",
    tier: 4,
    featureIds: [6, 9, 11],
    title: "End-to-End Scarcity & Secondary Market Discovery Cycle (Cap 50 Mint -> Fixed + Auction Trades -> Floor/LastSale/Sparkline)",
  },
  async () => {
    await loadModule("apps/server/src/storage/marketstore.ts");
    const mktUiSrc = readFileSync(join(REPO_ROOT, "apps/web/src/ui/screens/MarketScreen.ts"), "utf8");
    const invUiSrc = readFileSync(join(REPO_ROOT, "apps/web/src/ui/screens/InventoryScreen.ts"), "utf8");
    assert.ok(invUiSrc.includes("Serial #"), "InventoryScreen must display Serial #NNN/50");
    assert.ok(mktUiSrc.includes("<svg") || mktUiSrc.includes("sparkline"), "MarketScreen v2 must render price sparkline SVG");

    const shared = await loadModule("packages/shared/src/loot.ts");
    const marketBuyMemo = requireExport<(id: string, n: string) => string>(shared, "marketBuyMemo", "packages/shared/src/loot.ts");

    const treasury = createTestKeypair();
    const mockRpc = await startMockSolanaRpc();
    const srv = await spawnIsolatedServer({ SOLANA_RPC: mockRpc.url, TREASURY_PUBKEY: treasury.pubkey });
    const kpP1 = createTestKeypair();
    const kpP2 = createTestKeypair();
    const kpP3 = createTestKeypair();
    const { client: p1 } = await connectWithSiws(srv.wsUrl, kpP1);
    const { client: p2 } = await connectWithSiws(srv.wsUrl, kpP2);
    const { client: p3 } = await connectWithSiws(srv.wsUrl, kpP3);
    try {
      // Test concurrent serial allocation & cap 50 enforcement on nft_classic_1
      const item1 = await seedLootItemInDb(srv.dbPath, `w:${kpP1.pubkey}`, "nft_classic_1");
      const item2 = await seedLootItemInDb(srv.dbPath, `w:${kpP2.pubkey}`, "nft_classic_1");
      assert.equal(item1.serialNo, 1);
      assert.equal(item2.serialNo, 2);
      assert.equal(item1.maxSupply, 50);

      // Fill remaining 3..50 concurrently in isolated script & assert #51 throws SUPPLY_EXHAUSTED
      await runIsolatedServerScript(
        srv.dbPath,
        `
        import assert from "node:assert/strict";
        import { grantLootItem } from "./src/storage/lootstore.ts";
        const serials = [];
        for (let i = 3; i <= 50; i++) {
          const it = grantLootItem("w:CapFiller", "nft_classic_1", "crate");
          serials.push(it.serialNo);
        }
        assert.deepEqual(serials, Array.from({ length: 48 }, (_, i) => i + 3));
        assert.throws(() => grantLootItem("w:CapFiller", "nft_classic_1", "crate"), /SUPPLY_EXHAUSTED/);
        `,
      );

      // P1 lists #001/50 fixed (0.2 SOL); P2 lists #002/50 auction (0.15 SOL)
      p1.sendRaw({ t: "marketList", instanceId: item1.instanceId, kind: "fixed", priceLamports: 200_000_000 });
      await p1.waitForMsg("marketState", 3000);

      p2.sendRaw({ t: "marketList", instanceId: item2.instanceId, kind: "auction", priceLamports: 150_000_000, durationSec: 300 });
      const mkt = await p2.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; instanceId: string; kind: string }> }>("marketState", 3000);
      const fixListing = mkt.listings.find((l) => l.instanceId === item1.instanceId)!;
      const aucListing = mkt.listings.find((l) => l.instanceId === item2.instanceId)!;
      assert.ok(fixListing && aucListing);

      // P3 buys #001/50 fixed
      await payWithMockRpc(
        p3,
        kpP3,
        treasury.pubkey,
        mockRpc,
        (nonce) => marketBuyMemo(fixListing.listingId, nonce),
        200_000_000,
        (nonce, sig) => ({ t: "marketBuy", listingId: fixListing.listingId, nonce, signature: sig }),
      );
      await p3.waitForMsg((m) => m.t === "invState" && Array.isArray(m.items) && (m.items as Array<{ instanceId: string }>).some((i) => i.instanceId === item1.instanceId), 4000);

      // P3 bids and wins #002/50 auction
      p3.sendRaw({ t: "marketBid", listingId: aucListing.listingId, bidLamports: 160_000_000, bidderName: "P3Winner" });
      await p3.waitForMsg("marketState", 2500);
      const db = openSqlite(srv.dbPath);
      try {
        db.prepare("UPDATE market_listings SET ends_at = ? WHERE listing_id = ?").run(Date.now() - 1000, aucListing.listingId);
      } finally {
        db.close();
      }
      p3.sendRaw({ t: "getInv" });
      const p3Inv = await p3.waitForMsg<{ t: "invState"; items: Array<{ instanceId: string }> }>("invState", 3000);
      assert.ok(p3Inv.items.some((i) => i.instanceId === item2.instanceId), "P3 must win #002/50 auction");

      // Price discovery check
      p3.sendRaw({ t: "marketHistory", itemId: "nft_classic_1" });
      const hist = await p3.waitForMsg<{
        t: "marketHistory";
        floorPrice: number | null;
        lastSale: number | null;
        history: Array<{ priceLamports: number; sellerNet: number; platformFee: number; affiliateFee: number }>;
      }>("marketHistory", 2500);
      assert.equal(hist.history.length, 2);
      assert.equal(hist.lastSale, 160_000_000);
      for (const h of hist.history) {
        assert.equal(h.sellerNet + h.platformFee + h.affiliateFee, h.priceLamports);
      }
    } finally {
      await p1.close();
      await p2.close();
      await p3.close();
      await srv.close();
      await mockRpc.close();
    }
  },
);

await runRegisteredCases("tier4-scenarios");
