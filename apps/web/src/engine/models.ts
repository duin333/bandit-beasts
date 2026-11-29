// Nạp model glTF thật nếu có. Không có thì game tự dùng thú dựng khối (fallback).
//
// Cách thêm model: đặt file vào apps/web/public/models/ và khai báo trong models/manifest.json:
// { "bear": { "file": "bear.glb", "scale": 1, "rotY": 0, "anims": { "idle": "Idle", "run": "Run" } } }
// Model sẽ được tự co về cao ~1.9m, đặt chân chạm đất, mặt hướng +Z (chỉnh rotY nếu ngược).
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { animTune, loadAnimTune, restPositions, tuneClips, tuneSkeleton } from "./animtune";
import { isMobilePlatform } from "../state/settings";

export interface ModelEntry { file: string; scale?: number; rotY?: number; anims?: { idle?: string; run?: string; daze?: string }; raw?: boolean; clips?: boolean }

const loaded = new Map<string, { gltf: GLTF; entry: ModelEntry; fit: number; offsetY: number; clips: THREE.AnimationClip[] }>();
const inFlight = new Map<string, Promise<void>>();
let manifestCache: Record<string, ModelEntry> | null = null;
const sharedLoader = new GLTFLoader();

async function ensureManifest(): Promise<Record<string, ModelEntry>> {
  if (manifestCache) return manifestCache;
  await loadAnimTune();
  try {
    const res = await fetch("/models/manifest.json");
    if (!res.ok) return (manifestCache = {});
    manifestCache = await res.json();
    return manifestCache!;
  } catch {
    return (manifestCache = {});
  }
}

/** Tải & giải mã 1 loài thú theo nhu cầu (có cache + deduplicate promise để tránh tràn RAM mobile) */
export async function loadModel(id: string): Promise<void> {
  if (loaded.has(id)) return;
  const existing = inFlight.get(id);
  if (existing) return existing;
  const task = (async () => {
    const manifest = await ensureManifest();
    const entry = manifest[id];
    if (!entry) return;
    try {
      const gltf = await sharedLoader.loadAsync(`/models/${entry.file}`);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const h = box.max.y - box.min.y || 1;
      const fit = entry.raw ? 1 : (1.9 / h) * (entry.scale ?? 1);
      loaded.set(id, {
        gltf,
        entry,
        fit,
        offsetY: entry.raw ? 0 : -box.min.y * fit - 0.95,
        clips: entry.clips ? tuneClips(gltf.animations, animTune[id], restPositions(gltf.scene)) : gltf.animations,
      });
      console.info(`[models] ${id} ← ${entry.file}`);
    } catch (e) {
      console.warn(`[models] không nạp được ${entry.file}`, e);
    } finally {
      inFlight.delete(id);
    }
  })();
  inFlight.set(id, task);
  return task;
}

export async function loadModels() {
  const manifest = await ensureManifest();
  // Trên mobile/native: chỉ nạp manifest lúc khởi động, giải mã GLB từng thú theo nhu cầu (on-demand) để giữ RAM < 300MB.
  if (isMobilePlatform) return;
  const entries = Object.keys(manifest);
  let cursor = 0;
  // Giải mã nhiều GLB cùng lúc gây đỉnh CPU/RAM và khựng khung hình khi người chơi vừa vào menu.
  // Bốn worker vẫn tận dụng tải song song nhưng giữ main thread đủ rảnh để render.
  const worker = async () => {
    while (cursor < entries.length) {
      await loadModel(entries[cursor++]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, entries.length) }, () => worker()));
}

export interface ModelInstance { byClip?: boolean; root: THREE.Object3D; mixer?: THREE.AnimationMixer; actions: Record<string, THREE.AnimationAction>; current?: string }

export function hasModel(animal: string): boolean {
  if (!loaded.has(animal) && isMobilePlatform && manifestCache?.[animal] && !inFlight.has(animal)) {
    void loadModel(animal);
  }
  return loaded.has(animal);
}

export function instantiate(animal: string): ModelInstance | null {
  const m = loaded.get(animal);
  if (!m) {
    if (isMobilePlatform && manifestCache?.[animal] && !inFlight.has(animal)) void loadModel(animal);
    return null;
  }
  const root = SkeletonUtils.clone(m.gltf.scene);
  root.scale.setScalar(m.fit);
  root.position.y = m.offsetY;
  root.rotation.y = m.entry.rotY ?? 0;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  if (m.entry.clips) tuneSkeleton(root, animTune[animal]);
  const inst: ModelInstance = { root, actions: {}, byClip: !!m.entry.clips };
  if (m.gltf.animations.length) {
    inst.mixer = new THREE.AnimationMixer(root);
    if (m.entry.clips) for (const c of m.clips) inst.actions[c.name] = inst.mixer.clipAction(c);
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

/** Model có đủ clip UAL: phát theo tên, cross-fade 0.15s; clip *_Loop lặp, còn lại chạy 1 lần rồi giữ cuối. */
export function playClip(inst: ModelInstance, name: string, rate = 1, restart = false) {
  const next = inst.actions[name];
  if (!next) return;
  next.timeScale = rate;
  if (inst.current === name && !restart) return;
  const prev = inst.current ? inst.actions[inst.current] : undefined;
  const loop = name.endsWith("_Loop");
  next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); next.clampWhenFinished = !loop;
  next.reset().fadeIn(0.15).play();
  if (prev && prev !== next) prev.fadeOut(0.15);
  inst.current = name;
}
