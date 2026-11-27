// Vật liệu dùng chung: toon 3 nấc + viền "inverted hull" đẩy theo pháp tuyến (1 material cho mọi viền).
// Dùng chung material/texture là điều kiện để gộp mesh và giảm draw call (mục 2.2 P1–P4 trong kế hoạch).
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function toonGradient() {
  const data = new Uint8Array([96, 151, 203, 255]);
  const tex = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  tex.userData.shared = true;
  return tex;
}
export const GRAD = toonGradient();

const toonCache = new Map<string, THREE.MeshToonMaterial>();
/** Material toon theo màu, được cache (KHÔNG dispose material lấy từ đây) */
export function toon(color: string | number): THREE.MeshToonMaterial {
  const key = String(color);
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: GRAD });
    m.userData.shared = true;
    toonCache.set(key, m);
  }
  return m;
}

/** Material toon dùng vertex color: mọi mesh đã gộp dùng chung */
export const TOON_VC = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: GRAD, vertexColors: true });
TOON_VC.userData.shared = true;

/** Viền: vẽ mặt sau, đẩy đỉnh ra theo pháp tuyến một khoảng cố định (m). Hoạt động với cả mesh đã gộp và InstancedMesh. */
export function makeOutlineMaterial(thickness = 0.035, color = 0x1a1020) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uOutline = { value: thickness };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uOutline;")
      .replace("#include <begin_vertex>", "vec3 transformed = vec3( position ) + normalize( normal ) * uOutline;");
  };
  m.customProgramCacheKey = () => `outline-${thickness}`;
  m.userData.shared = true;
  return m;
}
export const OUTLINE = makeOutlineMaterial(0.035);
export const OUTLINE_THIN = makeOutlineMaterial(0.02);

/**
 * Hình học cho viền: bỏ pháp tuyến gãy, hàn đỉnh trùng rồi tính lại pháp tuyến mượt,
 * để khi đẩy ra theo pháp tuyến các góc không bị hở.
 */
export function outlineGeometry(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", g.getAttribute("position").clone());
  if (g.index) o.setIndex(g.index.clone());
  const merged = mergeVertices(o, 1e-4);
  merged.computeVertexNormals();
  o.dispose();
  return merged;
}

/** Gắn màu cho mọi đỉnh (để gộp nhiều phần khác màu thành 1 geometry) */
export function paint(g: THREE.BufferGeometry, color: string | number): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = g.getAttribute("position").count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}
