// Chỉnh animation từng thú (public/assets/animals/anim.json do editor.html ghi). Áp lúc chạy lên bản thú có xương (public/models/<id>.glb):
//  • rot: hệ số biên độ xoay của hips / spine / head / arm (0 = đứng yên, 1 = nguyên bản UAL, >1 = mạnh hơn)
//  • foot, root: biên độ bước chân / độ nhún thân
//  • pivot: dời điểm khớp (hips, spine, head, shoulder) mà không làm lưới đổi dạng lúc nghỉ → chỉnh chỗ xoay để hết hở khi tay/đầu xoay
import * as THREE from "three";

export type RotKey = "hips" | "spine" | "head" | "arm";
/** Chỉnh riêng từng clip: ghi đè hệ số (nếu có) + xoay cộng thêm (độ, XYZ) để sửa lệch của riêng clip đó */
export type Chan = RotKey | "body" | "foot";   // 4 kênh xoay (độ) + 2 kênh dịch vị trí (thân = hips, chân = cả 2 bàn chân; x đối xứng)
export interface Key { t: number; v: [number, number, number] }  // t = 0..1 theo độ dài clip
export interface ClipTune { rot?: Partial<Record<RotKey, number>>; foot?: number; root?: number; off?: Partial<Record<RotKey, [number, number, number]>>; pos?: Partial<Record<"body" | "foot", [number, number, number]>>; keys?: Partial<Record<Chan, Key[]>> }
/** Giá trị chỉnh tay của 1 kênh tại thời điểm u (0..1): có key → nội suy tuyến tính (kẹp 2 đầu), không thì giá trị tĩnh */
export function chanAt(ct: ClipTune | undefined, ch: Chan, u: number): [number, number, number] {
  const ks = ct?.keys?.[ch];
  if (ks && ks.length) {
    if (u <= ks[0].t) return [...ks[0].v];
    for (let i = 1; i < ks.length; i++) if (u <= ks[i].t) { const a = ks[i - 1], b = ks[i], f = (u - a.t) / Math.max(1e-6, b.t - a.t); return [a.v[0] + (b.v[0] - a.v[0]) * f, a.v[1] + (b.v[1] - a.v[1]) * f, a.v[2] + (b.v[2] - a.v[2]) * f]; }
    return [...ks[ks.length - 1].v];
  }
  const st = ch === "body" || ch === "foot" ? ct?.pos?.[ch] : ct?.off?.[ch];
  return st ? [...st] : [0, 0, 0];
}
export interface AnimTune { rot: Record<RotKey, number>; foot: number; root: number; pivot: Partial<Record<PivotKey, [number, number, number]>>; clip?: Record<string, ClipTune> }
export type PivotKey = "hips" | "spine" | "head" | "shoulder" | "foot";
export type AnimTuneData = Record<string, AnimTune>;
export const DEFAULT_TUNE = (): AnimTune => ({ rot: { hips: 1, spine: 1, head: 1, arm: 1 }, foot: 1, root: 1, pivot: {}, clip: {} });
export const isDefaultClip = (c: ClipTune | undefined) => !c || (Object.keys(c.rot ?? {}).length === 0 && c.foot === undefined && c.root === undefined && Object.values(c.off ?? {}).every((o) => !o || o.every((x) => Math.abs(x) < 1e-3)) && Object.values(c.pos ?? {}).every((o) => !o || o.every((x) => Math.abs(x) < 1e-4)) && Object.values(c.keys ?? {}).every((k) => !k || k.length === 0));
export const isDefaultTune = (t: AnimTune | undefined) => !t || (Object.values(t.rot).every((v) => Math.abs(v - 1) < 1e-4) && Math.abs(t.foot - 1) < 1e-4 && Math.abs(t.root - 1) < 1e-4 && Object.values(t.pivot).every((p) => !p || p.every((x) => Math.abs(x) < 1e-5)) && Object.values(t.clip ?? {}).every(isDefaultClip));

export let animTune: AnimTuneData = {};
export async function loadAnimTune() {
  try { const r = await fetch(`/assets/animals/anim.json?t=${Date.now()}`, { cache: "no-store" }); if (r.ok) animTune = (await r.json()) as AnimTuneData; } catch { /* không có → mặc định */ }
}
export const setAnimTune = (d: AnimTuneData) => { animTune = d; };

const ROT_KEY: Record<string, keyof AnimTune["rot"]> = { hips: "hips", spine: "spine", head: "head", shoulderR: "arm", shoulderL: "arm" };
const pivotOf = (t: AnimTune, bone: string): THREE.Vector3 => {
  const key: PivotKey | null = bone === "hips" ? "hips" : bone === "spine" ? "spine" : bone === "head" ? "head" : bone.startsWith("shoulder") ? "shoulder" : bone.startsWith("foot") ? "foot" : null;
  const p = key ? t.pivot[key] : undefined;
  if (!p) return new THREE.Vector3();
  return new THREE.Vector3(bone === "shoulderL" || bone === "footL" ? -p[0] : p[0], p[1], p[2]);
};
/** Clip đã chỉnh: biên độ xoay theo xương, biên độ chân/nhún, bù vị trí khi dời khớp, rồi (nếu có) ghi đè riêng của từng clip. Trả bản sao, không đụng clip gốc. */
export function tuneClips(clips: THREE.AnimationClip[], t: AnimTune | undefined, rest: Record<string, THREE.Vector3>): THREE.AnimationClip[] {
  if (isDefaultTune(t)) return clips;
  const tt = t!;
  const q = new THREE.Quaternion(), id = new THREE.Quaternion(), oq = new THREE.Quaternion(), e = new THREE.Euler();
  return clips.map((c) => {
    const ct = tt.clip?.[c.name];
    const out = c.clone();
    for (const tr of out.tracks) {
      const [bone, prop] = tr.name.split(".");
      const dur = Math.max(1e-6, c.duration), times = tr.times;
      if (prop === "quaternion") {
        const k = ROT_KEY[bone]; if (!k) continue;
        const s = ct?.rot?.[k] ?? tt.rot[k];
        const hasOff = !!ct && (!!ct.keys?.[k]?.length || !!ct.off?.[k]?.some((x) => Math.abs(x) > 1e-3));
        if (Math.abs(s - 1) < 1e-4 && !hasOff) continue;
        const L = bone === "shoulderL";
        const v = tr.values;
        for (let i = 0; i < times.length; i++) {
          q.set(v[4 * i], v[4 * i + 1], v[4 * i + 2], v[4 * i + 3]); q.copy(id).slerp(q, s);
          if (hasOff) { const o = chanAt(ct, k, times[i] / dur); e.set(THREE.MathUtils.degToRad(o[0]), THREE.MathUtils.degToRad(L ? -o[1] : o[1]), THREE.MathUtils.degToRad(L ? -o[2] : o[2]), "XYZ"); oq.setFromEuler(e); q.premultiply(oq); }
          v[4 * i] = q.x; v[4 * i + 1] = q.y; v[4 * i + 2] = q.z; v[4 * i + 3] = q.w;
        }
      } else if (prop === "position") {
        const r = rest[bone]; if (!r) continue;
        const isHips = bone === "hips", isFoot = bone.startsWith("foot");
        if (!isHips && !isFoot) continue;
        const s = isHips ? (ct?.root ?? tt.root) : (ct?.foot ?? tt.foot);
        const d = isHips ? pivotOf(tt, "hips") : pivotOf(tt, bone).sub(pivotOf(tt, "hips"));
        const chn: "body" | "foot" = isHips ? "body" : "foot", sx = bone === "footL" ? -1 : 1;
        const v = tr.values;
        for (let i = 0; i < times.length; i++) {
          const o = chanAt(ct, chn, times[i] / dur);
          v[3 * i] = r.x + (v[3 * i] - r.x) * s + d.x + o[0] * sx; v[3 * i + 1] = r.y + (v[3 * i + 1] - r.y) * s + d.y + o[1]; v[3 * i + 2] = r.z + (v[3 * i + 2] - r.z) * s + d.z + o[2];
        }
      }
    }
    return out;
  });
}

/** Vị trí nghỉ gốc (cục bộ) của các xương — lấy trước khi dời khớp */
export function restPositions(obj: THREE.Object3D): Record<string, THREE.Vector3> {
  const r: Record<string, THREE.Vector3> = {};
  obj.traverse((o) => { if ((o as THREE.Bone).isBone) r[o.name] = o.position.clone(); });
  return r;
}

/** Dời khớp: dời xương, bù ngược cho con để chúng đứng yên, rồi tính lại ma trận bind → lưới giữ nguyên lúc nghỉ, chỉ đổi tâm xoay. */
export function tuneSkeleton(obj: THREE.Object3D, t: AnimTune | undefined) {
  if (!t || Object.values(t.pivot).every((p) => !p || p.every((x) => Math.abs(x) < 1e-5))) return;
  obj.updateMatrixWorld(true);
  obj.traverse((o) => {
    if (!(o as THREE.Bone).isBone) return;
    const d = pivotOf(t, o.name);
    if (d.lengthSq() === 0) return;
    o.position.add(d);
    for (const c of o.children) if ((c as THREE.Bone).isBone) c.position.sub(d);
  });
  obj.updateMatrixWorld(true);
  obj.traverse(o => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    m.skeleton.boneInverses = [...m.skeleton.boneInverses];
    m.skeleton.calculateInverses();
  });
}
