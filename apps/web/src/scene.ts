// Render Three.js: map greybox, thú dựng từ khối cơ bản (toon + viền inverted hull), xu, két, nội suy snapshot.
import * as THREE from "three";
import { ANIMALS, HARBOR_MAP, SKINS, type MapDef, type SkinId, TEAM_COLORS, type AnimalId, type Fx, type Hazard, type PlayerSnap, type Snapshot } from "@bb/shared";
import { Vfx } from "./vfx";
import { sfx } from "./audio";
import { instantiate, playAnim, type ModelInstance } from "./models";

/** Lò xo tắt dần 1 chiều: dùng cho tay/đầu "ragdoll hình ảnh" */
interface Spring { x: number; v: number }
const stepSpring = (s: Spring, target: number, k: number, c: number, dt: number) => {
  s.v += (k * (target - s.x) - c * s.v) * dt;
  s.x += s.v * dt;
};

const INTERP_DELAY = 100; // ms (2 snapshot @20Hz)

function toonGradient() {
  const data = new Uint8Array([90, 170, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
const GRAD = toonGradient();
const toon = (color: string | number) => new THREE.MeshToonMaterial({ color, gradientMap: GRAD });
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1a1020, side: THREE.BackSide });

function withOutline(mesh: THREE.Mesh, k = 1.07) {
  const o = new THREE.Mesh(mesh.geometry, OUTLINE);
  o.scale.setScalar(k);
  mesh.add(o);
  return mesh;
}

interface AnimalView {
  root: THREE.Group;
  head: THREE.Group;
  armR: THREE.Mesh;
  armL: THREE.Mesh;
  bag: THREE.Mesh;
  label: THREE.Sprite;
  labelText: string;
  stars: THREE.Mesh;
  ring: THREE.Mesh;
  body: THREE.Mesh;
  skin?: SkinId;
  flashUntil: number;
  model: ModelInstance | null;
  feet: THREE.Mesh[];
  prevPos: THREE.Vector3 | null;
  vel: THREE.Vector3;
  fish: THREE.Mesh;
  sp: { armR: Spring; armL: Spring; armOut: Spring; head: Spring; headSide: Spring; lean: Spring };
  phase: number;
}

function makeLabel(text: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 64;
  const g = c.getContext("2d")!;
  g.font = "bold 30px Segoe UI, sans-serif";
  g.textAlign = "center";
  g.lineWidth = 6;
  g.strokeStyle = "#000a";
  g.strokeText(text, 128, 42);
  g.fillStyle = color;
  g.fillText(text, 128, 42);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(2.4, 0.6, 1);
  s.position.y = 1.65;
  return s;
}

function makeAnimal(animal: AnimalId, team: number, name: string, skinId?: SkinId): AnimalView {
  const skin = skinId ? SKINS[skinId] : undefined;
  const def = skin ? { ...ANIMALS[animal], color: skin.body } : ANIMALS[animal];
  const root = new THREE.Group();
  const bodyMat = toon(def.color);
  if (skin?.glow) bodyMat.emissive.set(skin.glow);
  const body = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.0, 6, 14), bodyMat));
  body.castShadow = true;
  root.add(body);
  // bụng
  const bellyColor: Partial<Record<AnimalId, string>> = { croc: "#b9d98a", pig: "#f9c6d2", duck: "#fff3b0", fox: "#fff1e0" };
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 10), toon(skin?.accent ?? bellyColor[animal] ?? "#f6e6cf"));
  belly.scale.set(1, 1.3, 0.5);
  belly.position.set(0, -0.15, 0.27);
  root.add(belly);
  // khăn đội
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.09, 8, 20), toon(TEAM_COLORS[team]));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.2;
  root.add(scarf);

  const head = new THREE.Group();
  head.position.y = 0.55;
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
    const tail = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.7, 4, 6), earM)); tail.position.set(0, -0.5, -0.5); tail.rotation.x = -0.9; root.add(tail);
  } else if (animal === "rabbit") {
    for (const s of [-1, 1]) { const e = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.5, 4, 8), earM)); e.position.set(0.15 * s, 0.6, -0.05); e.rotation.z = -0.15 * s; head.add(e); }
  } else if (animal === "pig") {
    const snout = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14), toon("#e88aa0")));
    snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.08, 0.45); head.add(snout);
    for (const s of [-1, 1]) { const e = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 3), earM)); e.position.set(0.26 * s, 0.38, 0.05); e.rotation.z = -0.5 * s; head.add(e); }
  } else if (animal === "goat") {
    for (const s of [-1, 1]) { const h = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 8), toon("#8c7b62"))); h.position.set(0.14 * s, 0.48, -0.05); h.rotation.set(-0.5, 0, -0.3 * s); head.add(h); }
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), toon("#d8d4c8")); beard.position.set(0, -0.32, 0.36); beard.rotation.x = Math.PI; head.add(beard);
  } else if (animal === "fox") {
    for (const s of [-1, 1]) { const e = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), earM)); e.position.set(0.24 * s, 0.44, 0); head.add(e); }
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 8), toon("#fff1e0")); snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.08, 0.5); head.add(snout);
    const tail = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 8), earM)); tail.position.set(0, -0.5, -0.55); tail.rotation.x = -1.1; root.add(tail);
  } else if (animal === "duck") {
    const beak = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.3), toon("#ff9a2e"))); beak.position.set(0, -0.06, 0.52); head.add(beak);
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 5), earM); tuft.position.set(0, 0.5, 0); head.add(tuft);
  } else {
    const snout = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.45), toon(def.color))); snout.position.set(0, -0.1, 0.5); head.add(snout);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), toon(def.color)); e.position.set(0.16 * s, 0.17, 0.33); head.add(e); }
  }
  const armM = toon(def.color);
  const arm = () => withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.35, 4, 8), armM));
  const armR = arm(), armL = arm();
  armR.position.set(-0.52, -0.05, 0.05);
  armL.position.set(0.52, -0.05, 0.05);
  root.add(armR, armL);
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
  const label = makeLabel(name, TEAM_COLORS[team]);
  root.add(label);
  // chân
  const footM = toon(animal === "croc" ? "#2f6b37" : "#3a2a20");
  const feet = [-1, 1].map((s) => {
    const f = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), footM));
    f.scale.set(1, 0.6, 1.4);
    f.position.set(0.2 * s, -0.9, 0.05);
    root.add(f);
    return f;
  });
  // Model glTF thật (nếu có) thay phần thân dựng khối
  const fish = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.6, 4, 8), toon("#ff8f3d")));
  fish.position.set(0, -0.35, 0);
  fish.visible = false;
  armR.add(fish);
  const model = instantiate(animal);
  if (model) {
    for (const o of [body, belly, head, armR, armL, ...feet]) o.visible = false;
    root.add(model.root);
  }
  const z = (): Spring => ({ x: 0, v: 0 });
  return {
    root, head, armR, armL, bag, label, labelText: name, stars, ring, body, skin: skinId, flashUntil: 0, model, feet, fish,
    prevPos: null, vel: new THREE.Vector3(), sp: { armR: z(), armL: z(), armOut: z(), head: z(), headSide: z(), lean: z() }, phase: 0,
  };
}

export class GameScene {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(65, 1, 0.1, 400);
  camYaw = 0;
  camPitch = 0.35;
  private animals = new Map<string, AnimalView>();
  private coins = new Map<number, THREE.Group>();
  private vaults: THREE.Mesh[] = [];
  private hazards = new Map<number, THREE.Object3D>();
  private collapsible: THREE.Mesh[] = [];
  private zoneLine: THREE.LineLoop;
  myTeam = 0;
  spectateIdx = 0;
  xray = false; // S07 Giác Quan Thú
  private snaps: { at: number; s: Snapshot }[] = [];
  private water: THREE.Mesh | null = null;
  private mapGroup = new THREE.Group();
  mapDef: MapDef = HARBOR_MAP;
  private fogTarget = 0.004;
  bigHead = false;
  vfx: Vfx;
  myId = "";
  /** vị trí dự đoán của mình (client prediction), null = dùng nội suy server */
  override: (() => { pos: [number, number, number]; yaw: number } | null) | null = null;
  latest: Snapshot | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2 });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia("(pointer:coarse)").matches ? 1.25 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color("#f6a46b");
    this.scene.fog = new THREE.FogExp2("#f6a46b", this.fogTarget);

    this.scene.add(new THREE.HemisphereLight("#ffe2c4", "#4a3a6a", 1.2));
    const sun = new THREE.DirectionalLight("#fff1d6", 2.2);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 140 });
    this.scene.add(sun);

    this.buildMap(HARBOR_MAP);
    this.zoneLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new THREE.Vector3(x, 0.06, z))), new THREE.LineBasicMaterial({ color: 0x33ccff }));
    this.zoneLine.visible = false;
    this.scene.add(this.zoneLine);
    this.vfx = new Vfx(this.scene, matchMedia("(pointer:coarse)").matches);
    this.resize();
    addEventListener("resize", () => this.resize());
  }

  /** Dựng (lại) bản đồ theo MapDef: dùng chung data với server */
  buildMap(def: MapDef) {
    this.mapDef = def;
    this.scene.remove(this.mapGroup);
    this.mapGroup = new THREE.Group();
    this.scene.add(this.mapGroup);
    this.vaults = [];
    this.collapsible = [];
    this.water = null;
    const g = this.mapGroup;
    (this.scene.background as THREE.Color).set(def.theme.sky);
    (this.scene.fog as THREE.FogExp2).color.set(def.theme.fog);
    if (def.theme.water) {
      this.water = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshToonMaterial({ color: def.theme.water, gradientMap: GRAD, transparent: true, opacity: 0.92 }));
      this.water.rotation.x = -Math.PI / 2;
      this.water.position.y = -3;
      g.add(this.water);
    } else {
      // biển mây bên dưới các đảo
      const cloudM = toon("#ffffff");
      for (let i = 0; i < 60; i++) {
        const c = new THREE.Mesh(new THREE.SphereGeometry(3 + Math.random() * 5, 10, 8), cloudM);
        const a = Math.random() * Math.PI * 2, r = 10 + Math.random() * 70;
        c.position.set(Math.cos(a) * r, -14 - Math.random() * 6, Math.sin(a) * r);
        c.scale.y = 0.5;
        g.add(c);
      }
    }
    for (const b of def.boxes) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), toon(def.theme.colors[b.kind] ?? "#999999"));
      m.position.set(...b.pos);
      m.castShadow = b.kind !== "dock";
      m.receiveShadow = true;
      if (b.kind !== "dock") withOutline(m, 1.02);
      if (b.kind === "platform" || b.kind === "bridge") this.collapsible.push(m);
      g.add(m);
    }
    if (def.id === "harbor_sunset") {
      for (let i = -28; i <= 28; i += 4) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(60, 0.02, 0.15), new THREE.MeshBasicMaterial({ color: "#8a6040" }));
        plank.position.set(0, 0.011, i);
        g.add(plank);
      }
    }
    def.vaults.forEach(([x, y, z], team) => {
      const v = withOutline(new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), toon(TEAM_COLORS[team])), 1.04);
      v.position.set(x, y + 1.2, z);
      v.castShadow = true;
      // Ổ khóa két quay về phía tâm map
      const door = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 10), toon("#dddddd"));
      door.scale.set(1, 1, 0.3);
      door.position.copy(new THREE.Vector3(-x, 0, -z).normalize().multiplyScalar(1.2));
      door.lookAt(0, door.position.y, 0);
      v.add(door);
      const pad = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.2, 32), new THREE.MeshBasicMaterial({ color: TEAM_COLORS[team], transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, y + 0.03, z);
      g.add(v, pad);
      this.vaults.push(v);
    });
  }

  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  pushSnapshot(s: Snapshot) {
    this.latest = s;
    for (const f of s.fx ?? []) this.playFx(f);
    this.snaps.push({ at: performance.now(), s });
    if (this.snaps.length > 30) this.snaps.shift();
  }

  reset() {
    for (const a of this.animals.values()) this.scene.remove(a.root);
    for (const c of this.coins.values()) this.scene.remove(c);
    for (const h of this.hazards.values()) this.scene.remove(h);
    this.hazards.clear();
    this.xray = false;
    this.animals.clear();
    this.coins.clear();
    this.snaps = [];
    this.latest = null;
    this.bigHead = false;
    this.setFog(false);
  }

  /** Phát hiệu ứng + âm thanh, âm lượng giảm theo khoảng cách tới camera */
  playFx(f: Fx) {
    const d = this.camera.position.distanceTo(new THREE.Vector3(...f.p));
    const vol = Math.max(0.1, 1 - d / 40);
    const mine = f.id === this.myId;
    const v = this.vfx;
    const view = f.id ? this.animals.get(f.id) : undefined;
    switch (f.k) {
      case "hit":
        v.burst(f.p, "#ffffff", 10, 5, { up: 2, life: 0.35 });
        v.burst(f.p, "#ffe066", 5, 3, { up: 4, life: 0.5, size: 0.7 });
        if (view) view.flashUntil = performance.now() + 120;
        if (mine) this.vfx.shake = Math.max(this.vfx.shake, 0.35);
        sfx.hit(vol);
        break;
      case "daze":
        v.burst([f.p[0], f.p[1] + 1, f.p[2]], "#ffee55", 14, 2, { up: 3, grav: -4, life: 0.9 });
        if (mine) this.vfx.shake = 0.8;
        sfx.daze(vol);
        break;
      case "pickup":
        v.burst(f.p, "#ffcc33", 6, 1.5, { up: 5, life: 0.4, size: 0.8 });
        if (mine) sfx.pickup(1);
        break;
      case "deposit":
        v.burst([f.p[0], f.p[1] + 1, f.p[2]], "#ffcc33", 30, 4, { up: 7, life: 0.9 });
        sfx.deposit(mine ? 1 : vol * 0.6);
        break;
      case "steal":
        v.burst([f.p[0], f.p[1] + 1, f.p[2]], "#4cd97b", 24, 5, { up: 6, life: 0.8 });
        sfx.steal(vol);
        break;
      case "ringout":
        v.burst([f.p[0], -2.8, f.p[2]], "#bfe6ff", 30, 4, { up: 9, life: 1 });
        sfx.ringout(vol);
        break;
      case "throw":
        v.burst(f.p, "#ffffff", 8, 3, { up: 2, life: 0.4 });
        sfx.throw(vol);
        break;
      case "jump":
        if (mine) sfx.jump(0.6);
        v.burst([f.p[0], f.p[1] - 0.9, f.p[2]], "#d9b38c", 5, 2, { up: 1, life: 0.35, size: 0.8 });
        break;
      case "pop":
        v.burst(f.p, "#ff5a5f", 16, 4, { up: 3, life: 0.5 });
        sfx.pop(vol);
        break;
      case "crate":
        v.burst(f.p, "#a8794f", 18, 4, { up: 5, life: 0.6 });
        sfx.pickup(vol);
        break;
      case "lightning":
        v.burst([f.p[0], f.p[1] + 3, f.p[2]], "#fff7a8", 40, 2, { up: -14, grav: 0, life: 0.3, size: 1.4 });
        sfx.lightning(vol);
        if (mine) this.vfx.shake = 1;
        break;
      case "shield":
        v.burst(f.p, "#7fe7ff", 20, 4, { up: 3, life: 0.6 });
        sfx.shield(vol);
        break;
    }
  }

  setFog(on: boolean) { this.fogTarget = on ? 0.06 : 0.004; }

  /** Nội suy giữa 2 snapshot quanh thời điểm (now - 100ms) */
  private sample(): { a: Snapshot; b: Snapshot; k: number } | null {
    if (!this.snaps.length) return null;
    const t = performance.now() - INTERP_DELAY;
    for (let i = this.snaps.length - 1; i > 0; i--) {
      const A = this.snaps[i - 1], B = this.snaps[i];
      if (A.at <= t && t <= B.at) return { a: A.s, b: B.s, k: (t - A.at) / Math.max(1, B.at - A.at) };
    }
    const last = this.snaps[this.snaps.length - 1].s;
    return { a: last, b: last, k: 0 };
  }

  render(dt: number) {
    const smp = this.sample();
    const time = performance.now() / 1000;
    if (smp) {
      const prev = new Map(smp.a.players.map((p) => [p.id, p]));
      const seen = new Set<string>();
      for (const pb of smp.b.players) {
        const pa = prev.get(pb.id) ?? pb;
        seen.add(pb.id);
        this.drawPlayer(pa, pb, smp.k, time, dt);
      }
      for (const [id, v] of this.animals) if (!seen.has(id)) { this.scene.remove(v.root); this.animals.delete(id); }
      this.drawCoins(smp.b, time);
      this.drawHazards(smp.b.hazards ?? [], time);
      const z = smp.b.zone;
      this.zoneLine.visible = z != null;
      if (z != null) this.zoneLine.scale.set(z, 1, z);
      for (const m of this.collapsible) m.visible = !smp.b.collapsed || Math.sin(time * 20) > 0.6;
      smp.b.vaults.forEach((v, i) => {
        const m = this.vaults[i];
        m.scale.y = 0.9 + Math.min(0.5, v.bank / 2000);
        (m.material as THREE.MeshToonMaterial).emissive.set(v.cracked && Math.sin(time * 10) > 0 ? "#ff0000" : "#000000");
      });
    }
    // Camera bám người chơi
    // Khán giả: camera theo người chơi đang được chọn (Tab để đổi)
    const followId = this.animals.has(this.myId) ? this.myId : [...this.animals.keys()].filter((id) => !id.startsWith("decoy"))[this.spectateIdx % Math.max(1, this.animals.size)];
    const me = followId ? this.animals.get(followId) : undefined;
    const target = me ? me.root.position.clone() : new THREE.Vector3();
    const dist = 7.5;
    const off = new THREE.Vector3(
      -Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist,
      Math.sin(this.camPitch) * dist + 1.5,
      -Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist,
    );
    this.camera.position.lerp(target.clone().add(off), Math.min(1, dt * 12));
    this.camera.lookAt(target.x, target.y + 1.2, target.z);
    if (this.vfx.shake > 0) {
      const k = this.vfx.shake * 0.25;
      this.camera.position.x += (Math.random() - 0.5) * k;
      this.camera.position.y += (Math.random() - 0.5) * k;
    }
    this.vfx.update(dt);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.density += (this.fogTarget - fog.density) * Math.min(1, dt * 2);
    if (this.water) this.water.position.y = -3 + Math.sin(time * 0.8) * 0.15;
    this.renderer.render(this.scene, this.camera);
  }

  private drawPlayer(a: PlayerSnap, b: PlayerSnap, k: number, time: number, dt: number) {
    let v = this.animals.get(b.id);
    if (!v || v.labelText !== b.name || v.skin !== b.skin) {
      if (v) this.scene.remove(v.root);
      v = makeAnimal(b.animal, b.team, b.name, b.skin);
      this.animals.set(b.id, v);
      this.scene.add(v.root);
    }
    const hidden = b.invis && b.team !== this.myTeam;
    v.root.visible = !b.dead && !hidden;
    v.fish.visible = !!b.weapon;
    // S07: thấy địch mang tiền xuyên tường trong 15m
    const xr = this.xray && b.team !== this.myTeam && b.carry > 0 && this.latest && (() => {
      const me = this.latest.players.find((x) => x.id === this.myId);
      return me ? Math.hypot(me.p[0] - b.p[0], me.p[2] - b.p[2]) < 15 : false;
    })();
    (v.bag.material as THREE.Material).depthTest = !xr;
    v.bag.renderOrder = xr ? 999 : 0;
    v.root.position.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k);
    const qa = new THREE.Quaternion(...a.q), qb = new THREE.Quaternion(...b.q);
    v.root.quaternion.copy(qa.slerp(qb, k));
    const ov = b.id === this.myId && !b.dazed ? this.override?.() : null;
    if (ov) {
      v.root.position.set(...ov.pos);
      v.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ov.yaw);
    }
    const flashing = performance.now() < v.flashUntil;
    (v.body.material as THREE.MeshToonMaterial).emissive.set(flashing ? "#ffffff" : (b.skin && SKINS[b.skin].glow) || "#000000");
    v.root.scale.set(b.scale * (flashing ? 1.15 : 1), b.scale * (flashing ? 0.85 : 1), b.scale * (flashing ? 1.15 : 1));
    v.head.scale.setScalar(this.bigHead ? 1.8 : 1);
    v.head.position.y = this.bigHead ? 0.9 : 0.55;
    this.animateBody(v, b, time, dt);
    v.bag.visible = b.carry > 0;
    v.bag.scale.setScalar(0.5 + Math.min(1.2, b.carry / 120));
    v.stars.visible = b.dazed;
    v.stars.rotation.z = time * 4;
    v.ring.visible = b.marked;
    v.label.material.depthTest = false;
  }

  /**
   * "Ragdoll hình ảnh": tay, đầu, thân là lò xo phản ứng theo gia tốc; khi choáng lò xo mềm hẳn → tay chân rũ, lắc lư.
   * Chỉ để nhìn, không ảnh hưởng gameplay (đúng mục 5.3: phần chi do client tự mô phỏng).
   */
  private animateBody(v: AnimalView, b: PlayerSnap, time: number, dt: number) {
    if (dt <= 0) return;
    const pos = v.root.position;
    const newVel = v.prevPos ? pos.clone().sub(v.prevPos).divideScalar(dt) : new THREE.Vector3();
    const acc = newVel.clone().sub(v.vel).divideScalar(dt);
    v.vel.lerp(newVel, 0.5);
    v.prevPos = pos.clone();
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(v.root.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(v.root.quaternion);
    const aF = THREE.MathUtils.clamp(acc.dot(fwd), -60, 60);
    const aR = THREE.MathUtils.clamp(acc.dot(right), -60, 60);
    const speed = Math.hypot(v.vel.x, v.vel.z);
    const grounded = Math.abs(v.vel.y) < 1.5;
    v.phase += dt * (4 + speed * 2.2) * (speed > 0.5 && grounded ? 1 : 0);
    const swing = Math.sin(v.phase) * Math.min(1, speed / 5);
    const dazed = b.dazed;
    const [kk, cc] = dazed ? [18, 1.8] : [160, 14];
    const sp = v.sp;
    const wob = dazed ? Math.sin(time * 7) * 0.4 : 0;
    stepSpring(sp.armR, b.grabbing ? -1.4 : b.punching ? -1.55 : swing * 0.9 - aF * 0.012 + wob, kk, cc, dt);
    stepSpring(sp.armL, b.grabbing ? -1.4 : -swing * 0.9 - aF * 0.012 - wob, kk, cc, dt);
    stepSpring(sp.armOut, dazed ? 1.2 : b.carry > 80 ? 0.3 : 0.05 + Math.abs(aR) * 0.005, kk, cc, dt);
    stepSpring(sp.head, dazed ? 0.5 + wob * 0.5 : -aF * 0.006, dazed ? 25 : 120, dazed ? 2 : 12, dt);
    stepSpring(sp.headSide, dazed ? Math.sin(time * 3) * 0.5 : aR * 0.006, dazed ? 25 : 120, dazed ? 2 : 12, dt);
    stepSpring(sp.lean, dazed ? 0 : THREE.MathUtils.clamp(speed * 0.03 + aF * 0.004, -0.25, 0.3), 90, 12, dt);

    v.armR.rotation.x = sp.armR.x;
    v.armL.rotation.x = sp.armL.x;
    v.armR.rotation.z = -sp.armOut.x;
    v.armL.rotation.z = sp.armOut.x;
    v.armR.position.z = 0.05 + (b.punching ? 0.55 : 0);
    v.head.rotation.x = sp.head.x;
    v.head.rotation.z = sp.headSide.x;
    v.body.rotation.x = sp.lean.x;
    v.feet[0].position.z = 0.05 + swing * 0.3;
    v.feet[1].position.z = 0.05 - swing * 0.3;
    v.feet[0].position.y = -0.9 + Math.max(0, Math.sin(v.phase)) * 0.12 * Math.min(1, speed / 3);
    v.feet[1].position.y = -0.9 + Math.max(0, -Math.sin(v.phase)) * 0.12 * Math.min(1, speed / 3);
    if (v.model) {
      v.model.mixer?.update(dt);
      playAnim(v.model, dazed ? "daze" : speed > 1 ? "run" : "idle");
      v.model.root.rotation.x = sp.lean.x;
    }
  }

  private drawHazards(list: Hazard[], time: number) {
    const seen = new Set<number>();
    for (const h of list) {
      seen.add(h.id);
      let o = this.hazards.get(h.id);
      if (!o) {
        o = new THREE.Group();
        if (h.k === "balloon") {
          const b = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), toon("#ff5a5f")));
          b.scale.y = 1.2;
          const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
          str.position.y = -1;
          o.add(b, str);
        } else if (h.k === "crate") {
          o.add(withOutline(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), toon("#b07a3e"))));
        } else {
          for (let i = 0; i < 4; i++) {
            const c = new THREE.Mesh(new THREE.ConeGeometry(1.2 + i * 0.5, 2.2, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xd8e4ee, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
            c.rotation.x = Math.PI;
            c.position.y = 1 + i * 1.6;
            o.add(c);
          }
        }
        this.hazards.set(h.id, o);
        this.scene.add(o);
      }
      o.position.set(...h.p);
      o.rotation.y = h.k === "tornado" ? time * 6 : time;
    }
    for (const [id, o] of this.hazards) if (!seen.has(id)) { this.scene.remove(o); this.hazards.delete(id); }
  }

  private drawCoins(s: Snapshot, time: number) {
    const seen = new Set<number>();
    for (const c of s.coins) {
      seen.add(c.id);
      let g = this.coins.get(c.id);
      if (!g) {
        g = new THREE.Group();
        const n = Math.min(6, Math.ceil(c.v / 10));
        for (let i = 0; i < n; i++) {
          const coin = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 14), toon("#ffcc33")), 1.08);
          coin.position.set((i % 2) * 0.25 - 0.12, 0.05 + i * 0.12, ((i >> 1) % 2) * 0.2 - 0.1);
          g.add(coin);
        }
        g.position.set(...c.p);
        this.coins.set(c.id, g);
        this.scene.add(g);
      }
      g.rotation.y = time * 2;
      g.position.y = c.p[1] + 0.15 + Math.sin(time * 3 + c.id) * 0.1;
    }
    for (const [id, g] of this.coins) if (!seen.has(id)) { this.scene.remove(g); this.coins.delete(id); }
  }
}
