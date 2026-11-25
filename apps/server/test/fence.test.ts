import assert from "node:assert/strict";
// Không còn hàng rào bao quanh mép map: chạy ra mép thì rơi khỏi sàn (ring-out) và hồi sinh; map không có hộp "wall" nào nằm sát mép ngoài.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { PROFILES, MAPS, type S2C } from "@bb/shared";
const BASE = new URL("./fence-baseline.json", import.meta.url);
const baseline: Record<string, number> = existsSync(BASE) ? JSON.parse(readFileSync(BASE, "utf8")) : {};
const now: Record<string, number> = {};
import { Match } from "../src/match.ts";
async function mk(map: any) {
  const m = new Match("W" + map, "solo", "h0", false, PROFILES.hackathon_full, () => {}, map);
  m.addPlayer("h0", "T", "bear", false, () => {}); await m.start("h0"); clearInterval((m as any).loop);
  const tick = (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) (m as any).tick(1 / 60); };
  const P = m.players.get("h0")!;
  const place = (x: number, y: number, z: number) => { P.body!.setTranslation({ x, y, z }, true); P.body!.setLinvel({ x: 0, y: 0, z: 0 }, true); };
  const walk = (yaw: number) => m.setInput("h0", { seq: 1, mx: 0, mz: 1, yaw, jump: false, run: true, punch: false, grab: false, dive: false, interact: false });
  return { m, tick, P, place, walk };
}
for (const id of Object.keys(MAPS)) {
  const { m, tick, P, place, walk } = await mk(id);
  const edge = Math.max(...m.map.boxes.filter((b: any) => ["dock", "island", "floor", "bridge"].includes(b.kind)).map((b: any) => Math.max(Math.abs(b.pos[0]) + b.size[0] / 2, Math.abs(b.pos[2]) + b.size[2] / 2)));
  const rim = m.map.boxes.filter((b: any) => b.kind === "wall" && b.size[1] > 4 && (Math.abs(b.pos[0]) + b.size[0] / 2 >= edge - 0.5 || Math.abs(b.pos[2]) + b.size[2] / 2 >= edge - 0.5) && Math.max(b.size[0], b.size[2]) > edge);
  assert.equal(rim.length, 0, `${id}: vẫn còn hàng rào dài sát mép map`);
  let outs = 0;
  for (const yaw of [Math.PI / 2, -Math.PI / 2, 0, Math.PI]) {
    const before = (m as any).stats.ringOuts;
    const sx = Math.sin(yaw), sz = Math.cos(yaw);
    place(sx * (edge - 7), 3, sz * (edge - 7)); walk(yaw); tick(14);
    if ((m as any).stats.ringOuts > before) outs++;
    place(0, 3, 0); (m as any).tick(1 / 60);
  }
  console.log(outs >= 2 ? "✅" : "⚠️", "không rào, chạy ra mép rơi được", id, outs + "/4 hướng");
  assert.ok(outs >= 1, `${id}: chạy ra mép mà không bao giờ rơi`);
  now[id] = outs;
  if (baseline[id] !== undefined && !process.env.UPDATE_BASELINE) assert.equal(outs, baseline[id], `${id}: số hướng rơi được đổi từ ${baseline[id]} sang ${outs} (đổi map mà không ghi nhận? nếu cố ý, chạy lại với UPDATE_BASELINE=1)`);
}
if (process.env.UPDATE_BASELINE || !Object.keys(baseline).length) { writeFileSync(BASE, JSON.stringify({ ...baseline, ...now }, null, 1) + "\n"); console.log("ghi mốc fence-baseline.json"); }
process.exit(0);
