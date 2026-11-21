// Particle GPU-instanced: 1 draw call cho mọi hạt (bụi, sao, xu bay, nước bắn).
import * as THREE from "three";

const MAX = 600;

interface P { alive: boolean; pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; size: number; color: THREE.Color; grav: number }

export class Vfx {
  private mesh: THREE.InstancedMesh;
  private ps: P[] = [];
  private dummy = new THREE.Object3D();
  private next = 0;
  shake = 0;

  constructor(scene: THREE.Scene, private lowQuality = false) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MAX; i++) {
      this.ps.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, max: 1, size: 1, color: new THREE.Color(), grav: 0 });
      this.mesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.hideAll();
    scene.add(this.mesh);
  }

  private hideAll() {
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < MAX; i++) this.mesh.setMatrixAt(i, this.dummy.matrix);
  }

  burst(at: [number, number, number], color: string | number, n: number, speed = 4, opts: { up?: number; grav?: number; life?: number; size?: number } = {}) {
    if (this.lowQuality) n = Math.ceil(n / 2);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const p = this.ps[this.next];
      this.next = (this.next + 1) % MAX;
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
    let i = 0;
    for (const p of this.ps) {
      if (p.alive) {
        p.life += dt;
        if (p.life >= p.max) {
          p.alive = false;
          this.dummy.scale.setScalar(0);
        } else {
          p.vel.y += p.grav * dt;
          p.pos.addScaledVector(p.vel, dt);
          this.dummy.position.copy(p.pos);
          this.dummy.scale.setScalar(p.size * (1 - p.life / p.max));
          this.mesh.setColorAt(i, p.color);
        }
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
      }
      i++;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.shake = Math.max(0, this.shake - dt * 3);
  }
}
