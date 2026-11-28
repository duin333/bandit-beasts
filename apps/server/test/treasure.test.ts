// Kịch bản có kiểm soát: thả → nhặt → bị đánh rơi → tự bán → cướp két → chuyền → thắng 3.
import assert from "node:assert/strict";
import { OBJECTIVE, PROFILES, type S2C } from "@bb/shared";
import { Match } from "../src/game/match.ts";
import { useFlatArena } from "./fixtures/arena.ts";

async function setup() {
  const got: S2C[] = [];
  const m = new Match("TREAS1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
  useFlatArena(m);
  for (let i = 0; i < 8; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, (x) => got.push(x));
  await m.start("h0");
  clearInterval((m as any).loop);
  m.map.sweepers = [];
  const tick = (sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec * 60) && m.state === "playing"; i++) { (m as any).tick(1 / 60); each?.(); } };
  const P = (i: number) => m.players.get(`h${i}`)!;
  const place = (i: number, x: number, z: number, y = 1) => { const b = P(i).body!; b.setTranslation({ x, y, z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); };
  const hold = (i: number, o: Partial<{ interact: boolean; grab: boolean; punch: boolean; yaw: number }>) =>
    m.setInput(`h${i}`, { seq: 1, mx: 0, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false, ...o });
  const mapV = (t: number) => m.map.vaults[t];
  return { m, got, tick, P, place, hold, mapV };
}

// 1) Thông báo → 8s → chạm đất; xu rải không còn
{
  const { m, tick, got } = await setup();
  tick(OBJECTIVE.firstDropAt + 0.5);
  const t = m.tr.list[0];
  assert.ok(t && t.state === "incoming", "phải có thông báo thả kho báu");
  assert.equal(m.coins.length, 0, "không còn xu rải");
  assert.ok(got.some((x) => x.t === "treasureEvent" && x.e.k === "incoming"));
  tick(OBJECTIVE.warnSec);
  assert.equal(m.tr.list[0].state, "ground", "sau 8s phải chạm đất");
  console.log("✅ thả kho báu: thông báo → chạm đất");
}

// 2) Nhặt, không đấm được, bị choáng thì rơi + khoá nhặt 1s, nằm đất 30s → thả lại vị trí mới
{
  const { m, tick, P, place, hold } = await setup();
  tick(OBJECTIVE.firstDropAt + OBJECTIVE.warnSec + 0.2);
  const t = m.tr.list[0];
  place(0, t.p[0], t.p[2]);
  tick(0.3);
  assert.equal(P(0).treasure, t.id, "phải nhặt được");
  assert.ok(["carried", "selling"].includes(t.state));
  const before = m.stats.punches;
  hold(0, { punch: true }); tick(0.2); hold(0, {}); tick(0.1); hold(0, { punch: true }); tick(0.2);
  assert.equal(m.stats.punches, before, "ôm rương không được đấm");
  m.daze(P(0), P(1));
  assert.equal(P(0).treasure, null, "choáng → rơi kho");
  assert.equal(t.state, "ground"); assert.ok(t.vel, "kho phải văng ra");
  const landed = () => t.vel === null;
  tick(2, () => {});
  assert.ok(landed(), "kho phải nằm xuống đất");
  const [sx, , sz] = m.map.spawns[P(0).team];
  place(0, sx, sz, 2);
  tick(OBJECTIVE.groundTimeoutSec + 1);
  assert.equal(m.tr.list[0].state, "incoming", "nằm đất 30s → thả lại vị trí mới");
  console.log("✅ nhặt / không đấm / choáng làm rơi / thả lại");
}

// 3) Tự bán theo OBJECTIVE: địch không chặn nếu chỉ đứng gần; đồng đội tăng tốc.
{
  const { m, tick, P, place, hold, mapV } = await setup();
  tick(OBJECTIVE.firstDropAt + OBJECTIVE.warnSec + 0.2);
  const t = m.tr.list[0];
  place(0, t.p[0], t.p[2]); tick(0.3);
  const [bx, , bz] = mapV(0);
  place(0, bx, bz);
  hold(0, { interact: true });
  tick(OBJECTIVE.sellSec * 0.2);
  assert.equal(t.state, "selling"); const mid = t.sellProgress;
  assert.ok(mid > 0.15 && mid < 0.25, `sau 20% thời gian bán phải ≈20% (được ${mid.toFixed(2)})`);
  place(1, bx + 1, bz); // địch bước vào vòng
  tick(OBJECTIVE.sellSec * 0.1);
  const withEnemy = t.sellProgress;
  assert.ok(withEnemy > mid + 0.08 && withEnemy < mid + 0.12, "địch chỉ đứng trong vòng không ngắt tự bán");
  place(1, 0, 0);
  place(4, bx + 1, bz); // đồng đội trong vòng → nhanh hơn 15%
  tick(OBJECTIVE.sellSec * 0.1); const fast = t.sellProgress - withEnemy;
  assert.ok(fast > 0.1 * 1.1 && fast < 0.1 * 1.25, `đồng đội phải bán nhanh hơn ~15% (tăng ${fast.toFixed(3)})`);
  place(4, 0, 0); place(0, 0, 0); // ra khỏi vòng → GIỮ nguyên % đã bán (không tụt)
  const p0 = t.sellProgress; tick(1);
  assert.ok(Math.abs(t.sellProgress - p0) < 1e-6, "ra khỏi vòng → tiến trình được giữ lại");
  hold(0, {}); place(0, bx, bz); // vào lại vòng, KHÔNG giữ E → vẫn tự bán tiếp
  tick(OBJECTIVE.sellSec * 0.1); assert.ok(t.sellProgress > p0 + 0.05, "đứng trong vòng là tự bán, không cần giữ E");
  const p1 = t.sellProgress; m.tr.drop(P(0)); place(0, 0, 0); tick(1); // rơi rương → % vẫn còn
  assert.ok(Math.abs(t.sellProgress - p1) < 1e-6 && t.carrier == null, "làm rơi rương → giữ tiến trình");
  tick(2); // đợi rương chạm đất và hết khóa trước khi quay lại nhặt
  place(0, t.p[0], t.p[2]); tick(0.2);
  assert.equal(t.carrier, "h0", "nhặt lại được");
  place(0, bx, bz);
  for (let i = 0; i < 60 * 12 && Math.floor(m.vaults[0].bank) < 1; i++) tick(1 / 60);
  assert.equal(Math.floor(m.vaults[0].bank), 1, "bán xong → +1 kho");
  assert.equal(m.tr.list.length, 0);
  assert.ok(m.tr.nextDropAt > m.time && m.tr.nextDropAt <= m.time + OBJECTIVE.dropEverySec + 0.1, "kho kế tiếp theo lịch mỗi 90s");
  tick(OBJECTIVE.dropEverySec + 0.2);
  assert.ok(m.tr.list.filter((x) => x.stolenFrom < 0).length >= 1, "đã thả kho tiếp theo");
  console.log("✅ tự bán: địch đứng gần, đồng đội, nhả E, kho kế tiếp");

  // 4) Cướp két: giữ E 5s, két bị cướp miễn 60s, kho cướp thành item
  const [vx, , vz] = mapV(0);
  place(5, vx, vz); hold(5, { interact: true }); // đội Xanh (team 1) tới két Đỏ
  tick(OBJECTIVE.stealHoldSec + 0.5);
  assert.equal(m.vaults[0].bank, 0, "két bị cướp mất 1");
  assert.ok(P(5).treasure != null, "kẻ cướp ôm kho");
  const st = m.tr.list.find((x) => x.stolenFrom === 0)!;
  assert.ok(st, "kho cướp mang cờ stolenFrom");
  assert.ok(m.vaults[0].crackedUntil > m.time + 55, "két miễn cướp 60s");
  // rơi xuống biển → trả về két chủ cũ
  place(5, 0, 0, -20); tick(0.2);
  assert.equal(m.vaults[0].bank, 1, "kho cướp mất tích → về két chủ");
  console.log("✅ cướp két 5s + miễn cướp 60s + trả về khi mất");
}

// 5) Chuyền cho đồng đội trong tầm
{
  const { m, tick, P, place, hold } = await setup();
  tick(OBJECTIVE.firstDropAt + OBJECTIVE.warnSec + 0.2);
  const t = m.tr.list[0];
  place(0, t.p[0], t.p[2]); tick(0.3);
  place(4, t.p[0], t.p[2] + 5); // yaw 0 = hướng +z
  hold(0, { grab: true, yaw: 0 }); tick(0.05); hold(0, {});
  assert.equal(t.state, "thrown", "chuyền → đang bay");
  tick(1.2);
  assert.equal(P(4).treasure, t.id, "đồng đội phải bắt được");
  console.log("✅ chuyền kho báu cho đồng đội");
}

// 6) Thắng khi bán đủ 3
{
  const { m, got, tick, place, hold, mapV } = await setup();
  tick(OBJECTIVE.firstDropAt + OBJECTIVE.warnSec + 0.2);
  assert.equal(OBJECTIVE.winCount, 3);
  m.tr.telemetry.sold[0] = 2;
  m.vaults[0].bank = 1; // One of the two previously sold chests has been stolen.
  m.checkWin(0);
  assert.equal(m.state, "playing");
  const t = m.tr.list[0];
  place(0, t.p[0], t.p[2]); tick(0.3);
  const [bx, , bz] = mapV(0); place(0, bx, bz); hold(0, { interact: true });
  tick(11);
  const end = got.find((x) => x.t === "end") as any;
  assert.ok(end && end.winner === 0, "đội đầu tiên đủ 3 kho thắng ngay");
  console.log("✅ thắng khi bán đủ 3 kho báu");
}
// 7) Người địch ôm rương đứng trong base của MÌNH-đối-thủ thì không bán, chỉ bán ở base đội họ
{
  const { m, tick, P, place, mapV } = await setup();
  tick(OBJECTIVE.firstDropAt + OBJECTIVE.warnSec + 0.2);
  const t = m.tr.list[0];
  place(5, t.p[0], t.p[2]); tick(0.3); // h5 là đội Xanh (team 1)
  assert.equal(t.carrier, "h5", "đội Xanh nhặt rương");
  const [bx, , bz] = mapV(0); place(5, bx, bz); tick(8); // đứng giữa base đội Đỏ
  assert.equal(t.sellProgress, 0, "ôm rương trong base đối phương → không bán");
  const [cx, , cz] = mapV(1); place(5, cx, cz); tick(2);
  assert.ok(t.sellProgress > 0.1, "vào base đội mình → tự bán");
  console.log("✅ rương đứng sai base không bán, đúng base tự bán");
}
// 8) Đang rơi/lơ lửng trong vòng bán thì KHÔNG bán
{
  const { m, tick, P, place, mapV } = await setup();
  tick(OBJECTIVE.firstDropAt + OBJECTIVE.warnSec + 0.2);
  const t = m.tr.list[0];
  place(0, t.p[0], t.p[2]); tick(0.3);
  const [bx, , bz] = mapV(0);
  place(0, bx, bz, 3.2); (P(0).body as any).setGravityScale(0, true); // lơ lửng ~2m trên sàn
  tick(0.5); const hov = t.sellProgress; tick(3); // 0.3s đầu còn tính là "vừa chạm đất"
  assert.equal(t.sellProgress, hov, "lơ lửng/đang rơi → không bán thêm");
  (P(0).body as any).setGravityScale(1, true); place(0, bx, bz); tick(3);
  assert.ok(t.sellProgress > 0.15, "chạm đất → bán");
  console.log("✅ không bán khi đang rơi/lơ lửng");
}
process.exit(0);
