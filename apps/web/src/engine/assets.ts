// Nạp asset 3D đã biên dịch (scripts/build-assets.py): đầu thú + rương Kenney. Chưa nạp xong thì scene dùng khối dựng sẵn.
import * as THREE from "three";
import { createGameGltfLoader } from "./gltf-loader";
import { ITEM_BY_ID, POLYFORK_BOUNDS } from "@bb/shared";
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
    g.userData.shared = true; // Cache owns animal-part geometry, including heads reused by preview/game.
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
/** Model của map ("kit/tên" hoặc "pf/<kit>/<asset>"): nạp theo nhu cầu, cache toàn cục */
export const mapModels = new Map<string, THREE.Object3D>();
export const missingMapModels = new Set<string>();
export const getMissingMapModels = () => [...missingMapModels];
const mapLoading = new Map<string, Promise<void>>();

const CHAOS_MODELS = {
  plane: "plane.glb", parachute: "parachute.glb", chest: "chest.glb", mimic: "mimic.glb",
  fish: "fish.glb", bat: "bat.glb", pan: "pan.glb", balloon: "balloon.glb",
  shovel: "shovel.glb", hammer: "hammer.glb", lollipop: "lollipop.glb", plunger: "plunger.glb",
  rocket: "rocket.glb", "rocket-projectile": "rocket-projectile.glb",
  hot_potato: "hot-potato.glb", blower: "blower.glb", "power-pad": "power-pad.glb",
} as const;
export type ChaosModel = keyof typeof CHAOS_MODELS;
export const chaosModels = new Map<ChaosModel, THREE.Group>();
const chaosLoading = new Map<ChaosModel, Promise<THREE.Group | null>>();

export function loadChaosModel(key: ChaosModel): Promise<THREE.Group | null> {
  const pending = chaosLoading.get(key);
  if (pending) return pending;
  const url = `/assets/polyfork/chaos-gameplay/${CHAOS_MODELS[key]}`;
  const job = createGameGltfLoader().loadAsync(url).then(({ scene }) => {
    scene.traverse(child => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.userData.shared = true;
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        material.userData.shared = true;
      }
    });
    chaosModels.set(key, scene);
    return scene;
  }).catch(err => {
    console.warn(`[assets] using fallback for ${key}`, err);
    return null;
  });
  chaosLoading.set(key, job);
  return job;
}

function extractTriangles(srcGeo: THREE.BufferGeometry, tris: number[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const srcIdx = srcGeo.getIndex();
  const posAttr = srcGeo.getAttribute("position");
  const attrNames = Object.keys(srcGeo.attributes);

  const copyInterleaved = (srcAttr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, indices: number[]) => {
    const itemSize = srcAttr.itemSize;
    const outArr = new Float32Array(indices.length * itemSize);
    for (let i = 0; i < indices.length; i++) {
      const vi = indices[i];
      const base = i * itemSize;
      outArr[base] = srcAttr.getX(vi);
      if (itemSize > 1) outArr[base + 1] = srcAttr.getY(vi);
      if (itemSize > 2) outArr[base + 2] = srcAttr.getZ(vi);
      if (itemSize > 3) outArr[base + 3] = srcAttr.getW(vi);
    }
    return new THREE.BufferAttribute(outArr, itemSize, false);
  };

  const copyAttr = (srcAttr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, indices: number[]) => {
    if ((srcAttr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute || !("array" in srcAttr) || !srcAttr.array) {
      return copyInterleaved(srcAttr, indices);
    }
    const ba = srcAttr as THREE.BufferAttribute;
    const itemSize = ba.itemSize;
    const TypedArr = ba.array.constructor as new (len: number) => ArrayLike<number> & { [index: number]: number };
    const outArr = new TypedArr(indices.length * itemSize);
    const srcArr = ba.array as ArrayLike<number>;
    for (let i = 0; i < indices.length; i++) {
      const srcBase = indices[i] * itemSize;
      const dstBase = i * itemSize;
      for (let k = 0; k < itemSize; k++) {
        outArr[dstBase + k] = srcArr[srcBase + k];
      }
    }
    return new THREE.BufferAttribute(outArr as unknown as THREE.TypedArray, itemSize, ba.normalized);
  };

  if (srcIdx) {
    const remap = new Int32Array(posAttr.count).fill(-1);
    const usedVerts: number[] = [];
    const rawOutIdx = new Uint32Array(tris.length * 3);
    let writePtr = 0;
    for (const t of tris) {
      for (let k = 0; k < 3; k++) {
        const oldVi = srcIdx.getX(t * 3 + k);
        let newVi = remap[oldVi];
        if (newVi === -1) {
          newVi = usedVerts.length;
          remap[oldVi] = newVi;
          usedVerts.push(oldVi);
        }
        rawOutIdx[writePtr++] = newVi;
      }
    }
    for (const name of attrNames) {
      out.setAttribute(name, copyAttr(srcGeo.getAttribute(name), usedVerts));
    }
    const idxBuf = usedVerts.length <= 65535 ? new Uint16Array(rawOutIdx) : rawOutIdx;
    out.setIndex(new THREE.BufferAttribute(idxBuf, 1));
  } else {
    const vertIndices: number[] = new Array(tris.length * 3);
    let writePtr = 0;
    for (const t of tris) {
      const v0 = t * 3;
      vertIndices[writePtr++] = v0;
      vertIndices[writePtr++] = v0 + 1;
      vertIndices[writePtr++] = v0 + 2;
    }
    for (const name of attrNames) {
      out.setAttribute(name, copyAttr(srcGeo.getAttribute(name), vertIndices));
    }
  }

  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/** Tách các tam giác có màu đỉnh COLOR_0 khớp bảng night của Polyfork thành material emissive `pf-night-*` */
export function applyPolyforkNightZones(key: string, root: THREE.Object3D): void {
  const nightSpec = POLYFORK_BOUNDS[key]?.night;
  if (!nightSpec) return;

  const zones = Object.entries(nightSpec)
    .filter(([, z]) => Boolean(z?.albedo))
    .map(([name, zone]) => ({
      name,
      zone,
      lin: new THREE.Color(zone.albedo),
    }));
  if (zones.length === 0) return;

  const meshes: THREE.Mesh[] = [];
  root.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) meshes.push(m);
  });

  const eps = 0.008;
  const matchVert = (col: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, vi: number, lin: THREE.Color) =>
    Math.abs(col.getX(vi) - lin.r) <= eps &&
    Math.abs(col.getY(vi) - lin.g) <= eps &&
    Math.abs(col.getZ(vi) - lin.b) <= eps;

  const makeNightMat = (baseMat: THREE.Material, zoneName: string, color: string, intensity: number) => {
    const nm = baseMat.clone() as THREE.MeshStandardMaterial;
    nm.name = `pf-night-${key}-${zoneName}`;
    nm.emissive = new THREE.Color(color);
    nm.emissiveIntensity = 0;
    nm.userData.pfNightIntensity = intensity ?? 1;
    nm.userData.shared = true;
    return nm;
  };

  for (const m of meshes) {
    if (Array.isArray(m.material) || !m.geometry) continue;
    const geo = m.geometry;
    const pos = geo.getAttribute("position");
    const col = geo.getAttribute("color");
    if (!pos || !col) continue;

    const idx = geo.getIndex();
    const triCount = Math.floor((idx ? idx.count : pos.count) / 3);
    if (triCount <= 0) continue;

    const zoneTris: number[][] = zones.map(() => []);
    const baseTris: number[] = [];

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      let matched = -1;
      for (let zi = 0; zi < zones.length; zi++) {
        const lin = zones[zi].lin;
        if (matchVert(col, i0, lin) && matchVert(col, i1, lin) && matchVert(col, i2, lin)) {
          matched = zi;
          break;
        }
      }
      if (matched >= 0) zoneTris[matched].push(t);
      else baseTris.push(t);
    }

    const nonEmptyZones = zones
      .map((z, zi) => ({ ...z, tris: zoneTris[zi] }))
      .filter((z) => z.tris.length > 0);
    if (nonEmptyZones.length === 0) continue;

    const baseMat = m.material;
    baseMat.userData.shared = true;

    if (baseTris.length > 0) {
      const origGeo = geo;
      m.geometry = extractTriangles(origGeo, baseTris);
      for (const nz of nonEmptyZones) {
        const nm = makeNightMat(baseMat, nz.name, nz.zone.color, nz.zone.intensity);
        const child = new THREE.Mesh(extractTriangles(origGeo, nz.tris), nm);
        child.name = `${m.name || "mesh"}__pf_night_${nz.name}`;
        child.castShadow = m.castShadow;
        child.receiveShadow = m.receiveShadow;
        m.add(child);
      }
      origGeo.dispose();
    } else {
      // 100%-night mesh: convert base mesh in-place to avoid leaving an empty BufferGeometry
      const first = nonEmptyZones[0];
      const origGeo = geo;
      if (nonEmptyZones.length > 1) {
        m.geometry = extractTriangles(origGeo, first.tris);
      }
      m.material = makeNightMat(baseMat, first.name, first.zone.color, first.zone.intensity);
      for (const nz of nonEmptyZones.slice(1)) {
        const nm = makeNightMat(baseMat, nz.name, nz.zone.color, nz.zone.intensity);
        const child = new THREE.Mesh(extractTriangles(origGeo, nz.tris), nm);
        child.name = `${m.name || "mesh"}__pf_night_${nz.name}`;
        child.castShadow = m.castShadow;
        child.receiveShadow = m.receiveShadow;
        m.add(child);
      }
      if (nonEmptyZones.length > 1) {
        origGeo.dispose();
      }
    }
  }
}

export function loadMapModels(keys: Iterable<string>): Promise<void> {
  const gl = createGameGltfLoader();
  const jobs: Promise<void>[] = [];
  for (const k of new Set(keys)) {
    if (mapModels.has(k)) continue;
    let j = mapLoading.get(k);
    if (!j) {
      const isPf = k.startsWith("pf/");
      const url = isPf ? `/assets/polyfork/${k.slice(3)}.glb` : `/assets/props/${k}.glb`;
      j = gl.loadAsync(url).then((g) => {
        missingMapModels.delete(k);
        g.scene.traverse((c) => {
          const m = c as THREE.Mesh;
          if (!m.isMesh) return;
          for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
            if (!x) continue;
            x.userData.shared = true;
            if (!isPf) {
              // Kenney xuất metallic=1 → không có env map nên đen thui; ép về phi kim
              const std = x as THREE.MeshStandardMaterial;
              if (std.metalness !== undefined) { std.metalness = 0; std.roughness = 1; }
            }
          }
        });
        if (isPf) {
          applyPolyforkNightZones(k, g.scene);
        }
        g.scene.traverse(object => {
          if (object instanceof THREE.Mesh) object.geometry.userData.shared = true;
        });
        mapModels.set(k, g.scene);
      }).catch((err) => {
        missingMapModels.add(k);
        console.warn(`[assets] missing map model: ${k} (${url})`, err);
      });
      mapLoading.set(k, j);
    }
    jobs.push(j);
  }
  return Promise.all(jobs).then(() => {});
}

export const lootModels = new Map<string, THREE.Group | null>();
const lootLoading = new Map<string, Promise<THREE.Group | null>>();
export const nftTextures = new Map<string, THREE.Texture | null>();
const nftTexLoading = new Map<string, Promise<THREE.Texture | null>>();

/** Tải & chuẩn hóa 1 lần template 3D cho vật phẩm loot (.glb) vào cache dùng chung */
export function loadLootModel(itemId: string): Promise<THREE.Group | null> {
  if (lootModels.has(itemId)) return Promise.resolve(lootModels.get(itemId) ?? null);
  const pend = lootLoading.get(itemId);
  if (pend) return pend;
  const def = ITEM_BY_ID[itemId];
  if (!def?.glb) {
    lootModels.set(itemId, null);
    return Promise.resolve(null);
  }
  const p = createGameGltfLoader().loadAsync(def.glb).then((g) => {
    const obj = g.scene;
    obj.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.geometry) m.geometry.userData.shared = true;
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        if (!x) continue;
        x.userData.shared = true;
        const std = x as THREE.MeshStandardMaterial;
        if ("metalness" in std && std.metalness !== undefined) {
          if (std.metalness > 0.35) std.metalness = 0.35;
          if (std.roughness < 0.4) std.roughness = 0.5;
        }
      }
    });
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 1 / maxDim;
    obj.scale.multiplyScalar(scale);
    obj.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    const wrap = new THREE.Group();
    wrap.add(obj);
    lootModels.set(itemId, wrap);
    return wrap;
  }).catch((err) => {
    console.warn(`[assets] failed to load loot model: ${itemId}`, err);
    lootModels.set(itemId, null);
    return null;
  }).finally(() => {
    lootLoading.delete(itemId);
  });
  lootLoading.set(itemId, p);
  return p;
}

/** Tải & cache texture SVG cho vật phẩm NFT Solana */
export function loadNftTexture(itemId: string): Promise<THREE.Texture | null> {
  if (nftTextures.has(itemId)) return Promise.resolve(nftTextures.get(itemId) ?? null);
  const pend = nftTexLoading.get(itemId);
  if (pend) return pend;
  const def = ITEM_BY_ID[itemId];
  if (!def?.img) {
    nftTextures.set(itemId, null);
    return Promise.resolve(null);
  }
  const p = new THREE.TextureLoader().loadAsync(def.img).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.userData.shared = true;
    nftTextures.set(itemId, t);
    return t;
  }).catch(() => {
    nftTextures.set(itemId, null);
    return null;
  }).finally(() => {
    nftTexLoading.delete(itemId);
  });
  nftTexLoading.set(itemId, p);
  return p;
}
let ready: Promise<void> | null = null;
const listeners: (() => void)[] = [];
export const onAssetsReady = (f: () => void) => { if (assetsDone) f(); else listeners.push(f); };
let assetsDone = false;

const animalPartsLoading = new Map<string, Promise<void>>();
export function ensureAnimalParts(id: string): Promise<void> {
  if (animalParts.has(id)) return Promise.resolve();
  const hit = animalPartsLoading.get(id);
  if (hit) return hit;
  const p = loadAnimalParts(id)
    .then(() => { document.dispatchEvent(new CustomEvent("bb:animal-loaded", { detail: id })); })
    .catch(() => {})
    .finally(() => { animalPartsLoading.delete(id); });
  animalPartsLoading.set(id, p);
  return p;
}

export function loadAssets(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    try {
      const animalMeta: Record<string, unknown> = await fetch("/assets/animals/meta.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
      await loadRig();
      const gl = createGameGltfLoader();
      // Preload only starter + Title Hub beasts + user's saved beast on boot (-42 requests / -3.3MB);
      // remaining beasts stream on-demand via ensureAnimalParts().
      const bootBeasts = new Set<string>(["bear", "cat", "rabbit", "fox", "pig", "panda"]);
      try { const saved = localStorage.getItem("bb.animal"); if (saved && saved in animalMeta) bootBeasts.add(saved); } catch {}
      const jobs: Promise<unknown>[] = [
        loadClips().catch(() => {}),
        ...[...bootBeasts].filter((id) => id in animalMeta).map((id) => ensureAnimalParts(id)),
        gl.loadAsync("/assets/props/crate.glb").then((g) => {
          g.scene.traverse(object => {
            if (object instanceof THREE.Mesh) object.geometry.userData.shared = true;
          });
          props.set("crate", g.scene);
        }).catch(() => {}),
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
