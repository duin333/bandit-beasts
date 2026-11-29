// Render Three.js: map greybox, thú dựng từ khối cơ bản (toon + viền inverted hull), xu, két, nội suy snapshot.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FRAMES, FX, ITEM_BY_ID, RARITY_META, type EquippedLootVisual, type FrameId, type FxId, type LootRarity, type LootSocket, ANIMALS, MAPS, moverPos, sweeperPos, type BoxDef, type MoverDef, type PropDef, type SweeperDef, type EmoteId, OBJECTIVE, SKINS, groundY, type MapDef, type TreasureEvent, type TreasureSnap, type SkinId, TEAM_COLORS, type AnimalId, type Fx, type Hazard, type PlayerSnap, type Snapshot } from "@bb/shared";
import { Vfx } from "./vfx";
import { sfx } from "./audio";
import { groundMaterial, groundTime, type GroundStyle } from "./groundmat";
import { clipsReady, sampleClip, blendPose, newPose, clipDuration, type ClipName, type ClipPose } from "./clips";
import { Ragdoll, initRagdoll, ragdollReady, ragdollSlotsFree, stepRagdolls } from "./ragdoll";
import { DEFAULT_MENU, PART_KEYS, partPivot, type MenuData, type MenuItem, type PartKey } from "../editors/menudata";
import { animalParts, heads, props, loadSky, mapModels, loadMapModels, lootModels, loadLootModel, loadNftTexture } from "./assets";
import { onSettings, settings, SHADOW_SIZE, TEAM_SYMBOLS } from "../state/settings";
import { addRim, Ambient, makeWater, PostFx, rimU, type WaterHandle } from "./fx";
import { instantiate, playAnim, playClip, type ModelInstance } from "./models";
import { ARM, HEAD_Y } from "./rigconst";

/** Lò xo tắt dần 1 chiều: dùng cho tay/đầu "ragdoll hình ảnh" */
export interface Spring { x: number; v: number }
export const stepSpring = (s: Spring, target: number, k: number, c: number, dt: number) => {
  s.v += (k * (target - s.x) - c * s.v) * dt;
  s.x += s.v * dt;
};

export const INTERP_DELAY = 100; // ms (2 snapshot @20Hz)

export function toonGradient() {
  const data = new Uint8Array([96, 151, 203, 255]);
  const tex = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
export const GRAD = toonGradient();
/** Gradient mềm cho thú có texture: ít bậc thang hơn để không hằn vệt sáng/tối ngang mặt */
export const GRAD_SOFT = (() => { const d = new Uint8Array([128, 142, 160, 184, 210, 234, 250, 255]); const t = new THREE.DataTexture(d, d.length, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export const _stageBg = new THREE.Color("#5db4f0");
export const _qp = new THREE.Quaternion(), _ep = new THREE.Euler(), _vPv = new THREE.Vector3();
/** Áp transform của một vật menu: vị trí, xoay XYZ (radian), scale XYZ, lật gương từng trục (scale âm) */
export function applyMenuXf(o: THREE.Object3D, it: MenuItem) {
  o.position.set(...it.p); o.rotation.set(...it.r);
  o.scale.set(it.s[0] * (it.flip?.[0] ? -1 : 1), it.s[1] * (it.flip?.[1] ? -1 : 1), it.s[2] * (it.flip?.[2] ? -1 : 1));
}
/** Tạo object 3D cho một vật trang trí menu (null nếu model chưa nạp xong) */
export function makeMenuObject(it: MenuItem): THREE.Object3D | null {
  const src = mapModels.get(it.k); if (!src) return null;
  const o = src.clone(true); applyMenuXf(o, it);
  o.traverse((c) => { const me = c as THREE.Mesh; if (!me.isMesh) return; me.castShadow = me.receiveShadow = true; const mm = (me.material as THREE.MeshStandardMaterial).clone(); mm.userData.shared = true; if (it.k === "vault" && mm.name === "team") mm.color.set("#ffd23f"); me.material = mm; });
  return o;
}
export const _moonDir = new THREE.Vector3(0.3, 0.55, -0.8);
/** Chữ ký vật liệu: hai vật liệu cùng loại, cùng ảnh, màu, độ nhám… vẽ giống hệt nhau → coi như một */
export function matSig(mat: THREE.Material): string {
  const m = mat as THREE.MeshStandardMaterial;
  const tex = (t?: THREE.Texture | null) => (t ? t.source.uuid + (t.flipY ? "f" : "") + t.wrapS + t.wrapT : "-");
  return [m.type, tex(m.map), tex(m.normalMap), tex(m.emissiveMap), m.color?.getHex(), m.emissive?.getHex(), m.roughness, m.metalness, m.opacity, m.transparent ? 1 : 0, m.alphaTest, m.side, m.vertexColors ? 1 : 0, m.flatShading ? 1 : 0, m.name].join("|");
}
/** B5: gộp mọi lưới tĩnh dưới `root` theo (vật liệu, đổ bóng, bộ thuộc tính) thành một lưới; root phải chưa gắn vào cảnh. Giữ nguyên hình ảnh, giảm draw call. */
export function mergeStatic(root: THREE.Object3D): THREE.Object3D {
  root.updateMatrixWorld(true);
  const groups = new Map<string, { mat: THREE.Material; shadow: boolean; geos: THREE.BufferGeometry[] }>();
  const dead: THREE.Mesh[] = [];
  root.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || !m.geometry.attributes.position) return;
    const g = m.geometry, names = Object.keys(g.attributes).sort().join(",");
    if (!g.boundingSphere) g.computeBoundingSphere();
    const cc = g.boundingSphere!.center.clone().applyMatrix4(m.matrixWorld);
    // Center the 128m cell on the arena origin so symmetric props share a batch.
    const cell = m.material.name?.startsWith("pf-night-") ? "night" : `${Math.floor((cc.x + 64) / 128)},${Math.floor((cc.z + 64) / 128)}`;
    const key = `${cell}|${matSig(m.material)}|${m.castShadow ? 1 : 0}|${names}|${g.index ? "i" : "n"}`;
    const ge = g.clone(); ge.applyMatrix4(m.matrixWorld);
    let e = groups.get(key); if (!e) groups.set(key, e = { mat: m.material, shadow: m.castShadow, geos: [] });
    e.geos.push(ge); dead.push(m);
  });
  if (!groups.size) return root;
  for (const m of dead) m.parent?.remove(m);
  const out = new THREE.Group();
  for (const e of groups.values()) {
    const geo = e.geos.length === 1 ? e.geos[0] : mergeGeometries(e.geos, false);
    if (!geo) continue;
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, e.mat); mesh.castShadow = e.shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    out.add(mesh);
  }
  out.userData.merged = true;
  return out;
}

/** Model GLB dựng cảnh menu (Kenney): vị trí x,y,z, xoay Y, tỉ lệ. Trục đối xứng ở x=6 (cửa két). */
/** Kiểu mặt đất theo map (shader thủ tục, xem groundmat.ts) */
export const GROUND: Record<string, GroundStyle> = {
  harbor_sunset: "planks", sky_bank: "grass", pirate_isle: "sand", factory: "plates", fairy_town: "grass", suburb: "grass",
  rail_yard: "gravel", moon_base: "regolith", wild_forest: "grass", toy_room: "carpet", foam_range: "turf",
};
export const lum = (c: string) => { const k = new THREE.Color(c); return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b; };
export const toon = (color: string | number) => new THREE.MeshToonMaterial({ color, gradientMap: GRAD });
export const COIN_GEO = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10);
export const COIN_MAT = toon("#ffcc33");
// scratch objects dùng lại mỗi frame (P5: tránh GC giật)
export const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
export const _qi = new THREE.Quaternion(), _qj = new THREE.Quaternion(), _qk = new THREE.Quaternion(), _v6 = new THREE.Vector3(), _v7 = new THREE.Vector3();
export const _eh = new THREE.Euler();
export const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
export const _UP = new THREE.Vector3(0, 1, 0);
export const _v8 = new THREE.Vector3();
export const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1a1020, side: THREE.BackSide });
OUTLINE.userData.shared = true; COIN_MAT.userData.shared = true;

/** Giải phóng GPU khi dựng lại map (P1) — bỏ qua vật liệu dùng chung */
export const BUB_W = 296, BUB_H = 128; // C6: canvas cố định cho bong bóng chat/emote
export function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry && m.geometry !== COIN_GEO && !m.geometry.userData?.shared) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) if (!x.userData?.shared) x.dispose();
  });
}

export function withOutline(mesh: THREE.Mesh, k = 1.07) {
  const o = new THREE.Mesh(mesh.geometry, OUTLINE);
  o.scale.setScalar(k);
  mesh.add(o);
  return mesh;
}

export interface TreasureView {
  g: THREE.Group;
  chest: THREE.Group;
  chute: THREE.Group;
  beam: THREE.Mesh;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  init: boolean;
}

export const GOLD = toon("#ffcf3f"); export const WOOD = toon("#9a5b2b");
export const CHUTE_RED = toon("#ff5a5f"); export const CHUTE_WHITE = toon("#ffffff");
export const BEAM_GEO = new THREE.CylinderGeometry(0.45, 0.45, 70, 10, 1, true);
export const RING_GEO = new THREE.RingGeometry(1.4, 1.9, 28);
[GOLD, WOOD, CHUTE_RED, CHUTE_WHITE].forEach((m) => (m.userData.shared = true));

export function makeTreasure(): TreasureView {
  const g = new THREE.Group();
  const chest = new THREE.Group();
  const base = withOutline(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.75), WOOD), 1.05);
  const lid = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 1.1, 12, 1, false, 0, Math.PI), WOOD), 1.05);
  lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.y = 0.3;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.78), GOLD); band.position.y = 0.05;
  const lock = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), GOLD); lock.position.set(0, 0.28, 0.4);
  base.castShadow = true;
  const glb = props.get("chest");
  if (glb) {
    const m = glb.clone(true); m.scale.setScalar(1.15); m.position.y = -0.4; m.rotation.y = Math.PI;
    m.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) { x.castShadow = true; (x.material as THREE.Material).userData.shared = true; } });
    chest.add(m);
  } else chest.add(base, lid, band, lock);
  chest.scale.setScalar(1.25);
  const chute = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.8, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), CHUTE_RED);
  canopy.position.y = 3.2;
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(1.82, 12, 6, 0, Math.PI / 2, 0, Math.PI / 2), CHUTE_WHITE);
  stripe.position.y = 3.2;
  chute.add(canopy, stripe);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.3, 3), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    line.position.set(Math.cos(a) * 0.9, 1.65, Math.sin(a) * 0.9);
    line.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
    chute.add(line);
  }
  const beam = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 35;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff3344, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(RING_GEO, ringMat);
  ring.rotation.x = -Math.PI / 2;
  g.add(chest, chute, beam, ring);
  return { g, chest, chute, beam, ring, ringMat, pos: new THREE.Vector3(), init: false };
}

export function makePlane() {
  const g = new THREE.Group();
  const gray = toon("#e8edf2"); const red = toon("#ff5a5f");
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.7, 8, 10), gray); body.rotation.z = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), red); nose.position.x = 4;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 14), red); wing.position.x = 0.5;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 4.5), red); tail.position.x = -3.6;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 0.2), red); fin.position.set(-3.6, 0.9, 0);
  g.add(body, nose, wing, tail, fin);
  g.scale.setScalar(1.6);
  return g;
}

export interface AnimalView {
  labelFar?: boolean;
  root: THREE.Group;
  head: THREE.Group;
  armR: THREE.Mesh;
  armL: THREE.Mesh;
  bag: THREE.Mesh;
  label: THREE.Sprite;
  labelText: string;
  frame?: FrameId; fx?: FxId; avatar?: string; fxT: number;
  emote?: { sp: THREE.Sprite; t0: number; w: number; h: number; dur: number; y: number; step?: (age: number) => void };
  /** C6: bong bóng chat/emote tái dùng canvas + texture + sprite của chính thú này (không tạo mới mỗi lần) */
  bub?: { sp: THREE.Sprite; cv: HTMLCanvasElement; g: CanvasRenderingContext2D; tex: THREE.CanvasTexture };
  stars: THREE.Mesh;
  ring: THREE.Mesh;
  body: THREE.Mesh;
  animal: AnimalId;
  skin?: SkinId;
  flashUntil: number;
  model: ModelInstance | null;
  feet: THREE.Mesh[];
  prevPos: THREE.Vector3 | null;
  vel: THREE.Vector3;
  fish: THREE.Group;
  weapons: Record<string, THREE.Object3D>;
  torso: THREE.Group;
  rag?: Ragdoll;
  clip: { force?: ClipName; name: ClipName; t: number; fromPose: ClipPose; fade: number; punchPrev: boolean; punchAlt: boolean; divePrev: boolean; airT: number };
  pose: ClipPose;
  tgt: ClipPose;
  tail?: THREE.Object3D;
  extras: THREE.Object3D[];
  sp: { armR: Spring; armL: Spring; armOut: Spring; head: Spring; headSide: Spring; lean: Spring };
  phase: number;
  skillTrailUntil?: number;
  skillTrailColor?: string;
  skillShield?: THREE.Mesh;
  skillShieldUntil?: number;
  fxRing?: THREE.Mesh;
  sockets: Record<LootSocket, THREE.Group>;
  equippedKey?: string;
  equippedReq: number;
  equippedVisual?: EquippedLootVisual | null;
  equippedNode?: THREE.Object3D;
  equippedAura?: THREE.Object3D;
}

export function makeLabel(text: string, color: string, frameId?: FrameId, avatarUrl?: string) {
  const c = document.createElement("canvas");
  c.width = 320; c.height = 68;
  const g = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  const draw = (avImg?: HTMLImageElement) => {
    g.clearRect(0, 0, c.width, c.height);
    g.font = "bold 26px 'Be Vietnam Pro', Segoe UI, sans-serif";
    const hasAv = !!avImg;
    const avR = 20;
    const avGap = hasAv ? avR * 2 + 12 : 0;
    const tw = Math.min(220, g.measureText(text).width);
    const padX = frameId ? 18 : 12;
    const boxW = Math.min(308, Math.max(108, tw + avGap + padX * 2));
    const bx = (c.width - boxW) / 2;
    const by = 8, bh = 52, br = 18;
    const fr = frameId ? FRAMES[frameId] : undefined;
    const rrect = (ix: number, iy: number, iw: number, ih: number, ir: number) => { g.beginPath(); g.roundRect(ix, iy, iw, ih, ir); };

    if (fr) {
      const gr = g.createLinearGradient(bx, 0, bx + boxW, 0);
      if (frameId === "rainbow") ["#ff5a5a", "#ffd23f", "#5aff8a", "#5ad1ff", "#b05aff"].forEach((col, i) => gr.addColorStop(i / 4, col));
      else if (fr.style === "prism") { gr.addColorStop(0, fr.c[0]); gr.addColorStop(0.35, fr.c[1]); gr.addColorStop(0.5, "#ffffff"); gr.addColorStop(0.65, fr.c[1]); gr.addColorStop(1, fr.c[0]); }
      else { gr.addColorStop(0, fr.c[0]); gr.addColorStop(0.5, fr.c[1]); gr.addColorStop(1, fr.c[0]); }
      if (fr.glow || fr.style === "glow" || fr.style === "prism" || fr.style === "cyber") { g.shadowColor = fr.glow ?? fr.c[0]; g.shadowBlur = 12; }
      const bg = g.createLinearGradient(0, by, 0, by + bh);
      bg.addColorStop(0, "#1a2038ee"); bg.addColorStop(1, "#0b0e1ef2");
      rrect(bx, by, boxW, bh, br); g.fillStyle = bg; g.fill();
      g.lineWidth = 3.8; g.strokeStyle = gr; g.stroke();
      g.shadowBlur = 0;
      if (fr.style === "double" || fr.style === "royal") {
        rrect(bx + 5, by + 5, boxW - 10, bh - 10, br - 4);
        g.lineWidth = 1.6; g.strokeStyle = fr.c[1]; g.stroke();
      }
      if (fr.style === "royal" || fr.style === "prism") {
        // Viên ngọc nhấn ở 2 đầu khung
        for (const gx of [bx + 3, bx + boxW - 3]) {
          g.save(); g.translate(gx, by + bh / 2); g.rotate(Math.PI / 4);
          g.fillStyle = fr.c[1]; g.fillRect(-4.5, -4.5, 9, 9);
          g.strokeStyle = "#ffffff"; g.lineWidth = 1.2; g.strokeRect(-4.5, -4.5, 9, 9);
          g.restore();
        }
      } else if (fr.style === "cyber") {
        // Góc công nghệ phát sáng
        g.strokeStyle = fr.c[1]; g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(bx + 14, by + 1); g.lineTo(bx + 34, by + 1);
        g.moveTo(bx + boxW - 34, by + bh - 1); g.lineTo(bx + boxW - 14, by + bh - 1);
        g.stroke();
      }
    }

    if (avImg) {
      const cx = bx + padX + avR;
      const cy = c.height / 2;
      g.save();
      g.beginPath();
      g.arc(cx, cy, avR, 0, Math.PI * 2);
      g.clip();
      g.drawImage(avImg, cx - avR, cy - avR, avR * 2, avR * 2);
      g.restore();
      g.beginPath();
      g.arc(cx, cy, avR, 0, Math.PI * 2);
      g.lineWidth = 2.5;
      g.strokeStyle = color;
      g.stroke();
    }

    const tx = hasAv ? bx + padX + avGap + (boxW - padX * 2 - avGap) / 2 : c.width / 2;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 5;
    g.strokeStyle = "#000b";
    g.strokeText(text, tx, c.height / 2 + 1, 220);
    g.fillStyle = color;
    g.fillText(text, tx, c.height / 2 + 1, 220);
    tex.needsUpdate = true;
  };
  draw();
  if (avatarUrl) {
    const img = new Image();
    img.onload = () => draw(img);
    img.src = avatarUrl;
  }
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const frDef = frameId ? FRAMES[frameId] : undefined;
  if (frDef) {
    const mode = frameId === "rainbow" ? 3 : frDef.style === "prism" ? 2 : frDef.style === "cyber" ? 4 : frDef.style === "royal" || frDef.style === "glow" ? 1 : 0;
    const c0 = new THREE.Color(frDef.c[0]);
    const c1 = new THREE.Color(frDef.c[1]);
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = skinTimeU;
      sh.uniforms.uFMode = { value: mode };
      sh.uniforms.uFC0 = { value: c0 };
      sh.uniforms.uFC1 = { value: c1 };
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uTime;
          uniform float uFMode;
          uniform vec3 uFC0;
          uniform vec3 uFC1;`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          #ifdef USE_MAP
          {
            // Phát hiện phần viền màu & ánh sáng của khung (không làm chói chữ bên trong)
            float edgeY = smoothstep(0.16, 0.34, abs(vMapUv.y - 0.5));
            float edgeX = smoothstep(0.32, 0.48, abs(vMapUv.x - 0.5));
            float sat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
            float isBorder = clamp(max(edgeY, edgeX) + smoothstep(0.28, 0.65, sat) * 0.55, 0.0, 1.0);
            // Vệt sáng kim loại lướt ngang qua khung liên tục
            float sweep = exp(-pow(fract(vMapUv.x * 0.72 + vMapUv.y * 0.25 - uTime * 0.52) - 0.5, 2.0) * 85.0);
            float pulse = 0.5 + 0.5 * sin(uTime * 4.4);
            vec3 tint = mix(uFC0, uFC1, 0.5 + 0.5 * sin(uTime * 3.0 + vMapUv.x * 6.283));
            if (uFMode > 2.5 && uFMode < 3.5) {
              // Cầu vồng: chảy 7 sắc mượt trên viền
              float ph = vMapUv.x * 5.0 - uTime * 2.6;
              vec3 rb = 0.55 + 0.45 * cos(ph + vec3(0.0, 2.094, 4.188));
              diffuseColor.rgb = mix(diffuseColor.rgb, rb * 1.25, isBorder * 0.65);
            } else if (uFMode > 3.5) {
              // Cyber / Glitch: vạch quét năng lượng + nhấp nháy công nghệ
              float scan = smoothstep(0.65, 1.0, sin(vMapUv.x * 28.0 - uTime * 11.0)) * 0.45;
              diffuseColor.rgb += tint * isBorder * (0.28 + pulse * 0.32 + scan);
            } else if (uFMode > 1.5) {
              // Prism / Solflare / Diamond / Galaxy: lăng kính đổi sắc rực rỡ
              diffuseColor.rgb += tint * isBorder * (0.24 + pulse * 0.28);
            } else {
              // Glow / Royal / Double / Solid: hào quang thở ấm áp
              diffuseColor.rgb += tint * isBorder * (0.16 + pulse * 0.24);
            }
            // Ánh lướt sáng trắng trên khung
            diffuseColor.rgb += vec3(1.0) * sweep * (0.22 + isBorder * 0.55);
          }
          #endif`,
        );
    };
    mat.customProgramCacheKey = () => `bb-label-fx-${mode}`;
  }
  const s = new THREE.Sprite(mat);
  s.scale.set(2.35, 0.5, 1);
  s.position.y = 1.68;
  s.userData.hasFrame = !!frDef;
  return s;
}

/** Thời gian chung cho hiệu ứng shader động trên toàn bộ skin (nhấp nháy sao, ánh kim quét, cực quang, nhịp dung nham) */
export const skinTimeU = { value: 0 };

/** Vật liệu cho bộ phận Blender: "main" theo màu thú/skin, "belly" theo skin.accent, còn lại màu cố định trong file */
export function partMaterial(m: THREE.Material | THREE.Material[], def: { color: string }, accent?: string | null, glow?: string | null, skin?: { ramp: [string, string, string]; rim: string; glow: string | null; sparkle?: boolean; metal?: boolean; shader?: string }) {
  const one = (x: THREE.Material) => {
    const src = x as THREE.MeshStandardMaterial;
    if (src.map) { const t = headMaterial(src.map, null, skin); return t; } // Pack007: texture BaseColor của đúng con thú
    const isMain = /^main(\.\d+)?$/.test(x.name), isBelly = /^belly(\.\d+)?$/.test(x.name);
    const t = addRim(toon(isMain ? def.color : isBelly && accent ? accent : src.color.getHex()));
    if (isMain && glow) t.emissive.set(glow);
    return t;
  };
  return Array.isArray(m) ? m.map(one) : one(m);
}

/** Vật liệu thú: có skin → gradient-map theo độ sáng texture gốc (chuẩn hoá theo dải sáng của TỪNG thú) nên hoa văn, mắt, mõm vẫn còn và skin hợp với mọi con. */
export function headMaterial(map: THREE.Texture, tint: string | null | undefined, skin?: { ramp: [string, string, string]; rim: string; glow: string | null; sparkle?: boolean; metal?: boolean; shader?: string }) {
  const mat = addRim(new THREE.MeshToonMaterial({ map, gradientMap: GRAD_SOFT, color: skin ? "#ffffff" : tint ?? "#ffffff" }), skin?.rim);
  if (!skin) return mat;
  const [lo, hi] = (map.userData.lum as [number, number] | undefined) ?? [0.1, 0.9];
  const shId = skin.shader === "holo" ? 1 : skin.shader === "pulse" ? 2 : skin.shader === "frost" ? 3 : skin.shader === "chrome" ? 4 : 0;
  const U = {
    uR0: { value: new THREE.Color(skin.ramp[0]) }, uR1: { value: new THREE.Color(skin.ramp[1]) }, uR2: { value: new THREE.Color(skin.ramp[2]) },
    uLo: { value: lo }, uHi: { value: hi }, uSpark: { value: skin.sparkle ? 1 : 0 }, uMetal: { value: skin.metal ? 1 : 0 },
    uShMode: { value: shId }, uTime: skinTimeU,
  };
  if (skin.glow) mat.emissive.set(skin.glow);
  const rimCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    rimCompile.call(mat, sh, r);
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
uniform vec3 uR0; uniform vec3 uR1; uniform vec3 uR2; uniform float uLo; uniform float uHi; uniform float uSpark; uniform float uMetal; uniform float uShMode; uniform float uTime;
float bbHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      {
        float lumS = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float tS = clamp((pow(lumS, 0.4545) - uLo) / max(0.05, uHi - uLo), 0.0, 1.0);
        vec3 cS = tS < 0.5 ? mix(uR0, uR1, tS * 2.0) : mix(uR1, uR2, (tS - 0.5) * 2.0);
        float eyeS = 1.0 - smoothstep(0.012, 0.05, lumS);
        if (uShMode > 0.5 && uShMode < 1.5) {
          vec3 holo = 0.5 + 0.5 * cos(uTime * 2.1 + vMapUv.y * 9.0 + vMapUv.x * 5.0 + vec3(0.0, 2.1, 4.2));
          cS = mix(cS, cS * 0.75 + holo * 0.55, 0.32 * (1.0 - eyeS));
        } else if (uShMode > 1.5 && uShMode < 2.5) {
          float wave = 0.5 + 0.5 * sin(uTime * 3.4 - vMapUv.y * 12.0);
          cS += uR2 * (0.18 * wave * smoothstep(0.35, 0.9, tS)) * (1.0 - eyeS);
        } else if (uShMode > 2.5 && uShMode < 3.5) {
          float glint = pow(smoothstep(0.6, 1.0, tS), 2.0) * (0.65 + 0.35 * sin(uTime * 4.0 + vMapUv.x * 16.0));
          cS += vec3(0.65, 0.92, 1.0) * glint * 0.35 * (1.0 - eyeS);
        }
        if (uMetal > 0.5 || uShMode > 3.5) {
          float sweep = smoothstep(0.92, 1.0, sin((vMapUv.x + vMapUv.y) * 5.0 - uTime * 2.4) * 0.5 + 0.5);
          cS *= 0.88 + 0.38 * smoothstep(0.45, 1.0, tS);
          cS += vec3(1.0, 0.98, 0.9) * sweep * 0.28 * (1.0 - eyeS);
        }
        if (uSpark > 0.5) {
          vec2 g = floor(vMapUv * 240.0);
          float h = bbHash(g);
          float tw = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 5.5 + h * 48.0));
          float detail = 1.0 - smoothstep(0.35, 1.5, length(fwidth(vMapUv * 240.0)));
          cS += detail * smoothstep(0.972, 1.0, h) * tw * vec3(1.0, 0.95, 0.72) * (1.0 - eyeS);
        }
        cS = mix(cS, vec3(0.012), eyeS);
        diffuseColor.rgb = cS;
      }`);
  };
  const rimKey = mat.customProgramCacheKey;
  mat.customProgramCacheKey = () => "headskin3" + rimKey.call(mat);
  return mat;
}

export { ARM, HEAD_Y };

export function makeAnimal(animal: AnimalId, team: number, name: string, skinId?: SkinId, frameId?: FrameId, fxId?: FxId, articulated = false, avatarUrl?: string): AnimalView {
  const P = animalParts.get(animal);
  const baked = !!(P?.body && heads.get(animal)); // Pack007: bộ phận đã bake đúng tỉ lệ/vị trí trong root
  const skin = skinId ? SKINS[skinId] : undefined;
  const def = skin ? { ...ANIMALS[animal], color: skin.body } : ANIMALS[animal];
  const root = new THREE.Group();
  const bodyMat: THREE.MeshToonMaterial = P?.body && (P.body.material as THREE.MeshBasicMaterial).map ? (partMaterial(P.body.material, def, skin?.accent, skin?.glow, skin) as THREE.MeshToonMaterial) : addRim(toon(def.color));
  if (skin?.glow) bodyMat.emissive.set(skin.glow);
  const body = withOutline(new THREE.Mesh(P?.body ? P.body.geometry : new THREE.CapsuleGeometry(0.45, 1.0, 6, 14), bodyMat));
  body.castShadow = true;
  const torso = new THREE.Group(); root.add(torso); // thân + bụng + khăn + đuôi: một khối cho ragdoll
  torso.add(body);
  // bụng
  const bellyColor: Partial<Record<AnimalId, string>> = { tiger: "#b9d98a", pig: "#f9c6d2", panda: "#fff3b0", fox: "#fff1e0" };
  const belly = new THREE.Mesh(P?.belly ? P.belly.geometry : new THREE.SphereGeometry(0.33, 14, 10), toon(skin?.accent ?? bellyColor[animal] ?? "#f6e6cf"));
  if (!P?.belly) belly.scale.set(1, 1.3, 0.5);
  belly.position.set(0, -0.15, (P?.body ? (animal === "bear" ? 0.38 : 0.3) : 0.27));
  if (!baked) torso.add(belly); // Pack007 đã có bụng trong texture
  // khăn đội
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.09, 8, 20), toon(TEAM_COLORS[team]));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = baked ? -0.08 : 0.2;
  if (baked) scarf.scale.set(0.62, 0.62, 0.62);
  if (!baked) torso.add(scarf); // thú Pack007: bỏ khăn/tấm trước ngực

  const head = new THREE.Group();
  head.position.y = HEAD_Y;
  root.add(head);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeM);
    eye.position.set(0.16 * s, 0.05, 0.4);
    head.add(eye);
  }
  const earM = toon(def.color);
  if (animal === "bear") {
    for (const s of [-1, 1]) { const e = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), earM)); e.position.set(0.3 * s, 0.38, 0); head.add(e); }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), toon("#f3d2a8")); nose.position.set(0, -0.08, 0.42); head.add(nose);
  } else if (animal === "cat") {
    for (const s of [-1, 1]) { const e = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 4), earM)); e.position.set(0.25 * s, 0.42, 0); head.add(e); }
    const tail = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.7, 4, 6), earM)); tail.position.set(0, -0.5, -0.5); tail.rotation.x = -0.9; if (!P) root.add(tail);
  } else if (animal === "rabbit") {
    for (const s of [-1, 1]) { const e = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.5, 4, 8), earM)); e.position.set(0.15 * s, 0.6, -0.05); e.rotation.z = -0.15 * s; head.add(e); }
  } else if (animal === "pig") {
    const snout = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14), toon("#e88aa0")));
    snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.08, 0.45); head.add(snout);
    for (const s of [-1, 1]) { const e = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 3), earM)); e.position.set(0.26 * s, 0.38, 0.05); e.rotation.z = -0.5 * s; head.add(e); }
  } else if (animal === "bull") {
    for (const s of [-1, 1]) { const h = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 8), toon("#8c7b62"))); h.position.set(0.14 * s, 0.48, -0.05); h.rotation.set(-0.5, 0, -0.3 * s); head.add(h); }
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), toon("#d8d4c8")); beard.position.set(0, -0.32, 0.36); beard.rotation.x = Math.PI; head.add(beard);
  } else if (animal === "fox") {
    for (const s of [-1, 1]) { const e = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), earM)); e.position.set(0.24 * s, 0.44, 0); head.add(e); }
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 8), toon("#fff1e0")); snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.08, 0.5); head.add(snout);
    const tail = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 8), earM)); tail.position.set(0, -0.5, -0.55); tail.rotation.x = -1.1; if (!P) root.add(tail);
  } else if (animal === "panda") {
    const beak = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.3), toon("#ff9a2e"))); beak.position.set(0, -0.06, 0.52); head.add(beak);
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 5), earM); tuft.position.set(0, 0.5, 0); head.add(tuft);
  } else {
    const skull = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), toon(def.color))); skull.scale.set(1.05, 0.9, 1); skull.castShadow = true; head.add(skull);
    const snout = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.45), toon(def.color))); snout.position.set(0, -0.1, 0.5); head.add(snout);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), toon(def.color)); e.position.set(0.16 * s, 0.17, 0.33); head.add(e); }
  }
  if (!heads.get(animal)) { // chưa có pack đầu thú → đầu cầu đơn giản để thú không bị mất đầu
    const skull = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.48, 18, 14), toon(def.color))); skull.scale.set(1.08, 0.92, 1); skull.position.y = 0.06; skull.castShadow = true; head.add(skull);
    const muz = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), toon(animal === "pig" ? "#e88aa0" : "#f3e2c8"))); muz.scale.set(1.2, 0.8, 0.9); muz.position.set(0, -0.12, 0.42); if (animal !== "panda" && animal !== "pig") head.add(muz);
  }
  const asset = heads.get(animal);
  if (asset) {
    head.clear();
    const mat = headMaterial(asset.map, asset.tint, skin);
    mat.userData.shared = true;
    const hm = withOutline(new THREE.Mesh(asset.geo, mat), 1.04);
    if (!baked) { hm.scale.setScalar(1.3); hm.position.set(0, 0.1, 0.05); } hm.castShadow = true; // Pack007: đầu đã bake đúng tỉ lệ/vị trí
    head.add(hm);
  }
  if (!asset) { const fb = new THREE.Group(); fb.position.y = 0.55 - HEAD_Y; head.children.slice().forEach((c) => fb.add(c)); head.add(fb); } // đầu dựng tay (không có asset) vẽ quanh tâm cũ
  const armM = toon(def.color);
  const arm = (side: -1 | 1) => { const ap = side < 0 ? P?.armR : (P?.armL ?? P?.armR); return withOutline(new THREE.Mesh(ap ? ap.geometry : new THREE.CapsuleGeometry(0.12, 0.35, 4, 8), ap ? (partMaterial(ap.material, def, skin?.accent, skin?.glow, skin) as THREE.Material) : armM)); }; // mỗi tay dùng lưới riêng (đối xứng gương)
  const armR = arm(-1), armL = arm(1);
  armR.position.set(-ARM.x, ARM.y - 0.17, 0.05);
  armL.position.set(ARM.x, ARM.y - 0.17, 0.05);
  root.add(armR, armL);
  // đuôi + chi tiết riêng (gai lưng cá sấu…): baked trong không gian root, đuôi vẫy theo vận tốc
  let tail: THREE.Object3D | undefined; const extras: THREE.Object3D[] = [];
  for (const k of ["tail", "extra"] as const) {
    const p = P?.[k]; if (!p) continue;
    const m = withOutline(new THREE.Mesh(p.geometry, partMaterial(p.material, def, skin?.accent, skin?.glow, skin) as THREE.Material), 1.06);
    m.castShadow = true; torso.add(m);
    if (k === "tail") tail = m; else extras.push(m);
  }
  const bag = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), toon("#ffd23f")));
  bag.position.set(0, 0.1, -0.5);
  bag.visible = false;
  root.add(bag);
  const stars = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 16), new THREE.MeshBasicMaterial({ color: 0xffee55 }));
  stars.rotation.x = Math.PI / 2;
  stars.position.y = 1.15;
  stars.visible = false;
  root.add(stars);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.75, 24), new THREE.MeshBasicMaterial({ color: 0xff3344, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.92;
  ring.visible = false;
  root.add(ring);
  const label = makeLabel((settings.teamSymbols ? TEAM_SYMBOLS[team] + " " : "") + name, TEAM_COLORS[team], frameId, avatarUrl);
  root.add(label);
  // chân
  const footM = toon(animal === "tiger" ? "#2f6b37" : "#3a2a20");
  const feet = [-1, 1].map((s) => {
    const fp = s < 0 ? P?.footR : P?.footL;
    const f = withOutline(new THREE.Mesh(fp ? fp.geometry : new THREE.SphereGeometry(0.16, 10, 8), fp ? (partMaterial(fp.material, def, skin?.accent, skin?.glow, skin) as THREE.Material) : footM));
    if (!fp) f.scale.set(1, 0.6, 1.4);
    f.position.set(0.2 * s, -0.9, 0.05);
    root.add(f);
    return f;
  });
/** Dựng 8 model 3D vũ khí cận chiến/ném (Party Animals style) dễ nhận biết ngay khi cầm trên tay */
function makeWeaponModels(): { group: THREE.Group; map: Record<string, THREE.Object3D> } {
  const group = new THREE.Group();
  const map: Record<string, THREE.Object3D> = {};
  const add = (name: string, build: (g: THREE.Group) => void) => {
    const g = new THREE.Group();
    build(g);
    g.visible = false;
    group.add(g);
    map[name] = g;
  };

  // 1. Cá khổng lồ
  add("fish", (g) => {
    const body = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), toon("#ff8f3d")));
    body.scale.set(0.65, 1.85, 0.95);
    body.position.set(0, 0.42, 0);
    const tail = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.34, 4), toon("#ff6b1a")));
    tail.rotation.x = Math.PI;
    tail.position.set(0, 0.02, 0);
    const fin = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), toon("#ffd166")));
    fin.rotation.x = -Math.PI * 0.45;
    fin.position.set(0, 0.48, -0.2);
    const eyeM = toon("#181a28");
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeM);
      e.position.set(s * 0.13, 0.68, 0.08);
      g.add(e);
    }
    g.add(body, tail, fin);
  });

  // 2. Gậy bóng chày
  add("bat", (g) => {
    const shaft = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.045, 1.05, 10), toon("#c8934f")));
    shaft.position.set(0, 0.5, 0);
    const grip = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.28, 10), toon("#2b2d42")));
    grip.position.set(0, 0.08, 0);
    const cap = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), toon("#c8934f")));
    cap.position.set(0, 1.02, 0);
    g.add(shaft, grip, cap);
  });

  // 3. Chảo sắt
  add("pan", (g) => {
    const handle = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.48, 8), toon("#2b2f38")));
    handle.position.set(0, 0.2, 0);
    const rim = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.11, 16), toon("#3c424d")));
    rim.rotation.z = Math.PI / 2;
    rim.rotation.y = Math.PI / 2;
    rim.position.set(0, 0.68, 0);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.04, 16), toon("#1f232a"));
    inner.rotation.z = Math.PI / 2;
    inner.rotation.y = Math.PI / 2;
    inner.position.set(0, 0.68, 0.045);
    g.add(handle, rim, inner);
  });

  // 4. Bóng nước
  add("balloon", (g) => {
    const ball = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), toon("#38bdf8")));
    ball.scale.set(1, 1.12, 1);
    ball.position.set(0, 0.34, 0);
    const knot = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 8), toon("#0284c7")));
    knot.position.set(0, 0.02, 0);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), toon("#e0f2fe"));
    shine.position.set(0.11, 0.46, 0.18);
    g.add(ball, knot, shine);
  });

  // 5. Xẻng sắt
  add("shovel", (g) => {
    const stick = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.85, 8), toon("#a97442")));
    stick.position.set(0, 0.38, 0);
    const blade = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.06), toon("#94a3b8")));
    blade.position.set(0, 0.96, 0);
    const tip = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.22, 4), toon("#cbd5e1")));
    tip.rotation.y = Math.PI / 4;
    tip.position.set(0, 1.24, 0);
    g.add(stick, blade, tip);
  });

  // 6. Búa tạ
  add("hammer", (g) => {
    const shaft = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.95, 8), toon("#8b5a2b")));
    shaft.position.set(0, 0.44, 0);
    const head = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.62), toon("#475569")));
    head.position.set(0, 0.95, 0);
    const band = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.14), toon("#fbbf24")));
    band.position.set(0, 0.95, 0);
    g.add(shaft, head, band);
  });

  // 7. Kẹo mút khổng lồ
  add("lollipop", (g) => {
    const stick = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.68, 8), toon("#f8fafc")));
    stick.position.set(0, 0.3, 0);
    const candy = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.13, 18), toon("#ff4d94")));
    candy.rotation.x = Math.PI / 2;
    candy.position.set(0, 0.88, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 8, 18), toon("#ffffff"));
    ring.position.set(0, 0.88, 0.055);
    const ringB = ring.clone();
    ringB.position.z = -0.055;
    g.add(stick, candy, ring, ringB);
  });

  // 8. Cây thụt bồn cầu
  add("plunger", (g) => {
    const stick = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.82, 8), toon("#d4a373")));
    stick.position.set(0, 0.36, 0);
    const cup = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), toon("#e63946")));
    cup.rotation.x = Math.PI;
    cup.position.set(0, 0.94, 0);
    g.add(stick, cup);
  });

  return { group, map };
}

  // Model glTF thật (nếu có) thay phần thân dựng khối
  const { group: fish, map: weapons } = makeWeaponModels();
  fish.visible = false;
  const model = articulated ? null : instantiate(animal);
  const headSock = new THREE.Group();
  const backSock = new THREE.Group();
  const handSock = new THREE.Group();
  const orbitSock = new THREE.Group();
  orbitSock.position.set(0.85, 0.25, 0);
  root.add(orbitSock);

  if (model) {
    for (const o of [body, belly, head, armR, armL, ...feet]) o.visible = false;
    if (model.byClip) model.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = partMaterial(m.material, def, skin?.accent, skin?.glow, skin); }); // thú có xương: vẫn toon + skin như thú khối
    root.add(model.root);
    // Gắn trực tiếp vào root (bên tay phải) để KHÔNG bị ẩn theo armR.visible = false
    fish.position.set(0.46, -0.18, 0.28);
    fish.rotation.set(0.55, 0, -0.22);
    root.add(fish);

    const headBone = model.root.getObjectByName("head");
    if (headBone) { headSock.position.set(0, 0.38, 0.02); headBone.add(headSock); }
    else { headSock.position.set(0, 0.85, 0.02); model.root.add(headSock); }

    const spineBone = model.root.getObjectByName("spine");
    if (spineBone) { backSock.position.set(0, 0.14, -0.34); spineBone.add(backSock); }
    else { backSock.position.set(0, 0.14, -0.34); model.root.add(backSock); }

    const handBone = model.root.getObjectByName("shoulderR");
    if (handBone) { handSock.position.set(-0.08, -0.24, 0.24); handSock.rotation.set(0.55, 0, -0.22); handBone.add(handSock); }
    else { handSock.position.set(0.46, -0.18, 0.28); handSock.rotation.set(0.55, 0, -0.22); root.add(handSock); }
  } else {
    fish.position.set(0, -0.32, 0.14);
    fish.rotation.set(1.1, 0, 0);
    armR.add(fish);

    headSock.position.set(0, 0.42, 0.02);
    head.add(headSock);
    backSock.position.set(0, 0.12, -0.38);
    torso.add(backSock);
    handSock.position.set(0, -0.32, 0.16);
    handSock.rotation.set(1.1, 0, 0);
    armR.add(handSock);
  }
  // Pack heads are baked around the neck pivot, not around their visual center.
  // Measure the visible head/model before attaching loot instead of assuming a fixed 0.42m offset.
  const headBounds = new THREE.Box3().setFromObject(model?.root ?? head);
  if (!headBounds.isEmpty() && headSock.parent) {
    const top = headSock.parent.getWorldPosition(new THREE.Vector3());
    // Leave room for the idle/running head pose, whose skinned bounds move above the rest pose.
    top.y = headBounds.max.y + 0.12;
    headSock.position.copy(headSock.parent.worldToLocal(top));
  }
  const sockets: Record<LootSocket, THREE.Group> = {
    head: headSock,
    back: backSock,
    orbit: orbitSock,
    hand: handSock,
  };
  const z = (): Spring => ({ x: 0, v: 0 });
  return {
    root, head, armR, armL, torso, tail, extras, bag, label, labelText: name, stars, ring, body, animal, skin: skinId, frame: frameId, fx: fxId, avatar: avatarUrl, fxT: 0, flashUntil: 0, model, feet, fish, weapons,
    sockets, equippedReq: 0,
    clip: { name: "Idle_Loop", t: 0, fromPose: newPose(), fade: 1, punchPrev: false, punchAlt: false, divePrev: false, airT: 0 }, pose: newPose(), tgt: newPose(),
    prevPos: null, vel: new THREE.Vector3(), sp: { armR: z(), armL: z(), armOut: z(), head: z(), headSide: z(), lean: z() }, phase: 0,
  };
}

const LOOT_GEM_GEO = new THREE.OctahedronGeometry(0.22, 0);
const LOOT_AURA_GEO = new THREE.RingGeometry(0.22, 0.3, 20);
const LOOT_NFT_CARD_GEO = new THREE.PlaneGeometry(0.44, 0.44);
const LOOT_NFT_FRAME_GEO = new THREE.BoxGeometry(0.5, 0.5, 0.04);
[LOOT_GEM_GEO, LOOT_AURA_GEO, LOOT_NFT_CARD_GEO, LOOT_NFT_FRAME_GEO].forEach((g) => (g.userData.shared = true));

const LOOT_GEM_MAT: Record<LootRarity, THREE.MeshBasicMaterial> = {
  common: new THREE.MeshBasicMaterial({ color: RARITY_META.common.color }),
  uncommon: new THREE.MeshBasicMaterial({ color: RARITY_META.uncommon.color }),
  rare: new THREE.MeshBasicMaterial({ color: RARITY_META.rare.color }),
  epic: new THREE.MeshBasicMaterial({ color: RARITY_META.epic.color }),
  legendary: new THREE.MeshBasicMaterial({ color: RARITY_META.legendary.color }),
};
const LOOT_AURA_MAT: Record<LootRarity, THREE.MeshBasicMaterial> = {
  common: new THREE.MeshBasicMaterial({ color: RARITY_META.common.color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
  uncommon: new THREE.MeshBasicMaterial({ color: RARITY_META.uncommon.color, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
  rare: new THREE.MeshBasicMaterial({ color: RARITY_META.rare.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  epic: new THREE.MeshBasicMaterial({ color: RARITY_META.epic.color, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
  legendary: new THREE.MeshBasicMaterial({ color: RARITY_META.legendary.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
};
Object.values(LOOT_GEM_MAT).forEach((m) => (m.userData.shared = true));
Object.values(LOOT_AURA_MAT).forEach((m) => (m.userData.shared = true));

const LOOT_SOCKET_SCALE: Record<LootSocket, number> = {
  head: 0.48,
  back: 0.68,
  orbit: 0.42,
  hand: 0.72,
};

function makeLootAura(rarity: LootRarity): THREE.Object3D {
  const g = new THREE.Group();
  const r1 = new THREE.Mesh(LOOT_AURA_GEO, LOOT_AURA_MAT[rarity]);
  r1.rotation.x = Math.PI / 2;
  g.add(r1);
  if (rarity === "epic" || rarity === "legendary") {
    const r2 = new THREE.Mesh(LOOT_AURA_GEO, LOOT_AURA_MAT[rarity]);
    r2.scale.setScalar(1.22);
    g.add(r2);
  }
  return g;
}

function cloneLootForSocket(template: THREE.Group, socket: LootSocket) {
  const clone = template.clone(true);
  clone.scale.setScalar(LOOT_SOCKET_SCALE[socket]);
  if (socket === "head") {
    const bounds = new THREE.Box3().setFromObject(clone);
    if (!bounds.isEmpty()) clone.position.y -= bounds.min.y;
  }
  return clone;
}

export function syncEquippedLoot(v: AnimalView, eq: EquippedLootVisual | null | undefined) {
  const nextKey = eq ? `${eq.itemId}:${eq.rarity}:${eq.socket}` : "";
  if (v.equippedKey === nextKey) return;
  v.equippedKey = nextKey;
  v.equippedVisual = eq ?? null;
  const reqId = ++v.equippedReq;

  if (v.equippedNode) {
    v.equippedNode.parent?.remove(v.equippedNode);
    disposeTree(v.equippedNode);
    v.equippedNode = undefined;
  }
  if (v.equippedAura) {
    v.equippedAura.parent?.remove(v.equippedAura);
    disposeTree(v.equippedAura);
    v.equippedAura = undefined;
  }
  if (!eq) return;

  const sock = v.sockets[eq.socket] ?? v.sockets.orbit;
  const aura = makeLootAura(eq.rarity);
  sock.add(aura);
  v.equippedAura = aura;

  const def = ITEM_BY_ID[eq.itemId];
  if (def?.category === "nft") {
    const group = new THREE.Group();
    const frame = new THREE.Mesh(LOOT_NFT_FRAME_GEO, LOOT_GEM_MAT[eq.rarity]);
    const faceMat = LOOT_GEM_MAT[eq.rarity];
    const front = new THREE.Mesh(LOOT_NFT_CARD_GEO, faceMat);
    front.position.z = 0.025;
    const back = new THREE.Mesh(LOOT_NFT_CARD_GEO, faceMat);
    back.position.z = -0.025;
    back.rotation.y = Math.PI;
    group.add(frame, front, back);
    sock.add(group);
    v.equippedNode = group;
    void loadNftTexture(eq.itemId).then((tex) => {
      if (!tex || v.equippedReq !== reqId || v.rag?.dead) return;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
      front.material = mat;
      back.material = mat;
    });
    return;
  }

  const cached = lootModels.get(eq.itemId);
  if (cached) {
    const clone = cloneLootForSocket(cached, eq.socket);
    sock.add(clone);
    v.equippedNode = clone;
    return;
  }

  const placeholder = new THREE.Mesh(LOOT_GEM_GEO, LOOT_GEM_MAT[eq.rarity]);
  sock.add(placeholder);
  v.equippedNode = placeholder;

  if (!lootModels.has(eq.itemId)) {
    void loadLootModel(eq.itemId).then((tpl) => {
      if (!tpl || v.equippedReq !== reqId || v.rag?.dead) return;
      if (v.equippedNode) {
        v.equippedNode.parent?.remove(v.equippedNode);
        disposeTree(v.equippedNode);
      }
      const clone = cloneLootForSocket(tpl, eq.socket);
      sock.add(clone);
      v.equippedNode = clone;
    });
  }
}

export function animateEquippedLoot(v: AnimalView, time: number) {
  if (!v.equippedVisual) return;
  if (v.equippedVisual.socket === "orbit") {
    const a = time * 1.9 + v.phase;
    v.sockets.orbit.position.set(Math.cos(a) * 0.85, 0.25 + Math.sin(time * 2.6 + v.phase) * 0.14, Math.sin(a) * 0.85);
    v.sockets.orbit.rotation.y = -a + time * 1.4;
  }
  if (v.equippedAura) {
    v.equippedAura.rotation.z = time * 1.6;
    if (v.equippedVisual.rarity === "epic" || v.equippedVisual.rarity === "legendary") {
      const s = 1 + Math.sin(time * 4.2 + v.phase) * 0.08;
      v.equippedAura.scale.setScalar(s);
    }
  }
}

(window as any).__makeAnimal = makeAnimal; // debug: dựng thú để chụp ảnh

