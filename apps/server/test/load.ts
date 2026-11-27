// Đo tải CPU của server theo số phòng chạy đồng thời (mô phỏng, không qua mạng):
//   LOAD_ROOMS=20 LOAD_TICKS=600 npx tsx test/load.ts
// Cho biết một lõi CPU gánh được khoảng bao nhiêu phòng 8 thú (duo, bot) ở 60 Hz — KHÔNG phải load test băng thông/CCU thật.
import { PROFILES } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const ROOMS = Number(process.env.LOAD_ROOMS ?? 20), TICKS = Number(process.env.LOAD_TICKS ?? 600);
const ms: Match[] = [];
for (let i = 0; i < ROOMS; i++) {
  const m = new Match(`L${i}`, "duo", "h0", true, PROFILES.hackathon_full, () => {});
  m.addPlayer("h0", "P", "bear", false, () => {});
  await m.start("h0"); clearInterval((m as any).loop); ms.push(m);
}
const per: number[] = [];
const t0 = performance.now();
for (let k = 0; k < TICKS; k++) {
  const a = performance.now();
  for (const m of ms) (m as any).tick(1 / 60);
  per.push(performance.now() - a);
}
const total = performance.now() - t0, s = [...per].sort((a, b) => a - b);
const avg = total / TICKS, p99 = s[Math.floor(s.length * 0.99)];
console.log(`${ROOMS} phòng × 8 thú · ${TICKS} tick`);
console.log(`mỗi tick (cả ${ROOMS} phòng): TB ${avg.toFixed(2)} ms · p99 ${p99.toFixed(2)} ms · ngân sách 16.67 ms`);
const byAvg = Math.floor((ROOMS * 16.67) / avg), byP99 = Math.floor((ROOMS * 16.67) / p99);
console.log(`→ 1 lõi CPU gánh ~${byAvg} phòng (~${byAvg * 8} thú) theo TB, ~${byP99} phòng theo p99 (đỉnh tick) — chưa tính JSON/gửi mạng. Nhiều hơn → tách worker_threads (S1).`);
process.exit(0);
