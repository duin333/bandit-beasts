// Kiểm thử tổng hợp: (1) 27 kỹ năng đặc trưng & cooldown, (2) rơi & nhặt thùng vũ khí trên toàn bộ 11 map (không kẹt vật cản), (3) luồng stream / xem trận / overlay OBS.
import assert from "node:assert/strict";
import { ANIMALS, ANIMAL_SKILLS, MAP_IDS, PROFILES, WEAPONS, type AnimalId, type S2C } from "@bb/shared";
import { Match, EMPTY_INPUT } from "../src/game/match.js";
import { botThink } from "../src/game/bots.js";
import { liveList } from "../src/game/live.js";

// These checks assert base cooldowns and forces. Random map augments can reduce
// cooldowns by 35% or change impulses before the first test casts a skill.
process.env.NO_START_AUG = "1";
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
  step(m, 5);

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

// Verify effects separately from cooldown packets, with a fixed aim along +Z.
{
  const m = new Match("ROLE", "duo", "p", false, PROFILES.hackathon_full, () => {}, "foam_range");
  for (const [id,team] of [["p",0],["a",0],["e",1],["b",1]] as const) {
    m.addPlayer(id,id,"bear",false,()=>{},team);
  }
  await m.start("p");
  stopLoop(m);
  step(m, 20 * 60 + 5);
  const [p,a,e,b] = ["p","a","e","b"].map(id => m.players.get(id)!);
  const origin = { x: 0, y: 1, z: 0 }, forward = { x: 0, z: 1 };
  const cast = (animal: AnimalId, distance = 1.2, second = 8) => {
    for (const [o,z] of [[p,0],[a,1],[e,distance],[b,second]] as const) {
      o.body!.setEnabled(true);
      o.body!.setTranslation({ ...origin,z },true);
      o.body!.setLinvel({ x:0,y:0,z:0 },true);
      Object.assign(o,{dazedUntil:0,stamina:10,deadUntil:0,stunImmuneUntil:0,skillRush:undefined,
        skillBuffUntil:0,skillSpeedMul:1,dmgLog:[],invisUntil:0,jumpsUsed:1});
    }
    e.invisUntil = m.time + 2;
    p.animal = animal;
    m["castAnimalSkill"](p,origin,forward);
    assert.equal(a.body!.linvel().z,0,"friendly fire: "+animal);
  };
  const v = () => e.body!.linvel(), move = () => p.body!.linvel();
  for (const s of Object.values(ANIMAL_SKILLS)) {
    assert.ok((s.force ?? 0) <= 500 && (s.daze ?? 0) <= 0.7 && s.cd >= 8);
  }
  cast("bear",-2); assert.ok(v().z < 0 && Math.abs(v().y - 3.875) < 0.001);
  cast("cat",1,1.3); assert.ok(move().y > 0 && v().z > 0 && !b.body!.linvel().z && p.stamina===30);
  cast("rabbit"); assert.ok(move().y > 10 && !v().z);
  cast("pig",1,1.3); assert.ok(v().x && b.body!.linvel().x && !v().z);
  const prior = v().x;
  m["skillContact"](p,origin,forward);
  assert.equal(v().x,prior);
  cast("bull",1,1.3); assert.ok(!move().z && m.isDazed(e) && !m.isDazed(b));
  cast("fox"); assert.ok(p.invisUntil > m.time && p.skillSpeedMul > 1);
  cast("panda"); assert.ok(a.stamina===40 && a.stunImmuneUntil>m.time && p.stunImmuneUntil>m.time);
  cast("tiger",3); assert.equal(v().z,0);
  m["skillContact"](p,{...origin,z:2},forward);
  assert.ok(v().z>0 && move().z>0);
  cast("teddy"); assert.ok(a.stunImmuneUntil>m.time && p.stunImmuneUntil>m.time);
  cast("sheep"); assert.ok(v().z>0 && p.stunImmuneUntil>m.time && !a.stunImmuneUntil);
  cast("raccoon"); assert.ok(p.invisUntil>m.time && m["decoys"].some(d=>d.src===p));
  p.input.mx = 0; p.input.mz = 1;
  cast("zebra"); assert.ok(!move().x && move().z > 0 && p.skillSpeedMul===1.2 && Number(p.stamina)===45);
  p.input.mz = 0;
  cast("zebra"); assert.ok(!move().x && move().z > 0);
  p.input.mx = 1;
  cast("zebra"); assert.ok(move().x > 0 && !move().z);
  p.input.mx = -1;
  cast("zebra"); assert.ok(move().x < 0);
  p.input.mx = 0;
  cast("dog",2,-1); assert.ok(!e.invisUntil && v().z>0 && !b.body!.linvel().z);
  cast("bulldog",2,1); assert.ok(!m.isDazed(e) && m.isDazed(b));
  cast("lion",2,3); assert.ok(m.isDazed(e) && m.isDazed(b));
  assert.ok(e.dazedUntil - m.time <= 0.5 && !e.dmgLog.length);
  cast("cow"); assert.ok(Number(a.stamina)===55 && v().z>0);
  cast("monkey"); assert.ok(!p.jumpsUsed && move().y>0);
  cast("moose"); assert.ok(v().y>4.5);
  cast("elephant",1,4); assert.ok(!v().z && b.body!.linvel().z>0);
  cast("koala", 3, 3.5);
  assert.ok(v().z < 0 && !b.body!.linvel().z && !m.isDazed(e));
  cast("koala", -2);
  assert.equal(v().z, 0);
  p.body!.setLinvel({x:8,y:-2,z:4},true);
  m["castAnimalSkill"](p,origin,forward);
  assert.ok(!move().x && !move().z && move().y === -2);
  e.grabTarget = a.id; a.grabbedBy = e.id;
  cast("teddy");
  assert.ok(!e.grabTarget && !a.grabbedBy);
  p.grabbedBy = e.id; e.grabTarget = p.id;
  p.skillCdUntil = 0;
  p.edge.skill = true;
  m["updatePlayer"](p, 1/60);
  assert.ok(!p.grabbedBy && !e.grabTarget && p.skillCdUntil > m.time);
  p.edge.skill = false;
  cast("unicorn"); assert.ok(a.skillSpeedMul>1 && move().y>0);
  cast("hippo",5,-2); assert.ok(v().z>0 && !b.body!.linvel().z);
  cast("horse"); assert.ok(move().z>0 && p.skillSpeedMul>1 && !v().z);
  cast("rhino"); assert.ok(p.stunImmuneUntil>m.time && v().z>0 && m.isDazed(e));
  const immuneUntil = e.stunImmuneUntil;
  m.time = e.dazedUntil + 0.05;
  m["daze"](e,p,0.35);
  assert.ok(!m.isDazed(e) && immuneUntil > m.time);
  m["teamStats"][e.team].dazeShield = 1;
  e.shieldUsed = false;
  cast("bear"); assert.ok(e.shieldUsed && !m.isDazed(e) && v().z>0);
  m["teamStats"][e.team].dazeShield = 0;
  cast("squirrel"); assert.ok(move().z<0 && Number(p.stamina)===40);
  assert.equal(m["hit"](e,p,forward,300,1), false);
  assert.equal(m["hit"](e,p,forward,300,1), true);
  cast("squirrel");
  m.time += 0.41;
  assert.equal(m["hit"](e,p,forward,300,1), true);
  cast("deer"); assert.ok(move().y>0 && move().z>10 && p.skillSpeedMul>1);
  cast("donkey",-2,1); assert.ok(v().z<0 && !b.body!.linvel().z);
  cast("pig", 8);
  p.skillRush = undefined;
  p.skillCdUntil = 0;
  p.diveCd = 0;
  p.stamina = 100;
  m.setInput(p.id, { ...EMPTY_INPUT, seq: 1, skill: true, dive: true, sp: true });
  step(m, 1);
  assert.ok(p.skillCdUntil > m.time && p.diveUntil <= m.time && p.diveCd <= 0);
  step(m, 22);
  assert.equal(p.skillRush, undefined);
  cast("donkey", 2);
  p.skillCdUntil = 0;
  const decide = () => {
    p.botMem = {tick:8};
    return botThink(m,p);
  };
  assert.ok(!decide().skill, "ignore invisible target");
  e.invisUntil = 0;
  const rear = decide();
  assert.ok(rear.skill && Math.cos(rear.by!) < -0.99, "turn rear kick toward target");
  p.skillCdUntil = m.time+1;
  assert.ok(!decide().skill);
  p.animal = "teddy"; p.skillCdUntil = 0; p.grabbedBy = e.id;
  assert.ok(decide().skill, "break grab");

  m.destroy();
  console.log("27 skill roles, targeting, force caps and one-hit contacts passed");
}
