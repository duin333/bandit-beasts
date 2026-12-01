import { GAME_MODES, type ModeSnapshot, type Snapshot, type TeamFormat } from '@bb/shared';
import { modeFixtures, mechanicFixtures, snapshotFixture } from '../../../server/test/fixtures/vietnam-contracts';

export interface PreviewFixture { id: string; format: TeamFormat; snapshot: Snapshot }
// H0 contains only data and type imports: no server runtime or separate UI map registry.
export const previewFixtures: PreviewFixture[] = modeFixtures.flatMap(mode =>
  GAME_MODES[mode.mode].formats.flatMap(format => {
    const phases: ModeSnapshot['phase'][] = ['play', 'round_end', 'match_end'];
    if (mode.mode === 'team_score') phases.push('overtime');
    return phases.map(phase => {
      const groups = format === 'ffa' ? 8 : format === 'duo' ? 4 : 2;
      const modeState: ModeSnapshot = {
        ...structuredClone(mode), phase, scores: Array.from({ length: groups }, (_, i) => mode.scores[i] ?? 0),
        slots: Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, group: format === 'ffa' ? i : Math.floor(i / (8 / groups)) })),
        aliveMask: phase === 'match_end' ? 1 : 255,
        eliminatedTeams: phase === 'match_end' ? Array.from({ length: groups - 1 }, (_, i) => i + 1) : [],
        winner: phase === 'match_end' ? 0 : undefined,
      };
      return { id: `${mode.mode}/${format}/${phase}`, format, snapshot: {
        ...structuredClone(snapshotFixture), modeState, mechanics: structuredClone(mechanicFixtures),
      } };
    });
  }),
);
