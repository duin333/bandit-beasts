import * as THREE from "three";
import { POWER_PAD_RESPAWN, POWER_WEAPONS, type PlayerSnap, type PowerWeaponKind, type Snapshot } from "@bb/shared";
import { disposeTree, makeChaosVisual, type AnimalView } from "./scene-kit";
import { settings } from "../state/settings";
import { sfx } from "./audio";
import type { Vfx } from "./vfx";

export const POWER_COLORS: Record<PowerWeaponKind, string> = { rocket: "#ff9550", hot_potato: "#fd525d", blower: "#57d9ed" };
type PadView = { group: THREE.Group; pickup: THREE.Group; ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> };
type ShotView = { group: THREE.Group; nextTrail: number };
type ActorView = { weapon?: THREE.Group; kind?: PowerWeaponKind; bomb?: THREE.Group; bombBucket: number };
const yAxis = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();
const warningIntervals = [2, 1.55, 1.17, 0.85, 0.58, 0.37, 0.19];

export function chaosPlaceholder(color: string, x: number, y: number, z: number) {
  return new THREE.Mesh(new THREE.BoxGeometry(x, y, z), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
}

function weaponVisual(kind: PowerWeaponKind) {
  return makeChaosVisual(kind, () => chaosPlaceholder(POWER_COLORS[kind], 0.36, 0.34, kind === "hot_potato" ? 0.36 : 1));
}

/** Transient effects use the match clock so a paused/replayed snapshot keeps its timer. */
export class ChaosVisuals {
  private pads = new Map<number, PadView>();
  private shots = new Map<number, ShotView>();
  private actors = new WeakMap<AnimalView, ActorView>();
  private aimGroup: THREE.Group;
  private aimDots: THREE.Mesh[] = [];
  private aimRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

  constructor(private scene: THREE.Scene, private vfx: Vfx) {
    this.aimGroup = new THREE.Group();
    this.aimGroup.visible = false;
    const dotGeo = new THREE.SphereGeometry(0.085, 8, 6);
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.85, depthWrite: false }));
      this.aimDots.push(m);
      this.aimGroup.add(m);
    }
    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 32),
      new THREE.MeshBasicMaterial({ color: 0xff5252, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimGroup.add(this.aimRing);
    this.scene.add(this.aimGroup);
  }

  /** Vẽ tâm ngắm 3D cho mọi vũ khí (Rocket, Quạt gió, Bom parabol kiểu PUBG Mobile, Vũ khí cận chiến) */
  drawAimGuide(
    origin: [number, number, number] | null,
    yaw: number,
    pitch: number,
    kind: PowerWeaponKind | undefined,
    floorAt: (x: number, z: number, nearY: number) => number | null,
    hasMelee = false,
  ) {
    if (!origin || (!kind && !hasMelee)) {
      this.aimGroup.visible = false;
      return;
    }
    this.aimGroup.visible = true;
    const rawPitch = Math.max(-0.85, Math.min(1.25, pitch));
    const sx = origin[0], sy = origin[1] + 0.42, sz = origin[2];

    if (!kind && hasMelee) {
      // Vòng tầm đánh cận chiến phía trước mặt
      for (const dot of this.aimDots) dot.visible = false;
      const dx = Math.sin(yaw), dz = Math.cos(yaw);
      const hx = sx + dx * 2.2, hz = sz + dz * 2.2;
      const fl = floorAt(hx, hz, sy);
      this.aimRing.material.color.setHex(0xffd23f);
      this.aimRing.position.set(hx, (fl ?? (origin[1] - 0.5)) + 0.06, hz);
      this.aimRing.rotation.set(-Math.PI / 2, 0, 0);
      this.aimRing.scale.setScalar(0.85);
      return;
    }

    const color = kind === "rocket" ? 0xff9550 : kind === "blower" ? 0x57d9ed : 0xff4d6d;
    this.aimRing.material.color.setHex(color);

    if (kind === "rocket" || kind === "blower") {
      const maxDist = kind === "rocket" ? 18 : 9;
      const cp = Math.cos(rawPitch);
      const dx = Math.sin(yaw) * cp, dy = -Math.sin(rawPitch), dz = Math.cos(yaw) * cp;
      let hitDist = maxDist;
      for (let d = 0.8; d <= maxDist; d += 0.6) {
        const px = sx + dx * d, py = sy + dy * d, pz = sz + dz * d;
        const fl = floorAt(px, pz, py);
        if (fl !== null && py <= fl + 0.15) { hitDist = d; break; }
      }
      const n = this.aimDots.length;
      for (let i = 0; i < n; i++) {
        const t = ((i + 1) / n) * hitDist;
        const dot = this.aimDots[i];
        dot.visible = true;
        dot.position.set(sx + dx * t, sy + dy * t, sz + dz * t);
        (dot.material as THREE.MeshBasicMaterial).color.setHex(color);
      }
      const hx = sx + dx * hitDist, hy = sy + dy * hitDist, hz = sz + dz * hitDist;
      const fl = floorAt(hx, hz, hy);
      this.aimRing.position.set(hx, (fl ?? hy) + 0.06, hz);
      this.aimRing.rotation.set(-Math.PI / 2, 0, 0);
      this.aimRing.scale.setScalar(kind === "blower" ? 1.15 : 1.0);
      return;
    }

    // PUBG Mobile parabolic trajectory arc: p(t) = p0 + v0*t + 0.5*g*t^2 (g = -22)
    const speed = POWER_WEAPONS.hot_potato.speed;
    const elev = Math.max(0.25, Math.min(0.95, 0.52 - rawPitch * 0.45));
    const ce = Math.cos(elev);
    const vx = Math.sin(yaw) * ce * speed, vy = Math.sin(elev) * speed, vz = Math.cos(yaw) * ce * speed;
    let landT = 1.6;
    let lx = sx, ly = sy, lz = sz;
    for (let t = 0.04; t <= 2.4; t += 0.04) {
      const px = sx + vx * t;
      const py = sy + vy * t - 11 * t * t;
      const pz = sz + vz * t;
      const fl = floorAt(px, pz, py);
      lx = px; ly = py; lz = pz; landT = t;
      if (fl !== null && py <= fl + 0.1) { ly = fl + 0.06; break; }
      if (py < -6) break;
    }
    const n = this.aimDots.length;
    for (let i = 0; i < n; i++) {
      const t = ((i + 1) / (n + 1)) * landT;
      const dot = this.aimDots[i];
      dot.visible = true;
      dot.position.set(sx + vx * t, sy + vy * t - 11 * t * t, sz + vz * t);
      (dot.material as THREE.MeshBasicMaterial).color.setHex(color);
    }
    this.aimRing.position.set(lx, ly, lz);
    this.aimRing.rotation.set(-Math.PI / 2, 0, 0);
    this.aimRing.scale.setScalar(1.35);
  }

  reset() {
    this.aimGroup.visible = false;
    for (const { group } of this.pads.values()) this.remove(group);
    for (const { group } of this.shots.values()) this.remove(group);
    this.pads.clear();
    this.shots.clear();
    this.actors = new WeakMap();
  }

  removeActor(v: AnimalView) {
    const actor = this.actors.get(v);
    if (!actor) return;
    if (actor.weapon) this.remove(actor.weapon);
    if (actor.bomb) this.remove(actor.bomb);
    this.actors.delete(v);
  }

  private remove(group: THREE.Group) {
    group.removeFromParent();
    disposeTree(group);
  }

  actor(v: AnimalView, p: PlayerSnap, snapshotTime: number, serverTime: number, audible: boolean) {
    let view = this.actors.get(v);
    if (!view) {
      if (!p.pw && p.bombT === undefined) return;
      view = { bombBucket: 0 };
      this.actors.set(v, view);
    }
    if (view.kind !== p.pw?.kind) {
      if (view.weapon) this.remove(view.weapon);
      view.kind = p.pw?.kind;
      view.weapon = view.kind ? weaponVisual(view.kind) : undefined;
      if (view.weapon) {
        view.weapon.position.y = 0.39;
        v.fish.add(view.weapon);
      }
    }
    if (p.bombT === undefined || p.dead) {
      if (view.bomb) { this.remove(view.bomb); view.bomb = undefined; }
      view.bombBucket = 0;
      return;
    }
    if (!view.bomb) {
      view.bomb = makeChaosVisual("hot_potato", () => chaosPlaceholder("#fd525d", 0.45, 0.45, 0.45), true);
      view.bomb.position.y = 1.65;
      v.root.add(view.bomb);
    }
    const left = Math.max(0, p.bombT - Math.max(0, serverTime - snapshotTime));
    const warning = warningIntervals.filter(threshold => left <= threshold).length;
    if (audible && warning > view.bombBucket && left > 0.01) sfx.bombBeep(0.9, warning * 0.13);
    view.bombBucket = warning;
    const pulse = warning && !settings.reduceMotion ? 0.5 + Math.sin(serverTime * (10 + warning * 5)) * 0.5 : 0.55;
    view.bomb.scale.setScalar(1 + pulse * 0.17);
    view.bomb.traverse(child => {
      const material = (child as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (material?.emissive && !material.userData.shared) {
        material.emissive.set("#fa202c");
        material.emissiveIntensity = pulse * (warning ? 1.2 : 0.35);
      }
    });
  }

  draw(before: Snapshot, snapshot: Snapshot, blend: number, time: number) {
    const seenPads = new Set<number>();
    for (const pad of snapshot.powerPads ?? []) {
      seenPads.add(pad.id);
      let view = this.pads.get(pad.id);
      if (!view) {
        const group = makeChaosVisual("power-pad", () => chaosPlaceholder("#527b98", 1.3, 0.18, 1.3));
        group.position.set(...pad.p);
        const pickup = weaponVisual(pad.kind);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.14, 40),
          new THREE.MeshBasicMaterial({ color: POWER_COLORS[pad.kind], side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2;
        ring.rotation.z = Math.PI / 2;
        ring.position.y = 0.045;
        group.add(pickup, ring);
        this.scene.add(group);
        this.pads.set(pad.id, view = { group, pickup, ring });
      }
      const ready = pad.readyIn <= 0;
      view.pickup.visible = ready;
      view.pickup.position.y = 0.85 + (settings.reduceMotion ? 0 : Math.sin(time * 3 + pad.id) * 0.12);
      view.pickup.rotation.y = settings.reduceMotion ? 0 : time * 1.45;
      view.ring.geometry.setDrawRange(0, ready ? 240 : Math.round(40 * (1 - pad.readyIn / POWER_PAD_RESPAWN)) * 6);
      view.ring.material.opacity = ready ? 0.85 : 0.6;
    }
    for (const [id, view] of this.pads) if (!seenPads.has(id)) { this.remove(view.group); this.pads.delete(id); }

    const seenShots = new Set<number>();
    for (const shot of snapshot.projectiles ?? []) {
      seenShots.add(shot.id);
      let view = this.shots.get(shot.id);
      if (!view) {
        const key = shot.kind === "rocket" ? "rocket-projectile" : shot.kind;
        const group = makeChaosVisual(key, () => chaosPlaceholder(POWER_COLORS[shot.kind], 0.22, 0.5, 0.22));
        this.scene.add(group);
        this.shots.set(shot.id, view = { group, nextTrail: time });
      }
      const previous = before.projectiles?.find(p => p.id === shot.id);
      const p = view.group.position;
      p.set(...shot.p);
      if (previous) p.set(
        THREE.MathUtils.lerp(previous.p[0], p.x, blend),
        THREE.MathUtils.lerp(previous.p[1], p.y, blend),
        THREE.MathUtils.lerp(previous.p[2], p.z, blend),
      );
      aim.set(...shot.v);
      if (shot.kind === "rocket" && aim.lengthSq() > 0.01) {
        view.group.quaternion.setFromUnitVectors(yAxis, aim.normalize());
        if (time >= view.nextTrail) {
          view.nextTrail = time + (settings.reduceMotion ? 0.13 : 0.045);
          const at: [number, number, number] = [p.x - aim.x * 0.28, p.y - aim.y * 0.28, p.z - aim.z * 0.28];
          this.vfx.emitSprite(at, "smoke", "#9e92a5", 1, 0.5, { life: 0.4, size: 0.65, up: 0.4, grav: 0 });
          this.vfx.emitSprite(at, "flame", "#ff954f", 1, 0.2, { life: 0.18, size: 0.35, up: 0, grav: 0 });
        }
      } else if (aim.lengthSq() > 0.01 && !settings.reduceMotion) view.group.rotation.x = time * 9;
    }
    for (const [id, shot] of this.shots) if (!seenShots.has(id)) { this.remove(shot.group); this.shots.delete(id); }
  }
}
