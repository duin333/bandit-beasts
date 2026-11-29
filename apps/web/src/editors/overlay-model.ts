import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { SOLANA_CRATES } from "@bb/shared";

let request = 0, frame = 0, lastFrame = 0, expires = 0;
let target: HTMLElement | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
let loaded: Promise<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; model: THREE.Object3D; env: THREE.Texture }> | undefined;

function load() {
  return loaded ??= (async () => {
    const gltf = await new GLTFLoader().loadAsync(SOLANA_CRATES[0].glb);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(128, 128); renderer.setPixelRatio(1); renderer.domElement.dataset.alertModel = "crate";
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
    const scene = new THREE.Scene(); scene.environment = env;
    scene.add(new THREE.AmbientLight(0xffffff, 1.8));
    const light = new THREE.DirectionalLight(0xffffff, 3); light.position.set(2, 4, 3); scene.add(light);
    const model = new THREE.Group(), object = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(object), size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
    const scale = 1.8 / Math.max(size.x, size.y, size.z, 0.001);
    object.scale.setScalar(scale); object.position.copy(center.multiplyScalar(-scale)); model.add(object); scene.add(model);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 50); camera.position.set(0, 0.4, 3.8); camera.lookAt(0, 0, 0);
    return { renderer, scene, camera, model, env };
  })().catch(error => { loaded = undefined; throw error; });
}
export async function showAlertModel(element: HTMLElement) {
  const version = ++request, view = await load();
  if (version !== request || !element.isConnected) return;
  target?.classList.remove("don-preview"); target = element;
  element.classList.add("don-preview"); element.prepend(view.renderer.domElement);
  clearTimeout(idle); expires = performance.now() + 8000;
  if (frame) cancelAnimationFrame(frame);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tick = (now: number) => {
    frame = 0;
    if (!target?.isConnected || now > expires) {
      idle = setTimeout(() => {
        view.renderer.dispose(); view.renderer.forceContextLoss(); view.env.dispose();
        view.model.traverse(o => { const mesh = o as THREE.Mesh; mesh.geometry?.dispose(); if (mesh.material) for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose(); });
        loaded = undefined;
      }, 60000);
      return;
    }
    if (now - lastFrame >= 1000 / 30 || reduced) {
      view.model.rotation.set(0.18, reduced ? -0.5 : now * 0.0008, 0);
      view.model.position.y = reduced ? 0 : Math.sin(now * 0.003) * 0.07;
      view.renderer.render(view.scene, view.camera); lastFrame = now;
    }
    if (!reduced) frame = requestAnimationFrame(tick);
  };
  tick(performance.now());
}
