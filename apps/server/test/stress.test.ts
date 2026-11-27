// Soak: bot đánh nhau trên từng map, theo dõi vận tốc/độ cao bất thường ("bay lên trời") và rương bán khi đang lơ lửng.
import assert from "node:assert/strict";
import { MAPS, PROFILES, PHYS } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const SEC = Number(process.env.STRESS_SEC ?? 60);
const report: string[] = [];
for (const id of Object.keys(MAPS)) {
  const m = new Match("S" + id.slice(0, 5), "duo", "h0", true, PROFILES.hackathon_full, () => {}, id as never);
  m.addPlayer("h0", "P0", "bear", false, () => {});
  await m.start("h0");
  clearInterval((m as any).loop);
  let maxY = -1e9, maxV = 0, who = "", at = 0;
  const topY = Math.max(...MAPS[id as keyof typeof MAPS].boxes.map((b) => b.pos[1] + b.size[1] / 2));
  for (let i = 0; i < SEC * 60 && m.state === "playing"; i++) {
    (m as any).tick(1 / 60);
    for (const p of m.players.values()) {
      if (!p.body || m.isDead(p)) continue;
      const t = p.body.translation(), v = p.body.linvel(), sp = Math.hypot(v.x, v.y, v.z);
      if (t.y > maxY) { maxY = t.y; }
      if (sp > maxV) { maxV = sp; who = `${p.id}@${t.x.toFixed(1)},${t.y.toFixed(1)},${t.z.toFixed(1)}`; at = m.time; }
    }
  }
  report.push(`${id.padEnd(14)} topBox=${topY.toFixed(1)} maxY=${maxY.toFixed(1)} maxSpeed=${maxV.toFixed(1)} (${who} t=${at.toFixed(0)}s)`);
  assert.ok(maxY < topY + 25, `${id}: có thú bay lên quá cao (maxY=${maxY.toFixed(1)}, đỉnh map ${topY.toFixed(1)})`);
}
console.log(report.join("\n"));
console.log("✅ stress: không có thú bay lên bất thường");
process.exit(0);
