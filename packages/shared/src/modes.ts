export const GAME_MODES = {
  last_stand: { formats: ['duo', 'ffa'], defaultFormat: 'duo', roundSec: 90, target: 3 },
  team_score: { formats: ['squad'], defaultFormat: 'squad', roundSec: 180, target: 100 },
  heist_rush: { formats: ['squad', 'duo'], defaultFormat: 'squad', roundSec: 90, target: 0 },
  chaos_lab: { formats: ['duo'], defaultFormat: 'duo', roundSec: 90, target: 0 },
} as const;

export type GameModeId = keyof typeof GAME_MODES;
export type TeamFormat = 'squad' | 'duo' | 'ffa';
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
  mode: GameModeId;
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
