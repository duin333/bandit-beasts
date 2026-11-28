// Checkpoint A1: Polyfork asset pipeline, exact AABB measurement, pfSolid/pfDecor, Rapier/predictStep parity, night carving & mergeStatic.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import {
  MAPS,
  PHYS,
  POLYFORK_BOUNDS,
  PROFILES,
  baseSets,
  buildDropGrid,
  buildWindingSweepers,
  defineMap,
  groundY,
  pfDecor,
  pfSolid,
  predictStep,
  resolveStats,
  rot90,
  slab,
  splitPf,
  sweeperPos,
  sym4,
  sym4Pf,
  sym4p,
  withMatchSweepers,
  type MapDef,
  type MapId,
  type PredState,
} from "@bb/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");
const POLYFORK_ROOT = path.join(ROOT, "apps/web/public/assets/polyfork");

const STARTER_KEYS = [
  "pf/space-base-kit-cf65de/command-center-e65850",
  "pf/space-base-kit-cf65de/landing-pad-781932",
  "pf/chrome-arcology-transit-kit-87a0e1/composite-plaza-tile-618067",
  "pf/space-base-kit-cf65de/cargo-crate-696892",
  "pf/pirate-cove-2ebea4/dock-lantern-post-5e58a4",
  "pf/coast-and-boardwalk-d883fd/boardwalk-railing-run-4851f1",
] as const;

function readGlbWorldVertices(glbPath: string): THREE.Vector3[] {
  const buf = fs.readFileSync(glbPath);
  assert.equal(buf.toString("ascii", 0, 4), "glTF");
  assert.equal(buf.readUInt32LE(4), 2);
  const totalLen = buf.readUInt32LE(8);
  let json: any = null;
  let bin = Buffer.alloc(0);
  let off = 12;
  while (off + 8 <= totalLen) {
    const len = buf.readUInt32LE(off);
    const typ = buf.readUInt32LE(off + 4);
    if (typ === 0x4e4f534a && !json) json = JSON.parse(buf.subarray(off + 8, off + 8 + len).toString("utf8"));
    else if (typ === 0x004e4942 && bin.length === 0) bin = buf.subarray(off + 8, off + 8 + len);
    off += 8 + len;
  }
  assert.ok(json, `missing JSON chunk in ${glbPath}`);

  const out: THREE.Vector3[] = [];
  const localMat = (node: any) => {
    const m = new THREE.Matrix4();
    if (Array.isArray(node.matrix)) return m.fromArray(node.matrix);
    return m.compose(
      new THREE.Vector3(...(node.translation ?? [0, 0, 0])),
      new THREE.Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
      new THREE.Vector3(...(node.scale ?? [1, 1, 1])),
    );
  };

  const walk = (nodeIdx: number, parentWorld: THREE.Matrix4) => {
    const node = json.nodes[nodeIdx];
    const world = parentWorld.clone().multiply(localMat(node));
    if (node.mesh !== undefined) {
      for (const prim of json.meshes[node.mesh].primitives) {
        const posAcc = json.accessors[prim.attributes.POSITION];
        const bv = json.bufferViews[posAcc.bufferView];
        const base = (bv.byteOffset ?? 0) + (posAcc.byteOffset ?? 0);
        const stride = bv.byteStride || 12;
        const pushVert = (vi: number) => {
          const pOff = base + vi * stride;
          out.push(new THREE.Vector3(bin.readFloatLE(pOff), bin.readFloatLE(pOff + 4), bin.readFloatLE(pOff + 8)).applyMatrix4(world));
        };
        if (prim.indices !== undefined) {
          const idxAcc = json.accessors[prim.indices];
          const idxBv = json.bufferViews[idxAcc.bufferView];
          const idxBase = (idxBv.byteOffset ?? 0) + (idxAcc.byteOffset ?? 0);
          const cs = idxAcc.componentType === 5121 ? 1 : idxAcc.componentType === 5123 ? 2 : 4;
          const idxStride = idxBv.byteStride || cs;
          for (let i = 0; i < idxAcc.count; i++) {
            const io = idxBase + i * idxStride;
            const vi = cs === 1 ? bin.readUInt8(io) : cs === 2 ? bin.readUInt16LE(io) : bin.readUInt32LE(io);
            pushVert(vi);
          }
        } else {
          for (let i = 0; i < posAcc.count; i++) pushVert(i);
        }
      }
    }
    for (const c of node.children ?? []) walk(c, world);
  };

  const sc = json.scenes[json.scene ?? 0];
  const id = new THREE.Matrix4();
  for (const r of sc.nodes ?? []) walk(r, id);
  return out;
}

// 1) Independently re-measure all 6 downloaded starter GLBs vs POLYFORK_BOUNDS (< 0.001m) + night metadata
for (const key of STARTER_KEYS) {
  const b = POLYFORK_BOUNDS[key];
  assert.ok(b, `missing POLYFORK_BOUNDS entry for ${key}`);
  const glbPath = path.join(POLYFORK_ROOT, ...key.slice(3).split("/")) + ".glb";
  assert.ok(fs.existsSync(glbPath), `missing GLB on disk: ${glbPath}`);
  const verts = readGlbWorldVertices(glbPath);
  const box = new THREE.Box3().setFromPoints(verts);
  const dims = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z];
  const mins = [box.min.x, box.min.y, box.min.z];
  const maxs = [box.max.x, box.max.y, box.max.z];
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(b.size[i] - dims[i]) < 0.001, `${key} size[${i}] mismatch: ${b.size[i]} vs ${dims[i]}`);
    assert.ok(Math.abs(b.min[i] - mins[i]) < 0.001, `${key} min[${i}] mismatch: ${b.min[i]} vs ${mins[i]}`);
    assert.ok(Math.abs(b.max[i] - maxs[i]) < 0.001, `${key} max[${i}] mismatch: ${b.max[i]} vs ${maxs[i]}`);
  }
}
assert.ok(POLYFORK_BOUNDS["pf/space-base-kit-cf65de/command-center-e65850"]?.night?.window?.albedo === "#4fc4cc");
assert.ok(POLYFORK_BOUNDS["pf/chrome-arcology-transit-kit-87a0e1/composite-plaza-tile-618067"]?.night?.strip?.albedo === "#5fb3e0");
assert.ok(POLYFORK_BOUNDS["pf/pirate-cove-2ebea4/dock-lantern-post-5e58a4"]?.night?.pane?.albedo === "#e0b33c");
assert.equal(POLYFORK_BOUNDS["pf/space-base-kit-cf65de/landing-pad-781932"]?.night, undefined);
assert.equal(POLYFORK_BOUNDS["pf/space-base-kit-cf65de/cargo-crate-696892"]?.night, undefined);
assert.equal(POLYFORK_BOUNDS["pf/coast-and-boardwalk-d883fd/boardwalk-railing-run-4851f1"]?.night, undefined);
console.log("✅ 1) Independent GLB Matrix4 AABB & night metadata verified (< 0.001m)");

// 2) pfSolid < 0.15m collider match across rotations, scale s=2, asymmetric cargo-crate, origin_y=1.2 railing, sym4Pf/splitPf, error paths
{
  const crateKey = "pf/space-base-kit-cf65de/cargo-crate-696892";
  const crateVerts = readGlbWorldVertices(path.join(POLYFORK_ROOT, ...crateKey.slice(3).split("/")) + ".glb");
  const rots = [0, Math.PI / 2, -Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  for (const ry of rots) {
    for (const s of [1, 2]) {
      const ox = 4.5, oy = 1.25, oz = -3.0;
      const part = pfSolid(crateKey, ox, oy, oz, { ry, s });
      assert.equal(part.box.hidden, true);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(ox, oy, oz), q, new THREE.Vector3(s, s, s));
      const worldBox = new THREE.Box3();
      for (const v of crateVerts) worldBox.expandByPoint(v.clone().applyMatrix4(m));
      const wc = worldBox.getCenter(new THREE.Vector3());
      const ws = worldBox.getSize(new THREE.Vector3());
      assert.ok(Math.abs(part.box.pos[0] - wc.x) < 0.001 && Math.abs(part.box.pos[1] - wc.y) < 0.001 && Math.abs(part.box.pos[2] - wc.z) < 0.001, `crate center mismatch at ry=${ry}, s=${s}`);
      assert.ok(Math.abs(part.box.size[0] - ws.x) < 0.001 && Math.abs(part.box.size[1] - ws.y) < 0.001 && Math.abs(part.box.size[2] - ws.z) < 0.001, `crate size mismatch at ry=${ry}, s=${s}`);
    }
  }

  // Non-zero origin_y = 1.2 (boardwalk-railing-run-4851f1)
  const railKey = "pf/coast-and-boardwalk-d883fd/boardwalk-railing-run-4851f1";
  const railPart = pfSolid(railKey, 0, 0.5, 0, { ry: Math.PI / 2 });
  // Local minY=1.2, maxY=2.5 -> placed at baseY=0.5 -> bottom=1.7, top=3.0 -> cy=2.35, h=1.3; X/Z swapped
  assert.ok(Math.abs(railPart.box.pos[1] - 2.35) < 0.001, `origin_y cy mismatch: ${railPart.box.pos[1]}`);
  assert.ok(Math.abs(railPart.box.size[1] - 1.3) < 0.001);
  assert.ok(Math.abs(railPart.box.size[0] - 0.368) < 0.001 && Math.abs(railPart.box.size[2] - 4.0) < 0.001);

  // sym4Pf + splitPf equivalence with sym4 + sym4p
  const basePart = pfSolid(crateKey, 10, 0, 2, { ry: Math.PI / 2 });
  const s4 = sym4Pf(basePart);
  const split = splitPf(s4);
  assert.deepEqual(
    split.boxes,
    sym4(basePart.box).map(({ ry: _ry, ...rest }) => rest),
  );
  assert.deepEqual(split.props, sym4p(basePart.prop));
  for (const p of s4) {
    const direct = pfSolid(crateKey, p.prop.p[0], p.prop.p[1], p.prop.p[2], { ry: p.prop.ry });
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(direct.box.pos[i] - p.box.pos[i]) < 0.001);
      assert.ok(Math.abs(direct.box.size[i] - p.box.size[i]) < 0.001);
    }
  }

  // Error validations
  assert.throws(() => pfSolid(crateKey, 0, 0, 0, { ry: 0.3 }), /multiple of π\/2/);
  assert.throws(() => pfSolid(crateKey, 0, 0, 0, { s: 0 }), /must be > 0/);
  assert.throws(() => pfSolid("pf/no/such-asset", 0, 0, 0), /unknown Polyfork asset/);
  assert.throws(() => pfDecor(crateKey, 0, 0, 0, { s: -1 }), /must be > 0/);
}
console.log("✅ 2) pfSolid rotation/scale/asymmetric/origin_y & sym4Pf/splitPf verified");

// 3) pfDecor emits 0 hidden colliders through defineMap (even for cargo-crate which is NOT in DECOR_SKIP)
{
  const testMap = defineMap({
    id: "pf_decor_test" as MapId,
    name: "PF Decor Test",
    tag: "test",
    half: 40,
    boxes: [slab("floor", 0, 0, 80, 80, 0, 2)],
    props: [
      pfDecor("pf/space-base-kit-cf65de/cargo-crate-696892", 6, 0, 6),
      pfDecor("pf/pirate-cove-2ebea4/dock-lantern-post-5e58a4", -6, 0, -6, { ry: Math.PI / 2, s: 1.5 }),
    ],
    ...baseSets({ v: 26, s: 22, lane: 18, side: 18 }),
    allowedEvents: [],
    sky: "day",
    below: "void",
    theme: { sky: "#87ceeb", fog: "#87ceeb", water: null, colors: {} },
  });
  const hiddenBoxes = testMap.boxes.filter((b) => b.hidden);
  assert.equal(hiddenBoxes.length, 0, `pfDecor must emit 0 hidden colliders, got ${hiddenBoxes.length}`);
}
console.log("✅ 3) pfDecor emits 0 hidden colliders via defineMap");

// 4) Rapier + predictStep 1:1 edge collision vs pfDecor pass-through
process.env.NO_START_AUG = "1";
const { Match } = await import("../src/game/match.ts");
{
  const ccKey = "pf/space-base-kit-cf65de/command-center-e65850";
  const lanternKey = "pf/pirate-cove-2ebea4/dock-lantern-post-5e58a4";
  const solid = pfSolid(ccKey, 0, 0, 0);
  const decor = pfDecor(lanternKey, 12, 0, 0);
  const testId = "pf_phys_test" as MapId;
  const physMap = defineMap({
    id: testId,
    name: "PF Phys Test",
    tag: "test",
    half: 40,
    boxes: [slab("floor", 0, 0, 80, 80, 0, 2), solid.box],
    props: [solid.prop, decor],
    sweepers: [],
    ...baseSets({ v: 26, s: 22, lane: 18, side: 18 }),
    allowedEvents: [],
    sky: "day",
    below: "void",
    theme: { sky: "#87ceeb", fog: "#87ceeb", water: null, colors: {} },
  });
  physMap.sweepers = []; // keep arena empty around test paths

  // predictStep parity: walk into command-center X+ face (x = 4.0) from x = 7.0 toward -X
  const stats = resolveStats([]);
  const predBoxes = physMap.boxes.filter((b) => !b.ghost);
  const pSolid: PredState = { x: 7.0, y: 0.95, z: 0, vx: 0, vy: 0, vz: 0, grounded: true, jumps: 0 };
  for (let i = 0; i < 120; i++) {
    predictStep(pSolid, 1 / 60, { mx: -1, mz: 0, run: false, jump: false }, false, {
      animal: "bear",
      stats,
      carry: 0,
      scale: 1,
      gravity: PHYS.gravity,
      slippery: false,
      zones: [],
      boxes: predBoxes,
    });
  }
  const expectedEdge = 4.0 + 0.45; // halfWidth 4.0m + player radius 0.45m
  assert.ok(Math.abs(pSolid.x - expectedEdge) < 0.15, `predictStep edge mismatch: ${pSolid.x} vs ${expectedEdge}`);

  // predictStep through pfDecor at (12, 0, 0): must pass unobstructed from x=15 to x=9
  const pDecor: PredState = { x: 15.0, y: 0.95, z: 0, vx: 0, vy: 0, vz: 0, grounded: true, jumps: 0 };
  for (let i = 0; i < 120; i++) {
    predictStep(pDecor, 1 / 60, { mx: -1, mz: 0, run: false, jump: false }, false, {
      animal: "bear",
      stats,
      carry: 0,
      scale: 1,
      gravity: PHYS.gravity,
      slippery: false,
      zones: [],
      boxes: predBoxes,
    });
  }
  assert.ok(pDecor.x < 10.5, `predictStep should pass through pfDecor, stopped at x=${pDecor.x}`);

  // Rapier Match test
  (MAPS as Record<string, MapDef>)[testId] = physMap;
  const m = new Match("PFPHYS", "duo", "h0", false, PROFILES.hackathon_full, () => {}, testId);
  try {
    m.addPlayer("h0", "T", "bear", false, () => {});
    await m.start("h0");
    clearInterval((m as any).loop);
    m.map.sweepers = [];
    const P = m.players.get("h0")!;
    // Walk into command-center edge from x=7.0 toward -X
    P.body!.setTranslation({ x: 7.0, y: 0.95, z: 0 }, true);
    P.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
    m.setInput("h0", { seq: 1, mx: -1, mz: 0, yaw: -Math.PI / 2, jump: false, run: false, punch: false, grab: false, dive: false, interact: false });
    for (let i = 0; i < 120; i++) (m as any).tick(1 / 60);
    const hitX = P.body!.translation().x;
    assert.ok(Math.abs(hitX - expectedEdge) < 0.15, `Rapier solid edge mismatch: ${hitX} vs ${expectedEdge}`);

    // Walk straight through pfDecor at (12, 0, 0)
    P.body!.setTranslation({ x: 15.0, y: 0.95, z: 0 }, true);
    P.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
    for (let i = 0; i < 120; i++) (m as any).tick(1 / 60);
    const passX = P.body!.translation().x;
    assert.ok(passX < 10.5, `Rapier player should pass through pfDecor, stopped at x=${passX}`);
  } finally {
    m.destroy();
    m.world.free();
    delete (MAPS as Record<string, MapDef>)[testId];
  }
}
console.log("✅ 4) Rapier + predictStep 1:1 edge collision & pfDecor pass-through verified");

// 5) Real-GLB loadMapModels + applyPolyforkNightZones + mergeStatic in Node
{
  const prevProgressEvent = (globalThis as any).ProgressEvent;
  const prevRequest = (globalThis as any).Request;
  const prevFetch = globalThis.fetch;
  const prevWindow = (globalThis as any).window;
  const origWarn = console.warn;

  class NodeProgressEvent extends Event {
    lengthComputable: boolean;
    loaded: number;
    total: number;
    constructor(type: string, init: { lengthComputable?: boolean; loaded?: number; total?: number } = {}) {
      super(type);
      this.lengthComputable = !!init.lengthComputable;
      this.loaded = init.loaded ?? 0;
      this.total = init.total ?? 0;
    }
  }

  class NodeRequestShim extends prevRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      const next = typeof input === "string" && input.startsWith("/") ? `http://bb.local${input}` : input;
      super(next, init);
    }
  }

  const warned: string[] = [];
  try {
    (globalThis as any).ProgressEvent = NodeProgressEvent;
    (globalThis as any).Request = NodeRequestShim;
    (globalThis as any).window ??= globalThis;
    console.warn = (...args: unknown[]) => {
      warned.push(args.map(String).join(" "));
    };
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const pathname = new URL(rawUrl, "http://bb.local").pathname;
      if (pathname.startsWith("/assets/polyfork/")) {
        const diskPath = path.join(ROOT, "apps/web/public", pathname.slice(1));
        if (fs.existsSync(diskPath)) {
          return new Response(fs.readFileSync(diskPath), { status: 200 });
        }
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    const assetsMod = await import(new URL("../../../apps/web/src/engine/assets.ts", import.meta.url).href);
    const kitMod = await import(new URL("../../../apps/web/src/engine/scene-kit.ts", import.meta.url).href);

    // A centered arena must share a batching cell across all four quadrants.
    // Keep distant cells separate and preserve the geometry's world-space bounds.
    const arenaStatics = new THREE.Group();
    const arenaMat = new THREE.MeshStandardMaterial({ color: "#86a9cc" });
    for (const [x, z] of [[-40, -40], [40, -40], [40, 40], [-40, 40], [140, 0]]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 4), arenaMat);
      mesh.position.set(x, 1.5, z);
      arenaStatics.add(mesh);
    }
    const beforeBatch = new THREE.Box3().setFromObject(arenaStatics);
    const batchedArena = kitMod.mergeStatic(arenaStatics);
    assert.equal(batchedArena.children.length, 2, "four arena quadrants should batch together; distant cell stays separate");
    const afterBatch = new THREE.Box3().setFromObject(batchedArena);
    assert.ok(beforeBatch.min.distanceTo(afterBatch.min) < 0.001 && beforeBatch.max.distanceTo(afterBatch.max) < 0.001,
      "batching must preserve world-space geometry bounds");

    const ccKey = "pf/space-base-kit-cf65de/command-center-e65850";
    const lanternKey = "pf/pirate-cove-2ebea4/dock-lantern-post-5e58a4";
    const crateKey = "pf/space-base-kit-cf65de/cargo-crate-696892";
    const missingKey = "pf/missing/does-not-exist";

    await assetsMod.loadMapModels([ccKey, lanternKey, crateKey, missingKey]);

    assert.deepEqual(assetsMod.getMissingMapModels(), [missingKey]);
    assert.ok(warned.some((w) => w.includes(missingKey)), "missing model should log clear warning");

    const countTriangles = (root: THREE.Object3D) => {
      let total = 0;
      root.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh) return;
        const idx = m.geometry.getIndex();
        const pos = m.geometry.getAttribute("position");
        total += Math.floor((idx ? idx.count : pos.count) / 3);
      });
      return total;
    };

    const ccScene = assetsMod.mapModels.get(ccKey) as THREE.Object3D;
    const lanternScene = assetsMod.mapModels.get(lanternKey) as THREE.Object3D;
    const crateScene = assetsMod.mapModels.get(crateKey) as THREE.Object3D;
    assert.ok(ccScene && lanternScene && crateScene);

    // PBR preserved (roughness === 0.85, metalness === 0, userData.shared === true)
    for (const root of [ccScene, lanternScene, crateScene]) {
      root.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats as THREE.MeshStandardMaterial[]) {
          assert.equal(mat.metalness, 0);
          assert.equal(mat.roughness, 0.85);
          assert.equal(mat.userData.shared, true);
        }
      });
    }

    // Verify carved pf-night-* meshes and exact triangle conservation
    const findNightMeshes = (root: THREE.Object3D) => {
      const res: THREE.Mesh[] = [];
      root.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh && !Array.isArray(m.material) && m.material.name.startsWith("pf-night-")) res.push(m);
      });
      return res;
    };

    const ccNight = findNightMeshes(ccScene);
    assert.equal(ccNight.length, 1);
    const ccNightMat = ccNight[0].material as THREE.MeshStandardMaterial;
    assert.equal(ccNightMat.name, `pf-night-${ccKey}-window`);
    assert.equal(ccNightMat.emissiveIntensity, 0);
    assert.equal(ccNightMat.emissive.getHexString(), "9df4fa");
    assert.equal(ccNightMat.userData.pfNightIntensity, 0.8);
    assert.equal(ccNightMat.userData.shared, true);
    assert.equal(countTriangles(ccScene), 842);

    const lanternNight = findNightMeshes(lanternScene);
    assert.equal(lanternNight.length, 1);
    assert.equal((lanternNight[0].material as THREE.MeshStandardMaterial).name, `pf-night-${lanternKey}-pane`);
    assert.equal(countTriangles(lanternScene), 246);

    // mergeStatic preserves pf-night-* materials
    const grp = new THREE.Group();
    grp.add(ccScene.clone(true), lanternScene.clone(true));
    const merged = kitMod.mergeStatic(grp) as THREE.Object3D;
    const mergedNight = findNightMeshes(merged);
    assert.equal(mergedNight.length, 2);
    for (const nm of mergedNight) {
      const mat = nm.material as THREE.MeshStandardMaterial;
      assert.ok(mat.userData.pfNightIntensity > 0);
      assert.equal(mat.userData.shared, true);
    }

    // 100%-night mesh edge case: 2 triangles all matching command-center's #4fc4cc
    const allNightGeo = new THREE.BufferGeometry();
    const lin = new THREE.Color("#4fc4cc");
    allNightGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3),
    );
    allNightGeo.setAttribute(
      "color",
      new THREE.BufferAttribute(new Float32Array(Array.from({ length: 6 }, () => [lin.r, lin.g, lin.b]).flat()), 3),
    );
    const allNightMesh = new THREE.Mesh(allNightGeo, new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, vertexColors: true }));
    const allNightRoot = new THREE.Group();
    allNightRoot.add(allNightMesh);
    assetsMod.applyPolyforkNightZones(ccKey, allNightRoot);

    allNightRoot.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        assert.ok(m.geometry.getAttribute("position").count > 0, "100%-night mesh must not leave empty BufferGeometry");
      }
    });
    assert.equal(findNightMeshes(allNightRoot).length, 1);
    const mergedAllNight = kitMod.mergeStatic(allNightRoot) as THREE.Object3D;
    assert.equal(findNightMeshes(mergedAllNight).length, 1);
  } finally {
    console.warn = origWarn;
    (globalThis as any).ProgressEvent = prevProgressEvent;
    (globalThis as any).Request = prevRequest;
    globalThis.fetch = prevFetch;
    if (prevWindow === undefined) delete (globalThis as any).window;
    else (globalThis as any).window = prevWindow;
  }
}
console.log("✅ 5) Real-GLB loadMapModels + applyPolyforkNightZones + mergeStatic + 100%-night edge case verified");

// 6) measure-polyfork.mjs --check exits 0 cleanly, and exits non-zero on missing pf/ reference
{
  execFileSync(process.execPath, [path.join(ROOT, "scripts/measure-polyfork.mjs"), "--check"], { cwd: ROOT, stdio: "pipe" });

  const tmpMapsDir = fs.mkdtempSync(path.join(os.tmpdir(), "bb-pf-maps-"));
  try {
    fs.writeFileSync(
      path.join(tmpMapsDir, "fake.ts"),
      `export const FAKE = { a: "pf/missing-kit-000000/nonexistent-prop-111111" };\n`,
      "utf8",
    );
    let failed = false;
    let errOutput = "";
    try {
      execFileSync(
        process.execPath,
        [path.join(ROOT, "scripts/measure-polyfork.mjs"), "--check", "--maps-dir", tmpMapsDir],
        { cwd: ROOT, stdio: "pipe" },
      );
    } catch (err: any) {
      failed = true;
      errOutput = (err.stderr?.toString("utf8") ?? "") + (err.stdout?.toString("utf8") ?? "");
    }
    assert.ok(failed, "measure-polyfork.mjs must exit non-zero when a map references a missing pf/ asset");
    assert.ok(errOutput.includes("pf/missing-kit-000000/nonexistent-prop-111111"), `expected missing asset in stderr, got: ${errOutput}`);
  } finally {
    fs.rmSync(tmpMapsDir, { recursive: true, force: true });
  }
}
console.log("✅ 6) measure-polyfork.mjs --check & missing pf/ reference exit-1 verified");

// 7) SWEEPER_FALLBACK validity across all 11 MapIds
{
  const mapIds = Object.keys(MAPS) as MapId[];
  assert.equal(mapIds.length, 11);
  // Note harbor_sunset uses fallback car/truck by design; factory/wild_forest/rail_yard/suburb had stale keys before M1
  const expectedModels: Partial<Record<MapId, string>> = {
    factory: "pf/construction-site-9e40b0/skid-steer-loader-268f4d",
    wild_forest: "pf/nature-forest-kit-f29d6a/wooden-hand-cart-3ae5b5",
    rail_yard: "pf/countryside-railway-9b4c57/track-maintenance-trolley-50cb76",
    suburb: "pf/japanese-suburban-city-street-baa482/kei-van-211ed5",
    fairy_town: "pf/medieval-village-kit-ca0b43/wooden-cart-bf83d8",
    foam_range: "pf/stadium-5db167/team-minibus-f14295",
    toy_room: "pf/this-is-a-whimsical-dd1bde/bumper-car-eda915",
    moon_base: "pf/space-base-kit-cf65de/exploration-rover-7afd91",
    sky_bank: "pf/chrome-arcology-transit-kit-87a0e1/commuter-hover-pod-5b6307",
    harbor_sunset: "pf/chrome-arcology-transit-kit-87a0e1/boxy-delivery-van-a3ceae",
    pirate_isle: "pf/pirate-cove-2ebea4/rowboat-c42d85",
  };
  for (const id of mapIds) {
    const md = MAPS[id];
    const sw = buildWindingSweepers(id, md.half, md.boxes, md.vaults, []);
    assert.ok(sw.length >= 1, `${id}: buildWindingSweepers returned empty`);
    if (expectedModels[id]) {
      assert.equal(sw[0].a, expectedModels[id], `${id}: SWEEPER_FALLBACK mismatch (${sw[0].a} vs ${expectedModels[id]})`);
    }
  }
}
console.log("✅ 7) SWEEPER_FALLBACK verified across all 11 MapIds");

// 8) Checkpoint A2: First 4 rebuilt Polyfork maps (moon_base, sky_bank, harbor_sunset, pirate_isle)
{
  const M2_IDS = Object.keys(MAPS) as MapId[];
  const HALF_PI = Math.PI / 2;

  const readGlbJson = (glbPath: string): any => {
    const buf = fs.readFileSync(glbPath);
    assert.equal(buf.toString("ascii", 0, 4), "glTF");
    const totalLen = buf.readUInt32LE(8);
    let off = 12;
    while (off + 8 <= totalLen) {
      const len = buf.readUInt32LE(off);
      const typ = buf.readUInt32LE(off + 4);
      if (typ === 0x4e4f534a) return JSON.parse(buf.subarray(off + 8, off + 8 + len).toString("utf8"));
      off += 8 + len;
    }
    throw new Error(`missing JSON chunk in ${glbPath}`);
  };

  const referencedM2Keys = new Set<string>();
  for (const id of M2_IDS) {
    const md = MAPS[id];
    for (const b of md.boxes) {
      if (b.m) {
        assert.ok(b.m.startsWith("pf/"), `${id}: non-Polyfork box.m "${b.m}"`);
        referencedM2Keys.add(b.m);
      }
    }
    for (const p of md.props) {
      assert.ok(p.a.startsWith("pf/"), `${id}: non-Polyfork prop.a "${p.a}"`);
      referencedM2Keys.add(p.a);
    }
    assert.ok(md.sweepers.length >= 3, `${id}: expected >= 3 sweepers`);
    for (const sw of md.sweepers) {
      assert.ok(sw.a.startsWith("pf/"), `${id}: non-Polyfork sweeper.a "${sw.a}"`);
      referencedM2Keys.add(sw.a);
    }
  }

  // 8a) Every referenced M2 GLB exists on disk, matches POLYFORK_BOUNDS (< 0.001m), and has 0 skins (SkinnedMesh)
  for (const key of referencedM2Keys) {
    const b = POLYFORK_BOUNDS[key];
    assert.ok(b, `missing POLYFORK_BOUNDS for ${key}`);
    const glbPath = path.join(POLYFORK_ROOT, ...key.slice(3).split("/")) + ".glb";
    assert.ok(fs.existsSync(glbPath), `missing GLB on disk: ${glbPath}`);
    const gltf = readGlbJson(glbPath);
    assert.equal(gltf.skins?.length ?? 0, 0, `${key}: SkinnedMesh (gltf.skins) is forbidden`);
    const verts = readGlbWorldVertices(glbPath);
    const box = new THREE.Box3().setFromPoints(verts);
    const dims = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z];
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(b.size[i] - dims[i]) < 0.001, `${key}: size[${i}] mismatch (${b.size[i]} vs ${dims[i]})`);
    }
  }

  // 8b) Every hidden pfSolid collider matches rotated/scaled POLYFORK_BOUNDS (< 0.15m) and orthogonal ry
  for (const id of M2_IDS) {
    const md = MAPS[id];
    const hiddenBoxes = md.boxes.filter((b) => b.hidden);
    assert.ok(hiddenBoxes.length > 0, `${id}: expected pfSolid hidden colliders`);
    for (const hb of hiddenBoxes) {
      const match = md.props.find((p) => {
        const q = Math.round((p.ry ?? 0) / HALF_PI);
        if (Math.abs((p.ry ?? 0) - q * HALF_PI) > 1e-4) return false;
        const cand = pfSolid(p.a, p.p[0], p.p[1], p.p[2], { ry: p.ry, s: p.s }).box;
        return (
          Math.abs(cand.pos[0] - hb.pos[0]) < 0.15 &&
          Math.abs(cand.pos[1] - hb.pos[1]) < 0.15 &&
          Math.abs(cand.pos[2] - hb.pos[2]) < 0.15 &&
          Math.abs(cand.size[0] - hb.size[0]) < 0.15 &&
          Math.abs(cand.size[1] - hb.size[1]) < 0.15 &&
          Math.abs(cand.size[2] - hb.size[2]) < 0.15
        );
      });
      assert.ok(match, `${id}: hidden collider ${JSON.stringify(hb)} has no matching orthogonal pfSolid prop within 0.15m`);
    }
  }

  // 8c) Signature mechanics, floor/drop integrity & edge margin
  {
    const moon = MAPS.moon_base;
    assert.equal(moon.half, 56);
    assert.equal(moon.gravityMul, 0.55);
    assert.equal(moon.zones.filter((z) => z.k === "pad").length, 8);
    assert.ok(moon.boxes.some((b) => b.kind === "floor" && Math.abs(b.pos[0]) < 0.5 && Math.abs(b.pos[2]) < 0.5 && b.pos[1] + b.size[1] / 2 >= 1.5));
    assert.equal(moon.boxes.filter((b) => b.kind === "stair").length, 16);

    const sky = MAPS.sky_bank;
    assert.equal(sky.half, 54);
    assert.equal(sky.boxes.filter((b) => b.kind === "island" && Math.abs(b.size[0] - 34) < 0.1).length, 4);
    assert.equal(sky.levers.length, 4);
    assert.equal(sky.levers[0].open.length, 4);
    assert.ok(sky.levers.slice(1).every((l) => l.link === 0));
    assert.equal(sky.zones.filter((z) => z.k === "lift").length, 4);
    assert.equal(sky.zones.filter((z) => z.k === "pad").length, 4);
    assert.ok(sky.boxes.some((b) => b.kind === "island" && Math.abs(b.pos[0]) < 0.5 && Math.abs(b.pos[2]) < 0.5 && b.pos[1] + b.size[1] / 2 >= 1.9));

    const harbor = MAPS.harbor_sunset;
    assert.equal(harbor.half, 56);
    assert.equal(harbor.movers.length, 4);
    assert.ok(harbor.zones.filter((z) => z.k === "pad").length >= 4);

    const pirate = MAPS.pirate_isle;
    assert.equal(pirate.half, 56);
    assert.ok(pirate.boxes.some((b) => b.kind === "island" && Math.abs(b.pos[0]) < 0.5 && Math.abs(b.pos[2]) < 0.5 && b.pos[1] + b.size[1] / 2 >= 1.4));
    assert.equal(pirate.boxes.filter((b) => b.kind === "stair").length, 16);
    assert.equal(pirate.boxes.filter((b) => b.kind === "bridge").length, 4);
    assert.equal(pirate.zones.filter((z) => z.k === "pad").length, 4);

    for (const id of M2_IDS) {
      const md = MAPS[id];
      for (const pt of [...md.vaults, ...md.spawns, ...md.coinSpawns, ...md.dropPoints]) {
        assert.ok(groundY(md, pt[0], pt[2]) !== null, `${id}: point ${pt} has null groundY`);
      }
      assert.ok(buildDropGrid(md).cand.length > 40, `${id}: drop candidates <= 40`);
    }
  }

  // 8d) Multi-seed (0..19) A* withMatchSweepers >= 3 routes, walkable floor & 0 SOLID penetrations
  for (const id of M2_IDS) {
    const md = MAPS[id];
    const obs = md.boxes.filter((b) => !b.ghost && (b.kind === "crate" || b.kind === "wall" || b.kind === "block") && b.pos[1] + b.size[1] / 2 > 0.35 && b.pos[1] - b.size[1] / 2 < 2.4);
    for (let seed = 0; seed < 20; seed++) {
      const seeded = withMatchSweepers(md, seed);
      assert.ok(seeded.sweepers.length >= 3, `${id} seed=${seed}: expected >= 3 sweepers, got ${seeded.sweepers.length}`);
      for (const sw of seeded.sweepers) {
        for (let step = 0; step < 64; step++) {
          const [sx, sz] = sweeperPos(sw, (step / 64) * sw.period);
          assert.ok(groundY(md, sx, sz) !== null, `${id} seed=${seed}: sweeper at (${sx.toFixed(2)}, ${sz.toFixed(2)}) over void/water`);
          for (const o of obs) {
            const inside = Math.abs(sx - o.pos[0]) < o.size[0] / 2 && Math.abs(sz - o.pos[2]) < o.size[2] / 2;
            assert.ok(!inside, `${id} seed=${seed}: sweeper at (${sx.toFixed(2)}, ${sz.toFixed(2)}) inside SOLID box ${JSON.stringify(o.pos)}`);
          }
        }
      }
    }
  }

  // 8e) Headless loadMapModels + placeProp + mergeStatic (0 missing models, draw-call count <= 180) + thumbnail files
  const prevProgressEvent = (globalThis as any).ProgressEvent;
  const prevRequest = (globalThis as any).Request;
  const prevFetch = globalThis.fetch;
  const prevWindow = (globalThis as any).window;
  try {
    (globalThis as any).ProgressEvent = class extends Event {
      lengthComputable: boolean;
      loaded: number;
      total: number;
      constructor(type: string, init: { lengthComputable?: boolean; loaded?: number; total?: number } = {}) {
        super(type);
        this.lengthComputable = !!init.lengthComputable;
        this.loaded = init.loaded ?? 0;
        this.total = init.total ?? 0;
      }
    };
    (globalThis as any).Request = class extends prevRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        const next = typeof input === "string" && input.startsWith("/") ? `http://bb.local${input}` : input;
        super(next, init);
      }
    };
    (globalThis as any).window ??= globalThis;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const pathname = new URL(rawUrl, "http://bb.local").pathname;
      if (pathname.startsWith("/assets/polyfork/")) {
        const diskPath = path.join(ROOT, "apps/web/public", pathname.slice(1));
        if (fs.existsSync(diskPath)) return new Response(fs.readFileSync(diskPath), { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    const assetsMod = await import(new URL("../../../apps/web/src/engine/assets.ts", import.meta.url).href);
    const kitMod = await import(new URL("../../../apps/web/src/engine/scene-kit.ts", import.meta.url).href);

    for (const id of M2_IDS) {
      const md = MAPS[id];
      const keys = [...md.boxes.filter((b) => b.m).map((b) => b.m!), ...md.props.map((p) => p.a), ...md.sweepers.map((s) => s.a)];
      await assetsMod.loadMapModels(keys);
      const missingForMap = assetsMod.getMissingMapModels().filter((k: string) => keys.includes(k));
      assert.deepEqual(missingForMap, [], `${id}: missing Polyfork models: ${missingForMap.join(", ")}`);

      const pg = new THREE.Group();
      for (const pd of md.props) {
        const src = assetsMod.mapModels.get(pd.a) as THREE.Object3D | undefined;
        assert.ok(src, `${id}: mapModels missing ${pd.a}`);
        const o = src.clone(true);
        o.scale.setScalar(pd.s ?? 1);
        const g = new THREE.Group();
        g.add(o);
        g.position.set(...pd.p);
        g.rotation.y = pd.ry ?? 0;
        pg.add(g);
      }
      const mergedProps = kitMod.mergeStatic(pg) as THREE.Object3D;
      let propMeshes = 0;
      mergedProps.traverse((c) => { if ((c as THREE.Mesh).isMesh) propMeshes++; });

      let sweeperMeshes = 0;
      for (const sw of md.sweepers) {
        const src = assetsMod.mapModels.get(sw.a) as THREE.Object3D | undefined;
        assert.ok(src, `${id}: mapModels missing sweeper ${sw.a}`);
        const ms = kitMod.mergeStatic(src.clone(true)) as THREE.Object3D;
        ms.traverse((c) => { if ((c as THREE.Mesh).isMesh) sweeperMeshes++; });
      }

      const visibleNonStairBoxes = md.boxes.filter((b) => !b.hidden && b.kind !== "stair").length;
      const hasStairs = md.boxes.some((b) => !b.hidden && b.kind === "stair") ? 1 : 0;
      const estimatedDrawCalls = propMeshes + sweeperMeshes + visibleNonStairBoxes + hasStairs + md.vaults.length * 2 + md.zones.length + md.movers.length + md.levers.length * 2 + 16;
      assert.ok(estimatedDrawCalls <= 180, `${id}: headless draw-call budget exceeded (${estimatedDrawCalls} > 180)`);

      const thumbPath = path.join(ROOT, "apps/web/public/assets/map-thumbs", `${id}.jpg`);
      assert.ok(fs.existsSync(thumbPath), `missing map thumbnail: ${thumbPath}`);
      const thumbBuf = fs.readFileSync(thumbPath);
      assert.ok(thumbBuf.length > 5000 && thumbBuf[0] === 0xff && thumbBuf[1] === 0xd8, `${id}: invalid JPEG thumbnail`);
    }
  } finally {
    (globalThis as any).ProgressEvent = prevProgressEvent;
    (globalThis as any).Request = prevRequest;
    globalThis.fetch = prevFetch;
    if (prevWindow === undefined) delete (globalThis as any).window;
    else (globalThis as any).window = prevWindow;
  }
}
console.log("✅ 8) All 11 Polyfork maps: local GLBs, measured colliders, 20-seed navigation and thumbnail audit verified");
process.exit(0);
