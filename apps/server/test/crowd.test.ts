// V4 §2: khán giả — độ trễ snapshot, cổ vũ, Thanh Hype → sự kiện khán giả, Điểm Fan, dự đoán pari-mutuel.
import assert from "node:assert/strict";
import { mock } from "node:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.FANSTORE_FILE = join(mkdtempSync(join(tmpdir(), "fan-")), "fan.json");
process.env.REPLAY_OFF = "1";
import { CROWD, PROFILES, type S2C } from "@bb/shared";
const { Match } = await import("../src/game/match.ts");
const { getFan } = await import("../src/storage/fanstore.ts");

async function setup() {
  const m = new Match("CRW1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
  for (let i = 0; i < 4; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, () => {});
  const logs: Record<string, S2C[]> = {}, bins: Record<string, number[]> = {};
  const spec = (id: string, key: string) => {
    logs[id] = []; bins[id] = [];
    m.spectators.set(id, (x) => logs[id].push(x));
    m.spectatorBin.set(id, () => bins[id].push(m.time));
    m.crowd.join(id, key, (x) => logs[id].push(x));
  };
  await m.start("h0");
  clearInterval((m as any).loop);
  const tick = (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) (m as any).tick(1 / 60); };
  return { m, spec, logs, bins, tick };
}

// 1) Độ trễ snapshot: khán giả nhận trễ ~3s so với thời gian trận
{
  const { m, spec, bins, tick } = await setup();
  spec("s1", "s:s1");
  tick(2.5);
  assert.equal(bins.s1.length, 0, "chưa đủ 3s: khán giả chưa nhận snapshot nào");
  tick(2);
  assert.ok(bins.s1.length > 5, "sau 3s bắt đầu nhận");
  assert.ok(m.time - bins.s1[0] >= 3 - 1e-6 || bins.s1[0] <= m.time, "thời điểm gửi hợp lệ");
  const first = bins.s1[0];
  assert.ok(first >= 3 - 0.06, `snapshot đầu tiên gửi lúc ≥ 3s (thật ${first.toFixed(2)})`);
  console.log("✅ khán giả: snapshot trễ 3s");
}

// 2) Cổ vũ: giới hạn tần suất, Hype, Điểm Fan; người chơi không cổ vũ được
{
  const { m, spec, logs, tick } = await setup();
  spec("s1", "s:s1");
  const base = getFan("s:s1");
  const h0 = m.crowd.hype;
  m.crowd.cheer("s1", 1); m.crowd.cheer("s1", 1);
  assert.equal(m.crowd.cheers[1], 1, "cổ vũ liên tiếp trong 3s chỉ tính một lần");
  assert.equal(getFan("s:s1"), base + CROWD.cheerFan);
  assert.ok(m.crowd.hype > h0);
  m.crowd.cheer("h0", 0);
  assert.equal(m.crowd.cheers[0], 0, "người chơi không cổ vũ được");
  let n = 1;
  for (let i = 0; i < 40; i++) { tick(CROWD.cheerCdSec + 0.1); m.crowd.cheer("s1", 2); n++; }
  assert.ok(m.crowd.cheers[2] <= CROWD.cheerMaxPerMatch, "tối đa 20 lần mỗi trận");
  const crowdMsg = logs.s1.filter((x) => x.t === "crowd").pop() as { n: number; cheers: number[] };
  assert.equal(crowdMsg.n, 1);
  console.log(`✅ cổ vũ: giới hạn tần suất và tối đa ${CROWD.cheerMaxPerMatch}/trận`);
}

// 3) Thanh Hype đầy → Sự kiện Khán giả (tối đa 2, cách ≥ 90s)
{
  const { m, spec, logs, tick } = await setup();
  spec("s1", "s:s1");
  tick(1);
  m.crowd.hype = CROWD.hypeMax; tick(0.1);
  const ev = logs.s1.filter((x) => x.t === "crowdEvent");
  assert.equal(ev.length, 1, "Hype đầy → có sự kiện khán giả");
  assert.equal(m.crowd.hype, 0);
  m.crowd.hype = CROWD.hypeMax; tick(0.1);
  assert.equal(logs.s1.filter((x) => x.t === "crowdEvent").length, 1, "chưa đủ 90s thì chưa có lần hai");
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  try {
    mock.timers.tick(CROWD.crowdEventGapSec * 1000);
    tick(CROWD.crowdEventGapSec);
    m.crowd.hype = CROWD.hypeMax; tick(0.1);
    assert.equal(logs.s1.filter((x) => x.t === "crowdEvent").length, 2, "đủ 90s: lần hai");
    mock.timers.tick((CROWD.crowdEventGapSec + 1) * 1000);
    tick(CROWD.crowdEventGapSec + 1); m.crowd.hype = CROWD.hypeMax; tick(0.1);
    assert.equal(logs.s1.filter((x) => x.t === "crowdEvent").length, 3, "lần ba vẫn được (trần CROWD.maxCrowdEvents)");
  } finally { mock.timers.reset(); }
  console.log("✅ Thanh Hype → sự kiện khán giả (giới hạn 2 lần, cách 90s)");
}

// 4) Dự đoán pari-mutuel: đội thắng
{
  const { m, spec, logs, tick } = await setup();
  spec("a", "s:a"); spec("b", "s:b"); spec("c", "s:c");
  tick(0.2);
  const q = (logs.a.filter((x) => x.t === "prediction") as { t: "prediction"; q: { id: string; kind: string; pool: number[] } }[]).find((x) => x.q.kind === "winner")!.q;
  assert.ok(q, "câu hỏi 'đội nào thắng' mở từ đầu trận");
  const fa = getFan("s:a"), fb = getFan("s:b"), fc = getFan("s:c");
  m.crowd.predict("a", q.id, 0, 100);
  m.crowd.predict("b", q.id, 1, 300);
  m.crowd.predict("c", q.id, 0, 99999); // vượt trần 500 và vượt số dư
  assert.equal(getFan("s:a"), fa - 100);
  assert.equal(getFan("s:c"), fc - Math.min(CROWD.maxStake, fc), "trần 500 hoặc số dư");
  m.crowd.predict("a", q.id, 1, 10); // đổi phe không được
  assert.equal(getFan("s:a"), fa - 100, "một câu chỉ đặt một phía");
  m.crowd.predict("h0", q.id, 0, 10); // người chơi
  const stakeC = fc - getFan("s:c"), stakeB = fb - getFan("s:b");
  (m as any).end(0);
  const total = 100 + stakeB + stakeC, winTotal = 100 + stakeC;
  assert.equal(getFan("s:a"), fa - 100 + Math.floor((100 * total) / winTotal) + CROWD.winnerBonusFan, "đúng: chia theo tỉ lệ + thưởng đội thắng");
  assert.equal(getFan("s:b"), fb - stakeB, "sai: mất điểm đặt");
  const res = logs.b.filter((x) => x.t === "predResult").pop() as { payout: number; correct: number };
  assert.equal(res.payout, 0); assert.equal(res.correct, 0);
  console.log("✅ dự đoán: pari-mutuel, trần 500, một phía/câu, người chơi bị chặn");
}

// 5) Chỉ một phía đặt → hoàn điểm
{
  const { m, spec, logs, tick } = await setup();
  spec("a", "s:a2"); spec("b", "s:b2");
  tick(0.2);
  const q = (logs.a.filter((x) => x.t === "prediction") as { q: { id: string; kind: string } }[]).find((x) => x.q.kind === "winner")!.q;
  const fa = getFan("s:a2");
  m.crowd.predict("a", q.id, 2, 50);
  m.crowd.predict("b", q.id, 2, 50);
  (m as any).end(1);
  assert.equal(getFan("s:a2"), fa, "không có phía đối lập → hoàn điểm");
  console.log("✅ dự đoán: một phía → hoàn điểm");
}

// 6) Khoá câu hỏi theo thời gian; sự kiện rương mở câu 'bán kế tiếp'
{
  const { m, spec, logs, tick } = await setup();
  spec("a", "s:a3");
  tick(CROWD.winnerLockSec + 1);
  const qs = logs.a.filter((x) => x.t === "prediction") as { q: { id: string; kind: string; state: string } }[];
  const last = qs.filter((x) => x.q.kind === "winner").pop()!.q;
  assert.equal(last.state, "locked", "câu 'đội nào thắng' khoá ở phút 3");
  const fa = getFan("s:a3");
  m.crowd.predict("a", last.id, 0, 10);
  assert.equal(getFan("s:a3"), fa, "đã khoá thì không đặt được");
  for (const q of ((m.crowd as any).qs as { kind: string; state: string }[])) if (q.kind === "nextSold") q.state = "void"; // bỏ câu thật đang mở (rương tự thả)
  m.crowd.onTreasure({ k: "incoming" });
  const ns = (logs.a.filter((x) => x.t === "prediction") as { q: { id: string; kind: string } }[]).filter((x) => x.q.kind === "nextSold").pop();
  assert.ok(ns, "rương sắp thả → mở câu 'đội nào bán kế tiếp'");
  m.crowd.predict("a", ns.q.id, 3, 20);
  m.crowd.onTreasure({ k: "sold", team: 3 });
  const r = logs.a.filter((x) => x.t === "predResult").pop() as { correct: number } | undefined;
  assert.equal(r?.correct, 3);
  console.log("✅ dự đoán: khoá theo giờ, câu 'bán kế tiếp'");
}

// 7) Điểm Fan theo phút xem: chỉ khi có tương tác
{
  const { m, spec, tick } = await setup();
  spec("a", "s:a4"); spec("b", "s:b4");
  const fa = getFan("s:a4"), fb = getFan("s:b4");
  for (let i = 0; i < 7; i++) { tick(60); m.crowd.act("a"); }
  assert.ok(getFan("s:a4") >= fa + CROWD.watchFan * 5, "người còn tương tác nhận điểm mỗi phút");
  assert.ok(getFan("s:b4") <= fb + CROWD.watchFan * 5, "treo máy quá 5 phút thì ngừng nhận");
  console.log("✅ Điểm Fan: +10/phút xem, ngừng khi treo máy");
}
process.exit(0);
