import type { LegacyMapId, MapDef, MapId } from "../mapkit";
import { VIETNAM_IDS, VIETNAM_MAPS } from "./vietnam-development";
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
export const MAP_IDS = Object.keys(RAW_MAPS) as MapId[];
export const MAPS = RAW_MAPS as Record<MapId, MapDef>;
// Explicit match and preview lookup, with legacy catalog enumeration until A5.2 cutover.
for (const id of VIETNAM_IDS) Object.defineProperty(MAPS, id, { value: VIETNAM_MAPS[id] });
export const HARBOR_MAP = MAPS.harbor_sunset, SKY_MAP = MAPS.sky_bank;
