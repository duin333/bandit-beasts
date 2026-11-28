import assert from "node:assert/strict";
import { MAPS, POLYFORK_BOUNDS, pfSolid } from "@bb/shared";
for (const map of Object.values(MAPS)) {
  for (const b of map.boxes.filter(b => b.hidden)) {
    const bottom = b.pos[1] - b.size[1] / 2;
    const supported = map.boxes.some(f => f !== b && !f.ghost
      && Math.abs(bottom - (f.pos[1] + f.size[1] / 2)) < 0.15
      && Math.abs(b.pos[0] - f.pos[0]) < (b.size[0] + f.size[0]) / 2
      && Math.abs(b.pos[2] - f.pos[2]) < (b.size[2] + f.size[2]) / 2);
    assert.ok(supported, `${map.id}: floating solid at ${b.pos}, bottom=${bottom}`);
  }
}
for (const id of ["wild_forest", "toy_room", "foam_range"] as const) {
  const m = MAPS[id];
  assert.equal(m.half, id === "foam_range" ? 54 : 56);
  for (const a of [...m.props.map(p => p.a), ...m.sweepers.map(s => s.a), ...m.boxes.flatMap(b => b.m ? [b.m] : [])]) {
    assert.ok(a.startsWith("pf/") && POLYFORK_BOUNDS[a], `${id}: legacy/unmeasured model ${a}`);
  }
  for (const b of m.boxes.filter(b => b.hidden)) {
    assert.ok(m.props.some(p => {
      const c = pfSolid(p.a, ...p.p, { s: p.s, ry: p.ry }).box;
      return c.pos.every((v,i) => Math.abs(v-b.pos[i]) < 0.001) && c.size.every((v,i) => Math.abs(v-b.size[i]) < 0.001);
    }), `${id}: unmatched collider`);
  }
  for (const sp of m.spawns) for (const b of m.boxes.filter(b => !b.ghost)) {
    if (b.pos[1] + b.size[1]/2 <= sp[1] - 0.95) continue;
    assert.ok(Math.abs(sp[0]-b.pos[0]) > b.size[0]/2 + 0.45 || Math.abs(sp[2]-b.pos[2]) > b.size[2]/2 + 0.45, `${id}: spawn intersects ${b.kind}`);
  }
}
assert.equal(MAPS.wild_forest.zones.filter(z => z.k === "push").length, 4);
assert.equal(MAPS.toy_room.zones.filter(z => z.k === "pad").length, 12);
assert.equal(MAPS.foam_range.zones.filter(z => z.k === "pad").length, 8);
assert.equal(MAPS.foam_range.boxes.filter(b => b.kind === "island" && b.pos[0] !== 0).length, 4, "foam: retain four sniper balconies");
const cover = MAPS.foam_range.boxes.filter(b => b.hidden);
assert.ok(cover.some(b => b.size[1] < 1.8) && cover.some(b => b.size[1] > 2.2), "foam: low/high cover stays distinct");
console.log("✅ A4 local measured assets, clear spawns and forest/toy/foam mechanics");
