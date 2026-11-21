// Nạp model glTF thật nếu có. Không có thì game tự dùng thú dựng khối (fallback).
//
// Cách thêm model: đặt file vào apps/web/public/models/ và khai báo trong models/manifest.json:
// { "bear": { "file": "bear.glb", "scale": 1, "rotY": 0, "anims": { "idle": "Idle", "run": "Run" } } }
// Model sẽ được tự co về cao ~1.9m, đặt chân chạm đất, mặt hướng +Z (chỉnh rotY nếu ngược).
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

export interface ModelEntry { file: string; scale?: number; rotY?: number; anims?: { idle?: string; run?: string; daze?: string } }

const loaded = new Map<string, { gltf: GLTF; entry: ModelEntry; fit: number; offsetY: number }>();

export async function loadModels() {
  let manifest: Record<string, ModelEntry>;
  try {
    const res = await fetch("/models/manifest.json");
    if (!res.ok) return;
    manifest = await res.json();
  } catch {
    return;
  }
  const loader = new GLTFLoader();
  await Promise.all(Object.entries(manifest).map(async ([id, entry]) => {
    try {
      const gltf = await loader.loadAsync(`/models/${entry.file}`);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const h = box.max.y - box.min.y || 1;
      const fit = (1.9 / h) * (entry.scale ?? 1);
      loaded.set(id, { gltf, entry, fit, offsetY: -box.min.y * fit - 0.95 });
      console.info(`[models] ${id} ← ${entry.file}`);
    } catch (e) {
      console.warn(`[models] không nạp được ${entry.file}`, e);
    }
  }));
}

export interface ModelInstance { root: THREE.Object3D; mixer?: THREE.AnimationMixer; actions: Record<string, THREE.AnimationAction>; current?: string }

export function instantiate(animal: string): ModelInstance | null {
  const m = loaded.get(animal);
  if (!m) return null;
  const root = SkeletonUtils.clone(m.gltf.scene);
  root.scale.setScalar(m.fit);
  root.position.y = m.offsetY;
  root.rotation.y = m.entry.rotY ?? 0;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  const inst: ModelInstance = { root, actions: {} };
  if (m.gltf.animations.length) {
    inst.mixer = new THREE.AnimationMixer(root);
    for (const [key, clipName] of Object.entries(m.entry.anims ?? {})) {
      const clip = THREE.AnimationClip.findByName(m.gltf.animations, clipName!);
      if (clip) inst.actions[key] = inst.mixer.clipAction(clip);
    }
  }
  return inst;
}

export function playAnim(inst: ModelInstance, key: "idle" | "run" | "daze") {
  if (inst.current === key) return;
  const next = inst.actions[key] ?? inst.actions.idle;
  if (!next) return;
  const prev = inst.current ? inst.actions[inst.current] : undefined;
  next.reset().fadeIn(0.15).play();
  prev?.fadeOut(0.15);
  inst.current = key;
}
