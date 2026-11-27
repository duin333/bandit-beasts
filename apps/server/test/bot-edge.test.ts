// V4 §7 mục 19: sau khi gỡ hàng rào, bot có tự đi ra mép rơi xuống không? Đo trên mọi map, bot-vs-bot.
import assert from "node:assert/strict";
import { ANIMALS, MAPS, PROFILES, type AnimalId, type MapId } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const SEC = Number(process.env.BOTEDGE_SEC ?? 45);
const ids = Object.keys(ANIMALS) as AnimalId[];
// Két, điểm hồi sinh, điểm thả rương, xu: phải cách mép sàn ≥ 5 m (khỏi bị đẩy rơi ngay)
for (const [id, m] of Object.entries(MAPS) as [string, any][]) {
  const edge = Math.max(...m.boxes.filter((b: any) => ["dock", "island", "floor", "bridge"].includes(b.kind)).map((b: any) => Math.max(Math.abs(b.pos[0]) + b.size[0] / 2, Math.abs(b.pos[2]) + b.size[2] / 2)));
  const d = (p: number[]) => edge - Math.max(Math.abs(p[0]), Math.abs(p[2]));
  for (const [what, pts] of [["két", m.vaults], ["hồi sinh", m.spawns], ["thả rương", m.dropPoints], ["xu", m.coinSpawns]] as [string, number[][]][]) assert.ok(Math.min(...pts.map(d)) >= 5, `${id}: điểm ${what} sát mép (${Math.min(...pts.map(d)).toFixed(1)} m)`);
}
let total = 0, falls = 0, outs = 0;
for (const map of Object.keys(MAPS) as MapId[]) {
  const m = new Match("BE-" + map, "duo", "bot-0", false, PROFILES.hackathon_full, () => {}, map);
  for (let t = 0; t < 4; t++) { const p = m.addPlayer(`bot-${t}`, `B${t}`, ids[t % ids.length], true, () => {}) as { team: number }; p.team = t; }
  await m.start("bot-0"); clearInterval((m as any).loop);
  for (let i = 0; i < SEC * 60 && m.state === "playing"; i++) (m as any).tick(1 / 60);
  const st = (m as any).stats;
  total += SEC; falls += st.selfFalls; outs += st.ringOuts;
  console.log(`  ${map}: tự rơi ${st.selfFalls} / rơi ${st.ringOuts} trong ${SEC}s`);
  assert.ok(st.selfFalls <= 4, `${map}: bot tự rơi quá nhiều (${st.selfFalls})`);
}
console.log(`✅ bot không tự rơi nhiều: ${falls} lần tự rơi / ${outs} lần rơi, trên ${Object.keys(MAPS).length} map × ${SEC}s`);
process.exit(0);
