// Gộp mesh tĩnh theo material: N khối/props cùng material → 1 draw call (+1 cho viền).
// Dùng cho map greybox hiện tại và cho props Kenney (mỗi kit chỉ 1 material colormap).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { OUTLINE, outlineGeometry } from "./toon";

interface Bucket { material: THREE.Material; geos: THREE.BufferGeometry[]; outlines: THREE.BufferGeometry[]; castShadow: boolean }

export class StaticBatcher {
  private buckets = new Map<string, Bucket>();

  /** Thêm 1 bản sao geometry (đã có sẵn) với ma trận thế giới. Geometry gốc không bị sửa. */
  add(geo: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4, opts: { outline?: boolean; castShadow?: boolean; key?: string } = {}) {
    const key = opts.key ?? material.uuid + (opts.castShadow === false ? ":ns" : "");
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, (b = { material, geos: [], outlines: [], castShadow: opts.castShadow !== false }));
    const g = normalizeAttrs(geo.clone().applyMatrix4(matrix));
    b.geos.push(g);
    if (opts.outline) b.outlines.push(outlineGeometry(g));
  }

  /** Tạo các mesh đã gộp và thêm vào group. Giải phóng geometry tạm. */
  build(into: THREE.Object3D): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const b of this.buckets.values()) {
      if (b.geos.length) {
        const g = mergeGeometries(b.geos, false);
        if (g) {
          g.computeBoundingSphere();
          const m = new THREE.Mesh(g, b.material);
          m.castShadow = b.castShadow;
          m.receiveShadow = true;
          m.matrixAutoUpdate = false;
          into.add(m);
          out.push(m);
        }
      }
      if (b.outlines.length) {
        const g = mergeGeometries(b.outlines, false);
        if (g) {
          const m = new THREE.Mesh(g, OUTLINE);
          m.matrixAutoUpdate = false;
          into.add(m);
          out.push(m);
        }
      }
      b.geos.forEach((g) => g.dispose());
      b.outlines.forEach((g) => g.dispose());
    }
    this.buckets.clear();
    return out;
  }
}

/** mergeGeometries yêu cầu mọi geometry cùng bộ attribute và cùng có/không index */
function normalizeAttrs(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  if (ng !== g) g.dispose();
  for (const name of Object.keys(ng.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) ng.deleteAttribute(name);
  if (!ng.getAttribute("normal")) ng.computeVertexNormals();
  if (!ng.getAttribute("uv")) ng.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(ng.getAttribute("position").count * 2), 2));
  return ng;
}

/** Giải phóng mọi geometry/material/texture riêng trong một cây object (bỏ qua material dùng chung đánh dấu userData.shared) */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      if (mat.userData.shared) continue;
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !v.userData.shared) v.dispose();
      mat.dispose();
    }
  });
}
