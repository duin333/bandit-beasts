// Byte Tactical Autopilot: điều khiển vật lý 60Hz mượt mà theo 7 lệnh chiến thuật rời rạc của Byte AI Streamer.
// Chỉ chạy cho nhân vật có cờ `p.byteAgent === true` trong phòng `byteMode === true`.
import { OBJECTIVE, type InputState } from "@bb/shared";
import { EMPTY_INPUT, type Match, type Player } from "../game/match.js";
import { botThink } from "../game/bots.js";

export const BYTE_TACTICS = [
  "hunt_treasure",
  "deliver_to_vault",
  "raid_enemy_vault",
  "ambush_carrier",
  "grab_weapon",
  "defend_vault",
  "brawl_nearest",
] as const;

export type ByteTactic = (typeof BYTE_TACTICS)[number];

export const isByteTactic = (v: unknown): v is ByteTactic =>
  typeof v === "string" && (BYTE_TACTICS as readonly string[]).includes(v);

const highlightsByWorld = new Map<string, string[]>();

export function recordByteHighlight(worldId: string, line: string) {
  const arr = highlightsByWorld.get(worldId) ?? [];
  arr.push(line);
  if (arr.length > 5) arr.shift();
  highlightsByWorld.set(worldId, arr);
}

export function getByteHighlights(worldId: string): string[] {
  return [...(highlightsByWorld.get(worldId) ?? [])];
}

export function clearByteHighlights(worldId: string) {
  highlightsByWorld.delete(worldId);
}

/** Tính input 60Hz cho Byte Agent dựa trên chiến thuật rời rạc đang chọn */
export function byteThink(m: Match, p: Player): InputState {
  // Nền tảng vật lý & né mép an toàn từ botThink, sau đó ghi đè mục tiêu theo chiến thuật Byte ra lệnh
  const base = botThink(m, p);
  if (!p.body || m.isDead(p) || m.isDazed(p) || p.grabbedBy) return base;

  const tactic: ByteTactic = isByteTactic(p.byteTactic) ? p.byteTactic : "hunt_treasure";
  const t = m.pos(p);
  const [bx, , bz] = m.map.vaults[p.team];
  const d2 = (x: number, z: number) => (x - t.x) ** 2 + (z - t.z) ** 2;
  const tick = ((p.botMem as { tick?: number }).tick ?? 0);

  let goal: { x: number; z: number } | null = null;
  let interact = false;
  let wantPunch = false;

  const nearestEnemy = (maxDist: number, carrierOnly = false): Player | null => {
    let best: Player | null = null;
    let bestD = maxDist * maxDist;
    for (const o of m.players.values()) {
      if (o.team === p.team || !o.body || m.isDead(o) || m.isDazed(o)) continue;
      if (carrierOnly && o.treasure == null) continue;
      const ot = m.pos(o);
      const d = d2(ot.x, ot.z);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  };

  if (tactic === "deliver_to_vault" || (p.treasure != null && tactic !== "brawl_nearest")) {
    goal = { x: bx, z: bz };
    if (d2(bx, bz) < (OBJECTIVE.sellRadius - 0.7) ** 2) interact = true;
  } else if (tactic === "hunt_treasure") {
    const ground = m.tr.list.find((x) => x.state === "ground" || x.state === "thrown" || x.state === "incoming");
    if (ground) goal = { x: ground.p[0], z: ground.p[2] };
    else {
      const carrier = nearestEnemy(60, true);
      if (carrier) {
        const ct = m.pos(carrier);
        goal = { x: ct.x, z: ct.z };
        if (d2(ct.x, ct.z) < 2.8 ** 2) wantPunch = tick % 12 < 4;
      } else {
        goal = { x: 0, z: 0 };
      }
    }
  } else if (tactic === "raid_enemy_vault") {
    const rich = m.vaults
      .filter((v) => v.team !== p.team && m.time >= v.crackedUntil && v.bank >= 1)
      .sort((a, b) => b.bank - a.bank)[0]
      ?? m.vaults.find((v) => v.team !== p.team);
    if (rich) {
      const [vx, , vz] = m.map.vaults[rich.team];
      goal = { x: vx, z: vz };
      if (d2(vx, vz) < (OBJECTIVE.sellRadius - 0.6) ** 2) interact = true;
    }
  } else if (tactic === "ambush_carrier") {
    const carrier = nearestEnemy(80, true) ?? nearestEnemy(40, false);
    if (carrier) {
      const ct = m.pos(carrier);
      goal = { x: ct.x, z: ct.z };
      if (d2(ct.x, ct.z) < 3.0 ** 2) wantPunch = tick % 10 < 4;
    }
  } else if (tactic === "grab_weapon") {
    const hazards = (m as unknown as { hazards: { k: string; p: [number, number, number] }[] }).hazards ?? [];
    const crate = hazards
      .filter((h) => h.k === "crate")
      .sort((a, b) => d2(a.p[0], a.p[2]) - d2(b.p[0], b.p[2]))[0];
    if (crate) goal = { x: crate.p[0], z: crate.p[2] };
    else {
      const ground = m.tr.list.find((x) => x.state === "ground" || x.state === "incoming");
      if (ground) goal = { x: ground.p[0], z: ground.p[2] };
    }
  } else if (tactic === "defend_vault") {
    const intruder = nearestEnemy(14, false);
    if (intruder) {
      const it = m.pos(intruder);
      goal = { x: it.x, z: it.z };
      if (d2(it.x, it.z) < 2.8 ** 2) wantPunch = tick % 10 < 4;
    } else {
      goal = { x: bx * 0.84, z: bz * 0.84 };
    }
  } else if (tactic === "brawl_nearest") {
    const foe = nearestEnemy(80, false);
    if (foe) {
      const ft = m.pos(foe);
      goal = { x: ft.x, z: ft.z };
      if (d2(ft.x, ft.z) < 3.0 ** 2) wantPunch = tick % 10 < 4;
    }
  }

  const out: InputState = { ...base };
  if (goal) {
    const dx = goal.x - t.x;
    const dz = goal.z - t.z;
    const len = Math.hypot(dx, dz);
    if (len > 0.45 && !interact) {
      out.mx = dx / len;
      out.mz = dz / len;
      out.yaw = Math.atan2(dx, dz);
      out.by = out.yaw;
      out.run = p.treasure == null && p.stamina > 25 && len > 5;
    } else if (interact) {
      out.mx = 0;
      out.mz = 0;
      out.interact = true;
    }
  }
  if (wantPunch && p.treasure == null) out.punch = true;

  // Tiêu thụ lệnh one-shot từ HTTP API (use_skill / pass_treasure)
  if (p.bytePendingSkill) {
    p.bytePendingSkill = false;
    out.skill = true;
  }
  if (p.bytePendingPass) {
    p.bytePendingPass = false;
    if (p.treasure != null) out.grab = true;
  }

  return out;
}
