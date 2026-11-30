import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { MAPS, POLYFORK_BOUNDS, pfSolid, sweeperPos, withMatchSweepers, zoneEffect, type MapId } from "@bb/shared";

const root = path.resolve(import.meta.dirname, "../../..");
const ids: MapId[] = ["factory", "rail_yard", "fairy_town", "suburb"];
for (const id of ids) {
  const map = MAPS[id];
  assert.equal(map.half, id === "factory" ? 54 : 56);
  const keys = [...map.props.map(p => p.a), ...map.boxes.flatMap(b => b.m ? [b.m] : []), ...map.sweepers.map(s => s.a)];
  assert.ok(keys.length > 20, `${id}: expected a complete Polyfork layout`);
  for (const key of keys) {
    assert.ok(key.startsWith("pf/"), `${id}: legacy model ${key}`);
    assert.ok(POLYFORK_BOUNDS[key], `${id}: missing measured bounds ${key}`);
    assert.ok(fs.existsSync(path.join(root, "apps/web/public/assets/polyfork", key.slice(3) + ".glb")), `${id}: missing local GLB ${key}`);
  }
  for (const box of map.boxes.filter(b => b.hidden)) {
    for (const v of map.vaults) {
      const dx = Math.max(0, Math.abs(v[0] - box.pos[0]) - box.size[0] / 2);
      const dz = Math.max(0, Math.abs(v[2] - box.pos[2]) - box.size[2] / 2);
      assert.ok(Math.hypot(dx, dz) > 5.2, `${id}: solid obstructs a sell ring`);
    }
    for (const sp of map.spawns) {
      assert.ok(Math.abs(sp[0] - box.pos[0]) > box.size[0] / 2 + 0.65
        || Math.abs(sp[2] - box.pos[2]) > box.size[2] / 2 + 0.65, `${id}: spawn blocked by solid`);
    }
    assert.ok(map.props.some(p => {
      const measured = pfSolid(p.a, ...p.p, { ry: p.ry, s: p.s }).box;
      return box.pos.every((v, i) => Math.abs(v - measured.pos[i]) < 0.001)
        && box.size.every((v, i) => Math.abs(v - measured.size[i]) < 0.001);
    }), `${id}: collider without a matching measured visual`);
  }
}

const factory = MAPS.factory;
const belts = factory.zones.filter(z => z.k === "push");
assert.equal(belts.length, 4);
for (const belt of belts) {
  const effect = zoneEffect([belt], ...[belt.c[0], 0.12, belt.c[1]] as [number, number, number]);
  assert.ok(Math.abs(effect.px - belt.v[0]) < 1e-9 && Math.abs(effect.pz - belt.v[2]) < 1e-9);
  for (const b of factory.boxes.filter(b => b.hidden)) {
    assert.ok(Math.abs(b.pos[0] - belt.c[0]) >= (b.size[0] + belt.size[0]) / 2 + 0.45
      || Math.abs(b.pos[2] - belt.c[1]) >= (b.size[2] + belt.size[1]) / 2 + 0.45,
    "factory: solid cover obstructs a conveyor");
  }
}

const fixed = MAPS.rail_yard.sweepers.filter(s => (s as { fixed?: boolean }).fixed);
assert.equal(fixed.length, 2, "rail_yard: two trains on the oval");
assert.deepEqual(fixed.map(s => s.phase), [0, 0.5], "trains are half a loop apart");
assert.ok(fixed[0].path && fixed[0].path.length > 8);
assert.deepEqual(fixed[0].path, fixed[1].path, "both trains share the same loop");
for (let seed = 0; seed < 20; seed++) {
  const map = withMatchSweepers(MAPS.rail_yard, seed);
  assert.deepEqual(map.sweepers.filter(s => (s as { fixed?: boolean }).fixed), fixed, "seed must not replace rail routes");
  assert.ok(map.sweepers.some(s => !s.fixed && s.path), "maintenance vehicles retain A* routes");
  for (const train of fixed) {
    assert.deepEqual(sweeperPos(train, train.period), sweeperPos(train, 0), "the loop closes every period");
    for (let i = 0; i < 64; i++) {
      const [x, z] = sweeperPos(train, i * train.period / 64);
      for (const b of map.boxes.filter(b => !b.ghost)) {
        const overlap = Math.abs(x - b.pos[0]) < (train.size[0] + b.size[0]) / 2 - 0.01
          && Math.abs(z - b.pos[2]) < (train.size[2] + b.size[2]) / 2 - 0.01
          && train.y < b.pos[1] + b.size[1] / 2 - 0.01
          && train.y + train.size[1] > b.pos[1] - b.size[1] / 2 + 0.01;
        assert.ok(!overlap, `rail_yard: train intersects ${b.kind} at ${b.pos}`);
      }
    }
  }
}
console.log("✅ A3 local assets, measured colliders, clear conveyors/bases and preserved rail services across 20 seeds");
