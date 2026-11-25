// Chỉnh sửa bộ phận thú: public/assets/animals/rig.json do trang editor.html ghi.
// Mỗi bộ phận có phép biến đổi (vị trí, xoay Euler XYZ rad, scale; scale âm = lật gương) áp lên lưới trong hệ toạ độ của nút khớp.
import * as THREE from "three";

export interface PartXf { p: [number, number, number]; r: [number, number, number]; s: [number, number, number] }
export type RigData = Record<string, Record<string, PartXf>>;

export let rig: RigData = {};
export async function loadRig(): Promise<void> {
  try {
    const r = await fetch(`/assets/animals/rig.json?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) rig = (await r.json()) as RigData;
  } catch { /* không có rig.json → dùng mặc định */ }
}

export const IDENT: PartXf = { p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] };
export const isIdent = (t: PartXf | undefined) => !t || (t.p.every((x) => Math.abs(x) < 1e-5) && t.r.every((x) => Math.abs(x) < 1e-5) && t.s.every((x) => Math.abs(x - 1) < 1e-5));
export const xfMatrix = (t: PartXf) => new THREE.Matrix4().compose(new THREE.Vector3(...t.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.r[0], t.r[1], t.r[2], "XYZ")), new THREE.Vector3(...t.s));

/** Áp phép biến đổi vào lưới (vị trí + pháp tuyến); lật gương thì đảo chiều mặt để không bị cull ngược */
export function bakeGeometry(g: THREE.BufferGeometry, t: PartXf) {
  if (isIdent(t)) return;
  const m = xfMatrix(t);
  g.applyMatrix4(m);
  if (m.determinant() < 0 && g.index) {
    const a = g.index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < a.length; i += 3) { const x = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = x; }
    g.index.needsUpdate = true;
  }
  g.computeBoundingSphere();
}
