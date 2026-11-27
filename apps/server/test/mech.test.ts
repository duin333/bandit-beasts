// Sàn di động chở người + cần gạt đảo trạng thái cổng (server thật, không bot)
import assert from "node:assert/strict";
import { PROFILES, moverPos, MAPS } from "@bb/shared";
import { Match } from "../src/game/match.ts";

async function mk(map: any) {
  const m = new Match("MECH" + map, "duo", "h", true, PROFILES.hackathon_full, () => {}, map);
  m.addPlayer("h", "H", "panda", false, () => {});
  await m.start("h");
  clearInterval((m as any).loop);
  return m as any;
}
{
  const m = await mk("moon_base");
  const mv = MAPS.moon_base.movers[0];
  const p = m.players.get("h");
  // đứng giữa sàn tại thời điểm hiện tại, rồi chạy 3 giây: phải đi theo sàn
  const t0 = moverPos(mv, m.time);
  p.body.setTranslation({ x: t0[0], y: t0[1] + 0.3 + 1.2, z: t0[2] }, true);
  p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  for (let i = 0; i < 60 * 3; i++) m.tick(1 / 60);
  const t1 = moverPos(mv, m.time), pos = p.body.translation();
  console.log("sàn", t1.map((v: number) => +v.toFixed(1)), "người", [pos.x, pos.y, pos.z].map((v) => +v.toFixed(1)));
  assert.ok(Math.hypot(pos.x - t1[0], pos.z - t1[2]) < 2.2 && pos.y > -1, "người đứng trên sàn phải đi theo sàn");
  console.log("✅ sàn di động chở người");
}
{
  const m = await mk("pirate_isle");
  const p = m.players.get("h");
  const lv = MAPS.pirate_isle.levers[0];
  const raycastBlocked = () => { // cổng đông-tây có đang chặn không: bắn tia ngang tại (13.4,1,0)
    const ray = new (m.world.constructor.prototype.castRay ? Object : Object)();
    return m.world.castRay({ origin: { x: 16, y: 1, z: 0 }, dir: { x: -1, y: 0, z: 0 } } as any, 5, true) !== null;
  };
  void raycastBlocked;
  p.body.setTranslation({ x: lv.pos[0], y: 1.2, z: lv.pos[2] }, true);
  p.input = { ...p.input, interact: true };
  m.tick(1 / 60);
  assert.equal(m.leverMask & 1, 1, "kéo cần → bật");
  // cooldown 1.5s: nhấn lại ngay không đổi
  p.input = { ...p.input, interact: false }; m.tick(1 / 60);
  p.input = { ...p.input, interact: true }; m.tick(1 / 60);
  assert.equal(m.leverMask & 1, 1, "hồi chiêu cần gạt");
  for (let i = 0; i < 100; i++) { p.input = { ...p.input, interact: false }; m.tick(1 / 60); }
  p.body.setTranslation({ x: MAPS.pirate_isle.levers[2].pos[0], y: 1.2, z: MAPS.pirate_isle.levers[2].pos[2] }, true);
  p.input = { ...p.input, interact: true };
  m.tick(1 / 60);
  assert.equal(m.leverMask & 1, 0, "cần phụ (link) đảo cùng trạng thái");
  console.log("✅ cần gạt + cần phụ chung trạng thái");
}
process.exit(0);
