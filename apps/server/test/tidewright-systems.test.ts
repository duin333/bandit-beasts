import assert from "node:assert/strict";
import test from "node:test";
import { MAPS, type PropDef } from "@bb/shared";
import { createWaveSample, mapWaveScale, sampleSeaHeight, sampleWave } from "../../web/src/engine/waves.ts";
import { pointBlocked, RoamingBoatSim } from "../../web/src/engine/boats.ts";
import { pickSoundscapeMode } from "../../web/src/engine/soundscape.ts";

test("Gerstner 4-wave CPU model produces finite heights, unit normals, and valid seaHeight inversion", () => {
  const out = createWaveSample();
  for (let i = 0; i < 60; i++) {
    const x = (i - 30) * 3.1;
    const z = Math.sin(i) * 42;
    const t = i * 0.35;
    sampleWave(x, z, t, 0.25, out);
    assert.ok(Number.isFinite(out.x) && Number.isFinite(out.y) && Number.isFinite(out.z));
    const nLen = Math.hypot(out.nx, out.ny, out.nz);
    assert.ok(Math.abs(nLen - 1) < 1e-5, `normal not unit: ${nLen}`);
    assert.ok(out.ny > 0.5, "surface normal must point upward");
    const h = sampleSeaHeight(x, z, t, 0.25, out);
    assert.ok(Number.isFinite(h) && Math.abs(h) < 1.2);
  }
  assert.ok(mapWaveScale("cam_ranh_sub") > mapWaveScale("cai_rang_market"));
});

test("Roaming boats avoid islands/obstacles and periodically fly by the arena on water maps", () => {
  const waterMaps = Object.values(MAPS).filter((m) => m.below === "water");
  assert.ok(waterMaps.length >= 1, "expected at least one water map on main");
  const sampleBoats: PropDef[] = [
    { a: "vietnam-terrain/ha-long-junk", p: [-44, -2.4, -36], ry: 0.6, s: 1.3 },
    { a: "pf/vietnam-maps/shared/small-fishing-boat-4ac0e3", p: [46, -2.2, 26], ry: -0.8, s: 1.2 },
    { a: "pf/vietnam-maps/shared/flat-river-boat-6bac37", p: [-42, -2.0, 40], ry: 0.2, s: 1.4 },
  ];
  for (const map of waterMaps) {
    const sim = new RoamingBoatSim(map, sampleBoats, 2026);
    let minIslandDist = Infinity;

    for (let tick = 0; tick < 1200; tick++) {
      sim.step(0.05, tick * 0.05, -2.4, 0.22 * mapWaveScale(map.id), 0.85, 0.45);
      for (const b of sim.boats) {
        assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.z), `${map.id} finite pos`);
        assert.ok(Number.isFinite(b.pitch) && Number.isFinite(b.roll), `${map.id} finite attitude`);
        assert.equal(pointBlocked(b.x, b.z, b.radius * 0.5, sim.obstacles), false, `${map.id} boat ${b.id} hit obstacle`);
        const d = Math.hypot(b.x, b.z);
        if (d < minIslandDist) minIslandDist = d;
      }
    }

    const totalFlybys = sim.boats.reduce((acc, b) => acc + b.flybyCount, 0);
    assert.ok(
      totalFlybys >= 1 || minIslandDist <= sim.corridor.flybyMaxR + 6,
      `${map.id} boats should periodically pass near the island (flybys=${totalFlybys}, minDist=${minIslandDist.toFixed(1)})`,
    );
    assert.equal(sim.getWakeInputs().length, sim.boats.length);
  }
});

test("Procedural soundscape selects Vietnamese pentatonic, D Dorian, and D Major modes appropriately", () => {
  assert.equal(pickSoundscapeMode({ mapId: "harbor_sunset", night: false, storm: 0, dawn: 0 }), "pentatonic");
  assert.equal(pickSoundscapeMode({ mapId: "hoi_an_lantern", night: true, storm: 0.5, dawn: 0 }), "dorian");
  assert.equal(pickSoundscapeMode({ mapId: "cam_ranh_sub", night: false, storm: 0.2, dawn: 0.7 }), "major");
});
