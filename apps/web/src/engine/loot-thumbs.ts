// Render thumbnail 3D sáng rõ từ các file .glb trong /assets/loot/{crates,keys,items}/
// Dùng RoomEnvironment (IBL) để vật liệu kim loại (chìa khóa sắt/đồng/bạc/vàng, vũ khí) phản xạ sáng bóng, không bị đen.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const SIZE = 192;
const loader = new GLTFLoader();
const cache = new Map<string, string>();
const inflight = new Map<string, Promise<string>>();

let rr: THREE.WebGLRenderer | null = null;
let envTex: THREE.Texture | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;

function getRenderer() {
  if (!rr) {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    rr = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    rr.setSize(SIZE, SIZE, false);
    rr.setPixelRatio(1);
    rr.outputColorSpace = THREE.SRGBColorSpace;
    rr.toneMapping = THREE.ACESFilmicToneMapping;
    const pmrem = new THREE.PMREMGenerator(rr);
    envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }
  clearTimeout(idle);
  idle = setTimeout(() => {
    envTex?.dispose(); envTex = null;
    rr?.dispose(); rr?.forceContextLoss(); rr = null;
  }, 30000);
  return { r: rr, env: envTex };
}

/** Tải & render 1 model .glb thành ảnh PNG trong suốt sáng rõ (cache vĩnh viễn trong phiên) */
export function lootThumb(glbUrl: string): Promise<string> {
  const hit = cache.get(glbUrl);
  if (hit) return Promise.resolve(hit);
  const pend = inflight.get(glbUrl);
  if (pend) return pend;
  const p = new Promise<string>((resolve) => {
    loader.load(
      glbUrl,
      (gltf) => {
        try {
          const { r, env } = getRenderer();
          // The wood and painted crate surfaces need less exposure than polished metal.
          const crate = glbUrl.includes("/loot/crates/");
          r.toneMappingExposure = crate ? .52 : 1.35;
          const scene = new THREE.Scene();
          if (env) scene.environment = env;
          scene.add(new THREE.HemisphereLight("#ffffff", "#cfd8f0", 2.2));
          const keyL = new THREE.DirectionalLight("#fff8eb", 2.6);
          keyL.position.set(3, 5, 4);
          scene.add(keyL);
          const fillL = new THREE.DirectionalLight("#dbeafe", 1.5);
          fillL.position.set(-4, 3, 2);
          scene.add(fillL);

          const obj = gltf.scene;
          // Làm sáng vật liệu kim loại quá tối để luôn nổi bật rõ trên thẻ kho đồ
          obj.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) {
              const std = mat as THREE.MeshStandardMaterial;
              if (std && "metalness" in std) {
                if (std.metalness > 0.65) std.metalness = 0.65;
                if (std.roughness > 0.55) std.roughness = 0.45;
                std.envMapIntensity = 1.5;
              }
            }
          });

          // Measure crates after rotation so protruding lids and feet remain in the frame.
          if (crate) obj.rotation.set(0.32, -0.58, 0);
          const box = new THREE.Box3().setFromObject(obj);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const scale = 1.75 / maxDim;
          obj.scale.setScalar(scale);
          obj.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
          if (!crate) obj.rotation.set(0.32, -0.58, 0);
          scene.add(obj);

          const cam = new THREE.PerspectiveCamera(34, 1, 0.05, 50);
          cam.position.set(0, 0.3, 3.5);
          cam.lookAt(0, 0, 0);
          r.clear();
          r.render(scene, cam);
          const url = r.domElement.toDataURL("image/png");
          obj.traverse((o) => {
            const m = o as THREE.Mesh;
            m.geometry?.dispose?.();
          });
          cache.set(glbUrl, url);
          resolve(url);
        } catch {
          resolve("");
        }
      },
      undefined,
      () => resolve(""),
    );
  }).finally(() => inflight.delete(glbUrl));
  inflight.set(glbUrl, p);
  return p;
}

const BLANK_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

/** Tự điền ảnh 3D cho tất cả <img data-glb="..."> bên trong container */
export function hydrateLootThumbs(root: ParentNode) {
  root.querySelectorAll<HTMLImageElement>("img[data-glb]").forEach((img) => {
    const url = img.dataset.glb;
    if (!url) return;
    const hit = cache.get(url);
    if (hit) { img.src = hit; return; }
    if (!img.getAttribute("src")) img.src = BLANK_SVG;
    void lootThumb(url).then((dataUrl) => {
      if (dataUrl && img.isConnected && img.dataset.glb === url) img.src = dataUrl;
    });
  });
}
