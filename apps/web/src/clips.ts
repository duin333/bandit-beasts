// Phát clip UAL đã retarget (scripts/extract-clips.py) lên 6 bộ phận thú: xoay delta cho thân/đầu/tay, vị trí delta cho chân, độ nhô thân.
import * as THREE from "three";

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
