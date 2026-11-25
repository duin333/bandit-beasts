// Kiểm chứng thuật toán thả Kho Báu cân bằng (mục 6.3): đối xứng, không lợi thế hệ thống, vị trí đa dạng.
import assert from "node:assert/strict";
import { MAPS, TEAM_COUNT, buildDropGrid, chooseDrop, rng, type DropCtx, type DropPlayer } from "@bb/shared";

for (const map of Object.values(MAPS)) {
  const grid = buildDropGrid(map);
  assert.ok(grid.cand.length >= 12, `${map.id}: quá ít điểm thả (${grid.cand.length})`);
  // Đối xứng xoay 90°: mỗi ứng viên có đủ 4 bản xoay, và D theo đội xoay vòng tương ứng
  const key = (x: number, z: number) => `${Math.round(x)},${Math.round(z)}`;
  const at = new Map(grid.cand.map((n) => [key(grid.pts[n][0], grid.pts[n][2]), n]));
  let asym = 0;
  for (const n of grid.cand) {
    const [x, , z] = grid.pts[n];
    const r = at.get(key(-z, x));
    if (r === undefined) { asym++; continue; }
    for (let t = 0; t < TEAM_COUNT; t++) {
      const a = grid.D[t][n], b = grid.D[(t + 1) % TEAM_COUNT][r];
      if (Math.abs(a - b) > 0.5) asym++;
    }
  }
  assert.equal(asym, 0, `${map.id}: lưới thả không đối xứng (${asym} chỗ lệch)`);
  for (const n of grid.cand) for (let t = 0; t < TEAM_COUNT; t++) assert.ok(Number.isFinite(grid.D[t][n]));

  // 1000 "trận" × 12 lần thả với vị trí người chơi ngẫu nhiên: lợi thế tích luỹ mỗi đội phải ≈ 0
  const N = 1000, DROPS = 12;
  const advSum = [0, 0, 0, 0], dSum = [0, 0, 0, 0];
  const seen = new Set<string>();
  let worstLedger = 0;
  for (let g = 0; g < N; g++) {
    const rand = rng(g * 7919 + 1);
    const ledger = [0, 0, 0, 0];
    const recent: [number, number][] = [];
    for (let k = 0; k < DROPS; k++) {
      const players: DropPlayer[] = [];
      for (let t = 0; t < TEAM_COUNT; t++) for (let i = 0; i < 2; i++) players.push({ team: t, x: (rand() - 0.5) * map.half * 1.6, z: (rand() - 0.5) * map.half * 1.6, alive: rand() > 0.1, speed: 6, respawnLeft: rand() * 6 });
      const ctx: DropCtx = { players, ledger, recent, warnSec: 8 };
      const c = chooseDrop(grid, ctx, rand)!;
      assert.ok(c, "phải chọn được điểm");
      for (let t = 0; t < TEAM_COUNT; t++) { ledger[t] += c.adv[t]; advSum[t] += c.adv[t]; dSum[t] += c.D[t]; }
      recent.push([c.pos[0], c.pos[2]]); if (recent.length > 2) recent.shift();
      seen.add(`${c.pos[0]},${c.pos[2]}`);
    }
    worstLedger = Math.max(worstLedger, ...ledger.map(Math.abs));
  }
  const meanAdv = advSum.map((a) => a / (N * DROPS));
  const meanD = dSum.map((d) => d / (N * DROPS));
  const avgD = meanD.reduce((a, b) => a + b, 0) / 4;
  const dev = Math.max(...meanD.map((d) => Math.abs(d - avgD) / avgD));
  console.log(`${map.id}: ${grid.cand.length} điểm ứng viên · ${seen.size} điểm đã được chọn · lệch D trung bình ${(dev * 100).toFixed(2)}% · ledger tệ nhất/trận ${worstLedger.toFixed(2)} · adv ${meanAdv.map((a) => a.toFixed(3)).join(",")}`);
  assert.ok(worstLedger < 0.8, `${map.id}: lợi thế tích luỹ một trận lệch ${worstLedger.toFixed(2)}`);
  assert.ok(dev < 0.03, `${map.id}: tổng đường về base lệch ${(dev * 100).toFixed(1)}% > 3%`);
  assert.ok(seen.size >= Math.min(20, grid.cand.length * 0.4), `${map.id}: vị trí thả quá đơn điệu (${seen.size})`);
}
console.log("✅ thuật toán thả cân bằng OK");
process.exit(0);
