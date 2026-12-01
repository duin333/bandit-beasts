import { groundY } from "./drops";
import type { MapDef, V3 } from "./mapkit";
import type { PowerPadDef, PowerWeaponKind } from "./protocol";

export const POWER_WEAPONS = {
  rocket: { ammo: 1, speed: 22, life: 2.5, radius: 4.5, impulse: 16, up: 7.5, daze: 4.2 },
  hot_potato: { ammo: 1, speed: 18, fuse: 2.8, passCd: 0.45, radius: 4.5, impulse: 16, up: 7.5, daze: 4.5 },
  blower: { ammo: 3, range: 6.5, coneCos: Math.cos(Math.PI / 9), impulse: 15, up: 4.5 },
} as const;
export const POWER_PAD_RADIUS = 1.3;
export const POWER_PAD_RESPAWN = 42;
export const BOMB_SPEED_MUL = 1.15;
export const BOWLING = { speed: 15, up: 7.5, radius: 1.2, daze: 0.9 } as const;
export const MIMIC = {
  interval: 75,
  fuse: 0.8,
  flee: 6,
  radius: 6.5,
  daze: 3.5,
  biteRadius: 1.45,
  biteDaze: 2.5,
  biteCd: 1.8,
  chaseRange: 9,
} as const;

const WALKABLE_DROP_KINDS = new Set(["floor", "dock", "bridge"]);

/** Only flat, ground-level walkable surfaces (never roofs, stairs, walls, or tall crates). */
export function chaosFloor(map: MapDef, x: number, z: number, margin: number): number | null {
  let topY: number | null = null;
  let topKind = "";
  for (const b of map.boxes) {
    if (b.ghost) continue;
    const hx = b.size[0] / 2, hz = b.size[2] / 2;
    if (Math.abs(x - b.pos[0]) <= hx && Math.abs(z - b.pos[2]) <= hz) {
      const y = b.pos[1] + b.size[1] / 2;
      if (topY === null || y > topY) { topY = y; topKind = b.kind; }
    }
  }
  if (topY === null || !WALKABLE_DROP_KINDS.has(topKind) || topY > 2.2) return null;
  const y = topY;
  for (const [dx, dz] of [[-margin, -margin], [-margin, margin], [margin, -margin], [margin, margin]]) {
    const edge = groundY(map, x + dx, z + dz);
    if (edge === null || Math.abs(edge - y) > 0.15) return null;
  }
  for (const box of map.boxes) {
    if (box.ghost || box.pos[1] + box.size[1] / 2 <= y + 0.15 || box.pos[1] - box.size[1] / 2 >= y + 2.1) continue;
    if (Math.abs(x - box.pos[0]) < box.size[0] / 2 + margin && Math.abs(z - box.pos[2]) < box.size[2] / 2 + margin) return null;
  }
  return y;
}

export function buildPowerPads(map: MapDef): PowerPadDef[] {
  const bases = [map.vaults[0], map.vaults[2] ?? map.vaults[1]].filter(Boolean);
  const goals: V3[] = [...bases.map(([x, y, z]): V3 => [x * 0.76, y, z * 0.76]), [-4, 0, 0], [4, 0, 0]];
  const kinds: PowerWeaponKind[] = ["rocket", "blower", "hot_potato", "rocket"];
  const pads: PowerPadDef[] = [];
  const trySpot = (x: number, z: number, weapon: PowerWeaponKind) => {
    if (Math.max(Math.abs(x), Math.abs(z)) > map.half - 2 ||
        pads.some(({ pos }) => Math.hypot(pos[0] - x, pos[2] - z) < 4) ||
        map.vaults.some(([vx, , vz]) => Math.hypot(vx - x, vz - z) < 3.5)) return false;
    const y = chaosFloor(map, x, z, POWER_PAD_RADIUS);
    if (y === null) return false;
    pads.push({ id: pads.length + 1, pos: [x, y, z], weapon, respawnSec: POWER_PAD_RESPAWN });
    return true;
  };
  for (const [i, [x, , z]] of goals.entries()) {
    let placed = trySpot(x, z, kinds[i]);
    for (let r = 2; r <= 22 && !placed; r += 2) {
      for (let d = 0; d < 12 && !placed; d++) {
        const a = d * Math.PI / 6;
        placed = trySpot(x + r * Math.cos(a), z + r * Math.sin(a), kinds[i]);
      }
    }
    if (!placed) {
      const ordered = [...map.dropPoints, ...map.coinSpawns].sort((a, b) =>
        Math.hypot(a[0] - x, a[2] - z) - Math.hypot(b[0] - x, b[2] - z));
      for (const [px, , pz] of ordered) if (trySpot(px, pz, kinds[i])) break;
    }
  }
  return pads;
}
