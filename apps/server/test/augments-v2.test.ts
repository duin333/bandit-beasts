// Kiểm thử hệ thống 50 Lõi mới, đóng băng trận 20s, vote 3 thẻ cùng bậc realtime, và quy tắc 1 rương drop nghiêm ngặt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AUGMENTS, AUGMENT_CARDS_PER_ROUND, AUGMENT_MAX_ROUNDS, AUGMENT_VOTE_SEC, OBJECTIVE, PROFILES, type S2C } from "@bb/shared";
import { Match } from "../src/game/match.js";

const step = (m: Match, n: number) => {
  const t = (m as unknown as { tick(dt: number): void }).tick.bind(m);
  for (let i = 0; i < n; i++) t(1 / 60);
};
const stopLoop = (m: Match) => clearInterval((m as unknown as { loop?: NodeJS.Timeout }).loop);

// Check the same sprite that ui/icons.ts uses for the in-match cards.
{
  assert.equal(AUGMENTS.length, 50);
  const sprite = readFileSync(resolve(import.meta.dirname, "../../web/public/assets/bb-ui/icons/bb-icons.svg"), "utf8");
  for (const a of AUGMENTS) {
    const id = `bb-ic-${a.icon === "arrow" ? "next" : a.icon}`;
    assert.ok(sprite.includes(`<symbol id="${id}"`), `Lõi ${a.id} thiếu icon ${id} trong sprite`);
  }
  console.log("✅ 50/50 lõi mới (10 Map + 15 Bạc + 15 Vàng + 10 Kim Cương), 100% icon từ pack sẵn");
}

// 2. Đợt 1 mở ngay lúc bắt đầu trận (3 lõi Map), đóng băng hoàn toàn trận 20s, đếm vote realtime
{
  const m = new Match("AUG01", "squad", "p1", false, PROFILES.hackathon_full, () => {}, "rail_yard");
  const msgs: S2C[] = [];
  m.addPlayer("p1", "Alice", "bear", false, (x) => msgs.push(x), 0);
  m.addPlayer("p2", "Bob", "cat", false, () => {}, 1);
  await m.start("p1");
  stopLoop(m);

  const v1 = msgs.find((x): x is Extract<S2C, { t: "augVote" }> => x.t === "augVote");
  assert.ok(v1, "Đợt 1 không tự mở khi bắt đầu trận");
  assert.equal(v1.phase, 1);
  assert.equal(v1.tier, "map");
  assert.equal(v1.cards.length, AUGMENT_CARDS_PER_ROUND);
  assert.equal(v1.endsAt, AUGMENT_VOTE_SEC);
  assert.ok(v1.cards.every((c) => c.tier === "map"), "Đợt 1 phải toàn bộ là lõi Map");

  // Đóng băng hoàn toàn: chạy 300 tick (5s) mà m.time vẫn = 0
  step(m, 300);
  assert.equal(m.time, 0, "Thời gian trận không được chạy trong lúc chọn lõi!");

  // p1 vote → nhận augTally realtime, vẫn chưa đóng vì p2 chưa vote
  msgs.length = 0;
  m.voteAug("p1", v1.cards[0].id);
  const tally = msgs.find((x): x is Extract<S2C, { t: "augTally" }> => x.t === "augTally");
  assert.ok(tally && tally.tally[v1.cards[0].id] >= 1, "Không gửi augTally realtime");
  step(m, 60);
  assert.equal(m.time, 0, "Trận vẫn phải đóng băng khi chưa đủ người vote");

  // p2 vote → chốt ngay và trận tiếp tục chạy!
  msgs.length = 0;
  m.voteAug("p2", v1.cards[0].id);
  const res1 = msgs.find((x): x is Extract<S2C, { t: "augResult" }> => x.t === "augResult");
  assert.ok(res1 && res1.mapPick === v1.cards[0].id, "Không chốt đúng lõi Map nhiều phiếu nhất");
  step(m, 60);
  assert.ok(m.time > 0.9, "Trận phải chạy lại ngay sau khi đóng bảng chọn lõi");

  // 3. Bán rương → mở đợt vote tiếp theo (3 lõi cùng bậc Bạc/Vàng/Kim Cương), không vượt quá 9 đợt
  msgs.length = 0;
  m.onTreasureSold();
  const v2 = msgs.find((x): x is Extract<S2C, { t: "augVote" }> => x.t === "augVote");
  assert.ok(v2 && v2.phase === 2 && v2.cards.length === AUGMENT_CARDS_PER_ROUND, "Sau khi bán rương phải mở đợt vote 3 lõi");
  assert.ok(["silver", "gold", "diamond"].includes(v2.tier), "Đợt 2+ phải là Bạc/Vàng/Kim Cương");
  assert.ok(v2.cards.every((c) => c.tier === v2.tier), "Tất cả lõi trong đợt phải cùng bậc");

  // Hết đúng 20s tự chốt mà thời gian trận vẫn đứng yên
  const frozenAt = m.time;
  step(m, AUGMENT_VOTE_SEC * 60);
  assert.equal(m.time, frozenAt, "Trong suốt 20s đóng băng thời gian trận vẫn không được cộng thêm");
  step(m, 10);
  assert.ok(m.time > frozenAt, "Sau khi hết 20s chọn lõi, trận phải tiếp tục");

  // Tối đa 9 đợt
  for (let i = 0; i < 12; i++) {
    m.onTreasureSold();
    if (msgs.some((x) => x.t === "augVote" && x.phase > AUGMENT_MAX_ROUNDS)) assert.fail("Vượt quá 9 đợt chọn lõi");
    step(m, AUGMENT_VOTE_SEC * 60 + 5);
  }
  m.destroy();
  console.log(`✅ Đóng băng trận ${AUGMENT_VOTE_SEC}s + ${AUGMENT_CARDS_PER_ROUND} lõi cùng bậc + augTally realtime + tối đa ${AUGMENT_MAX_ROUNDS} đợt`);
}

// 4. Quy tắc rương drop nghiêm ngặt: chỉ 1 rương drop tới khi bán xong; cướp két thì mới có 2 rương
{
  const m = new Match("DRP01", "squad", "p1", false, PROFILES.hackathon_full, () => {}, "rail_yard");
  const p1 = m.addPlayer("p1", "Runner", "cat", false, () => {}, 0);
  const p2 = m.addPlayer("p2", "Thief", "fox", false, () => {}, 1);
  assert.ok(typeof p1 !== "string" && typeof p2 !== "string");
  await m.start("p1");
  stopLoop(m);
  // Bỏ qua đợt vote Map đầu trận
  step(m, AUGMENT_VOTE_SEC * 60 + 5);

  // Tua tới sau lần thả đầu tiên + 200 giây (hơn 2 chu kỳ dropEverySec)
  m.time = OBJECTIVE.firstDropAt + 1;
  step(m, 5);
  assert.equal(m.tr.list.filter((t) => t.stolenFrom < 0).length, 1, "Phải có đúng 1 rương drop");
  m.time += 200;
  step(m, 10);
  assert.equal(m.tr.list.filter((t) => t.stolenFrom < 0).length, 1, "Tuyệt đối không được thả rương drop thứ 2 khi rương 1 chưa bán!");

  // Cướp két đội 0 → được phép có 2 rương cùng lúc trên bản đồ!
  m.vaults[0].bank = 1;
  const stolen = m.tr.stealFrom(p2, 0);
  assert.ok(stolen, "Cướp két phải thành công");
  assert.equal(m.tr.list.length, 2, "Cướp két xong phải có 2 rương (1 drop + 1 cướp)");
  m.destroy();
  console.log("✅ Quy tắc rương drop nghiêm ngặt: chỉ 1 rương drop, cướp két mới có 2 rương");
}
