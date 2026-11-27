// Kiểm thử tổng hợp: (1) 27 kỹ năng đặc trưng & cooldown, (2) rơi & nhặt thùng vũ khí trên toàn bộ 11 map (không kẹt vật cản), (3) luồng stream / xem trận / overlay OBS.
import assert from "node:assert/strict";
import { ANIMALS, ANIMAL_SKILLS, MAP_IDS, PROFILES, WEAPONS, type AnimalId, type S2C } from "@bb/shared";
import { Match, EMPTY_INPUT } from "../src/game/match.js";
import { liveList } from "../src/game/live.js";

const step = (m: Match, n: number) => {
  const t = (m as unknown as { tick(dt: number): void }).tick.bind(m);
  for (let i = 0; i < n; i++) t(1 / 60);
};
const stopLoop = (m: Match) => clearInterval((m as unknown as { loop?: NodeJS.Timeout }).loop);

// 1. Kiểm thử toàn bộ 27 kỹ năng thú + hồi chiêu + gửi gói skillCd
{
  const m = new Match("SK01", "squad", "p1", false, PROFILES.hackathon_full, () => {}, "rail_yard");
  const msgs: S2C[] = [];
  const p1 = m.addPlayer("p1", "Tester", "bear", false, (msg) => msgs.push(msg), 0);
  const p2 = m.addPlayer("p2", "Enemy", "fox", false, () => {}, 1);
  assert.ok(typeof p1 !== "string" && typeof p2 !== "string");
  await m.start("p1");
  stopLoop(m);
  // Đóng đợt vote Lõi Map đầu trận để vào giao tranh
  step(m, 20 * 60 + 5);

  for (const animal of Object.keys(ANIMALS) as AnimalId[]) {
    const sk = ANIMAL_SKILLS[animal];
    assert.ok(sk, `Thiếu kỹ năng cho ${animal}`);
    p1.animal = animal;
    p1.skillCdUntil = 0;
    p1.dazedUntil = 0;
    p1.body!.setTranslation({ x: 0, y: 1, z: 0 }, true);
    p1.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
    p2.body!.setTranslation({ x: 0, y: 1, z: 1.8 }, true);
    p2.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
    msgs.length = 0;

    m.setInput("p1", { ...EMPTY_INPUT, seq: 1, skill: true, sp: true });
    step(m, 1);
    const cdMsg = msgs.find((x): x is Extract<S2C, { t: "skillCd" }> => x.t === "skillCd");
    assert.ok(cdMsg, `${animal} không gửi gói skillCd khi kích hoạt`);
    assert.equal(cdMsg.cd, sk.cd);
    assert.ok(p1.skillCdUntil > m.time, `${animal} không bật hồi chiêu`);

    // Gọi lại ngay khi đang hồi chiêu → không được kích hoạt lần 2
    msgs.length = 0;
    m.setInput("p1", { ...EMPTY_INPUT, seq: 2, skill: true, sp: true });
    step(m, 1);
    assert.ok(!msgs.some((x) => x.t === "skillCd"), `${animal} vẫn dùng được kỹ năng khi đang hồi chiêu`);
  }
  m.destroy();
  console.log("✅ 27/27 kỹ năng đặc trưng + hồi chiêu + skillCd");
}

// 2. Kiểm thử rơi & nhặt thùng vũ khí trên toàn bộ 11 map (không kẹt trong tượng/cột trung tâm)
{
  for (const mapId of MAP_IDS) {
    const m = new Match(`CR_${mapId}`, "squad", "p1", false, PROFILES.hackathon_full, () => {}, mapId);
    const p1 = m.addPlayer("p1", "Picker", "cat", false, () => {}, 0);
    assert.ok(typeof p1 !== "string");
    await m.start("p1");
    stopLoop(m);
    step(m, 20 * 60 + 5);

    // Tua tới thời điểm rơi thùng đầu tiên
    m.time = WEAPONS.crateFirstSec + 0.1;
    step(m, 2);
    const hazards = (m as unknown as { hazards: { k: string; p: [number, number, number] }[] }).hazards;
    const crate = hazards.find((h) => h.k === "crate");
    assert.ok(crate, `Map ${mapId} không rơi thùng vũ khí`);

    // Di chuyển người chơi tới đúng vị trí thùng → phải nhặt được ngay
    p1.dazedUntil = 0; p1.deadUntil = 0;
    p1.body!.setEnabled(true);
    p1.body!.setTranslation({ x: crate.p[0], y: crate.p[1] + 0.4, z: crate.p[2] }, true);
    p1.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
    p1.weaponHits = 0; p1.panUntil = 0;
    step(m, 2);
    assert.ok(p1.weaponHits > 0 || p1.panUntil > m.time, `Map ${mapId}: người chơi đứng sát thùng tại [${crate.p}] nhưng không nhặt được vũ khí`);
    m.destroy();
  }
  console.log(`✅ Rơi & nhặt thùng vũ khí sạch không kẹt trên đủ ${MAP_IDS.length}/11 map`);
}

// 3. Kiểm thử luồng Stream / Xem trận / Overlay OBS (bao gồm thời lượng Không giới hạn & sync giữa trận)
{
  const m = new Match("STRM01", "squad", "h1", false, PROFILES.hackathon_full, () => {}, "harbor_sunset");
  m.matchSec = 0; // Không giới hạn → durationSec = Infinity
  m.addPlayer("h1", "Streamer", "lion", false, () => {}, 0);
  await m.start("h1");
  stopLoop(m);

  // liveList phải trả về timeLeft = -1 (không phải Infinity/null làm lỗi JSON)
  const list = liveList([m], m.ipKey);
  assert.equal(list.length, 1);
  assert.equal(list[0].timeLeft, -1);
  assert.equal(JSON.parse(JSON.stringify(list[0])).timeLeft, -1);

  // Overlay OBS kết nối và nhận đủ hype, crowd, donateCfg, topFans
  const ovMsgs: S2C[] = [];
  m.overlays.set("ov1", (msg) => ovMsgs.push(msg));
  m.crowd.joinOverlay((msg) => ovMsgs.push(msg));
  assert.ok(ovMsgs.some((x) => x.t === "hype"));
  assert.ok(ovMsgs.some((x) => x.t === "crowd"));
  assert.ok(ovMsgs.some((x) => x.t === "donateCfg"));
  assert.ok(ovMsgs.some((x) => x.t === "topFans"));

  // Khán giả vào xem giữa trận nhận start + đồng bộ bounty/levers/foam
  const spMsgs: S2C[] = [];
  m.bountyIds.add("h1");
  m.sendStartTo((msg) => spMsgs.push(msg));
  assert.ok(spMsgs.some((x) => x.t === "start" && x.durationSec === 0));
  assert.ok(spMsgs.some((x) => x.t === "bounty" && x.ids.includes("h1")));
  m.destroy();
  console.log("✅ Luồng Stream / Xem trận / Overlay OBS (kể cả Không giới hạn)");
}
