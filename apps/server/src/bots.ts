// Bot đơn giản: nhặt xu → về két; thỉnh thoảng đi cướp két đội giàu nhất; gặp địch thì đấm.
import { HARBOR_MAP, type InputState } from "@bb/shared";
import { EMPTY_INPUT, type Match, type Player } from "./match.js";

interface Mem { mode?: "farm" | "steal"; until?: number; tick?: number; lastPos?: [number, number]; stuck?: number }

export function botThink(m: Match, p: Player): InputState {
  const mem = p.botMem as Mem;
  mem.tick = (mem.tick ?? 0) + 1;
  if (!p.body || m.isDead(p) || m.isDazed(p) || p.grabbedBy) return { ...EMPTY_INPUT };
  const t = m.pos(p);
  const inp: InputState = { ...EMPTY_INPUT, seq: mem.tick };

  if (!mem.until || m.time > mem.until) {
    mem.mode = Math.random() < 0.25 ? "steal" : "farm";
    mem.until = m.time + 6 + Math.random() * 6;
  }

  // Địch ở gần → đấm (nhả nút xen kẽ để tạo cạnh lên)
  let enemy: Player | null = null;
  let ed = 2.2 ** 2;
  for (const o of m.players.values()) {
    if (o.team === p.team || !o.body || m.isDead(o) || m.isDazed(o)) continue;
    const ot = m.pos(o);
    const d = (ot.x - t.x) ** 2 + (ot.z - t.z) ** 2;
    if (d < ed) { ed = d; enemy = o; }
  }

  let goal: { x: number; z: number } | null = null;
  let interact = false;
  if (enemy && Math.random() < 0.7) {
    const ot = m.pos(enemy);
    goal = { x: ot.x, z: ot.z };
    inp.punch = mem.tick % 14 < 4;
  } else if (p.carry >= 40 || (p.carry > 0 && m.coins.length === 0)) {
    const [vx, , vz] = HARBOR_MAP.vaults[p.team];
    goal = { x: vx, z: vz };
    inp.run = p.stamina > 30;
  } else if (mem.mode === "steal") {
    const rich = m.vaults.filter((v) => v.team !== p.team && m.time >= v.crackedUntil).sort((a, b) => b.bank - a.bank)[0];
    if (rich && rich.bank > 30) {
      const [vx, , vz] = HARBOR_MAP.vaults[rich.team];
      goal = { x: vx, z: vz };
      interact = (vx - t.x) ** 2 + (vz - t.z) ** 2 < 6;
    } else mem.mode = "farm";
  }
  if (!goal) {
    let best = Infinity;
    for (const c of m.coins) {
      const d = (c.p[0] - t.x) ** 2 + (c.p[2] - t.z) ** 2;
      if (d < best) { best = d; goal = { x: c.p[0], z: c.p[2] }; }
    }
  }
  if (!goal) goal = { x: 0, z: 0 };

  const dx = goal.x - t.x, dz = goal.z - t.z;
  const len = Math.hypot(dx, dz);
  inp.yaw = Math.atan2(dx, dz);
  if (interact) {
    inp.interact = true;
  } else if (len > 0.6) {
    inp.mx = dx / len;
    inp.mz = dz / len;
    if (goal.x === 0 && goal.z === 0 && len < 7) inp.jump = mem.tick % 30 === 0; // nhảy lên bục giữa
  }
  // Kẹt (đứng yên dù muốn chạy) → nhảy
  if (mem.tick % 20 === 0) {
    const lp = mem.lastPos;
    if (lp && Math.hypot(lp[0] - t.x, lp[1] - t.z) < 0.15 && len > 1.5 && !interact) inp.jump = true;
    mem.lastPos = [t.x, t.z];
  }
  return inp;
}
