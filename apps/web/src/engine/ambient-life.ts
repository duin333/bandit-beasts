import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import {batchPalette} from './palette-batch';
import {batchMovingActors} from './moving-batch';

export type AmbientActorKind = "pedestrian" | "vehicle" | "boat";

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

const loader = new GLTFLoader();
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
  private batches: THREE.SkinnedMesh[] = [];
  private epoch = 0;

  clear() {
    this.epoch++;
    for(const batch of this.batches){batch.removeFromParent();batch.geometry.dispose();(batch.material as THREE.Material).dispose();batch.skeleton.dispose();}
    this.batches=[];
    const skeletons = new Set<THREE.Skeleton>();
    for (const a of this.actors) {
      a.model.traverse((object) => { const mesh = object as THREE.SkinnedMesh; if (mesh.isSkinnedMesh) skeletons.add(mesh.skeleton); });
      this.group.remove(a.root);
    }
    for (const skeleton of skeletons) skeleton.dispose();
    this.actors = [];
    this.missingAssets = [];
    this.ready = Promise.resolve();
  }

  loadForMap(mapId: string) {
    this.clear();
    const specs = WAVE2_ROUTES[mapId];
    if (!specs || !specs.length) return;
    const myEpoch = this.epoch;
    const uniqueAssets = [...new Set(specs.map((s) => s.asset))];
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
      this.update(0);
      this.batches=batchMovingActors(this.group,this.actors.map(actor=>actor.root));
    });
  }

  update(time: number) {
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
        root.position.set(x, yBase + bob, z);
        root.rotation.set(pitch, heading, roll);
      } else {
        // Road vehicle subtle suspension hum
        const hum = Math.sin(time * 14.0 + i * 2.3) * 0.015;
        root.position.set(x, yBase + hum, z);
        root.rotation.set(0, heading, 0);
      }
    }
  }
}
