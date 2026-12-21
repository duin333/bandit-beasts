import type { MapDef, MapId } from "./mapkit";
import { WEAPON_KINDS, type PowerWeaponKind, type WeaponKind } from "./protocol";

export type PracticeWeapon = WeaponKind | PowerWeaponKind | "foam";
export const PRACTICE_TARGETS = [-6,-2,2,6];
const weapons: PracticeWeapon[] = [...WEAPON_KINDS, "foam", "rocket", "blower", "hot_potato"];
export const PRACTICE_RACK = weapons.map((weapon, i) => ({
  weapon, x: (i - Math.floor(weapons.length / 2)) * 2.2, z: -3,
}));
export const PRACTICE_MAP: MapDef = {
  id: "custom_practice" as MapId, name: "Sân luyện tập", tag: "Thử vũ khí", half: 21,
  boxes: [{ kind: "floor", pos: [0,-0.6,0], size: [42,1.2,42] }],
  props: [], zones: [], sweepers: [], movers: [], levers: [], coinSpawns: [], dropPoints: [], allowedEvents: [],
  vaults: [[0,0,-18],[0,0,18]], spawns: [[0,1.2,-10],[0,1.2,5]],
  sky: "day", below: "clouds",
  theme: { sky: "#90d5fa", fog: "#d2efff", water: null, colors: {floor:"#87c993"} },
};
