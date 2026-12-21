// Nạp model glTF thật nếu có. Không có thì game tự dùng thú dựng khối (fallback).
//
// Cách thêm model: đặt file vào apps/web/public/models/ và khai báo trong models/manifest.json:
// { "bear": { "file": "bear.glb", "scale": 1, "rotY": 0, "anims": { "idle": "Idle", "run": "Run" } } }
// Model sẽ được tự co về cao ~1.9m, đặt chân chạm đất, mặt hướng +Z (chỉnh rotY nếu ngược).
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createGameGltfLoader } from "./gltf-loader";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { animTune, loadAnimTune, restPositions, tuneClips, tuneSkeleton } from "./animtune";
import { isMobilePlatform } from "../state/settings";
import type { AttackStyle } from "@bb/shared";
import { speciesAttackClip } from "./clips";
import { insetRig, sealRig } from "./rig-visuals";

export interface ModelEntry { file: string; scale?: number; rotY?: number; anims?: { idle?: string; run?: string; daze?: string }; raw?: boolean; clips?: boolean }

const loaded = new Map<string, { gltf: GLTF; entry: ModelEntry; fit: number; offsetY: number; clips: THREE.AnimationClip[] }>();
const inFlight = new Map<string, Promise<void>>();
let manifestCache: Record<string, ModelEntry> | null = null;
const sharedLoader = createGameGltfLoader();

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
      if (entry.clips) sealRig(gltf.scene);
      loaded.set(id, {
        gltf,
        entry,
        fit,
        offsetY: entry.raw ? 0 : -box.min.y * fit - 0.95,
        clips: entry.clips ? tuneClips(gltf.animations, insetRig(animTune[id]), restPositions(gltf.scene)) : gltf.animations,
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

export interface ModelInstance {
  byClip?: boolean; root: THREE.Object3D; mixer?: THREE.AnimationMixer; actions: Record<string, THREE.AnimationAction>; current?: string;
  rig?: { head: THREE.Object3D; spine: THREE.Object3D; shoulders: THREE.Object3D[]; feet: THREE.Object3D[] };
  attack?: THREE.AnimationAction;
}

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
  if (m.entry.clips) tuneSkeleton(root, insetRig(animTune[animal]));
  root.scale.setScalar(m.fit);
  root.position.y = m.offsetY;
  root.rotation.y = m.entry.rotY ?? 0;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  const inst: ModelInstance = { root, actions: {}, byClip: !!m.entry.clips };
  if (inst.byClip) {
    const head = root.getObjectByName("head"), spine = root.getObjectByName("spine");
    const shoulders = [root.getObjectByName("shoulderR"), root.getObjectByName("shoulderL")].filter((bone): bone is THREE.Object3D => !!bone);
    const feet = [root.getObjectByName("footR"), root.getObjectByName("footL")].filter((bone): bone is THREE.Object3D => !!bone);
    if (head && spine) inst.rig = { head, spine, shoulders, feet };
  }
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

export function playSpeciesAttack(inst: ModelInstance, style: AttackStyle, left: boolean) {
  if (!inst.mixer || !inst.rig) return;
  inst.attack?.stop();
  inst.attack = inst.mixer.clipAction(speciesAttackClip(style, left)).reset().setLoop(THREE.LoopOnce, 1).play();
}

const euler = new THREE.Euler(0, 0, 0, "YXZ");
const clamp = THREE.MathUtils.clamp;
export function finishRigPose(inst: ModelInstance, lean: number, headPitch: number, headRoll: number) {
  const rig = inst.rig;
  if (!rig) return;
  euler.setFromQuaternion(rig.head.quaternion);
  euler.set(clamp(euler.x + headPitch, -0.68, 0.68), clamp(euler.y, -0.65, 0.65), clamp(euler.z + headRoll, -0.38, 0.38));
  rig.head.quaternion.setFromEuler(euler);
  euler.setFromQuaternion(rig.spine.quaternion);
  euler.x = clamp(euler.x + lean, -0.69, 0.69);
  rig.spine.quaternion.setFromEuler(euler);
  for (const shoulder of rig.shoulders) {
    euler.setFromQuaternion(shoulder.quaternion);
    euler.set(clamp(euler.x, -2.48, 1.35), clamp(euler.y, -1.1, 1.1), clamp(euler.z, -1.25, 1.25));
    shoulder.quaternion.setFromEuler(euler);
  }
}

const dazeQuat = new THREE.Quaternion();
const dazeEuler = new THREE.Euler(0, 0, 0, "YXZ");
/** Apply procedural active-daze & directional get-up pose onto a glTF rig (C2/C4). */
export function applyDazeRigPose(
  inst: ModelInstance,
  pose: { blend: number; spinePitch: number; spineRoll: number; headPitch: number; headRoll: number; armRPitch: number; armLPitch: number; armOut: number },
) {
  const rig = inst.rig;
  if (!rig || pose.blend <= 0.001) return;
  const w = clamp(pose.blend, 0, 1);
  dazeEuler.set(clamp(pose.spinePitch, -1.35, 1.35), 0, clamp(pose.spineRoll, -0.85, 0.85), "YXZ");
  dazeQuat.setFromEuler(dazeEuler);
  rig.spine.quaternion.slerp(dazeQuat, w);

  dazeEuler.set(clamp(pose.headPitch, -0.95, 0.95), 0, clamp(pose.headRoll, -0.75, 0.75), "YXZ");
  dazeQuat.setFromEuler(dazeEuler);
  rig.head.quaternion.slerp(dazeQuat, w);

  if (rig.shoulders[0]) {
    dazeEuler.set(clamp(pose.armRPitch, -2.2, 1.2), 0, clamp(-pose.armOut, -1.4, 1.4), "YXZ");
    dazeQuat.setFromEuler(dazeEuler);
    rig.shoulders[0].quaternion.slerp(dazeQuat, w);
  }
  if (rig.shoulders[1]) {
    dazeEuler.set(clamp(pose.armLPitch, -2.2, 1.2), 0, clamp(pose.armOut, -1.4, 1.4), "YXZ");
    dazeQuat.setFromEuler(dazeEuler);
    rig.shoulders[1].quaternion.slerp(dazeQuat, w);
  }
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
