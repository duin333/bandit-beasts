import type { ArenaMechanicDef, MapDef } from '@bb/shared';

export const arenaSceneFixture: Pick<MapDef, 'half' | 'boxes' | 'movers' | 'sweepers' | 'zones' | 'levers' | 'spawns' | 'dropPoints'> = {
  half: 14,
  boxes: [{ kind: 'floor', pos: [0, -0.5, 0], size: [28, 1, 28] }],
  movers: [], sweepers: [], zones: [], levers: [],
  spawns: [[-6, 1, 0], [6, 1, 0], [0, 1, 6], [0, 1, -6]],
  dropPoints: [[0, 0, 0]],
};

export const arenaObjectiveFixture: ArenaMechanicDef[] = [
  { id: 'ball', kind: 'score_ball', variant: 'ball', spawn: [0, 1, 0], radius: 0.35, points: 1,
    goals: [{ team: 0, pos: [0, 1, 3], size: [3, 2, 0.1] }, { team: 1, pos: [0, 1, -3], size: [3, 2, 0.1] }] },
  { id: 'gate', kind: 'escape_gate', gates: [{ pos: [0, 0, 0], radius: 2, label: 'A' }, { pos: [6, 0, 0], radius: 2, label: 'B' }], openSec: 1, rotateSec: 2 },
];
