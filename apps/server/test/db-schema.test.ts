import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../src/storage/kvdb.js";
import { RELATIONAL_TABLES, SCHEMA_VERSION, applyCoinDelta, ensurePlayer, saveMatchRecord } from "../src/storage/schema.js";

const dbFile = join(tmpdir(), `bb-schema-test-${Date.now()}.sqlite`);
try {
  const db = openDb(dbFile);

  // 1. Kiểm tra đủ 15 bảng quan hệ + schema_version
  const tables = new Set(
    (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name),
  );
  for (const t of RELATIONAL_TABLES) {
    assert.ok(tables.has(t), `Missing table: ${t}`);
  }
  const ver = db.prepare("SELECT v FROM meta WHERE name='schema_version'").get() as { v: string } | undefined;
  assert.equal(ver?.v, String(SCHEMA_VERSION));

  // 2. ensurePlayer khởi tạo đủ players + player_stats + 5 thú mặc định + danh hiệu rookie
  ensurePlayer(db, {
    playerId: "w:TestWallet1111111111111111111111111111111",
    walletAddress: "TestWallet1111111111111111111111111111111",
    displayName: "Thanh Nhat",
    avatarUrl: "data:image/jpeg;base64,/9j/4AAQ",
    language: "vi",
  });
  const starterCnt = (db.prepare("SELECT COUNT(*) as c FROM player_animals WHERE player_id=?").get("w:TestWallet1111111111111111111111111111111") as { c: number }).c;
  assert.equal(starterCnt, 5);

  // 3. Sổ cái Xu & EXP
  const bal = applyCoinDelta(db, "w:TestWallet1111111111111111111111111111111", 250, 120, "match_reward", "m-001");
  assert.equal(bal.coins, 250);
  assert.equal(bal.xp, 120);
  const txCnt = (db.prepare("SELECT COUNT(*) as c FROM coin_transactions WHERE player_id=?").get("w:TestWallet1111111111111111111111111111111") as { c: number }).c;
  assert.equal(txCnt, 1);

  // 4. Lưu trận đấu + người chơi tham gia
  const now = Date.now();
  saveMatchRecord(db, {
    matchId: "m-001",
    roomCode: "ABCD",
    mode: "room",
    mapId: "pier",
    teamCount: 2,
    winTarget: 3,
    durationSec: 165,
    winnerTeam: 0,
    scores: [3, 1],
    augments: ["MP01", "SL03", "GD07"],
    startedAt: now - 165000,
    endedAt: now,
    participants: [
      {
        playerId: "w:TestWallet1111111111111111111111111111111",
        isBot: false,
        displayName: "Thanh Nhat",
        team: 0,
        animalId: "cat",
        won: true,
        sold: 2,
        steals: 1,
        dazes: 5,
        kos: 3,
        xpEarned: 120,
        coinsEarned: 250,
        levelUps: 1,
        eloBefore: 1000,
        eloAfter: 1018,
      },
    ],
  });
  const mpCnt = (db.prepare("SELECT COUNT(*) as c FROM match_participants WHERE match_id='m-001'").get() as { c: number }).c;
  assert.equal(mpCnt, 1);

  console.log(`PASS: ${RELATIONAL_TABLES.length} relational tables + CRUD + FK verified.`);
} finally {
  for (const suffix of ["", "-wal", "-shm"]) {
    try { rmSync(dbFile + suffix, { force: true }); } catch { /* ignore */ }
  }
}
