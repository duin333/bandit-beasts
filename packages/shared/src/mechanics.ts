import { TICK_HZ } from './constants';
import type { BoxDef, MapDef } from './mapkit';
type Point = [number, number, number];
export interface MechanicForces {
  windVel: [number, number];
  tractionMul: number;
  submerged: boolean;
  submergeRatio: number;
}

export type ArenaMechanicDef = { id: string } & (
  | { kind: 'tide_submerge'; baseY: number; peakY: number; safeY: number; periodSec: number; warnSec: number; riseSec: number; holdSec: number; pushForce: number; drownSec?: number }
  | { kind: 'wind_gust'; dir: [number, number]; force: number; periodSec: number; warnSec: number; activeSec: number; windSpeed?: number }
  | { kind: 'break_floor'; boxIndices: number[]; trigger: 'timer' | 'weight'; warnSec: number; maxPlayers?: number }
  | { kind: 'ice_cycle'; periodSec: number; activeSec: number; frictionMul: number; warnSec?: number; delaySec?: number; boxIndices?: number[] }
  | { kind: 'floating_boats'; moverIndices: number[]; bobAmp: number; driftOutPerSec?: number }
  | { kind: 'score_ball'; variant: 'ball' | 'candy' | 'coal' | 'fireball'; spawn: Point; radius: number; points: number; goals: { team: number; pos: Point; size: Point }[] }
  | { kind: 'escape_gate'; gates: { pos: Point; radius: number; label: string }[]; openSec: number; rotateSec: number }
);

export type MechanicSnapshot = { id: string; round: number; tick: number; phase: 'idle' | 'warning' | 'active'; phaseLeft: number } & (
  | { kind: 'survival'; hazard: 'water' | 'gas'; height: number }
  | { kind: 'survival'; hazard: 'snow'; center: [number, number]; radius: number }
  | { kind: 'tide_submerge'; waterY: number }
  | { kind: 'wind_gust' } | { kind: 'ice_cycle' }
  | { kind: 'break_floor'; brokenMask: number; warningMask?: number }
  | { kind: 'floating_boats'; positions: Point[] }
  | { kind: 'score_ball'; p: Point; v: Point; carrier: string | null }
  | { kind: 'escape_gate'; activeGateIdx: number; open: boolean }
);



export function activeEscapeGate(map: MapDef, states: readonly MechanicSnapshot[]) {
  const gate = states.find(s => s.kind === 'escape_gate' && s.open);
  const definition = map.mechanics?.find(d => d.kind === 'escape_gate' && d.id === gate?.id);
  if (gate?.kind === 'escape_gate' && definition?.kind === 'escape_gate') return definition.gates[gate.activeGateIdx];
}

type Vector = { x: number; y: number; z: number };
type Volume = { pos: readonly number[]; size: readonly number[] };

export const mechanicTicks = (seconds: number) => Math.max(1, Math.round(seconds * TICK_HZ));

export function hazardSchedule(tick: number, period: number, warn: number, active: number, delay = 0) {
  if (tick < delay) return { phase: 'idle', phaseLeft: (delay - tick) / TICK_HZ, activeTick: 0 } as const;
  const at = (tick - delay) % Math.max(period, warn + active);
  const phase = at < warn ? 'warning' : at < warn + active ? 'active' : 'idle';
  const until = phase === 'warning' ? warn : phase === 'active' ? warn + active : Math.max(period, warn + active);
  return { phase, phaseLeft: (until - at) / TICK_HZ, activeTick: Math.max(0, at - warn) } as const;
}

export function gateSchedule(tick: number, openSec: number, rotateSec: number, count: number) {
  const period = mechanicTicks(rotateSec), window = Math.min(period, mechanicTicks(openSec));
  const at = tick % period, open = at < window;
  return { activeGateIdx: Math.floor(tick / period) % count, open, phase: open ? 'active' : 'idle', phaseLeft: ((open ? window : period) - at) / TICK_HZ } as const;
}

export function inWindShadow(p: Vector, dir: readonly number[], boxes: readonly (Volume & { cover?: boolean })[]) {
  return boxes.some(({ cover, pos, size }) => {
    if (!cover || Math.abs(p.y - pos[1]) > size[1] / 2) return false;
    let near = 0, far = Infinity;
    for (const [axis, origin] of [[0, p.x], [2, p.z]] as const) {
      const d = -dir[axis === 0 ? 0 : 1], offset = origin - pos[axis], half = size[axis] / 2;
      if (Math.abs(d) < 1e-8) { if (Math.abs(offset) > half) return false; continue; }
      const a = (-half - offset) / d, b = (half - offset) / d;
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    }
    return near <= far;
  });
}

export function onMechanicSurface(feet: Vector, box: Volume) {
  return Math.abs(feet.x - box.pos[0]) <= box.size[0] / 2 &&
    Math.abs(feet.z - box.pos[2]) <= box.size[2] / 2 &&
    Math.abs(feet.y - box.pos[1] - box.size[1] / 2) <= 0.35;
}

export function boatOffset(base: Point, tick: number, bobAmp: number, driftOutPerSec = 0, driftLimit = 8): Point {
  const seconds = tick / TICK_HZ;
  const drift = Math.min(driftLimit, Math.max(0, seconds - 50) * Math.max(0, driftOutPerSec));
  const length = Math.hypot(base[0], base[2]) || 1;
  return [base[0] + drift * base[0] / length, base[1] + Math.sin(seconds * Math.PI) * bobAmp, base[2] + drift * base[2] / length];
}

/** Authoritative support to apply before predicted collision/traction queries. */
export function arenaSupport(map: MapDef, states: readonly MechanicSnapshot[]) {
  const removed = new Set<number>();
  const movers = new Map<number, Point>();
  const ice: { indices?: number[]; multiplier: number }[] = [];
  const byId = new Map(states.map(state => [state.id, state]));
  for (const def of map.mechanics ?? []) {
    const state = byId.get(def.id);
    if (!state) continue;
    if (def.kind === 'break_floor' && state.kind === 'break_floor') {
      def.boxIndices.forEach((index, slot) => { if ((state.brokenMask >>> slot) & 1) removed.add(index); });
    } else if (def.kind === 'floating_boats' && state.kind === 'floating_boats') {
      def.moverIndices.forEach((index, slot) => { if (state.positions[slot]) movers.set(index, state.positions[slot]); });
    } else if (def.kind === 'ice_cycle' && state.kind === 'ice_cycle' && state.phase === 'active') {
      ice.push({ indices: def.boxIndices, multiplier: def.frictionMul });
    }
  }
  return {
    boxes: removed.size ? map.boxes.filter((_, i) => !removed.has(i)) : map.boxes,
    moverPositions: movers,
    traction(feet: Vector) {
      let multiplier = 1;
      for (const effect of ice) if (!effect.indices || effect.indices.some(i => !removed.has(i) && map.boxes[i] && onMechanicSurface(feet, map.boxes[i]))) {
        multiplier = Math.min(multiplier, Math.max(0.05, effect.multiplier));
      }
      return multiplier;
    },
  } satisfies { boxes: BoxDef[]; moverPositions: Map<number, Point>; traction(feet: Vector): number };
}
