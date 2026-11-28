import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  SERVER_DIR,
  connectWithSiws,
  createIsolatedEnv,
  createTestKeypair,
  e2eCase,
  httpJson,
  loadModule,
  openSqlite,
  requireExport,
  runRegisteredCases,
  spawnIsolatedServer,
} from "./harness.ts";

const PROD_DB_PATH = join(SERVER_DIR, "src", "data", "bb.sqlite");

function snapshotFileStat(p: string): { exists: boolean; mtimeMs: number; size: number } {
  if (!existsSync(p)) return { exists: false, mtimeMs: 0, size: 0 };
  const st = statSync(p);
  return { exists: true, mtimeMs: st.mtimeMs, size: st.size };
}

e2eCase(
  {
    id: "SELF-01",
    tier: 1,
    featureIds: [],
    title: "createIsolatedEnv creates isolated temp dir & reserves ephemeral port without touching bb.sqlite",
  },
  async () => {
    const beforeProd = snapshotFileStat(PROD_DB_PATH);
    const iso = await createIsolatedEnv();
    try {
      assert.ok(existsSync(iso.dir), "Isolated temp dir must exist");
      assert.ok(iso.port > 0 && iso.port <= 65535, `Expected valid ephemeral port, got ${iso.port}`);
      assert.notEqual(resolve(iso.dbPath), resolve(PROD_DB_PATH), "Isolated DB must not point to bb.sqlite");
      assert.equal(iso.env.BB_DB, iso.dbPath);
      assert.equal(iso.env.DATA_DIR, iso.dir);
      assert.equal(iso.env.REPLAY_OFF, "1");
      assert.equal(iso.env.MAX_CONN_PER_IP, "200");
      assert.equal(iso.env.PORT, String(iso.port));
      assert.ok(iso.env.CUSTOMMAP_FILE.startsWith(iso.dir));
      assert.ok(iso.env.TELEMETRY_FILE.startsWith(iso.dir));
      assert.ok(iso.env.AUTH_SECRET.length >= 16);
    } finally {
      await iso.cleanup();
    }

    assert.equal(existsSync(iso.dir), false, "cleanup() must remove isolated temp dir");
    const afterProd = snapshotFileStat(PROD_DB_PATH);
    assert.deepEqual(afterProd, beforeProd, "apps/server/src/data/bb.sqlite must remain untouched");
  },
);

e2eCase(
  {
    id: "SELF-02",
    tier: 1,
    featureIds: [],
    title: "spawnIsolatedServer boots real server on ephemeral port, /health returns 200, and close() terminates cleanly",
  },
  async () => {
    const beforeProd = snapshotFileStat(PROD_DB_PATH);
    const srv = await spawnIsolatedServer();
    try {
      assert.ok(srv.stdout().includes("Bandit Beasts server:"), "Server stdout missing readiness banner");
      const health = await httpJson<{ ok: boolean; players: number; rssMB: number }>(`${srv.baseUrl}/health`);
      assert.equal(health.status, 200);
      assert.equal(health.data.ok, true);
      assert.equal(health.data.players, 0);
      assert.equal(typeof health.data.rssMB, "number");

      assert.ok(existsSync(srv.dbPath), "Isolated SQLite DB should be initialized in temp dir");
      const db = openSqlite(srv.dbPath, { readOnly: true });
      try {
        const tables = db
          .prepare("SELECT name FROM sqlite_master WHERE type='table'")
          .all() as Array<{ name: string }>;
        assert.ok(tables.some((t) => t.name === "kv"), "Isolated SQLite DB should contain kv table");
      } finally {
        db.close();
      }
    } finally {
      await srv.close();
    }

    assert.equal(existsSync(srv.dir), false, "Server close() must remove isolated temp dir");
    await assert.rejects(
      () => fetch(`${srv.baseUrl}/health`, { signal: AbortSignal.timeout(1500) }),
      "Server must no longer accept HTTP requests after close()",
    );
    const afterProd = snapshotFileStat(PROD_DB_PATH);
    assert.deepEqual(afterProd, beforeProd, "apps/server/src/data/bb.sqlite must remain untouched");
  },
);

e2eCase(
  {
    id: "SELF-03",
    tier: 1,
    featureIds: [],
    title: "connectWithSiws completes real siwsNonce -> siwsVerify -> siwsOk over WS against isolated server",
  },
  async () => {
    const srv = await spawnIsolatedServer();
    try {
      const kp = createTestKeypair();
      const { client, pubkey, token } = await connectWithSiws(srv.wsUrl, kp, "self_test_fid_01");
      try {
        assert.equal(pubkey, kp.pubkey);
        assert.ok(token.includes("."), "SIWS session token must be signed payload.sig");

        client.sendRaw({ t: "getInv" });
        const inv = await client.waitForMsg<{ t: "invState"; items: unknown[] }>("invState");
        assert.ok(Array.isArray(inv.items), "Expected invState.items array after SIWS auth");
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
    id: "SELF-04",
    tier: 1,
    featureIds: [],
    title: "requireExport throws crisp AssertionError on missing export and loadModule loads SOLANA_ITEMS dynamically",
  },
  async () => {
    const lootMod = await loadModule("packages/shared/src/loot.ts");
    const items = requireExport<Array<{ id: string }>>(lootMod, "SOLANA_ITEMS", "packages/shared/src/loot.ts");
    assert.ok(Array.isArray(items) && items.length === 150, `Expected 150 SOLANA_ITEMS, got ${items.length}`);

    assert.throws(
      () => requireExport(lootMod, "MISSING_EXPORT_DOES_NOT_EXIST", "packages/shared/src/loot.ts"),
      (err: unknown) => {
        assert.ok(err instanceof assert.AssertionError, "Expected AssertionError");
        assert.match(err.message, /MISSING_EXPORT_DOES_NOT_EXIST/);
        assert.match(err.message, /packages\/shared\/src\/loot\.ts/);
        return true;
      },
    );

    await assert.rejects(
      () => loadModule("packages/shared/src/nonexistent-module-xyz.ts"),
      (err: unknown) => {
        assert.ok(err instanceof assert.AssertionError, "Expected AssertionError on missing module");
        assert.match(err.message, /nonexistent-module-xyz\.ts/);
        return true;
      },
    );
  },
);

await runRegisteredCases("harness-self-test");
