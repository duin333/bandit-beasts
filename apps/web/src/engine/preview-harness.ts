import * as THREE from 'three';
import { ANIMALS, SKINS, type AnimalId, type SkinId } from '@bb/shared';
import { loadModel, instantiate, playClip, type ModelInstance } from './models';
import { partMaterial, skinTimeU } from './scene-kit';
import { attachFurShells, type FurHandle, type FurShellCount } from './fur-shell';
import { previewFixtures } from './preview-fixtures';

const stage = document.querySelector<HTMLElement>('#stage')!;
const fixtureSelect = document.querySelector<HTMLSelectElement>('#fixture')!;
const shellSelect = document.querySelector<HTMLSelectElement>('#shells')!;
const status = document.querySelector<HTMLElement>('#status')!;
const output = document.querySelector<HTMLElement>('#snapshot')!;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#b9dce9');
scene.add(new THREE.HemisphereLight('#ffffff', '#7293aa', 2.1));
const key = new THREE.DirectionalLight('#fff0d6', 2.4); key.position.set(3, 5, 4); scene.add(key);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 30); camera.position.set(2.6, 1.5, 4); camera.lookAt(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.toneMapping = THREE.NoToneMapping;
stage.append(renderer.domElement);
let scale = 1, model: ModelInstance | null = null, fur: FurHandle | null = null;
let owned: THREE.Material[] = [], running = true, raf = 0, last = performance.now(), time = 0, disposed = false;
let shellCount: FurShellCount = 5;
let animalId: AnimalId = 'bear', skinId: SkinId | undefined = 'sakura';
const errors: string[] = [];
renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
  errors.push([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].join('\n'));
  document.querySelector('#error')!.textContent = errors.join('\n');
};

function closeBeast() {
  fur?.dispose(); fur = null;
  if (model) {
    model.mixer?.stopAllAction(); model.mixer?.uncacheRoot(model.root);
    const skeletons = new Set<THREE.Skeleton>();
    model.root.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skeletons.add((o as THREE.SkinnedMesh).skeleton); });
    for (const skeleton of skeletons) skeleton.dispose();
    model.root.removeFromParent(); model = null;
  }
  for (const mat of owned) mat.dispose(); owned = [];
  renderer.render(scene, camera);
}

function openBeast() {
  closeBeast(); model = instantiate(animalId);
  if (!model?.mixer) throw new Error(`Animated ${animalId} GLB did not load`);
  const skin = skinId ? SKINS[skinId] : undefined;
  model.root.traverse(o => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    mesh.material = partMaterial(mesh.material, ANIMALS[animalId], skin?.accent, skin?.glow, skin);
    owned.push(...(Array.isArray(mesh.material) ? mesh.material : [mesh.material]));
  });
  playClip(model, 'Jog_Fwd_Loop');
  if (!model.actions.Jog_Fwd_Loop) throw new Error('Bear is missing Jog_Fwd_Loop');
  fur = attachFurShells(model.root, shellCount); scene.add(model.root);
  renderer.compile(scene, camera); renderer.render(scene, camera);
  status.textContent = `${animalId} · ${skinId ?? 'default'} / ${skin?.pattern ?? 'none'} · ${shellCount} shells`;
}

function selectFixture(index: number) {
  const fixture = previewFixtures[index]; if (!fixture) throw new Error('Unknown fixture');
  fixtureSelect.value = String(index);
  document.querySelector('#badge')!.textContent = fixture.id.replaceAll('/', ' · ');
  output.textContent = JSON.stringify({ ...fixture.snapshot.modeState, mechanics: fixture.snapshot.mechanics?.map(m => `${m.kind}:${m.phase}`) }, null, 2);
  return fixture;
}
previewFixtures.forEach((fixture, index) => fixtureSelect.add(new Option(fixture.id, String(index))));
fixtureSelect.onchange = () => { selectFixture(Number(fixtureSelect.value)); };
shellSelect.onchange = () => { setShells(Number(shellSelect.value) as FurShellCount); };
function setShells(count: FurShellCount) {
  if (![0, 3, 5].includes(count)) throw new Error('Invalid shell count');
  shellCount = count; shellSelect.value = String(count); openBeast();
}
document.querySelector<HTMLButtonElement>('#motion')!.onclick = e => {
  running = !running; (e.currentTarget as HTMLButtonElement).textContent = running ? 'Tạm dừng' : 'Chạy animation';
};
document.querySelector<HTMLButtonElement>('#reopen')!.onclick = () => { openBeast(); };
function resize() {
  const width = stage.clientWidth, height = stage.clientHeight;
  renderer.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), false);
  camera.aspect = width / height; camera.updateProjectionMatrix();
}
const observer = new ResizeObserver(resize); observer.observe(stage); resize();
function render(now: number) {
  if (disposed) return;
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  if (running && !document.hidden) { time += dt; model?.mixer?.update(dt); skinTimeU.value = time; }
  renderer.render(scene, camera); raf = requestAnimationFrame(render);
}
function stats() {
  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  return { shells: shellCount, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    animal: animalId, skin: skinId,
    geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
    programs: renderer.info.programs?.length, animationTime: model?.mixer?.time, errors: [...errors],
    gpu: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    width: renderer.domElement.width, height: renderer.domElement.height,
    skeletonsShared: fur?.shells.every(shell => !(shell instanceof THREE.SkinnedMesh) || shell.skeleton === (shell.parent as THREE.SkinnedMesh).skeleton),
  };
}
async function gpuSample(): Promise<number | null> {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) return null;
  const query = gl.createQuery()!;
  gl.beginQuery(ext.TIME_ELAPSED_EXT, query); renderer.render(scene, camera); gl.endQuery(ext.TIME_ELAPSED_EXT);
  return new Promise(resolve => {
    const deadline = performance.now() + 3000;
    const poll = () => {
      if (gl.getParameter(ext.GPU_DISJOINT_EXT) || performance.now() > deadline) { gl.deleteQuery(query); resolve(null); }
      else if (gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
        const ms = Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6; gl.deleteQuery(query); resolve(ms);
      } else setTimeout(poll, 16);
    }; poll();
  });
}
function dispose() {
  if (disposed) return; disposed = true; cancelAnimationFrame(raf); observer.disconnect();
  window.removeEventListener('pagehide', dispose);
  fixtureSelect.onchange = shellSelect.onchange = null;
  document.querySelector<HTMLButtonElement>('#motion')!.onclick = null;
  document.querySelector<HTMLButtonElement>('#reopen')!.onclick = null;
  closeBeast(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
}
await loadModel('bear'); openBeast(); selectFixture(0); raf = requestAnimationFrame(render);
window.addEventListener('pagehide', dispose, { once: true });
// Test API exists only in the isolated preview entry, never on the main game page.
const api = { ready: true, fixtures: previewFixtures.map(f => f.id), selectFixture, setShells, stats, gpuSample,
  animals: Object.keys(ANIMALS), skins: Object.keys(SKINS),
  async setAsset(animal: AnimalId, skin: SkinId | 'default') {
    if (!Object.hasOwn(ANIMALS, animal) || (skin !== 'default' && !Object.hasOwn(SKINS, skin))) throw new Error('Unknown beast or skin');
    await loadModel(animal); animalId = animal; skinId = skin === 'default' ? undefined : skin; openBeast();
  },
  async capture(width = 512, height = 512) {
    const resume = running, aspect = camera.aspect;
    const target = new THREE.WebGLRenderTarget(width, height);
    target.texture.colorSpace = THREE.SRGBColorSpace;
    running = false;
    try {
      model?.mixer?.setTime(0); skinTimeU.value = 0;
      camera.aspect = width / height; camera.updateProjectionMatrix();
      await renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      const pixels = new Uint8Array(width * height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      const colors = new Set<number>();
      for (let i = 0; i < pixels.length; i += 64) colors.add((pixels[i] << 16) | (pixels[i+1] << 8) | pixels[i+2]);
      if (colors.size < 8 || errors.length) throw new Error('Blank preview or shader error');
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d')!, frame = context.createImageData(width, height);
      for(let y=0;y<height;y++) frame.data.set(pixels.subarray(y*width*4,(y+1)*width*4),(height-y-1)*width*4);
      context.putImageData(frame,0,0); return canvas.toDataURL('image/png');
    } finally {
      renderer.setRenderTarget(null); target.dispose(); camera.aspect = aspect; camera.updateProjectionMatrix();
      running = resume; skinTimeU.value = time;
    }
  },
  setScale(value: number) { scale = value; resize(); }, closeBeast, openBeast, dispose };
Object.assign(window, { __b0: api });
