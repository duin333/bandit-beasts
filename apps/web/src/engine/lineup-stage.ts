import * as THREE from 'three';
import type { LobbyPlayer } from '@bb/shared';
import { makeAnimal, disposeAnimalView, type AnimalView } from './scene-kit';
import { createLineupDecor, disposeLineupDecor } from './lineup-decor';
import { loadModel, playClip } from './models';
import { tr } from '../i18n/i18n';
import { Vfx } from './vfx';
import { drawCosmeticFx } from './cosmetic-vfx';
import { isTSLFurEnabled } from './fur-shell';
import { isMobilePlatform } from '../state/settings';

let markers: Promise<THREE.Texture[]> | undefined;
function makeCheckTex(checked: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!;
  g.beginPath();
  g.arc(48, 48, 38, 0, Math.PI * 2);
  g.fillStyle = checked ? '#10b981' : 'rgba(255,255,255,0.78)';
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#ffffff';
  g.stroke();
  if (checked) {
    g.beginPath();
    g.moveTo(31, 49); g.lineTo(43, 61); g.lineTo(66, 36);
    g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#ffffff';
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const readyMarkers = () => markers ??= Promise.resolve([makeCheckTex(false), makeCheckTex(true)]);

function makeStudioBackdrop(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#62b6ff');
  g.addColorStop(0.45, '#a8dcff');
  g.addColorStop(0.78, '#e3f3ff');
  g.addColorStop(1.0, '#ffe9c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Own scene/camera, shared game renderer. No extra context, RAF or input listeners. */
export class LineupStage {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  private bgTex = makeStudioBackdrop();
  private floor = new THREE.Mesh(
    new THREE.CylinderGeometry(7, 7, 0.2, 48),
    new THREE.MeshStandardMaterial({ color: 0xf4ede0, roughness: 0.85 }),
  );
  private studioGround = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.95 }),
  );
  private rows: Array<{ view: AnimalView; ready: THREE.Sprite }> = [];
  private vfx: Vfx;
  private decor: THREE.Group | null = null;
  private decorReady: Promise<void>;
  private signature = '';
  private revision = 0;
  private disposed = false;

  constructor() {
    this.scene.background = this.bgTex;
    this.scene.fog = new THREE.Fog(0xdbeafe, 24, 58);

    // Balanced cozy locker-room lighting (rich contrast, no washed-out highlights)
    this.scene.add(new THREE.HemisphereLight('#fff4e0', '#7a6855', 1.15));
    const key = new THREE.DirectionalLight('#ffefd6', 1.35);
    key.position.set(5, 9, 8);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight('#bfd8f5', 0.48);
    fill.position.set(-7, 5, 6);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight('#ffd6a0', 0.35);
    rim.position.set(0, 5, -7);
    this.scene.add(rim);

    this.studioGround.rotation.x = -Math.PI / 2;
    this.studioGround.position.y = -0.22;
    this.scene.add(this.studioGround);

    this.floor.position.y = -0.1;
    this.scene.add(this.floor);
    this.camera.position.set(0, 3.4, 11.5);
    this.camera.lookAt(0, 1.35, 0);
    this.vfx = new Vfx(this.scene, isMobilePlatform, isTSLFurEnabled());

    this.decorReady = createLineupDecor().then(decor => {
      if (this.disposed) { disposeLineupDecor(decor); return; }
      this.decor = decor;
      this.scene.add(decor);
      this.floor.visible = false;
    }).catch(error => { console.warn('[lineup] stage props could not load', error); });
  }

  async sync(players: readonly LobbyPlayer[], myId: string) {
    const signature = JSON.stringify([players.slice(0, 8), myId, tr('Bạn')]);
    if (signature === this.signature || this.disposed) return;
    this.signature = signature;
    const revision = ++this.revision;
    await Promise.all([this.decorReady, ...players.slice(0, 8).map(player => loadModel(player.animal))]);
    const maps = await readyMarkers();
    if (this.disposed || revision !== this.revision) return;
    this.clear();
    const visible = players.slice(0, 8);
    const spacing = visible.length <= 4 ? 2.2 : 1.9;
    visible.forEach((player, index) => {
      const view = makeAnimal(
        player.animal,
        player.team % 4,
        `${player.name}${player.id === myId ? ' · ' + tr('Bạn') : ''}`,
        player.skin,
        player.frame,
        player.fx,
      );
      view.root.position.set((index - (visible.length - 1) / 2) * spacing, 0.95, 0);
      view.root.rotation.y = 0.08;
      view.fxSlots = player.fxSlots;
      this.scene.add(view.root);
      if (view.model) playClip(view.model, 'Idle_Loop');
      const ready = new THREE.Sprite(new THREE.SpriteMaterial({ map: maps[player.ready ? 1 : 0], depthTest: false }));
      ready.scale.set(0.42, 0.42, 1);
      ready.position.copy(view.root.position).add(new THREE.Vector3(0, 2.38, 0));
      this.scene.add(ready);
      this.rows.push({ view, ready });
    });
  }

  render(renderer: THREE.WebGLRenderer, dt: number) {
    const size = renderer.getSize(new THREE.Vector2());
    this.camera.aspect = size.x / Math.max(1, size.y);
    this.camera.updateProjectionMatrix();
    const count = Math.max(1, this.rows.length);
    const halfSpan = Math.max(3.6, (count - 1) * 1.1 + 2.4);
    const distByWidth = halfSpan / (Math.tan(THREE.MathUtils.degToRad(17)) * Math.max(0.8, this.camera.aspect));
    const z = Math.max(10.5, Math.min(18.5, distByWidth));
    const y = THREE.MathUtils.lerp(3.1, 4.4, (z - 10.5) / 8);
    this.camera.position.set(0, y, z);
    this.camera.lookAt(0, 1.35, 0);
    if (isTSLFurEnabled()) this.vfx.enableTSL();
    this.vfx.beginCosmeticFrame();
    const time = performance.now() / 1000;
    for (const row of this.rows) {
      row.view.root.userData.updateAnimalFur?.();
      row.view.model?.mixer?.update(Math.min(dt, 0.05));
      drawCosmeticFx(this.vfx, row.view, dt, time, false, () => 0, true);
    }
    this.vfx.update(Math.min(dt, 0.05));
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }

  private clear() {
    for (const { view, ready } of this.rows) {
      disposeAnimalView(view);
      view.root.removeFromParent();
      ready.removeFromParent();
      (ready.material as THREE.SpriteMaterial).dispose();
    }
    this.rows = [];
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.revision++;
    this.clear();
    if (this.decor) disposeLineupDecor(this.decor);
    this.bgTex.dispose();
    this.floor.geometry.dispose();
    (this.floor.material as THREE.Material).dispose();
    this.studioGround.geometry.dispose();
    (this.studioGround.material as THREE.Material).dispose();
  }
}
