// Real server simulation on the seven maps after A2; no network or renderer mocks.
import assert from "node:assert/strict";
import { MAPS, PROFILES, type MapId } from "@bb/shared";
import { Match } from "../apps/server/src/game/match.ts";
process.env.NO_START_AUG = "1";
process.env.REPLAY_OFF = "1";
const ids: MapId[] = ["factory", "rail_yard", "fairy_town", "suburb", "wild_forest", "toy_room", "foam_range"];
const report: unknown[] = [];
for (const id of ids) {
  const m = new Match("AUDIT" + id, "duo", "audit-human", true, PROFILES.hackathon_full, () => {}, id);
  try {
    m.addPlayer("audit-human", "Audit", "bear", false, () => {});
    await m.start("audit-human");
    clearInterval((m as any).loop);
    for (let tick = 0; tick < 180 * 60 && m.state === "playing"; tick++) (m as any).tick(1 / 60);
    const result = { id, seconds: Math.round(m.time), deposits: m.stats.deposits, drops: m.tr.telemetry.drops, selfFalls: m.stats.selfFalls, ringOuts: m.stats.ringOuts, solids: MAPS[id].boxes.filter(b => b.hidden).length };
    report.push(result);
    console.log(JSON.stringify(result));
    assert.ok(m.stats.deposits >= 1, `${id}: bots must collect and sell at least one chest in 180s`);
  } finally {
    m.destroy();
    m.world?.free();
  }
}
console.log("PASS: bots collected and sold treasure on all 7 rebuilt maps (up to 180s simulation ticks each).");
