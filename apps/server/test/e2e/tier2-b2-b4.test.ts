import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import os from "node:os";
import { extname, join, normalize, resolve } from "node:path";
import WebSocket, { WebSocketServer } from "ws";
import {
  REPO_ROOT,
  SERVER_DIR,
  WEB_DIR,
  WsClient,
  connectWithSiws,
  createIsolatedEnv,
  createTestKeypair,
  e2eCase,
  execWsl,
  httpText,
  loadModule,
  openSqlite,
  requireExport,
  runCli,
  runRegisteredCases,
  spawnIsolatedServer,
  type IsolatedServer,
} from "./harness.ts";

// ============================================================================
// Shared Helpers (Typecheck-Safe, Isolated, Fail-Fast)
// ============================================================================

const BB_MARKET_DIR = join(REPO_ROOT, "programs", "bb-market");

function requireBbMarketProgram(): string {
  assert.ok(
    existsSync(BB_MARKET_DIR),
    `Missing programs/bb-market/ at ${BB_MARKET_DIR} — Anchor bb-market program not yet implemented`,
  );
  const libCandidates = [
    join(BB_MARKET_DIR, "programs", "bb-market", "src", "lib.rs"),
    join(BB_MARKET_DIR, "src", "lib.rs"),
  ];
  const libPath = libCandidates.find((p) => existsSync(p));
  assert.ok(libPath, `Missing bb-market Rust source under ${BB_MARKET_DIR}`);
  return libPath;
}

let cachedAnchorTestResult: Promise<{ code: number; stdout: string; stderr: string }> | null = null;

async function runBbMarketAnchorTestsOnce(): Promise<{ code: number; stdout: string; stderr: string }> {
  requireBbMarketProgram();
  if (!cachedAnchorTestResult) {
    cachedAnchorTestResult = (async () => {
      const hasSo =
        existsSync(join(BB_MARKET_DIR, "target", "deploy", "bb_market.so")) ||
        existsSync(join(REPO_ROOT, "programs", "target", "deploy", "bb_market.so"));
      const wslDir = BB_MARKET_DIR.replace(/^([A-Za-z]):/, (_, d: string) => `/mnt/${d.toLowerCase()}`).replace(/\\/g, "/");
      const cmd = hasSo
        ? `cd "${wslDir}" && export PATH="$HOME/.local/share/solana/install/active_release/bin:$HOME/.cargo/bin:$PATH" && anchor test --skip-build`
        : `cd "${wslDir}" && export PATH="$HOME/.local/share/solana/install/active_release/bin:$HOME/.cargo/bin:$PATH" && anchor test`;
      return await execWsl(cmd, 120_000);
    })();
  }
  const res = await cachedAnchorTestResult;
  assert.equal(
    res.code,
    0,
    `bb-market anchor test failed (code=${res.code}):\n${res.stdout.slice(-1200)}\n${res.stderr.slice(-1200)}`,
  );
  return res;
}

async function runIsolatedTsx(
  scriptBody: string,
  extraEnv?: Record<string, string>,
  timeoutMs = 20_000,
): Promise<{ stdout: string; stderr: string; dbPath: string }> {
  const iso = await createIsolatedEnv();
  try {
    const res = await runCli(
      process.execPath,
      ["--import", "tsx", "--input-type=module", "-e", scriptBody],
      {
        cwd: SERVER_DIR,
        env: {
          ...iso.env,
          PROFILE: "hackathon_full",
          LOOTSTORE_FILE: join(iso.dir, "loot.json"),
          PAYSTORE_FILE: join(iso.dir, "pay.json"),
          FANSTORE_FILE: join(iso.dir, "fan.json"),
          ...(extraEnv ?? {}),
        },
        timeoutMs,
      },
    );
    assert.equal(
      res.code,
      0,
      `Isolated tsx script failed (code=${res.code}):\n--- stdout ---\n${res.stdout}\n--- stderr ---\n${res.stderr}`,
    );
    return { stdout: res.stdout, stderr: res.stderr, dbPath: iso.dbPath };
  } finally {
    await iso.cleanup();
  }
}

async function createAndStartMatch(
  srv: IsolatedServer,
  opts?: { name?: string; durationSec?: number; withKeypair?: boolean; fid?: string },
): Promise<{ host: WsClient; pubkey?: string; code: string; overlayKey: string }> {
  let host: WsClient;
  let pubkey: string | undefined;
  if (opts?.withKeypair) {
    const siws = await connectWithSiws(srv.wsUrl, createTestKeypair(), opts.fid);
    host = siws.client;
    pubkey = siws.pubkey;
  } else {
    host = await WsClient.connect(srv.wsUrl);
    await host.waitForMsg("welcome");
  }
  try {
    host.drain();
    host.sendRaw({
      t: "create",
      name: opts?.name ?? "StreamerHost",
      animal: "bear",
      mode: "duo",
      bots: true,
      map: "harbor_sunset",
      room: {
        visibility: "public",
        durationSec: opts?.durationSec ?? 300,
      },
    });
    const lobby = await host.waitForMsg<{ t: "lobby"; code: string }>("lobby");
    host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
    const ov = await host.waitForMsg<{ t: "overlayKey"; code: string; key: string }>("overlayKey");
    host.sendRaw({ t: "start" });
    await host.waitForMsg("start");
    return { host, pubkey, code: lobby.code, overlayKey: ov.key };
  } catch (err) {
    await host.close();
    throw err;
  }
}

async function siwsGrantAndGetInv(
  srv: IsolatedServer,
  name = "Trader",
): Promise<{
  client: WsClient;
  pubkey: string;
  items: Array<{ instanceId: string; itemId: string; rarity: string; listedId: string | null }>;
}> {
  const { client, pubkey } = await connectWithSiws(srv.wsUrl, createTestKeypair());
  try {
    client.drain();
    client.sendRaw({ t: "adminGrant" });
    const inv = await client.waitForMsg<{
      t: "invState";
      items: Array<{ instanceId: string; itemId: string; rarity: string; listedId: string | null }>;
    }>("invState", 8000);
    assert.ok(inv.items.length > 0, `${name} adminGrant returned empty items`);
    return { client, pubkey, items: inv.items };
  } catch (err) {
    await client.close();
    throw err;
  }
}

function findChromeBinary(): string {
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
  const hit = candidates.find((p) => p && existsSync(p));
  assert.ok(hit, "Chrome/Edge binary not found for headless OBS Overlay verification");
  return hit;
}

interface CdpSession {
  evaluate: <T = unknown>(expr: string) => Promise<T>;
  navigate: (url: string) => Promise<void>;
  pageErrors: string[];
  close: () => Promise<void>;
}

async function openHeadlessOverlayPage(
  url: string,
  preloadScript?: string,
): Promise<CdpSession> {
  const chromePath = findChromeBinary();
  const userDataDir = mkdtempSync(join(os.tmpdir(), "bb-e2e-chrome-"));
  const proc = spawn(
    chromePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--mute-audio",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
  );

  let closed = false;
  let ws: WebSocket | null = null;
  const pageErrors: string[] = [];

  const cleanup = async () => {
    if (closed) return;
    closed = true;
    try {
      ws?.close();
    } catch {
      /* ignore */
    }
    if (!proc.killed && proc.pid) {
      if (process.platform === "win32") {
        await new Promise<void>((res) => {
          const k = spawn("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
          k.on("exit", () => res());
          k.on("error", () => res());
        });
      } else {
        try {
          proc.kill("SIGKILL");
        } catch {
          /* ignore */
        }
      }
    }
    for (let i = 0; i < 10; i++) {
      try {
        rmSync(userDataDir, { recursive: true, force: true });
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 80));
      }
    }
  };

  try {
    const devToolsBase = await new Promise<string>((resolveUrl, rejectUrl) => {
      let stderr = "";
      const timer = setTimeout(
        () => rejectUrl(new Error(`Timed out waiting for Chrome DevTools URL. stderr=${stderr}`)),
        12_000,
      );
      proc.stderr?.on("data", (d: Buffer) => {
        stderr += d.toString("utf8");
        const m = stderr.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[^\s]+)/);
        if (m) {
          clearTimeout(timer);
          const u = new URL(m[1]);
          resolveUrl(`http://127.0.0.1:${u.port}`);
        }
      });
      proc.on("exit", (code) => {
        clearTimeout(timer);
        rejectUrl(new Error(`Chrome exited early (code=${code}). stderr=${stderr}`));
      });
    });

    const listRes = await fetch(`${devToolsBase}/json/list`, { signal: AbortSignal.timeout(5000) });
    const targets = (await listRes.json()) as Array<{ type: string; webSocketDebuggerUrl: string }>;
    const pageTarget = targets.find((t) => t.type === "page");
    assert.ok(pageTarget?.webSocketDebuggerUrl, "No page target found in headless Chrome");

    ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise<void>((res, rej) => {
      ws!.once("open", () => res());
      ws!.once("error", rej);
    });

    let seq = 0;
    const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
    ws.on("message", (raw) => {
      const msg = JSON.parse(raw.toString("utf8")) as {
        id?: number;
        result?: unknown;
        error?: { message?: string };
        method?: string;
        params?: { exceptionDetails?: { text?: string; exception?: { description?: string } } };
      };
      if (msg.method === "Runtime.exceptionThrown") {
        const txt =
          msg.params?.exceptionDetails?.exception?.description ??
          msg.params?.exceptionDetails?.text ??
          "Runtime exception";
        pageErrors.push(txt);
      }
      if (typeof msg.id === "number") {
        const p = pending.get(msg.id);
        if (p) {
          pending.delete(msg.id);
          if (msg.error) p.reject(new Error(msg.error.message ?? "CDP error"));
          else p.resolve(msg.result);
        }
      }
    });

    const call = (method: string, params?: Record<string, unknown>) =>
      new Promise<unknown>((res, rej) => {
        const id = ++seq;
        const timer = setTimeout(() => {
          pending.delete(id);
          rej(new Error(`CDP timeout on ${method}`));
        }, 8000);
        pending.set(id, {
          resolve: (v) => {
            clearTimeout(timer);
            res(v);
          },
          reject: (e) => {
            clearTimeout(timer);
            rej(e);
          },
        });
        ws!.send(JSON.stringify({ id, method, params: params ?? {} }));
      });

    await call("Page.enable");
    await call("Runtime.enable");
    if (preloadScript) {
      await call("Page.addScriptToEvaluateOnNewDocument", { source: preloadScript });
    }

    const evaluate = async <T = unknown>(expression: string): Promise<T> => {
      const r = (await call("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      })) as { result?: { value?: T }; exceptionDetails?: { text?: string } };
      if (r.exceptionDetails) {
        throw new Error(`Page eval error: ${r.exceptionDetails.text ?? "unknown"}`);
      }
      return r.result?.value as T;
    };

    const navigate = async (targetUrl: string) => {
      await call("Page.navigate", { url: targetUrl });
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        const ready = await evaluate<string>("document.readyState").catch(() => "");
        if (ready === "complete") break;
        await new Promise((r) => setTimeout(r, 50));
      }
    };

    await navigate(url);
    return { evaluate, navigate, pageErrors, close: cleanup };
  } catch (err) {
    await cleanup();
    throw err;
  }
}

async function startMockOverlayServer(): Promise<{
  baseUrl: string;
  waitForSub: (timeoutMs?: number) => Promise<{ code: string; key: string }>;
  sendS2C: (msg: Record<string, unknown>) => void;
  close: () => Promise<void>;
}> {
  const distDir = join(WEB_DIR, "dist");
  assert.ok(existsSync(join(distDir, "overlay.html")), "apps/web/dist/overlay.html missing — run web build");
  const MIME: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".json": "application/json",
    ".woff2": "font/woff2",
  };
  const srv = createServer((req: IncomingMessage, res: ServerResponse) => {
    const u = new URL(req.url ?? "/", "http://127.0.0.1");
    const rel = normalize(u.pathname === "/" ? "/index.html" : u.pathname).replace(/^(\.\.[/\\])+/, "");
    const abs = resolve(distDir, "." + rel);
    if (!abs.startsWith(distDir) || !existsSync(abs)) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[extname(abs)] ?? "application/octet-stream" });
    res.end(readFileSync(abs));
  });
  const wss = new WebSocketServer({ server: srv, path: "/ws" });
  const clients = new Set<WebSocket>();
  let subWaiter: ((v: { code: string; key: string }) => void) | null = null;
  let lastSub: { code: string; key: string } | null = null;

  wss.on("connection", (ws) => {
    clients.add(ws);
    ws.on("close", () => clients.delete(ws));
    ws.on("message", (raw) => {
      try {
        const m = JSON.parse(raw.toString("utf8")) as { t?: string; code?: string; key?: string };
        if (m.t === "overlaySub") {
          lastSub = { code: String(m.code ?? ""), key: String(m.key ?? "") };
          subWaiter?.(lastSub);
          subWaiter = null;
        }
      } catch {
        /* ignore */
      }
    });
  });

  await new Promise<void>((res) => srv.listen(0, "127.0.0.1", () => res()));
  const addr = srv.address();
  assert.ok(addr && typeof addr !== "string");
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    waitForSub: async (timeoutMs = 5000) => {
      if (lastSub) return lastSub;
      return await new Promise((res, rej) => {
        const t = setTimeout(() => rej(new Error("Timed out waiting for overlaySub")), timeoutMs);
        subWaiter = (v) => {
          clearTimeout(t);
          res(v);
        };
      });
    },
    sendS2C: (msg) => {
      const data = JSON.stringify(msg);
      for (const c of clients) {
        if (c.readyState === WebSocket.OPEN) c.send(data);
      }
    },
    close: async () => {
      for (const c of clients) c.terminate();
      await new Promise<void>((res) => wss.close(() => res()));
      await new Promise<void>((res) => srv.close(() => res()));
    },
  };
}

function installWebDomShim(elementsById: Record<string, { innerHTML: string; hidden?: boolean }>): () => void {
  const g = globalThis as Record<string, unknown>;
  const prevDoc = g.document;
  const prevStorage = g.localStorage;
  const prevLocation = g.location;
  const store = new Map<string, string>();
  const makeDummyEl = (id: string) => ({
    id,
    innerHTML: "",
    textContent: "",
    value: "",
    checked: false,
    disabled: false,
    dataset: {} as Record<string, string>,
    style: {} as Record<string, string>,
    onclick: null as unknown,
    onchange: null as unknown,
    classList: {
      contains: () => false,
      add: () => {},
      remove: () => {},
      toggle: () => false,
    },
    querySelector: () => makeDummyEl("q"),
    querySelectorAll: () => [],
    addEventListener: () => {},
  });
  const backing = new Map<string, ReturnType<typeof makeDummyEl>>();
  for (const [k, v] of Object.entries(elementsById)) {
    const el = makeDummyEl(k);
    el.innerHTML = v.innerHTML;
    backing.set(k, el);
  }
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  g.location = { search: "", protocol: "http:", host: "127.0.0.1", origin: "http://127.0.0.1" };
  g.document = {
    getElementById: (id: string) => {
      let el = backing.get(id);
      if (!el) {
        el = makeDummyEl(id);
        backing.set(id, el);
      }
      return el;
    },
    querySelector: () => makeDummyEl("docq"),
    querySelectorAll: () => [],
    createElement: (tag: string) => makeDummyEl(tag),
  };
  return () => {
    g.document = prevDoc;
    g.localStorage = prevStorage;
    g.location = prevLocation;
  };
}

// ============================================================================
// Feature #9: B2.1 bb-market Config, Fixed Listing & 3.5% Split (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F09-1",
    tier: 2,
    featureIds: [9],
    title: "Odd lamports fee split (gross=1001, 999) conserves exact lamports with/without affiliate",
  },
  async () => {
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const fees = requireExport<{ totalFeeBps: number; affiliateShareBps: number }>(
      lootMod,
      "MARKET_FEES",
      "packages/shared/src/loot.ts",
    );
    const splitSaleProceeds = requireExport<
      (gross: number, hasAff: boolean) => { sellerNet: number; platformFee: number; affiliateFee: number }
    >(lootMod, "splitSaleProceeds", "packages/shared/src/loot.ts");

    assert.equal(fees.totalFeeBps, 350, "MARKET_FEES.totalFeeBps must be 350 (3.5%)");
    assert.equal(fees.affiliateShareBps, 175, "MARKET_FEES.affiliateShareBps must be 175 (1.75%)");

    const aff1001 = splitSaleProceeds(1001, true);
    assert.deepEqual(aff1001, { sellerNet: 966, platformFee: 18, affiliateFee: 17 });
    assert.equal(aff1001.sellerNet + aff1001.platformFee + aff1001.affiliateFee, 1001);

    const noAff1001 = splitSaleProceeds(1001, false);
    assert.deepEqual(noAff1001, { sellerNet: 966, platformFee: 35, affiliateFee: 0 });
    assert.equal(noAff1001.sellerNet + noAff1001.platformFee + noAff1001.affiliateFee, 1001);

    const aff999 = splitSaleProceeds(999, true);
    assert.deepEqual(aff999, { sellerNet: 965, platformFee: 17, affiliateFee: 17 });
    assert.equal(aff999.sellerNet + aff999.platformFee + aff999.affiliateFee, 999);
  },
);

e2eCase(
  {
    id: "T2-F09-2",
    tier: 2,
    featureIds: [9],
    title: "Dust price split (grossLamports = 1 and 0) has zero underflow and exact sum",
  },
  async () => {
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const splitSaleProceeds = requireExport<
      (gross: number, hasAff: boolean) => { sellerNet: number; platformFee: number; affiliateFee: number }
    >(lootMod, "splitSaleProceeds", "packages/shared/src/loot.ts");

    for (const hasAff of [true, false]) {
      const r1 = splitSaleProceeds(1, hasAff);
      assert.deepEqual(r1, { sellerNet: 1, platformFee: 0, affiliateFee: 0 });
      assert.equal(r1.sellerNet + r1.platformFee + r1.affiliateFee, 1);

      const r0 = splitSaleProceeds(0, hasAff);
      assert.deepEqual(r0, { sellerNet: 0, platformFee: 0, affiliateFee: 0 });
      assert.equal(r0.sellerNet + r0.platformFee + r0.affiliateFee, 0);
    }
  },
);

e2eCase(
  {
    id: "T2-F09-3",
    tier: 2,
    featureIds: [9],
    title: "Self-buy attempt (buyer === seller) rejected on bb-market::buy_now and marketstore/completeFixedBuy",
  },
  async () => {
    const libPath = requireBbMarketProgram();
    const rustSrc = readFileSync(libPath, "utf8");
    assert.match(rustSrc, /pub fn buy_now\b/, "bb-market missing buy_now instruction");
    await runBbMarketAnchorTestsOnce();

    // Verify server-side self-buy rejection in isolated marketstore/lootstore
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import { grantLootItem, createMarketListing, completeFixedBuy, getListing } from "./src/storage/lootstore.js";
      const item = grantLootItem("w:SELLER1", "wood_log", "admin");
      const listed = createMarketListing({
        playerId: "w:SELLER1",
        wallet: "SELLER1",
        sellerName: "Seller",
        instanceId: item.instanceId,
        kind: "fixed",
        priceLamports: 4_000_000,
      });
      assert.equal(listed.ok, true);
      const selfBuy = completeFixedBuy("w:SELLER1", listed.listingId);
      assert.equal(selfBuy.ok, false, "Self-buy must be rejected");
      const active = getListing(listed.listingId);
      assert.ok(active && active.listingId === listed.listingId, "Listing must remain active after self-buy rejection");
    `);
  },
);

e2eCase(
  {
    id: "T2-F09-4",
    tier: 2,
    featureIds: [9],
    title: "Listing below floorLamports rejected (common 3_999_999, legendary 149_999_999); exact 4_000_000 accepted",
  },
  async () => {
    requireBbMarketProgram();
    await runBbMarketAnchorTestsOnce();

    const srv = await spawnIsolatedServer();
    try {
      const seller = await siwsGrantAndGetInv(srv, "FloorSeller");
      try {
        const commonItem = seller.items.find((i) => i.rarity === "common");
        const legItem = seller.items.find((i) => i.rarity === "legendary");
        assert.ok(commonItem && legItem, "Expected both common and legendary items from adminGrant");

        seller.client.drain();
        seller.client.sendRaw({
          t: "marketList",
          instanceId: commonItem.instanceId,
          kind: "fixed",
          priceLamports: 3_999_999,
        });
        const errCommon = await seller.client.waitForError("LIST_FAILED");
        assert.equal(errCommon.code, "LIST_FAILED");

        seller.client.drain();
        seller.client.sendRaw({
          t: "marketList",
          instanceId: legItem.instanceId,
          kind: "fixed",
          priceLamports: 149_999_999,
        });
        const errLeg = await seller.client.waitForError("LIST_FAILED");
        assert.equal(errLeg.code, "LIST_FAILED");

        seller.client.drain();
        seller.client.sendRaw({
          t: "marketList",
          instanceId: commonItem.instanceId,
          kind: "fixed",
          priceLamports: 4_000_000,
        });
        const mkt = await seller.client.waitForMsg<{
          t: "marketState";
          listings: Array<{ instanceId: string; priceLamports: number }>;
        }>("marketState");
        const found = mkt.listings.find((l) => l.instanceId === commonItem.instanceId);
        assert.ok(found && found.priceLamports === 4_000_000, "Exact floorLamports listing must succeed");
      } finally {
        await seller.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F09-5",
    tier: 2,
    featureIds: [9],
    title: "Unauthorized cancel_listing by non-seller AND cancelling auction with bid_count >= 1 both rejected",
  },
  async () => {
    const libPath = requireBbMarketProgram();
    const rustSrc = readFileSync(libPath, "utf8");
    assert.match(rustSrc, /pub fn cancel_listing\b/, "bb-market missing cancel_listing instruction");
    await runBbMarketAnchorTestsOnce();

    const srv = await spawnIsolatedServer();
    try {
      const seller = await siwsGrantAndGetInv(srv, "CancelSeller");
      const attacker = await connectWithSiws(srv.wsUrl, createTestKeypair());
      const bidder = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        const item1 = seller.items[0];
        const item2 = seller.items[1];
        assert.ok(item1 && item2);

        seller.client.drain();
        seller.client.sendRaw({ t: "marketList", instanceId: item1.instanceId, kind: "fixed", priceLamports: 10_000_000 });
        const mkt1 = await seller.client.waitForMsg<{
          t: "marketState";
          listings: Array<{ listingId: string; instanceId: string }>;
        }>("marketState");
        const fixedId = mkt1.listings.find((l) => l.instanceId === item1.instanceId)?.listingId;
        assert.ok(fixedId);

        attacker.client.drain();
        attacker.client.sendRaw({ t: "marketCancel", listingId: fixedId });
        const unauthErr = await attacker.client.waitForError("CANCEL_FAILED");
        assert.equal(unauthErr.code, "CANCEL_FAILED");

        seller.client.drain();
        seller.client.sendRaw({
          t: "marketList",
          instanceId: item2.instanceId,
          kind: "auction",
          priceLamports: 10_000_000,
          durationSec: 300,
        });
        const mkt2 = await seller.client.waitForMsg<{
          t: "marketState";
          listings: Array<{ listingId: string; instanceId: string }>;
        }>("marketState");
        const aucId = mkt2.listings.find((l) => l.instanceId === item2.instanceId)?.listingId;
        assert.ok(aucId);

        bidder.client.drain();
        bidder.client.sendRaw({ t: "marketBid", listingId: aucId, bidLamports: 10_000_000 });
        await bidder.client.waitForMsg("marketState");

        seller.client.drain();
        seller.client.sendRaw({ t: "marketCancel", listingId: aucId });
        const bidCancelErr = await seller.client.waitForError("CANCEL_FAILED");
        assert.equal(bidCancelErr.code, "CANCEL_FAILED");
      } finally {
        await Promise.all([seller.client.close(), attacker.client.close(), bidder.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

// ============================================================================
// Feature #10: B2.2 bb-market Escrowed Auctions & Offers (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F10-1",
    tier: 2,
    featureIds: [10],
    title: "Self-bid (bidder === seller) rejected on bb-market::place_bid (ConstraintViolated) and WS marketBid",
  },
  async () => {
    const libPath = requireBbMarketProgram();
    const rustSrc = readFileSync(libPath, "utf8");
    assert.match(rustSrc, /pub fn place_bid\b/, "bb-market missing place_bid instruction");
    await runBbMarketAnchorTestsOnce();

    const srv = await spawnIsolatedServer();
    try {
      const seller = await siwsGrantAndGetInv(srv, "SelfBidder");
      try {
        const item = seller.items[0];
        seller.client.drain();
        seller.client.sendRaw({
          t: "marketList",
          instanceId: item.instanceId,
          kind: "auction",
          priceLamports: 10_000_000,
          durationSec: 300,
        });
        const mkt = await seller.client.waitForMsg<{
          t: "marketState";
          listings: Array<{ listingId: string; instanceId: string }>;
        }>("marketState");
        const aucId = mkt.listings.find((l) => l.instanceId === item.instanceId)!.listingId;

        seller.client.drain();
        seller.client.sendRaw({ t: "marketBid", listingId: aucId, bidLamports: 15_000_000 });
        const err = await seller.client.waitForError("BID_FAILED");
        assert.equal(err.code, "BID_FAILED");

        seller.client.sendRaw({ t: "getMarket" });
        const after = await seller.client.waitForMsg<{
          t: "marketState";
          listings: Array<{ listingId: string; bidCount: number; highestBidLamports: number }>;
        }>("marketState");
        const row = after.listings.find((l) => l.listingId === aucId)!;
        assert.equal(row.bidCount, 0);
        assert.equal(row.highestBidLamports, 0);
      } finally {
        await seller.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F10-2",
    tier: 2,
    featureIds: [10],
    title: "Bid increment floor enforces max(+5%, +5_000_000 lamports): 100M->105M and 10M->15M",
  },
  async () => {
    requireBbMarketProgram();
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const fees = requireExport<{ minBidStepPct: number; minBidStepLamports: number }>(
      lootMod,
      "MARKET_FEES",
      "packages/shared/src/loot.ts",
    );
    assert.equal(fees.minBidStepPct, 0.05);
    assert.equal(fees.minBidStepLamports, 5_000_000);
    await runBbMarketAnchorTestsOnce();

    const srv = await spawnIsolatedServer();
    try {
      const seller = await siwsGrantAndGetInv(srv, "IncSeller");
      const b1 = await connectWithSiws(srv.wsUrl, createTestKeypair());
      const b2 = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        const [itA, itB] = seller.items;
        seller.client.drain();
        seller.client.sendRaw({ t: "marketList", instanceId: itA.instanceId, kind: "auction", priceLamports: 100_000_000, durationSec: 300 });
        const mktA = await seller.client.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; instanceId: string }> }>("marketState");
        const aucA = mktA.listings.find((l) => l.instanceId === itA.instanceId)!.listingId;

        seller.client.drain();
        seller.client.sendRaw({ t: "marketList", instanceId: itB.instanceId, kind: "auction", priceLamports: 10_000_000, durationSec: 300 });
        const mktB = await seller.client.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; instanceId: string }> }>("marketState");
        const aucB = mktB.listings.find((l) => l.instanceId === itB.instanceId)!.listingId;

        // Auction A (100M): 104_999_999 rejected, 105_000_000 accepted
        b1.client.sendRaw({ t: "marketBid", listingId: aucA, bidLamports: 100_000_000 });
        await b1.client.waitForMsg("marketState");

        b2.client.drain();
        b2.client.sendRaw({ t: "marketBid", listingId: aucA, bidLamports: 104_999_999 });
        await b2.client.waitForError("BID_FAILED");

        b2.client.drain();
        b2.client.sendRaw({ t: "marketBid", listingId: aucA, bidLamports: 105_000_000 });
        const mktA2 = await b2.client.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; highestBidLamports: number }> }>("marketState");
        assert.equal(mktA2.listings.find((l) => l.listingId === aucA)?.highestBidLamports, 105_000_000);

        // Auction B (10M): +5% (10_500_000) is below +5_000_000 floor -> MUST be rejected; 15_000_000 accepted
        b1.client.sendRaw({ t: "marketBid", listingId: aucB, bidLamports: 10_000_000 });
        await b1.client.waitForMsg("marketState");

        b2.client.drain();
        b2.client.sendRaw({ t: "marketBid", listingId: aucB, bidLamports: 10_500_000 });
        await b2.client.waitForError("BID_FAILED");

        b2.client.drain();
        b2.client.sendRaw({ t: "marketBid", listingId: aucB, bidLamports: 15_000_000 });
        const mktB2 = await b2.client.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; highestBidLamports: number }> }>("marketState");
        assert.equal(mktB2.listings.find((l) => l.listingId === aucB)?.highestBidLamports, 15_000_000);
      } finally {
        await Promise.all([seller.client.close(), b1.client.close(), b2.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F10-3",
    tier: 2,
    featureIds: [10],
    title: "Anti-Snipe boundary: bid at 61s does not extend; <=60s extends +60s; capped at +600s",
  },
  async () => {
    requireBbMarketProgram();
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const fees = requireExport<{ antiSnipeSec: number; antiSnipeMaxExtSec: number }>(
      lootMod,
      "MARKET_FEES",
      "packages/shared/src/loot.ts",
    );
    assert.equal(fees.antiSnipeSec, 60);
    assert.equal(fees.antiSnipeMaxExtSec, 600);
    await runBbMarketAnchorTestsOnce();

    const srv = await spawnIsolatedServer();
    try {
      const seller = await siwsGrantAndGetInv(srv, "SnipeSeller");
      const b1 = await connectWithSiws(srv.wsUrl, createTestKeypair());
      const b2 = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        const item = seller.items[0];
        seller.client.drain();
        seller.client.sendRaw({ t: "marketList", instanceId: item.instanceId, kind: "auction", priceLamports: 10_000_000, durationSec: 300 });
        const mkt = await seller.client.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; instanceId: string; endsAt: number }> }>("marketState");
        const row = mkt.listings.find((l) => l.instanceId === item.instanceId)!;
        const aucId = row.listingId;

        b1.client.sendRaw({ t: "marketBid", listingId: aucId, bidLamports: 10_000_000 });
        await b1.client.waitForMsg("marketState");

        // Set ends_at to +62_000ms (> 60s remaining) and bid -> NO extension
        const db = openSqlite(srv.dbPath);
        let initialEndsAt = 0;
        try {
          const r = db.prepare("SELECT created_at, ends_at FROM market_listings WHERE listing_id = ?").get(aucId) as {
            created_at: number;
            ends_at: number;
          };
          initialEndsAt = r.ends_at;
          const target62s = Date.now() + 62_000;
          db.prepare("UPDATE market_listings SET ends_at = ? WHERE listing_id = ?").run(target62s, aucId);
        } finally {
          db.close();
        }

        b2.client.drain();
        b2.client.sendRaw({ t: "marketBid", listingId: aucId, bidLamports: 20_000_000 });
        const mktNoExt = await b2.client.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; endsAt: number }> }>("marketState");
        const endsNoExt = mktNoExt.listings.find((l) => l.listingId === aucId)!.endsAt;
        assert.ok(endsNoExt <= Date.now() + 63_000, `Bid at >60s must NOT extend endsAt (got delta=${endsNoExt - Date.now()}ms)`);

        // Set ends_at to +58_000ms (<= 60s remaining) and bid -> MUST extend +60_000ms
        const db2 = openSqlite(srv.dbPath);
        const beforeSnipe = Date.now() + 58_000;
        try {
          db2.prepare("UPDATE market_listings SET ends_at = ? WHERE listing_id = ?").run(beforeSnipe, aucId);
        } finally {
          db2.close();
        }

        b1.client.drain();
        b1.client.sendRaw({ t: "marketBid", listingId: aucId, bidLamports: 30_000_000 });
        const mktExt = await b1.client.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; endsAt: number }> }>("marketState");
        const endsExt = mktExt.listings.find((l) => l.listingId === aucId)!.endsAt;
        assert.ok(
          endsExt >= beforeSnipe + 55_000,
          `Bid at <=60s must extend endsAt by +60s (before=${beforeSnipe}, after=${endsExt})`,
        );

        // Repeated snipe bids must never push ends_at beyond initial_ends_at + 600s
        assert.ok(initialEndsAt > 0);
        const db3 = openSqlite(srv.dbPath);
        try {
          db3.prepare("UPDATE market_listings SET ends_at = ? WHERE listing_id = ?").run(Date.now() + 30_000, aucId);
        } finally {
          db3.close();
        }
        let latestEnds = endsExt;
        for (let i = 0; i < 11; i++) {
          const bidder = i % 2 === 0 ? b2.client : b1.client;
          const dbLoop = openSqlite(srv.dbPath);
          try {
            const curRow = dbLoop.prepare("SELECT ends_at, highest_bid_lamports FROM market_listings WHERE listing_id = ?").get(aucId) as {
              ends_at: number;
              highest_bid_lamports: number;
            };
            // Ensure next bid simulates last-60s snipe when close to cap
            const minNext = Math.max(Math.ceil(curRow.highest_bid_lamports * 1.05), curRow.highest_bid_lamports + 5_000_000);
            dbLoop.prepare("UPDATE market_listings SET ends_at = MIN(ends_at, ?) WHERE listing_id = ?").run(Date.now() + 45_000, aucId);
            bidder.drain();
            bidder.sendRaw({ t: "marketBid", listingId: aucId, bidLamports: minNext });
          } finally {
            dbLoop.close();
          }
          const mktLoop = await bidder.waitForMsg<{ t: "marketState"; listings: Array<{ listingId: string; endsAt: number }> }>("marketState");
          latestEnds = mktLoop.listings.find((l) => l.listingId === aucId)!.endsAt;
        }
        assert.ok(
          latestEnds <= initialEndsAt + 600_000 + 1000,
          `Anti-Snipe cap exceeded: latestEnds=${latestEnds} > initialEndsAt+600s=${initialEndsAt + 600_000}`,
        );
      } finally {
        await Promise.all([seller.client.close(), b1.client.close(), b2.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F10-4",
    tier: 2,
    featureIds: [10],
    title: "settle_auction before ends_at rejected on-chain and in server indexer (auction stays locked)",
  },
  async () => {
    const libPath = requireBbMarketProgram();
    const rustSrc = readFileSync(libPath, "utf8");
    assert.match(rustSrc, /pub fn settle_auction\b/, "bb-market missing settle_auction instruction");
    await runBbMarketAnchorTestsOnce();

    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import { grantLootItem, createMarketListing, placeAuctionBid, settleExpiredAuctions, getListing } from "./src/storage/marketstore.js";
      const item = grantLootItem("w:S1", "wood_log", "admin");
      const listed = createMarketListing({
        playerId: "w:S1",
        wallet: "S1",
        sellerName: "Seller",
        instanceId: item.instanceId,
        kind: "auction",
        priceLamports: 10_000_000,
        durationSec: 300,
      });
      assert.equal(listed.ok, true);
      const bid = placeAuctionBid({
        bidderId: "w:B1",
        bidderWallet: "B1",
        bidderName: "Bidder1",
        listingId: listed.listingId,
        bidLamports: 10_000_000,
      });
      assert.equal(bid.ok, true);
      const settled = settleExpiredAuctions();
      assert.equal(settled, 0, "Premature settleExpiredAuctions must settle 0 listings");
      const active = getListing(listed.listingId);
      assert.ok(active, "Active auction must not settle before ends_at");
    `);
  },
);

e2eCase(
  {
    id: "T2-F10-5",
    tier: 2,
    featureIds: [10],
    title: "make_offer with amount=0 or seller===buyer or accept_offer by non-owner rejected",
  },
  async () => {
    const libPath = requireBbMarketProgram();
    const rustSrc = readFileSync(libPath, "utf8");
    assert.match(rustSrc, /pub fn make_offer\b/, "bb-market missing make_offer instruction");
    assert.match(rustSrc, /pub fn accept_offer\b/, "bb-market missing accept_offer instruction");
    await runBbMarketAnchorTestsOnce();

    const srv = await spawnIsolatedServer();
    try {
      const owner = await siwsGrantAndGetInv(srv, "OfferOwner");
      const buyer = await connectWithSiws(srv.wsUrl, createTestKeypair());
      const stranger = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        const item = owner.items[0];
        assert.ok(item);

        // 1) Zero-amount offer rejected
        buyer.client.drain();
        buyer.client.sendRaw({ t: "marketOffer", instanceId: item.instanceId, priceLamports: 0 });
        await buyer.client.waitForError();

        // 2) Self-offer (owner offering on own item) rejected
        owner.client.drain();
        owner.client.sendRaw({ t: "marketOffer", instanceId: item.instanceId, priceLamports: 20_000_000 });
        await owner.client.waitForError();

        // 3) Valid offer created by buyer
        buyer.client.drain();
        buyer.client.sendRaw({ t: "marketOffer", instanceId: item.instanceId, priceLamports: 20_000_000 });
        const mktOrOffer = await buyer.client.waitForMsg<{
          t: string;
          offerId?: string;
          offers?: Array<{ offerId: string; instanceId: string }>;
        }>((m) => m.t === "marketOfferCreated" || m.t === "marketOffers" || m.t === "marketState");
        const offerId =
          mktOrOffer.offerId ??
          mktOrOffer.offers?.find((o) => o.instanceId === item.instanceId)?.offerId;
        assert.ok(offerId, `Expected created offerId in response, got ${JSON.stringify(mktOrOffer)}`);

        // 4) Non-owner (stranger) trying to accept_offer MUST be rejected
        stranger.client.drain();
        stranger.client.sendRaw({ t: "marketAcceptOffer", offerId });
        await stranger.client.waitForError();

        // Verify owner still owns the item
        owner.client.drain();
        owner.client.sendRaw({ t: "getInv" });
        const invAfter = await owner.client.waitForMsg<{ t: "invState"; items: Array<{ instanceId: string }> }>("invState");
        assert.ok(invAfter.items.some((i) => i.instanceId === item.instanceId), "Item must remain with original owner");
      } finally {
        await Promise.all([owner.client.close(), buyer.client.close(), stranger.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

// ============================================================================
// Feature #11: B2.3 Devnet Deploy, marketstore.ts & Market UI v2 (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F11-1",
    tier: 2,
    featureIds: [11],
    title: "300s Anti-Wash-Trading cooldown blocks relist at 100s (<300s) and allows at 301s (>=300s)",
  },
  async () => {
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const fees = requireExport<{ resellCooldownSec: number }>(lootMod, "MARKET_FEES", "packages/shared/src/loot.ts");
    assert.equal(fees.resellCooldownSec, 300);

    await loadModule("apps/server/src/storage/marketstore.ts");

    const srv = await spawnIsolatedServer();
    try {
      const seller = await siwsGrantAndGetInv(srv, "WashSeller");
      const buyer = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        const item = seller.items.find((i) => i.rarity === "common")!;
        seller.client.drain();
        seller.client.sendRaw({ t: "marketList", instanceId: item.instanceId, kind: "fixed", priceLamports: 10_000_000 });
        const mkt = await seller.client.waitForMsg<{
          t: "marketState";
          listings: Array<{ listingId: string; instanceId: string }>;
        }>("marketState");
        const listingId = mkt.listings.find((l) => l.instanceId === item.instanceId)!.listingId;

        // Simulate completed market purchase into buyer's inventory at t = now - 100s (< 300s cooldown)
        const db = openSqlite(srv.dbPath);
        try {
          const boughtAt100sAgo = Date.now() - 100_000;
          db.prepare("UPDATE market_listings SET status = 'sold', settled_at = ? WHERE listing_id = ?").run(boughtAt100sAgo, listingId);
          db.prepare(
            "UPDATE player_nft_items SET player_id = ?, equipped = 0, listed_id = NULL, acquired_via = 'market', acquired_at = ? WHERE instance_id = ?",
          ).run(`w:${buyer.pubkey}`, boughtAt100sAgo, item.instanceId);
        } finally {
          db.close();
        }

        // Relist at t = 100s (< 300s) MUST fail with LIST_FAILED
        buyer.client.drain();
        buyer.client.sendRaw({ t: "marketList", instanceId: item.instanceId, kind: "fixed", priceLamports: 12_000_000 });
        const err = await buyer.client.waitForError("LIST_FAILED");
        assert.equal(err.code, "LIST_FAILED");

        // Advance acquired_at to 301s ago (>= 300s) -> relist MUST succeed
        const db2 = openSqlite(srv.dbPath);
        try {
          db2.prepare("UPDATE player_nft_items SET acquired_at = ? WHERE instance_id = ?").run(
            Date.now() - 301_000,
            item.instanceId,
          );
        } finally {
          db2.close();
        }

        buyer.client.drain();
        buyer.client.sendRaw({ t: "marketList", instanceId: item.instanceId, kind: "fixed", priceLamports: 12_000_000 });
        const mkt2 = await buyer.client.waitForMsg<{
          t: "marketState";
          listings: Array<{ instanceId: string; priceLamports: number }>;
        }>("marketState");
        assert.ok(mkt2.listings.some((l) => l.instanceId === item.instanceId && l.priceLamports === 12_000_000));
      } finally {
        await Promise.all([seller.client.close(), buyer.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F11-2",
    tier: 2,
    featureIds: [11],
    title: "Concurrent completeFixedBuy race on 1 fixed listing lets exactly 1 buyer win (ALREADY_SOLD)",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import { grantLootItem, createMarketListing, completeFixedBuy, getOwnedItem } from "./src/storage/marketstore.js";
      const item = grantLootItem("w:SELLER_RACE", "wood_log", "admin");
      const listed = createMarketListing({
        playerId: "w:SELLER_RACE",
        wallet: "SELLER_RACE",
        sellerName: "Seller",
        instanceId: item.instanceId,
        kind: "fixed",
        priceLamports: 10_000_000,
      });
      assert.equal(listed.ok, true);
      const [r1, r2] = await Promise.all([
        Promise.resolve().then(() => completeFixedBuy("w:BUYER_1", listed.listingId)),
        Promise.resolve().then(() => completeFixedBuy("w:BUYER_2", listed.listingId)),
      ]);
      const wins = [r1, r2].filter((r) => r.ok);
      const losses = [r1, r2].filter((r) => !r.ok);
      assert.equal(wins.length, 1, "Exactly 1 buyer must win concurrent fixed buy");
      assert.equal(losses.length, 1, "2nd concurrent buyer must fail");
      const owner1 = getOwnedItem("w:BUYER_1", item.instanceId);
      const owner2 = getOwnedItem("w:BUYER_2", item.instanceId);
      assert.equal((owner1 ? 1 : 0) + (owner2 ? 1 : 0), 1, "Item must belong to exactly 1 buyer");
    `);
  },
);

e2eCase(
  {
    id: "T2-F11-3",
    tier: 2,
    featureIds: [11],
    title: "Replay of Solana signature or nonce on marketBuy rejected with PAYMENT_REPLAY",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const seller = await siwsGrantAndGetInv(srv, "ReplaySeller");
      const buyer = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        const item = seller.items.find((i) => i.rarity === "common")!;
        seller.client.drain();
        seller.client.sendRaw({ t: "marketList", instanceId: item.instanceId, kind: "fixed", priceLamports: 4_000_000 });
        const mkt = await seller.client.waitForMsg<{
          t: "marketState";
          listings: Array<{ listingId: string; instanceId: string }>;
        }>("marketState");
        const listingId = mkt.listings.find((l) => l.instanceId === item.instanceId)!.listingId;

        // 1) Unknown / bogus nonce -> PAYMENT_REPLAY
        buyer.client.drain();
        buyer.client.sendRaw({ t: "marketBuy", listingId, nonce: "bogus_nonce_000", signature: "SigReplayTest111" });
        const err1 = await buyer.client.waitForError("PAYMENT_REPLAY");
        assert.equal(err1.code, "PAYMENT_REPLAY");

        // 2) Pre-committed signature in pay_sig + fresh valid payNonce -> PAYMENT_REPLAY
        const db = openSqlite(srv.dbPath);
        const usedSig = "AlreadyUsedTxSig_ReplayTest_999";
        try {
          db.prepare("INSERT OR IGNORE INTO pay_sig(sig, t) VALUES (?, ?)").run(usedSig, Date.now());
        } finally {
          db.close();
        }
        buyer.client.drain();
        buyer.client.sendRaw({ t: "payNonce" });
        const pn = await buyer.client.waitForMsg<{ t: "payNonce"; nonce: string }>("payNonce");
        buyer.client.sendRaw({ t: "marketBuy", listingId, nonce: pn.nonce, signature: usedSig });
        const err2 = await buyer.client.waitForError("PAYMENT_REPLAY");
        assert.equal(err2.code, "PAYMENT_REPLAY");
      } finally {
        await Promise.all([seller.client.close(), buyer.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F11-4",
    tier: 2,
    featureIds: [11],
    title: "marketHistory with 0 trades returns lastSale=null & []; with 25 trades caps at 20 newest-first",
  },
  async () => {
    await loadModule("apps/server/src/storage/marketstore.ts");
    const srv = await spawnIsolatedServer();
    try {
      const client = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        client.client.drain();
        client.client.sendRaw({ t: "marketHistory", itemId: "wood_log" });
        const emptyHist = await client.client.waitForMsg<{
          t: "marketHistory";
          itemId: string;
          lastSale: number | null;
          history: unknown[];
        }>("marketHistory");
        assert.equal(emptyHist.itemId, "wood_log");
        assert.equal(emptyHist.lastSale, null);
        assert.deepEqual(emptyHist.history, []);

        // Seed 25 trades for sword_katana in isolated SQLite
        const db = openSqlite(srv.dbPath);
        const baseTime = Date.now() - 100_000;
        try {
          const ins = db.prepare(`
            INSERT INTO market_trades (
              trade_id, item_id, instance_id, serial_no, seller_wallet, buyer_wallet,
              price_lamports, platform_fee, affiliate_fee, affiliate_wallet, tx_sig, settled_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (let i = 0; i < 25; i++) {
            const price = 10_000_000 + i * 1_000_000;
            const totalFee = Math.floor((price * 350) / 10_000);
            const affFee = Math.floor(totalFee / 2);
            const platFee = totalFee - affFee;
            ins.run(
              `tr_${i}`,
              "sword_katana",
              `inst_${i}`,
              i + 1,
              "SELLER_H",
              "BUYER_H",
              price,
              platFee,
              affFee,
              "AFF_H",
              `sig_${i}`,
              baseTime + i * 1000,
            );
          }
        } finally {
          db.close();
        }

        client.client.drain();
        client.client.sendRaw({ t: "marketHistory", itemId: "sword_katana" });
        const hist = await client.client.waitForMsg<{
          t: "marketHistory";
          itemId: string;
          lastSale: number | null;
          history: Array<{ priceLamports: number; settledAt: number }>;
        }>("marketHistory");
        assert.equal(hist.itemId, "sword_katana");
        assert.equal(hist.history.length, 20, "marketHistory must cap at 20 trades");
        assert.equal(hist.lastSale, 34_000_000, "lastSale must match newest (25th) trade price");
        assert.equal(hist.history[0].priceLamports, 34_000_000, "Newest trade must appear first");
        assert.ok(hist.history[0].settledAt >= hist.history[19].settledAt, "History must be ordered newest-first");
      } finally {
        await client.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F11-5",
    tier: 2,
    featureIds: [11],
    title: "MarketScreen.ts escapes XSS sellerName and displays 3.5% fee badge",
  },
  async () => {
    const restore = installWebDomShim({
      marketBody: { innerHTML: "" },
      marketTabs: { innerHTML: "" },
      marketScr: { innerHTML: "" },
    });
    try {
      const mktMod = await loadModule("apps/web/src/ui/screens/MarketScreen.ts");
      const initMarket = requireExport<(a: Record<string, unknown>) => void>(mktMod, "initMarket", "MarketScreen.ts");
      const setMarketListings = requireExport<(l: unknown[]) => void>(mktMod, "setMarketListings", "MarketScreen.ts");
      const renderMarket = requireExport<() => void>(mktMod, "renderMarket", "MarketScreen.ts");

      initMarket({
        getWallet: () => "BUYER_WALLET_1234",
        onRefresh: () => {},
        onBuyFixed: () => {},
        onPlaceBid: () => {},
        onCancel: () => {},
        onGoInv: () => {},
      });
      setMarketListings([
        {
          listingId: "lst_xss_1",
          instanceId: "inst_xss_1",
          sellerId: "w:SELLER_XSS",
          sellerWallet: "SELLER_XSS",
          sellerName: "<img src=x onerror=alert(1)>",
          itemId: "nft_classic_1",
          rarity: "epic",
          mintAddress: null,
          kind: "fixed",
          priceLamports: 60_000_000,
          minFloorLamports: 60_000_000,
          highestBidLamports: 0,
          highestBidderWallet: null,
          highestBidderName: null,
          bidCount: 0,
          endsAt: null,
          createdAt: Date.now(),
          serialNo: 1,
          maxSupply: 50,
          seasonId: "S1",
          origin: "stream_drop",
          streamerTag: "<script>alert(2)</script>",
        },
      ]);
      renderMarket();

      const html = (globalThis as { document: { getElementById: (id: string) => { innerHTML: string } } }).document.getElementById("marketBody").innerHTML;
      assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"), "XSS sellerName must be HTML-escaped");
      assert.equal(/<img[^>]*onerror/i.test(html), false, "Raw <img onerror=...> must never appear in MarketScreen HTML");
      assert.equal(/<script/i.test(html), false, "Raw <script> tag must never appear in MarketScreen HTML");
      assert.ok(html.includes("3.5%"), `MarketScreen v2 must display 3.5% fee badge, got: ${html.slice(0, 300)}`);
    } finally {
      restore();
    }
  },
);

// ============================================================================
// Feature #12: B3.1 Chaos Director Queue & streamTestTrigger (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F12-1",
    tier: 2,
    featureIds: [12],
    title: "ChaosDirector queue capacity caps at DIRECTOR_LIMITS.maxQueueLen = 12 when 13 distinct events arrive",
  },
  async () => {
    const streamMod = await loadModule("packages/shared/src/stream.ts");
    const limits = requireExport<{ maxQueueLen: number; eventCooldownSec: number }>(
      streamMod,
      "DIRECTOR_LIMITS",
      "packages/shared/src/stream.ts",
    );
    assert.equal(limits.maxQueueLen, 12);

    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as dirMod from "./src/stream/director.ts";
      const ChaosDirector = dirMod.ChaosDirector ?? dirMod.default;
      assert.equal(typeof ChaosDirector, "function", "Expected ChaosDirector class export in stream/director.ts");

      let timeLeft = 200;
      const director = new ChaosDirector({
        onTriggerEvent: () => {},
        onToast: () => {},
        onBroadcast: () => {},
        getTimeLeft: () => timeLeft,
        isPlaying: () => true,
      });

      const ingest = director.ingest ?? director.enqueue ?? director.push;
      assert.equal(typeof ingest, "function", "Expected ingest/enqueue method on ChaosDirector");

      // Fire first major event to start 18s cooldown, then enqueue 13 more distinct major events
      const events = ["big_head", "low_grav", "foam_drop", "ice_floor", "mega_knockback", "turbo_rush", "quake", "wind", "fog", "treasure_rush", "big_head", "low_grav", "foam_drop", "ice_floor"];
      for (let i = 0; i < 14; i++) {
        ingest.call(director, {
          platform: "tiktok",
          eventId: "ev_cap_" + i,
          senderName: "Viewer" + i,
          action: "trigger_event",
          preferredEvent: events[i],
          valueUsdEst: 5,
          rawLabel: "TikTok · Gift " + i,
        });
      }
      const view = typeof director.getQueueView === "function" ? director.getQueueView() : (director.queue ?? []);
      const len = Array.isArray(view) ? view.length : (view.queued?.length ?? view.items?.length ?? 0);
      assert.ok(len <= 12, "ChaosDirector queue length must be capped at <= 12, got " + len);
      assert.ok(len >= 10, "Queue should hold queued events while cooldown active, got " + len);
    `);
  },
);

e2eCase(
  {
    id: "T2-F12-2",
    tier: 2,
    featureIds: [12],
    title: "30s Safe Mode blocks destructive chaos events at timeLeft = 29s while allowing at >30s",
  },
  async () => {
    const streamMod = await loadModule("packages/shared/src/stream.ts");
    const limits = requireExport<{ lastSecSafeMode: number }>(streamMod, "DIRECTOR_LIMITS", "packages/shared/src/stream.ts");
    assert.equal(limits.lastSecSafeMode, 30);

    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as dirMod from "./src/stream/director.ts";
      const ChaosDirector = dirMod.ChaosDirector ?? dirMod.default;
      assert.equal(typeof ChaosDirector, "function");

      const fired = [];
      let timeLeft = 29;
      const director = new ChaosDirector({
        onTriggerEvent: (ev) => fired.push(ev),
        onToast: () => {},
        onBroadcast: () => {},
        getTimeLeft: () => timeLeft,
        isPlaying: () => true,
        policy: { paused: false, safeLast30s: true, disabledEvents: [], minAlertUsd: 0, dropHypeThreshold: 100, ttsEnabled: true },
      });
      if (typeof director.setPolicy === "function") {
        director.setPolicy({ paused: false, safeLast30s: true, disabledEvents: [], minAlertUsd: 0, dropHypeThreshold: 100, ttsEnabled: true });
      }
      const ingest = director.ingest ?? director.enqueue ?? director.push;
      ingest.call(director, {
        platform: "twitch",
        eventId: "ev_safe_29",
        senderName: "Viewer",
        action: "trigger_event",
        preferredEvent: "quake",
        valueUsdEst: 5,
        rawLabel: "Twitch · 200 Bits",
      });
      if (typeof director.tick === "function") director.tick(0.5);
      assert.equal(fired.includes("quake"), false, "Safe Mode at timeLeft=29s must block destructive event quake");
    `);
  },
);

e2eCase(
  {
    id: "T2-F12-3",
    tier: 2,
    featureIds: [12],
    title: "sanitizeStreamText strips HTML/control chars and truncates payload to <= 80 chars",
  },
  async () => {
    const streamMod = await loadModule("packages/shared/src/stream.ts");
    const sanitize = requireExport<(s: string) => string>(
      streamMod,
      "sanitizeStreamText",
      "packages/shared/src/stream.ts",
    );

    const out1 = sanitize("<script>alert(1)</script>\x00\x1f\x7f" + "A".repeat(120));
    assert.ok(out1.length > 0 && out1.length <= 80, `Expected 1..80 chars, got ${out1.length}`);
    assert.equal(/[<>]/.test(out1), false, "HTML angle brackets must be stripped");
    assert.equal(/[\x00-\x1f\x7f]/.test(out1), false, "Control chars must be stripped");

    const out2 = sanitize("<b>Hello</b> <img src=x onerror=alert(1)> " + "B".repeat(100));
    assert.ok(out2.length <= 80, `Expected <= 80 chars, got ${out2.length}`);
    assert.equal(/[<>]/.test(out2), false, "HTML tags must be stripped");
  },
);

e2eCase(
  {
    id: "T2-F12-4",
    tier: 2,
    featureIds: [12],
    title: "Non-host player and spectator sending streamTestTrigger are rejected with UNAUTHORIZED / HOST_ONLY",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const { host, code } = await createAndStartMatch(srv, { withKeypair: true });
      const guest = await WsClient.connect(srv.wsUrl);
      const spec = await WsClient.connect(srv.wsUrl);
      try {
        await guest.waitForMsg("welcome");
        await spec.waitForMsg("welcome");
        spec.sendRaw({ t: "spectate", code, fid: "spec_unauth_01" });
        await spec.waitForMsg("start");

        spec.drain();
        spec.sendRaw({
          t: "streamTestTrigger",
          platform: "tiktok",
          action: "trigger_event",
          preferredEvent: "ice_floor",
        });
        const specErr = await spec.waitForError();
        assert.match(String(specErr.code), /UNAUTHORIZED|HOST_ONLY|FORBIDDEN|DENIED/i);

        guest.drain();
        guest.sendRaw({
          t: "streamTestTrigger",
          platform: "twitch",
          action: "trigger_event",
          preferredEvent: "ice_floor",
        });
        const guestErr = await guest.waitForError();
        assert.match(String(guestErr.code), /UNAUTHORIZED|HOST_ONLY|FORBIDDEN|DENIED|NOT_IN_ROOM/i);
      } finally {
        await Promise.all([host.close(), guest.close(), spec.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F12-5",
    tier: 2,
    featureIds: [12],
    title: "Duplicate eventId idempotency ignores second identical stream event without double Hype/queue",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as dirMod from "./src/stream/director.ts";
      const ChaosDirector = dirMod.ChaosDirector ?? dirMod.default;
      assert.equal(typeof ChaosDirector, "function");

      let triggers = 0;
      let broadcasts = 0;
      const director = new ChaosDirector({
        onTriggerEvent: () => { triggers++; },
        onToast: () => {},
        onBroadcast: () => { broadcasts++; },
        onHype: () => {},
        getTimeLeft: () => 200,
        isPlaying: () => true,
      });
      const ingest = director.ingest ?? director.enqueue ?? director.push;
      const ev = {
        platform: "tiktok",
        eventId: "ev_dup_1",
        senderName: "DupViewer",
        action: "trigger_event",
        preferredEvent: "big_head",
        valueUsdEst: 5,
        rawLabel: "TikTok · Gift",
      };
      const r1 = ingest.call(director, ev);
      const tAfter1 = triggers;
      const bAfter1 = broadcasts;
      const r2 = ingest.call(director, ev);
      assert.equal(triggers, tAfter1, "Duplicate eventId must not trigger twice");
      assert.equal(broadcasts, bAfter1, "Duplicate eventId must not re-broadcast");
      if (typeof r2 === "boolean") assert.equal(r2, false);
    `);
  },
);

// ============================================================================
// Feature #13: B3.2 TikTok Live Adapter (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F13-1",
    tier: 2,
    featureIds: [13],
    title: "Connecting offline/nonexistent TikTok handle fails gracefully without crashing Match",
  },
  async () => {
    await loadModule("apps/server/src/stream/tiktok.ts");
    const srv = await spawnIsolatedServer();
    try {
      const { host } = await createAndStartMatch(srv, { withKeypair: true });
      try {
        host.drain();
        host.sendRaw({ t: "streamConnect", platform: "tiktok", handle: "@nonexistent_user_000_bb_e2e" });
        const msg = await host.waitForMsg(
          (m) => m.t === "streamStatus" || m.t === "error" || (m.t === "toast" && m.kind === "warn"),
          12_000,
        );
        assert.ok(msg, "Expected graceful streamStatus/toast/error for offline TikTok handle");

        const health = await httpText(`${srv.baseUrl}/health`);
        assert.equal(health.status, 200, "Server must remain healthy after offline TikTok failure");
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
    id: "T2-F13-2",
    tier: 2,
    featureIds: [13],
    title: "Invalid/empty TikTok handles ('', '   ', '<script>') rejected with BAD_HANDLE validation error",
  },
  async () => {
    await loadModule("apps/server/src/stream/tiktok.ts");
    const srv = await spawnIsolatedServer();
    try {
      const { host } = await createAndStartMatch(srv, { withKeypair: true });
      try {
        for (const badHandle of ["", "   ", "<script>alert(1)</script>"]) {
          host.drain();
          host.sendRaw({ t: "streamConnect", platform: "tiktok", handle: badHandle });
          const err = await host.waitForError();
          assert.match(String(err.code), /BAD_HANDLE|INVALID|BAD_/i, `Expected handle validation error for ${JSON.stringify(badHandle)}`);
        }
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
    id: "T2-F13-3",
    tier: 2,
    featureIds: [13],
    title: "TikTok like burst threshold: 99 likes emit 0 Hype boosts; +1 like (100) emits exactly +5 Hype",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as tkMod from "./src/stream/tiktok.ts";
      const Adapter = tkMod.TikTokAdapter ?? tkMod.default;
      assert.equal(typeof Adapter, "function", "Expected TikTokAdapter export");

      let hypeAdds = [];
      const events = [];
      const adapter = new Adapter({
        onEvent: (ev) => events.push(ev),
        onHype: (n) => hypeAdds.push(n),
        onStatus: () => {},
      });
      const handleLike = adapter.handleLike ?? adapter.onLike;
      assert.equal(typeof handleLike, "function", "Expected handleLike/onLike method on TikTokAdapter");

      handleLike.call(adapter, { likeCount: 99, uniqueId: "fan1", nickname: "Fan1" });
      assert.equal(hypeAdds.length, 0, "99 likes must emit 0 Hype boosts");

      handleLike.call(adapter, { likeCount: 1, uniqueId: "fan1", nickname: "Fan1" });
      assert.equal(hypeAdds.length, 1, "100th like must trigger exactly 1 Hype boost");
      assert.equal(hypeAdds[0], 5, "100-like batch must add +5 Hype");
    `);
  },
);

e2eCase(
  {
    id: "T2-F13-4",
    tier: 2,
    featureIds: [13],
    title: "TikTok chat !vote spam obeys 5s cooldown (2s ignored, >=5s accepted)",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as tkMod from "./src/stream/tiktok.ts";
      const Adapter = tkMod.TikTokAdapter ?? tkMod.default;
      assert.equal(typeof Adapter, "function");

      const votes = [];
      let nowMs = 1_000_000;
      const adapter = new Adapter({
        onEvent: () => {},
        onVote: (voterId, optIdx) => votes.push({ voterId, optIdx }),
        onStatus: () => {},
        now: () => nowMs,
      });
      const handleChat = adapter.handleChat ?? adapter.onChat;
      assert.equal(typeof handleChat, "function", "Expected handleChat/onChat method on TikTokAdapter");

      handleChat.call(adapter, { uniqueId: "voter_1", nickname: "V1", comment: "!vote 1" });
      assert.equal(votes.length, 1);

      nowMs += 2_000; // 2s < 5s cooldown
      handleChat.call(adapter, { uniqueId: "voter_1", nickname: "V1", comment: "!vote 2" });
      assert.equal(votes.length, 1, "Vote within 5s cooldown must be ignored");

      nowMs += 3_100; // total 5.1s >= 5s
      handleChat.call(adapter, { uniqueId: "voter_1", nickname: "V1", comment: "!vote 2" });
      assert.equal(votes.length, 2, "Vote after >=5s cooldown must be accepted");
    `);
  },
);

e2eCase(
  {
    id: "T2-F13-5",
    tier: 2,
    featureIds: [13],
    title: "Multiple streamConnect calls replace old handle cleanly and disconnect leaves 0 active connections",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as tkMod from "./src/stream/tiktok.ts";
      const Adapter = tkMod.TikTokAdapter ?? tkMod.default;
      assert.equal(typeof Adapter, "function");

      const disconnectedHandles = [];
      const connectedHandles = [];
      const adapter = new Adapter({
        onEvent: () => {},
        onStatus: () => {},
        connectorFactory: (handle) => ({
          connect: async () => { connectedHandles.push(handle); },
          disconnect: () => { disconnectedHandles.push(handle); },
          on: () => {},
          removeAllListeners: () => {},
        }),
      });
      await adapter.connect("@old_handle");
      await adapter.connect("@new_handle");
      assert.ok(disconnectedHandles.includes("@old_handle") || disconnectedHandles.includes("old_handle"), "Old handle must be disconnected before connecting new handle");
      await adapter.disconnect();
      assert.ok(disconnectedHandles.length >= 2, "disconnect() must clean up active handle");
    `);
  },
);

// ============================================================================
// Feature #14: B3.3 Twitch EventSub / IRC Adapter (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F14-1",
    tier: 2,
    featureIds: [14],
    title: "Missing TWITCH_CLIENT_ID / TWITCH_OAUTH_TOKEN returns TWITCH_NOT_CONFIGURED without crashing or leaking",
  },
  async () => {
    await loadModule("apps/server/src/stream/twitch.ts");
    const srv = await spawnIsolatedServer({
      TWITCH_CLIENT_ID: "",
      TWITCH_CLIENT_SECRET: "",
      TWITCH_OAUTH_TOKEN: "",
    });
    try {
      const { host } = await createAndStartMatch(srv, { withKeypair: true });
      try {
        host.drain();
        host.sendRaw({ t: "streamConnect", platform: "twitch", channel: "bb_test" });
        const err = await host.waitForError();
        assert.match(String(err.code), /TWITCH_NOT_CONFIGURED|NOT_CONFIGURED|STREAM_/i);
        const health = await httpText(`${srv.baseUrl}/health`);
        assert.equal(health.status, 200);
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
    id: "T2-F14-2",
    tier: 2,
    featureIds: [14],
    title: "Invalid Twitch chat commands ('!vote 99', '!vote abc', '!unknown') safely ignored with 0 votes/events",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as twMod from "./src/stream/twitch.ts";
      const Adapter = twMod.TwitchAdapter ?? twMod.default;
      assert.equal(typeof Adapter, "function", "Expected TwitchAdapter export");

      const events = [];
      const votes = [];
      const adapter = new Adapter({
        onEvent: (e) => events.push(e),
        onVote: (u, o) => votes.push({ u, o }),
        onStatus: () => {},
      });
      const handleIrc = adapter.handleIrcLine ?? adapter.handleChat ?? adapter.onIrcMessage;
      assert.equal(typeof handleIrc, "function", "Expected handleIrcLine/handleChat method on TwitchAdapter");

      for (const cmd of ["!vote 99", "!vote abc", "!vote 0", "!vote -1", "!unknown"]) {
        handleIrc.call(adapter, ":viewer!viewer@viewer.tmi.twitch.tv PRIVMSG #bb_test :" + cmd);
      }
      assert.equal(votes.length, 0, "Invalid !vote commands must produce 0 votes");
      assert.equal(events.length, 0, "Invalid chat commands must produce 0 chaos events");
    `);
  },
);

e2eCase(
  {
    id: "T2-F14-3",
    tier: 2,
    featureIds: [14],
    title: "Twitch Bits 0, negative, or NaN in malformed payload ignored without NaN propagation",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as twMod from "./src/stream/twitch.ts";
      const Adapter = twMod.TwitchAdapter ?? twMod.default;
      assert.equal(typeof Adapter, "function");

      const events = [];
      const adapter = new Adapter({
        onEvent: (e) => events.push(e),
        onStatus: () => {},
      });
      const handleEventSub = adapter.handleEventSub ?? adapter.onEventSubNotification;
      assert.equal(typeof handleEventSub, "function", "Expected handleEventSub method on TwitchAdapter");

      for (const badBits of [0, -50, Number.NaN, "not_a_number"]) {
        handleEventSub.call(adapter, "channel.cheer", {
          user_name: "BadDonor",
          bits: badBits,
          message: "test",
        });
      }
      assert.equal(events.length, 0, "Invalid bits (0/negative/NaN) must emit 0 events");
    `);
  },
);

e2eCase(
  {
    id: "T2-F14-4",
    tier: 2,
    featureIds: [14],
    title: "Twitch Sub/Bits message with HTML tags & 150 chars sanitized (0 tags, <=80 chars)",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as twMod from "./src/stream/twitch.ts";
      const Adapter = twMod.TwitchAdapter ?? twMod.default;
      assert.equal(typeof Adapter, "function");

      const events = [];
      const adapter = new Adapter({
        onEvent: (e) => events.push(e),
        onStatus: () => {},
      });
      const handleEventSub = adapter.handleEventSub ?? adapter.onEventSubNotification;
      assert.equal(typeof handleEventSub, "function");

      handleEventSub.call(adapter, "channel.cheer", {
        user_name: "HtmlDonor",
        bits: 200,
        message: "<img src=x onerror=alert(1)>" + "Z".repeat(150),
      });
      assert.equal(events.length, 1);
      const msg = events[0].message ?? "";
      assert.equal(/[<>]/.test(msg), false, "HTML tags must be stripped from Twitch message");
      assert.ok(msg.length <= 80, "Twitch message must be truncated to <= 80 chars, got " + msg.length);
    `);
  },
);

e2eCase(
  {
    id: "T2-F14-5",
    tier: 2,
    featureIds: [14],
    title: "Twitch WebSocket unexpected close (1006) isolates error without crashing and cleans up on disconnect",
  },
  async () => {
    const wss = new WebSocketServer({ port: 0, host: "127.0.0.1" });
    await new Promise<void>((res) => wss.once("listening", () => res()));
    const addr = wss.address();
    assert.ok(addr && typeof addr !== "string");
    const mockWsUrl = `ws://127.0.0.1:${addr.port}`;

    wss.on("connection", (ws) => {
      ws.send(JSON.stringify({
        metadata: { message_type: "session_welcome" },
        payload: { session: { id: "sess_1", keepalive_timeout_seconds: 10 } },
      }));
      setTimeout(() => ws.terminate(), 80); // abrupt 1006 close
    });

    try {
      await runIsolatedTsx(
        `
        import assert from "node:assert/strict";
        import * as twMod from "./src/stream/twitch.ts";
        const Adapter = twMod.TwitchAdapter ?? twMod.default;
        assert.equal(typeof Adapter, "function");

        const statuses = [];
        const adapter = new Adapter({
          onEvent: () => {},
          onStatus: (s) => statuses.push(s),
          eventSubUrl: process.env.MOCK_EVENTSUB_URL,
          skipIrc: true,
        });
        await adapter.connect("bb_test");
        await new Promise((r) => setTimeout(r, 350));
        await adapter.disconnect();
        assert.ok(statuses.length >= 1, "Expected stream status updates before/after 1006 disconnect");
        `,
        {
          MOCK_EVENTSUB_URL: mockWsUrl,
          TWITCH_CLIENT_ID: "test_id",
          TWITCH_CLIENT_SECRET: "test_secret",
          TWITCH_OAUTH_TOKEN: "test_token",
        },
      );
    } finally {
      await new Promise<void>((res) => wss.close(() => res()));
    }
  },
);

// ============================================================================
// Feature #15: B3.4 OBS Overlay v2 (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F15-1",
    tier: 2,
    featureIds: [15],
    title: "overlay.html opened with missing ?code= or ?key= displays error and opens 0 WS connections",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const htmlRes = await httpText(`${srv.baseUrl}/overlay.html`);
      assert.equal(htmlRes.status, 200, "GET /overlay.html must return 200");

      const page = await openHeadlessOverlayPage(`${srv.baseUrl}/overlay.html`);
      try {
        await new Promise((r) => setTimeout(r, 250));
        const msgText = await page.evaluate<string>("document.getElementById('msg')?.textContent ?? ''");
        assert.match(msgText, /Thiếu|code|key/i, `Expected missing ?code/?key error in #msg, got "${msgText}"`);
        assert.equal(page.pageErrors.length, 0);

        await page.navigate(`${srv.baseUrl}/overlay.html?code=ONLYCODE`);
        await new Promise((r) => setTimeout(r, 250));
        const msgText2 = await page.evaluate<string>("document.getElementById('msg')?.textContent ?? ''");
        assert.match(msgText2, /Thiếu|code|key/i, `Expected missing ?key error in #msg, got "${msgText2}"`);
      } finally {
        await page.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F15-2",
    tier: 2,
    featureIds: [15],
    title: "overlaySub with wrong key receives OVERLAY_DENIED and 0 match/donor/queue updates",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const { host, code } = await createAndStartMatch(srv, { withKeypair: true });
      const badOv = await WsClient.connect(srv.wsUrl);
      try {
        await badOv.waitForMsg("welcome");
        badOv.drain();
        badOv.sendRaw({ t: "overlaySub", code, key: "WRONG_KEY_999" });
        const err = await badOv.waitForError("OVERLAY_DENIED");
        assert.equal(err.code, "OVERLAY_DENIED");

        // Trigger match crowd activity; denied overlay must receive 0 updates
        host.sendRaw({ t: "chat", text: "hi" });
        await new Promise((r) => setTimeout(r, 250));
        const drained = badOv.drain();
        assert.equal(
          drained.json.some((m) => ["hype", "crowd", "donated", "chaosQueue", "topDonors", "streamDrop"].includes(String(m.t))),
          false,
          "Denied overlay must receive 0 room updates",
        );
      } finally {
        await Promise.all([host.close(), badOv.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F15-3",
    tier: 2,
    featureIds: [15],
    title: "OBS Overlay v2 escapes XSS in donated, topDonors, streamDrop and strips tags in TTS",
  },
  async () => {
    const mockOv = await startMockOverlayServer();
    try {
      const preload = `
        window.__spoken = [];
        window.speechSynthesis = {
          cancel: () => {},
          speak: (u) => { window.__spoken.push(String(u?.text ?? '')); }
        };
        window.SpeechSynthesisUtterance = function(t) { this.text = t; };
      `;
      const page = await openHeadlessOverlayPage(`${mockOv.baseUrl}/overlay.html?code=OVXSS&key=KEYXSS`, preload);
      try {
        await mockOv.waitForSub();
        const xss = '<img src=x onerror=alert(1)>';
        mockOv.sendS2C({
          t: "donated",
          who: `${xss}DonorWho`,
          pack: "fireworks",
          msg: `${xss}HelloTts`,
          sig: "sig_xss_1",
        });
        mockOv.sendS2C({
          t: "topDonors",
          list: [{ name: `${xss}TopVipDonor`, platform: "twitch", totalUsd: 50 }],
        });
        mockOv.sendS2C({
          t: "streamDrop",
          drop: {
            dropId: "drop_xss_1",
            crateId: "classic",
            rarity: "common",
            totalSlots: 5,
            claimedCount: 0,
            expiresAt: Date.now() + 25_000,
            triggeredBy: `${xss}DropTrigger`,
            streamerTag: "test_tag",
            claimUrl: "/?room=OVXSS&drop=drop_xss_1",
          },
        });
        await new Promise((r) => setTimeout(r, 350));

        const check = await page.evaluate<{
          injectedCount: number;
          bodyText: string;
          spoken: string[];
        }>(`({
          injectedCount: document.querySelectorAll("img[src='x'], img[onerror], script[data-xss]").length,
          bodyText: document.body.innerText,
          spoken: window.__spoken || []
        })`);

        assert.equal(check.injectedCount, 0, "XSS payload injected raw DOM element into overlay");
        assert.ok(check.bodyText.includes("DonorWho"), "Donated alert must render safely");
        assert.ok(check.bodyText.includes("TopVipDonor"), "OBS Overlay v2 must render topDonors safely");
        assert.ok(check.bodyText.includes("DropTrigger") || check.bodyText.includes("test_tag"), "OBS Overlay v2 must render streamDrop banner safely");
        assert.ok(check.spoken.length > 0, "OBS Overlay v2 TTS must invoke speechSynthesis.speak");
        for (const s of check.spoken) {
          assert.equal(/[<>]/.test(s), false, `TTS spoken text must strip HTML tags, got: ${s}`);
        }
        assert.equal(page.pageErrors.length, 0);
      } finally {
        await page.close();
      }
    } finally {
      await mockOv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F15-4",
    tier: 2,
    featureIds: [15],
    title: "Alert flood (>4 concurrent donated alerts) caps #feed visible .don cards at <= 4",
  },
  async () => {
    const mockOv = await startMockOverlayServer();
    try {
      const page = await openHeadlessOverlayPage(`${mockOv.baseUrl}/overlay.html?code=OVFLOOD&key=KEYFLOOD`);
      try {
        await mockOv.waitForSub();
        for (let i = 0; i < 7; i++) {
          mockOv.sendS2C({
            t: "donated",
            who: `Donor_${i}`,
            pack: "fireworks",
            msg: `Msg_${i}`,
            sig: `sig_f_${i}`,
          });
        }
        await new Promise((r) => setTimeout(r, 300));
        const donCount = await page.evaluate<number>("document.querySelectorAll('#feed .don').length");
        assert.ok(donCount >= 1 && donCount <= 4, `Expected 1..4 visible .don alerts, got ${donCount}`);
        assert.equal(page.pageErrors.length, 0);
      } finally {
        await page.close();
      }
    } finally {
      await mockOv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F15-5",
    tier: 2,
    featureIds: [15],
    title: "streamDrop banner on expired (expiresAt <= now) or exhausted (claimed === totalSlots) never shows negative countdown",
  },
  async () => {
    const mockOv = await startMockOverlayServer();
    try {
      const page = await openHeadlessOverlayPage(`${mockOv.baseUrl}/overlay.html?code=OVDROP&key=KEYDROP`);
      try {
        await mockOv.waitForSub();
        mockOv.sendS2C({
          t: "streamDrop",
          drop: {
            dropId: "drop_exp_1",
            crateId: "classic",
            rarity: "common",
            totalSlots: 5,
            claimedCount: 0,
            expiresAt: Date.now() + 25_000,
            triggeredBy: "Hype 100%",
            streamerTag: "drop_tag",
            claimUrl: "/?room=OVDROP&drop=drop_exp_1",
          },
        });
        await new Promise((r) => setTimeout(r, 250));
        const activeText = await page.evaluate<string>("document.body.innerText");
        assert.ok(activeText.includes("5") || activeText.includes("drop_tag"), "Active streamDrop banner must render on OBS Overlay v2");

        mockOv.sendS2C({
          t: "streamDropUpdate",
          dropId: "drop_exp_1",
          claimedCount: 5,
          totalSlots: 5,
        });
        mockOv.sendS2C({
          t: "streamDrop",
          drop: {
            dropId: "drop_exp_2",
            crateId: "classic",
            rarity: "common",
            totalSlots: 5,
            claimedCount: 5,
            expiresAt: Date.now() - 2_000,
            triggeredBy: "ExpiredDrop",
            streamerTag: "drop_tag",
            claimUrl: "/?room=OVDROP&drop=drop_exp_2",
          },
        });
        await new Promise((r) => setTimeout(r, 400));
        const expiredText = await page.evaluate<string>("document.body.innerText");
        assert.equal(/-\d+\s*s\b/i.test(expiredText), false, `Countdown must never be negative: ${expiredText}`);
        assert.equal(page.pageErrors.length, 0);
      } finally {
        await page.close();
      }
    } finally {
      await mockOv.close();
    }
  },
);

// ============================================================================
// Feature #16: B4.1 creatorstore.ts, ?ref=CODE & creator_ledger (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F16-1",
    tier: 2,
    featureIds: [16],
    title: "Invalid creator codes ('ab', 17 chars, 'bad-code!', '') rejected (INVALID_CODE); valid [A-Z0-9_]{3,16} accepted",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    const srv = await spawnIsolatedServer();
    try {
      const w1 = await connectWithSiws(srv.wsUrl, createTestKeypair());
      const w2 = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        for (const bad of ["ab", "A_VERY_LONG_CODE17", "bad-code!", ""]) {
          w1.client.drain();
          w1.client.sendRaw({ t: "creatorRegisterCode", code: bad });
          const err = await w1.client.waitForError();
          assert.match(String(err.code), /INVALID_CODE|BAD_CODE/i, `Expected INVALID_CODE for ${JSON.stringify(bad)}`);
        }

        w1.client.drain();
        w1.client.sendRaw({ t: "creatorRegisterCode", code: "A1_" });
        const d1 = await w1.client.waitForMsg<{ t: "creatorDashboard"; code: string }>("creatorDashboard");
        assert.equal(d1.code, "A1_");

        w2.client.drain();
        w2.client.sendRaw({ t: "creatorRegisterCode", code: "SIXTEEN_CHARS_16" });
        const d2 = await w2.client.waitForMsg<{ t: "creatorDashboard"; code: string }>("creatorDashboard");
        assert.equal(d2.code, "SIXTEEN_CHARS_16");
      } finally {
        await Promise.all([w1.client.close(), w2.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F16-2",
    tier: 2,
    featureIds: [16],
    title: "Duplicate creator code claimed by second wallet rejected with CODE_TAKEN",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const w1 = await connectWithSiws(srv.wsUrl, createTestKeypair());
      const w2 = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        w1.client.drain();
        w1.client.sendRaw({ t: "creatorRegisterCode", code: "UNIQUE_01" });
        const d1 = await w1.client.waitForMsg<{ t: "creatorDashboard"; code: string }>("creatorDashboard");
        assert.equal(d1.code, "UNIQUE_01");

        w2.client.drain();
        w2.client.sendRaw({ t: "creatorRegisterCode", code: "UNIQUE_01" });
        const err = await w2.client.waitForError("CODE_TAKEN");
        assert.equal(err.code, "CODE_TAKEN");
      } finally {
        await Promise.all([w1.client.close(), w2.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F16-3",
    tier: 2,
    featureIds: [16],
    title: "Unauthenticated WS (no SIWS) calling creatorRegisterCode or creatorGetDashboard receives NEED_WALLET",
  },
  async () => {
    await loadModule("apps/server/src/storage/creatorstore.ts");
    const srv = await spawnIsolatedServer();
    try {
      const raw = await WsClient.connect(srv.wsUrl);
      try {
        await raw.waitForMsg("welcome");
        raw.drain();
        raw.sendRaw({ t: "creatorRegisterCode", code: "NOAUTH1" });
        const err1 = await raw.waitForError("NEED_WALLET");
        assert.equal(err1.code, "NEED_WALLET");

        raw.drain();
        raw.sendRaw({ t: "creatorGetDashboard" });
        const err2 = await raw.waitForError("NEED_WALLET");
        assert.equal(err2.code, "NEED_WALLET");
      } finally {
        await raw.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F16-4",
    tier: 2,
    featureIds: [16],
    title: "Expired referral_bindings (expires_at < now, >30 days) returns null affiliate (affiliateFee = 0)",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as cs from "./src/storage/creatorstore.ts";
      import { openDb, defaultDb } from "./src/storage/kvdb.js";
      cs.registerCreatorCode("CREATOR_EXP", "EXPREF1");
      cs.bindReferral("w:BUYER_EXP", "EXPREF1");
      const activeAff = cs.resolveAffiliateWallet("w:BUYER_EXP");
      assert.equal(activeAff, "CREATOR_EXP");
      const db = openDb(defaultDb());
      db.prepare("UPDATE referral_bindings SET expires_at = ? WHERE user_key = ?").run(Date.now() - 1000, "w:BUYER_EXP");
      const expiredAff = cs.resolveAffiliateWallet("w:BUYER_EXP");
      assert.equal(expiredAff, null, "Expired 30d referral binding must resolve to null");
    `);
  },
);

e2eCase(
  {
    id: "T2-F16-5",
    tier: 2,
    featureIds: [16],
    title: "Self-referral (buyerWallet === creatorWallet) blocks affiliateFee (0) and inserts 0 creator_ledger rows",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as cs from "./src/storage/creatorstore.ts";
      cs.registerCreatorCode("CREATOR_SELF", "SELFREF1");
      try {
        cs.bindReferral("w:CREATOR_SELF", "SELFREF1");
      } catch {
        // Rejecting self-bind directly is valid
      }
      const resolved = cs.resolveAffiliateWallet("w:CREATOR_SELF");
      assert.equal(resolved, null, "Self-referral must never resolve to creator's own wallet");

      const creditRes = cs.recordAffiliateCredit?.({
        creatorWallet: "CREATOR_SELF",
        buyerWallet: "CREATOR_SELF",
        source: "key_affiliate",
        grossLamports: 100_000_000,
        refId: "self_test_1",
      });
      if (creditRes && typeof creditRes === "object" && "affiliateFee" in creditRes) {
        assert.equal(creditRes.affiliateFee, 0);
      }
      const dash = cs.getCreatorDashboard("CREATOR_SELF", { baseUrl: "http://127.0.0.1" });
      assert.equal(dash.balanceLamports, 0);
      assert.equal(dash.totalAffiliateLamports, 0);
    `);
  },
);

// ============================================================================
// Feature #17: B4.2 1.75% Affiliate Splits & Atomic creatorWithdraw (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F17-1",
    tier: 2,
    featureIds: [17],
    title: "creatorWithdraw below floor (9_999_999, 0, -100) rejected with BELOW_MIN_WITHDRAW",
  },
  async () => {
    await loadModule("apps/server/src/chain/payout.ts");
    const srv = await spawnIsolatedServer();
    try {
      const creator = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        creator.client.drain();
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "WDRFLOOR" });
        await creator.client.waitForMsg("creatorDashboard");

        const db = openSqlite(srv.dbPath);
        try {
          db.prepare(
            "INSERT INTO creator_ledger (creator_wallet, source, amount_lamports, ref_id, settled_onchain, created_at) VALUES (?, 'key_affiliate', ?, ?, 0, ?)",
          ).run(creator.pubkey, 20_000_000, "seed_floor_1", Date.now());
        } finally {
          db.close();
        }

        for (const badAmt of [9_999_999, 0, -100]) {
          creator.client.drain();
          creator.client.sendRaw({ t: "creatorWithdraw", amountLamports: badAmt });
          const err = await creator.client.waitForError("BELOW_MIN_WITHDRAW");
          assert.equal(err.code, "BELOW_MIN_WITHDRAW");
        }

        creator.client.drain();
        creator.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await creator.client.waitForMsg<{ t: "creatorDashboard"; balanceLamports: number }>("creatorDashboard");
        assert.equal(dash.balanceLamports, 20_000_000);
      } finally {
        await creator.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F17-2",
    tier: 2,
    featureIds: [17],
    title: "creatorWithdraw exceeding balanceLamports (10_000_001 > 10_000_000) rejected with INSUFFICIENT_BALANCE",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const creator = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        creator.client.drain();
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "WDROVER1" });
        await creator.client.waitForMsg("creatorDashboard");

        const db = openSqlite(srv.dbPath);
        try {
          db.prepare(
            "INSERT INTO creator_ledger (creator_wallet, source, amount_lamports, ref_id, settled_onchain, created_at) VALUES (?, 'key_affiliate', ?, ?, 0, ?)",
          ).run(creator.pubkey, 10_000_000, "seed_over_1", Date.now());
        } finally {
          db.close();
        }

        creator.client.drain();
        creator.client.sendRaw({ t: "creatorWithdraw", amountLamports: 10_000_001 });
        const err = await creator.client.waitForError("INSUFFICIENT_BALANCE");
        assert.equal(err.code, "INSUFFICIENT_BALANCE");

        creator.client.drain();
        creator.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await creator.client.waitForMsg<{ t: "creatorDashboard"; balanceLamports: number }>("creatorDashboard");
        assert.equal(dash.balanceLamports, 10_000_000);
      } finally {
        await creator.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F17-3",
    tier: 2,
    featureIds: [17],
    title: "Concurrent creatorWithdraw race (2 parallel full-balance 15_000_000 requests) allows at most 1 via BEGIN IMMEDIATE",
  },
  async () => {
    await runIsolatedTsx(`
      import assert from "node:assert/strict";
      import * as cs from "./src/storage/creatorstore.ts";
      import * as payout from "./src/chain/payout.ts";
      import { openDb, defaultDb } from "./src/storage/kvdb.js";

      cs.registerCreatorCode("WDR_RACE", "WDRRACE1");
      const db = openDb(defaultDb());
      db.prepare(
        "INSERT INTO creator_ledger (creator_wallet, source, amount_lamports, ref_id, settled_onchain, created_at) VALUES (?, 'key_affiliate', ?, ?, 0, ?)",
      ).run("WDR_RACE", 15_000_000, "seed_race_1", Date.now());

      const fn = payout.withdrawCreatorBalance ?? payout.creatorWithdraw ?? cs.reserveCreatorWithdraw;
      assert.equal(typeof fn, "function", "Expected atomic creator withdraw function in payout.ts or creatorstore.ts");

      const sendSolMock = async () => ({ txSig: "mock_sig_" + Math.random(), explorerUrl: "https://explorer.solana.com/tx/mock?cluster=devnet" });
      const [r1, r2] = await Promise.all([
        Promise.resolve().then(() => fn("WDR_RACE", 15_000_000, { sendSol: sendSolMock })),
        Promise.resolve().then(() => fn("WDR_RACE", 15_000_000, { sendSol: sendSolMock })),
      ]);
      const okCount = [r1, r2].filter((r) => r && r.ok).length;
      const failCount = [r1, r2].filter((r) => r && !r.ok).length;
      assert.equal(okCount, 1, "Exactly 1 concurrent withdraw must succeed");
      assert.equal(failCount, 1, "2nd concurrent withdraw must fail with INSUFFICIENT_BALANCE");
      const dash = cs.getCreatorDashboard("WDR_RACE", { baseUrl: "http://127.0.0.1" });
      assert.ok(dash.balanceLamports >= 0, "balanceLamports must never go negative");
      assert.equal(dash.balanceLamports, 0);
    `);
  },
);

e2eCase(
  {
    id: "T2-F17-4",
    tier: 2,
    featureIds: [17],
    title: "Failed on-chain SOL transfer during creatorWithdraw rolls back pending deduction atomically",
  },
  async () => {
    await loadModule("apps/server/src/chain/payout.ts");
    const srv = await spawnIsolatedServer({
      SOLANA_RPC: "http://127.0.0.1:1",
    });
    try {
      const creator = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        creator.client.drain();
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "WDRFAIL1" });
        await creator.client.waitForMsg("creatorDashboard");

        const db = openSqlite(srv.dbPath);
        try {
          db.prepare(
            "INSERT INTO creator_ledger (creator_wallet, source, amount_lamports, ref_id, settled_onchain, created_at) VALUES (?, 'key_affiliate', ?, ?, 0, ?)",
          ).run(creator.pubkey, 15_000_000, "seed_fail_1", Date.now());
        } finally {
          db.close();
        }

        creator.client.drain();
        creator.client.sendRaw({ t: "creatorWithdraw", amountLamports: 15_000_000 });
        const err = await creator.client.waitForError(undefined, 15_000);
        assert.ok(err.code, "Failed SOL transfer must emit error frame");

        creator.client.drain();
        creator.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await creator.client.waitForMsg<{ t: "creatorDashboard"; balanceLamports: number }>("creatorDashboard");
        assert.equal(dash.balanceLamports, 15_000_000, "Balance must be restored atomically when SOL transfer fails");
      } finally {
        await creator.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F17-5",
    tier: 2,
    featureIds: [17],
    title: "On-chain settled donate & market_affiliate (settled_onchain=1) yield balanceLamports=0 and block withdraw",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const creator = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        creator.client.drain();
        creator.client.sendRaw({ t: "creatorRegisterCode", code: "ISOLATE1" });
        await creator.client.waitForMsg("creatorDashboard");

        const db = openSqlite(srv.dbPath);
        try {
          const ins = db.prepare(
            "INSERT INTO creator_ledger (creator_wallet, source, amount_lamports, ref_id, settled_onchain, created_at) VALUES (?, ?, ?, ?, 1, ?)",
          );
          ins.run(creator.pubkey, "donate", 35_000_000, "don_onchain_1", Date.now());
          ins.run(creator.pubkey, "market_affiliate", 17_500_000, "mkt_onchain_1", Date.now());
        } finally {
          db.close();
        }

        creator.client.drain();
        creator.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await creator.client.waitForMsg<{
          t: "creatorDashboard";
          balanceLamports: number;
          totalDonateLamports: number;
          totalAffiliateLamports: number;
        }>("creatorDashboard");
        assert.equal(dash.totalDonateLamports, 35_000_000);
        assert.equal(dash.totalAffiliateLamports, 17_500_000);
        assert.equal(dash.balanceLamports, 0, "On-chain settled credits must NOT inflate withdrawable balanceLamports");

        creator.client.drain();
        creator.client.sendRaw({ t: "creatorWithdraw", amountLamports: 10_000_000 });
        const err = await creator.client.waitForError("INSUFFICIENT_BALANCE");
        assert.equal(err.code, "INSUFFICIENT_BALANCE");
      } finally {
        await creator.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

// ============================================================================
// Feature #18: B4.3 CreatorPanel.ts, Top 3 VIP Donors & VIP Badges (5 cases)
// ============================================================================

e2eCase(
  {
    id: "T2-F18-1",
    tier: 2,
    featureIds: [18],
    title: "Non-creator / non-host sending creatorUpdatePolicy for another creator's room is rejected",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const host = await connectWithSiws(srv.wsUrl, createTestKeypair());
      const intruder = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        host.client.drain();
        host.client.sendRaw({ t: "creatorRegisterCode", code: "HOST18" });
        await host.client.waitForMsg("creatorDashboard");

        host.client.sendRaw({ t: "create", name: "Host18", animal: "bear", mode: "duo", bots: true, map: "harbor_sunset" });
        const lobby = await host.client.waitForMsg<{ t: "lobby"; code: string }>("lobby");

        intruder.client.drain();
        intruder.client.sendRaw({
          t: "creatorUpdatePolicy",
          roomCode: lobby.code,
          policy: {
            paused: true,
            safeLast30s: false,
            disabledEvents: ["quake"],
            minAlertUsd: 50,
            dropHypeThreshold: 100,
            ttsEnabled: false,
          },
        });
        const err = await intruder.client.waitForError();
        assert.match(String(err.code), /UNAUTHORIZED|HOST_ONLY|NEED_CREATOR|FORBIDDEN|DENIED/i);

        host.client.drain();
        host.client.sendRaw({ t: "creatorGetDashboard" });
        const dash = await host.client.waitForMsg<{
          t: "creatorDashboard";
          policy: { paused: boolean; disabledEvents: string[] };
        }>("creatorDashboard");
        assert.equal(dash.policy.paused, false);
        assert.equal(dash.policy.disabledEvents.includes("quake"), false);
      } finally {
        await Promise.all([host.client.close(), intruder.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F18-2",
    tier: 2,
    featureIds: [18],
    title: "StreamerPolicy edge values (minAlertUsd:-5, dropHypeThreshold:0, invalid event) clamped & sanitized",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const host = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        host.client.drain();
        host.client.sendRaw({ t: "creatorRegisterCode", code: "EDGE18" });
        await host.client.waitForMsg("creatorDashboard");

        host.client.drain();
        host.client.sendRaw({
          t: "creatorUpdatePolicy",
          policy: {
            paused: false,
            safeLast30s: true,
            disabledEvents: ["invalid_ev", "quake", "not_a_real_event"],
            minAlertUsd: -5,
            dropHypeThreshold: 0,
            ttsEnabled: true,
          },
        });
        const dash = await host.client.waitForMsg<{
          t: "creatorDashboard";
          policy: { minAlertUsd: number; dropHypeThreshold: number; disabledEvents: string[] };
        }>("creatorDashboard");
        assert.ok(dash.policy.minAlertUsd >= 0, `minAlertUsd must be >= 0, got ${dash.policy.minAlertUsd}`);
        assert.ok(dash.policy.dropHypeThreshold >= 10, `dropHypeThreshold must be >= 10, got ${dash.policy.dropHypeThreshold}`);
        assert.ok(dash.policy.disabledEvents.includes("quake"), "Valid event quake should remain");
        assert.equal(dash.policy.disabledEvents.includes("invalid_ev"), false, "Unknown event must be filtered");
      } finally {
        await host.client.close();
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F18-3",
    tier: 2,
    featureIds: [18],
    title: "topDonors empty state ([]) and >3 donors strictly truncated to Top 3 descending",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const { host, pubkey, code, overlayKey } = await createAndStartMatch(srv, { withKeypair: true });
      const ov = await WsClient.connect(srv.wsUrl);
      try {
        assert.ok(pubkey);
        host.drain();
        host.sendRaw({ t: "creatorRegisterCode", code: "TOP3A" });
        const initDash = await host.waitForMsg<{ t: "creatorDashboard"; topDonors: unknown[] }>("creatorDashboard");
        assert.deepEqual(initDash.topDonors, []);

        await ov.waitForMsg("welcome");
        ov.drain();
        ov.sendRaw({ t: "overlaySub", code, key: overlayKey });
        await ov.waitForMsg("hype");

        const gifts = [
          { senderName: "Donor1", valueUsdEst: 5 },
          { senderName: "Donor2", valueUsdEst: 25 },
          { senderName: "Donor3", valueUsdEst: 15 },
          { senderName: "Donor4", valueUsdEst: 30 },
          { senderName: "Donor5", valueUsdEst: 10 },
        ];
        for (let i = 0; i < gifts.length; i++) {
          host.sendRaw({
            t: "streamTestTrigger",
            platform: "tiktok",
            eventId: `ev_top3_${i}`,
            senderName: gifts[i].senderName,
            action: "cheer_burst",
            valueUsdEst: gifts[i].valueUsdEst,
          });
        }
        const topMsg = await ov.waitForMsg<{
          t: "topDonors";
          list: Array<{ name: string; totalUsd: number }>;
        }>((m) => m.t === "topDonors" && Array.isArray(m.list) && m.list.length === 3, 6000);

        assert.equal(topMsg.list.length, 3, "topDonors must be capped at 3");
        assert.deepEqual(
          topMsg.list.map((d) => d.name),
          ["Donor4", "Donor2", "Donor3"],
        );
      } finally {
        await Promise.all([host.close(), ov.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F18-4",
    tier: 2,
    featureIds: [18],
    title: "Demoted Top 3 VIP donor no longer receives vipRank in subsequent match roster",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const host = await connectWithSiws(srv.wsUrl, createTestKeypair());
      const alpha = await connectWithSiws(srv.wsUrl, createTestKeypair());
      const delta = await connectWithSiws(srv.wsUrl, createTestKeypair());
      try {
        host.client.drain();
        host.client.sendRaw({ t: "creatorRegisterCode", code: "VIPDEM1" });
        await host.client.waitForMsg("creatorDashboard");

        // Room 1: AlphaDonor is initially #1 ($5), then 3 larger donors push AlphaDonor out of Top 3
        host.client.sendRaw({ t: "create", name: "Host18D", animal: "bear", mode: "duo", bots: true, map: "harbor_sunset" });
        await host.client.waitForMsg("lobby");
        host.client.sendRaw({ t: "start" });
        await host.client.waitForMsg("start");

        const donors = [
          { name: "AlphaDonor", usd: 5 },
          { name: "BetaDonor", usd: 20 },
          { name: "GammaDonor", usd: 30 },
          { name: "DeltaDonor", usd: 40 },
        ];
        for (let i = 0; i < donors.length; i++) {
          host.client.sendRaw({
            t: "streamTestTrigger",
            platform: "twitch",
            eventId: `ev_demote_${i}`,
            senderName: donors[i].name,
            action: "cheer_burst",
            valueUsdEst: donors[i].usd,
          });
        }
        await new Promise((r) => setTimeout(r, 250));
        host.client.sendRaw({ t: "leaveRoom" });
        await host.client.waitForMsg("left");

        // Room 2: Host + AlphaDonor + DeltaDonor join and start match -> inspect roster.vipRank
        host.client.sendRaw({ t: "create", name: "Host18D", animal: "bear", mode: "duo", bots: true, map: "harbor_sunset" });
        const lobby2 = await host.client.waitForMsg<{ t: "lobby"; code: string }>("lobby");
        alpha.client.sendRaw({ t: "join", code: lobby2.code, name: "AlphaDonor", animal: "cat" });
        await alpha.client.waitForMsg("lobby");
        delta.client.sendRaw({ t: "join", code: lobby2.code, name: "DeltaDonor", animal: "fox" });
        await delta.client.waitForMsg("lobby");

        alpha.client.sendRaw({ t: "ready", on: true });
        delta.client.sendRaw({ t: "ready", on: true });
        host.client.drain();
        host.client.sendRaw({ t: "start" });

        const rosterMsg = await host.client.waitForMsg<{
          t: "roster";
          entries: Array<{ name: string; vipRank?: number }>;
        }>("roster", 8000);

        const alphaEntry = rosterMsg.entries.find((e) => e.name === "AlphaDonor");
        const deltaEntry = rosterMsg.entries.find((e) => e.name === "DeltaDonor");
        assert.ok(alphaEntry && deltaEntry, "Both AlphaDonor and DeltaDonor must appear in match roster");
        assert.equal(deltaEntry.vipRank, 1, "Top 1 donor DeltaDonor must have vipRank === 1");
        assert.equal(alphaEntry.vipRank, undefined, "Demoted AlphaDonor must not retain vipRank");
      } finally {
        await Promise.all([host.client.close(), alpha.client.close(), delta.client.close()]);
      }
    } finally {
      await srv.close();
    }
  },
);

e2eCase(
  {
    id: "T2-F18-5",
    tier: 2,
    featureIds: [18],
    title: "CreatorPanel.ts & OBS Overlay escape XSS + long (32+ char) donor names safely",
  },
  async () => {
    const xssLongName = "<img src=x onerror=alert(1)>" + "LongVipDonor_12345678901234567890";

    // Part A: CreatorPanel.ts XSS & long name handling
    const restore = installWebDomShim({
      creatorBody: { innerHTML: "" },
      creatorScr: { innerHTML: "" },
      creatorPanel: { innerHTML: "" },
    });
    try {
      const cpMod = await loadModule("apps/web/src/ui/screens/CreatorPanel.ts");
      const setDash =
        (cpMod.setCreatorDashboard as ((d: unknown) => void) | undefined) ??
        (cpMod.updateCreatorDashboard as ((d: unknown) => void) | undefined);
      const renderCp =
        (cpMod.renderCreatorPanel as (() => void) | undefined) ??
        (cpMod.renderCreator as (() => void) | undefined);
      if (typeof setDash !== "function") {
        throw new assert.AssertionError({ message: "Expected setCreatorDashboard export in CreatorPanel.ts" });
      }
      if (typeof renderCp !== "function") {
        throw new assert.AssertionError({ message: "Expected renderCreatorPanel export in CreatorPanel.ts" });
      }

      setDash({
        code: "PANEL18",
        shareUrl: "https://banditbeasts.gg/?ref=PANEL18",
        overlayUrl: "https://banditbeasts.gg/overlay.html?code=ABCD&key=1234",
        balanceLamports: 12_000_000,
        totalDonateLamports: 35_000_000,
        totalAffiliateLamports: 12_000_000,
        activeReferrals: 4,
        topDonors: [{ name: xssLongName, platform: "twitch", totalUsd: 88 }],
        policy: {
          paused: false,
          safeLast30s: true,
          disabledEvents: [],
          minAlertUsd: 1,
          dropHypeThreshold: 100,
          ttsEnabled: true,
        },
      });
      renderCp();

      const doc = (globalThis as { document: { getElementById: (id: string) => { innerHTML: string } } }).document;
      const combinedHtml = ["creatorBody", "creatorPanel", "creatorScr"].map((id) => doc.getElementById(id).innerHTML).join("\n");
      assert.ok(combinedHtml.includes("&lt;img"), "CreatorPanel.ts must HTML-escape donor names");
      assert.equal(/<img[^>]*onerror/i.test(combinedHtml), false, "Raw XSS <img> must not appear in CreatorPanel.ts");
    } finally {
      restore();
    }

    // Part B: OBS Overlay v2 in headless Chromium
    const mockOv = await startMockOverlayServer();
    try {
      const page = await openHeadlessOverlayPage(`${mockOv.baseUrl}/overlay.html?code=OVVIP18&key=KEYVIP18`);
      try {
        await mockOv.waitForSub();
        mockOv.sendS2C({
          t: "topDonors",
          list: [{ name: xssLongName, platform: "twitch", totalUsd: 88 }],
        });
        await new Promise((r) => setTimeout(r, 300));
        const res = await page.evaluate<{ injected: number; text: string }>(`({
          injected: document.querySelectorAll("img[src='x'], img[onerror], script[data-xss]").length,
          text: document.body.innerText
        })`);
        assert.equal(res.injected, 0, "Overlay must escape XSS in long donor name");
        assert.ok(res.text.includes("LongVipDonor"), "Overlay must display long donor name safely");
        assert.equal(page.pageErrors.length, 0);
      } finally {
        await page.close();
      }
    } finally {
      await mockOv.close();
    }
  },
);

await runRegisteredCases("tier2-b2-b4");
