import type { MapDef, VietnamMapId, Wave1MapId, Wave2MapId } from "../mapkit";
import type { GameModeId } from "../modes";
import { BEN_THANH_HALL } from "./ben_thanh_hall";
import { BEN_TRE_FACTORY } from "./ben_tre_factory";
import { CAI_RANG_MARKET } from "./cai_rang_market";
import { CAM_RANH_SUB } from "./cam_ranh_sub";
import { FANSIPAN_PEAK } from "./fansipan_peak";
import { GOLDEN_BRIDGE } from "./golden_bridge";
import { HA_LONG_BAY } from "./ha_long_bay";
import { HANOI_STATION } from "./hanoi_station";
import { HOI_AN_LANTERN } from "./hoi_an_lantern";
import { HUE_CITADEL } from "./hue_citadel";
import { LANDMARK_81 } from "./landmark_81";
import { MY_DINH_ARENA } from "./my_dinh_arena";

export const VIETNAM_WAVE1: Readonly<Record<Wave1MapId, MapDef>> = Object.freeze({
  cam_ranh_sub: CAM_RANH_SUB,
  ha_long_bay: HA_LONG_BAY,
  golden_bridge: GOLDEN_BRIDGE,
  fansipan_peak: FANSIPAN_PEAK,
  cai_rang_market: CAI_RANG_MARKET,
  hoi_an_lantern: HOI_AN_LANTERN,
});
export const WAVE1_IDS = Object.keys(VIETNAM_WAVE1) as Wave1MapId[];
export const isWave1Map = (id: unknown): id is Wave1MapId =>
  typeof id === "string" && Object.hasOwn(VIETNAM_WAVE1, id);

export const VIETNAM_WAVE2: Readonly<Record<Wave2MapId, MapDef>> = Object.freeze({
  my_dinh_arena: MY_DINH_ARENA,
  hanoi_station: HANOI_STATION,
  ben_thanh_hall: BEN_THANH_HALL,
  hue_citadel: HUE_CITADEL,
  landmark_81: LANDMARK_81,
  ben_tre_factory: BEN_TRE_FACTORY,
});
export const WAVE2_IDS = Object.keys(VIETNAM_WAVE2) as Wave2MapId[];
export const isWave2Map = (id: unknown): id is Wave2MapId =>
  typeof id === "string" && Object.hasOwn(VIETNAM_WAVE2, id);

export const VIETNAM_MAPS: Readonly<Record<VietnamMapId, MapDef>> = Object.freeze({
  ...VIETNAM_WAVE1,
  ...VIETNAM_WAVE2,
});
export const VIETNAM_IDS = Object.keys(VIETNAM_MAPS) as VietnamMapId[];
export const isVietnamMap = (id: unknown): id is VietnamMapId =>
  typeof id === "string" && Object.hasOwn(VIETNAM_MAPS, id);

/** A4.7 development map-pool helper (exact 6-map pools per mode, prior to A5.2 official cutover). */
export const vietnamMapsForMode = (mode: GameModeId): VietnamMapId[] =>
  VIETNAM_IDS.filter((id) => VIETNAM_MAPS[id].modes?.includes(mode));
