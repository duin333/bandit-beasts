// Công thức di chuyển dùng CHUNG cho server (Rapier) và client (dự đoán) → giảm sai lệch khi reconcile.
import { ANIMALS, derive, type AnimalId } from "./animals";
import { ECON, LEDGE, OBJECTIVE, PHYS } from "./constants";
import type { BoxDef, ZoneDef } from "./mapkit";
import { zoneEffect } from "./mapkit";
import { passive } from "./passives";

export interface MoveStats { speedMul: number; jumpMul: number; carryPenaltyMul: number }

/** burden: false = không ôm; true = ôm rương thường; "heavy" = ôm rương nặng không có người khiêng cùng */
export type Burden = boolean | "heavy";
export function moveSpeed(animal: AnimalId, st: MoveStats, carry: number, running: boolean, herd = 1, burden: Burden = false) {
  const carryPenalty = Math.min(ECON.slowMax, Math.floor(carry / 5) * ECON.slowPer5) * st.carryPenaltyMul;
  const ps = passive(animal);
  const burdenK = (burden ? 1 - (1 - OBJECTIVE.burdenSpeed) * st.carryPenaltyMul * (1 - (ps.burdenEase ?? 0)) : 1) * (burden === "heavy" ? OBJECTIVE.heavySpeedMul : 1);
  return derive(ANIMALS[animal]).runSpeed * (running && !burden ? 1.35 * (ps.runMul ?? 1) : 1) * st.speedMul * herd * (1 - Math.min(0.5, carryPenalty)) * burdenK;
}

/** Vận tốc nhảy (quy đổi chỉ số Jump) */
export const jumpVelocity = (animal: AnimalId, jumpMul: number, burden: Burden = false) => (6 + 0.35 * ANIMALS[animal].jump) * jumpMul * (passive(animal).jumpMul ?? 1) * (burden ? 1 - (1 - OBJECTIVE.burdenJump) * (1 - (passive(animal).burdenEase ?? 0)) : 1) * (burden === "heavy" ? OBJECTIVE.heavySpeedMul : 1);

/** Hệ số bám đổi hướng mỗi tick 60Hz (giữ lại cho tương thích ngược) */
export const steerK = (grounded: boolean, slippery: boolean) => (grounded ? (slippery ? 0.05 : 0.22) : 0.1);
export const AIR_CONTROL = 0.45;

/**
 * Chuỗi vật lý di chuyển ngang (Semi-Implicit Euler: Bounded Acceleration / Counter-Steer Turn / Friction Deceleration)
 * dùng CHUNG cho server & client prediction → dứt khoát, không trễ đuôi, đồng bộ tuyệt đối giữa server & client.
 */
export function stepHorizontalVel(
  vx: number,
  vz: number,
  tvx: number,
  tvz: number,
  hasInput: boolean,
  grounded: boolean,
  slippery: boolean,
  dt: number,
  traction = 1,
): [number, number] {
  const dx = tvx - vx;
  const dz = tvz - vz;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) return [tvx, tvz];

  let maxDelta: number;
  if (!hasInput) {
    // Ma sát hãm tuyến tính (dừng gọn không bị trượt đuôi vô hạn; băng trơn giữ đà dài; trên không ít cản)
    const decel = grounded ? (slippery ? 16 : 95) : 14;
    maxDelta = decel * dt;
  } else {
    const turning = vx * tvx + vz * tvz < -0.1;
    const grip = turning ? 135 : 85;
    const accel = grounded ? (slippery ? (turning ? 26 : 19) : grip) : grip * AIR_CONTROL;
    maxDelta = accel * dt;
  }

  if (grounded) maxDelta *= traction;
  if (dist <= maxDelta) return [tvx, tvz];
  const s = maxDelta / dist;
  return [vx + dx * s, vz + dz * s];
}

// ---------- Bộ dự đoán nhẹ cho client: trụ tròn va chạm với các hộp AABB của map ----------
export interface LedgeHold { x: number; y: number; z: number; dx: number; dz: number; top: number }
export interface PredState { x: number; y: number; z: number; vx: number; vy: number; vz: number; grounded: boolean; jumps: number; coy?: number; jb?: number; hang?: LedgeHold | null; hangT?: number; hangCd?: number; stam?: number }

/** Tìm mép hộp trong tầm với (V4 §3.5): mép trên ngang tầm tay, người ở ngoài hộp và quay mặt về phía hộp. Dùng chung server + client. */
export function findLedge(boxes: BoxDef[], x: number, y: number, z: number, scale: number, fx: number, fz: number): LedgeHold | null {
  const handY = y + 0.5 * scale;
  let best: (LedgeHold & { d: number }) | null = null;
  for (const b of boxes) {
    if (b.ghost || b.terrain || b.kind === "bridge") continue;
    const top = b.pos[1] + b.size[1] / 2;
    if (top < handY - LEDGE.handBelow * scale || top > handY + LEDGE.handAbove * scale) continue;
    const cx = Math.max(b.pos[0] - b.size[0] / 2, Math.min(x, b.pos[0] + b.size[0] / 2));
    const cz = Math.max(b.pos[2] - b.size[2] / 2, Math.min(z, b.pos[2] + b.size[2] / 2));
    const ddx = cx - x, ddz = cz - z, d = Math.hypot(ddx, ddz);
    if (d < 1e-3 || d > LEDGE.reach * scale) continue; // d≈0: đang đứng trên/trong hộp
    const dx = ddx / d, dz = ddz / d;
    if (dx * fx + dz * fz < 0.3) continue; // phải hướng mặt về phía mép
    if (!best || d < best.d) best = { x: cx - dx * 0.5 * scale, y: top - 0.55 * scale, z: cz - dz * 0.5 * scale, dx, dz, top, d };
  }
  return best ? { x: best.x, y: best.y, z: best.z, dx: best.dx, dz: best.dz, top: best.top } : null;
}
/** Điểm đứng sau khi leo lên mặt bục */
export const ledgeClimbPos = (h: LedgeHold, scale: number): [number, number, number] =>
  [h.x + h.dx * (0.45 + LEDGE.climbForward) * scale, h.top + 0.95 * scale + 0.08, h.z + h.dz * (0.45 + LEDGE.climbForward) * scale];
/** Coyote time: còn nhảy được ngay sau khi rời mép; jump buffer: nhớ cú bấm nhảy ngay trước khi chạm đất (giây). Server dùng đúng hằng số này. */
export const COYOTE = 0.1, JUMP_BUFFER = 0.1;

const R = 0.45, HALF_H = 0.95;


// M2: lưới không gian đều 4m cho hộp tĩnh (dựng 1 lần/mảng, nhớ bằng WeakMap) → mỗi bước chỉ xét hộp gần người chơi thay vì cả map
const GRID = 4, GRID_MIN = 24;
interface BoxGrid { cells: Map<number, BoxDef[]> }
const gridCache = new WeakMap<BoxDef[], BoxGrid | null>();
const gkey = (ix: number, iz: number) => (ix + 1024) * 4096 + (iz + 1024);
function gridFor(boxes: BoxDef[]): BoxGrid | null {
  let g = gridCache.get(boxes);
  if (g !== undefined) return g;
  if (boxes.length < GRID_MIN) { gridCache.set(boxes, null); return null; }
  const cells = new Map<number, BoxDef[]>();
  for (const b of boxes) {
    if (b.ghost) continue;
    const x0 = Math.floor((b.pos[0] - b.size[0] / 2) / GRID), x1 = Math.floor((b.pos[0] + b.size[0] / 2) / GRID);
    const z0 = Math.floor((b.pos[2] - b.size[2] / 2) / GRID), z1 = Math.floor((b.pos[2] + b.size[2] / 2) / GRID);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const k = gkey(ix, iz); const l = cells.get(k); if (l) l.push(b); else cells.set(k, [b]); }
  }
  g = { cells };
  gridCache.set(boxes, g);
  return g;
}
const _cand: BoxDef[] = [];
/** Các hộp tĩnh có thể chạm vùng [x±rad, z±rad] (không trùng lặp); không có lưới thì trả toàn bộ mảng */
function nearBoxes(boxes: BoxDef[], x: number, z: number, rad: number): BoxDef[] {
  const g = gridFor(boxes);
  if (!g) return boxes;
  _cand.length = 0;
  const x0 = Math.floor((x - rad) / GRID), x1 = Math.floor((x + rad) / GRID), z0 = Math.floor((z - rad) / GRID), z1 = Math.floor((z + rad) / GRID);
  for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
    const l = g.cells.get(gkey(ix, iz));
    if (l) for (const b of l) if (!_cand.includes(b)) _cand.push(b);
  }
  return _cand;
}

function collideBox(s: PredState, b: BoxDef, r: number, hh: number, seg: number) {
  if (b.ghost) return;
  const hx = b.size[0] / 2, hy = b.size[1] / 2, hz = b.size[2] / 2;
  if (Math.abs(s.x - b.pos[0]) > hx + r || Math.abs(s.z - b.pos[2]) > hz + r) return;
  const top = b.pos[1] + hy, bottom = b.pos[1] - hy;
  if (s.y + hh < bottom || s.y - hh > top) return;
  for (const dy of [-seg, 0, seg]) {
    const cy = s.y + dy;
    const qx = Math.max(b.pos[0] - hx, Math.min(s.x, b.pos[0] + hx)), qy = Math.max(bottom, Math.min(cy, top)), qz = Math.max(b.pos[2] - hz, Math.min(s.z, b.pos[2] + hz));
    let nx = s.x - qx, ny = cy - qy, nz = s.z - qz;
    const d2 = nx * nx + ny * ny + nz * nz;
    if (d2 >= r * r) continue;
    let push: number;
    if (d2 > 1e-10) { const d = Math.sqrt(d2); nx /= d; ny /= d; nz /= d; push = r - d; }
    else { // tâm nằm trong hộp: đẩy ra theo trục nông nhất
      const px = hx - Math.abs(s.x - b.pos[0]) + r, py = hy - Math.abs(cy - b.pos[1]) + r, pz = hz - Math.abs(s.z - b.pos[2]) + r;
      nx = ny = nz = 0;
      if (py <= px && py <= pz) { ny = cy >= b.pos[1] ? 1 : -1; push = py; } else if (px <= pz) { nx = s.x >= b.pos[0] ? 1 : -1; push = px; } else { nz = s.z >= b.pos[2] ? 1 : -1; push = pz; }
    }
    s.x += nx * push; s.y += ny * push; s.z += nz * push;
    if (ny > 0.55) { if (s.vy < 0) s.vy = 0; s.grounded = true; s.jumps = 0; }
    else if (ny < -0.55) { if (s.vy > 0) s.vy = 0; }
    else { const vn = s.vx * nx + s.vz * nz; if (vn < 0) { s.vx -= vn * nx; s.vz -= vn * nz; } }
  }
}
export function predictStep(
  s: PredState,
  dt: number,
  inp: { mx: number; mz: number; jump: boolean; run: boolean; grab?: boolean; yaw?: number },
  prevJump: boolean,
  p: { animal: AnimalId; stats: MoveStats; carry: number; gravity: number; slippery: boolean; traction?: number; boxes: BoxDef[]; /** hộp động (sàn di chuyển/cần gạt): duyệt thẳng, không qua lưới */ extra?: BoxDef[]; scale: number; burden?: Burden; grabbing?: boolean; others?: [number, number, number][]; zones?: ZoneDef[]; ride?: { p0: [number, number, number]; p1: [number, number, number]; size: [number, number, number] }[] },
) {
  const hh0 = HALF_H * p.scale;
  // ---- Leo bám mép (V4 §3.5): cùng luật với server ----
  if (s.hangCd) s.hangCd = Math.max(0, s.hangCd - dt);
  if (s.hang) {
    s.hangT = (s.hangT ?? 0) + dt;
    if (s.stam !== undefined) s.stam -= LEDGE.staminaPerSec * dt; // khớp server: treo tốn thể lực, hết thì thả
    if (!inp.grab || s.hangT > LEDGE.hangSec || p.burden || (s.stam !== undefined && s.stam <= 0)) { s.hang = null; s.hangCd = LEDGE.cooldown; }
    else if (inp.jump && !prevJump) {
      const c = ledgeClimbPos(s.hang, p.scale);
      s.x = c[0]; s.y = c[1]; s.z = c[2]; s.vx = s.vy = s.vz = 0; s.hang = null; s.hangCd = LEDGE.cooldown; s.grounded = true; s.jumps = 0; s.jb = 0;
      return;
    } else { s.x = s.hang.x; s.y = s.hang.y; s.z = s.hang.z; s.vx = s.vy = s.vz = 0; return; }
  } else if (inp.grab && !s.grounded && !s.hangCd && !p.burden && !p.grabbing && s.vy < 1.5 && inp.yaw !== undefined) {
    const h = findLedge(p.boxes, s.x, s.y, s.z, p.scale, Math.sin(inp.yaw), Math.cos(inp.yaw));
    if (h) { s.hang = h; s.hangT = 0; s.x = h.x; s.y = h.y; s.z = h.z; s.vx = s.vy = s.vz = 0; return; }
  }
  const ze = p.zones?.length ? zoneEffect(p.zones, s.x, s.y - hh0, s.z) : null;
  const speed = moveSpeed(p.animal, p.stats, p.carry, inp.run && !!(inp.mx || inp.mz), 1, p.burden ?? false);
  const hasInput = Math.abs(inp.mx) + Math.abs(inp.mz) > 0.01;
  const [nvx, nvz] = stepHorizontalVel(s.vx, s.vz, inp.mx * speed + (ze ? ze.px : 0), inp.mz * speed + (ze ? ze.pz : 0), hasInput, s.grounded, p.slippery, dt, p.traction);
  s.vx = nvx;
  s.vz = nvz;
  s.coy = s.grounded ? 0 : (s.coy ?? 9) + dt;
  s.jb = Math.max(0, (s.jb ?? 0) - dt);
  if (inp.jump && !prevJump) s.jb = JUMP_BUFFER;
  if (s.jb > 0) {
    const max = p.animal === "rabbit" ? 2 : 1;
    const gj = s.grounded || s.coy < COYOTE; // coi như đang đứng
    if (gj || s.jumps < max) {
      if (!gj && s.jumps === 0) s.jumps = 1;
      s.jumps++;
      s.vy = jumpVelocity(p.animal, p.stats.jumpMul, p.burden ?? false);
      s.jb = 0; s.coy = 9; s.grounded = false;
    }
  }
  if (ze) {
    if (ze.pad > 0 && s.vy < ze.pad * 0.6) { s.vy = ze.pad; s.grounded = false; }
    if (ze.lift !== null) s.vy += (ze.lift - s.vy) * Math.min(1, dt * 6);
  }
  // đứng trên sàn di động → được chở theo
  if (p.ride && s.grounded) {
    for (const m of p.ride) {
      const top0 = m.p0[1] + m.size[1] / 2;
      if (Math.abs(s.x - m.p0[0]) <= m.size[0] / 2 && Math.abs(s.z - m.p0[2]) <= m.size[2] / 2 && Math.abs(s.y - hh0 - top0) < 0.35) {
        s.x += m.p1[0] - m.p0[0]; s.y += m.p1[1] - m.p0[1]; s.z += m.p1[2] - m.p0[2];
        break;
      }
    }
  }
  s.vy += p.gravity * dt;
  const r = R * p.scale, hh = HALF_H * p.scale, seg = hh - r; // capsule: 3 quả cầu dọc trục (đáy / giữa / đỉnh) giống collider Rapier của server
  const sp = Math.max(Math.abs(s.vx), Math.abs(s.vy), Math.abs(s.vz)) * dt;
  const n = Math.min(5, Math.max(1, Math.ceil(sp / 0.25))); // chia bước nhỏ khi rơi/lao nhanh → không xuyên sàn mỏng
  const h = dt / n;
  s.grounded = false;
  const near = nearBoxes(p.boxes, s.x, s.z, r + sp + 0.6); // sp = quãng đường tối đa trong bước này
  for (let k2 = 0; k2 < n; k2++) {
    s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
    for (let it = 0; it < 2; it++) {
      for (const b of near) collideBox(s, b, r, hh, seg);
      if (p.extra) for (const b of p.extra) collideBox(s, b, r, hh, seg);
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
