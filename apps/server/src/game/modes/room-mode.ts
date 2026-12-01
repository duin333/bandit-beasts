import { GAME_MODES, MAP_IDS, MAPS, VIETNAM_IDS, isGameMode, isVietnamMap, type GameModeId, type MapId, type TeamFormat } from '@bb/shared';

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
  if (pool !== undefined && !Array.isArray(pool)) return null;
  if (pool?.some(isVietnamMap)) {
    const mapPool = VIETNAM_IDS.filter(id => pool.includes(id) && MAPS[id].modes?.includes(gameMode));
    const enabled = process.env.BIGUPDATE_WAVE1 === '1' || process.env.BIGUPDATE_VIETNAM === '1';
    if (!enabled || !mapPool.length || mapPool.length !== new Set(pool).size) return null;
    return { gameMode, teamFormat: format as TeamFormat, mapPool };
  }
  const mapPool = pool === undefined ? MAP_IDS : MAP_IDS.filter(id => pool.includes(id));
  if (!mapPool.length) return null;
  return { gameMode, teamFormat: format as TeamFormat, mapPool };
}

export function matchesRoomMode(room: RoomMode | undefined, requested: RoomMode | undefined): boolean {
  if (!room || !requested) return room === requested;
  return room.gameMode === requested.gameMode && room.teamFormat === requested.teamFormat
    && room.mapPool.some(id => requested.mapPool.includes(id));
}
