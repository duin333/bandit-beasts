import { GAME_MODES, type RoundModeId, type ModeSnapshot, type MutatorId, type ObjectiveEvent } from '@bb/shared';

const BREAK_SECONDS = 3;
const SUDDEN_DEATH_SECONDS = 30;
const HEIST_REGULATION_ROUNDS = 3;
const CHAOS_ROTATION: readonly (readonly MutatorId[])[] = [
  ['low_gravity', 'big_head'], ['weapon_rain', 'slippery_floor'], ['turbo_speed', 'double_knockback'],
];

export class ModeEngine {
  private round = 1;
  private phase: ModeSnapshot['phase'] = 'play';
  private elapsed = 0;
  private winner?: number;
  private heistOvertime = false;
  private readonly scores: number[];
  private readonly eliminated = new Set<number>();
  private readonly knockedOutAt = new Map<number, number>();
  private readonly seen = new Set<string>();
  private readonly slots: number[];
  readonly mode: RoundModeId;
  private readonly seed: number;
  private readonly target: number;

  constructor(mode: RoundModeId, groups: number, seed: number, target: number = GAME_MODES.team_score.target, slots = Array.from({ length: groups }, (_, i) => i)) {
    this.mode = mode;
    this.seed = seed >>> 0;
    this.target = mode === 'team_score' ? target : GAME_MODES[mode].target;
    this.scores = Array<number>(groups).fill(0);
    this.slots = slots;
  }

  get survival() { return this.mode === 'last_stand' || this.mode === 'chaos_lab'; }
  get currentPhase() { return this.phase; }
  get roundNumber() { return this.round; }
  get targetScore() { return this.target; }
  get roundSeconds() {
    return GAME_MODES[this.mode].roundSec;
  }
  get mutators(): readonly MutatorId[] {
    return this.mode === 'chaos_lab' && this.phase === 'play' ? CHAOS_ROTATION[(this.seed + this.round - 1) % CHAOS_ROTATION.length] : [];
  }

  onObjectiveEvent(event: ObjectiveEvent): boolean {
    if ((this.phase !== 'play' && this.phase !== 'overtime') || event.round !== this.round) return false;
    const key = `${event.kind}:${event.id}`;
    if (this.seen.has(key)) return false;
    if (event.kind === 'ring_out') {
      if (!this.survival || this.slots[event.slot] === undefined || this.knockedOutAt.has(event.slot)) return false;
      this.knockedOutAt.set(event.slot, this.elapsed);
    } else {
      if (!((this.mode === 'team_score' && event.kind === 'goal') || (this.mode === 'heist_rush' && event.kind === 'extract'))) return false;
      if (this.scores[event.team] === undefined || !Number.isSafeInteger(event.points) || event.points <= 0) return false;
      this.scores[event.team] += event.points;
      if (this.mode === 'team_score' && (this.phase === 'overtime' || this.scores[event.team] >= this.target)) this.finish(event.team);
    }
    this.seen.add(key);
    return true;
  }

  private get maxRounds() {
    switch (this.mode) {
      case 'last_stand': return 0;
      case 'team_score': return 1;
      case 'chaos_lab': return 3;
      case 'heist_rush': return HEIST_REGULATION_ROUNDS + Number(this.heistOvertime);
    }
  }
  private get limit() {
    if (this.phase === 'round_end') return BREAK_SECONDS;
    if (this.phase === 'overtime' && this.mode !== 'heist_rush') return SUDDEN_DEATH_SECONDS;
    return this.roundSeconds;
  }

  private finish(winner: number) {
    this.winner = winner;
    this.phase = 'match_end';
  }

  private leader(): number {
    const top = Math.max(...this.scores);
    return this.scores.indexOf(top) === this.scores.lastIndexOf(top) ? this.scores.indexOf(top) : -1;
  }

  step(dt: number) {
    if (this.phase === 'match_end') return;
    this.elapsed += dt;
    const expired = this.elapsed + 1e-8 >= this.limit;
    if (this.phase === 'round_end') {
      if (!expired) return;
      this.round++;
      this.elapsed = 0;
      this.phase = this.heistOvertime ? 'overtime' : 'play';
      this.knockedOutAt.clear();
      this.seen.clear();
      return;
    }
    if (this.survival) {
      const teams = [...new Set(this.slots)].filter(group => !this.eliminated.has(group));
      const alive = teams.filter(group => this.slots.some((slot, i) => slot === group && !this.knockedOutAt.has(i)));
      if (alive.length > 1 && !expired) return;
      if (this.mode === 'last_stand') {
        if (alive.length > 1 && this.phase === 'play') {
          this.phase = 'overtime';
          this.elapsed = 0;
          return;
        }
        if (alive.length === 1 && ++this.scores[alive[0]] >= this.target) return this.finish(alive[0]);
      } else {
        const life = (group: number) => Math.max(...this.slots.flatMap((slot, i) => slot === group ? [this.knockedOutAt.get(i) ?? Infinity] : []));
        const order = teams.sort((a, b) => {
          const rank = life(b) - life(a);
          return rank || ((a + this.seed + this.round) % this.scores.length) - ((b + this.seed + this.round) % this.scores.length);
        });
        this.scores.fill(0);
        order.forEach((group, i) => { this.scores[group] = order.length - i; });
        if (this.round >= this.maxRounds) return this.finish(order[0] ?? -1);
        if (order.length > 1) this.eliminated.add(order[order.length - 1]);
      }
    } else {
      if (!expired) return;
      if (this.mode === 'team_score') {
        const winner = this.leader();
        if (winner >= 0 || this.phase === 'overtime') return this.finish(winner);
        this.phase = 'overtime';
        this.elapsed = 0;
        return;
      }
      if (this.round >= this.maxRounds) {
        const winner = this.leader();
        if (winner >= 0 || this.heistOvertime) return this.finish(winner);
        this.heistOvertime = true;
      }
    }
    this.phase = 'round_end';
    this.elapsed = 0;
  }

  snapshot(): ModeSnapshot {
    const aliveMask = this.slots.reduce((mask, group, i) => this.eliminated.has(group) || this.knockedOutAt.has(i) ? mask : mask | (1 << i), 0);
    return {
      mode: this.mode, round: this.round, maxRounds: this.maxRounds, phase: this.phase,
      phaseLeft: this.phase === 'match_end' ? 0 : Math.max(0, this.limit - this.elapsed),
      scores: [...this.scores], target: this.target, aliveMask, eliminatedTeams: [...this.eliminated],
      mutators: [...this.mutators], ...(this.winner !== undefined ? { winner: this.winner } : {}),
    };
  }
}
