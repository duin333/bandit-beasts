import { GAME_MODES, mapsForGameMode, type GameModeId, type MapId, type TeamFormat } from '@bb/shared';
export const modeNames:Readonly<Record<GameModeId,string>>={last_stand:'Last Stand',team_score:'Team Score',heist_rush:'Heist Rush',chaos_lab:'Chaos Lab',classic:'Cổ điển'};

export const modeMaps = mapsForGameMode;
export const modeFormats = (mode: GameModeId): readonly TeamFormat[] => GAME_MODES[mode].formats;
const teamFormatLabels: Record<TeamFormat, string> = {
  squad: 'Đấu đội 4v4', duo: 'Cặp đôi (2v2)', ffa: 'Đấu đơn (Tự do)',
  '1x4': '1vs3', '2x3': '2 người × 3 đội', '3x2': '3 người × 2 đội', '2x2': '2 người × 2 đội',
};
export const teamFormatLabel = (format: TeamFormat): string => teamFormatLabels[format];
const shortFormats: Record<TeamFormat, string> = {
  squad: '4v4', duo: '2v2', ffa: 'FFA', '1x4': '1v3', '2x3': '2 × 3', '3x2': '3v3', '2x2': '2v2',
};
export const shortFormat = (format: TeamFormat): string => shortFormats[format];
export function normalizeModePool(mode: GameModeId, pool: readonly MapId[]): MapId[] {
  const allowed = new Set(modeMaps(mode));
  return [...new Set(pool)].filter(id => allowed.has(id));
}
