// 8 · Trạm Mặt Trăng — Căn cứ vũ trụ trọng lực thấp (0.55g), bệ phóng tên lửa trung tâm & bệ nhảy cao.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4z } from "../mapkit";

export const MOON = defineMap({
  id: "moon_base",
  name: "Trạm Mặt Trăng",
  tag: "Trọng lực thấp 0.55g, căn cứ vũ trụ & bệ phóng",
  half: 56,
  sky: "space",
  below: "void",
  gravityMul: 0.55,
  boxes: [
    // Bề mặt mặt trăng liền mạch rộng rãi
    slab("floor", 0, 0, 108, 108, 0, 2.4, { c: "#7f8699" }),
    // Bệ phóng tên lửa 2 tầng ở tâm map
    stand("platform", 0, 0, 16, 16, 1.8, 0, { c: "#4d5670" }),
    stand("block", 0, 0, 4.2, 4.2, 5.5, 1.8, { m: "space/rocket_baseA" }),
    stand("block", 0, 0, 3.6, 3.6, 4.5, 7.3, { m: "space/rocket_topA" }),
    ...stairs(0, -11, "z", 1, 5.2, 4, 0.45, 0.78, 0, "stair", { c: "#9ca4b8" }).flatMap(sym4),
    // Nhà vòm căn cứ & trụ phát điện đối xứng
    ...sym4(stand("block", -28, -28, 7.2, 6.2, 4.6, 0, { m: "space/hangar_largeA" })),
    ...sym4(stand("block", -38, -14, 4.4, 3.6, 2.8, 0, { m: "space/machine_generatorLarge" })),
    ...sym4(stand("block", -14, -38, 3.6, 4.4, 2.8, 0, { m: "space/turret_double", ry: HP })),
    ...sym4(stand("crate", -14, -14, 2.6, 2.6, 1.8, 0, { m: "space/barrels" })),
    ...sym4(stand("wall", -49, -39, 1.1, 8, 2.2, 0, { c: "#4d5670" })),
    ...sym4(stand("wall", -39, -49, 8, 1.1, 2.2, 0, { c: "#4d5670" })),
  ],
  props: [
    ...sym4p({ a: "space/crater", p: [-40, 0, -28], h: 1.4 }),
    ...sym4p({ a: "space/rock_crystalsLargeA", p: [-18, 0, -18], h: 3.8 }),
    ...sym4p({ a: "space/rock_crystalsLargeB", p: [-46, 0, -46], h: 4.5 }),
    ...sym4p({ a: "space/rover", p: [-34, 0, -22], h: 2.2, ry: 0.7 }),
    ...sym4p({ a: "space/satelliteDish_large", p: [-46, 0, -20], h: 4.8, ry: HP }),
    ...sym4p({ a: "space/meteor", p: [-58, 2.5, -52], h: 5.5 }),
    ...sym4p({ a: "space/astronautA", p: [-8, 1.8, -8], h: 2.0, ry: 0.78 }),
    ...sym4p({ a: "space/alien", p: [-44, 0, -34], h: 1.8, ry: 1.2 }),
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
