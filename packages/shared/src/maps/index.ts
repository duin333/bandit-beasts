import { isLegacyMapId, type LegacyMapId, type MapDef, type MapId } from "../mapkit";
import { isVietnamMap, vietnamMapsForMode, VIETNAM_IDS, VIETNAM_MAPS } from "./vietnam-development";
import type { GameModeId } from "../modes";
import { buildCustomMap, isCustomMapId, validateCustomSpec, type CustomMapSpec } from "./custom";
import { HARBOR } from "./harbor";
import { SKY } from "./sky";
import { PIRATE } from "./pirate";
import { FACTORY } from "./factory";
import { FAIRY } from "./fairy";
import { SUBURB } from "./suburb";
import { RAIL } from "./rail";
import { MOON } from "./moon";
import { FOREST } from "./forest";
import { TOY } from "./toy";
import { FOAM } from "./foam";

/** Hằng số cũ của hàng rào mép map. Hàng rào bao quanh đã bị gỡ theo yêu cầu: ai chạy ra mép sẽ rơi khỏi map (ring-out). */
export const FENCE = { h: 4.4, t: 0.8, below: 0.6 };
/** Trước đây dựng hàng rào kín quanh mép. Giữ lại hàm (trả nguyên map) để mọi chỗ gọi cũ vẫn chạy. */
export function fenced(m: MapDef): MapDef { return m; }
/** All maps use measured Polyfork colliders; keep the audit export as the same source. */
export const RAW_MAPS: Record<LegacyMapId, MapDef> = {
  harbor_sunset: fenced(HARBOR), sky_bank: fenced(SKY), pirate_isle: fenced(PIRATE), factory: fenced(FACTORY), fairy_town: fenced(FAIRY), suburb: fenced(SUBURB),
  rail_yard: fenced(RAIL), moon_base: fenced(MOON), wild_forest: fenced(FOREST), toy_room: fenced(TOY), foam_range: fenced(FOAM),
};
/** The Classic map catalog also resolves historical replay headers. */
export const LEGACY_MAPS: Readonly<Record<LegacyMapId, MapDef>> = Object.freeze({ ...RAW_MAPS });
export const MAP_IDS = Object.keys(RAW_MAPS) as MapId[];
export const MAPS = RAW_MAPS as Record<MapId, MapDef>;
// Preserve legacy enumeration for older clients. Matchmaking uses mapsForGameMode.
for (const id of VIETNAM_IDS) Object.defineProperty(MAPS, id, { value: VIETNAM_MAPS[id] });
export const HARBOR_MAP = MAPS.harbor_sunset, SKY_MAP = MAPS.sky_bank;
export const mapsForGameMode = (mode: GameModeId): MapId[] =>
  mode === "classic" ? [...MAP_IDS] : vietnamMapsForMode(mode);

export type ReplayMapResolution =
  | { ok: true; map: MapDef; source: "vietnam" | "custom" | "legacy_archive" }
  | { ok: false; reason: "missing_custom_spec" | "invalid_custom_spec" | "unknown_map" };

/**
 * A5.1 — Resolve any replay header `mapId` (Vietnam, `custom_*` with spec, or retired legacy archive).
 * Keeps legacy `.bbr.gz` replays playable without aliasing legacy IDs into the official 12-map catalog.
 */
export function resolveReplayMap(mapId: string, customSpec?: CustomMapSpec | unknown): ReplayMapResolution {
  if (isCustomMapId(mapId)) {
    if (customSpec === undefined || customSpec === null) return { ok: false, reason: "missing_custom_spec" };
    const checked = validateCustomSpec(customSpec);
    if (!checked.ok) return { ok: false, reason: "invalid_custom_spec" };
    return { ok: true, map: buildCustomMap(checked.spec), source: "custom" };
  }
  if (isVietnamMap(mapId)) return { ok: true, map: VIETNAM_MAPS[mapId], source: "vietnam" };
  if (isLegacyMapId(mapId)) return { ok: true, map: LEGACY_MAPS[mapId], source: "legacy_archive" };
  return { ok: false, reason: "unknown_map" };
}
