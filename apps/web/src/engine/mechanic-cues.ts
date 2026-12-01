import type { MechanicSnapshot } from '@bb/shared';

export type MechanicCue = 'tide_warn' | 'wind_warn' | 'ice_freeze' | 'bridge_crack' | 'gate_open' | 'gate_closing' | 'ball_pickup' | 'ball_release' | 'objective_score';

/** Snapshot-driven edges; render frames and retransmissions must not repeat sounds. */
export class MechanicCueTracker {
  private states = new Map<string, MechanicSnapshot>();
  private round = -1;
  reset() { this.states.clear(); this.round = -1; }

  update(states: readonly MechanicSnapshot[]): MechanicCue[] {
    const cues: MechanicCue[] = [];
    for (const state of states) {
      if (state.round < this.round) continue;
      if (state.round > this.round) { this.states.clear(); this.round = state.round; }
      const previous = this.states.get(state.id);
      if (previous && state.tick <= previous.tick) continue;
      this.states.set(state.id, state);
      const entered = previous?.phase !== state.phase;
      if(state.kind==='escape_gate'&&state.open&&(previous?.kind!=='escape_gate'||!previous.open||previous.activeGateIdx!==state.activeGateIdx))cues.push('gate_open');
      if(state.kind==='escape_gate'&&state.open&&state.phaseLeft<=2&&previous?.kind==='escape_gate'&&previous.open&&previous.activeGateIdx===state.activeGateIdx&&previous.phaseLeft>2)cues.push('gate_closing');
      if(state.kind==='score_ball'&&previous?.kind==='score_ball'&&previous.carrier!==state.carrier)cues.push(state.carrier?'ball_pickup':'ball_release');
      if (state.kind === 'tide_submerge' && state.phase === 'warning' && entered) cues.push('tide_warn');
      if (state.kind === 'wind_gust' && state.phase === 'warning' && entered) cues.push('wind_warn');
      if (state.kind === 'ice_cycle' && state.phase === 'active' && entered) cues.push('ice_freeze');
      if (state.kind === 'break_floor' && state.phase === 'warning') {
        const priorMask = previous?.kind === 'break_floor' ? previous.warningMask ?? 0 : 0;
        const newPanels = (state.warningMask ?? 0) & ~priorMask;
        if (entered || newPanels) cues.push('bridge_crack');
      }
    }
    return cues;
  }
}
