// Thú dựng khối (fallback khi chưa có GLB). Mỗi bộ phận chuyển động được gộp thành 1 geometry vertex-color
// + 1 viền → khoảng 12 draw call/con thay vì ~50 như trước. Geometry được cache theo (thú, skin), dùng lại cho mọi người chơi.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ANIMALS, SKINS, TEAM_COLORS, type AnimalId, type SkinId } from "@bb/shared";
import { OUTLINE, TOON_VC, outlineGeometry, paint, toon } from "./toon";

export interface AnimalParts {
  torso: THREE.BufferGeometry; torsoO: THREE.BufferGeometry;
  head: THREE.BufferGeometry; headO: THREE.BufferGeometry;
  arm: THREE.BufferGeometry; armO: THREE.BufferGeometry;
  foot: THREE.BufferGeometry; footO: THREE.BufferGeometry;
}

type Part = [THREE.BufferGeometry, string | number, THREE.Matrix4?];
const M = (p: [number, number, number], r: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));

function merge(parts: Part[]): THREE.BufferGeometry {
  const gs = parts.map(([g, c, m]) => {
    let x = g.index ? g.toNonIndexed() : g.clone();
    if (m) x.applyMatrix4(m);
    for (const k of Object.keys(x.attributes)) if (!["position", "normal", "uv"].includes(k)) x.deleteAttribute(k);
    x = paint(x, c);
    g.dispose();
    return x;
  });
  const out = mergeGeometries(gs, false)!;
  gs.forEach((g) => g.dispose());
  out.computeBoundingSphere();
  out.userData.shared = true;
  return out;
}
const shared = (g: THREE.BufferGeometry) => { g.userData.shared = true; return g; };

const cache = new Map<string, AnimalParts>();
const BELLY: Partial<Record<AnimalId, string>> = { tiger: "#b9d98a", pig: "#f9c6d2", panda: "#fff3b0", fox: "#fff1e0" };

export function animalParts(animal: AnimalId, skinId?: SkinId): AnimalParts {
  const key = `${animal}|${skinId ?? ""}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const skin = skinId ? SKINS[skinId] : undefined;
  const col = skin?.body ?? ANIMALS[animal].color;
  const belly = skin?.accent ?? BELLY[animal] ?? "#f6e6cf";

  // Thân (gốc toạ độ = tâm capsule, cao ~1.9m)
  const torsoParts: Part[] = [
    [new THREE.CapsuleGeometry(0.45, 1.0, 5, 12), col],
    [new THREE.SphereGeometry(0.33, 12, 8), belly, M([0, -0.15, 0.27], [0, 0, 0], [1, 1.3, 0.5])],
  ];
  if (animal === "cat") torsoParts.push([new THREE.CapsuleGeometry(0.06, 0.7, 3, 6), col, M([0, -0.5, -0.5], [-0.9, 0, 0])]);
  if (animal === "fox") torsoParts.push([new THREE.CapsuleGeometry(0.16, 0.5, 3, 8), col, M([0, -0.5, -0.55], [-1.1, 0, 0])]);
  if (animal === "tiger") torsoParts.push([new THREE.ConeGeometry(0.22, 0.9, 8), col, M([0, -0.65, -0.55], [-1.9, 0, 0])]);

  // Đầu (gốc = khớp cổ, đặt ở y=0.55 so với thân)
  const eye = "#111111";
  const headParts: Part[] = [
    [new THREE.SphereGeometry(0.07, 8, 6), eye, M([0.16, 0.05, 0.4])],
    [new THREE.SphereGeometry(0.07, 8, 6), eye, M([-0.16, 0.05, 0.4])],
    [new THREE.SphereGeometry(0.025, 6, 4), "#ffffff", M([0.18, 0.08, 0.46])],
    [new THREE.SphereGeometry(0.025, 6, 4), "#ffffff", M([-0.14, 0.08, 0.46])],
  ];
  const sides = [-1, 1];
  switch (animal) {
    case "bear":
      sides.forEach((s) => headParts.push([new THREE.SphereGeometry(0.15, 10, 8), col, M([0.3 * s, 0.38, 0])]));
      headParts.push([new THREE.SphereGeometry(0.12, 10, 8), "#f3d2a8", M([0, -0.08, 0.42])]);
      break;
    case "cat":
      sides.forEach((s) => headParts.push([new THREE.ConeGeometry(0.13, 0.3, 4), col, M([0.25 * s, 0.42, 0])]));
      break;
    case "rabbit":
      sides.forEach((s) => headParts.push([new THREE.CapsuleGeometry(0.08, 0.5, 3, 8), col, M([0.15 * s, 0.6, -0.05], [0, 0, -0.15 * s])]));
      break;
    case "pig":
      headParts.push([new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14), "#e88aa0", M([0, -0.08, 0.45], [Math.PI / 2, 0, 0])]);
      sides.forEach((s) => headParts.push([new THREE.ConeGeometry(0.11, 0.2, 3), col, M([0.26 * s, 0.38, 0.05], [0, 0, -0.5 * s])]));
      break;
    case "bull":
      sides.forEach((s) => headParts.push([new THREE.ConeGeometry(0.07, 0.35, 8), "#8c7b62", M([0.14 * s, 0.48, -0.05], [-0.5, 0, -0.3 * s])]));
      headParts.push([new THREE.ConeGeometry(0.07, 0.2, 6), "#d8d4c8", M([0, -0.32, 0.36], [Math.PI, 0, 0])]);
      break;
    case "fox":
      sides.forEach((s) => headParts.push([new THREE.ConeGeometry(0.14, 0.34, 4), col, M([0.24 * s, 0.44, 0])]));
      headParts.push([new THREE.ConeGeometry(0.14, 0.3, 8), "#fff1e0", M([0, -0.08, 0.5], [Math.PI / 2, 0, 0])]);
      break;
    case "panda":
      headParts.push([new THREE.BoxGeometry(0.34, 0.08, 0.3), "#ff9a2e", M([0, -0.06, 0.52])]);
      headParts.push([new THREE.ConeGeometry(0.05, 0.18, 5), col, M([0, 0.5, 0])]);
      break;
    case "tiger":
      headParts.push([new THREE.BoxGeometry(0.42, 0.18, 0.45), col, M([0, -0.1, 0.5])]);
      sides.forEach((s) => headParts.push([new THREE.SphereGeometry(0.09, 8, 6), col, M([0.16 * s, 0.17, 0.33])]));
      break;
  }
  // khối đầu chính nằm trong capsule thân (phần trên) → không cần sphere riêng; vẽ thêm 1 sphere để có cằm/má tròn
  const torso = merge(torsoParts);
  const head = merge(headParts);
  const arm = merge([[new THREE.CapsuleGeometry(0.12, 0.35, 3, 8), col]]);
  const foot = merge([[new THREE.SphereGeometry(0.16, 10, 8), animal === "tiger" ? "#2f6b37" : "#3a2a20", M([0, 0, 0], [0, 0, 0], [1, 0.6, 1.4])]]);
  const parts: AnimalParts = {
    torso, torsoO: shared(outlineGeometry(torso)),
    head, headO: shared(outlineGeometry(head)),
    arm, armO: shared(outlineGeometry(arm)),
    foot, footO: shared(outlineGeometry(foot)),
  };
  cache.set(key, parts);
  return parts;
}

// Phụ kiện dùng chung mọi con
export const SHARED = {
  scarf: shared(new THREE.TorusGeometry(0.44, 0.09, 6, 16)),
  bag: shared(new THREE.SphereGeometry(0.35, 12, 8)),
  bagO: null as THREE.BufferGeometry | null,
  stars: shared(new THREE.TorusGeometry(0.4, 0.05, 6, 16)),
  ring: shared(new THREE.RingGeometry(0.6, 0.75, 24)),
  fish: shared(new THREE.CapsuleGeometry(0.1, 0.6, 3, 8)),
};
SHARED.bagO = shared(outlineGeometry(SHARED.bag));
export const scarfMat = (team: number) => toon(TEAM_COLORS[team]);
export const STAR_MAT = Object.assign(new THREE.MeshBasicMaterial({ color: 0xffee55 }), { userData: { shared: true } });
export const RING_MAT = Object.assign(new THREE.MeshBasicMaterial({ color: 0xff3344, side: THREE.DoubleSide }), { userData: { shared: true } });

/** Mesh thân có viền con */
export function withOutlineMesh(g: THREE.BufferGeometry, o: THREE.BufferGeometry, mat: THREE.Material = TOON_VC) {
  const m = new THREE.Mesh(g, mat);
  m.add(new THREE.Mesh(o, OUTLINE));
  m.castShadow = true;
  return m;
}
