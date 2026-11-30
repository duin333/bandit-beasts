import type { MapDef, Wave1MapId } from "../mapkit";
import { CAI_RANG_MARKET } from "./cai_rang_market";
import { CAM_RANH_SUB } from "./cam_ranh_sub";
import { FANSIPAN_PEAK } from "./fansipan_peak";
import { GOLDEN_BRIDGE } from "./golden_bridge";
import { HA_LONG_BAY } from "./ha_long_bay";
import { HOI_AN_LANTERN } from "./hoi_an_lantern";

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
