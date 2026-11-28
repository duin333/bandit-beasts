// Tiến trình theo ví: ghi đúng, bền (đọc lại từ file), bỏ qua khi không có ví.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.PROFSTORE_FILE = join(mkdtempSync(join(tmpdir(), "prof-")), "p.json");
const { addStat, getStats, flushStats } = await import("../src/storage/profstore.ts");
addStat(undefined, "matches");
addStat("W", "matches"); addStat("W", "wins"); addStat("W", "sold", 3); addStat("W", "sold", 0);
assert.deepEqual(getStats("W"), { matches: 1, wins: 1, sold: 3, emotes: 0, challenges: 0, level: 1, animals: 5 });
assert.deepEqual(getStats("X"), { matches: 0, wins: 0, sold: 0, emotes: 0, challenges: 0, level: 1, animals: 5 });
flushStats();
const row = new DatabaseSync(process.env.PROFSTORE_FILE!.replace(/\.json$/, "") + ".sqlite").prepare("SELECT v FROM kv WHERE ns='stats' AND k='W'").get() as { v: string };
assert.equal(JSON.parse(row.v).sold, 3, "đã ghi SQLite");
console.log("✅ profstore: tiến trình theo ví");
process.exit(0);
