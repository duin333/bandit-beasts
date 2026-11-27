// Nạp asset 3D đã biên dịch (scripts/build-assets.py): đầu thú + rương Kenney. Chưa nạp xong thì scene dùng khối dựng sẵn.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { loadClips } from "./clips";
import { parseAbin } from "./abin";
import { bakeGeometry, loadRig, rig } from "./rig";

export interface HeadAsset { geo: THREE.BufferGeometry; map: THREE.Texture; tint: string | null }
export const heads = new Map<string, HeadAsset>();
/** Bộ phận thú (public/assets/animals/<id>.json+jpg, scripts/build-animals.py): body, armR, armL, footR, footL, head, tail */
export interface AnimalParts { [part: string]: THREE.Mesh }
export const animalParts = new Map<string, AnimalParts>();
/** Phân vị 8% và 92% độ sáng (bỏ mắt/mũi đen và vùng trắng cực sáng) của texture, dùng để gradient-map skin đúng cho từng thú */
function lumRange(img: CanvasImageSource & { width: number; height: number }): [number, number] {
  try {
    const c = document.createElement("canvas"); c.width = c.height = 96;
    const g = c.getContext("2d")!; g.drawImage(img, 0, 0, 96, 96);
    const d = g.getImageData(0, 0, 96, 96).data, L: number[] = [];
    for (let i = 0; i < d.length; i += 4) { const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255; L.push(Math.pow(0.2126 * r ** 2.2 + 0.7152 * gg ** 2.2 + 0.0722 * b ** 2.2, 1 / 2.2)); }
    L.sort((x, y) => x - y);
    const lo = L[Math.floor(L.length * 0.08)], hi = L[Math.floor(L.length * 0.92)];
    return hi - lo < 0.12 ? [Math.max(0, lo - 0.08), hi + 0.08] : [lo, hi];
  } catch { return [0.1, 0.9]; }
}
/** Pack007: <id>.json (body, armR, armL, footR, footL, head, tail) + <id>.jpg (BaseColor đúng con đó). Mọi phần dùng chung 1 texture. */
async function loadAnimalParts(id: string) {
  const [data, map] = await Promise.all([
    fetch(`/assets/animals/${id}.abin`).then((r) => r.arrayBuffer()).then(parseAbin),
    new THREE.TextureLoader().loadAsync(`/assets/animals/${id}.jpg`),
  ]);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.flipY = true;
  map.userData.lum = lumRange(map.image as CanvasImageSource & { width: number; height: number }); // dải sáng của texture → chuẩn hoá skin theo từng thú
  const parts: AnimalParts = {};
  for (const k of Object.keys(data)) {
    const d = data[k];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(d.p, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(d.u, 2));
    g.setAttribute("normal", new THREE.BufferAttribute(d.n, 3));
    g.setIndex(new THREE.BufferAttribute(d.i, 1)); g.computeBoundingSphere();
    const xf = rig[id]?.[k]; if (xf) bakeGeometry(g, xf); // chỉnh sửa từ trang editor.html
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map })); m.name = k;
    if (k === "head") heads.set(id, { geo: g, map, tint: null });
    else parts[k] = m;
  }
  animalParts.set(id, parts);
}
export const props = new Map<string, THREE.Object3D>();
export const skies = new Map<string, THREE.Texture>();
export function loadSky(name: string): Promise<THREE.Texture | null> {
  const hit = skies.get(name);
  if (hit) return Promise.resolve(hit);
  return new THREE.TextureLoader().loadAsync(`/assets/sky/${name}.jpg`).then((t) => {
    t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; skies.set(name, t); return t;
  }).catch(() => null);
}
/** Model của map ("kit/tên"): nạp theo nhu cầu, cache toàn cục */
export const mapModels = new Map<string, THREE.Object3D>();
const mapLoading = new Map<string, Promise<void>>();
export function loadMapModels(keys: Iterable<string>): Promise<void> {
  const gl = new GLTFLoader();
  const jobs: Promise<void>[] = [];
  for (const k of new Set(keys)) {
    if (mapModels.has(k)) continue;
    let j = mapLoading.get(k);
    if (!j) {
      j = gl.loadAsync(`/assets/props/${k}.glb`).then((g) => {
        // Kenney xuất metallic=1 → không có env map nên đen thui; ép về phi kim
        g.scene.traverse((c) => { const m = c as any; if (m.isMesh) for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (x.metalness !== undefined) { x.metalness = 0; x.roughness = 1; } });
        mapModels.set(k, g.scene);
      }).catch(() => { /* thiếu model → giữ khối màu */ });
      mapLoading.set(k, j);
    }
    jobs.push(j);
  }
  return Promise.all(jobs).then(() => {});
}
let ready: Promise<void> | null = null;
const listeners: (() => void)[] = [];
export const onAssetsReady = (f: () => void) => { if (assetsDone) f(); else listeners.push(f); };
let assetsDone = false;

export function loadAssets(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    try {
      const animalMeta: Record<string, unknown> = await fetch("/assets/animals/meta.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
      await loadRig();
      const gl = new GLTFLoader();
      const jobs: Promise<unknown>[] = [
        loadClips().catch(() => {}),
        ...Object.keys(animalMeta).map((id) => loadAnimalParts(id).catch(() => {})),
        ...["chest", "crate", "barrel", "cannon", "palm-straight", "rocks-a", "boat-row-large", "boat-fishing-small", "boat-sail-a", "boat-tug-a", "ship-cargo-a", "buoy", "buoy-flag", "cargo-container-a", "cargo-pile-a", "rock_smallA", "rock_tallC", "stone_tallA", "tree_palmBend", "plant_bush"].map((n) =>
          gl.loadAsync(`/assets/props/${n}.glb`).then((g) => { props.set(n, g.scene); }).catch(() => {})),
      ];
      // A6: tiến độ tải thật theo số tệp xong
      let done = 0; const total = jobs.length;
      const tick = () => { document.dispatchEvent(new CustomEvent("bb:load", { detail: done / total })); };
      jobs.forEach((j) => j.finally(() => { done++; tick(); }));
      tick();
      await Promise.all(jobs);
    } catch { /* không có asset → dùng fallback */ }
    assetsDone = true;
    listeners.splice(0).forEach((f) => f());
  })();
  return ready;
}
