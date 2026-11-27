// N1: cú nhấn ngắn hơn chu kỳ gửi input (jp/pp latch) vẫn được server xử lý đúng 1 lần.
import assert from "node:assert/strict";
import { PROFILES } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const m = new Match("INP1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
for (let i = 0; i < 2; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, () => {});
await m.start("h0");
clearInterval((m as any).loop);
const tick = (n: number) => { for (let i = 0; i < n; i++) (m as any).tick(1 / 60); };
const P = m.players.get("h0")!;
const base = { seq: 1, mx: 0, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false };
tick(120); // rơi xuống đứng yên
const y0 = P.body!.translation().y, nj0 = (m as any).emit.length;
// Bấm-thả giữa hai lần gửi: jump=false nhưng jp=true
m.setInput("h0", { ...base, jp: true });
tick(1);
const vy = P.body!.linvel().y;
assert.ok(vy > 3, `jp (jump=false) vẫn phải nhảy (vy=${vy.toFixed(2)})`);
tick(60);
// Giữ phím: chỉ 1 lần nhảy dù nhiều input liên tiếp jump=true
m.setInput("h0", { ...base, jump: true });
tick(1); const v1 = P.body!.linvel().y;
m.setInput("h0", { ...base, jump: true, seq: 2 });
tick(1); const v2 = P.body!.linvel().y;
assert.ok(v1 > 3 && v2 < v1, "giữ phím không nhảy lặp");
// Đấm: pp
const before = (m as any).stats.punches;
tick(60);
m.setInput("h0", { ...base, pp: true });
tick(1);
assert.equal((m as any).stats.punches, before + 1, "pp (punch=false) vẫn tính 1 cú đấm");
console.log("✅ input latch: nhảy/đấm ngắn không bị mất, giữ phím không lặp");
process.exit(0);
