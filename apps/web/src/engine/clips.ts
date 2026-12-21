// Phát clip UAL đã retarget (scripts/extract-clips.py) lên 6 bộ phận thú: xoay delta cho thân/đầu/tay, vị trí delta cho chân, độ nhô thân.
import * as THREE from "three";
import type { AttackStyle } from "@bb/shared";

interface RawClip { dur: number; n: number; loop: boolean; torso: number[]; head: number[]; armR: number[]; armL: number[]; footR: number[]; footL: number[]; root: number[] }
export interface ClipPose {
  torso: THREE.Quaternion; head: THREE.Quaternion; armR: THREE.Quaternion; armL: THREE.Quaternion;
  footR: THREE.Vector3; footL: THREE.Vector3; rootY: number; rootZ: number;
}
export type ClipName = "Idle_Loop" | "Walk_Loop" | "Jog_Fwd_Loop" | "Sprint_Loop" | "Jump_Start" | "Jump_Loop" | "Jump_Land" | "Punch_Jab" | "Punch_Cross" | "Hit_Head" | "Hit_Chest" | "Roll" | "Interact" | "Dance_Loop" | "PickUp_Table" | "Death01" | "Push_Loop" | "Swim_Idle_Loop" | "Crouch_Idle_Loop";

let clips: Record<string, RawClip> | null = null;
let fps = 20;
export async function loadClips() {
  const j = await fetch("/assets/animals/clips.json").then((r) => r.json());
  clips = j.clips; fps = j.fps;
}
export const clipsReady = () => clips !== null;
/** Tên mọi clip animation có trong clips.json */
export const clipNames = (): ClipName[] => Object.keys(clips ?? {}) as ClipName[];
export const clipDuration = (n: ClipName) => clips?.[n]?.dur ?? 0;

// Anticipation → impact and smear → recovery with a small overshoot.
export const ATTACK_SECONDS = 0.38;
const beat = [0, 0.2, 0.30, 0.45, 0.72, 1];
const strength = [0, -0.28, 1, 0.88, -0.10, 0];

type AttackPose = {
  spine: readonly [number, number, number]; head: readonly [number, number, number];
  shoulder: readonly [number, number, number]; offhand: readonly [number, number, number];
  advance: number; lift: number; kick: number; smear: string;
};
const attackPose: Record<AttackStyle, AttackPose> = {
  headbutt: { spine: [0.33, 0, 0], head: [0.49, 0, 0], shoulder: [-1.63, 0.18, -0.56], offhand: [-0.32, 0, -0.24], advance: 0.24, lift: 0.03, kick: 0, smear: "head" },
  bite_lunge: { spine: [0.55, -0.22, 0.06], head: [-0.42, 0.25, 0], shoulder: [-1.88, 0.22, -0.68], offhand: [-0.38, -0.2, -0.12], advance: 0.31, lift: 0.06, kick: 0, smear: "head" },
  paw_swipe: { spine: [0.19, -0.49, 0.12], head: [-0.14, 0.29, 0.07], shoulder: [-1.56, 0.17, -0.82], offhand: [-0.54, -0.16, 0.27], advance: 0.12, lift: 0.04, kick: 0, smear: "shoulderR" },
  wing_kick: { spine: [-0.34, 0.36, 0.18], head: [0.18, -0.12, -0.12], shoulder: [-1.28, 0.48, -0.72], offhand: [-0.42, -0.48, -0.89], advance: -0.08, lift: 0.12, kick: 0.28, smear: "footR" },
};

const attackCache = new Map<string, THREE.AnimationClip>();
export function speciesAttackClip(style: AttackStyle, left: boolean) {
  const key = style + (left ? ":L" : ":R");
  const existing = attackCache.get(key);
  if (existing) return existing;
  const pose = attackPose[style], side = left ? -1 : 1;
  const main = left ? "shoulderL" : "shoulderR";
  const foot = left ? "footL" : "footR";
  const smear = pose.smear === "head" ? "head" : pose.smear === "shoulderR" ? main : foot;
  const times = beat.map(t => t * ATTACK_SECONDS);
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  const tracks: THREE.KeyframeTrack[] = [];
  for (const [bone, [x, y, z]] of [["spine", pose.spine], ["head", pose.head], [main, pose.shoulder], [left ? "shoulderR" : "shoulderL", pose.offhand]] as const) {
    tracks.push(new THREE.QuaternionKeyframeTrack(bone + ".quaternion", times, strength.flatMap(w => q.setFromEuler(e.set(w * x, w * y * side, w * z * side)).toArray())));
  }
  tracks.push(new THREE.VectorKeyframeTrack("hips.position", times, strength.flatMap(w => [0, Math.max(0, w) * pose.lift, w * pose.advance])));
  if (pose.kick) tracks.push(new THREE.VectorKeyframeTrack(foot + ".position", times, strength.flatMap(w => [side * w * 0.035, Math.max(0, w) * 0.16, -w * pose.kick])));
  // Open the elbow on the wind-up so the striking paw clears the body silhouette.
  const reach = [0, 0.14, 0.09, 0.06, 0, 0];
  tracks.push(new THREE.VectorKeyframeTrack(main + ".position", times,
    strength.flatMap((w, i) => [-side * reach[i], 0.045 * w, 0.16 * w])));
  const stretch = [0, 0, 0.35, 0.16, 0, 0];
  tracks.push(new THREE.VectorKeyframeTrack(smear + ".scale", times, stretch.flatMap(s => smear === "head" ? [-s * 0.25, 0, s] : [0, s, 0])));
  const clip = new THREE.AnimationClip(key, ATTACK_SECONDS, tracks, THREE.AdditiveAnimationBlendMode);
  attackCache.set(key, clip);
  return clip;
}

export function newPose(): ClipPose {
  return { torso: new THREE.Quaternion(), head: new THREE.Quaternion(), armR: new THREE.Quaternion(), armL: new THREE.Quaternion(), footR: new THREE.Vector3(), footL: new THREE.Vector3(), rootY: 0, rootZ: 0 };
}
const _a = new THREE.Quaternion(), _b = new THREE.Quaternion();
function q(arr: number[], k: number, out: THREE.Quaternion) { return out.set(arr[4 * k], arr[4 * k + 1], arr[4 * k + 2], arr[4 * k + 3]); }

/** Lấy mẫu clip tại thời điểm t (giây); loop thì quấn vòng, không thì kẹp cuối. Trả false nếu chưa có dữ liệu. */
export function sampleClip(name: ClipName, t: number, out: ClipPose): boolean {
  const c = clips?.[name]; if (!c) return false;
  let tt = c.loop ? ((t % c.dur) + c.dur) % c.dur : Math.min(Math.max(t, 0), c.dur);
  const f = tt * fps, k0 = Math.min(c.n - 1, Math.floor(f)), k1 = Math.min(c.n - 1, k0 + 1), u = f - k0;
  for (const key of ["torso", "head", "armR", "armL"] as const) out[key].copy(q(c[key], k0, _a).slerp(q(c[key], k1, _b), u));
  for (const key of ["footR", "footL"] as const) {
    const a = c[key];
    out[key].set(a[3 * k0] + (a[3 * k1] - a[3 * k0]) * u, a[3 * k0 + 1] + (a[3 * k1 + 1] - a[3 * k0 + 1]) * u, a[3 * k0 + 2] + (a[3 * k1 + 2] - a[3 * k0 + 2]) * u);
  }
  out.rootY = c.root[2 * k0] + (c.root[2 * k1] - c.root[2 * k0]) * u;
  out.rootZ = c.root[2 * k0 + 1] + (c.root[2 * k1 + 1] - c.root[2 * k0 + 1]) * u;
  return true;
}
/** Pha trộn b vào a theo w (0..1). */
export function blendPose(a: ClipPose, b: ClipPose, w: number) {
  a.torso.slerp(b.torso, w); a.head.slerp(b.head, w); a.armR.slerp(b.armR, w); a.armL.slerp(b.armL, w);
  a.footR.lerp(b.footR, w); a.footL.lerp(b.footL, w); a.rootY += (b.rootY - a.rootY) * w; a.rootZ += (b.rootZ - a.rootZ) * w;
}
