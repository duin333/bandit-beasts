import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { Keypair, PublicKey } from "@solana/web3.js";
import bs58 from "bs58";
import { WebSocketServer } from "ws";
import {
  REPO_ROOT,
  SERVER_DIR,
  WEB_DIR,
  WsClient,
  connectWithSiws,
  createTestKeypair,
  devnetRpc,
  e2eCase,
  execWsl,
  httpJson,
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
// Shared Helpers (Typecheck-Safe, Bounded Timeouts, Strict Cleanup)
// ============================================================================

const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
const BPF_LOADERS = new Set([
  "BPFLoaderUpgradeab1e11111111111111111111111",
  "BPFLoader2111111111111111111111111111111111",
]);

function toWslPath(winPath: string): string {
  const norm = winPath.replace(/\\/g, "/");
  const m = norm.match(/^([A-Za-z]):\/(.*)$/);
  if (!m) return norm;
  return `/mnt/${m[1].toLowerCase()}/${m[2]}`;
}

function fakeSig(seed = 1): string {
  const buf = randomBytes(64);
  buf[0] = seed & 0xff;
  return bs58.encode(buf);
}

function makeParsedTransferTx(opts: {
  from: string;
  memo: string;
  transfers: Array<{ to: string; lamports: number }>;
}) {
  return {
    slot: 123456,
    blockTime: Math.floor(Date.now() / 1000),
    meta: { err: null },
    transaction: {
      message: {
        instructions: [
          ...opts.transfers.map((tr) => ({
            program: "system",
            programId: "11111111111111111111111111111111",
            parsed: {
              type: "transfer",
              info: {
                source: opts.from,
                destination: tr.to,
                lamports: tr.lamports,
              },
            },
          })),
          {
            program: "spl-memo",
            programId: MEMO_PROGRAM_ID,
            parsed: opts.memo,
          },
        ],
      },
    },
  };
}

interface MockRpcHandle {
  url: string;
  registerTx: (sig: string, tx: unknown) => void;
  setBalance: (pubkey: string, lamports: number) => void;
  sentTxs: string[];
  close: () => Promise<void>;
}

async function startMockSolanaRpc(): Promise<MockRpcHandle> {
  const txs = new Map<string, unknown>();
  const balances = new Map<string, number>();
  const sentTxs: string[] = [];
  const dummyBlockhash = bs58.encode(randomBytes(32));

  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      let body: { id?: unknown; method?: string; params?: unknown[] } = {};
      try {
        body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as typeof body;
      } catch {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
        return;
      }

      const method = body.method ?? "";
      const params = body.params ?? [];
      let result: unknown = null;

      if (method === "getTransaction") {
        const sig = String(params[0] ?? "");
        result = txs.get(sig) ?? null;
      } else if (method === "getLatestBlockhash") {
        result = { context: { slot: 123456 }, value: { blockhash: dummyBlockhash, lastValidBlockHeight: 999999 } };
      } else if (method === "getFeeForMessage") {
        result = { context: { slot: 123456 }, value: 5000 };
      } else if (method === "sendTransaction") {
        const sig = fakeSig(sentTxs.length + 1);
        sentTxs.push(sig);
        txs.set(sig, {
          slot: 123457,
          blockTime: Math.floor(Date.now() / 1000),
          meta: { err: null },
          transaction: { message: { instructions: [] } },
        });
        result = sig;
      } else if (method === "getSignatureStatuses") {
        const sigs = Array.isArray(params[0]) ? (params[0] as string[]) : [];
        result = {
          context: { slot: 123457 },
          value: sigs.map((s) =>
            txs.has(s)
              ? { slot: 123457, confirmations: 1, err: null, confirmationStatus: "confirmed" }
              : null,
          ),
        };
      } else if (method === "getBalance") {
        const pk = String(params[0] ?? "");
        result = { context: { slot: 123457 }, value: balances.get(pk) ?? 5_000_000_000 };
      } else if (method === "getAccountInfo") {
        result = { context: { slot: 123457 }, value: null };
      }

      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id ?? 1, result }));
    });
  });

  await new Promise<void>((res, rej) => {
    server.once("error", rej);
    server.listen(0, "127.0.0.1", () => res());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string", "Failed to bind mock Solana RPC port");

  return {
    url: `http://127.0.0.1:${addr.port}`,
    registerTx: (sig, tx) => txs.set(sig, tx),
    setBalance: (pk, lamports) => balances.set(pk, lamports),
    sentTxs,
    close: () => new Promise<void>((res) => server.close(() => res())),
  };
}

function makeSolanaKeypairEnv(): { pubkey: string; secretJson: string } {
  const kp = Keypair.generate();
  return {
    pubkey: kp.publicKey.toBase58(),
    secretJson: JSON.stringify(Array.from(kp.secretKey)),
  };
}

// ---------- Anchor / `bb-market` Fast Existence & Memoized Test Runner ----------

const BB_MARKET_DIR = join(REPO_ROOT, "programs", "bb-market");

function assertBbMarketExists(): { libRs: string; idl: Record<string, unknown> | null; testText: string } {
  assert.ok(existsSync(BB_MARKET_DIR), `Missing Anchor program directory: programs/bb-market`);
  const libCandidates = [
    join(BB_MARKET_DIR, "src", "lib.rs"),
    join(BB_MARKET_DIR, "programs", "bb-market", "src", "lib.rs"),
  ];
  const libPath = libCandidates.find((p) => existsSync(p));
  assert.ok(libPath, `Missing Rust source in programs/bb-market (checked ${libCandidates.join(", ")})`);
  const libRs = readFileSync(libPath, "utf8");

  const idlCandidates = [
    join(REPO_ROOT, "programs", "target", "idl", "bb_market.json"),
    join(BB_MARKET_DIR, "target", "idl", "bb_market.json"),
    join(REPO_ROOT, "target", "idl", "bb_market.json"),
  ];
  const idlPath = idlCandidates.find((p) => existsSync(p));
  const idl = idlPath ? (JSON.parse(readFileSync(idlPath, "utf8")) as Record<string, unknown>) : null;

  const testCandidates = [
    join(BB_MARKET_DIR, "tests", "bb-market.ts"),
    join(REPO_ROOT, "tests", "bb-market.ts"),
    join(REPO_ROOT, "programs", "tests", "bb-market.ts"),
  ];
  const testPath = testCandidates.find((p) => existsSync(p));
  const testText = testPath ? readFileSync(testPath, "utf8") : "";

  return { libRs, idl, testText };
}

function snakeToCamel(name: string): string {
  return name.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function assertProgramHasInstruction(
  artifacts: { libRs: string; idl: Record<string, unknown> | null },
  snakeName: string,
): void {
  const camelName = snakeToCamel(snakeName);
  const inRust = new RegExp(`fn\\s+${snakeName}\\s*\\(`).test(artifacts.libRs);
  let inIdl = false;
  if (artifacts.idl && Array.isArray(artifacts.idl.instructions)) {
    inIdl = (artifacts.idl.instructions as Array<{ name?: string }>).some(
      (ix) => ix.name === snakeName || ix.name === camelName,
    );
  }
  assert.ok(
    inRust || inIdl,
    `bb-market missing instruction "${snakeName}" (checked src/lib.rs and IDL)`,
  );
}

let cachedAnchorPromise: Promise<{ code: number; stdout: string; stderr: string }> | null = null;

async function runBbMarketAnchorTestOnce(): Promise<{ code: number; stdout: string; stderr: string }> {
  assertBbMarketExists();
  if (!cachedAnchorPromise) {
    cachedAnchorPromise = (async () => {
      const anchorTomlDir = existsSync(join(BB_MARKET_DIR, "Anchor.toml"))
        ? BB_MARKET_DIR
        : existsSync(join(REPO_ROOT, "Anchor.toml"))
          ? REPO_ROOT
          : null;
      assert.ok(anchorTomlDir, "Missing Anchor.toml for programs/bb-market");

      const probe = await execWsl(
        'export PATH="$HOME/.local/share/solana/install/active_release/bin:$HOME/.avm/bin:$HOME/.cargo/bin:$PATH"; command -v anchor',
        15_000,
      );
      assert.equal(
        probe.code,
        0,
        `Anchor CLI not available in WSL (skipping slow avm install): ${probe.stderr || probe.stdout}`,
      );

      const wslDir = toWslPath(anchorTomlDir);
      const res = await execWsl(
        `export PATH="$HOME/.local/share/solana/install/active_release/bin:$HOME/.avm/bin:$HOME/.cargo/bin:$PATH"; cd "${wslDir}" && anchor test`,
        90_000,
      );
      assert.equal(
        res.code,
        0,
        `anchor test failed (exit=${res.code}):\n${res.stdout.slice(-1500)}\n${res.stderr.slice(-1500)}`,
      );
      return res;
    })();
  }
  return await cachedAnchorPromise;
}

let cachedWebBuildPromise: Promise<{ code: number; stdout: string; stderr: string }> | null = null;

async function runWebBuildOnce(): Promise<{ code: number; stdout: string; stderr: string }> {
  if (!cachedWebBuildPromise) {
    cachedWebBuildPromise = (async () => {
      const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
      const res = await runCli(npmCmd, ["--workspace=@bb/web", "run", "build"], {
        cwd: REPO_ROOT,
        timeoutMs: 45_000,
      });
      assert.equal(
        res.code,
        0,
        `npm --workspace=@bb/web run build failed (exit=${res.code}):\n${res.stderr || res.stdout}`,
      );
      return res;
    })();
  }
  return await cachedWebBuildPromise;
}

async function resolveBbMarketProgramId(): Promise<string> {
  if (process.env.BB_MARKET_PROGRAM_ID && !/^1{32,}$/.test(process.env.BB_MARKET_PROGRAM_ID)) {
    return process.env.BB_MARKET_PROGRAM_ID.trim();
  }
  try {
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const pid = lootMod.BB_MARKET_PROGRAM_ID;
    if (typeof pid === "string" && pid.length >= 32 && !/^1{32,}$/.test(pid)) {
      return pid;
    }
  } catch {
    /* ignore */
  }
  const envPath = join(REPO_ROOT, ".env");
  if (existsSync(envPath)) {
    const m = readFileSync(envPath, "utf8").match(/^BB_MARKET_PROGRAM_ID\s*=\s*([1-9A-HJ-NP-Za-km-z]{32,44})/m);
    if (m && !/^1{32,}$/.test(m[1])) return m[1];
  }
  for (const tomlPath of [join(REPO_ROOT, "Anchor.toml"), join(BB_MARKET_DIR, "Anchor.toml")]) {
    if (existsSync(tomlPath)) {
      const txt = readFileSync(tomlPath, "utf8");
      const m = txt.match(/bb_market\s*=\s*"([1-9A-HJ-NP-Za-km-z]{32,44})"/);
      if (m && !/^1{32,}$/.test(m[1])) return m[1];
    }
  }
  const libPath = join(BB_MARKET_DIR, "src", "lib.rs");
  if (existsSync(libPath)) {
    const m = readFileSync(libPath, "utf8").match(/declare_id!\("([1-9A-HJ-NP-Za-km-z]{32,44})"\)/);
    if (m && !/^1{32,}$/.test(m[1])) return m[1];
  }
  assert.fail("BB_MARKET_PROGRAM_ID is not configured or deployed (missing from env, Anchor.toml, loot.ts, and lib.rs)");
}

async function hostCreateAndStart(
  wsUrl: string,
  opts?: { keypair?: TestKeypair; donatePct?: number; map?: string },
): Promise<{ client: WsClient; pubkey: string; token: string; code: string }> {
  const { client, pubkey, token } = await connectWithSiws(wsUrl, opts?.keypair);
  try {
    client.sendRaw({
      t: "create",
      name: "HostStreamer",
      animal: "bear",
      mode: "squad",
      bots: true,
      map: opts?.map ?? "moon_base",
      room: { visibility: "public", durationSec: 600 },
    });
    const lobby = await client.waitForMsg<{ t: "lobby"; code: string }>("lobby");
    if (opts?.donatePct !== undefined) {
      client.sendRaw({ t: "setRoom", patch: { donate: true, donatePct: opts.donatePct } });
    }
    client.sendRaw({ t: "start" });
    await client.waitForMsg("start", 8000);
    return { client, pubkey, token, code: lobby.code };
  } catch (err) {
    await client.close();
    throw err;
  }
}

async function connectOverlayForRoom(wsUrl: string, host: WsClient): Promise<{ overlay: WsClient; code: string; key: string }> {
  host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
  const link = await host.waitForMsg<{ t: "overlayKey"; code: string; key: string }>("overlayKey");
  const overlay = await WsClient.connect(wsUrl);
  try {
    await overlay.waitForMsg("welcome");
    overlay.sendRaw({ t: "overlaySub", code: link.code, key: link.key });
    await overlay.waitForMsg("hype");
    return { overlay, code: link.code, key: link.key };
  } catch (err) {
    await overlay.close();
    throw err;
  }
}

function getBuildOverlayHtml(): string {
  const srcHtml = readFileSync(join(WEB_DIR, "overlay.html"), "utf8");
  return srcHtml;
}

// ============================================================================
// Feature #9: B2.1 `bb-market` Config, Fixed Listing & 3.5% Split (T1-F09-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F09-1",
    tier: 1,
    featureIds: [9],
    title: "splitSaleProceeds enforces 350 bps total / 175 bps affiliate split and exact lamport conservation",
  },
  async () => {
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const fees = requireExport<{ totalFeeBps: number; affiliateShareBps: number }>(
      lootMod,
      "MARKET_FEES",
      "packages/shared/src/loot.ts",
    );
    const splitSaleProceeds = requireExport<
      (grossLamports: number, hasAffiliate: boolean) => {
        sellerNet: number;
        platformFee: number;
        affiliateFee: number;
      }
    >(lootMod, "splitSaleProceeds", "packages/shared/src/loot.ts");

    assert.equal(fees.totalFeeBps, 350, "MARKET_FEES.totalFeeBps must be 350 (3.5%)");
    assert.equal(fees.affiliateShareBps, 175, "MARKET_FEES.affiliateShareBps must be 175 (1.75%)");

    const gross = 100_000_000;
    const withAff = splitSaleProceeds(gross, true);
    assert.deepEqual(withAff, {
      sellerNet: 96_500_000,
      platformFee: 1_750_000,
      affiliateFee: 1_750_000,
    });
    assert.equal(withAff.sellerNet + withAff.platformFee + withAff.affiliateFee, gross);

    const noAff = splitSaleProceeds(gross, false);
    assert.deepEqual(noAff, {
      sellerNet: 96_500_000,
      platformFee: 3_500_000,
      affiliateFee: 0,
    });
    assert.equal(noAff.sellerNet + noAff.platformFee + noAff.affiliateFee, gross);
  },
);

e2eCase(
  {
    id: "T1-F09-2",
    tier: 1,
    featureIds: [9],
    title: "Anchor bb-market::init_config initializes MarketConfig PDA with 350 bps / 175 bps",
  },
  async () => {
    const art = assertBbMarketExists();
    assertProgramHasInstruction(art, "init_config");
    assert.match(art.libRs, /MarketConfig/, "bb-market must define MarketConfig state account");
    await runBbMarketAnchorTestOnce();
  },
);

e2eCase(
  {
    id: "T1-F09-3",
    tier: 1,
    featureIds: [9],
    title: "Anchor bb-market::list_item creates active Listing PDA and cancel_listing closes/cancels before sale",
  },
  async () => {
    const art = assertBbMarketExists();
    assertProgramHasInstruction(art, "list_item");
    assertProgramHasInstruction(art, "cancel_listing");
    assert.match(art.libRs, /Listing/, "bb-market must define Listing state account");
    await runBbMarketAnchorTestOnce();
  },
);

e2eCase(
  {
    id: "T1-F09-4",
    tier: 1,
    featureIds: [9],
    title: "Anchor bb-market::buy_now with non-self affiliate splits 96.5% seller / 1.75% treasury / 1.75% affiliate",
  },
  async () => {
    const art = assertBbMarketExists();
    assertProgramHasInstruction(art, "buy_now");
    const res = await runBbMarketAnchorTestOnce();
    assert.match(`${res.stdout}\n${res.stderr}`, /buy_now|buy/i, "Anchor test output must exercise buy_now");
  },
);

e2eCase(
  {
    id: "T1-F09-5",
    tier: 1,
    featureIds: [9],
    title: "Anchor bb-market::buy_now without affiliate sends full 3.5% fee to Treasury and 96.5% to seller",
  },
  async () => {
    const art = assertBbMarketExists();
    assertProgramHasInstruction(art, "buy_now");
    assert.match(art.libRs, /350|total_fee_bps/, "bb-market must enforce 350 bps fee configuration");
    await runBbMarketAnchorTestOnce();
  },
);

// ============================================================================
// Feature #10: B2.2 `bb-market` Escrowed Auctions & Offers (T1-F10-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F10-1",
    tier: 1,
    featureIds: [10],
    title: "Anchor bb-market::place_bid deposits first bid >= start_price into PDA escrow vault",
  },
  async () => {
    const art = assertBbMarketExists();
    assertProgramHasInstruction(art, "place_bid");
    await runBbMarketAnchorTestOnce();
  },
);

e2eCase(
  {
    id: "T1-F10-2",
    tier: 1,
    featureIds: [10],
    title: "Anchor bb-market::place_bid refunds previous bidder 100% atomically in the same outbid tx",
  },
  async () => {
    const art = assertBbMarketExists();
    assertProgramHasInstruction(art, "place_bid");
    const res = await runBbMarketAnchorTestOnce();
    assert.match(`${res.stdout}\n${res.stderr}`, /bid|refund/i, "Anchor test output must verify place_bid refund");
  },
);

e2eCase(
  {
    id: "T1-F10-3",
    tier: 1,
    featureIds: [10],
    title: "Anchor bb-market::place_bid triggers +60s Anti-Snipe extension when <= 60s remain",
  },
  async () => {
    const art = assertBbMarketExists();
    assertProgramHasInstruction(art, "place_bid");
    assert.match(art.libRs, /600/, "bb-market must cap Anti-Snipe extension at +600s");
    await runBbMarketAnchorTestOnce();
  },
);

e2eCase(
  {
    id: "T1-F10-4",
    tier: 1,
    featureIds: [10],
    title: "Anchor bb-market::settle_auction disburses 96.5% seller and 3.5% fee split after ends_at",
  },
  async () => {
    const art = assertBbMarketExists();
    assertProgramHasInstruction(art, "settle_auction");
    await runBbMarketAnchorTestOnce();
  },
);

e2eCase(
  {
    id: "T1-F10-5",
    tier: 1,
    featureIds: [10],
    title: "Anchor bb-market::{make_offer, accept_offer, cancel_offer} handle escrowed direct offers",
  },
  async () => {
    const art = assertBbMarketExists();
    assertProgramHasInstruction(art, "make_offer");
    assertProgramHasInstruction(art, "accept_offer");
    assertProgramHasInstruction(art, "cancel_offer");
    await runBbMarketAnchorTestOnce();
  },
);

// ============================================================================
// Feature #11: B2.3 Devnet Deploy, `marketstore.ts` & Market UI v2 (T1-F11-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F11-1",
    tier: 1,
    featureIds: [11],
    title: "bb-market program is deployed and executable on public Solana Devnet",
  },
  async () => {
    const programId = await resolveBbMarketProgramId();
    new PublicKey(programId); // validates base58 pubkey
    const info = await devnetRpc<{ value: { executable: boolean; owner: string } | null }>("getAccountInfo", [
      programId,
      { encoding: "base64" },
    ]);
    assert.ok(info?.value, `bb-market program ${programId} not found on Solana Devnet`);
    assert.equal(info.value.executable, true, `bb-market account ${programId} is not executable`);
    assert.ok(
      BPF_LOADERS.has(info.value.owner),
      `Unexpected program owner ${info.value.owner} for ${programId}`,
    );
  },
);

e2eCase(
  {
    id: "T1-F11-2",
    tier: 1,
    featureIds: [11],
    title: "Verified Devnet transaction(s) invoke bb-market with meta.err === null",
  },
  async () => {
    const programId = await resolveBbMarketProgramId();
    const sigs = await devnetRpc<Array<{ signature: string; err: unknown }>>("getSignaturesForAddress", [
      programId,
      { limit: 10 },
    ]);
    assert.ok(Array.isArray(sigs) && sigs.length > 0, `No Devnet transactions found for bb-market ${programId}`);
    const good = sigs.find((s) => s.err === null);
    assert.ok(good, `All recent Devnet signatures for ${programId} have errors`);

    const tx = await devnetRpc<{
      meta: { err: unknown; postBalances?: number[]; preBalances?: number[] } | null;
      transaction?: { message?: { accountKeys?: Array<{ pubkey?: string } | string> } };
    } | null>("getTransaction", [
      good.signature,
      { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
    ]);
    assert.ok(tx, `Devnet getTransaction returned null for ${good.signature}`);
    assert.equal(tx.meta?.err ?? "missing", null, `Devnet tx ${good.signature} failed: ${JSON.stringify(tx.meta?.err)}`);
    const keys = (tx.transaction?.message?.accountKeys ?? []).map((k) =>
      typeof k === "string" ? k : (k.pubkey ?? ""),
    );
    assert.ok(keys.includes(programId), `Devnet tx ${good.signature} does not reference ${programId}`);
  },
);

e2eCase(
  {
    id: "T1-F11-3",
    tier: 1,
    featureIds: [11],
    title: "marketstore.ts indexer & WS marketHistory return floorPrice, lastSale, and 20-trade history",
  },
  async () => {
    await loadModule("apps/server/src/storage/marketstore.ts");
    const mockRpc = await startMockSolanaRpc();
    const treasury = makeSolanaKeypairEnv();
    const srv = await spawnIsolatedServer({
      SOLANA_RPC: mockRpc.url,
      TREASURY_PUBKEY: treasury.pubkey,
    });
    try {
      const seller = await connectWithSiws(srv.wsUrl);
      const buyer = await connectWithSiws(srv.wsUrl);
      try {
        seller.client.sendRaw({ t: "adminGrant" });
        const sInv = await seller.client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string; itemId: string }>;
        }>("invState");
        const katana = sInv.items.find((i) => i.itemId === "sword_katana");
        assert.ok(katana, "Expected sword_katana in seller inventory after adminGrant");

        const tradePrices = [40_000_000, 60_000_000];
        for (let idx = 0; idx < tradePrices.length; idx++) {
          const price = tradePrices[idx];
          const activeSeller = idx === 0 ? seller : buyer;
          const activeBuyer = idx === 0 ? buyer : seller;
          activeSeller.client.sendRaw({
            t: "marketList",
            instanceId: katana.instanceId,
            kind: "fixed",
            priceLamports: price,
            sellerName: `Seller${idx}`,
          });
          const mState = await activeSeller.client.waitForMsg<{
            t: "marketState";
            listings: Array<{ listingId: string; instanceId: string }>;
          }>("marketState");
          const listing = mState.listings.find((l) => l.instanceId === katana.instanceId);
          assert.ok(listing, "Listing must appear in marketState");

          // Clear wash-trading timestamp only if >1 trade in rapid test setup? No: if wash-trading blocks <300s,
          // backdate settled_at on first trade in isolated test DB so 2nd trade represents t >= 300s.
          if (idx === 1) {
            const db = openSqlite(srv.dbPath);
            try {
              db.prepare("UPDATE player_nft_items SET acquired_at = ? WHERE instance_id = ?").run(
                Date.now() - 310_000,
                katana.instanceId,
              );
            } finally {
              db.close();
            }
          }

          activeBuyer.client.sendRaw({ t: "payNonce" });
          const { nonce } = await activeBuyer.client.waitForMsg<{ t: "payNonce"; nonce: string }>("payNonce");
          const sig = fakeSig(10 + idx);
          mockRpc.registerTx(
            sig,
            makeParsedTransferTx({
              from: activeBuyer.pubkey,
              memo: `bb:mkt:${listing.listingId}:${nonce}`,
              transfers: [{ to: treasury.pubkey, lamports: price }],
            }),
          );
          activeBuyer.client.sendRaw({ t: "marketBuy", listingId: listing.listingId, nonce, signature: sig });
          await activeBuyer.client.waitForMsg("invState", 8000);
        }

        buyer.client.sendRaw({ t: "marketHistory", itemId: "sword_katana" });
        const hist = await buyer.client.waitForMsg<{
          t: "marketHistory";
          itemId: string;
          floorPrice?: number | null;
          lastSale?: number | null;
          history: Array<{ priceLamports: number; sellerNet: number; platformFee: number; affiliateFee: number }>;
        }>("marketHistory");
        assert.equal(hist.itemId, "sword_katana");
        assert.equal(hist.lastSale, 60_000_000, "lastSale must equal most recent settled trade (60_000_000)");
        assert.ok(Array.isArray(hist.history) && hist.history.length === 2, "Expected 2 trades in history");
        assert.equal(hist.history[0].priceLamports, 60_000_000, "History must be newest-first");
        assert.equal(hist.history[1].priceLamports, 40_000_000);
        assert.equal(
          hist.history[0].sellerNet + hist.history[0].platformFee + hist.history[0].affiliateFee,
          60_000_000,
        );
      } finally {
        await seller.client.close();
        await buyer.client.close();
      }
    } finally {
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F11-4",
    tier: 1,
    featureIds: [11],
    title: "WS marketOffer -> marketAcceptOffer creates offer, transfers ownership, and appends market_trades",
  },
  async () => {
    await loadModule("apps/server/src/storage/marketstore.ts");
    const srv = await spawnIsolatedServer();
    try {
      const seller = await connectWithSiws(srv.wsUrl);
      const buyer = await connectWithSiws(srv.wsUrl);
      try {
        seller.client.sendRaw({ t: "adminGrant" });
        const sInv = await seller.client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string; itemId: string }>;
        }>("invState");
        const target = sInv.items.find((i) => i.itemId === "amulet_star");
        assert.ok(target, "Expected amulet_star in seller inventory");

        buyer.client.sendRaw({
          t: "marketOffer",
          instanceId: target.instanceId,
          priceLamports: 100_000_000,
        });
        const offerReply = await seller.client.waitForMsg<Record<string, unknown>>(
          (m) => m.t === "marketOffers" || m.t === "marketOffer" || m.t === "marketState",
          5000,
        );
        assert.ok(offerReply, "Seller must receive offer notification/state");

        const db = openSqlite(srv.dbPath, { readOnly: true });
        let offerId = "";
        try {
          const row = db
            .prepare("SELECT offer_id FROM market_offers WHERE instance_id = ? AND status = 'active' LIMIT 1")
            .get(target.instanceId) as { offer_id: string } | undefined;
          assert.ok(row?.offer_id, "Expected active row in market_offers table");
          offerId = row.offer_id;
        } finally {
          db.close();
        }

        seller.client.sendRaw({ t: "marketAcceptOffer", offerId });
        const buyerInv = await buyer.client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string }>;
        }>("invState", 5000);
        assert.ok(
          buyerInv.items.some((i) => i.instanceId === target.instanceId),
          "Buyer invState must contain accepted item",
        );

        const dbAfter = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const trade = dbAfter
            .prepare("SELECT price_lamports FROM market_trades WHERE instance_id = ? LIMIT 1")
            .get(target.instanceId) as { price_lamports: number } | undefined;
          assert.equal(trade?.price_lamports, 100_000_000, "market_trades must record accepted offer trade");
        } finally {
          dbAfter.close();
        }
      } finally {
        await seller.client.close();
        await buyer.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F11-5",
    tier: 1,
    featureIds: [11],
    title: "MarketScreen.ts v2 compiles cleanly and renders 3.5% fee, filters, sparkline, offers, and Anti-Snipe alert",
  },
  async () => {
    const mktSrc = readFileSync(join(WEB_DIR, "src", "ui", "screens", "MarketScreen.ts"), "utf8");
    assert.ok(!/Phí\s*\$\{MARKET_FEE_PCT\}%|Phí\s*5%/i.test(mktSrc), "MarketScreen.ts still displays legacy 5% fee");
    assert.match(mktSrc, /MARKET_FEES|3\.5/, "MarketScreen.ts must reference MARKET_FEES / 3.5% fee");
    assert.match(mktSrc, /offers|Offers/i, "MarketScreen.ts must implement Offers tab/view");
    assert.match(mktSrc, /<svg|sparkline/i, "MarketScreen.ts must render price history sparkline SVG");
    assert.match(mktSrc, /60/, "MarketScreen.ts must highlight Anti-Snipe (< 60s) countdown");
    await runWebBuildOnce();
  },
);

// ============================================================================
// Feature #12: B3.1 Chaos Director Queue & `streamTestTrigger` (T1-F12-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F12-1",
    tier: 1,
    featureIds: [12],
    title: "streamTestTrigger Dev Simulator validates host, updates ChaosDirector queue, and broadcasts match/overlay events",
  },
  async () => {
    await loadModule("packages/shared/src/stream.ts");
    await loadModule("apps/server/src/stream/director.ts");
    const srv = await spawnIsolatedServer();
    try {
      const { client: host, code } = await hostCreateAndStart(srv.wsUrl);
      const spec = await WsClient.connect(srv.wsUrl);
      const { overlay } = await connectOverlayForRoom(srv.wsUrl, host);
      try {
        await spec.waitForMsg("welcome");
        spec.sendRaw({ t: "spectate", code, fid: "spec_f12_1_001" });
        await spec.waitForMsg("start");

        host.sendRaw({
          t: "streamTestTrigger",
          platform: "tiktok",
          action: "trigger_event",
          preferredEvent: "ice_floor",
          senderName: "SimViewer",
          valueUsdEst: 5,
          rawLabel: "TikTok · Sim",
        });

        const ev = await spec.waitForMsg<{ t: "crowdEvent"; option: string }>(
          (m) => m.t === "crowdEvent" && m.option === "ice_floor",
          5000,
        );
        assert.equal(ev.option, "ice_floor");
        await overlay.waitForMsg("chaosQueue", 5000);
        await overlay.waitForMsg("donated", 5000);
      } finally {
        await host.close();
        await spec.close();
        await overlay.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F12-2",
    tier: 1,
    featureIds: [12],
    title: "ChaosDirector batches 50 small cheer_burst gifts within 5s without overflowing queue cap 12",
  },
  async () => {
    const streamMod = await loadModule("packages/shared/src/stream.ts");
    const limits = requireExport<{ maxQueueLen: number }>(streamMod, "DIRECTOR_LIMITS", "packages/shared/src/stream.ts");
    await loadModule("apps/server/src/stream/director.ts");

    const srv = await spawnIsolatedServer();
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      const { overlay } = await connectOverlayForRoom(srv.wsUrl, host);
      try {
        for (let i = 0; i < 50; i++) {
          host.sendRaw({
            t: "streamTestTrigger",
            platform: "tiktok",
            action: "cheer_burst",
            senderName: `RoseFan${i % 5}`,
            valueUsdEst: 0.05,
            rawLabel: "TikTok · 1x Rose",
          });
        }
        const don = await overlay.waitForMsg<{ t: "donated" }>("donated", 5000);
        assert.ok(don, "Overlay must receive batched donated alert");
        const cq = await overlay.waitForMsg<{ t: "chaosQueue"; items?: unknown[]; queue?: unknown[] }>(
          "chaosQueue",
          5000,
        );
        const qList = Array.isArray(cq.items) ? cq.items : Array.isArray(cq.queue) ? cq.queue : [];
        assert.ok(qList.length <= limits.maxQueueLen, `Queue length ${qList.length} exceeded cap ${limits.maxQueueLen}`);
      } finally {
        await host.close();
        await overlay.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F12-3",
    tier: 1,
    featureIds: [12],
    title: "ChaosDirector enforces 18s cooldown between major trigger_event activations",
  },
  async () => {
    await loadModule("packages/shared/src/stream.ts");
    await loadModule("apps/server/src/stream/director.ts");
    const srv = await spawnIsolatedServer();
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      const { overlay } = await connectOverlayForRoom(srv.wsUrl, host);
      try {
        host.sendRaw({
          t: "streamTestTrigger",
          platform: "twitch",
          action: "trigger_event",
          preferredEvent: "ice_floor",
          senderName: "Donor1",
          valueUsdEst: 3,
          rawLabel: "Twitch · 200 Bits",
        });
        const firstEv = await host.waitForMsg<{ t: "crowdEvent"; option: string }>("crowdEvent", 5000);
        assert.equal(firstEv.option, "ice_floor");

        host.sendRaw({
          t: "streamTestTrigger",
          platform: "twitch",
          action: "trigger_event",
          preferredEvent: "low_grav",
          senderName: "Donor2",
          valueUsdEst: 3,
          rawLabel: "Twitch · 200 Bits",
        });

        const cq = await overlay.waitForMsg<{ t: "chaosQueue"; items?: unknown[]; queue?: unknown[]; cooldownLeft?: number }>(
          (m) => {
            if (m.t !== "chaosQueue") return false;
            const list = (Array.isArray(m.items) ? m.items : Array.isArray(m.queue) ? m.queue : []) as Array<{
              preferredEvent?: string;
              event?: string;
            }>;
            return list.some((x) => (x.preferredEvent ?? x.event) === "low_grav");
          },
          5000,
        );
        assert.ok(cq, "Second major event must remain queued in chaosQueue during 18s cooldown");

        await assert.rejects(
          () => host.waitForMsg((m) => m.t === "crowdEvent" && m.option === "low_grav", 1500),
          "Second major event must NOT fire before 18s cooldown elapses",
        );
      } finally {
        await host.close();
        await overlay.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F12-4",
    tier: 1,
    featureIds: [12],
    title: "ChaosDirector conflict guard prevents stacking conflicting physics events (wind vs quake)",
  },
  async () => {
    await loadModule("packages/shared/src/stream.ts");
    await loadModule("apps/server/src/stream/director.ts");
    const srv = await spawnIsolatedServer();
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      try {
        host.sendRaw({
          t: "streamTestTrigger",
          platform: "tiktok",
          action: "trigger_event",
          preferredEvent: "wind",
          senderName: "FanA",
          valueUsdEst: 4,
          rawLabel: "TikTok · Wind",
        });
        const windEv = await host.waitForMsg<{ t: "crowdEvent"; option: string }>("crowdEvent", 5000);
        assert.equal(windEv.option, "wind");

        host.sendRaw({
          t: "streamTestTrigger",
          platform: "tiktok",
          action: "trigger_event",
          preferredEvent: "quake",
          senderName: "FanB",
          valueUsdEst: 4,
          rawLabel: "TikTok · Quake",
        });

        await assert.rejects(
          () => host.waitForMsg((m) => m.t === "crowdEvent" && m.option === "quake", 1500),
          "Conflicting event quake must wait while wind/cooldown is active",
        );
      } finally {
        await host.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F12-5",
    tier: 1,
    featureIds: [12],
    title: "DIRECTOR_LIMITS and sanitizeStreamText preserve safe text and match spec constants",
  },
  async () => {
    const streamMod = await loadModule("packages/shared/src/stream.ts");
    const limits = requireExport<{
      maxQueueLen: number;
      eventCooldownSec: number;
      lastSecSafeMode: number;
      likeBatchThreshold: number;
      chatVoteCooldownSec: number;
    }>(streamMod, "DIRECTOR_LIMITS", "packages/shared/src/stream.ts");
    const sanitize = requireExport<(raw: string) => string>(
      streamMod,
      "sanitizeStreamText",
      "packages/shared/src/stream.ts",
    );

    assert.equal(limits.maxQueueLen, 12);
    assert.equal(limits.eventCooldownSec, 18);
    assert.equal(limits.lastSecSafeMode, 30);
    assert.equal(limits.likeBatchThreshold, 100);
    assert.equal(limits.chatVoteCooldownSec, 5);
    assert.equal(sanitize("  Go team! +100  "), "Go team! +100");
  },
);

// ============================================================================
// Feature #13: B3.2 TikTok Live Adapter (T1-F13-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F13-1",
    tier: 1,
    featureIds: [13],
    title: "TikTok adapter handles WS streamConnect / streamDisconnect lifecycle and emits streamStatus",
  },
  async () => {
    await loadModule("apps/server/src/stream/types.ts");
    await loadModule("apps/server/src/stream/tiktok.ts");
    const srv = await spawnIsolatedServer();
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      try {
        host.sendRaw({ t: "streamConnect", platform: "tiktok", handle: "@test_streamer" });
        const st = await host.waitForMsg<{ t: "streamStatus"; platform: string; state: string }>(
          (m) => m.t === "streamStatus" && m.platform === "tiktok",
          8000,
        );
        assert.equal(st.platform, "tiktok");
        assert.ok(
          ["connecting", "connected", "disconnected", "error"].includes(st.state),
          `Unexpected TikTok streamStatus state: ${st.state}`,
        );
        host.sendRaw({ t: "streamDisconnect", platform: "tiktok" });
        const stOff = await host.waitForMsg<{ t: "streamStatus"; platform: string; state: string }>(
          (m) => m.t === "streamStatus" && m.platform === "tiktok" && m.state === "disconnected",
          5000,
        );
        assert.equal(stOff.state, "disconnected");
      } finally {
        await host.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F13-2",
    tier: 1,
    featureIds: [13],
    title: "TikTok adapter normalizes small gifts (Rose x10) and big gifts (Lion x1) into StreamTriggerEvent",
  },
  async () => {
    const tiktokMod = await loadModule("apps/server/src/stream/tiktok.ts");
    const pkgJson = JSON.parse(readFileSync(join(SERVER_DIR, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    assert.ok(
      pkgJson.dependencies?.["tiktok-live-connector"],
      "apps/server/package.json must declare tiktok-live-connector dependency",
    );

    const createAdapter =
      (tiktokMod.createTikTokAdapter as ((...a: unknown[]) => unknown) | undefined) ??
      (tiktokMod.TikTokAdapter as (new (...a: unknown[]) => unknown) | undefined);
    assert.ok(createAdapter, "apps/server/src/stream/tiktok.ts must export TikTokAdapter or createTikTokAdapter");

    const mapGift = tiktokMod.mapTikTokGift as
      | ((ev: { giftName: string; diamondCount: number; repeatCount?: number; uniqueId?: string; nickname?: string }) => {
          platform: string;
          action: string;
          rawLabel: string;
          valueUsdEst: number;
        })
      | undefined;
    assert.equal(typeof mapGift, "function", "tiktok.ts must export mapTikTokGift helper");

    const rose = mapGift!({ giftName: "Rose", diamondCount: 1, repeatCount: 10, uniqueId: "u1", nickname: "Fan1" });
    assert.equal(rose.platform, "tiktok");
    assert.equal(rose.action, "cheer_burst");
    assert.match(rose.rawLabel, /TikTok/i);

    const lion = mapGift!({ giftName: "Lion", diamondCount: 29999, repeatCount: 1, uniqueId: "u2", nickname: "Whale" });
    assert.equal(lion.platform, "tiktok");
    assert.ok(
      ["combo_roulette", "stream_drop", "bounty_leader"].includes(lion.action),
      `High-value Lion gift mapped to unexpected action: ${lion.action}`,
    );
    assert.ok(lion.valueUsdEst > 10);
  },
);

e2eCase(
  {
    id: "T1-F13-3",
    tier: 1,
    featureIds: [13],
    title: "TikTok adapter batches 100-like bursts into a single +5 Hype trigger with remainder carryover",
  },
  async () => {
    const tiktokMod = await loadModule("apps/server/src/stream/tiktok.ts");
    const TikTokAdapter = requireExport<
      new (opts?: Record<string, unknown>) => {
        handleLike?: (count: number, who?: string) => unknown;
        onEvent?: (cb: (ev: Record<string, unknown>) => void) => void;
      }
    >(tiktokMod, "TikTokAdapter", "apps/server/src/stream/tiktok.ts");

    const events: Array<Record<string, unknown>> = [];
    const adapter = new TikTokAdapter({
      handle: "@test",
      onEvent: (ev: Record<string, unknown>) => events.push(ev),
    });
    adapter.onEvent?.((ev) => events.push(ev));
    assert.equal(typeof adapter.handleLike, "function", "TikTokAdapter must expose handleLike for batching");

    adapter.handleLike!(60, "ViewerA");
    assert.equal(events.length, 0, "60 likes must not trigger before 100 threshold");
    adapter.handleLike!(40, "ViewerB");
    assert.equal(events.length, 1, "100 likes must emit exactly 1 batched event");
    assert.equal(events[0].platform, "tiktok");
  },
);

e2eCase(
  {
    id: "T1-F13-4",
    tier: 1,
    featureIds: [13],
    title: "TikTok adapter parses chat !vote 1/2/3 commands and follow events safely",
  },
  async () => {
    const tiktokMod = await loadModule("apps/server/src/stream/tiktok.ts");
    const parseVote = requireExport<(text: string) => number | null>(
      tiktokMod,
      "parseStreamVoteCommand",
      "apps/server/src/stream/tiktok.ts",
    );
    assert.equal(parseVote("!vote 1"), 0);
    assert.equal(parseVote("!vote 2"), 1);
    assert.equal(parseVote("!vote 3"), 2);
  },
);

e2eCase(
  {
    id: "T1-F13-5",
    tier: 1,
    featureIds: [13],
    title: "TikTok adapter isolates network/connector errors from Match loop and cleans up on room close",
  },
  async () => {
    const tiktokMod = await loadModule("apps/server/src/stream/tiktok.ts");
    const TikTokAdapter = requireExport<
      new (opts?: Record<string, unknown>) => {
        disconnect: () => Promise<void> | void;
      }
    >(tiktokMod, "TikTokAdapter", "apps/server/src/stream/tiktok.ts");

    const srv = await spawnIsolatedServer();
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      try {
        host.sendRaw({ t: "streamConnect", platform: "tiktok", handle: "@offline_nonexistent_test_999" });
        await host.waitForMsg((m) => m.t === "streamStatus" || m.t === "toast", 8000);
        // Match must continue ticking normally
        const bin = await host.waitForBin(3000);
        assert.ok(bin.byteLength > 0, "Match binary snapshots must continue despite TikTok error");
        host.sendRaw({ t: "leaveRoom" });
        await host.waitForMsg("left", 5000);
      } finally {
        await host.close();
      }
      const health = await httpJson<{ ok: boolean; matches: number }>(`${srv.baseUrl}/health`);
      assert.equal(health.data.ok, true);
      assert.equal(health.data.matches, 0, "Room and adapters must clean up completely on leaveRoom");
    } finally {
      await srv.close();
    }
    void TikTokAdapter;
  },
);

// ============================================================================
// Feature #14: B3.3 Twitch EventSub / IRC Adapter (T1-F14-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F14-1",
    tier: 1,
    featureIds: [14],
    title: "Twitch adapter uses env vars and connects to EventSub WS emitting connected streamStatus",
  },
  async () => {
    await loadModule("apps/server/src/stream/twitch.ts");
    const wss = new WebSocketServer({ port: 0, host: "127.0.0.1" });
    const port = (wss.address() as { port: number }).port;
    wss.on("connection", (ws) => {
      ws.send(
        JSON.stringify({
          metadata: { message_id: "m1", message_type: "session_welcome", message_timestamp: new Date().toISOString() },
          payload: { session: { id: "sess_1", status: "connected", keepalive_timeout_seconds: 10 } },
        }),
      );
    });

    const srv = await spawnIsolatedServer({
      TWITCH_CLIENT_ID: "e2e_client_id",
      TWITCH_CLIENT_SECRET: "e2e_client_secret_never_leak",
      TWITCH_OAUTH_TOKEN: "e2e_oauth_token_never_leak",
      TWITCH_EVENTSUB_WS_URL: `ws://127.0.0.1:${port}`,
    });
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      try {
        host.sendRaw({ t: "streamConnect", platform: "twitch", handle: "bb_test_channel" });
        const st = await host.waitForMsg<{ t: "streamStatus"; platform: string; state: string }>(
          (m) => m.t === "streamStatus" && m.platform === "twitch" && (m.state === "connected" || m.state === "connecting"),
          5000,
        );
        assert.equal(st.platform, "twitch");
        assert.ok(!JSON.stringify(st).includes("e2e_oauth_token_never_leak"), "OAuth token must never leak in S2C");
      } finally {
        await host.close();
      }
    } finally {
      await srv.close();
      await new Promise<void>((res) => wss.close(() => res()));
    }
  },
);

e2eCase(
  {
    id: "T1-F14-2",
    tier: 1,
    featureIds: [14],
    title: "Twitch EventSub channel.cheer maps 50 / 200 / 500 bits to cheer_burst / trigger_event / combo_roulette+drop",
  },
  async () => {
    const twitchMod = await loadModule("apps/server/src/stream/twitch.ts");
    const mapEvent = requireExport<
      (subType: string, event: Record<string, unknown>) => {
        platform: string;
        action: string;
        rawLabel: string;
        valueUsdEst: number;
      } | null
    >(twitchMod, "mapTwitchEventSub", "apps/server/src/stream/twitch.ts");

    const b50 = mapEvent("channel.cheer", { user_name: "Bob", bits: 50, message: "gg" });
    assert.ok(b50);
    assert.equal(b50.platform, "twitch");
    assert.equal(b50.action, "cheer_burst");

    const b200 = mapEvent("channel.cheer", { user_name: "Alice", bits: 200, message: "chaos" });
    assert.ok(b200);
    assert.ok(["trigger_event", "spawn_crate"].includes(b200.action), `200 bits got ${b200.action}`);

    const b500 = mapEvent("channel.cheer", { user_name: "Whale", bits: 500, message: "drop!" });
    assert.ok(b500);
    assert.ok(["combo_roulette", "stream_drop", "bounty_leader"].includes(b500.action), `500 bits got ${b500.action}`);
    assert.equal(b500.valueUsdEst, 5);
  },
);

e2eCase(
  {
    id: "T1-F14-3",
    tier: 1,
    featureIds: [14],
    title: "Twitch Channel Points redemption maps to spawn_crate or trigger_event",
  },
  async () => {
    const twitchMod = await loadModule("apps/server/src/stream/twitch.ts");
    const mapEvent = requireExport<
      (subType: string, event: Record<string, unknown>) => {
        platform: string;
        action: string;
        preferredEvent?: string;
      } | null
    >(twitchMod, "mapTwitchEventSub", "apps/server/src/stream/twitch.ts");

    const redemp = mapEvent("channel.channel_points_custom_reward_redemption.add", {
      user_name: "Redeemer",
      reward: { title: "Thả súng xốp" },
      user_input: "foam!",
    });
    assert.ok(redemp, "Channel points redemption must map to StreamTriggerEvent");
    assert.equal(redemp.platform, "twitch");
    assert.ok(["spawn_crate", "trigger_event"].includes(redemp.action));
  },
);

e2eCase(
  {
    id: "T1-F14-4",
    tier: 1,
    featureIds: [14],
    title: "Twitch subscribe and 5x gift sub map to Twitch · alerts and major chaos tier",
  },
  async () => {
    const twitchMod = await loadModule("apps/server/src/stream/twitch.ts");
    const mapEvent = requireExport<
      (subType: string, event: Record<string, unknown>) => {
        platform: string;
        action: string;
        rawLabel: string;
        valueUsdEst: number;
      } | null
    >(twitchMod, "mapTwitchEventSub", "apps/server/src/stream/twitch.ts");

    const sub = mapEvent("channel.subscribe", { user_name: "SubUser", tier: "1000" });
    assert.ok(sub);
    assert.equal(sub.platform, "twitch");
    assert.match(sub.rawLabel, /Twitch/i);

    const gift5 = mapEvent("channel.subscription.gift", { user_name: "Gifter", total: 5, tier: "1000" });
    assert.ok(gift5);
    assert.ok(gift5.valueUsdEst >= 20, "5x gift sub must reflect ~$25 USD equivalent");
    assert.ok(["combo_roulette", "stream_drop", "bounty_leader"].includes(gift5.action));
  },
);

e2eCase(
  {
    id: "T1-F14-5",
    tier: 1,
    featureIds: [14],
    title: "Twitch IRC !vote / !chaos / !drop parsing and clean disconnect on room destroy",
  },
  async () => {
    const twitchMod = await loadModule("apps/server/src/stream/twitch.ts");
    const parseIrc = requireExport<
      (user: string, message: string) => { kind: string; optionIndex?: number } | null
    >(twitchMod, "parseTwitchChatCommand", "apps/server/src/stream/twitch.ts");

    const v1 = parseIrc("viewer1", "!vote 1");
    assert.ok(v1 && v1.kind === "vote" && v1.optionIndex === 0);
    const ch = parseIrc("viewer2", "!chaos");
    assert.ok(ch && ch.kind === "chaos");
    const dr = parseIrc("viewer3", "!drop");
    assert.ok(dr && dr.kind === "drop");
  },
);

// ============================================================================
// Feature #15: B3.4 OBS Overlay v2 (T1-F15-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F15-1",
    tier: 1,
    featureIds: [15],
    title: "overlay.html keeps transparent CSS and WS overlaySub receives initial hype, crowd, topDonors, and chaosQueue",
  },
  async () => {
    const html = getBuildOverlayHtml();
    assert.match(html, /background:\s*transparent/i, "overlay.html must maintain transparent OBS background");
    assert.match(html, /\/src\/editors\/overlay\.ts/, "overlay.html must load /src/editors/overlay.ts");

    const srv = await spawnIsolatedServer();
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      const { overlay } = await connectOverlayForRoom(srv.wsUrl, host);
      try {
        await overlay.waitForMsg("crowd", 5000);
        await overlay.waitForMsg("donateCfg", 5000);
        await overlay.waitForMsg("topFans", 5000);
        await overlay.waitForMsg("topDonors", 5000);
        await overlay.waitForMsg("chaosQueue", 5000);
        if (existsSync(join(WEB_DIR, "dist", "overlay.html"))) {
          const res = await httpText(`${srv.baseUrl}/overlay.html`);
          assert.equal(res.status, 200);
          assert.match(res.text, /background:\s*transparent/i);
        }
      } finally {
        await host.close();
        await overlay.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F15-2",
    tier: 1,
    featureIds: [15],
    title: "OBS Overlay v2 implements Chaos Queue display and alert feed capped at <= 4 visible cards",
  },
  async () => {
    const ovTs = readFileSync(join(WEB_DIR, "src", "editors", "overlay.ts"), "utf8");
    const ovHtml = getBuildOverlayHtml();
    assert.match(ovTs, /chaosQueue/, "editors/overlay.ts must handle S2C chaosQueue");
    assert.match(ovTs, />\s*4/, "editors/overlay.ts must cap visible donor alert cards at 4");
    assert.match(`${ovHtml}\n${ovTs}`, /queue|chaos/i, "OBS Overlay v2 must render Chaos Queue UI");
    await runWebBuildOnce();
  },
);

e2eCase(
  {
    id: "T1-F15-3",
    tier: 1,
    featureIds: [15],
    title: "OBS Overlay v2 includes XSS-safe Web Speech API TTS and mute/policy toggle",
  },
  async () => {
    const ovTs = readFileSync(join(WEB_DIR, "src", "editors", "overlay.ts"), "utf8");
    assert.match(ovTs, /speechSynthesis/, "editors/overlay.ts must integrate Web Speech API speechSynthesis");
    assert.match(ovTs, /SpeechSynthesisUtterance/, "editors/overlay.ts must construct SpeechSynthesisUtterance");
    assert.match(ovTs, /tts/i, "editors/overlay.ts must support TTS mute / ttsEnabled policy");
    assert.match(ovTs, /esc\(/, "editors/overlay.ts must escape untrusted strings via esc()");
    await runWebBuildOnce();
  },
);

e2eCase(
  {
    id: "T1-F15-4",
    tier: 1,
    featureIds: [15],
    title: "OBS Overlay v2 has QR Web-Remote widget and /api/actions/donate returns 200 action metadata",
  },
  async () => {
    const ovTs = readFileSync(join(WEB_DIR, "src", "editors", "overlay.ts"), "utf8");
    const ovHtml = getBuildOverlayHtml();
    assert.match(`${ovHtml}\n${ovTs}`, /qr/i, "OBS Overlay v2 must render QR Web-Remote widget");

    const voteProg = makeSolanaKeypairEnv();
    const treasury = makeSolanaKeypairEnv();
    const srv = await spawnIsolatedServer({
      BB_VOTE_PROGRAM_ID: voteProg.pubkey,
      TREASURY_PUBKEY: treasury.pubkey,
    });
    try {
      const { client: host, code } = await hostCreateAndStart(srv.wsUrl);
      try {
        const blink = await httpJson<{ type: string; links: { actions: unknown[] } }>(
          `${srv.baseUrl}/api/actions/donate?code=${code}`,
        );
        assert.equal(blink.status, 200);
        assert.equal(blink.data.type, "action");
        assert.ok(Array.isArray(blink.data.links?.actions) && blink.data.links.actions.length > 0);
      } finally {
        await host.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F15-5",
    tier: 1,
    featureIds: [15],
    title: "30s Stream Drop countdown banner broadcasts to OBS Overlay v2 and Spectator HUD",
  },
  async () => {
    const ovTs = readFileSync(join(WEB_DIR, "src", "editors", "overlay.ts"), "utf8");
    assert.match(ovTs, /streamDrop/, "editors/overlay.ts must render 30s Stream Drop countdown banner");

    const srv = await spawnIsolatedServer();
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      const { overlay } = await connectOverlayForRoom(srv.wsUrl, host);
      try {
        const before = Date.now();
        host.sendRaw({
          t: "streamTestTrigger",
          platform: "twitch",
          action: "stream_drop",
          senderName: "DropStarter",
          valueUsdEst: 25,
          rawLabel: "Twitch · 2500 Bits",
        });
        const msg = await overlay.waitForMsg<{
          t: "streamDrop";
          drop: { dropId: string; totalSlots: number; claimedCount: number; expiresAt: number; claimUrl: string };
        }>("streamDrop", 5000);
        assert.ok(msg.drop.dropId.length > 0);
        assert.ok(msg.drop.totalSlots >= 1);
        assert.equal(msg.drop.claimedCount, 0);
        assert.ok(msg.drop.claimUrl.includes(msg.drop.dropId));
        const dur = msg.drop.expiresAt - before;
        assert.ok(dur >= 25_000 && dur <= 32_000, `Expected ~30s duration, got ${dur}ms`);
      } finally {
        await host.close();
        await overlay.close();
      }
    } finally {
      await srv.close();
    }
  },
);

// ============================================================================
// Feature #16: B4.1 `creatorstore.ts`, `?ref=CODE` & `creator_ledger` (T1-F16-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F16-1",
    tier: 1,
    featureIds: [16],
    title: "SIWS creatorRegisterCode creates creator_profiles row and returns shareUrl/overlayUrl",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    const srv = await spawnIsolatedServer();
    try {
      const { client, pubkey } = await connectWithSiws(srv.wsUrl);
      try {
        client.sendRaw({ t: "creatorRegisterCode", code: "MILKYWAY" });
        const dash = await client.waitForMsg<{
          t: "creatorDashboard";
          code: string;
          shareUrl: string;
          overlayUrl: string;
          balanceLamports: number;
        }>("creatorDashboard", 5000);
        assert.equal(dash.code, "MILKYWAY");
        assert.match(dash.shareUrl, /\?ref=MILKYWAY/);
        assert.ok(typeof dash.overlayUrl === "string" && dash.overlayUrl.length > 0);
        assert.equal(dash.balanceLamports, 0);

        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const row = db
            .prepare("SELECT wallet, code FROM creator_profiles WHERE wallet = ?")
            .get(pubkey) as { wallet: string; code: string } | undefined;
          assert.equal(row?.code, "MILKYWAY");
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
    id: "T1-F16-2",
    tier: 1,
    featureIds: [16],
    title: "Web captures ?ref=CODE into localStorage('bb.ref') and WS creatorBindRef sets 30-day referral_bindings",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    const mainTs = readFileSync(join(WEB_DIR, "src", "main.ts"), "utf8");
    assert.match(mainTs, /bb\.ref/, "apps/web/src/main.ts must persist ?ref=CODE into localStorage('bb.ref')");
    assert.match(mainTs, /creatorBindRef/, "apps/web/src/main.ts must bind referral code via creatorBindRef");

    const srv = await spawnIsolatedServer();
    try {
      const creator = await connectWithSiws(srv.wsUrl);
      const viewer = await WsClient.connect(srv.wsUrl);
      try {
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "MILKYWAY" });
        await creator.client.waitForMsg("creatorDashboard", 5000);

        await viewer.waitForMsg("welcome");
        const fid = "viewer_ref_fid_001";
        viewer.sendRaw({ t: "creatorBindRef", code: "MILKYWAY", fid });
        // Give server a moment to commit SQLite write, or verify via creatorGetDashboard
        await new Promise((r) => setTimeout(r, 150));

        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const row = db
            .prepare("SELECT user_key, creator_code, bound_at, expires_at FROM referral_bindings WHERE user_key = ?")
            .get(`f:${fid}`) as { user_key: string; creator_code: string; bound_at: number; expires_at: number } | undefined;
          assert.ok(row, "referral_bindings row must exist for f:viewer_ref_fid_001");
          assert.equal(row.creator_code, "MILKYWAY");
          const ttlMs = row.expires_at - row.bound_at;
          assert.ok(
            Math.abs(ttlMs - 30 * 86_400_000) < 5000,
            `Expected 30-day referral TTL, got ${ttlMs}ms`,
          );
        } finally {
          db.close();
        }
      } finally {
        await creator.client.close();
        await viewer.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F16-3",
    tier: 1,
    featureIds: [16],
    title: "30-day referral_bindings renews TTL and switches code on revisiting with ?ref=CODE_B",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    const srv = await spawnIsolatedServer();
    try {
      const cA = await connectWithSiws(srv.wsUrl);
      const cB = await connectWithSiws(srv.wsUrl);
      const viewer = await connectWithSiws(srv.wsUrl);
      try {
        cA.client.sendRaw({ t: "creatorRegisterCode", code: "CODE_A" });
        await cA.client.waitForMsg("creatorDashboard", 5000);
        cB.client.sendRaw({ t: "creatorRegisterCode", code: "CODE_B" });
        await cB.client.waitForMsg("creatorDashboard", 5000);

        viewer.client.sendRaw({ t: "creatorBindRef", code: "CODE_A" });
        await new Promise((r) => setTimeout(r, 150));

        // Simulate 10 days elapsed
        const db = openSqlite(srv.dbPath);
        let oldExp = 0;
        try {
          const tenDays = 10 * 86_400_000;
          db.prepare("UPDATE referral_bindings SET bound_at = bound_at - ?, expires_at = expires_at - ? WHERE user_key = ?")
            .run(tenDays, tenDays, `w:${viewer.pubkey}`);
          const row = db
            .prepare("SELECT expires_at FROM referral_bindings WHERE user_key = ?")
            .get(`w:${viewer.pubkey}`) as { expires_at: number };
          oldExp = row.expires_at;
        } finally {
          db.close();
        }

        viewer.client.sendRaw({ t: "creatorBindRef", code: "CODE_B" });
        await new Promise((r) => setTimeout(r, 150));

        const dbAfter = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const row = dbAfter
            .prepare("SELECT creator_code, bound_at, expires_at FROM referral_bindings WHERE user_key = ?")
            .get(`w:${viewer.pubkey}`) as { creator_code: string; bound_at: number; expires_at: number };
          assert.equal(row.creator_code, "CODE_B");
          assert.ok(row.expires_at > oldExp + 9 * 86_400_000, "expires_at must renew to ~now + 30 days");
        } finally {
          dbAfter.close();
        }
      } finally {
        await cA.client.close();
        await cB.client.close();
        await viewer.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F16-4",
    tier: 1,
    featureIds: [16],
    title: "creator_ledger enforces ref_id UNIQUE idempotency preventing duplicate credits",
  },
  async () => {
    const cs = await loadModule("apps/server/src/storage/creatorstore.ts");
    const srv = await spawnIsolatedServer();
    try {
      const creator = await connectWithSiws(srv.wsUrl);
      try {
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "IDEM1" });
        await creator.client.waitForMsg("creatorDashboard", 5000);

        // Verify SQLite creator_ledger schema enforces ref_id UNIQUE
        const db = openSqlite(srv.dbPath);
        try {
          const now = Date.now();
          db.prepare(`
            INSERT INTO creator_ledger (creator_wallet, source, amount_lamports, ref_id, settled_onchain, created_at)
            VALUES (?, 'key_affiliate', 1750000, 'trade:123', 0, ?)
          `).run(creator.pubkey, now);
          assert.throws(() => {
            db.prepare(`
              INSERT INTO creator_ledger (creator_wallet, source, amount_lamports, ref_id, settled_onchain, created_at)
              VALUES (?, 'key_affiliate', 1750000, 'trade:123', 0, ?)
            `).run(creator.pubkey, now);
          }, /UNIQUE/i);
        } finally {
          db.close();
        }

        creator.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await creator.client.waitForMsg<{
          t: "creatorDashboard";
          balanceLamports: number;
          totalAffiliateLamports: number;
        }>("creatorDashboard", 5000);
        assert.equal(dash.balanceLamports, 1_750_000);
        assert.equal(dash.totalAffiliateLamports, 1_750_000);
      } finally {
        await creator.client.close();
      }
    } finally {
      await srv.close();
    }
    void cs;
  },
);

e2eCase(
  {
    id: "T1-F16-5",
    tier: 1,
    featureIds: [16],
    title: "creatorGetDashboard returns activeReferrals, revenue totals, topDonors, and StreamerPolicy",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    const srv = await spawnIsolatedServer();
    try {
      const creator = await connectWithSiws(srv.wsUrl);
      const viewer = await connectWithSiws(srv.wsUrl);
      try {
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "DASH01" });
        await creator.client.waitForMsg("creatorDashboard", 5000);

        viewer.client.sendRaw({ t: "creatorBindRef", code: "DASH01" });
        await new Promise((r) => setTimeout(r, 150));

        creator.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await creator.client.waitForMsg<{
          t: "creatorDashboard";
          code: string;
          activeReferrals: number;
          totalDonateLamports: number;
          totalAffiliateLamports: number;
          balanceLamports: number;
          topDonors: unknown[];
          policy: {
            paused: boolean;
            safeLast30s: boolean;
            disabledEvents: string[];
            minAlertUsd: number;
            dropHypeThreshold: number;
            ttsEnabled: boolean;
          };
        }>("creatorDashboard", 5000);

        assert.equal(dash.code, "DASH01");
        assert.equal(dash.activeReferrals, 1);
        assert.equal(dash.totalDonateLamports, 0);
        assert.equal(dash.totalAffiliateLamports, 0);
        assert.equal(dash.balanceLamports, 0);
        assert.ok(Array.isArray(dash.topDonors));
        assert.equal(typeof dash.policy.paused, "boolean");
        assert.equal(typeof dash.policy.safeLast30s, "boolean");
        assert.ok(Array.isArray(dash.policy.disabledEvents));
        assert.equal(typeof dash.policy.minAlertUsd, "number");
        assert.equal(typeof dash.policy.dropHypeThreshold, "number");
        assert.equal(typeof dash.policy.ttsEnabled, "boolean");
      } finally {
        await creator.client.close();
        await viewer.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

// ============================================================================
// Feature #17: B4.2 1.75% Affiliate Splits & Atomic `creatorWithdraw` (T1-F17-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F17-1",
    tier: 1,
    featureIds: [17],
    title: "Referred buyKey (legendary = 0.1 SOL) credits 1.75% (1_750_000 lamports) key_affiliate to balanceLamports",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    const mockRpc = await startMockSolanaRpc();
    const treasury = makeSolanaKeypairEnv();
    const srv = await spawnIsolatedServer({
      SOLANA_RPC: mockRpc.url,
      TREASURY_PUBKEY: treasury.pubkey,
    });
    try {
      const creator = await connectWithSiws(srv.wsUrl);
      const buyer = await connectWithSiws(srv.wsUrl);
      try {
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "KEYREF1" });
        await creator.client.waitForMsg("creatorDashboard", 5000);

        buyer.client.sendRaw({ t: "creatorBindRef", code: "KEYREF1" });
        await new Promise((r) => setTimeout(r, 150));

        buyer.client.sendRaw({ t: "payNonce" });
        const { nonce } = await buyer.client.waitForMsg<{ t: "payNonce"; nonce: string }>("payNonce");
        const sig = fakeSig(21);
        mockRpc.registerTx(
          sig,
          makeParsedTransferTx({
            from: buyer.pubkey,
            memo: `bb:key:legendary:${nonce}`,
            transfers: [{ to: treasury.pubkey, lamports: 100_000_000 }],
          }),
        );
        buyer.client.sendRaw({ t: "buyKey", rarity: "legendary", nonce, signature: sig });
        await buyer.client.waitForMsg("invState", 5000);

        creator.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await creator.client.waitForMsg<{
          t: "creatorDashboard";
          balanceLamports: number;
          totalAffiliateLamports: number;
        }>("creatorDashboard", 5000);
        assert.equal(dash.balanceLamports, 1_750_000);
        assert.equal(dash.totalAffiliateLamports, 1_750_000);

        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const row = db
            .prepare("SELECT source, amount_lamports FROM creator_ledger WHERE creator_wallet = ?")
            .get(creator.pubkey) as { source: string; amount_lamports: number } | undefined;
          assert.equal(row?.source, "key_affiliate");
          assert.equal(row?.amount_lamports, 1_750_000);
        } finally {
          db.close();
        }
      } finally {
        await creator.client.close();
        await buyer.client.close();
      }
    } finally {
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F17-2",
    tier: 1,
    featureIds: [17],
    title: "Referred marketplace buy credits 1.75% market_affiliate without inflating withdrawable balanceLamports when settled_onchain",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    await loadModule("apps/server/src/storage/marketstore.ts");
    const mockRpc = await startMockSolanaRpc();
    const treasury = makeSolanaKeypairEnv();
    const srv = await spawnIsolatedServer({
      SOLANA_RPC: mockRpc.url,
      TREASURY_PUBKEY: treasury.pubkey,
    });
    try {
      const creator = await connectWithSiws(srv.wsUrl);
      const seller = await connectWithSiws(srv.wsUrl);
      const buyer = await connectWithSiws(srv.wsUrl);
      try {
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "MKTREF1" });
        await creator.client.waitForMsg("creatorDashboard", 5000);

        buyer.client.sendRaw({ t: "creatorBindRef", code: "MKTREF1" });
        await new Promise((r) => setTimeout(r, 150));

        seller.client.sendRaw({ t: "adminGrant" });
        const sInv = await seller.client.waitForMsg<{
          t: "invState";
          items: Array<{ instanceId: string; itemId: string }>;
        }>("invState");
        const item = sInv.items.find((i) => i.itemId === "nft_classic_2");
        assert.ok(item, "Expected nft_classic_2 in seller inventory");

        seller.client.sendRaw({
          t: "marketList",
          instanceId: item.instanceId,
          kind: "fixed",
          priceLamports: 200_000_000,
        });
        const mState = await seller.client.waitForMsg<{
          t: "marketState";
          listings: Array<{ listingId: string; instanceId: string }>;
        }>("marketState");
        const listing = mState.listings.find((l) => l.instanceId === item.instanceId);
        assert.ok(listing, "Listing must exist");

        buyer.client.sendRaw({ t: "payNonce" });
        const { nonce } = await buyer.client.waitForMsg<{ t: "payNonce"; nonce: string }>("payNonce");
        const sig = fakeSig(22);
        mockRpc.registerTx(
          sig,
          makeParsedTransferTx({
            from: buyer.pubkey,
            memo: `bb:mkt:${listing.listingId}:${nonce}`,
            transfers: [{ to: treasury.pubkey, lamports: 200_000_000 }],
          }),
        );
        buyer.client.sendRaw({ t: "marketBuy", listingId: listing.listingId, nonce, signature: sig });
        await buyer.client.waitForMsg("invState", 5000);

        creator.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await creator.client.waitForMsg<{
          t: "creatorDashboard";
          totalAffiliateLamports: number;
          balanceLamports: number;
        }>("creatorDashboard", 5000);
        assert.equal(dash.totalAffiliateLamports, 3_500_000, "1.75% of 200M must be 3_500_000");

        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const row = db
            .prepare("SELECT source, amount_lamports, settled_onchain FROM creator_ledger WHERE creator_wallet = ?")
            .get(creator.pubkey) as { source: string; amount_lamports: number; settled_onchain: number } | undefined;
          assert.equal(row?.source, "market_affiliate");
          assert.equal(row?.amount_lamports, 3_500_000);
          if (row?.settled_onchain === 1) {
            assert.equal(dash.balanceLamports, 0, "On-chain settled market_affiliate must not inflate balanceLamports");
          }
        } finally {
          db.close();
        }
      } finally {
        await creator.client.close();
        await seller.client.close();
        await buyer.client.close();
      }
    } finally {
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F17-3",
    tier: 1,
    featureIds: [17],
    title: "Donate 70/30 on-chain credits totalDonateLamports with settled_onchain = 1 and balanceLamports === 0",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    const mockRpc = await startMockSolanaRpc();
    const treasury = makeSolanaKeypairEnv();
    const srv = await spawnIsolatedServer({
      SOLANA_RPC: mockRpc.url,
      TREASURY_PUBKEY: treasury.pubkey,
    });
    try {
      const hostKp = createTestKeypair();
      const { client: host, pubkey: hostWallet, code } = await hostCreateAndStart(srv.wsUrl, {
        keypair: hostKp,
        donatePct: 70,
      });
      host.sendRaw({ t: "creatorRegisterCode", code: "DONHOST1" });
      await host.waitForMsg("creatorDashboard", 5000);

      const donor = await connectWithSiws(srv.wsUrl);
      try {
        donor.client.sendRaw({ t: "spectate", code });
        const dcfg = await donor.client.waitForMsg<{ t: "donateCfg"; matchId: string }>("donateCfg");

        donor.client.sendRaw({ t: "payNonce" });
        const { nonce } = await donor.client.waitForMsg<{ t: "payNonce"; nonce: string }>("payNonce");
        const sig = fakeSig(23);
        mockRpc.registerTx(
          sig,
          makeParsedTransferTx({
            from: donor.pubkey,
            memo: `bb:don:${dcfg.matchId}:fireworks:${nonce}`,
            transfers: [
              { to: treasury.pubkey, lamports: 3_000_000 },
              { to: hostWallet, lamports: 7_000_000 },
            ],
          }),
        );
        donor.client.sendRaw({ t: "donate", pack: "fireworks", nonce, signature: sig, msg: "Nice!" });
        await donor.client.waitForMsg("donated", 5000);

        host.sendRaw({ t: "creatorGetDashboard" });
        const dash = await host.waitForMsg<{
          t: "creatorDashboard";
          totalDonateLamports: number;
          balanceLamports: number;
        }>("creatorDashboard", 5000);
        assert.equal(dash.totalDonateLamports, 7_000_000);
        assert.equal(dash.balanceLamports, 0, "On-chain donate must NEVER add to withdrawable balanceLamports");
      } finally {
        await host.close();
        await donor.client.close();
      }
    } finally {
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F17-4",
    tier: 1,
    featureIds: [17],
    title: "Atomic creatorWithdraw (>= 10_000_000 lamports) sends SOL, records negative ledger row, and returns txSig + explorerUrl",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    await loadModule("apps/server/src/chain/payout.ts");
    const mockRpc = await startMockSolanaRpc();
    const treasury = makeSolanaKeypairEnv();
    const serverKp = makeSolanaKeypairEnv();
    const srv = await spawnIsolatedServer({
      SOLANA_RPC: mockRpc.url,
      TREASURY_PUBKEY: treasury.pubkey,
      SERVER_KEYPAIR: serverKp.secretJson,
    });
    try {
      const creator = await connectWithSiws(srv.wsUrl);
      const buyer = await connectWithSiws(srv.wsUrl);
      try {
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "PAYOUT1" });
        await creator.client.waitForMsg("creatorDashboard", 5000);

        buyer.client.sendRaw({ t: "creatorBindRef", code: "PAYOUT1" });
        await new Promise((r) => setTimeout(r, 150));

        // 6 legendary keys × 100M × 1.75% = 10_500_000 lamports (>= 10_000_000 floor)
        for (let i = 0; i < 6; i++) {
          buyer.client.sendRaw({ t: "payNonce" });
          const { nonce } = await buyer.client.waitForMsg<{ t: "payNonce"; nonce: string }>("payNonce");
          const sig = fakeSig(30 + i);
          mockRpc.registerTx(
            sig,
            makeParsedTransferTx({
              from: buyer.pubkey,
              memo: `bb:key:legendary:${nonce}`,
              transfers: [{ to: treasury.pubkey, lamports: 100_000_000 }],
            }),
          );
          buyer.client.sendRaw({ t: "buyKey", rarity: "legendary", nonce, signature: sig });
          await buyer.client.waitForMsg("invState", 5000);
        }

        creator.client.sendRaw({ t: "creatorWithdraw", amountLamports: 10_000_000 });
        const wd = await creator.client.waitForMsg<{
          t: "creatorWithdrawn";
          amountLamports: number;
          txSig: string;
          explorerUrl: string;
        }>("creatorWithdrawn", 8000);
        assert.equal(wd.amountLamports, 10_000_000);
        assert.ok(typeof wd.txSig === "string" && wd.txSig.length >= 32);
        assert.match(wd.explorerUrl, /explorer\.solana\.com\/tx\//);
        assert.ok(mockRpc.sentTxs.includes(wd.txSig), "Withdraw must submit signed SOL transfer tx");
      } finally {
        await creator.client.close();
        await buyer.client.close();
      }
    } finally {
      await srv.close();
      await mockRpc.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F17-5",
    tier: 1,
    featureIds: [17],
    title: "Post-withdraw creatorGetDashboard balanceLamports equals server_custodied_credits - withdraws",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    await loadModule("apps/server/src/chain/payout.ts");
    const mockRpc = await startMockSolanaRpc();
    const treasury = makeSolanaKeypairEnv();
    const serverKp = makeSolanaKeypairEnv();
    const srv = await spawnIsolatedServer({
      SOLANA_RPC: mockRpc.url,
      TREASURY_PUBKEY: treasury.pubkey,
      SERVER_KEYPAIR: serverKp.secretJson,
    });
    try {
      const creator = await connectWithSiws(srv.wsUrl);
      const buyer = await connectWithSiws(srv.wsUrl);
      try {
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "AUDIT1" });
        await creator.client.waitForMsg("creatorDashboard", 5000);
        buyer.client.sendRaw({ t: "creatorBindRef", code: "AUDIT1" });
        await new Promise((r) => setTimeout(r, 150));

        for (let i = 0; i < 6; i++) {
          buyer.client.sendRaw({ t: "payNonce" });
          const { nonce } = await buyer.client.waitForMsg<{ t: "payNonce"; nonce: string }>("payNonce");
          const sig = fakeSig(40 + i);
          mockRpc.registerTx(
            sig,
            makeParsedTransferTx({
              from: buyer.pubkey,
              memo: `bb:key:legendary:${nonce}`,
              transfers: [{ to: treasury.pubkey, lamports: 100_000_000 }],
            }),
          );
          buyer.client.sendRaw({ t: "buyKey", rarity: "legendary", nonce, signature: sig });
          await buyer.client.waitForMsg("invState", 5000);
        }

        creator.client.sendRaw({ t: "creatorWithdraw", amountLamports: 10_000_000 });
        await creator.client.waitForMsg("creatorWithdrawn", 8000);

        creator.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await creator.client.waitForMsg<{
          t: "creatorDashboard";
          balanceLamports: number;
          totalAffiliateLamports: number;
        }>("creatorDashboard", 5000);
        assert.equal(dash.totalAffiliateLamports, 10_500_000);
        assert.equal(dash.balanceLamports, 500_000, "Remaining balance must equal 10_500_000 - 10_000_000");

        const db = openSqlite(srv.dbPath, { readOnly: true });
        try {
          const sumRow = db
            .prepare(
              "SELECT COALESCE(SUM(amount_lamports), 0) as net FROM creator_ledger WHERE creator_wallet = ? AND settled_onchain = 0",
            )
            .get(creator.pubkey) as { net: number };
          assert.equal(sumRow.net, 500_000);
        } finally {
          db.close();
        }
      } finally {
        await creator.client.close();
        await buyer.client.close();
      }
    } finally {
      await srv.close();
      await mockRpc.close();
    }
  },
);

// ============================================================================
// Feature #18: B4.3 `CreatorPanel.ts`, Top 3 VIP Donors & VIP Badges (T1-F18-1..5)
// ============================================================================

e2eCase(
  {
    id: "T1-F18-1",
    tier: 1,
    featureIds: [18],
    title: "creatorUpdatePolicy applies paused/disabledEvents/safeLast30s/ttsEnabled to ChaosDirector in < 300ms",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    await loadModule("apps/server/src/stream/director.ts");
    const srv = await spawnIsolatedServer();
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      try {
        host.sendRaw({ t: "creatorRegisterCode", code: "POL001" });
        await host.waitForMsg("creatorDashboard", 5000);

        const t0 = performance.now();
        host.sendRaw({
          t: "creatorUpdatePolicy",
          policy: {
            paused: true,
            disabledEvents: ["quake"],
            ttsEnabled: false,
            minAlertUsd: 2,
            safeLast30s: true,
            dropHypeThreshold: 100,
          },
        });
        const dash = await host.waitForMsg<{
          t: "creatorDashboard";
          policy: { paused: boolean; disabledEvents: string[]; ttsEnabled: boolean; minAlertUsd: number };
        }>((m) => m.t === "creatorDashboard" && (m.policy as { paused?: boolean })?.paused === true, 5000);
        const elapsed = performance.now() - t0;
        assert.ok(elapsed < 300, `creatorUpdatePolicy round-trip took ${elapsed.toFixed(1)}ms (>= 300ms)`);
        assert.deepEqual(dash.policy.disabledEvents, ["quake"]);
        assert.equal(dash.policy.ttsEnabled, false);
        assert.equal(dash.policy.minAlertUsd, 2);

        // Disabled/paused event must not fire immediately
        host.sendRaw({
          t: "streamTestTrigger",
          platform: "tiktok",
          action: "trigger_event",
          preferredEvent: "quake",
          senderName: "ViewerX",
          valueUsdEst: 5,
          rawLabel: "TikTok · Quake",
        });
        await assert.rejects(
          () => host.waitForMsg((m) => m.t === "crowdEvent" && m.option === "quake", 800),
          "Blocked/paused quake event must not activate",
        );
      } finally {
        await host.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F18-2",
    tier: 1,
    featureIds: [18],
    title: "CreatorPanel.ts implements share/OBS URLs, stream controls, policy toggles, withdraw UI, and builds cleanly",
  },
  async () => {
    const panelPath = join(WEB_DIR, "src", "ui", "screens", "CreatorPanel.ts");
    assert.ok(existsSync(panelPath), "Missing apps/web/src/ui/screens/CreatorPanel.ts");
    const src = readFileSync(panelPath, "utf8");
    assert.match(src, /shareUrl|\?ref=/, "CreatorPanel.ts must display affiliate share URL");
    assert.match(src, /overlayUrl|overlay\.html/, "CreatorPanel.ts must display OBS overlay URL");
    assert.match(src, /tiktok/i, "CreatorPanel.ts must include TikTok connect/test controls");
    assert.match(src, /twitch/i, "CreatorPanel.ts must include Twitch connect/test controls");
    assert.match(src, /creatorWithdraw|withdraw/i, "CreatorPanel.ts must include Withdraw SOL button");
    assert.match(src, /safeLast30s|paused/, "CreatorPanel.ts must include Safe Mode / pause toggle");
    await runWebBuildOnce();
  },
);

e2eCase(
  {
    id: "T1-F18-3",
    tier: 1,
    featureIds: [18],
    title: "Top 3 VIP Donors aggregation sorts descending across platforms and caps strictly at 3",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    await loadModule("apps/server/src/stream/director.ts");
    const srv = await spawnIsolatedServer();
    try {
      const { client: host } = await hostCreateAndStart(srv.wsUrl);
      const { overlay } = await connectOverlayForRoom(srv.wsUrl, host);
      try {
        const donors = [
          { platform: "tiktok", senderName: "Donor10", valueUsdEst: 10 },
          { platform: "twitch", senderName: "Donor25", valueUsdEst: 25 },
          { platform: "solana", senderName: "Donor05", valueUsdEst: 5 },
          { platform: "tiktok", senderName: "Donor02", valueUsdEst: 2 },
        ];
        for (const d of donors) {
          host.sendRaw({
            t: "streamTestTrigger",
            platform: d.platform,
            action: "cheer_burst",
            senderName: d.senderName,
            valueUsdEst: d.valueUsdEst,
            rawLabel: `${d.platform} · $${d.valueUsdEst}`,
          });
        }
        const top = await overlay.waitForMsg<{
          t: "topDonors";
          list: Array<{ name: string; platform: string; totalUsd: number }>;
        }>(
          (m) => m.t === "topDonors" && Array.isArray(m.list) && m.list.length === 3 && m.list[0]?.name === "Donor25",
          5000,
        );
        assert.deepEqual(
          top.list.map((x) => [x.name, x.totalUsd]),
          [
            ["Donor25", 25],
            ["Donor10", 10],
            ["Donor05", 5],
          ],
        );
      } finally {
        await host.close();
        await overlay.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T1-F18-4",
    tier: 1,
    featureIds: [18],
    title: "OBS Overlay v2 renders Top 3 VIP Donors widget safely and compiles cleanly",
  },
  async () => {
    const ovTs = readFileSync(join(WEB_DIR, "src", "editors", "overlay.ts"), "utf8");
    const ovHtml = getBuildOverlayHtml();
    assert.match(ovTs, /topDonors/, "editors/overlay.ts must handle S2C topDonors");
    assert.match(`${ovHtml}\n${ovTs}`, /vip|donor/i, "OBS Overlay v2 must render Top 3 VIP Donors widget");
    assert.match(ovTs, /esc\(/, "editors/overlay.ts must escape donor names via esc()");
    await runWebBuildOnce();
  },
);

e2eCase(
  {
    id: "T1-F18-5",
    tier: 1,
    featureIds: [18],
    title: "In-match RosterEntry assigns vipRank (1..3) to Top 3 VIP Donors and leaves non-VIP undefined",
  },
  async () => {
    const sceneKit = readFileSync(join(WEB_DIR, "src", "engine", "scene-kit.ts"), "utf8");
    assert.match(sceneKit, /vipRank/, "scene-kit.ts AnimalView must render VIP badge for vipRank");

    const mockRpc = await startMockSolanaRpc();
    const treasury = makeSolanaKeypairEnv();
    const srv = await spawnIsolatedServer({
      SOLANA_RPC: mockRpc.url,
      TREASURY_PUBKEY: treasury.pubkey,
    });
    try {
      const hostKp = createTestKeypair();
      const vipKp = createTestKeypair();
      const nonVipKp = createTestKeypair();

      // Match 1: vipKp donates so they become Top 1 VIP Donor for hostKp
      const m1 = await hostCreateAndStart(srv.wsUrl, { keypair: hostKp, donatePct: 70 });
      m1.client.sendRaw({ t: "creatorRegisterCode", code: "VIPHOST1" });
      await m1.client.waitForMsg("creatorDashboard", 5000);

      const donor = await connectWithSiws(srv.wsUrl, vipKp);
      try {
        donor.client.sendRaw({ t: "spectate", code: m1.code });
        const dcfg = await donor.client.waitForMsg<{ t: "donateCfg"; matchId: string }>("donateCfg");
        donor.client.sendRaw({ t: "payNonce" });
        const { nonce } = await donor.client.waitForMsg<{ t: "payNonce"; nonce: string }>("payNonce");
        const sig = fakeSig(51);
        mockRpc.registerTx(
          sig,
          makeParsedTransferTx({
            from: donor.pubkey,
            memo: `bb:don:${dcfg.matchId}:fireworks:${nonce}`,
            transfers: [
              { to: treasury.pubkey, lamports: 3_000_000 },
              { to: m1.pubkey, lamports: 7_000_000 },
            ],
          }),
        );
        donor.client.sendRaw({ t: "donate", pack: "fireworks", nonce, signature: sig });
        await donor.client.waitForMsg("donated", 5000);
      } finally {
        await donor.client.close();
        await m1.client.close();
      }

      // Match 2: vipKp and nonVipKp join hostKp's new match -> roster carries vipRank
      const host2 = await connectWithSiws(srv.wsUrl, hostKp);
      const vipPlayer = await connectWithSiws(srv.wsUrl, vipKp);
      const normPlayer = await connectWithSiws(srv.wsUrl, nonVipKp);
      try {
        host2.client.sendRaw({ t: "create", name: "HostVIP", animal: "bear", mode: "squad", bots: true });
        const lob = await host2.client.waitForMsg<{ t: "lobby"; code: string }>("lobby");

        vipPlayer.client.sendRaw({ t: "join", code: lob.code, name: "VIPFan", animal: "cat" });
        await vipPlayer.client.waitForMsg("lobby");
        vipPlayer.client.sendRaw({ t: "ready", on: true });

        normPlayer.client.sendRaw({ t: "join", code: lob.code, name: "NormFan", animal: "pig" });
        await normPlayer.client.waitForMsg("lobby");
        normPlayer.client.sendRaw({ t: "ready", on: true });

        host2.client.sendRaw({ t: "start" });
        const roster = await host2.client.waitForMsg<{
          t: "roster";
          entries: Array<{ name: string; vipRank?: number }>;
        }>("roster", 8000);

        const vipEntry = roster.entries.find((e) => e.name === "VIPFan");
        const normEntry = roster.entries.find((e) => e.name === "NormFan");
        assert.equal(vipEntry?.vipRank, 1, "Top 1 donor must receive vipRank === 1 in RosterEntry");
        assert.equal(normEntry?.vipRank, undefined, "Non-VIP player must have vipRank === undefined");
      } finally {
        await host2.client.close();
        await vipPlayer.client.close();
        await normPlayer.client.close();
      }
    } finally {
      await srv.close();
      await mockRpc.close();
    }
  },
);

await runRegisteredCases("tier1-b2-b4");
