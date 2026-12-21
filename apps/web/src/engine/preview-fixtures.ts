import { GAME_MODES, matchTeamCapacities, type ModeSnapshot, type Snapshot, type TeamFormat } from '@bb/shared';
import { modeFixtures, mechanicFixtures, snapshotFixture } from '../../../server/test/fixtures/vietnam-contracts';

export interface PreviewFixture { id: string; format: TeamFormat; snapshot: Snapshot }
// H0 contains only data and type imports: no server runtime or separate UI map registry.
export const previewFixtures: PreviewFixture[] = modeFixtures.flatMap(mode =>
  GAME_MODES[mode.mode].formats.flatMap(format => {
    const phases: ModeSnapshot['phase'][] = ['play', 'round_end', 'match_end'];
    if (mode.mode === 'team_score') phases.push('overtime');
    return phases.map(phase => {
      const capacities = matchTeamCapacities(format) ?? (format === 'duo' ? [2, 2, 2, 2] : [4, 4]);
      const groups = capacities.length;
      const slots = capacities.flatMap((capacity, group) => Array.from({ length: capacity }, () => group))
        .map((group, index) => ({ id: `p${index}`, group }));
      const modeState: ModeSnapshot = {
        ...structuredClone(mode), phase, scores: Array.from({ length: groups }, (_, i) => mode.scores[i] ?? 0),
        slots,
        aliveMask: phase === 'match_end' ? 1 : (1 << slots.length) - 1,
        eliminatedTeams: phase === 'match_end' ? Array.from({ length: groups - 1 }, (_, i) => i + 1) : [],
        winner: phase === 'match_end' ? 0 : undefined,
      };
      return { id: `${mode.mode}/${format}/${phase}`, format, snapshot: {
        ...structuredClone(snapshotFixture), modeState, mechanics: structuredClone(mechanicFixtures),
      } };
    });
  }),
);
