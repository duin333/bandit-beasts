import { GAME_MODES, MAPS, type GameModeId, type MapId, type TeamFormat } from '@bb/shared';
export const modeNames:Readonly<Record<GameModeId,string>>={last_stand:'Last Stand',team_score:'Team Score',heist_rush:'Heist Rush',chaos_lab:'Chaos Lab'};

export const modeMaps = (mode: GameModeId): MapId[] =>
  (Object.getOwnPropertyNames(MAPS) as MapId[]).filter(id => MAPS[id].modes?.includes(mode));
export const modeFormats = (mode: GameModeId): readonly TeamFormat[] => GAME_MODES[mode].formats;
export function normalizeModePool(mode: GameModeId, pool: readonly MapId[]): MapId[] {
  const allowed = new Set(modeMaps(mode));
  return [...new Set(pool)].filter(id => allowed.has(id));
}
