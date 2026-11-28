// Factory: clear clockwise conveyors, industrial chicanes and local Polyfork machinery.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, stairs, sym4, sym4Pf, sym4p, sym4s, sym4z } from "../mapkit";
import { POLYFORK_BOUNDS } from "../polyfork-bounds";

const LOADER = "pf/construction-site-9e40b0/skid-steer-loader-268f4d";
const SOLIDS = splitPf([
  pfSolid("pf/construction-site-9e40b0/site-cabin-e9ee10", 0, 1.6, 0),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/crawler-bulldozer-b851fb", -33, 0, -25)),
  ...sym4Pf(pfSolid("pf/warehouse-and-logistics-activity-f7e79d/vertical-cardboard-baler-4881e5", -22, 0, -11)),
  // L1/L2 alternating return lanes.
  ...sym4Pf(pfSolid("pf/warehouse-and-logistics-activity-f7e79d/ibc-tote-88385a", -21.5, 0, -21.5, { s: 1.5, kind: "crate" })),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/site-hoarding-run-0273b4", -26, 0, -19, { kind: "wall" })),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/site-hoarding-run-0273b4", -19, 0, -26, { ry: HP, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/site-tool-vault-200e38", -29, 0, -33, { kind: "crate" })),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/site-generator-298792", -36, 0, -25)),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/site-generator-298792", -31, 0, -30.5)),
  ...sym4Pf(pfSolid("pf/warehouse-and-logistics-activity-f7e79d/ibc-tote-88385a", -38, 0, -14, { s: 1.5, kind: "crate" })),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/material-pallet-6af263", -14, 0, -38, { s: 1.5, kind: "crate" })),
  // L3 two-sided base entrance; spawn and sell ring stay open.
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/site-tool-vault-200e38", -35, 0, -37, { kind: "crate" })),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/site-hoarding-run-0273b4", -43, 0, -33, { kind: "wall" })),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/site-hoarding-run-0273b4", -33, 0, -43, { ry: HP, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/construction-site-9e40b0/site-tool-vault-200e38", -48, 0, -22, { kind: "crate" })),
]);

export const FACTORY = defineMap({
  id: "factory", name: "Nhà Máy Băng Chuyền", tag: "Băng chuyền chạy vòng tròn & xe công trình tuần tra",
  half: 54, sky: "morning", below: "void", keepCenter: true,
  boxes: [
    slab("floor", 0, 0, 108, 108, 0, 2.2, { c: "#5a6270" }),
    slab("island", 0, 0, 16, 16, 1.6, 1.6, { c: "#d99126" }),
    ...stairs(0, -11, "z", 1, 5.2, 4, 0.4, 0.75, 0, "stair", { c: "#7d8796" }).flatMap(sym4),
    ...sym4(slab("platform", 0, -16, 26, 4.4, 0.12, 0.3, { c: "#3f4654" })),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    ...sym4p(pfDecor("pf/construction-site-9e40b0/site-lighting-tower-674c45", -46, 0, -30)),
    ...sym4p(pfDecor("pf/construction-site-9e40b0/site-traffic-cone-d3ce94", -13, 0, -22)),
  ],
  zones: [
    ...sym4z({ k: "push", c: [0, -16], size: [26, 4.4], y: [-0.5, 0.8], v: [6.2, 0, 0] }),
    ...sym4z({ k: "pad", c: [-29, -22], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
  ],
  sweepers: sym4s({ a: LOADER, size: POLYFORK_BOUNDS[LOADER].size, from: [-38, -28], to: [12, -28], y: 0, period: 11, phase: 0 }),
  ...baseSets({ v: 44, s: 38, lane: 30, side: 38 }),
  allowedEvents: ["foam_drop", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#d89a6a", fog: "#c99573", water: null, colors: { floor: "#5a6270", platform: "#d99126", crate: "#b8732a", wall: "#d99126", block: "#6c7685" } },
});

