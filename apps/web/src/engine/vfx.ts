// Particle GPU-instanced: 1 draw call cho mọi hạt (bụi, sao, xu bay, nước bắn).
import * as THREE from "three";

const MAX = 600;

interface P { alive: boolean; pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; size: number; color: THREE.Color; grav: number }

export class Vfx {
  private mesh: THREE.InstancedMesh;
  private ps: P[] = [];
  private alive = 0;
  private over = 0;
  shake = 0;
  private scale = 1;
  setScale(k: number) { this.scale = k; }

  constructor(scene: THREE.Scene, private lowQuality = false) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MAX; i++) {
      this.ps.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, max: 1, size: 1, color: new THREE.Color(), grav: 0 });
      this.mesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.mesh.count = 0; // R5: chỉ vẽ/ghi các hạt còn sống (dồn về đầu mảng, swap-remove)
    scene.add(this.mesh);
  }

  burst(at: [number, number, number], color: string | number, n: number, speed = 4, opts: { up?: number; grav?: number; life?: number; size?: number } = {}) {
    if (this.lowQuality) n = Math.ceil(n / 2);
    n = Math.max(1, Math.ceil(n * this.scale));
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      // lấy hạt đầu vùng "chết" (index = alive); hết chỗ thì ghi đè hạt cũ nhất vùng sống
      const p = this.ps[this.alive < MAX ? this.alive++ : (this.over = (this.over + 1) % MAX)];
      p.alive = true;
      p.pos.set(at[0], at[1], at[2]);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random();
      p.vel.set(Math.cos(a) * speed * r, (opts.up ?? 3) * (0.5 + Math.random()), Math.sin(a) * speed * r);
      p.life = 0;
      p.max = (opts.life ?? 0.6) * (0.7 + Math.random() * 0.6);
      p.size = (opts.size ?? 1) * (0.6 + Math.random() * 0.8);
      p.grav = opts.grav ?? -12;
      p.color.copy(c);
    }
  }

  update(dt: number) {
    const arr = this.mesh.instanceMatrix.array as Float32Array;
    const col = this.mesh.instanceColor?.array as Float32Array | undefined;
    for (let i = 0; i < this.alive; ) {
      const p = this.ps[i];
      p.life += dt;
      if (p.life >= p.max) { // swap-remove: hoán đổi với hạt sống cuối rồi xử lý lại vị trí i
        const last = --this.alive;
        this.ps[i] = this.ps[last]; this.ps[last] = p; p.alive = false;
        continue;
      }
      p.vel.y += p.grav * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.size * (1 - p.life / p.max), o = i * 16;
      arr[o] = s; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
      arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
      arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = s; arr[o + 11] = 0;
      arr[o + 12] = p.pos.x; arr[o + 13] = p.pos.y; arr[o + 14] = p.pos.z; arr[o + 15] = 1;
      if (col) { col[i * 3] = p.color.r; col[i * 3 + 1] = p.color.g; col[i * 3 + 2] = p.color.b; }
      i++;
    }
    this.mesh.count = this.alive;
    if (this.alive) { this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
    this.shake = Math.max(0, this.shake - dt * 3);
  }
}
