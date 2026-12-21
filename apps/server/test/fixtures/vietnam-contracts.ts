import type { LobbyPlayer, MechanicSnapshot, ModeSnapshot, RoomSettings, Snapshot } from '@bb/shared';

const base = { round: 2, maxRounds: 3, phase: 'play', phaseLeft: 14.125, target: 0, aliveMask: 0b1111, eliminatedTeams: [], mutators: [], scores: [0, 0, 0, 0] } satisfies Omit<ModeSnapshot, 'mode'>;
export const modeFixtures: ModeSnapshot[] = [
  { ...base, mode: 'last_stand', maxRounds: 0, target: 3, fogLeft: 0, scores: [2, 0, 0, 1, 0, 0, 2, 0], aliveMask: 0b11111111, slots: Array.from({ length: 8 }, (_, group) => ({ id: `p${group}`, group })) },
  { ...base, mode: 'team_score', round: 1, maxRounds: 1, phase: 'overtime', scores: [4, 4], target: 5 },
  { ...base, mode: 'heist_rush', phase: 'round_end', scores: [40, 15], extractOpen: false },
  { ...base, mode: 'chaos_lab', round: 3, phase: 'match_end', winner: 2, aliveMask: 4, eliminatedTeams: [0, 3], mutators: [] },
];

const mechanic = { round: 2, tick: 7314, phase: 'warning', phaseLeft: 2.125 } as const;
export const mechanicFixtures: MechanicSnapshot[] = [
  { ...mechanic, id: 'tide', kind: 'tide_submerge', waterY: 0.75 },
  { ...mechanic, id: 'wind', kind: 'wind_gust' },
  { ...mechanic, id: 'floor', kind: 'break_floor', brokenMask: 5 },
  { ...mechanic, id: 'ice', kind: 'ice_cycle' },
  { ...mechanic, id: 'boat', kind: 'floating_boats', positions: [[1, 2.25, 3]] },
  { ...mechanic, id: 'ball', kind: 'score_ball', p: [2, 5, 7], v: [0, 1, 2], carrier: 'p3' },
  { ...mechanic, id: 'gate', kind: 'escape_gate', activeGateIdx: 1, open: false },
];

export const snapshotFixture: Snapshot = {
  t: 'snap', time: 7314 / 60, players: [], coins: [], vaults: [], fx: [], hazards: [], treasures: [], zone: null, collapsed: false, ackSeq: 1,
};

export const lineupFixture = {
  room: { gameMode: 'last_stand', teamFormat: 'ffa', mapPool: ['harbor_sunset'], lineupEndsAt: 1_796_000_010_000 } satisfies Pick<RoomSettings, 'gameMode' | 'teamFormat' | 'mapPool' | 'lineupEndsAt'>,
  players: [
    { id: 'p0', name: 'Nemo', animal: 'bear', team: 0, ready: true, bot: false },
    { id: 'p1', name: 'Mochi', animal: 'cat', team: 0, ready: false, bot: false },
  ] satisfies LobbyPlayer[],
};
