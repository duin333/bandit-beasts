// Active Ragdoll Rapier phía client (C4): khi thú bị choáng, các bộ phận (thân, đầu, 2 tay, 2 chân) thành rigid body nối khớp cầu
// có PD angular motor + torque clamp theo khối lượng, giảm drive khi ngã, và chọn đứng dậy theo hướng nằm ngửa/sấp.
// CHỈ để nhìn — vị trí gameplay vẫn do server quyết định; nếu solver outlier vượt ngưỡng sẽ bật `outlierFallback` để chuyển
// sang pose choáng thủ tục (`daze-anim.ts`), không bao giờ tự đứng dậy khi server vẫn khóa input.
import * as THREE from "three";
import type RAPIER from "@dimforge/rapier3d-compat";
import { isMobilePlatform } from "../state/settings";

/** R7: Rapier WASM (~2MB) chỉ tải khi cần (lười), không chặn lúc vào game */
let R!: typeof RAPIER;

export const RAGDOLL_MAX = 8; // tối đa 8 ragdoll cùng lúc (mỗi cái một bit nhóm va chạm); hết chỗ → fallback daze-anim
const GRAVITY = -22;
const BLEND_IN = 0.08, BLEND_OUT = 0.38;

export interface RagParts {
  torso: THREE.Object3D;
  head: THREE.Object3D;
  armR: THREE.Object3D;
  armL: THREE.Object3D;
  footR: THREE.Object3D;
  footL: THREE.Object3D;
}
interface PartDef {
  key: keyof RagParts;
  kind: "torso" | "head" | "arm" | "foot";
  joint: [number, number, number];
  /** Max PD angular torque per kg of part mass (prevents limb explosion). */
  maxTorquePerKg: number;
  /** Base PD stiffness when driveGain = 1. */
  kp: number;
  /** Base PD damping when driveGain = 1. */
  kd: number;
}
const DEFS: PartDef[] = [
  { key: "torso", kind: "torso", joint: [0, 0, 0], maxTorquePerKg: 26, kp: 32, kd: 5.5 },
  { key: "head", kind: "head", joint: [0, 0, 0], maxTorquePerKg: 18, kp: 24, kd: 4.0 },
  { key: "armR", kind: "arm", joint: [0, 0.16, 0], maxTorquePerKg: 14, kp: 18, kd: 3.2 },
  { key: "armL", kind: "arm", joint: [0, 0.16, 0], maxTorquePerKg: 14, kp: 18, kd: 3.2 },
  { key: "footR", kind: "foot", joint: [0, 0.2, 0], maxTorquePerKg: 16, kp: 20, kd: 3.5 },
  { key: "footL", kind: "foot", joint: [0, 0.2, 0], maxTorquePerKg: 16, kp: 20, kd: 3.5 },
];

let ready = false;
let world: RAPIER.World | null = null;
let slot = 0; // bitmask các nhóm đang dùng
let acc = 0;
let outlierCount = 0;

export async function initRagdoll() {
  if (ready || isMobilePlatform) return;
  R = (await import("@dimforge/rapier3d-compat")).default;
  await R.init();
  world = new R.World({ x: 0, y: GRAVITY, z: 0 });
  world.timestep = 1 / 60;
  ready = true;
}
export const ragdollReady = () => ready;
export const ragdollOutlierCount = () => outlierCount;

const _qCur = new THREE.Quaternion();
const _qTgt = new THREE.Quaternion();
const _qErr = new THREE.Quaternion();
const _vFront = new THREE.Vector3();
const _rp = new THREE.Vector3();
const _rq = new THREE.Quaternion();
const _rqInv = new THREE.Quaternion();
const _invMat = new THREE.Matrix4();
const _lp = new THREE.Vector3();
const _lq = new THREE.Quaternion();

export class Ragdoll {
  bodies: RAPIER.RigidBody[] = [];
  floor!: RAPIER.RigidBody;
  group = 0;
  rest: { p: THREE.Vector3; q: THREE.Quaternion }[] = [];
  parts: RagParts;
  weight = 0;
  ending = false;
  /** True when solver hit an outlier; hands off to procedural down-pose instead of standing up. */
  outlierFallback = false;
  /** Active PD drive gain (0..1): 0.35 on impact, 0.10-0.15 while down, ramping to 1.0 on get-up. */
  driveGain = 0.25;
  t = 0;
  dead = false;
  private root: THREE.Object3D;

  constructor(root: THREE.Object3D, parts: RagParts, vel: THREE.Vector3) {
    this.root = root;
    this.parts = parts;
    const w = world!;
    let g = 0;
    while (g < RAGDOLL_MAX && (slot & (1 << g))) g++;
    this.group = g;
    slot |= 1 << g;
    const bit = 1 << g;
    const memb = (bit << 16) | bit; // ragdoll ↔ sàn riêng cùng bit; các ragdoll khác không va nhau
    const s = root.scale.x;
    root.updateWorldMatrix(true, false);
    const rq = root.getWorldQuaternion(new THREE.Quaternion());
    const rp = root.getWorldPosition(new THREE.Vector3());
    // Sàn kinematic ngay dưới chân (cập nhật mỗi frame theo server)
    this.floor = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(rp.x, rp.y - 0.95 * s - 0.1, rp.z));
    w.createCollider(R.ColliderDesc.cuboid(2.5, 0.1, 2.5).setCollisionGroups(memb).setFriction(0.9), this.floor);
    for (const d of DEFS) {
      const o = parts[d.key];
      const restP = o.position.clone(), restQ = o.quaternion.clone();
      this.rest.push({ p: restP, q: restQ });
      const wp = restP.clone().multiplyScalar(s).applyQuaternion(rq).add(rp);
      const wq = rq.clone().multiply(restQ);
      const b = w.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(wp.x, wp.y, wp.z)
          .setRotation({ x: wq.x, y: wq.y, z: wq.z, w: wq.w })
          .setLinvel(vel.x, vel.y, vel.z)
          .setLinearDamping(d.kind === "torso" ? 1.2 : 0.7)
          .setAngularDamping(d.kind === "torso" ? 2.4 : 2.8),
      );
      let cd: RAPIER.ColliderDesc;
      if (d.kind === "torso") cd = R.ColliderDesc.capsule(0.2 * s, 0.3 * s).setTranslation(0, -0.47 * s, 0);
      else if (d.kind === "head") cd = R.ColliderDesc.ball(0.45 * s).setTranslation(0, 0.4 * s, 0);
      else if (d.kind === "arm") cd = R.ColliderDesc.capsule(0.12 * s, 0.1 * s);
      else cd = R.ColliderDesc.ball(0.16 * s);
      w.createCollider(cd.setCollisionGroups(memb).setFriction(0.8).setRestitution(0.18).setDensity(d.kind === "torso" ? 1.5 : 0.6), b);
      this.bodies.push(b);
    }
    const torso = this.bodies[0];
    for (let i = 1; i < DEFS.length; i++) {
      const d = DEFS[i];
      const a1 = this.rest[i].p.clone().add(new THREE.Vector3(...d.joint)).multiplyScalar(s);
      const a2 = new THREE.Vector3(...d.joint).multiplyScalar(s);
      w.createImpulseJoint(R.JointData.spherical({ x: a1.x, y: a1.y, z: a1.z }, { x: a2.x, y: a2.y, z: a2.z }), torso, this.bodies[i], true);
    }
    // Cú quăng ban đầu theo hướng lực tác động
    const sp = Math.hypot(vel.x, vel.z);
    if (sp > 0.4) {
      torso.setAngvel({
        x: THREE.MathUtils.clamp(vel.z * 0.42, -5.5, 5.5),
        y: THREE.MathUtils.clamp((vel.x - vel.z) * 0.12, -2, 2),
        z: THREE.MathUtils.clamp(-vel.x * 0.42, -5.5, 5.5),
      }, true);
    } else {
      torso.setAngvel({ x: -2.2, y: 0.3, z: 0.5 }, true);
    }
  }

  /** Dot product of torso local +Z (front) with world +Y: >= 0 means lying face-up, < 0 means face-down. */
  torsoFrontDotUp(): number {
    const r = this.bodies[0].rotation();
    _qCur.set(r.x, r.y, r.z, r.w);
    _vFront.set(0, 0, 1).applyQuaternion(_qCur);
    return _vFront.y;
  }

  /** Gọi mỗi frame sau khi thế giới đã step: đọc pose → gán lên mesh (pha trộn theo trọng số). */
  apply() {
    this.root.updateWorldMatrix(true, false);
    _invMat.copy(this.root.matrixWorld).invert();
    this.root.getWorldQuaternion(_rqInv).invert();
    const wgt = this.weight;
    for (let i = 0; i < DEFS.length; i++) {
      const o = this.parts[DEFS[i].key];
      const t = this.bodies[i].translation(), r = this.bodies[i].rotation();
      _lp.set(t.x, t.y, t.z).applyMatrix4(_invMat);
      _lq.set(r.x, r.y, r.z, r.w).premultiply(_rqInv);
      o.position.lerp(_lp, wgt);
      o.quaternion.slerp(_lq, wgt);
    }
  }

  /** Bước điều khiển trước khi step: kéo thân về vị trí server + active PD angular torque + chốt an toàn outlier. */
  drive(dt: number) {
    const s = this.root.scale.x;
    this.root.getWorldPosition(_rp);
    this.root.getWorldQuaternion(_rq);
    this.floor.setNextKinematicTranslation({ x: _rp.x, y: _rp.y - 0.95 * s - 0.1, z: _rp.z });
    const torso = this.bodies[0];
    const p = torso.translation(), v = torso.linvel(), m = torso.mass();
    torso.resetForces(true);
    const k = 70, c = 12;
    torso.addForce({
      x: m * (k * (_rp.x - p.x) - c * v.x),
      y: m * (k * (_rp.y - p.y) * 0.5 - c * 0.4 * v.y - GRAVITY),
      z: m * (k * (_rp.z - p.z) - c * v.z),
    }, true);

    // Active PD angular motor + living micro-twitch when down so head/limbs never freeze dead
    const gain = THREE.MathUtils.clamp(this.driveGain, 0, 1);
    for (let i = 0; i < DEFS.length; i++) {
      const d = DEFS[i];
      const b = this.bodies[i];
      b.resetTorques(true);
      const bm = b.mass();
      const r = b.rotation();
      const av = b.angvel();
      _qCur.set(r.x, r.y, r.z, r.w);
      _qTgt.copy(_rq).multiply(this.rest[i].q);
      // Shortest-arc quaternion error: qErr = qTgt * qCur^-1
      _qErr.copy(_qCur).invert().premultiply(_qTgt);
      if (_qErr.w < 0) _qErr.set(-_qErr.x, -_qErr.y, -_qErr.z, -_qErr.w);
      const kp = d.kp * gain;
      const kd = d.kd * (0.35 + 0.65 * gain);
      // Subtle twitch torque on head & arms while down
      const twitch = !this.ending && d.kind !== "torso" ? Math.sin(this.t * (4.2 + i * 1.1)) * 0.65 * bm : 0;
      const maxT = d.maxTorquePerKg * bm;
      const tx = THREE.MathUtils.clamp(2 * _qErr.x * kp * bm - av.x * kd * bm + twitch, -maxT, maxT);
      const ty = THREE.MathUtils.clamp(2 * _qErr.y * kp * bm - av.y * kd * bm, -maxT, maxT);
      const tz = THREE.MathUtils.clamp(2 * _qErr.z * kp * bm - av.z * kd * bm - twitch * 0.6, -maxT, maxT);
      b.addTorque({ x: tx, y: ty, z: tz }, true);
    }

    // Chốt an toàn outlier: không tự đứng dậy khi còn choáng — đánh dấu outlierFallback để daze-anim tiếp quản
    for (const b of this.bodies) {
      const q = b.translation(), lv = b.linvel();
      if (
        !Number.isFinite(q.x) || !Number.isFinite(q.y) || !Number.isFinite(q.z) ||
        Math.abs(q.x - _rp.x) > 3.5 * s || Math.abs(q.z - _rp.z) > 3.5 * s ||
        q.y > _rp.y + 4 * s || q.y < _rp.y - 4 * s ||
        Math.hypot(lv.x, lv.y, lv.z) > 30
      ) {
        if (!this.outlierFallback) {
          this.outlierFallback = true;
          outlierCount++;
        }
        this.ending = true;
        this.weight = Math.min(this.weight, 0.35);
        break;
      }
    }
    this.t += dt;
    if (!this.ending) this.weight = Math.min(1, this.weight + dt / BLEND_IN);
    else {
      this.weight = Math.max(0, this.weight - dt / BLEND_OUT);
      if (this.weight <= 0) this.dead = true;
    }
  }

  dispose() {
    const w = world!;
    for (const b of this.bodies) w.removeRigidBody(b);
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
    acc -= 1 / 60;
    n++;
  }
}
export const ragdollSlotsFree = () => {
  let c = 0;
  for (let g = 0; g < RAGDOLL_MAX; g++) if (!(slot & (1 << g))) c++;
  return c;
};
if (typeof window !== "undefined") {
  (window as any).__rag = { Ragdoll, initRagdoll, stepRagdolls };
}
