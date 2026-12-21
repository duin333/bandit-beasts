// Ảnh preview 3D cho card thú / map: render một lần bằng renderer ngoài màn hình rồi cache thành data-URL.
// Thú có 12 khung xoay 360° (sinh lười khi rê chuột) → card "xoay" khi hover mà không tốn GPU lúc chơi.
import * as THREE from "three";
import { MAPS, mapForMode, type ModeId, TEAM_COLORS, type AnimalId, type MapId, type SkinId } from "@bb/shared";
import { makeAnimal } from "./scene";
import { disposeAnimalView } from './scene-kit';
import { staticPreview } from './preview-manifest';
import {PreviewQueue} from './preview-queue';

const SIZE = 256;
let rr: THREE.WebGLRenderer | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;

function renderer() {
  if (!rr) {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    rr = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    rr.setSize(SIZE, SIZE, false);
    rr.setPixelRatio(1);
  }
  // giải phóng context WebGL phụ sau khi dùng xong một lúc, để trận đấu không phải gánh thêm
  clearTimeout(idle);
  idle = setTimeout(() => { rr?.dispose(); rr?.forceContextLoss(); rr = null; }, 20000);
  return rr;
}

const lights = (s: THREE.Scene) => {
  s.add(new THREE.HemisphereLight("#ffe9cf", "#5a4a7a", 1.5));
  const d = new THREE.DirectionalLight("#fff1d6", 2.4);
  d.position.set(2, 4, 3);
  s.add(d);
};

const animalCache = new Map<string, string[]>();

/** 12 khung xoay của một con thú (đội màu `team`) */
export function animalFrames(id: AnimalId, team = 0, count = 12): string[] {
  const key = `${id}:${team}:${count}`;
  const hit = animalCache.get(key);
  if (hit) return hit;
  const r = renderer();
  const scene = new THREE.Scene();
  lights(scene);
  const a = makeAnimal(id, team, "");
  a.label.visible = false;
  a.stars.visible = false; a.ring.visible = false; a.bag.visible = false; a.fish.visible = false;
  a.root.position.y = -0.2;
  scene.add(a.root);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  cam.position.set(0, 0.9, 4.2);
  cam.lookAt(0, 0.35, 0);
  const frames: string[] = [];
  for (let i = 0; i < count; i++) {
    a.root.rotation.y = (i / count) * Math.PI * 2 + 0.35;
    r.render(scene, cam);
    frames.push(r.domElement.toDataURL("image/png"));
  }
  disposeAnimalView(a);
  animalCache.set(key, frames);
  return frames;
}
export const animalThumb = (id: AnimalId, _team = 0, locked = false) =>
  locked ? `/assets/avatars/beasts-locked/${id}.png` : `/assets/avatars/beasts/${id}.png`;

const skinCache = new Map<string, string>();
const skinQueue=new PreviewQueue<HTMLImageElement,{animal:AnimalId;skin:SkinId}>();
let skinRaf = 0;
export function cancelPreviewWork(){
  if(skinRaf)cancelAnimationFrame(skinRaf);skinRaf=0;skinQueue.clear();
  clearTimeout(idle);rr?.dispose();rr?.forceContextLoss();rr=null;
}
document.addEventListener('bb:screens',cancelPreviewWork);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelPreviewWork();});

/** Render ảnh preview 3D thật của thú đang mặc đúng skin (shader + họa tiết thật), cache theo animal:skin */
export function skinThumb(animal: AnimalId, skin: SkinId): string {
  const image = staticPreview('beast', animal, skin); if (image) return image;
  const key = `${animal}:${skin}`;
  const hit = skinCache.get(key);
  if (hit) return hit;
  const r = renderer();
  const scene = new THREE.Scene();
  lights(scene);
  const a = makeAnimal(animal, 0, "", skin);
  a.label.visible = false;
  a.stars.visible = false; a.ring.visible = false; a.bag.visible = false; a.fish.visible = false;
  a.root.position.y = -0.2;
  a.root.rotation.y = 0.28;
  scene.add(a.root);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  cam.position.set(0, 0.9, 4.1);
  cam.lookAt(0, 0.35, 0);
  r.render(scene, cam);
  const url = r.domElement.toDataURL("image/png");
  skinCache.set(key, url);
  disposeAnimalView(a);
  return url;
}

export function getCachedSkinThumb(animal: AnimalId, skin: SkinId): string | undefined {
  return staticPreview('beast', animal, skin) ?? skinCache.get(`${animal}:${skin}`);
}

/** Nạp lười từng đợt 4 skin/frame để mở tab Skin mượt tức thì không khựng UI */
export function queueSkinThumb(animal: AnimalId, skin: SkinId, img: HTMLImageElement) {
  img.onerror = () => { img.onerror = null; img.src = '/icon.svg'; img.classList.add('ready'); };
  const image = staticPreview('beast', animal, skin);
  if (image) { img.src = image; img.classList.add('ready'); return; }
  const hit = skinCache.get(`${animal}:${skin}`);
  if (hit) { img.src = hit; img.classList.add("ready"); return; }
  skinQueue.add(img,{animal,skin});
  if (!skinRaf) {
    const pump = () => {
      skinRaf = 0;
      skinQueue.drain(img=>!document.hidden&&img.isConnected&&img.getClientRects().length>0,(img,job)=>{
        try{img.src=skinThumb(job.animal,job.skin);}catch{img.src='/icon.svg';}
        img.classList.add('ready');
      });
      if (skinQueue.size > 0) skinRaf = requestAnimationFrame(pump);
    };
    skinRaf = requestAnimationFrame(pump);
  }
}

const STATIC_MAP_THUMBS = new Set<string>([
  "cam_ranh_sub",
  "ha_long_bay",
  "golden_bridge",
  "fansipan_peak",
  "cai_rang_market",
  "hoi_an_lantern",
  "my_dinh_arena",
  "hanoi_station",
  "ben_thanh_hall",
  "hue_citadel",
  "landmark_81",
  "ben_tre_factory",
  "factory",
  "rail_yard",
  "fairy_town",
  "suburb",
  "wild_forest",
  "toy_room",
  "foam_range",
  "moon_base",
  "sky_bank",
  "harbor_sunset",
  "pirate_isle",
]);

const mapCache = new Map<string, string>();
/** Ảnh nhìn chéo từ trên xuống của map, ưu tiên ảnh tĩnh tùy chỉnh 2.5D */
export function mapThumb(id: MapId, mode: ModeId = "duo"): string {
  if (!String(id).startsWith("custom_") && STATIC_MAP_THUMBS.has(id)) {
    return `/assets/map-thumbs/${id}.jpg`;
  }
  const image = staticPreview('map', id); if (image) return image;
  const key = id + mode;
  const hit = mapCache.get(key);
  if (hit) return hit;
  const def = mapForMode(MAPS[id], mode);
  const r = renderer();
  const scene = new THREE.Scene();
  lights(scene);
  if (def.theme.water) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: def.theme.water }));
    w.rotation.x = -Math.PI / 2; w.position.y = -3;
    scene.add(w);
  }
  const col = (k: string) => (def.theme.colors as Record<string, string>)[k] ?? "#999999";
  for (const b of def.boxes) {
    if (b.hidden) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), new THREE.MeshLambertMaterial({ color: b.c ?? col(b.kind) }));
    m.position.set(...b.pos);
    scene.add(m);
  }
  def.vaults.forEach((v, t) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), new THREE.MeshLambertMaterial({ color: TEAM_COLORS[t] }));
    m.position.set(v[0], v[1] + 1.3, v[2]);
    scene.add(m);
  });
  const s = def.half * 1.25;
  const cam = new THREE.OrthographicCamera(-s, s, s, -s, 1, 400);
  cam.position.set(def.half * 1.1, def.half * 1.5, def.half * 1.1);
  cam.lookAt(0, 0, 0);
  const bg = new THREE.Color(def.theme.sky);
  r.setClearColor(bg, 1);
  r.render(scene, cam);
  const url = r.domElement.toDataURL("image/jpeg", 0.85);
  r.setClearColor(0x000000, 0);
  scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); (m.material as THREE.Material | undefined)?.dispose?.(); });
  mapCache.set(key, url);
  return url;
}
