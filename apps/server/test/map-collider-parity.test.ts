import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import RAPIER from "@dimforge/rapier3d-compat";
import {
  POLYFORK_BOUNDS,
  VIETNAM_IDS,
  VIETNAM_MAPS,
  type MapDef,
  type OsmFootprintFile,
  type VietnamMapId,
} from "@bb/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OSM_DIR = path.resolve(__dirname, "..", "..", "..", "packages", "shared", "src", "maps", "osm");
const EXPECTED_ATTRIBUTION = "© OpenStreetMap contributors (ODbL 1.0)";
const AABB_TOLERANCE_M = 0.08;

/** All 12 Vietnam maps migrated to V2 OSM + layered scenery (Batch 1 + Batch 2 + Batch 3). */
const V2_ENFORCED_IDS: readonly VietnamMapId[] = [
  "cam_ranh_sub",
  "ha_long_bay",
  "golden_bridge",
  "fansipan_peak",
  "cai_rang_market",
  "hoi_an_lantern",
  "ben_thanh_hall",
  "ben_tre_factory",
  "my_dinh_arena",
  "hanoi_station",
  "hue_citadel",
  "landmark_81",
];

test("all 12 Vietnam maps have valid offline OSM footprints with ODbL 1.0 attribution", () => {
  for (const id of VIETNAM_IDS) {
    const filePath = path.join(OSM_DIR, `${id}.json`);
    assert.ok(fs.existsSync(filePath), `Missing OSM footprint JSON for ${id}`);
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as OsmFootprintFile;
    assert.equal(parsed.mapId, id);
    assert.equal(parsed.attribution, EXPECTED_ATTRIBUTION, `${id} ODbL attribution`);
    assert.ok(Number.isFinite(parsed.lat0) && Number.isFinite(parsed.lon0) && parsed.scale > 0, `${id} origin/scale`);
    assert.ok(
      parsed.zones.playableRadius > 0 &&
        parsed.zones.playableRadius < parsed.zones.midgroundRadius &&
        parsed.zones.midgroundRadius < parsed.zones.backgroundRadius,
      `${id} radial zones must be strictly increasing`,
    );
    assert.ok(parsed.features.length >= 2, `${id} must contain OSM anchor features`);
    for (const feat of parsed.features) {
      assert.ok(feat.coords.length >= 1, `${id}:${feat.id} coords`);
      for (const [x, z] of feat.coords) {
        assert.ok(Number.isFinite(x) && Number.isFinite(z), `${id}:${feat.id} finite coords`);
      }
    }
  }
});

test("V2 rebuilt maps have zero Blender terrain patchwork, 3-layer depth, seabed, and measured Polyfork bounds", () => {
  for (const id of V2_ENFORCED_IDS) {
    const map: MapDef = VIETNAM_MAPS[id];
    assert.ok(map.osm, `${id} must declare osm metadata`);
    assert.equal(map.osm.attribution, EXPECTED_ATTRIBUTION, `${id} osm attribution`);
    assert.ok(map.layers && map.layers.length > 0, `${id} must declare layered scenery`);

    // 1. Zero legacy Blender terrain overlays (`vietnam-terrain/*`)
    for (const p of map.props) {
      assert.ok(!p.a.startsWith("vietnam-terrain/"), `${id} legacy Blender prop still present: ${p.a}`);
    }
    for (const l of map.layers) {
      assert.ok(!l.asset.startsWith("vietnam-terrain/"), `${id} legacy Blender layer still present: ${l.asset}`);
      if (l.asset.startsWith("pf/")) {
        assert.ok(l.asset in POLYFORK_BOUNDS, `${id} unmeasured Polyfork layer asset: ${l.asset}`);
      }
    }

    // 2. Foreground, midground, and background depth layers must all be present
    const layerCounts = { foreground: 0, midground: 0, background: 0, seabed: 0 };
    for (const l of map.layers) {
      layerCounts[l.layer]++;
      if (l.layer === "background" || l.layer === "seabed") {
        assert.equal(l.solid, false, `${id} ${l.layer} entry ${l.asset} must be non-solid`);
      }
    }
    assert.ok(layerCounts.foreground >= 1, `${id} needs foreground layer entries`);
    assert.ok(layerCounts.midground >= 1, `${id} needs midground layer entries`);
    assert.ok(layerCounts.background >= 4, `${id} needs 360-degree background horizon depth`);

    // 3. Water maps must declare SeabedDef below water level
    if (map.below === "water") {
      assert.ok(map.seabed, `${id} is a water map and must define seabed`);
      assert.ok(map.seabed.floorY <= -3.0, `${id} seabed.floorY must be <= -3.0m`);
      assert.ok(map.seabed.shallowRadius >= 15, `${id} seabed.shallowRadius must be >= 15m`);
      assert.ok(map.seabed.props.length >= 6, `${id} seabed needs >= 6 coral/rock/bèo props`);
      for (const sp of map.seabed.props) {
        assert.equal(sp.layer, "seabed", `${id} seabed prop must use layer='seabed'`);
        assert.equal(sp.solid, false, `${id} seabed prop must be solid=false`);
        assert.ok(sp.pos[1] < -0.2, `${id} seabed prop ${sp.asset} must sit below waterY (y=${sp.pos[1]})`);
        if (sp.asset.startsWith("pf/")) {
          assert.ok(sp.asset in POLYFORK_BOUNDS, `${id} unmeasured seabed Polyfork asset: ${sp.asset}`);
        }
      }
    }

    // 4. Static draw-call bucket budget estimate (unique asset/material groups)
    const bgBuckets = new Set(map.layers.filter((l) => l.layer === "background").map((l) => `${l.asset}|${l.color ?? ""}`));
    const seabedBuckets = new Set((map.seabed?.props ?? []).map((l) => `${l.asset}|${l.color ?? ""}`));
    assert.ok(bgBuckets.size <= 12, `${id} background draw-call buckets ${bgBuckets.size} > 12`);
    assert.ok(seabedBuckets.size <= 8, `${id} seabed draw-call buckets ${seabedBuckets.size} > 8`);
  }
});

test("Rapier3D collider parity (<= 0.08m AABB) and zero walk-through sweep across V2 maps", async () => {
  await RAPIER.init();

  for (const id of V2_ENFORCED_IDS) {
    const map: MapDef = VIETNAM_MAPS[id];
    const world = new RAPIER.World({ x: 0, y: -20, z: 0 });
    try {
      const colliders: { pos: readonly [number, number, number]; size: readonly [number, number, number]; col: RAPIER.Collider }[] = [];

      for (const b of map.boxes) {
        if (b.ghost) continue;
        const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(b.pos[0], b.pos[1], b.pos[2]));
        const col = world.createCollider(
          RAPIER.ColliderDesc.cuboid(b.size[0] / 2, b.size[1] / 2, b.size[2] / 2).setFriction(0.8),
          body,
        );
        colliders.push({ pos: b.pos, size: b.size, col });
      }
      world.step();

      // 1. Verify every solid BoxDef matches its Rapier collider AABB within <= 0.08m
      for (const { pos, size, col } of colliders) {
        const t = col.translation();
        const he = col.halfExtents();
        assert.ok(he, `${id} cuboid collider must expose halfExtents`);
        assert.ok(Math.abs(t.x - pos[0]) <= AABB_TOLERANCE_M, `${id} collider X drift`);
        assert.ok(Math.abs(t.y - pos[1]) <= AABB_TOLERANCE_M, `${id} collider Y drift`);
        assert.ok(Math.abs(t.z - pos[2]) <= AABB_TOLERANCE_M, `${id} collider Z drift`);
        assert.ok(Math.abs(he.x * 2 - size[0]) <= AABB_TOLERANCE_M, `${id} collider width drift`);
        assert.ok(Math.abs(he.y * 2 - size[1]) <= AABB_TOLERANCE_M, `${id} collider height drift`);
        assert.ok(Math.abs(he.z * 2 - size[2]) <= AABB_TOLERANCE_M, `${id} collider depth drift`);
      }

      // 2. Verify every `solid: true` layer entry has a matching authoritative BoxDef in map.boxes
      for (const l of map.layers ?? []) {
        if (!l.solid) continue;
        const match = map.boxes.find(
          (b) =>
            !b.ghost &&
            Math.abs(b.pos[0] - l.pos[0]) <= AABB_TOLERANCE_M &&
            Math.abs(b.pos[1] - l.pos[1]) <= AABB_TOLERANCE_M &&
            Math.abs(b.pos[2] - l.pos[2]) <= AABB_TOLERANCE_M &&
            Math.abs(b.size[0] - l.size[0]) <= AABB_TOLERANCE_M &&
            Math.abs(b.size[1] - l.size[1]) <= AABB_TOLERANCE_M &&
            Math.abs(b.size[2] - l.size[2]) <= AABB_TOLERANCE_M,
        );
        assert.ok(match, `${id} solid layer '${l.asset}' at [${l.pos.join(",")}] lacks matching Rapier BoxDef`);
      }

      // 3. Walk-through sweep test against every solid wall / cover pillar above deck
      const obstacles = map.boxes.filter((b) => !b.ghost && (b.kind === "wall" || b.cover) && b.size[1] >= 0.6);
      for (const ob of obstacles) {
        const startZ = ob.pos[2] + ob.size[2] / 2 + 1.5;
        const ray = new RAPIER.Ray({ x: ob.pos[0], y: ob.pos[1], z: startZ }, { x: 0, y: 0, z: -1 });
        const hit = world.castRay(ray, 2.5, true);
        assert.ok(hit !== null && hit.timeOfImpact <= 1.55, `${id} walk-through detected on wall/cover at [${ob.pos.join(",")}]`);
      }
    } finally {
      world.free();
    }
  }
});
