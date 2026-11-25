import type { BoxDef, MapDef, MapId } from "../mapkit";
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
import { COLLIDERS } from "./colliders";

/** Hằng số cũ của hàng rào mép map. Hàng rào bao quanh đã bị gỡ theo yêu cầu: ai chạy ra mép sẽ rơi khỏi map (ring-out). */
export const FENCE = { h: 4.4, t: 0.8, below: 0.6 };
/** Trước đây dựng hàng rào kín quanh mép. Giữ lại hàm (trả nguyên map) để mọi chỗ gọi cũ vẫn chạy. */
export function fenced(m: MapDef): MapDef { return m; }
/** Bản chưa vá va chạm (script soát va chạm đọc bản này) */
export const RAW_MAPS: Record<MapId, MapDef> = {
  harbor_sunset: fenced(HARBOR), sky_bank: fenced(SKY), pirate_isle: fenced(PIRATE), factory: fenced(FACTORY), fairy_town: fenced(FAIRY), suburb: fenced(SUBURB),
  rail_yard: fenced(RAIL), moon_base: fenced(MOON), wild_forest: fenced(FOREST), toy_room: fenced(TOY), foam_range: fenced(FOAM),
};
/** Áp bản vá va chạm sinh bởi scripts/audit-collision.py --write (colliders.ts) */
function patched(m: MapDef): MapDef {
  const c = COLLIDERS[m.id]; if (!c) return m;
  const ghost = new Set(c.ghost);
  return { ...m, boxes: [...m.boxes.map((b, i) => (ghost.has(i) ? { ...b, ghost: true } : b)), ...c.add.map(([px, py, pz, sx, sy, sz]): BoxDef => ({ pos: [px, py, pz], size: [sx, sy, sz], kind: "block", hidden: true }))] };
}
export const MAPS: Record<MapId, MapDef> = Object.fromEntries(Object.entries(RAW_MAPS).map(([k, v]) => [k, patched(v)])) as Record<MapId, MapDef>;
export const MAP_IDS = Object.keys(MAPS) as MapId[];
export const HARBOR_MAP = MAPS.harbor_sunset, SKY_MAP = MAPS.sky_bank;
