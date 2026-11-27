// V4 §3.5: bám mép — bám khi rơi sát mép + giữ Chộp, treo tối đa 3s, Nhảy leo lên, bị chộp kéo rơi.
import assert from "node:assert/strict";
import { LEDGE, PROFILES, encodeSnapshot, decodeSnapshot, predictStep, type PredState } from "@bb/shared";
import { Match } from "../src/game/match.ts";

async function setup() {
  const m = new Match("LEDGE1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
  for (let i = 0; i < 4; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, () => {});
  await m.start("h0");
  clearInterval((m as any).loop);
  const tick = (sec: number) => { for (let i = 0; i < Math.round(sec * 60) && m.state === "playing"; i++) (m as any).tick(1 / 60); };
  const P = (i: number) => m.players.get(`h${i}`)!;
  const place = (i: number, x: number, y: number, z: number) => { const b = P(i).body!; b.setTranslation({ x, y, z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); };
  const inp = (i: number, o: object) => m.setInput(`h${i}`, { seq: 1, mx: 0, mz: 0, yaw: Math.PI / 2, jump: false, run: false, punch: false, grab: false, dive: false, interact: false, ...o });
  // bục thử: mép trên cao 10m, cạnh x = 17
  m.map.boxes.push({ pos: [20, 5, 20], size: [6, 10, 6], kind: "platform" } as never);
  for (let i = 1; i < 4; i++) place(i, -60 + i * 3, 1, -60);
  return { m, tick, P, place, inp };
}

// 1) Rơi sát mép + giữ Chộp → bám; giữ nguyên vị trí; Nhảy → leo lên mặt bục
{
  const { m, tick, P, place, inp } = await setup();
  place(0, 16.3, 9.6, 20); inp(0, { grab: true }); tick(0.1);
  assert.ok(P(0).hang, "phải bám mép");
  const y0 = m.pos(P(0)).y; tick(1);
  assert.ok(Math.abs(m.pos(P(0)).y - y0) < 0.05, "đang treo thì không rơi");
  inp(0, { grab: true, jump: true, jp: true }); tick(0.1);
  assert.ok(!P(0).hang, "đã leo lên");
  const t = m.pos(P(0));
  assert.ok(t.y > 10.5 && t.x > 17 && t.x < 23, `phải đứng trên mặt bục (${t.x.toFixed(2)}, ${t.y.toFixed(2)})`);
  console.log("✅ bám mép → leo lên");
}
// 2) Tự rơi sau 3s, thả Chộp → rơi; không bám khi quay lưng / ở xa
{
  const { m, tick, P, place, inp } = await setup();
  place(0, 16.3, 9.6, 20); inp(0, { grab: true }); tick(0.1); assert.ok(P(0).hang);
  tick(LEDGE.hangSec + 0.3); assert.ok(!P(0).hang, "hết 3s thì buông");
  place(0, 16.3, 9.6, 20); inp(0, { grab: false }); tick(0.1); assert.ok(!P(0).hang, "không giữ Chộp thì không bám");
  P(0).hangCd = 0; place(0, 16.3, 9.6, 20); inp(0, { grab: true, yaw: -Math.PI / 2 }); tick(0.1); assert.ok(!P(0).hang, "quay lưng không bám");
  P(0).hangCd = 0; place(0, 13, 9.6, 20); inp(0, { grab: true }); tick(0.1); assert.ok(!P(0).hang, "ở xa không bám");
  console.log("✅ bám mép: hết giờ / điều kiện");
}
// 3) Bị chộp kéo rơi + cờ trong snapshot nhị phân
{
  const { m, tick, P, place, inp } = await setup();
  place(0, 16.3, 9.6, 20); inp(0, { grab: true }); tick(0.1); assert.ok(P(0).hang);
  const roster = [...m.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, animal: p.animal, bot: p.bot }));
  const mk = (hang: boolean) => ({ t: "snap" as const, time: 1, players: [{ id: "h0", name: "P0", team: 0, animal: "bear", p: [1, 2, 3], q: [0, 0, 0, 1], carry: 0, dazed: false, dead: false, grabbing: null, punching: false, diving: true, stealing: 0, marked: false, scale: 1, bot: false, hang, wk: "pan", weapon: true }], coins: [], vaults: [], treasures: [], ackSeq: 0, fx: [], hazards: [], zone: null, collapsed: false });
  const back = decodeSnapshot(encodeSnapshot(mk(true) as never, roster as never).buffer as ArrayBuffer, roster as never) as never as { players: { hang: boolean; diving: boolean; wk: string }[] };
  assert.ok(back.players[0].hang && back.players[0].diving && back.players[0].wk === "pan", "codec mang cờ hang + nhào lộn + loại vũ khí");
  // đối thủ chộp người đang treo
  const foe = [1, 2, 3].find((i) => P(i).team !== P(0).team)!;
  place(foe, 15.2, 8.2, 20); inp(foe, { grab: true, gp: true } as never); tick(0.1); inp(foe, { grab: true }); tick(0.2);
  assert.ok(!P(0).hang, "bị chộp kéo thì buông mép");
  console.log("✅ bám mép: bị kéo rơi, codec");
}
// 4) Dự đoán client (predictStep) khớp server: cùng điểm bám + cùng điểm leo lên
{
  const { m, tick, P, place, inp } = await setup();
  const st: PredState = { x: 16.3, y: 9.6, z: 20, vx: 0, vy: 0, vz: 0, grounded: false, jumps: 0 };
  const pp = { animal: "bear" as const, stats: { speedMul: 1, jumpMul: 1, carryPenaltyMul: 1 }, carry: 0, scale: 1, gravity: -20, slippery: false, boxes: m.map.boxes };
  place(0, 16.3, 9.6, 20); inp(0, { grab: true }); tick(0.1);
  predictStep(st, 1 / 60, { mx: 0, mz: 0, jump: false, run: false, grab: true, yaw: Math.PI / 2 }, false, pp);
  assert.ok(st.hang, "client dự đoán cũng bám");
  const sp = m.pos(P(0));
  assert.ok(Math.hypot(st.x - sp.x, st.y - sp.y, st.z - sp.z) < 0.05, `điểm bám khớp (client ${st.x.toFixed(2)},${st.y.toFixed(2)},${st.z.toFixed(2)} / server ${sp.x.toFixed(2)},${sp.y.toFixed(2)},${sp.z.toFixed(2)})`);
  for (let i = 0; i < 30; i++) predictStep(st, 1 / 60, { mx: 0, mz: 0, jump: false, run: false, grab: true, yaw: Math.PI / 2 }, false, pp);
  assert.ok(Math.abs(st.y - sp.y) < 0.05, "treo đứng yên");
  predictStep(st, 1 / 60, { mx: 0, mz: 0, jump: true, run: false, grab: true, yaw: Math.PI / 2 }, false, pp);
  inp(0, { grab: true, jump: true, jp: true }); tick(0.1);
  const sp2 = m.pos(P(0));
  assert.ok(!st.hang && Math.hypot(st.x - sp2.x, st.z - sp2.z) < 0.15 && Math.abs(sp2.y - st.y) < 0.1, `điểm leo lên khớp (client ${st.x.toFixed(2)},${st.y.toFixed(2)},${st.z.toFixed(2)} / server ${sp2.x.toFixed(2)},${sp2.y.toFixed(2)},${sp2.z.toFixed(2)})`);
  console.log("✅ dự đoán client khớp server khi bám/leo mép");
}
// 5) Dự đoán: thể lực thấp thì thả tay sớm; đang tóm người thì không bám được
{
  const { m } = await setup();
  const pp = { animal: "bear" as const, stats: { speedMul: 1, jumpMul: 1, carryPenaltyMul: 1 }, carry: 0, scale: 1, gravity: -20, slippery: false, boxes: m.map.boxes };
  const inp = { mx: 0, mz: 0, jump: false, run: false, grab: true, yaw: Math.PI / 2 };
  const st: PredState = { x: 16.3, y: 9.6, z: 20, vx: 0, vy: 0, vz: 0, grounded: false, jumps: 0, stam: LEDGE.staminaPerSec * 0.5 };
  predictStep(st, 1 / 60, inp, false, pp);
  assert.ok(st.hang, "đủ thể lực thì bám");
  for (let i = 0; i < 60; i++) predictStep(st, 1 / 60, inp, false, pp);
  assert.ok(!st.hang, "hết thể lực (0.5 giây) thì thả tay");
  const st2: PredState = { x: 16.3, y: 9.6, z: 20, vx: 0, vy: 0, vz: 0, grounded: false, jumps: 0, stam: 100 };
  predictStep(st2, 1 / 60, inp, false, { ...pp, grabbing: true });
  assert.ok(!st2.hang, "đang tóm người thì không bám mép");
  console.log("✅ dự đoán treo: thể lực + tóm người");
}
process.exit(0);
