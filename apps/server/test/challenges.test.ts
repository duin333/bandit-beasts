// V4 §3.8/§3.12: thử thách ngày/tuần chọn xác định theo ngày (UTC+7), cuộn kỳ, tính hoàn thành, lưu theo ví, album.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.PROFSTORE_FILE = join(mkdtempSync(join(tmpdir(), "chal-")), "p.json");
const { challengesFor, dayKey, weekKey, emptyProg, addMatchToProg, rollProg, CHALLENGES_PER_PERIOD, chDone } = await import("@bb/shared");
const { recordMatch, getProgress, getStats } = await import("../src/storage/profstore.ts");

// 1) Khoá ngày theo giờ Việt Nam: 17:30 UTC đã là ngày hôm sau ở VN
assert.equal(dayKey(Date.UTC(2026, 10, 23, 16, 59)), "20261123");
assert.equal(dayKey(Date.UTC(2026, 10, 23, 17, 1)), "20261124");
// 2026-11-23 là thứ Hai → tuần bắt đầu chính ngày đó; chủ nhật 29/11 vẫn cùng tuần; thứ Hai 30/11 sang tuần mới
assert.equal(weekKey(Date.UTC(2026, 10, 23, 5)), "20261123");
assert.equal(weekKey(Date.UTC(2026, 10, 29, 5)), "20261123");
assert.equal(weekKey(Date.UTC(2026, 10, 29, 18)), "20261130");
// 2) Xác định + không trùng loại + đủ 3
for (const k of ["20261123", "20261124", "20270101"]) {
  const a = challengesFor("day", k), b = challengesFor("day", k);
  assert.deepEqual(a, b); assert.equal(a.length, CHALLENGES_PER_PERIOD);
  assert.equal(new Set(a.map((c) => c.stat)).size, a.length, "không trùng chỉ số");
  assert.equal(challengesFor("week", k).length, CHALLENGES_PER_PERIOD);
}
assert.notDeepEqual(challengesFor("day", "20261123").map((c) => c.id), challengesFor("day", "20261124").map((c) => c.id).slice().reverse(), "ngày khác thường khác bộ");
const sets = new Set([...Array(30)].map((_, i) => challengesFor("day", String(20261101 + i)).map((c) => c.id).join()));
assert.ok(sets.size > 8, `phải xoay vòng đa dạng (${sets.size} bộ / 30 ngày)`);
// 3) Cộng dồn + hoàn thành + cuộn kỳ
const now = Date.UTC(2026, 10, 23, 5);
const defs = challengesFor("day", dayKey(now));
const need = Object.fromEntries(defs.map((c) => [c.stat, c.n]));
let { prog, completed } = addMatchToProg(emptyProg(now), { [defs[0].stat]: defs[0].n - 1 }, now);
assert.equal(completed, 0);
({ prog, completed } = addMatchToProg(prog, { [defs[0].stat]: 1 }, now));
assert.ok(completed >= 1 && chDone(defs[0], prog.d), "hoàn thành thử thách ngày");
void need;
const next = rollProg(prog, now + 86400000);
assert.equal(next.d[defs[0].stat], 0, "sang ngày mới thì xoá bộ đếm ngày");
assert.equal(next.w[defs[0].stat], prog.w[defs[0].stat], "bộ đếm tuần giữ nguyên");
// 4) Lưu theo ví + album + thưởng 'challenges'
const s0 = getStats("W").challenges;
const c = recordMatch("W", "bear", { matches: 1, wins: 1, sold: 3, dazes: 2, passes: 5, steals: 2, pings: 8, climbs: 3, bounty: 1 });
const g = getProgress("W");
assert.equal(g.album.bear?.matches, 1); assert.equal(g.album.bear?.sold, 3); assert.equal(g.album.bear?.dazes, 2);
assert.equal(getStats("W").challenges, s0 + c, "số thử thách xong cộng vào thống kê để mở khung Thử Thách");
recordMatch("W", "fox", { matches: 1 });
assert.equal(getProgress("W").album.fox?.matches, 1); assert.equal(getProgress("W").album.bear?.matches, 1);
assert.equal(recordMatch(undefined, "bear", { matches: 1 }), 0, "không có ví thì bỏ qua");
console.log("✅ thử thách ngày/tuần + album");
process.exit(0);
