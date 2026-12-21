// Bot cho luật Kho Báu: tới điểm rơi (2 người gần nhất của đội) → ôm về base và bán → đồng đội hộ tống/giữ base →
// đội khác đang ôm thì đuổi đánh; không có kho thì thỉnh thoảng đi cướp két.
import { groundY, ANIMAL_SKILLS, LEVER_RANGE, OBJECTIVE, type InputState, type MapDef } from "@bb/shared";
import { EMPTY_INPUT, type Match, type Player } from "./match.js";
import { botPolicy } from "./bot-policy.js";

interface Mem { chase?: boolean; mode?: "idle" | "steal"; until?: number; tick?: number; lastPos?: [number, number]; stuck?: number }

export function botThink(m: Match, p: Player): InputState {
  const mem = p.botMem as Mem;
  const policy = botPolicy(m, p.team);
  mem.tick = (mem.tick ?? 0) + 1;
  if (!p.body?.isEnabled() || m.isDead(p) || m.isDazed(p) || m.mechanics?.knockedOut(p.id)) return { ...EMPTY_INPUT };
  if (p.grabbedBy) return { ...EMPTY_INPUT, skill: p.animal === "teddy" && m.time >= p.skillCdUntil };
  const t = m.pos(p);
  const inp: InputState = { ...EMPTY_INPUT, seq: mem.tick };
  const [bx, , bz] = m.map.vaults[p.team];
  const carrying = p.treasure != null;
  const mechanic = m.mechanics?.botTarget(p);
  const d2 = (x: number, z: number) => (x - t.x) ** 2 + (z - t.z) ** 2;

  if (!mem.until || m.time > mem.until) {
    mem.mode = m.botRand() < policy.steal ? "steal" : "idle";
    mem.chase = m.botRand() < policy.chase;
    mem.until = m.time + 8 + m.botRand() * 8;
  }

  // Địch rất gần → đấm (nhả nút xen kẽ). Đang ôm rương thì không đấm được.
  let enemy: Player | null = null;
  let ed = 2.2 ** 2;
  for (const o of m.players.values()) {
    if (m.allied(o, p) || !o.body?.isEnabled() || o.invisUntil > m.time || m.isDead(o) || m.isDazed(o)) continue;
    const ot = m.pos(o);
    const d = d2(ot.x, ot.z);
    if (d < ed) { ed = d; enemy = o; }
  }

  let goal: { x: number; z: number } | null = null;
  let interact = false;
  let hold = false; // đứng yên (bán / hộ vệ)

  if (mechanic) {
    goal = { x: mechanic.pos[0], z: mechanic.pos[2] };
    inp.grab = mechanic.grab ?? false;
    inp.punch = !!mechanic.punch && mem.tick % 15 < 3;
    interact = mechanic.interact ?? false;
  } else if (carrying) {
    goal = { x: bx, z: bz };
    if (d2(bx, bz) < (OBJECTIVE.sellRadius - 0.8) ** 2) { interact = true; hold = true; }
  } else if (enemy && (!policy.navigation || enemy.treasure != null) && m.botRand() < policy.fight) {
    const ot = m.pos(enemy);
    goal = { x: ot.x, z: ot.z };
    inp.punch = mem.tick % 14 < 4;
  } else {
    const ts = m.tr.list;
    const ground = ts.find((x) => x.stolenFrom < 0 && (x.state === "incoming" || x.state === "ground" || x.state === "thrown"))
      ?? ts.find((x) => x.state === "ground" || x.state === "thrown");
    const mineCarried = ts.find((x) => x.carrier && m.players.get(x.carrier)?.team === p.team);
    const enemyCarried = ts.find((x) => x.carrier && m.players.get(x.carrier)?.team !== p.team);
    if (ground) {
      // chỉ 2 người gần nhất của đội đi nhặt; còn lại giữ base
      const mates = [...m.players.values()].filter((o) => o.team === p.team && o.body && !m.isDead(o)).sort((a, b) => {
        const A = m.pos(a), B = m.pos(b);
        return (A.x - ground.p[0]) ** 2 + (A.z - ground.p[2]) ** 2 - ((B.x - ground.p[0]) ** 2 + (B.z - ground.p[2]) ** 2);
      });
      if (mates.slice(0, 2).includes(p)) goal = { x: ground.p[0], z: ground.p[2] };
      else goal = { x: bx * 0.5, z: bz * 0.5 };
    } else if (mineCarried) {
      const c = m.players.get(mineCarried.carrier!)!;
      const ct = m.pos(c);
      if (mineCarried.sellProgress > 0) { goal = { x: bx * 0.8, z: bz * 0.8 }; hold = d2(goal.x, goal.z) < 4; } // hộ vệ quanh base
      else goal = { x: ct.x, z: ct.z };
      if (c === p) goal = null;
    } else if (enemyCarried && mem.chase) {
      const c = m.players.get(enemyCarried.carrier!)!;
      const ct = m.pos(c);
      goal = { x: ct.x, z: ct.z };
      if (d2(ct.x, ct.z) < 2.4 ** 2) inp.punch = mem.tick % 14 < 4;
    } else if (mem.mode === "steal") {
      const rich = m.vaults.filter((v) => v.team !== p.team && m.time >= v.crackedUntil && v.bank >= 1).sort((a, b) => b.bank - a.bank)[0];
      if (rich) {
        const [vx, , vz] = m.map.vaults[rich.team];
        goal = { x: vx, z: vz };
        interact = d2(vx, vz) < ((OBJECTIVE.sellRadius - 0.6)) ** 2;
        hold = interact;
      }
    }
  }
  // Súng xốp: nhặt súng gần nhất khi không ôm kho; cầm súng thì bắn kẻ địch gần (ưu tiên người ôm kho)
  const fm = m as unknown as { guns: { x: number; z: number }[]; holders: Map<string, unknown> };
  const holding = fm.holders.has(p.id);
  if (!mechanic && !carrying && !holding && fm.guns.length) {
    const g = fm.guns.map((q) => ({ q, d: d2(q.x, q.z) })).sort((a, b) => a.d - b.d)[0];
    if (g.d < 30 * 30) goal = { x: g.q.x, z: g.q.z };
  }
  if (!goal) goal = { x: 0, z: 0 };

  const destination = goal;
  goal = route(m.mechanics?.botMap() ?? m.map, t, goal, !!policy.navigation || !!m.mechanics, !!m.mechanics);
  const dx = goal.x - t.x, dz = goal.z - t.z;
  const len = Math.hypot(dx, dz);
  inp.yaw = mechanic && (inp.grab || inp.punch) ? Math.atan2(destination.x - t.x, destination.z - t.z) : Math.atan2(dx, dz);
  inp.run = !carrying && p.stamina > policy.sprint && len > 6;
  if (holding) {
    const foes = [...m.players.values()].filter((o) => !m.allied(o, p) && o.body?.isEnabled() && o.invisUntil <= m.time && !m.isDead(o)).map((o) => { const op = m.pos(o); return { o, d: d2(op.x, op.z), x: op.x, z: op.z }; }).filter((f) => f.d < 15 * 15).sort((a, b) => (b.o.treasure != null ? 1 : 0) - (a.o.treasure != null ? 1 : 0) || a.d - b.d);
    if (foes.length) { inp.yaw = Math.atan2(foes[0].x - t.x, foes[0].z - t.z); inp.punch = mem.tick % 18 === 0; }
  }
  // Bot dùng Power Weapon (Rocket / Bom / Máy thổi gió) & vũ khí cận chiến chủ động
  const pw = m.chaos.weapon(p);
  if (!mechanic && !carrying && (pw || p.weaponHits > 0)) {
    const maxRange = pw?.kind === "blower" ? 6.2 : pw ? 18 : 2.8;
    const minRange = pw?.kind === "rocket" ? 3.5 : 0;
    const foes = [...m.players.values()]
      .filter((o) => !m.allied(o, p) && o.body?.isEnabled() && o.invisUntil <= m.time && !m.isDead(o))
      .map((o) => { const op = m.pos(o); return { o, d: Math.hypot(op.x - t.x, op.z - t.z), x: op.x, y: op.y, z: op.z }; })
      .filter((f) => f.d >= minRange && f.d <= maxRange)
      .sort((a, b) => (b.o.treasure != null ? 1 : 0) - (a.o.treasure != null ? 1 : 0) || a.d - b.d);
    if (foes.length) {
      const f = foes[0];
      inp.yaw = Math.atan2(f.x - t.x, f.z - t.z);
      if (pw?.kind === "rocket") {
        inp.pitch = Math.max(-0.5, Math.min(0.6, Math.atan2(t.y - f.y, Math.max(1, f.d))));
      } else if (pw?.kind === "hot_potato") {
        inp.pitch = Math.max(-0.4, Math.min(0.4, 0.25 - f.d * 0.02));
      }
      inp.punch = mem.tick % (pw ? 14 : 10) < 3;
    }
  }
  if (interact) inp.interact = true;
  if (m.mechanics && len < 0.6 && d2(destination.x, destination.z) > 4) {
    const lever = m.map.levers.find((lv, i) => !(m.arenaLeverMask & (1 << (lv.link ?? i))) &&
      lv.shut.length > lv.open.length && Math.abs(lv.pos[1] - t.y) < 3 && d2(lv.pos[0], lv.pos[2]) < LEVER_RANGE ** 2);
    if (lever) inp.interact = mem.tick % 12 < 3;
  }
  if (!hold && len > 0.6) {
    inp.mx = dx / len;
    inp.mz = dz / len;
    if (goal.x === 0 && goal.z === 0 && len < 7) inp.jump = mem.tick % 30 === 0; // nhảy lên bục giữa
  }
  // Ôm rương, đồng đội gần phía trước và đang bị địch dí → chuyền
  if (!mechanic && carrying && enemy && m.botRand() < 0.02) inp.grab = true;
  // Kẹt (đứng yên dù muốn chạy) → nhảy
  if (mem.tick % 20 === 0) {
    const lp = mem.lastPos;
    if (lp && Math.hypot(lp[0] - t.x, lp[1] - t.z) < 0.15 && len > 1.5 && !hold) inp.jump = true;
    mem.lastPos = [t.x, t.z];
  }
  // Keep navigation and aiming separate. Don't abandon a rescue, objective or hazard route.
  if (p.invisUntil > m.time && !carrying && (!enemy || p.invisUntil - m.time > 0.95)) inp.punch = false;
  if (p.animal === "monkey" && !p.jumpsUsed && p.body.linvel().y < -2 && p.groundedAt < 0) inp.jump = true;
  if (!carrying && !p.grabTarget && !inp.interact && !inp.grab && p.invisUntil <= m.time &&
      !holding && !pw && m.time >= p.skillCdUntil && mem.tick % 9 === 0) {
    const sk = ANIMAL_SKILLS[p.animal];
    let closest = Infinity, aim = inp.yaw, rescue = false;
    for (const other of m.players.values()) {
      if (other === p || !other.body?.isEnabled() || m.isDead(other) || m.mechanics?.knockedOut(other.id)) continue;
      const q = m.pos(other), dist = Math.hypot(q.x - t.x, q.z - t.z);
      if (Math.abs(q.y - t.y) > 2) continue;
      if (m.allied(other, p)) {
        if (dist <= (sk.radius ?? 0) && (p.animal === "panda" && m.isDazed(other) ||
            p.animal === "teddy" && other.grabbedBy || p.animal === "cow" && other.stamina < 40)) rescue = true;
        continue;
      }
      if (other.invisUntil > m.time || m.isDazed(other) || dist >= closest || dist < (sk.inner ?? 0)) continue;
      closest = dist;
      aim = Math.atan2(q.x - t.x, q.z - t.z);
    }
    let use = rescue || closest <= (sk.force && !sk.dashSpeed ? sk.radius! : 2.5);
    if (p.animal === "koala") use = closest > 1.55 && closest <= sk.radius!;
    if (sk.dashSpeed) {
      const dodge = sk.dashSpeed < 0 || p.animal === "zebra";
      use = !mechanic && (dodge ? closest < 2.1 : closest > 1.7 && closest < (sk.force ? 4.2 : 6.5));
      if (use) {
        const map = m.mechanics?.botMap() ?? m.map;
        const grid = navGrid(map, true);
        const travel = sk.dashSpeed * (sk.rushSec ? sk.rushSec + 0.09 : sk.leapY ? 0.46 : 0.38);
        // Check the actual landing footprint. A clamped edge cell can hide open water.
        const safe = (heading: number) => {
          for (const part of [0.5, 1, 1.2]) {
            const x = t.x + Math.sin(heading)*travel*part, z = t.z + Math.cos(heading)*travel*part;
            const k = cellOf(grid, x, z);
            if (!grid.ok[k] || Math.abs(grid.y[k] - t.y + 0.95) > 1.6) return false;
            const margin = dodge ? 1.3 : 0.65;
            for (const [dx,dz] of [[margin,0],[-margin,0],[0,margin],[0,-margin]]) {
              const floor = groundY(map,x+dx,z+dz,t.y+0.7);
              if (floor === null || floor < t.y-2.55) return false;
            }
          }
          return true;
        };
        if (p.animal === "zebra") {
          const side = safe(aim + Math.PI/2) ? 1 : safe(aim - Math.PI/2) ? -1 : 0;
          use = !!side;
          if (use) { inp.mx = Math.cos(aim)*side; inp.mz = -Math.sin(aim)*side; }
        } else if (sk.dashSpeed < 0) {
          const angle = [aim, aim+0.9, aim-0.9].find(safe);
          use = angle !== undefined;
          aim = angle ?? aim;
        } else use = safe(aim);
      }
    }
    if (use) {
      inp.skill = true;
      inp.by = aim + (sk.rear ? Math.PI : 0);
      inp.jump = inp.punch = false;
    }
  }
  return inp;
}

/** Lưới đi bộ 2m cho mọi map: ô đi được (sàn, không bị khối chặn), chênh cao ≤1.6m (bậc thang 2m cách nhau ~1.2m, bục thấp nhảy lên được) giữa 2 ô kề nhau. */
interface NavGrid { n: number; ox: number; y: Float32Array; ok: Uint8Array; fields: Map<number, Int16Array> }
const NAV_STEP = 2;
const navCache = new WeakMap<MapDef, Map<boolean, NavGrid>>();
function navGrid(map: MapDef, improved = false): NavGrid {
  let cache = navCache.get(map);
  if (!cache) { cache = new Map(); navCache.set(map, cache); }
  let g = cache.get(improved);
  if (g) return g;
  const n = Math.floor(map.half / NAV_STEP) * 2 + 1, ox = -Math.floor(map.half / NAV_STEP) * NAV_STEP;
  const y = new Float32Array(n * n), ok = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ox + i * NAV_STEP, z = ox + j * NAV_STEP;
    let top: number | null = null, blocked = false;
    // bot không biết gạt cần: coi các khối "shut" (trạng thái mặc định) là tường
    for (const b of [...map.boxes, ...map.levers.flatMap((l) => l.shut)]) {
      if (b.ghost) continue;
      const solid = b.kind === "crate" || b.kind === "wall" || b.kind === "block";
      const m = solid ? 0.6 : 0;
      if (Math.abs(x - b.pos[0]) > b.size[0] / 2 + m || Math.abs(z - b.pos[2]) > b.size[2] / 2 + m) continue;
      if (solid) {
        // The roof of an enclosed map can cover the whole grid in XZ.
        if (improved && map.ceilingY !== undefined && b.pos[1] - b.size[1] / 2 >= map.ceilingY - 0.01) continue;
        blocked = true;
        break;
      }
      const t = b.pos[1] + b.size[1] / 2;
      if (top === null || t > top) top = t;
    }
    // lề an toàn: 4 điểm cách tâm 0.9m cũng phải có sàn (không đi sát mép vực/mép cầu)
    const hasFloor = (px: number, pz: number) => map.boxes.some((b) => !b.ghost && b.kind !== "crate" && b.kind !== "wall" && b.kind !== "block" && Math.abs(px - b.pos[0]) <= b.size[0] / 2 && Math.abs(pz - b.pos[2]) <= b.size[2] / 2);
    const margin = improved ? 0.5 : 0.9;
    const safe = hasFloor(x + margin, z) && hasFloor(x - margin, z) && hasFloor(x, z + margin) && hasFloor(x, z - margin);
    if (!blocked && top !== null && safe) { ok[j * n + i] = 1; y[j * n + i] = top; }
  }
  g = { n, ox, y, ok, fields: new Map() };
  cache.set(improved, g);
  return g;
}
const cellOf = (g: NavGrid, x: number, z: number) => {
  const i = Math.max(0, Math.min(g.n - 1, Math.round((x - g.ox) / NAV_STEP))), j = Math.max(0, Math.min(g.n - 1, Math.round((z - g.ox) / NAV_STEP)));
  return j * g.n + i;
};
/** Trường khoảng cách (BFS 8 hướng) từ ô đích; có nhớ đệm. */
function field(g: NavGrid, goal: number) {
  let f = g.fields.get(goal);
  if (f) return f;
  const { n } = g;
  f = new Int16Array(n * n).fill(-1);
  // đích rơi vào ô không đi được → tìm ô đi được gần nhất
  let src = goal;
  if (!g.ok[src]) {
    let bd = Infinity;
    const gi = goal % n, gj = (goal / n) | 0;
    for (let k = 0; k < n * n; k++) if (g.ok[k]) { const d = ((k % n) - gi) ** 2 + (((k / n) | 0) - gj) ** 2; if (d < bd) { bd = d; src = k; } }
  }
  f[src] = 0;
  const q = [src];
  for (let h = 0; h < q.length; h++) {
    const u = q[h], ui = u % n, uj = (u / n) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const vi = ui + di, vj = uj + dj;
      if (vi < 0 || vj < 0 || vi >= n || vj >= n) continue;
      const v = vj * n + vi;
      if (!g.ok[v] || f[v] >= 0 || Math.abs(g.y[v] - g.y[u]) > 1.6) continue;
      if (di && dj && (!g.ok[uj * n + vi] || !g.ok[vj * n + ui])) continue;
      f[v] = f[u] + 1;
      q.push(v);
    }
  }
  if (g.fields.size > 48) g.fields.delete(g.fields.keys().next().value!);
  g.fields.set(goal, f);
  return f;
}

/** Đi theo lưới đi bộ thay vì đi thẳng (tránh vực, tường, bục cao): trả điểm kế tiếp ~3 ô phía trước. */
export function route(map: MapDef, from: { x: number; z: number }, goal: { x: number; z: number }, improved = false, requireSupport = false) {
  const g = navGrid(map, improved);
  const a = cellOf(g, from.x, from.z), b = cellOf(g, goal.x, goal.z);
  if (a === b) return requireSupport && !g.ok[a] ? from : goal;
  const f = field(g, b);
  const { n } = g;
  let cur = a;
  if (f[a] < 0) {
    if (requireSupport && g.ok[a]) return from;
    // đang đứng ô không đi được (sát mép/khối) → bước vào ô đi được gần nhất trong 2 ô
    let bd = Infinity;
    const ai = a % n, aj = (a / n) | 0;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const vi = ai + di, vj = aj + dj;
      if (vi < 0 || vj < 0 || vi >= n || vj >= n) continue;
      const v = vj * n + vi;
      if (f[v] < 0) continue;
      const d = di * di + dj * dj + f[v] * 0.01;
      if (d < bd) { bd = d; cur = v; }
    }
    if (cur === a) return requireSupport ? from : goal;
    return { x: g.ox + (cur % n) * NAV_STEP, z: g.ox + ((cur / n) | 0) * NAV_STEP };
  }
  for (let step = 0; step < (improved ? 1 : 3) && f[cur] > 0; step++) {
    const ci = cur % n, cj = (cur / n) | 0;
    let best = cur, bv = f[cur], bd = Infinity;
    // chọn ô có khoảng cách BFS nhỏ nhất; hoà thì ô gần đích thẳng nhất (tránh thiên vị hướng quét ô → công bằng giữa các góc)
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const vi = ci + di, vj = cj + dj;
      if (vi < 0 || vj < 0 || vi >= n || vj >= n) continue;
      const v = vj * n + vi;
      if (improved && di && dj && (!g.ok[cj * n + vi] || !g.ok[vj * n + ci])) continue;
      if (f[v] < 0 || f[v] > bv || Math.abs(g.y[v] - g.y[cur]) > 1.6 || v === cur) continue;
      const d = (g.ox + vi * NAV_STEP - goal.x) ** 2 + (g.ox + vj * NAV_STEP - goal.z) ** 2;
      if (f[v] < bv || (f[v] === bv && best !== cur && d < bd)) { bv = f[v]; best = v; bd = d; }
    }
    if (best === cur) break;
    cur = best;
  }
  if (f[cur] === 0) return goal;
  return { x: g.ox + (cur % n) * NAV_STEP, z: g.ox + ((cur / n) | 0) * NAV_STEP };
}
