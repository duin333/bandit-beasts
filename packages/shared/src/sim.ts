// Công thức di chuyển dùng CHUNG cho server (Rapier) và client (dự đoán) → giảm sai lệch khi reconcile.
import { ANIMALS, derive, type AnimalId } from "./animals";
import { ECON, PHYS } from "./constants";
import type { BoxDef } from "./map";

export interface MoveStats { speedMul: number; jumpMul: number; carryPenaltyMul: number }

export function moveSpeed(animal: AnimalId, st: MoveStats, carry: number, running: boolean, herd = 1) {
  const carryPenalty = Math.min(ECON.slowMax, Math.floor(carry / 5) * ECON.slowPer5) * st.carryPenaltyMul;
  return derive(ANIMALS[animal]).runSpeed * (running ? 1.35 : 1) * st.speedMul * herd * (1 - Math.min(0.5, carryPenalty));
}

/** Vận tốc nhảy (quy đổi chỉ số Jump) */
export const jumpVelocity = (animal: AnimalId, jumpMul: number) => (6 + 0.35 * ANIMALS[animal].jump) * jumpMul;

/** Hệ số bám đổi hướng mỗi tick 60Hz */
export const steerK = (grounded: boolean, slippery: boolean) => (grounded ? (slippery ? 0.05 : 0.3) : 0.08);

// ---------- Bộ dự đoán nhẹ cho client: trụ tròn va chạm với các hộp AABB của map ----------
export interface PredState { x: number; y: number; z: number; vx: number; vy: number; vz: number; grounded: boolean; jumps: number }

const R = 0.45, HALF_H = 0.95;

export function predictStep(
  s: PredState,
  dt: number,
  inp: { mx: number; mz: number; jump: boolean; run: boolean },
  prevJump: boolean,
  p: { animal: AnimalId; stats: MoveStats; carry: number; gravity: number; slippery: boolean; boxes: BoxDef[]; scale: number; others?: [number, number, number][] },
) {
  const speed = moveSpeed(p.animal, p.stats, p.carry, inp.run && !!(inp.mx || inp.mz));
  const k = 1 - Math.pow(1 - steerK(s.grounded, p.slippery), dt * 60);
  s.vx += (inp.mx * speed - s.vx) * k;
  s.vz += (inp.mz * speed - s.vz) * k;
  if (inp.jump && !prevJump) {
    const max = p.animal === "rabbit" ? 2 : 1;
    if (s.grounded || s.jumps < max) {
      if (!s.grounded && s.jumps === 0) s.jumps = 1;
      s.jumps++;
      s.vy = jumpVelocity(p.animal, p.stats.jumpMul);
    }
  }
  s.vy += p.gravity * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;
  s.grounded = false;
  const r = R * p.scale, hh = HALF_H * p.scale;
  for (const b of p.boxes) {
    const hx = b.size[0] / 2, hy = b.size[1] / 2, hz = b.size[2] / 2;
    const top = b.pos[1] + hy, bottom = b.pos[1] - hy;
    const feet = s.y - hh, head = s.y + hh;
    if (feet >= top || head <= bottom) continue;
    // điểm gần nhất trên hình chữ nhật (mặt phẳng XZ)
    const cx = Math.max(b.pos[0] - hx, Math.min(s.x, b.pos[0] + hx));
    const cz = Math.max(b.pos[2] - hz, Math.min(s.z, b.pos[2] + hz));
    const dx = s.x - cx, dz = s.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (top - feet < 0.45 && s.vy <= 0.5) {
      // đứng trên mặt hộp
      s.y = top + hh;
      s.vy = 0;
      s.grounded = true;
      s.jumps = 0;
    } else if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      s.x = cx + (dx / d) * r;
      s.z = cz + (dz / d) * r;
    } else {
      // tâm nằm trong hộp: đẩy ra theo trục ngắn nhất
      const px = hx - Math.abs(s.x - b.pos[0]) + r, pz = hz - Math.abs(s.z - b.pos[2]) + r;
      if (px < pz) s.x += Math.sign(s.x - b.pos[0] || 1) * px; else s.z += Math.sign(s.z - b.pos[2] || 1) * pz;
    }
  }
  // người chơi khác = trụ tĩnh (vị trí snapshot mới nhất); server quyết va chạm thật, đây chỉ để đỡ lệch
  for (const o of p.others ?? []) {
    if (Math.abs(o[1] - s.y) > 1.8) continue;
    const dx = s.x - o[0], dz = s.z - o[2];
    const d = Math.hypot(dx, dz), min = r + 0.45;
    if (d < min && d > 1e-4) { s.x = o[0] + (dx / d) * min; s.z = o[2] + (dz / d) * min; }
  }
  if (s.y < PHYS.ringOutY) s.y = PHYS.ringOutY;
}
