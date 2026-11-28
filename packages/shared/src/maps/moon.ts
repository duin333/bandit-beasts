// 8 · Trạm Mặt Trăng — Căn cứ vũ trụ trọng lực thấp (0.55g), bệ phóng trung tâm & bệ nhảy cao.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, stairs, sym4, sym4Pf, sym4p, sym4z } from "../mapkit";

const SOLIDS = splitPf([
  // Bệ đáp & tháp quan sát trung tâm (đặt trên sàn nâng 1.6m)
  pfSolid("pf/space-base-kit-cf65de/landing-pad-781932", 0, 1.6, 0, { kind: "floor" }),
  pfSolid("pf/space-base-kit-cf65de/observation-tower-69b692", 0, 2.01, 0),
  // Công trình căn cứ 4 góc đối xứng
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/command-center-e65850", -26, 0, -26)),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/reactor-block-13fe72", -38, 0, -14)),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/habitat-module-b8ecc4", -14, 0, -38, { ry: HP })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/fuel-tank-3a0111", -19, 0, -19)),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/cargo-crate-696892", -14, 0, -14, { s: 1.6 })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/battery-bank-b4d362", -27, 0, -15.5, { s: 1.4 })),
  // Lớp vật chắn sole (18–24m, 28–34m), cánh & cổng căn cứ (36–46m)
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/battery-bank-b4d362", -21, 0, -10.5, { ry: HP, s: 1.4 })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/cargo-crate-696892", -10.5, 0, -21, { s: 1.7 })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/solar-array-rack-789c93", -14, 0, -28)),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/solar-array-rack-789c93", -6.5, 0, -24, { s: 1.25 })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/cargo-crate-696892", -5, 0, -46, { s: 1.7 })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/fuel-tank-3a0111", -36.5, 0, -28)),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/cargo-crate-696892", -28, 0, -36.5, { s: 1.8 })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/battery-bank-b4d362", -25, 0, -45.5, { s: 1.4 })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/comms-dish-7b129a", -46, 0, -21, { ry: HP })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/solar-array-rack-789c93", -49, 0, -35, { ry: HP })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/solar-array-rack-789c93", -35, 0, -49)),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/floodlight-mast-45d1a3", -45, 0, -30, { ry: HP })),
  ...sym4Pf(pfSolid("pf/space-base-kit-cf65de/regolith-boulder-1f1f14", -49.5, 0, -49.5, { s: 1.8 })),
]);

export const MOON = defineMap({
  id: "moon_base",
  name: "Trạm Mặt Trăng",
  tag: "Trọng lực thấp 0.55g, căn cứ vũ trụ & bệ phóng",
  half: 56,
  sky: "space",
  below: "void",
  gravityMul: 0.55,
  keepCenter: true,
  boxes: [
    // Bề mặt mặt trăng liền mạch rộng rãi
    slab("floor", 0, 0, 108, 108, 0, 2.4, { c: "#7f8699" }),
    // Bệ phóng trung tâm nâng tầng (dùng kind="floor" để không bị sập dưới tháp khi MP08)
    slab("floor", 0, 0, 18, 18, 1.6, 1.6, { c: "#4d5670" }),
    ...stairs(0, -12, "z", 1, 5.2, 4, 0.4, 0.75, 0, "stair", { c: "#9ca4b8" }).flatMap(sym4),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    ...sym4p(pfDecor("pf/space-base-kit-cf65de/landing-beacon-389372", -7.5, 1.6, -7.5)),
    ...sym4p(pfDecor("pf/space-base-kit-cf65de/rock-terrain-blob-ff95a3", -40, 0, -28)),
    ...sym4p(pfDecor("pf/space-base-kit-cf65de/regolith-terrain-blob-33148e", -22, 0, -44)),
    ...sym4p(pfDecor("pf/space-base-kit-cf65de/rover-tracks-decal-865580", -32, 0, -24, { ry: 0.6 })),
    ...sym4p(pfDecor("pf/space-base-kit-cf65de/crystal-cluster-624138", -7.8, 1.6, -6.2, { s: 1.9 })),
    ...sym4p(pfDecor("pf/space-base-kit-cf65de/survey-flag-fa500f", -41, 0, -41, { ry: 0.78 })),
    ...sym4p(pfDecor("pf/space-base-kit-cf65de/cargo-shuttle-7907d0", -60, 2.5, -24, { ry: 0.4 })),
  ],
  zones: [
    // Bệ phóng trọng lực thấp — nhảy bay vút qua cả hố thiên thạch!
    ...sym4z({ k: "pad", c: [-16, 0], size: [2.6, 2.6], y: [-0.5, 0.8], v: [0, 11.5, 0] }),
    ...sym4z({ k: "pad", c: [-32, 0], size: [2.6, 2.6], y: [-0.5, 0.8], v: [0, 11.5, 0] }),
  ],
  ...baseSets({ v: 44, s: 38, lane: 38, side: 14 }),
  allowedEvents: ["foam_drop", "coin_rain", "wind", "quake", "big_head"],
  theme: { sky: "#0b0e1e", fog: "#161b36", water: null, colors: { floor: "#7f8699", platform: "#4d5670", crate: "#5d6985", wall: "#4d5670", block: "#6c7694" } },
});
