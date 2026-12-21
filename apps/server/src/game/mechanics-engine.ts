import { LAST_STAND_RULES, TICK_HZ, boatOffset, encodeMechanics, gateSchedule, hazardSchedule, inWindShadow, mechanicTicks, moverPos, onMechanicSurface,
  type ArenaMechanicDef, type MapDef, type MechanicForces, type MechanicSnapshot, type V3 } from '@bb/shared';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Match, Player } from './match.js';
import { ScoreBall } from './mechanics/score-ball.js';

type Point = { x: number; y: number; z: number };
type Phase = Pick<MechanicSnapshot, 'phase' | 'phaseLeft'>;
const MIN_WARNING = 2 * TICK_HZ;
const calm: Phase = { phase: 'idle', phaseLeft: 0 };
const exposureTicks = mechanicTicks(LAST_STAND_RULES.exposureSec);
const recoveryTicks = mechanicTicks(LAST_STAND_RULES.recoverySec);
const knockoutTicks = mechanicTicks(LAST_STAND_RULES.knockoutSec);

type Boundary = Extract<MechanicSnapshot, { kind: 'survival' }>;

function boundaryAt(profile: NonNullable<MapDef['survival']>, round: number, tick: number, chaos: boolean): Boundary {
  const duration = chaos ? 90 : LAST_STAND_RULES.survivalSec;
  const elapsed = Math.min(duration, tick / TICK_HZ);
  const split = chaos ? 45 : duration - 60;
  const [start, mid, final] = profile.levels;
  const middle = !chaos ? mid : profile.hazard === 'snow' ? 20 : 0;
  const end = !chaos ? final : profile.hazard === 'snow' ? 10 : profile.hazard === 'gas' ? 2.16 : 1.72;
  const first = elapsed <= split;
  const t = first ? elapsed / split : (elapsed - split) / (duration - split);
  const eased = t * t * (3 - 2 * t);
  const value = first ? start + (middle - start) * eased : middle + (end - middle) * eased;
  const base = { kind: 'survival', id: 'zone', phase: 'active', phaseLeft: duration - elapsed, round, tick } as const;
  return profile.hazard === 'snow'
    ? { ...base, hazard: 'snow', center: profile.center, radius: value }
    : { ...base, hazard: profile.hazard, height: value };
}

export class MechanicsEngine {
  private tick = 0;
  private round = 1;
  private readonly defs;
  private readonly balls: ScoreBall[] = [];
  private readonly boatByMover = new Map<number, Extract<ArenaMechanicDef, { kind: 'floating_boats' }>>();
  private readonly breakAt = new Map<string, number[]>();
  private readonly broken = new Set<number>();
  private readonly unsafe = new Set<number>();
  private readonly submergeSec = new Map<string, number>();
  private readonly drowned = new Set<string>();
  private readonly exposures = new Map<string, { ticks: number; safe: number }>();
  private boundary?: Boundary;
  private readonly steeredThisTick = new Set<string>();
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
    this.submergeSec.clear();
    this.drowned.clear();
    this.exposures.clear();
    this.steeredThisTick.clear();
    for (const times of this.breakAt.values()) times.fill(Infinity);
    for (const ball of this.balls) ball.reset();
    this.refresh();
  }

  clearPlayer(id: string) {
    this.exposures.delete(id);
    this.submergeSec.delete(id);
    this.drowned.delete(id);
    this.steeredThisTick.delete(id);
  }

  dropBallBy(p: Player) {
    for (const ball of this.balls) {
      if (ball.dropInPlace(p)) return true;
    }
    return false;
  }

  isBoat(index: number) { return this.boatByMover.has(index); }
  boatPosition(index: number): V3 | undefined {
    const def = this.boatByMover.get(index);
    if (!def) return undefined;
    const m = this.match.map.movers[index];
    const drift = this.match.gameMode === 'last_stand' ? def.driftOutPerSec : 0;
    const base = moverPos(m, this.tick / TICK_HZ);
    if (this.boundary?.hazard === 'water') {
      // Keep the centre of the hull at the waterline before applying the bob.
      base[1] = this.boundary.height;
      return boatOffset(base, this.tick, def.bobAmp, drift, 2.4);
    }
    return boatOffset(base, this.tick, def.bobAmp, drift);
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
    const chaos = this.match.gameMode === 'chaos_lab';
    const profile = chaos || this.match.gameMode === 'last_stand' || this.match.gameMode === 'team_score' ? this.match.map.survival : undefined;
    this.boundary = profile && boundaryAt(profile, this.round, this.tick, chaos);
    if (this.boundary) states.push(this.boundary);
    for (const def of this.defs) {
      if (profile && (def.kind === 'tide_submerge' || def.kind === 'ice_cycle')) continue;
      const base = { id: def.id, tick: this.tick, round: this.round };
      switch (def.kind) {
        case 'tide_submerge': {
          const rise = mechanicTicks(def.riseSec), hold = Math.max(0, Math.round(def.holdSec * TICK_HZ));
          const rules = this.match.gameMode === 'last_stand' ? LAST_STAND_RULES : undefined;
          const { activeTick, ...phase } = hazardSchedule(this.tick, mechanicTicks(rules?.tidePeriodSec ?? def.periodSec),
            Math.max(MIN_WARNING, mechanicTicks(rules?.tideWarningSec ?? def.warnSec)), rise * 2 + hold,
            rules ? mechanicTicks(rules.tideDelaySec) : 0);
          const f = phase.phase === 'active' ? Math.max(0, Math.min(1, activeTick / rise, (rise * 2 + hold - activeTick) / rise)) : 0;
          const waterY = def.baseY + (def.peakY - def.baseY) * f;
          if (this.match.gameMode === 'heist_rush' && this.match.map.id === 'hoi_an_lantern') {
            this.boundary = { ...base, ...phase, kind: 'survival', hazard:'water', height: waterY };
            states.push(this.boundary);
          } else states.push({ ...base, ...phase, kind: def.kind, waterY });
          break;
        }
        case 'wind_gust': {
          const { activeTick: _, ...phase } = hazardSchedule(this.tick, mechanicTicks(def.periodSec), Math.max(MIN_WARNING, mechanicTicks(def.warnSec)), mechanicTicks(def.activeSec));
          states.push({ ...base, ...phase, kind: def.kind });
          break;
        }
        case 'ice_cycle': {
          const { activeTick: _, ...phase } = hazardSchedule(this.tick, mechanicTicks(def.periodSec),
            mechanicTicks(def.warnSec ?? 1), mechanicTicks(def.activeSec), def.delaySec ? mechanicTicks(def.delaySec) : 0);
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

  playerEnv(p: Player, markSteered = false): MechanicForces {
    if (markSteered) this.steeredThisTick.add(p.id);
    if (!p.body?.isEnabled() || this.match.isDead(p)) {
      return { windVel: [0, 0], tractionMul: 1, submerged: false, submergeRatio: 0 };
    }
    let wx = 0, wz = 0, tractionMul = 1, submerged = false, submergeRatio = 0;
    const feet = this.feet(p);
    const cover = this.supportMap().boxes;
    const storm = this.boundary;
    if (storm?.hazard === 'snow' && Math.hypot(feet.x - storm.center[0], feet.z - storm.center[1]) > storm.radius) tractionMul = 0.14;
    if (this.boundary?.hazard === 'water' && feet.y < this.boundary.height) {
      submerged = true;
      tractionMul = 0.55;
    }
    for (const def of this.defs) {
      const state = this.states.find(s => s.id === def.id);
      if (!state || state.phase !== 'active') continue;
      if (def.kind === 'wind_gust') {
        const dir = def.dir, len = Math.hypot(dir[0], dir[1]);
        if (len > 1e-6 && !inWindShadow(this.match.pos(p), dir, cover)) {
          const speed = def.windSpeed ?? def.force * 0.48;
          wx += (dir[0] / len) * speed;
          wz += (dir[1] / len) * speed;
        }
      } else if (def.kind === 'ice_cycle') {
        if (!def.boxIndices || def.boxIndices.some(i => !this.broken.has(i) && this.match.map.boxes[i] && onMechanicSurface(feet, this.match.map.boxes[i]))) {
          tractionMul = Math.min(tractionMul, Math.max(0.05, def.frictionMul));
        }
      } else if (def.kind === 'tide_submerge' && state.kind === 'tide_submerge') {
        if (feet.y < state.waterY && feet.y < def.safeY) {
          submerged = true;
          tractionMul = Math.min(tractionMul, 0.55);
          const drownSec = def.drownSec ?? 2.5;
          submergeRatio = Math.max(submergeRatio, Math.min(1, (this.submergeSec.get(p.id) ?? 0) / drownSec));
          wx += def.pushForce * 0.25;
        }
      }
    }
    if (this.boundary && this.match.hasMutator('slippery_floor')) tractionMul = Math.max(.75, tractionMul);
    return { windVel: [wx, wz], tractionMul, submerged, submergeRatio };
  }

  beforePhysics(dt: number) {
    for (const index of this.broken) if (this.surfaceByIndex[index]?.isEnabled()) this.surfaceByIndex[index]!.setEnabled(false);
    const live = this.live();
    const submergedNow = new Set<string>();
    if (this.boundary?.hazard === 'water') {
      for (const p of live) {
        const depth = this.boundary.height - this.feet(p).y;
        if (depth <= 0) continue;
        const v = p.body!.linvel();
        const y = v.y * Math.max(0, 1 - dt * 4.5) + Math.min(2.2, depth * 1.15) * dt;
        p.body!.setLinvel({ x: v.x, y, z: v.z }, true);
      }
    }
    for (const def of this.defs) {
      const state = this.states.find(s => s.id === def.id);
      if (state?.phase !== 'active') continue;
      if (def.kind !== 'wind_gust' && def.kind !== 'tide_submerge') continue;
      const cover = def.kind === 'wind_gust' ? this.supportMap().boxes : [];
      for (const p of live) {
        if (def.kind === 'wind_gust') {
          // Only apply direct impulse when player did not already receive steering windVel this tick
          if (this.steeredThisTick.has(p.id)) continue;
          const dir = def.dir, length = Math.hypot(...dir);
          if (!length || inWindShadow(this.match.pos(p), dir, cover)) continue;
          const impulse = def.force * dt * p.body!.mass() / length;
          p.body!.applyImpulse({ x: dir[0] * impulse, y: 0, z: dir[1] * impulse }, true);
        } else if (def.kind === 'tide_submerge' && state.kind === 'tide_submerge') {
          const feet = this.feet(p);
          if (feet.y >= def.safeY || feet.y >= state.waterY) continue;
          submergedNow.add(p.id);
          // Vertical water drag + gentle buoyancy damping while wading/submerged
          const v = p.body!.linvel();
          const depth = state.waterY - feet.y;
          const buoyancy = Math.min(2.2, depth * 1.15);
          const dampedY = v.y * Math.max(0, 1 - dt * 4.5) + buoyancy * dt;
          p.body!.setLinvel({ x: v.x, y: dampedY, z: v.z }, true);
          if (!this.steeredThisTick.has(p.id) && def.pushForce) {
            p.body!.applyImpulse({ x: def.pushForce * dt * p.body!.mass(), y: 0, z: 0 }, true);
          }
          // Accumulate submersion timer (2x faster when standing head is > 1.0m underwater)
          const headY = feet.y + 1.55 * p.colliderScale;
          const rate = state.waterY - headY > 1.0 ? 2.0 : 1.0;
          const drownSec = def.drownSec ?? 2.5;
          const next = (this.submergeSec.get(p.id) ?? 0) + dt * rate;
          this.submergeSec.set(p.id, next);
          if (next >= drownSec && !this.drowned.has(p.id)) {
            this.drowned.add(p.id);
            this.match.handleDrown(p);
          }
        }
      }
    }
    // Recover breath quickly when above water or sheltered on high ground
    for (const [id, sec] of this.submergeSec) {
      if (submergedNow.has(id)) continue;
      const next = sec - dt * 2.5;
      if (next <= 0) this.submergeSec.delete(id);
      else this.submergeSec.set(id, next);
    }
    this.steeredThisTick.clear();
    for (const ball of this.balls) ball.beforePhysics(dt);
  }

  knockedOut(id: string) {
    return (this.exposures.get(id)?.ticks ?? 0) >= exposureTicks;
  }

  exposureSnapshot(id: string) {
    const state = this.exposures.get(id);
    if (!state) return undefined;
    return { exposure: Math.min(1, state.ticks / exposureTicks), hazardKO: this.knockedOut(id) };
  }

  private updateExposure(p: Player, boundary: Boundary, lethalWater: boolean) {
    const feet = this.feet(p);
    const headY = feet.y + 1.55 * p.colliderScale;
    // Rapier translations use float32. Count exact surface contact despite rounding.
    if (lethalWater && boundary.hazard === 'water' && headY <= boundary.height + 1e-6) {
      this.exposures.delete(p.id);
      this.match.handleDrown(p);
      return;
    }
    const outside = boundary.hazard === 'snow'
      ? Math.hypot(feet.x - boundary.center[0], feet.z - boundary.center[1]) > boundary.radius
      : headY < boundary.height;
    const state = this.exposures.get(p.id);
    if (!outside && !this.knockedOut(p.id)) {
      if (state && ++state.safe >= recoveryTicks) this.exposures.delete(p.id);
      return;
    }
    const progress = state ?? { ticks: 0, safe: 0 };
    progress.safe = 0;
    progress.ticks++;
    this.exposures.set(p.id, progress);
    if (progress.ticks >= exposureTicks + knockoutTicks) {
      this.exposures.delete(p.id);
      this.match.handleDrown(p);
    }
  }

  afterPhysics() {
    if (this.boundary) {
      const live = this.live();
      // Freeze eligibility for the tick so simultaneous contacts resolve equally.
      const lethalWater = this.match.gameMode === 'last_stand' && this.boundary.hazard === 'water'
        && this.boundary.phaseLeft === 0 && new Set(live.map(p => p.team)).size > 2;
      for (const p of live) this.updateExposure(p, this.boundary, lethalWater);
    }
    for (const ball of this.balls) ball.afterPhysics(this.round);
    for (const p of this.live()) {
      if (p.treasure == null || this.knockedOut(p.id)) continue;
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
    return this.playerEnv(p, false).tractionMul;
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
    const feet = this.feet(p);
    const boxes = this.supportMap().boxes;
    const storm = this.boundary;
    if (storm?.hazard === 'snow' && Math.hypot(at.x - storm.center[0], at.z - storm.center[1]) > storm.radius - 2)
      return { pos: [storm.center[0], 0, storm.center[1]] };
    if (this.boundary?.hazard === 'water' && this.match.map.id === 'cam_ranh_sub'
      && this.boundary.height > -0.4 && feet.y < 2.35) {
      if (Math.abs(at.z) > 1.7 && feet.y < 0.2) return { pos: [Math.sign(at.x || 1) * 9.7, 0, 0] };
      return { pos: [0, 2.4, 0] };
    }
    if (this.boundary?.hazard === 'water' && this.boundary.height > -0.4) {
      if (this.match.map.id === 'cai_rang_market') {
        const side = Math.sign(at.z || 1);
        if (Math.abs(at.x) > 9) return { pos: [0, 0, side * 7] };
        if (Math.abs(at.x) > 3) return { pos: [0, 0, side * 9.2] };
        if (feet.y < 2.25) return { pos: [0, 2.3, 0] };
      }
      if (this.match.map.id === 'ha_long_bay' && feet.y < 2.25) {
        if (Math.abs(at.x) > 9 && Math.abs(at.z - 7) > 1) return { pos: [Math.sign(at.x) * 12, 0, 7] };
        if (Math.abs(at.x) > 3) return { pos: [0, 0, 7.5] };
        return { pos: [0, 2.3, 0] };
      }
      if (this.match.map.id === 'hoi_an_lantern' && this.match.gameMode !== 'heist_rush' && feet.y < 3.05) {
        if (Math.abs(at.x) > 3.5) return { pos: [0, 1.4, at.z < 0 ? -8 : 8] };
        return { pos: [0, 3.1, 0] };
      }
    }
    if (this.boundary?.hazard === 'gas' && this.boundary.height > feet.y + .65 && Math.abs(at.x) > 3)
      return { pos: [0, 1.25, 3] };
    // B10 — Priority 1: Evacuate low deck to safeY high ground during tide_submerge warning/active
    for (const def of this.defs) {
      if (def.kind !== 'tide_submerge' || this.boundary) continue;
      const st = this.states.find(s => s.id === def.id);
      if (st?.phase !== 'warning' && st?.phase !== 'active') continue;
      if (feet.y >= def.safeY - 0.05) continue;
      let best: V3 | undefined;
      let bestD = Infinity;
      for (const b of boxes) {
        if (b.hidden || (b.kind !== 'platform' && b.kind !== 'floor' && b.kind !== 'dock')) continue;
        const topY = b.pos[1] + b.size[1] / 2;
        if (topY < def.safeY - 0.05) continue;
        const d = Math.hypot(b.pos[0] - at.x, b.pos[2] - at.z);
        if (d < bestD) { bestD = d; best = [b.pos[0], topY, b.pos[2]]; }
      }
      if (best) return { pos: best };
    }
    // B10 — Priority 2: Seek shelter behind cover:true pillar during wind_gust warning/active
    for (const def of this.defs) {
      if (def.kind !== 'wind_gust') continue;
      const st = this.states.find(s => s.id === def.id);
      if (st?.phase !== 'warning' && st?.phase !== 'active') continue;
      const len = Math.hypot(def.dir[0], def.dir[1]) || 1;
      const dx = def.dir[0] / len, dz = def.dir[1] / len;
      let best: V3 | undefined;
      let bestD = Infinity;
      for (const b of boxes) {
        if (!b.cover) continue;
        const sx = b.pos[0] + dx * (b.size[0] / 2 + 0.85);
        const sz = b.pos[2] + dz * (b.size[2] / 2 + 0.85);
        const d = Math.hypot(sx - at.x, sz - at.z);
        if (d < bestD) { bestD = d; best = [sx, b.pos[1], sz]; }
      }
      if (best) return { pos: best };
    }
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
      if (!state || state.phase === 'idle') continue;
      if (def.kind === 'wind_gust') {
        const cover = this.match.map.boxes.find(b => b.cover);
        const length = Math.hypot(...def.dir);
        if (cover && length) {
          const offset = Math.hypot(cover.size[0], cover.size[2]) / 2 + 0.75;
          return { pos: [cover.pos[0] + def.dir[0] / length * offset, cover.pos[1], cover.pos[2] + def.dir[1] / length * offset] };
        }
      }
      if (def.kind === 'tide_submerge' && !this.boundary) {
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
