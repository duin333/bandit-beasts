// Ragdoll Rapier phía client (kế hoạch mục 5.3): khi thú bị choáng, các bộ phận (thân, đầu, 2 tay, 2 chân) thành rigid body nối bằng khớp cầu
// và rơi/lắc theo vật lý thật. CHỈ để nhìn — vị trí gameplay vẫn do server quyết định: thân bị lò xo kéo về vị trí server,
// sàn là một tấm kinematic riêng dưới chân mỗi ragdoll nên không phụ thuộc va chạm map (cầu, sàn di động, bục đều đúng).
import * as THREE from "three";
import type RAPIER from "@dimforge/rapier3d-compat";
import { isMobilePlatform } from "../state/settings";
/** R7: Rapier WASM (~2MB) chỉ tải khi cần (lười), không chặn lúc vào game */
let R!: typeof RAPIER;

export const RAGDOLL_MAX = 8; // tối đa 8 ragdoll cùng lúc (mỗi cái một bit nhóm va chạm); hết chỗ → dùng lò xo mềm cũ
const GRAVITY = -22;
const BLEND_IN = 0.08, BLEND_OUT = 0.4;

export interface RagParts { torso: THREE.Object3D; head: THREE.Object3D; armR: THREE.Object3D; armL: THREE.Object3D; footR: THREE.Object3D; footL: THREE.Object3D }
interface PartDef { key: keyof RagParts; kind: "torso" | "head" | "arm" | "foot"; joint: [number, number, number] } // joint: neo khớp trong hệ part (so với tâm part)
const DEFS: PartDef[] = [
  { key: "torso", kind: "torso", joint: [0, 0, 0] },
  { key: "head", kind: "head", joint: [0, 0, 0] }, // cổ = gốc node đầu
  { key: "armR", kind: "arm", joint: [0, 0.16, 0] },
  { key: "armL", kind: "arm", joint: [0, 0.16, 0] },
  { key: "footR", kind: "foot", joint: [0, 0.2, 0] },
  { key: "footL", kind: "foot", joint: [0, 0.2, 0] },
];
const NECK_Y = 0.32; // vị trí khớp cổ trên thân (hệ root); tay/chân dùng chính vị trí rest + joint

let ready = false;
let world: RAPIER.World | null = null;
let slot = 0; // bitmask các nhóm đang dùng
let acc = 0;

export async function initRagdoll() {
  if (ready || isMobilePlatform) return;
  R = (await import("@dimforge/rapier3d-compat")).default;
  await R.init();
  world = new R.World({ x: 0, y: GRAVITY, z: 0 });
  world.timestep = 1 / 60;
  ready = true;
}
export const ragdollReady = () => ready;

export class Ragdoll {
  bodies: RAPIER.RigidBody[] = [];
  floor!: RAPIER.RigidBody;
  group = 0;
  rest: { p: THREE.Vector3; q: THREE.Quaternion }[] = [];
  parts: RagParts;
  weight = 0;
  ending = false;
  t = 0;
  dead = false;
  private root: THREE.Object3D;

  constructor(root: THREE.Object3D, parts: RagParts, vel: THREE.Vector3) {
    this.root = root; this.parts = parts;
    const w = world!;
    let g = 0; while (g < RAGDOLL_MAX && (slot & (1 << g))) g++;
    this.group = g; slot |= 1 << g;
    const bit = 1 << g;
    const memb = (bit << 16) | bit; // ragdoll ↔ sàn riêng cùng bit; các ragdoll khác không va nhau
    const s = root.scale.x;
    root.updateWorldMatrix(true, false);
    const rq = root.getWorldQuaternion(new THREE.Quaternion());
    // sàn: tấm kinematic ngay dưới chân (cập nhật mỗi frame theo server)
    const rp = root.getWorldPosition(new THREE.Vector3());
    this.floor = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(rp.x, rp.y - 0.95 * s - 0.1, rp.z));
    w.createCollider(R.ColliderDesc.cuboid(2.5, 0.1, 2.5).setCollisionGroups(memb).setFriction(0.9), this.floor);
    for (const d of DEFS) {
      const o = parts[d.key];
      const restP = o.position.clone(), restQ = o.quaternion.clone();
      this.rest.push({ p: restP, q: restQ });
      const wp = restP.clone().multiplyScalar(s).applyQuaternion(rq).add(rp);
      const wq = rq.clone().multiply(restQ);
      const b = w.createRigidBody(
        R.RigidBodyDesc.dynamic().setTranslation(wp.x, wp.y, wp.z).setRotation({ x: wq.x, y: wq.y, z: wq.z, w: wq.w })
          .setLinvel(vel.x, vel.y, vel.z).setLinearDamping(d.kind === "torso" ? 1.2 : 0.6).setAngularDamping(d.kind === "torso" ? 2.5 : 3),
      );
      let cd: RAPIER.ColliderDesc;
      if (d.kind === "torso") cd = R.ColliderDesc.capsule(0.2 * s, 0.3 * s).setTranslation(0, -0.47 * s, 0); // thân thấp: y -0.9 → -0.04
      else if (d.kind === "head") cd = R.ColliderDesc.ball(0.45 * s).setTranslation(0, 0.4 * s, 0); // đầu to nằm phía trên cổ
      else if (d.kind === "arm") cd = R.ColliderDesc.capsule(0.12 * s, 0.1 * s);
      else cd = R.ColliderDesc.ball(0.16 * s);
      w.createCollider(cd.setCollisionGroups(memb & ~0).setFriction(0.8).setRestitution(0.2).setDensity(d.kind === "torso" ? 1.5 : 0.6), b);
      this.bodies.push(b);
    }
    // khớp cầu: neo trên thân = (vị trí rest + joint của part) trong hệ torso (cùng hướng root)
    const torso = this.bodies[0];
    for (let i = 1; i < DEFS.length; i++) {
      const d = DEFS[i];
      const a1 = this.rest[i].p.clone().add(new THREE.Vector3(...d.joint)).multiplyScalar(s);
      const a2 = new THREE.Vector3(...d.joint).multiplyScalar(s);
      void NECK_Y;
      w.createImpulseJoint(R.JointData.spherical({ x: a1.x, y: a1.y, z: a1.z }, { x: a2.x, y: a2.y, z: a2.z }), torso, this.bodies[i], true);
    }
    // cú quăng ban đầu: xoay thân theo hướng văng
    const sp = Math.hypot(vel.x, vel.z);
    if (sp > 0.5) torso.setAngvel({ x: THREE.MathUtils.clamp(vel.z * 0.35, -4, 4), y: 0, z: THREE.MathUtils.clamp(-vel.x * 0.35, -4, 4) }, true);
  }

  /** Gọi mỗi frame sau khi thế giới đã step: đọc pose → gán lên mesh (pha trộn theo trọng số). */
  apply() {
    const s = this.root.scale.x;
    this.root.updateWorldMatrix(true, false);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    const rqInv = this.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    const wgt = this.weight;
    for (let i = 0; i < DEFS.length; i++) {
      const o = this.parts[DEFS[i].key];
      const t = this.bodies[i].translation(), r = this.bodies[i].rotation();
      const lp = new THREE.Vector3(t.x, t.y, t.z).applyMatrix4(inv);
      const lq = rqInv.clone().multiply(new THREE.Quaternion(r.x, r.y, r.z, r.w));
      void s;
      o.position.lerp(lp, wgt);
      o.quaternion.slerp(lq, wgt);
    }
  }

  /** Bước điều khiển trước khi step: kéo thân về vị trí server + dời sàn. */
  drive(dt: number) {
    const s = this.root.scale.x;
    const rp = this.root.getWorldPosition(new THREE.Vector3());
    this.floor.setNextKinematicTranslation({ x: rp.x, y: rp.y - 0.95 * s - 0.1, z: rp.z });
    const torso = this.bodies[0];
    const p = torso.translation(), v = torso.linvel(), m = torso.mass();
    torso.resetForces(true);
    const k = 70, c = 12;
    torso.addForce({ x: m * (k * (rp.x - p.x) - c * v.x), y: m * (k * (rp.y - p.y) * 0.5 - c * 0.4 * v.y - GRAVITY), z: m * (k * (rp.z - p.z) - c * v.z) }, true);
    // chốt an toàn: bộ phận nào văng quá xa thân/máy chủ hoặc quá nhanh → kết thúc ragdoll ngay (tránh 'bay lên trời')
    for (const b of this.bodies) {
      const q = b.translation(), lv = b.linvel();
      if (Math.abs(q.x - rp.x) > 3.5 * s || Math.abs(q.z - rp.z) > 3.5 * s || q.y > rp.y + 4 * s || q.y < rp.y - 4 * s || Math.hypot(lv.x, lv.y, lv.z) > 30) { this.ending = true; this.weight = Math.min(this.weight, 0.5); break; }
    }
    this.t += dt;
    if (!this.ending) this.weight = Math.min(1, this.weight + dt / BLEND_IN);
    else { this.weight = Math.max(0, this.weight - dt / BLEND_OUT); if (this.weight <= 0) this.dead = true; }
  }

  dispose() {
    const w = world!;
    for (const b of this.bodies) w.removeRigidBody(b); // khớp bị gỡ theo
    w.removeRigidBody(this.floor);
    slot &= ~(1 << this.group);
  }
}

/** Bước thế giới vật lý chung (cố định 60Hz). */
export function stepRagdolls(dt: number, active: Ragdoll[]) {
  if (!world || !active.length) return;
  acc += Math.min(dt, 0.1);
  let n = 0;
  while (acc >= 1 / 60 && n < 4) {
    for (const r of active) r.drive(1 / 60);
    world.step();
    acc -= 1 / 60; n++;
  }
}
export const ragdollSlotsFree = () => { let c = 0; for (let g = 0; g < RAGDOLL_MAX; g++) if (!(slot & (1 << g))) c++; return c; };
(window as any).__rag = { Ragdoll, initRagdoll, stepRagdolls }; // debug: chụp ảnh ragdoll
