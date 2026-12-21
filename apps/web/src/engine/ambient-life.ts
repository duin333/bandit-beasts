import * as THREE from "three";
import { createGameGltfLoader } from "./gltf-loader";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import {batchPalette} from './palette-batch';
import {batchMovingActors} from './moving-batch';

export type AmbientActorKind = "pedestrian" | "vehicle" | "boat" | "fish";

interface RouteSpec {
  kind: AmbientActorKind;
  asset: string;          // path under /assets/polyfork/
  from: [number, number, number];
  to: [number, number, number];
  speed: number;          // meters / second
  scale: number;
  phase: number;          // 0..1 initial progress
  loop?: boolean;         // true = wrap one-way traffic, false = ping-pong walk
  yawOffset?: number;     // model forward correction in radians
}

interface RigBones {
  hips?: THREE.Object3D;
  spine?: THREE.Object3D;
  lUpLeg?: THREE.Object3D;
  lLeg?: THREE.Object3D;
  rUpLeg?: THREE.Object3D;
  rLeg?: THREE.Object3D;
  lArm?: THREE.Object3D;
  lFore?: THREE.Object3D;
  rArm?: THREE.Object3D;
  rFore?: THREE.Object3D;
  hipsY0: number;
  lArmZ0: number;
  rArmZ0: number;
}

interface LiveActor {
  spec: RouteSpec;
  root: THREE.Group;
  model: THREE.Object3D;
  len: number;
  dirX: number;
  dirZ: number;
  rig?: RigBones;
}

const loader = createGameGltfLoader();
const glbCache = new Map<string, Promise<THREE.Group | null>>();

function loadGlb(asset: string): Promise<THREE.Group | null> {
  const existing = glbCache.get(asset);
  if (existing) return existing;
  const p = new Promise<THREE.Group | null>((resolve) => {
    loader.load(
      `/assets/polyfork/${asset}.glb`,
      (gltf) => {
        batchPalette(gltf.scene,true);
        // Clones share these resources; the cache owns their lifetime.
        gltf.scene.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry.userData.shared = true;
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.userData.shared = true;
        });
        resolve(gltf.scene);
      },
      undefined,
      () => resolve(null),
    );
  });
  glbCache.set(asset, p);
  return p;
}

// Polyfork rigged humanoid characters & vehicles
const P_COMMUTER = "vietnam-maps/shared/salaryman-commuter-4170c1";
const P_FAMILY = "vietnam-maps/shared/family-traveller-9af47e";
const P_TRAVELLER = "vietnam-maps/shared/traveller-92f20c";
const P_WORKER = "vietnam-maps/shared/baggage-handler-0823f5";

const V_VAN = "japanese-suburban-city-street-baa482/kei-van-211ed5";
const V_MINIVAN = "vietnam-maps/shared/family-minivan-924de0";
const V_BUS = "stadium-5db167/team-minibus-f14295";
const V_MOPED = "vietnam-maps/shared/delivery-moped-1aa2ce";
const V_SCOOTER = "vietnam-maps/shared/rental-scooter-031ee2";
const B_SAMPAN = "vietnam-maps/shared/flat-river-boat-6bac37";
const B_FISHING = "vietnam-maps/shared/caique-fishing-boat-262c24";
const B_ROW = "vietnam-maps/ha_long_bay/wooden-rowboat-916981";
const B_SMALL = "vietnam-maps/shared/small-fishing-boat-4ac0e3";
const F_KOI = "vietnam-maps/shared/koi-base";
const F_REEF = "vietnam-maps/shared/reef-fish-base";
const F_CLOWN = "vietnam-maps/shared/clownfish-base";
const F_ANGEL = "vietnam-maps/shared/flame-angelfish-ce502b";
const F_FOX = "vietnam-maps/shared/foxface-rabbitfish-6a7006";
const F_GOBY = "vietnam-maps/shared/firefish-goby-18d0dd";

interface FishSchoolConfig {
  count: number;
  waterY: number;
  minDepth: number;  // meters below waterY
  maxDepth: number;  // meters below waterY
  avoidX: number;    // half-width of central arena box to swim around
  avoidZ: number;    // half-depth of central arena box
  maxR: number;      // outer water boundary radius
  species: readonly { asset: string; scale: number; speed: number }[];
}

interface RoamingFish {
  root: THREE.Group;
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  roll: number;
  speed: number;
  targetHeading: number;
  targetY: number;
  turnTimer: number;
  depthTimer: number;
  phase: number;
  minY: number;
  maxY: number;
  avoidX: number;
  avoidZ: number;
  maxR: number;
  tailBones: THREE.Object3D[];
}

const OCEAN_SPECIES = [
  { asset: F_CLOWN, scale: 2.4, speed: 1.6 },
  { asset: F_ANGEL, scale: 2.2, speed: 1.9 },
  { asset: F_FOX, scale: 1.95, speed: 1.75 },
  { asset: F_GOBY, scale: 2.3, speed: 2.1 },
  { asset: F_REEF, scale: 1.45, speed: 1.85 },
  { asset: F_KOI, scale: 1.4, speed: 1.65 },
] as const;

const RIVER_SPECIES = [
  { asset: F_KOI, scale: 1.5, speed: 1.55 },
  { asset: F_CLOWN, scale: 2.2, speed: 1.5 },
  { asset: F_ANGEL, scale: 2.1, speed: 1.7 },
  { asset: F_FOX, scale: 1.85, speed: 1.6 },
  { asset: F_REEF, scale: 1.4, speed: 1.75 },
  { asset: F_GOBY, scale: 2.1, speed: 1.9 },
] as const;

const FISH_SCHOOLS: Record<string, FishSchoolConfig> = {
  cam_ranh_sub:    { count: 20, waterY: -2.2, minDepth: 0.30, maxDepth: 1.45, avoidX: 16, avoidZ: 7.5, maxR: 32, species: OCEAN_SPECIES },
  ha_long_bay:     { count: 20, waterY: -2.2, minDepth: 0.30, maxDepth: 1.45, avoidX: 18, avoidZ: 10, maxR: 34, species: OCEAN_SPECIES },
  cai_rang_market: { count: 16, waterY: -2.2, minDepth: 0.28, maxDepth: 1.35, avoidX: 13, avoidZ: 13, maxR: 28, species: RIVER_SPECIES },
  hoi_an_lantern:  { count: 12, waterY: -1.2, minDepth: 0.28, maxDepth: 1.20, avoidX: 14, avoidZ: 12, maxR: 26, species: RIVER_SPECIES },
  hue_citadel:     { count: 14, waterY: -1.2, minDepth: 0.28, maxDepth: 1.15, avoidX: 19, avoidZ: 19, maxR: 29, species: RIVER_SPECIES },
  ben_tre_factory: { count: 14, waterY: -1.2, minDepth: 0.28, maxDepth: 1.15, avoidX: 20, avoidZ: 16, maxR: 30, species: RIVER_SPECIES },
};

function fishSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const WAVE2_ROUTES: Record<string, RouteSpec[]> = {
  my_dinh_arena: [
    // Hanoi stadium boulevard traffic (North & East/West avenues)
    { kind: "vehicle", asset: V_BUS, from: [-68, 0, -41], to: [68, 0, -41], speed: 8.5, scale: 1.05, phase: 0.12, loop: true },
    { kind: "vehicle", asset: V_MINIVAN, from: [68, 0, -37], to: [-68, 0, -37], speed: 9.8, scale: 1.0, phase: 0.45, loop: true },
    { kind: "vehicle", asset: V_MOPED, from: [-68, 0, -39], to: [68, 0, -39], speed: 11.2, scale: 1.15, phase: 0.72, loop: true },
    { kind: "vehicle", asset: V_SCOOTER, from: [68, 0, -36], to: [-68, 0, -36], speed: 10.5, scale: 1.15, phase: 0.22, loop: true },
    { kind: "vehicle", asset: V_VAN, from: [-42, 0, -46], to: [-42, 0, 32], speed: 8.0, scale: 1.05, phase: 0.35, loop: true },
    // Rigged spectators strolling outside the stadium plaza
    { kind: "pedestrian", asset: P_TRAVELLER, from: [-28, 0, -33], to: [28, 0, -33], speed: 1.65, scale: 1.25, phase: 0.15 },
    { kind: "pedestrian", asset: P_FAMILY, from: [26, 0, -34], to: [-26, 0, -34], speed: 1.55, scale: 1.25, phase: 0.52 },
    { kind: "pedestrian", asset: P_COMMUTER, from: [-34, 0, -18], to: [-34, 0, 18], speed: 1.5, scale: 1.25, phase: 0.30 },
    { kind: "pedestrian", asset: P_TRAVELLER, from: [34, 0, 18], to: [34, 0, -18], speed: 1.6, scale: 1.25, phase: 0.68 },
  ],
  hanoi_station: [
    // Lê Duẩn Avenue traffic right in front of Hanoi Station & Old Quarter shophouses
    { kind: "vehicle", asset: V_VAN, from: [-64, 0, -27.5], to: [64, 0, -27.5], speed: 8.2, scale: 1.1, phase: 0.10, loop: true },
    { kind: "vehicle", asset: V_MINIVAN, from: [64, 0, -30.5], to: [-64, 0, -30.5], speed: 9.0, scale: 1.0, phase: 0.58, loop: true },
    { kind: "vehicle", asset: V_MOPED, from: [-64, 0, -26.5], to: [64, 0, -26.5], speed: 10.8, scale: 1.2, phase: 0.42, loop: true },
    { kind: "vehicle", asset: V_SCOOTER, from: [64, 0, -29.5], to: [-64, 0, -29.5], speed: 10.2, scale: 1.2, phase: 0.84, loop: true },
    { kind: "vehicle", asset: V_MOPED, from: [-64, 0, -28.0], to: [64, 0, -28.0], speed: 9.6, scale: 1.2, phase: 0.76, loop: true },
    // Rigged station commuters & baggage workers walking along Lê Duẩn sidewalk & concourse flanks
    { kind: "pedestrian", asset: P_COMMUTER, from: [-26, 0, -23], to: [26, 0, -23], speed: 1.65, scale: 1.25, phase: 0.18 },
    { kind: "pedestrian", asset: P_FAMILY, from: [24, 0, -24], to: [-24, 0, -24], speed: 1.5, scale: 1.25, phase: 0.62 },
    { kind: "pedestrian", asset: P_TRAVELLER, from: [-28, 0, -16], to: [-28, 0, 16], speed: 1.55, scale: 1.25, phase: 0.35 },
    { kind: "pedestrian", asset: P_WORKER, from: [28, 0, 14], to: [28, 0, -14], speed: 1.45, scale: 1.25, phase: 0.78 },
  ],
  ben_thanh_hall: [
    // Saigon District 1 bustling street traffic (Lê Lợi / Hàm Nghi / Quách Thị Trang)
    { kind: "vehicle", asset: V_MINIVAN, from: [-62, 0, -28.5], to: [62, 0, -28.5], speed: 8.6, scale: 1.0, phase: 0.14, loop: true },
    { kind: "vehicle", asset: V_VAN, from: [62, 0, -31.5], to: [-62, 0, -31.5], speed: 8.0, scale: 1.1, phase: 0.60, loop: true },
    { kind: "vehicle", asset: V_SCOOTER, from: [-62, 0, -27.5], to: [62, 0, -27.5], speed: 11.0, scale: 1.2, phase: 0.35, loop: true },
    { kind: "vehicle", asset: V_MOPED, from: [62, 0, -30.5], to: [-62, 0, -30.5], speed: 10.4, scale: 1.2, phase: 0.80, loop: true },
    { kind: "vehicle", asset: V_SCOOTER, from: [-30.5, 0, -32], to: [-30.5, 0, 28], speed: 9.4, scale: 1.2, phase: 0.25, loop: true },
    { kind: "vehicle", asset: V_MOPED, from: [30.5, 0, 28], to: [30.5, 0, -32], speed: 9.8, scale: 1.2, phase: 0.65, loop: true },
    // Rigged Saigon market shoppers & tourists walking around the plaza sidewalks
    { kind: "pedestrian", asset: P_FAMILY, from: [-24, 0, -24], to: [24, 0, -24], speed: 1.55, scale: 1.25, phase: 0.22 },
    { kind: "pedestrian", asset: P_TRAVELLER, from: [24, 0, -25], to: [-24, 0, -25], speed: 1.6, scale: 1.25, phase: 0.70 },
    { kind: "pedestrian", asset: P_COMMUTER, from: [-26.5, 0, -16], to: [-26.5, 0, 16], speed: 1.6, scale: 1.25, phase: 0.40 },
    { kind: "pedestrian", asset: P_FAMILY, from: [26.5, 0, 16], to: [26.5, 0, -16], speed: 1.5, scale: 1.25, phase: 0.85 },
  ],
  hue_citadel: [
    // Rigged tourists & imperial garden visitors strolling along the parkland outside Hồ Thái Dịch moat
    { kind: "pedestrian", asset: P_FAMILY, from: [-28, 0, -32], to: [28, 0, -32], speed: 1.4, scale: 1.25, phase: 0.16 },
    { kind: "pedestrian", asset: P_TRAVELLER, from: [26, 0, -33], to: [-26, 0, -33], speed: 1.45, scale: 1.25, phase: 0.64 },
    { kind: "pedestrian", asset: P_COMMUTER, from: [-34, 0, -18], to: [-34, 0, 18], speed: 1.35, scale: 1.25, phase: 0.35 },
    { kind: "pedestrian", asset: P_FAMILY, from: [34, 0, 18], to: [34, 0, -18], speed: 1.4, scale: 1.25, phase: 0.78 },
  ],
  cam_ranh_sub: [
    // Active fleet of Vietnamese coastal fishing boats & rowboats cruising Cam Ranh Bay
    { kind: "boat", asset: B_FISHING, from: [-54, -2.05, 15], to: [54, -2.05, 15], speed: 3.8, scale: 1.15, phase: 0.14, loop: true },
    { kind: "boat", asset: B_SMALL, from: [56, -2.05, -20], to: [-56, -2.05, -20], speed: 3.4, scale: 1.15, phase: 0.42, loop: true },
    { kind: "boat", asset: B_ROW, from: [-24, -2.1, -32], to: [-24, -2.1, 24], speed: 2.6, scale: 1.35, phase: 0.66, loop: true },
    { kind: "boat", asset: B_SAMPAN, from: [26, -2.1, 24], to: [26, -2.1, -30], speed: 3.1, scale: 1.2, phase: 0.28, loop: true },
    { kind: "boat", asset: B_SMALL, from: [-48, -2.05, -10], to: [48, -2.05, -28], speed: 3.2, scale: 1.05, phase: 0.78, loop: true },
  ],
  ha_long_bay: [
    // Lively fleet of Ha Long Bay wooden boats, sampans & fishing vessels weaving past limestone karsts
    { kind: "boat", asset: B_FISHING, from: [-54, -2.05, 17], to: [54, -2.05, 17], speed: 3.4, scale: 1.15, phase: 0.12, loop: true },
    { kind: "boat", asset: B_SMALL, from: [52, -2.05, -22], to: [-52, -2.05, -22], speed: 3.1, scale: 1.1, phase: 0.54, loop: true },
    { kind: "boat", asset: B_ROW, from: [-28, -2.1, 24], to: [-28, -2.1, -26], speed: 2.5, scale: 1.35, phase: 0.30, loop: true },
    { kind: "boat", asset: B_SAMPAN, from: [28, -2.1, -24], to: [28, -2.1, 24], speed: 2.9, scale: 1.25, phase: 0.72, loop: true },
    { kind: "boat", asset: B_ROW, from: [-8, -2.1, -36], to: [8, -2.1, -18], speed: 2.2, scale: 1.3, phase: 0.45 },
  ],
  cai_rang_market: [
    // Bustling Mekong floating-market sampans & fishing boats gliding around the trading barges
    { kind: "boat", asset: B_SAMPAN, from: [-42, -2.1, 16], to: [42, -2.1, 16], speed: 3.2, scale: 1.25, phase: 0.18, loop: true },
    { kind: "boat", asset: B_ROW, from: [42, -2.1, -18], to: [-42, -2.1, -18], speed: 2.7, scale: 1.35, phase: 0.56, loop: true },
    { kind: "boat", asset: B_FISHING, from: [-22, -2.05, -24], to: [-22, -2.05, 22], speed: 2.9, scale: 1.05, phase: 0.32, loop: true },
    { kind: "boat", asset: B_SAMPAN, from: [22, -2.1, 22], to: [22, -2.1, -24], speed: 3.0, scale: 1.25, phase: 0.74, loop: true },
    { kind: "boat", asset: B_ROW, from: [-16, -2.1, 20], to: [16, -2.1, 20], speed: 2.4, scale: 1.3, phase: 0.44 },
  ],
  hoi_an_lantern: [
    // Night lantern river sampans gliding along Thu Bồn River
    { kind: "boat", asset: B_SAMPAN, from: [-40, -1.1, 18], to: [40, -1.1, 18], speed: 2.4, scale: 1.2, phase: 0.22, loop: true },
    { kind: "boat", asset: B_ROW, from: [40, -1.1, 21], to: [-40, -1.1, 21], speed: 2.1, scale: 1.3, phase: 0.68, loop: true },
  ],
  landmark_81: [
    // Skyview observation guests strolling along the far North panoramic window walkway
    { kind: "pedestrian", asset: P_COMMUTER, from: [-15, 0, -18.5], to: [15, 0, -18.5], speed: 1.35, scale: 1.2, phase: 0.20 },
    { kind: "pedestrian", asset: P_FAMILY, from: [14, 0, -18.0], to: [-14, 0, -18.0], speed: 1.3, scale: 1.2, phase: 0.68 },
  ],
  ben_tre_factory: [
    // Living Mekong wooden sampans & fishing boats gliding along the Ben Tre canal!
    { kind: "boat", asset: B_SAMPAN, from: [-54, -0.35, -22], to: [54, -0.35, -22], speed: 3.4, scale: 1.25, phase: 0.18, loop: true },
    { kind: "boat", asset: B_FISHING, from: [54, -0.35, 24], to: [-54, -0.35, 24], speed: 3.0, scale: 1.15, phase: 0.55, loop: true },
    { kind: "boat", asset: B_SAMPAN, from: [-30, -0.35, -26], to: [-30, -0.35, 26], speed: 2.8, scale: 1.25, phase: 0.35, loop: true },
    { kind: "boat", asset: B_SAMPAN, from: [30, -0.35, 26], to: [30, -0.35, -26], speed: 2.9, scale: 1.25, phase: 0.76, loop: true },
    // Rigged coconut-candy workers & villagers walking along the lush green North riverbank!
    { kind: "pedestrian", asset: P_WORKER, from: [-36, 0.35, -26.5], to: [36, 0.35, -26.5], speed: 1.5, scale: 1.25, phase: 0.12 },
    { kind: "pedestrian", asset: P_FAMILY, from: [32, 0.35, -28.0], to: [-32, 0.35, -28.0], speed: 1.45, scale: 1.25, phase: 0.56 },
    { kind: "pedestrian", asset: P_TRAVELLER, from: [-44, 0.35, -14], to: [-44, 0.35, 14], speed: 1.4, scale: 1.25, phase: 0.38 },
    { kind: "pedestrian", asset: P_WORKER, from: [44, 0.35, 14], to: [44, 0.35, -14], speed: 1.45, scale: 1.25, phase: 0.80 },
  ],
};

function findRig(root: THREE.Object3D): RigBones | undefined {
  const byName = (n: string) => root.getObjectByName(n) ?? undefined;
  const hips = byName("Hips");
  const lUpLeg = byName("LeftUpLeg");
  const rUpLeg = byName("RightUpLeg");
  if (!hips && !lUpLeg && !rUpLeg) return undefined;
  const lArm = byName("LeftArm");
  const rArm = byName("RightArm");
  return {
    hips,
    spine: byName("Spine"),
    lUpLeg,
    lLeg: byName("LeftLeg"),
    rUpLeg,
    rLeg: byName("RightLeg"),
    lArm,
    lFore: byName("LeftForeArm"),
    rArm,
    rFore: byName("RightForeArm"),
    hipsY0: hips?.position.y ?? 0,
    lArmZ0: lArm?.rotation.z ?? 0,
    rArmZ0: rArm?.rotation.z ?? 0,
  };
}

export class AmbientLifeSystem {
  readonly group = new THREE.Group();
  ready: Promise<void> = Promise.resolve();
  missingAssets: string[] = [];
  private actors: LiveActor[] = [];
  private fishes: RoamingFish[] = [];
  private batches: THREE.SkinnedMesh[] = [];
  private epoch = 0;
  private lastTime = 0;

  clear() {
    this.epoch++;
    this.lastTime = 0;
    for(const batch of this.batches){batch.removeFromParent();batch.geometry.dispose();(batch.material as THREE.Material).dispose();batch.skeleton.dispose();}
    this.batches=[];
    const skeletons = new Set<THREE.Skeleton>();
    for (const a of this.actors) {
      a.model.traverse((object) => { const mesh = object as THREE.SkinnedMesh; if (mesh.isSkinnedMesh) skeletons.add(mesh.skeleton); });
      this.group.remove(a.root);
    }
    for (const f of this.fishes) {
      f.root.traverse((object) => { const mesh = object as THREE.SkinnedMesh; if (mesh.isSkinnedMesh) skeletons.add(mesh.skeleton); });
      this.group.remove(f.root);
    }
    for (const skeleton of skeletons) skeleton.dispose();
    this.actors = [];
    this.fishes = [];
    this.missingAssets = [];
    this.ready = Promise.resolve();
  }

  loadForMap(mapId: string) {
    this.clear();
    const specs = WAVE2_ROUTES[mapId] ?? [];
    const school = FISH_SCHOOLS[mapId];
    if (!specs.length && !school) return;
    const myEpoch = this.epoch;
    const uniqueAssets = [
      ...new Set([
        ...specs.map((s) => s.asset),
        ...(school ? school.species.map((sp) => sp.asset) : []),
      ]),
    ];
    this.ready = Promise.all(uniqueAssets.map((a) => loadGlb(a).then((scene) => [a, scene] as const))).then((entries) => {
      if (myEpoch !== this.epoch) return;
      this.missingAssets = entries.filter(([, scene]) => !scene).map(([asset]) => asset);
      const map = new Map<string, THREE.Group | null>(entries);
      for (const spec of specs) {
        const src = map.get(spec.asset);
        if (!src) continue;
        const model = spec.kind === "pedestrian" ? SkeletonUtils.clone(src) : src.clone(true);
        model.scale.setScalar(spec.scale);
        model.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
            m.frustumCulled = true;
            if((m as THREE.SkinnedMesh).isSkinnedMesh){
              const skinned=m as THREE.SkinnedMesh;skinned.computeBoundingSphere();
              if(skinned.boundingSphere)skinned.boundingSphere.radius*=1.5;
            }
          }
        });
        const root = new THREE.Group();
        root.add(model);
        const dx = spec.to[0] - spec.from[0];
        const dz = spec.to[2] - spec.from[2];
        const len = Math.max(0.01, Math.hypot(dx, dz));
        const rig = spec.kind === "pedestrian" ? findRig(model) : undefined;
        // Relax T-pose arms down along sides for natural walking posture
        if (rig?.lArm) rig.lArm.rotation.z = rig.lArmZ0 + 1.18;
        if (rig?.rArm) rig.rArm.rotation.z = rig.rArmZ0 - 1.18;
        if (rig?.lFore) rig.lFore.rotation.x = -0.35;
        if (rig?.rFore) rig.rFore.rotation.x = -0.35;
        this.group.add(root);
        this.actors.push({ spec, root, model, len, dirX: dx / len, dirZ: dz / len, rig });
      }
      // Spawn 3D free-swimming fish school (roams horizontally + dives/rises vertically with pitch/roll)
      if (school) {
        let hash = 2166136261;
        for (let i = 0; i < mapId.length; i++) hash = Math.imul(hash ^ mapId.charCodeAt(i), 16777619);
        const rand = fishSeededRand(hash);
        const minY = school.waterY - school.maxDepth;
        const maxY = school.waterY - school.minDepth;
        for (let i = 0; i < school.count; i++) {
          const sp = school.species[i % school.species.length];
          const src = map.get(sp.asset);
          if (!src) continue;
          const model = SkeletonUtils.clone(src);
          model.scale.setScalar(sp.scale * (0.85 + rand() * 0.35));
          const tailBones: THREE.Object3D[] = [];
          model.traverse((o) => {
            if (/Spine|Tail/i.test(o.name)) tailBones.push(o);
            const m = o as THREE.Mesh;
            if (m.isMesh) {
              m.castShadow = false;
              m.receiveShadow = true;
              m.frustumCulled = true;
              if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
                const skinned = m as THREE.SkinnedMesh;
                skinned.computeBoundingSphere();
                if (skinned.boundingSphere) skinned.boundingSphere.radius *= 1.5;
              }
            }
          });
          const root = new THREE.Group();
          root.add(model);
          // Place fish in the clear water ring around the arena (favoring front/sides so player sees them clearly)
          const ang = (i / school.count) * Math.PI * 2 + (rand() - 0.5) * 0.35;
          const baseR = Math.max(school.avoidX, school.avoidZ) * 0.85;
          const r = baseR + 2.5 + rand() * Math.max(4, school.maxR - baseR - 3);
          let fx = Math.cos(ang) * r;
          let fz = Math.sin(ang) * r;
          if (Math.abs(fx) < school.avoidX && Math.abs(fz) < school.avoidZ) {
            fz = (fz >= 0 ? 1 : -1) * (school.avoidZ + 2.5 + rand() * 4);
          }
          const fy = minY + rand() * (maxY - minY);
          const heading = ang + Math.PI * 0.5 + (rand() - 0.5) * 0.9;
          root.position.set(fx, fy, fz);
          root.rotation.set(0, heading, 0);
          this.group.add(root);
          this.fishes.push({
            root,
            x: fx,
            y: fy,
            z: fz,
            heading,
            pitch: 0,
            roll: 0,
            speed: sp.speed * (0.85 + rand() * 0.35),
            targetHeading: heading,
            targetY: minY + rand() * (maxY - minY),
            turnTimer: 1.5 + rand() * 3.5,
            depthTimer: 1.5 + rand() * 3.0,
            phase: rand() * Math.PI * 2,
            minY,
            maxY,
            avoidX: school.avoidX,
            avoidZ: school.avoidZ,
            maxR: school.maxR,
            tailBones,
          });
        }
      }
      this.update(0);
      this.batches=batchMovingActors(this.group,[...this.actors.map(actor=>actor.root),...this.fishes.map(f=>f.root)]);
    });
  }

  update(time: number, waterRise = 0) {
    const dt = this.lastTime > 0 ? Math.min(0.05, Math.max(0, time - this.lastTime)) : 0.016;
    this.lastTime = time;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      const { spec, root, len, dirX, dirZ, rig } = a;
      const cycle = len / Math.max(0.2, spec.speed);
      let tNorm = 0;
      let sign = 1;
      if (spec.loop) {
        tNorm = ((time / cycle + spec.phase) % 1 + 1) % 1;
      } else {
        const u = ((time / (cycle * 2) + spec.phase) % 1 + 1) % 1;
        if (u < 0.5) {
          tNorm = u * 2;
          sign = 1;
        } else {
          tNorm = (1 - u) * 2;
          sign = -1;
        }
      }
      const x = spec.from[0] + (spec.to[0] - spec.from[0]) * tNorm;
      const yBase = spec.from[1] + (spec.to[1] - spec.from[1]) * tNorm;
      const z = spec.from[2] + (spec.to[2] - spec.from[2]) * tNorm;
      const heading = Math.atan2(dirX * sign, dirZ * sign) + (spec.yawOffset ?? 0);

      if (spec.kind === "pedestrian") {
        const stridePhase = time * spec.speed * 4.4 + i * 1.9;
        const s = Math.sin(stridePhase);
        const c = Math.cos(stridePhase);
        root.position.set(x, yBase, z);
        root.rotation.set(0, heading, 0);
        if (rig) {
          if (rig.hips) rig.hips.position.y = rig.hipsY0 + Math.abs(s) * 0.045;
          if (rig.spine) rig.spine.rotation.y = s * 0.09;
          if (rig.lUpLeg) rig.lUpLeg.rotation.x = s * 0.55;
          if (rig.rUpLeg) rig.rUpLeg.rotation.x = -s * 0.55;
          if (rig.lLeg) rig.lLeg.rotation.x = Math.max(0, -c) * 0.62;
          if (rig.rLeg) rig.rLeg.rotation.x = Math.max(0, c) * 0.62;
          if (rig.lArm) rig.lArm.rotation.x = -s * 0.42;
          if (rig.rArm) rig.rArm.rotation.x = s * 0.42;
        }
      } else if (spec.kind === "boat") {
        const bob = Math.sin(time * 1.9 + i * 1.3) * 0.09;
        const pitch = Math.cos(time * 1.6 + i * 0.9) * 0.035;
        const roll = Math.sin(time * 2.1 + i * 1.7) * 0.04;
        root.position.set(x, yBase + waterRise + bob, z);
        root.rotation.set(pitch, heading, roll);
      } else if (spec.kind === "fish") {
        const sway = Math.sin(time * 2.8 + i * 2.1) * 0.45;
        const wiggle = Math.cos(time * 5.2 + i * 1.7) * 0.16;
        root.position.set(x - dirZ * sway, yBase + Math.sin(time * 1.6 + i) * 0.08, z + dirX * sway);
        root.rotation.set(0, heading + wiggle, 0);
      } else {
        // Road vehicle subtle suspension hum
        const hum = Math.sin(time * 14.0 + i * 2.3) * 0.015;
        root.position.set(x, yBase + hum, z);
        root.rotation.set(0, heading, 0);
      }
    }
    // Step 3D free-swimming fish (roaming horizontal corridor + vertical diving/rising with pitch & tail swim)
    for (let i = 0; i < this.fishes.length; i++) {
      const f = this.fishes[i];
      if (dt > 0) {
        f.turnTimer -= dt;
        f.depthTimer -= dt;
        if (f.turnTimer <= 0) {
          f.turnTimer = 2.2 + ((Math.sin(time * 1.7 + i * 3.1) * 0.5 + 0.5) * 3.2);
          f.targetHeading = wrapAngle(f.heading + Math.sin(time * 2.3 + i * 1.9) * 1.35);
        }
        if (f.depthTimer <= 0) {
          f.depthTimer = 2.0 + ((Math.cos(time * 1.3 + i * 2.7) * 0.5 + 0.5) * 2.8);
          const u = Math.sin(time * 0.9 + i * 4.3) * 0.5 + 0.5;
          f.targetY = f.minY + u * (f.maxY - f.minY);
        }
        // Steer away from central arena box or outer boundary
        const dist = Math.hypot(f.x, f.z);
        if (dist > f.maxR) {
          f.targetHeading = Math.atan2(-f.x, -f.z);
        } else if (Math.abs(f.x) < f.avoidX + 1.2 && Math.abs(f.z) < f.avoidZ + 1.2) {
          f.targetHeading = Math.atan2(f.x || 0.1, f.z || 1);
        }
        const diff = wrapAngle(f.targetHeading - f.heading);
        const turnRate = Math.max(-1.8, Math.min(1.8, diff * 1.6));
        f.heading = wrapAngle(f.heading + turnRate * dt);
        const vy = Math.max(-0.85, Math.min(0.85, (f.targetY - f.y) * 1.15));
        f.x += Math.sin(f.heading) * f.speed * dt;
        f.z += Math.cos(f.heading) * f.speed * dt;
        f.y = Math.max(f.minY, Math.min(f.maxY, f.y + vy * dt));
        const tgtPitch = Math.max(-0.42, Math.min(0.42, -Math.atan2(vy, f.speed)));
        f.pitch += (tgtPitch - f.pitch) * Math.min(1, dt * 4.0);
        const tgtRoll = Math.max(-0.32, Math.min(0.32, -turnRate * 0.18));
        f.roll += (tgtRoll - f.roll) * Math.min(1, dt * 4.5);
      }
      const swimFreq = 6.2 + f.speed * 1.4;
      const wag = Math.sin(time * swimFreq + f.phase);
      f.root.position.set(f.x, f.y, f.z);
      f.root.rotation.order = "YXZ";
      f.root.rotation.set(f.pitch, f.heading + wag * 0.12, f.roll);
      for (let b = 0; b < f.tailBones.length; b++) {
        f.tailBones[b].rotation.y = Math.sin(time * swimFreq + f.phase - b * 0.7) * (0.14 + b * 0.07);
      }
    }
  }

  getBoatWakes(): { x: number; z: number; heading: number; speed: number }[] {
    const out: { x: number; z: number; heading: number; speed: number }[] = [];
    for (const a of this.actors) {
      if (a.spec.kind !== "boat") continue;
      out.push({ x: a.root.position.x, z: a.root.position.z, heading: a.root.rotation.y, speed: a.spec.speed });
    }
    return out;
  }
}
