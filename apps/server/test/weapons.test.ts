// V4 §3.6: vũ khí vui — gậy (hất xa ×2, vung chậm), chảo (đỡ 1 cú + phản choáng), bóng nước (choáng vùng).
import assert from "node:assert/strict";
import { PROFILES, WEAPONS } from "@bb/shared";
import { Match } from "../src/game/match.ts";
import { useFlatArena } from "./fixtures/arena.ts";

async function setup() {
  const m = new Match("WPN1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
  useFlatArena(m);
  for (let i = 0; i < 4; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, () => {});
  await m.start("h0");
  clearInterval((m as any).loop);
  m.map.sweepers = [];
  const tick = (sec: number) => { for (let i = 0; i < Math.round(sec * 60) && m.state === "playing"; i++) (m as any).tick(1 / 60); };
  const P = (i: number) => m.players.get(`h${i}`)!;
  const place = (i: number, x: number, z: number) => { const b = P(i).body!; b.setTranslation({ x, y: 1.2, z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); };
  const inp = (i: number, o: object) => m.setInput(`h${i}`, { seq: 1, mx: 0, mz: 0, yaw: Math.PI / 2, jump: false, run: false, punch: false, grab: false, dive: false, interact: false, ...o });
  const foe = [1, 2, 3].find((i) => P(i).team !== P(0).team)!;
  const others = [1, 2, 3].filter((i) => i !== foe);
  others.forEach((o, k) => place(o, -70, -70 + k * 5));
  return { m, tick, P, place, inp, foe };
}
const punch = (inp: Function, i: number, tick: Function) => { inp(i, { punch: true, pp: true }); tick(0.05); inp(i, {}); };

// 1) Gậy: hất xa hơn cú đấm thường, vung chậm hơn
{
  const run = async (bat: boolean) => {
    const { m, tick, P, place, inp, foe } = await setup();
    place(0, 0, 0); place(foe, 1.1, 0);
    if (bat) { P(0).weaponKind = "bat"; P(0).weaponHits = 3; }
    const cd0 = P(0).punchCd; punch(inp, 0, tick);
    const cd = P(0).punchCd; tick(0.1); const early = m.pos(P(foe)).x - 1.1; tick(0.8);
    return { early, dx: m.pos(P(foe)).x - 1.1, cdGain: cd - cd0, hits: P(0).weaponHits, dazed: m.isDazed(P(foe)), dazeRem: P(foe).dazedUntil - m.time };
  };
  const base = await run(false), bat = await run(true);
  assert.ok(bat.dx > base.dx * 1.5, `gậy phải hất xa hơn (thường ${base.dx.toFixed(2)}, gậy ${bat.dx.toFixed(2)})`);
  assert.ok(bat.early < 0.05 && base.early > 0.02, `gậy vung chậm thật: chưa trúng sau 0.15s (gậy ${bat.early.toFixed(2)}, thường ${base.early.toFixed(2)})`);
  assert.equal(bat.hits, 2, "mất 1 lượt");
  assert.ok(bat.dazed && bat.dazeRem > 2.5, `vũ khí phải choáng ngay 1 hit (còn ${bat.dazeRem.toFixed(2)}s)`);
  console.log("✅ gậy bóng chày");
}
// 2) Chảo: đỡ cú đấm từ phía trước, phản choáng; đánh từ phía sau thì không đỡ
{
  const { m, tick, P, place, inp, foe } = await setup();
  place(foe, 0, 0); place(0, 1.1, 0); // người đánh = h0 đứng bên +x hướng mặt -x ; chảo = foe quay mặt +x
  P(foe).weaponKind = "pan"; P(foe).panUntil = m.time + 15;
  inp(foe, {}); tick(0.05);
  inp(0, { yaw: -Math.PI / 2, punch: true, pp: true }); tick(0.05); inp(0, { yaw: -Math.PI / 2 });
  tick(0.1);
  assert.ok(m.isDazed(P(0)), "người đánh bị phản choáng");
  assert.equal(P(foe).panUntil, 0, "chảo dùng 1 lần");
  assert.ok(!m.isDazed(P(foe)));
  console.log("✅ chảo đỡ + phản choáng");
}
// 3) Bóng nước: nổ sau flightSec, choáng địch trong 2m, không choáng đồng đội
{
  const { m, tick, P, place, inp, foe } = await setup();
  place(0, 0, 0); P(0).weaponKind = "balloon"; P(0).weaponHits = 2;
  place(foe, WEAPONS.balloon.range, 0.5);
  inp(0, {}); tick(0.05);
  punch(inp, 0, tick);
  assert.equal(P(0).weaponHits, 1);
  assert.ok(!m.isDazed(P(foe)), "chưa nổ");
  tick(WEAPONS.balloon.flightSec + 0.1);
  assert.ok(m.isDazed(P(foe)), "nổ choáng địch trong vùng");
  assert.ok(!m.isDazed(P(0)), "không choáng người ném");
  console.log("✅ bóng nước");
}
process.exit(0);
