// Suburb: Japanese corner shops, an open crossroads and local Polyfork traffic.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, sym4, sym4Pf, sym4p, sym4s } from "../mapkit";
import { POLYFORK_BOUNDS } from "../polyfork-bounds";

const VAN = "pf/japanese-suburban-city-street-baa482/kei-van-211ed5";
const SOLIDS = splitPf([
  pfSolid("pf/japanese-suburban-city-street-baa482/cherry-blossom-tree-3f7ab7", 0, 0.7, 0),
  ...sym4Pf(pfSolid("pf/japanese-suburban-city-street-baa482/two-storey-shophouse-183790", -24, 0, -24)),
  ...sym4Pf(pfSolid("pf/japanese-suburban-city-street-baa482/convenience-store-c30e1d", -35, 0, -20, { ry: HP })),
  ...sym4Pf(pfSolid("pf/japanese-suburban-city-street-baa482/two-storey-shophouse-183790", -20, 0, -36)),
  ...sym4Pf(pfSolid("pf/japanese-suburban-city-street-baa482/ramen-yatai-stall-53974b", -15, 0, -15)),
  ...sym4Pf(pfSolid("pf/japanese-suburban-city-street-baa482/vending-machine-471c29", -21, 0, -18)),
  ...sym4Pf(pfSolid("pf/racing-cars-kit-660d53/pickup-truck-70s-8c0080", -29, 0, -31, { ry: HP })),
  ...sym4Pf(pfSolid("pf/racing-cars-kit-660d53/station-wagon-70s-11d67b", -36, 0, -32)),
  ...sym4Pf(pfSolid("pf/japanese-suburban-city-street-baa482/ramen-yatai-stall-53974b", -35, 0, -39)),
  ...sym4Pf(pfSolid("pf/japanese-suburban-city-street-baa482/concrete-block-wall-02c715", -43, 0, -33, { kind: "wall" })),
  ...sym4Pf(pfSolid("pf/japanese-suburban-city-street-baa482/concrete-block-wall-02c715", -33, 0, -43, { ry: HP, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/japanese-suburban-city-street-baa482/concrete-block-wall-02c715", -49, 0, -28, { ry: HP, kind: "wall" })),
]);

export const SUBURB = defineMap({
  id: "suburb", name: "Khu Phố Ngoại Ô", tag: "Giao lộ, phố Nhật & xe hơi tuần tra",
  half: 56, sky: "day", below: "void", keepCenter: true,
  boxes: [
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#6ca652" }),
    slab("dock", 0, 0, 108, 18, 0.06, 0.16, { c: "#434854" }),
    slab("dock", 0, 0, 18, 108, 0.06, 0.16, { c: "#434854" }),
    slab("island", 0, 0, 10, 10, 0.7, 0.7, { c: "#74b358" }),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    ...sym4p(pfDecor("pf/japanese-suburban-city-street-baa482/cherry-blossom-tree-3f7ab7", -49, 0, -49)),
    ...sym4p(pfDecor("pf/japanese-suburban-city-street-baa482/street-lamp-29f365", -10, 0, -24)),
    ...sym4p(pfDecor("pf/racing-cars-kit-660d53/traffic-light-5e5ae6", -10, 0, -10)),
  ],
  sweepers: sym4s({ a: VAN, size: POLYFORK_BOUNDS[VAN].size, from: [-48, -3.6], to: [48, -3.6], y: 0.06, period: 9.5, phase: 0 }),
  ...baseSets({ v: 44, s: 38, lane: 24, side: 32 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head"],
  theme: { sky: "#7cc8f8", fog: "#b5e2ff", water: null, colors: { floor: "#6ca652", dock: "#434854", platform: "#74b358", wall: "#d4d8e2", block: "#d9b48f" } },
});

