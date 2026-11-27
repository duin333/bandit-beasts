// Hitbox vùng (đầu/thân/chân) + lag compensation (tua vị trí mục tiêu theo viewTime của client)
import assert from "node:assert/strict";
import { PROFILES, PHYS, hitZone, poseAt, rewindTime, MAX_REWIND_SEC, type Pose } from "@bb/shared";
import { Match } from "../src/game/match.ts";

// ---- đơn vị ----
const hist: Pose[] = [0, 0.1, 0.2, 0.3].map((t) => ({ t, x: t * 10, y: 1, z: 0, s: 1 }));
assert.equal(poseAt(hist, 0.15)!.x, 1.5, "nội suy giữa hai mẫu");
assert.equal(poseAt(hist, -5)!.x, 0, "kẹp đầu");
assert.equal(poseAt(hist, 9)!.x, 3, "kẹp cuối");
assert.equal(rewindTime(10, undefined), 10);
assert.equal(rewindTime(10, 9.9), 9.9);
assert.equal(rewindTime(10, 5), 10 - MAX_REWIND_SEC, "trần bù trễ");
assert.equal(rewindTime(10, 11), 10, "không tua về tương lai");
assert.equal(rewindTime(10, NaN), 10);
assert.equal(hitZone(3, 1.5, 1, true), "head");
assert.equal(hitZone(3, 1.5, 1, false), "body", "đứng/lên không phải đòn bổ đầu");
assert.equal(hitZone(1.5, 3, 1, false), "legs");
assert.equal(hitZone(1.5, 1.2, 1, true), "body");
assert.equal(hitZone(3, 1.5, 2, true), "body", "thú to (scale 2) → ngưỡng cao hơn");
console.log("✅ đơn vị hitzones");

// ---- tích hợp ----
const m: any = new Match("HZ1", "duo", "h", true, PROFILES.hackathon_full, () => {}, "harbor_sunset");
m.addPlayer("h", "H", "panda", false, () => {});
await m.start("h"); clearInterval(m.loop);
const me = m.players.get("h");
const foe = [...m.players.values()].find((p: any) => p.team !== me.team);
const tick = (n = 1) => { for (let i = 0; i < n; i++) m.tick(1 / 60); };
for (const p of m.players.values()) if (p !== me && p !== foe) p.body.setTranslation({ x: 100, y: 30, z: 100 }, true);
foe.bot = false; me.bot = false;
const boxes = m.map.boxes;
const clear = (x: number, z0: number) => { for (let z = z0; z <= z0 + 8; z += 0.4) for (const b of boxes) if (b.kind !== "bridge" && Math.abs(x - b.pos[0]) < b.size[0] / 2 + 3 && Math.abs(z - b.pos[2]) < b.size[2] / 2 + 3 && b.pos[1] + b.size[1] / 2 > 0.2 && b.pos[1] - b.size[1] / 2 < 6) return false; return true; };
let lane: [number, number] | null = null;
for (let x = -30; x <= 30 && !lane; x += 2) for (let z = -30; z <= 20 && !lane; z += 2) if (clear(x, z)) lane = [x, z];
assert.ok(lane, "có chỗ trống");
const [lx, lz] = lane!;
const reset = () => {
  me.punchCd = 0; me.dazedUntil = 0; foe.dazedUntil = 0; foe.stunImmuneUntil = 0; foe.shieldUsed = false; me.prev = { ...me.prev, punch: false };
  me.input = { ...me.input, yaw: 0, punch: false, mx: 0, mz: 0, vt: undefined }; me.viewTime = undefined; foe.input = { ...foe.input, mx: 0, mz: 0 };
  for (const q of [me, foe]) { q.body.setLinvel({ x: 0, y: 0, z: 0 }, true); q.hist.length = 0; }
};
const place = (p: any, x: number, y: number, z: number) => p.body.setTranslation({ x, y, z }, true);
const hold = (p: any, x: number, y: number, z: number) => { place(p, x, y, z); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); };

// Lag comp: mục tiêu ở trước mặt 1.2m ở t0, rồi chạy sang bên (5m) trong 0.2s; đấm khi client còn thấy nó ở chỗ cũ
const scenario = (vtOffset: number | null, moveSec = 0.2) => {
  reset();
  me.body.setTranslation({ x: lx, y: 1.5, z: lz }, true);
  for (let i = 0; i < 20; i++) { hold(me, lx, 1.5, lz); hold(foe, lx, 1.5, lz + 1.2); tick(); }
  const tSeen = m.time;
  for (let i = 0; i < Math.round(moveSec * 60); i++) { hold(me, lx, 1.5, lz); hold(foe, lx + 5, 1.5, lz + 1.2); tick(); }
  me.input = { ...me.input, punch: true, vt: vtOffset === null ? undefined : tSeen + vtOffset }; me.viewTime = me.input.vt;
  hold(me, lx, 1.5, lz); hold(foe, lx + 5, 1.5, lz + 1.2);
  const dz0 = foe.dazedUntil; let hit = false;
  const before = m.stats.punches;
  tick();
  me.prev = { ...me.input }; // tránh lặp
  return { punched: m.stats.punches > before, hit: foe.body.linvel().x !== 0 || foe.body.linvel().z > 0.5 };
};
const noComp = scenario(null);
assert.ok(noComp.punched && !noComp.hit, "không có vt: mục tiêu đã chạy xa → trượt");
const comp = scenario(0.0);
assert.ok(comp.punched && comp.hit, "có vt: tua về lúc client thấy mục tiêu → trúng");
const tooOld = scenario(0.0, 0.6);
assert.ok(tooOld.punched && !tooOld.hit, "vt cũ hơn trần bù trễ → vẫn trượt (chống lạm dụng)");
console.log("✅ lag compensation: trượt→trúng khi có vt; vt quá cũ bị chặn");

// Vùng: đầu (bổ từ trên, đang rơi), thân, chân
const zoneTest = (meY: number, foeY: number, falling: boolean) => {
  reset();
  const h0 = m.stats.headHits, l0 = m.stats.legHits;
  for (let i = 0; i < 12; i++) { hold(foe, lx, foeY, lz + 1.1); hold(me, lx, meY, lz); tick(); }
  hold(foe, lx, foeY, lz + 1.1); hold(me, lx, meY, lz);
  if (falling) me.body.setLinvel({ x: 0, y: -3, z: 0 }, true);
  me.prev = { ...me.prev, punch: false }; me.input = { ...me.input, punch: true };
  foe.dazedUntil = 0; me.punchCd = 0;
  tick();
  return { head: m.stats.headHits - h0, legs: m.stats.legHits - l0, dazed: m.isDazed(foe) };
};
// (grounded của `me` do m tự tính từ raycast; đặt trên không → không grounded)
const head = zoneTest(4.0, 2.6, true);
assert.equal(head.head, 1, "bổ từ trên → trúng đầu"); assert.ok(head.dazed, "đầu → choáng");
const legs = zoneTest(2.6, 4.0, false);
assert.equal(legs.legs, 1, "đối thủ ở trên cao → trúng chân"); assert.ok(legs.dazed);
const body = zoneTest(2.6, 2.6, false);
assert.ok(body.head === 0 && body.legs === 0 && !body.dazed, "ngang tầm → thân, không choáng");
console.log("✅ vùng trúng đầu/thân/chân");
process.exit(0);
