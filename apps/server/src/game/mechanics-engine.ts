import { TICK_HZ, boatOffset, encodeMechanics, gateSchedule, hazardSchedule, inWindShadow, mechanicTicks, moverPos, onMechanicSurface,
  type ArenaMechanicDef, type MapDef, type MechanicSnapshot, type V3 } from '@bb/shared';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Match, Player } from './match.js';
import { ScoreBall } from './mechanics/score-ball.js';

type Point = { x: number; y: number; z: number };
type Phase = Pick<MechanicSnapshot, 'phase' | 'phaseLeft'>;
const MIN_WARNING = 2 * TICK_HZ;
const calm: Phase = { phase: 'idle', phaseLeft: 0 };

export class MechanicsEngine {
  private tick = 0;
  private round = 1;
  private readonly defs;
  private readonly balls: ScoreBall[] = [];
  private readonly boatByMover = new Map<number, Extract<ArenaMechanicDef, { kind: 'floating_boats' }>>();
  private readonly breakAt = new Map<string, number[]>();
  private readonly broken = new Set<number>();
  private readonly unsafe = new Set<number>();
  private states: MechanicSnapshot[] = [];
  private support?: MapDef;
  private supportKey = "";
  private nav?: MapDef;
  private navKey = '';
  private readonly surfaceByIndex: (RAPIER.Collider | undefined)[];

  constructor(private readonly match: Match, surfaces: (RAPIER.Collider | undefined)[]) {
    this.surfaceByIndex = surfaces;
    this.defs = match.map.mechanics ?? [];
    const ids = new Set<string>();
    for (const def of this.defs) {
      if (!def.id || ids.has(def.id)) throw Error('Duplicate or empty arena mechanic ID: ' + def.id);
      ids.add(def.id);
      switch (def.kind) {
        case 'score_ball':
          if (!(def.radius > 0) || !def.goals.length) throw Error('Invalid score ball: ' + def.id);
          if (match.gameMode === 'team_score') this.balls.push(new ScoreBall(match, def));
          break;
        case 'escape_gate':
          if (!def.gates.length || def.gates.length > 255 || !(def.rotateSec > 0) || !(def.openSec > 0)) throw Error('Invalid gates: ' + def.id);
          break;
        case 'break_floor':
          if (!def.boxIndices.length || def.boxIndices.length > 32 || new Set(def.boxIndices).size !== def.boxIndices.length ||
            def.boxIndices.some(i => !surfaces[i])) throw Error('Invalid break panels: ' + def.id);
          this.breakAt.set(def.id, def.boxIndices.map(() => Infinity));
          break;
        case 'floating_boats':
          for (const i of def.moverIndices) {
            if (!match.map.movers[i] || this.boatByMover.has(i)) throw Error('Invalid boat mover: ' + i);
            this.boatByMover.set(i, def);
          }
          break;
      }
    }
    this.refresh();
    encodeMechanics(this.snapshot().map(state => state.kind === 'break_floor' ? { ...state, warningMask: 0xffffffff } : state), []);
  }

  reset(round: number) {
    this.round = round;
    this.tick = 0;
    for (const index of this.broken) this.surfaceByIndex[index]?.setEnabled(true);
    this.broken.clear();
    this.unsafe.clear();
    for (const times of this.breakAt.values()) times.fill(Infinity);
    for (const ball of this.balls) ball.reset();
    this.refresh();
  }

  isBoat(index: number) { return this.boatByMover.has(index); }
  boatPosition(index: number): V3 | undefined {
    const def = this.boatByMover.get(index);
    if (!def) return undefined;
    const m = this.match.map.movers[index];
    const drift = this.match.gameMode === 'last_stand' ? def.driftOutPerSec : 0;
    return boatOffset(moverPos(m, this.tick / TICK_HZ), this.tick, def.bobAmp, drift);
  }

  private feet(p: Player): Point {
    const at = this.match.pos(p);
    return { x: at.x, y: at.y - 0.95 * p.colliderScale, z: at.z };
  }

  private live() {
    return [...this.match.players.values()].filter(p => p.body?.isEnabled() && !this.match.isDead(p));
  }

  private floor(def: Extract<ArenaMechanicDef, { kind: 'break_floor' }>, live: Player[]): Phase & { brokenMask: number; warningMask?: number } {
    const times = this.breakAt.get(def.id)!;
    const warn = Math.max(MIN_WARNING, mechanicTicks(def.warnSec));
    let mask = 0, warning = 0, next = Infinity;
    for (const [slot, index] of def.boxIndices.entries()) {
      const box = this.match.map.boxes[index];
      if (!this.broken.has(index) && times[slot] === Infinity) {
        const triggered = def.trigger === 'timer' ? this.tick >= TICK_HZ * (8 + slot * 4) :
          live.reduce((weight, p) => weight + (onMechanicSurface(this.feet(p), box) ? (p.treasure == null ? 1 : 2) : 0), 0) >= (def.maxPlayers ?? 2);
        if (triggered) times[slot] = this.tick + warn;
      }
      if (this.tick >= times[slot] && !this.broken.has(index)) {
        this.surfaceByIndex[index]!.setEnabled(false);
        this.broken.add(index);
      }
      if (this.broken.has(index)) mask |= 1 << slot;
      else if (times[slot] !== Infinity) { this.unsafe.add(index); warning |= 1 << slot; next = Math.min(next, times[slot]); }
    }
    return { phase: next !== Infinity ? 'warning' : mask ? 'active' : 'idle', phaseLeft: next === Infinity ? 0 : (next - this.tick) / TICK_HZ,
      brokenMask: mask >>> 0, ...(warning ? { warningMask: warning >>> 0 } : {}) };
  }

  private refresh(live = this.live()) {
    this.unsafe.clear();
    const states: MechanicSnapshot[] = [];
    for (const def of this.defs) {
      const base = { id: def.id, tick: this.tick, round: this.round };
      switch (def.kind) {
        case 'tide_submerge': {
          const rise = mechanicTicks(def.riseSec), hold = Math.max(0, Math.round(def.holdSec * TICK_HZ));
          const { activeTick, ...phase } = hazardSchedule(this.tick, mechanicTicks(def.periodSec), Math.max(MIN_WARNING, mechanicTicks(def.warnSec)), rise * 2 + hold);
          const f = phase.phase === 'active' ? Math.max(0, Math.min(1, activeTick / rise, (rise * 2 + hold - activeTick) / rise)) : 0;
          states.push({ ...base, ...phase, kind: def.kind, waterY: def.baseY + (def.peakY - def.baseY) * f });
          break;
        }
        case 'wind_gust': {
          const { activeTick: _, ...phase } = hazardSchedule(this.tick, mechanicTicks(def.periodSec), Math.max(MIN_WARNING, mechanicTicks(def.warnSec)), mechanicTicks(def.activeSec));
          states.push({ ...base, ...phase, kind: def.kind });
          break;
        }
        case 'ice_cycle': {
          const { activeTick: _, ...phase } = hazardSchedule(this.tick, mechanicTicks(def.periodSec), TICK_HZ, mechanicTicks(def.activeSec));
          states.push({ ...base, ...phase, kind: def.kind });
          break;
        }
        case 'break_floor': states.push({ ...base, ...this.floor(def, live), kind: def.kind }); break;
        case 'floating_boats': states.push({ ...base, ...calm, phase: 'active', kind: def.kind, positions: def.moverIndices.map(i => this.boatPosition(i)!) }); break;
        case 'escape_gate':
          if (this.match.gameMode === 'heist_rush') states.push({ ...base, ...gateSchedule(this.tick, def.openSec, def.rotateSec, def.gates.length), kind: def.kind });
          break;
        case 'score_ball': break;
      }
    }
    this.states = states;
  }

  advance() {
    this.tick++;
    this.refresh();
  }

  interact(p: Player) {
    const carried = this.balls.find(ball => ball.isCarriedBy(p));
    return carried ? carried.handleInput(p) : this.balls.some(ball => ball.handleInput(p));
  }

  beforePhysics(dt: number) {
    for (const index of this.broken) if (this.surfaceByIndex[index]?.isEnabled()) this.surfaceByIndex[index]!.setEnabled(false);
    const live = this.live();
    for (const def of this.defs) {
      const state = this.states.find(s => s.id === def.id);
      if (state?.phase !== 'active') continue;
      if (def.kind !== 'wind_gust' && def.kind !== 'tide_submerge') continue;
      const cover = def.kind === 'wind_gust' ? this.supportMap().boxes : [];
      for (const p of live) {
        if (def.kind === 'wind_gust') {
          const dir = def.dir, length = Math.hypot(...dir);
          if (!length || inWindShadow(this.match.pos(p), dir, cover)) continue;
          const impulse = def.force * dt * p.body!.mass() / length;
          p.body!.applyImpulse({ x: dir[0] * impulse, y: 0, z: dir[1] * impulse }, true);
        } else if (def.kind === 'tide_submerge' && state.kind === 'tide_submerge') {
          const feet = this.feet(p);
          if (feet.y >= def.safeY || feet.y >= state.waterY) continue;
          p.body!.applyImpulse({ x: def.pushForce * dt * p.body!.mass(), y: 0, z: 0 }, true);
        }
      }
    }
    for (const ball of this.balls) ball.beforePhysics(dt);
  }

  afterPhysics() {
    for (const ball of this.balls) ball.afterPhysics(this.round);
    for (const p of this.live()) {
      if (p.treasure == null) continue;
      const at = this.feet(p);
      for (const state of this.states) {
        if (state.kind !== 'escape_gate' || !state.open) continue;
        const def = this.defs.find(d => d.id === state.id);
        if (def?.kind !== 'escape_gate') continue;
        const gate = def.gates[state.activeGateIdx];
        if (Math.hypot(at.x - gate.pos[0], at.z - gate.pos[2]) <= gate.radius && Math.abs(at.y - gate.pos[1]) <= 1.5) {
          if (this.match.tr.extract(p, true)) break;
        }
      }
    }
  }

  traction(p: Player) {
    if (!p.body?.isEnabled()) return 1;
    let multiplier = 1;
    for (const def of this.defs) {
      if (def.kind !== 'ice_cycle' || this.states.find(s => s.id === def.id)?.phase !== 'active') continue;
      if (!def.boxIndices || def.boxIndices.some(i => !this.broken.has(i) && this.match.map.boxes[i] && onMechanicSurface(this.feet(p), this.match.map.boxes[i]))) {
        multiplier = Math.min(multiplier, Math.max(0.05, def.frictionMul));
      }
    }
    return multiplier;
  }

  snapshot(): MechanicSnapshot[] {
    return [...this.states, ...this.balls.map(b => b.snapshot(this.round, this.tick))];
  }

  get gateOpen() { return this.states.some(s => s.kind === 'escape_gate' && s.open); }
  get removedSupport() { return this.broken as ReadonlySet<number>; }

  supportMap(): MapDef {
    if (!this.broken.size) return this.match.map;
    const key = [...this.broken].sort((a, b) => a - b).join(',');
    if (key !== this.supportKey) {
      this.supportKey = key;
      this.support = { ...this.match.map, boxes: this.match.map.boxes.filter((_, i) => !this.broken.has(i)) };
    }
    return this.support!;
  }

  botMap(): MapDef {
    const indices = [...new Set([...this.broken, ...this.unsafe])].sort((a, b) => a - b);
    const boats = [...this.boatByMover.keys()].map(i => ({
      kind: 'platform' as const, size: this.match.map.movers[i].size,
      pos: this.boatPosition(i)!.map(n => Math.round(n * 2) / 2) as V3,
    }));
    const levers = this.match.map.levers;
    if (!indices.length && !boats.length && !levers.length) return this.match.map;
    const key = indices.join(',') + '|' + boats.map(b => b.pos.join(',')).join(';') + '|' + this.match.arenaLeverMask;
    if (key !== this.navKey) {
      this.navKey = key;
      const barriers = levers.flatMap((lever, i) => (this.match.arenaLeverMask & (1 << (lever.link ?? i))) ? lever.open : lever.shut);
      this.nav = { ...this.match.map, boxes: [...this.match.map.boxes.filter((_, i) => !this.broken.has(i) && !this.unsafe.has(i)), ...boats, ...barriers] };
    }
    return this.nav!;
  }

  botTarget(p: Player): { pos: V3; grab?: boolean; punch?: boolean; interact?: boolean } | undefined {
    const at = this.match.pos(p);
    if (this.match.gameMode === 'team_score') {
      const ball = this.balls[0];
      if (ball) {
        const state = ball.snapshot(this.round, this.tick);
        const goal = ball.def.goals.find(g => g.team === p.team);
        if (state.phase === 'idle') return { pos: ball.def.spawn };
        if (state.carrier === p.id && goal) return { pos: goal.pos, grab: true, punch: Math.hypot(at.x - goal.pos[0], at.z - goal.pos[2]) < 9 };
        return { pos: state.p, grab: !state.carrier && Math.hypot(at.x - state.p[0], at.z - state.p[2]) < 1.8 && this.tick % 12 < 3, punch: !!state.carrier };
      }
    }
    if (this.match.gameMode === 'heist_rush') {
      if (p.treasure != null) for (const state of this.states) {
        if (state.kind !== 'escape_gate') continue;
        const def = this.defs.find(d => d.id === state.id);
        if (def?.kind === 'escape_gate') return { pos: def.gates[state.activeGateIdx].pos };
      }
      const loot = this.match.tr.list.filter(t => t.state === 'ground' || t.state === 'thrown' || t.state === 'incoming')
        .sort((a, b) => Math.hypot(a.p[0] - at.x, a.p[2] - at.z) - Math.hypot(b.p[0] - at.x, b.p[2] - at.z))[0];
      return loot ? { pos: loot.p } : undefined;
    }
    for (const def of this.defs) {
      const state = this.states.find(s => s.id === def.id);
      if (state?.phase === 'idle') continue;
      if (def.kind === 'wind_gust') {
        const cover = this.match.map.boxes.find(b => b.cover);
        const length = Math.hypot(...def.dir);
        if (cover && length) {
          const offset = Math.hypot(cover.size[0], cover.size[2]) / 2 + 0.75;
          return { pos: [cover.pos[0] + def.dir[0] / length * offset, cover.pos[1], cover.pos[2] + def.dir[1] / length * offset] };
        }
      }
      if (def.kind === 'tide_submerge') {
        const safe = this.match.map.spawns.find(s => s[1] - 0.95 >= def.safeY);
        if (safe) return { pos: safe };
        const shelter = this.match.map.boxes.find(b =>
          b.kind === 'platform' && !b.ghost && b.pos[1] + b.size[1] / 2 >= def.safeY);
        if (shelter) return { pos: [shelter.pos[0], shelter.pos[1] + shelter.size[1] / 2, shelter.pos[2]] };
      }
    }
    return undefined;
  }
}
