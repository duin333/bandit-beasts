import { GAME_MODES, isGameMode, mapsForGameMode, type GameModeId, type MapId, type TeamFormat } from '@bb/shared';

export interface RoomMode {
  gameMode: GameModeId;
  teamFormat: TeamFormat;
  mapPool: MapId[];
}

export function readRoomMode(gameMode: unknown, teamFormat: unknown, pool: unknown): RoomMode | null {
  if (!isGameMode(gameMode)) return null;
  const def = GAME_MODES[gameMode];
  const format = teamFormat ?? def.defaultFormat;
  if (!(def.formats as readonly unknown[]).includes(format)) return null;
  const { BIGUPDATE_VIETNAM: vietnam, BIGUPDATE_WAVE1: wave1 } = process.env;
  const enabled = (vietnam === undefined && wave1 === undefined) || vietnam === '1' || wave1 === '1';
  if (gameMode !== 'classic' && !enabled) return null;
  const eligible = mapsForGameMode(gameMode);
  if (pool !== undefined && (!Array.isArray(pool) || pool.some(id => !eligible.includes(id)))) return null;
  const mapPool = pool === undefined ? eligible : eligible.filter(id => pool.includes(id));
  if (mapPool.length === 0) return null;
  return { gameMode, teamFormat: format as TeamFormat, mapPool };
}

export function matchesRoomMode(room: RoomMode | undefined, requested: RoomMode | undefined): boolean {
  if (!room || !requested) return room === requested;
  return room.gameMode === requested.gameMode && room.teamFormat === requested.teamFormat
    && room.mapPool.some(id => requested.mapPool.includes(id));
}
