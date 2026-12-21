import type { ModeId } from './constants';

const MATCH_TEAM_CAPACITIES = { '1x4': [1, 1, 1, 1], '2x3': [2, 2, 2], '3x2': [3, 3], '2x2': [2, 2] } as const;

export const GAME_MODES = {
  last_stand: { formats: ['1x4', '2x3'], defaultFormat: '2x3', roundSec: 150, target: 3 },
  team_score: { formats: ['3x2', '2x2'], defaultFormat: '2x2', roundSec: 180, target: 100 },
  heist_rush: { formats: ['squad', 'duo'], defaultFormat: 'squad', roundSec: 90, target: 0 },
  chaos_lab: { formats: ['duo'], defaultFormat: 'duo', roundSec: 90, target: 0 },
  classic: { formats: ['squad', 'duo'], defaultFormat: 'squad' },
} as const;

export type GameModeId = keyof typeof GAME_MODES;
export type RoundModeId = Exclude<GameModeId, 'classic'>;
export type TeamFormat = ModeId | 'ffa' | keyof typeof MATCH_TEAM_CAPACITIES;

export function matchTeamCapacities(format: TeamFormat): readonly number[] | undefined {
  return MATCH_TEAM_CAPACITIES[format as keyof typeof MATCH_TEAM_CAPACITIES];
}

export const modeForTeamFormat = (format: TeamFormat): ModeId =>
  format === 'duo' || format === 'ffa' || format === '1x4' || format === '2x3' ? 'duo' : 'squad';

export const LAST_STAND_RULES = {
  survivalSec: GAME_MODES.last_stand.roundSec, exposureSec: 3.5, recoverySec: 0.5, knockoutSec: 0.5,
  dazeSec: 2, tideDelaySec: 12, tideWarningSec: 4, tidePeriodSec: 38,
  weaponFirstSec: 5, weaponIntervalSec: 18,
} as const;
export const MUTATORS = ['low_gravity', 'big_head', 'weapon_rain', 'slippery_floor', 'turbo_speed', 'double_knockback'] as const;
export type MutatorId = typeof MUTATORS[number];

export function isGameMode(value: unknown): value is GameModeId {
  return typeof value === 'string' && Object.hasOwn(GAME_MODES, value);
}

export type ObjectiveEvent = { id: string; round: number } & (
  | { kind: 'goal' | 'extract'; team: number; points: number }
  | { kind: 'ring_out'; slot: number }
);

export interface ModeSnapshot {
  mode: RoundModeId;
  round: number;
  maxRounds: number;
  phase: 'play' | 'round_end' | 'overtime' | 'match_end';
  phaseLeft: number;
  scores: number[];
  target: number;
  aliveMask: number;
  eliminatedTeams: number[];
  mutators: MutatorId[];
  fogLeft?: number;
  extractOpen?: boolean;
  winner?: number;
  slots?: { id: string; group: number }[];
}
