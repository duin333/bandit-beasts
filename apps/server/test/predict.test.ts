// Test netcode headless: client prediction với ping giả 150ms (75ms mỗi chiều), đồng hồ giả lập.
// So sánh vị trí hiển thị của chính mình với vị trí thật trên server:
//  - không dự đoán: chỉ thấy snapshot cũ (trễ ping + nội suy)
//  - có dự đoán: phải gần vị trí thật hơn rõ rệt.
import assert from "node:assert/strict";
import { PROFILES, type S2C, type Snapshot } from "@bb/shared";
import { Match } from "../src/game/match.ts";

let T = 0;
(globalThis as any).performance = { now: () => T };
const { Predictor } = await import("../../web/src/net/predict.ts");

const ONE_WAY = 75;
const toClient: { at: number; m: S2C }[] = [];
const toServer: { at: number; fn: () => void }[] = [];
const m = new Match("NET", "duo", "h", true, PROFILES.hackathon_full, () => {});
m.addPlayer("h", "H", "cat", false, (msg) => toClient.push({ at: T + ONE_WAY, m: msg }));
await m.start("h");
clearInterval((m as any).loop);
// bot đứng yên để chỉ đo chuyển động của mình
for (const p of m.players.values()) if (p.bot) p.bot = false;

const pred = new Predictor();
pred.mapId = "harbor_sunset";
pred.animal = "cat";
const received: { at: number; s: Snapshot }[] = [];
const errPred: number[] = [], errBase: number[] = [];
// Đo "cái mình thấy lúc t" so với "vị trí thật khi input lúc t tới server (t + 75ms)"
const pending: { due: number; pred: [number, number, number] | null; base: [number, number, number] | null }[] = [];
for (let f = 0; f < 60 * 20; f++) {
  T += 1000 / 60;
  // kịch bản: chạy vòng tròn + nhảy định kỳ
  const yaw = f * 0.01;
  const inp = { seq: 0, mx: Math.sin(yaw), mz: Math.cos(yaw), yaw, jump: f % 90 < 3, run: false, punch: false, grab: false, dive: false, interact: false };
  for (const st of pred.step(1 / 60, () => ({ ...inp }))) toServer.push({ at: T + ONE_WAY, fn: () => m.setInput("h", st) }); // mỗi bước 60Hz gửi riêng, server tiêu thụ 1 bước/tick
  while (toServer.length && toServer[0].at <= T) toServer.shift()!.fn();
  (m as any).tick(1 / 60);
  while (toClient.length && toClient[0].at <= T) {
    const msg = toClient.shift()!.m;
    if (msg.t === "snap") { pred.onSnapshot(msg, "h"); received.push({ at: T, s: msg }); }
  }
  const truth = m.players.get("h")!.body!.translation();
  // không dự đoán = nội suy snapshot trễ 100ms (đúng như client đang render người khác)
  const old = [...received].reverse().find((r) => r.at <= T - 100);
  pending.push({ due: T + ONE_WAY, pred: pred.renderPos(), base: old ? old.s.players.find((p) => p.id === "h")!.p : null });
  while (pending.length && pending[0].due <= T) {
    const e = pending.shift()!;
    if (f > 120 && e.pred && e.base) {
      errPred.push(Math.hypot(e.pred[0] - truth.x, e.pred[2] - truth.z));
      errBase.push(Math.hypot(e.base[0] - truth.x, e.base[2] - truth.z));
    }
  }
}
const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const p95 = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
console.log(`ping 150ms — lệch so với server: KHÔNG dự đoán avg ${avg(errBase).toFixed(2)}m p95 ${p95(errBase).toFixed(2)}m | CÓ dự đoán avg ${avg(errPred).toFixed(2)}m p95 ${p95(errPred).toFixed(2)}m | rtt đo được ${pred.rtt.toFixed(0)}ms`);
assert.ok(errPred.length > 500, "dự đoán phải hoạt động phần lớn thời gian");
assert.ok(avg(errPred) < avg(errBase) * 0.6, "dự đoán phải giảm lệch rõ rệt");
assert.ok(avg(errPred) < 0.15, `sai số trung bình phải < 15cm (được ${avg(errPred).toFixed(3)}m)`);
console.log("✅ client prediction OK");
process.exit(0);
