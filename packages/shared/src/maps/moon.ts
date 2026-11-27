// 8 · Trạm Mặt Trăng — trọng lực 0.45×, 4 hố vực giữa cạnh, tên lửa ở tâm. Cơ chế: nhảy xa, monorail quét ngang.
import { stairs, baseSets, box, defineMap, floorWithHoles, rot90, stand, sym4, sym4p, sym4s, HALF_PI_ as HP, type MoverDef } from "../mapkit";

// sàn di động chở người qua 4 hố vực (chạy dọc trục từ mép gần sang mép xa)
const pitFerry = (k: number): MoverDef => ({ size: [4.4, 0.6, 4.4], from: rot90([0, -0.3, -33], k), to: rot90([0, -0.3, -27], k), period: 8, phase: 0, c: "#7fd3ff" });

export const MOON = defineMap({
  id: "moon_base",
  name: "Trạm Mặt Trăng",
  tag: "Trọng lực thấp, hố vực",
  half: 58,
  sky: "space",
  below: "void",
  gravityMul: 0.45,
  movers: [0, 1, 2, 3].map(pitFerry),
  boxes: [
    // sàn mặt trăng có 4 hố vực (10×10) ở giữa 4 cạnh
    ...floorWithHoles("floor", 0, 0, 112, 112, [[0, -30, 10, 10], [0, 30, 10, 10], [-30, 0, 10, 10], [30, 0, 10, 10]], 0, 2, { c: "#8d909a" }),
    // bệ tên lửa giữa: bục + thân
    stand("platform", 0, 0, 14, 14, 1.4, 0, { c: "#d6d9df" }),
    stand("block", 0, 0, 7.2, 7.2, 6.4, 1.4, { m: "space/rocket_baseA" }),
    // nhà chứa tàu: tường lớn (cao 6)
    ...sym4(stand("block", -20, -12, 12, 18, 6, 0, { m: "space/hangar_largeA" })),
    ...sym4(stand("block", -12, -42, 12, 9, 3.4, 0, { m: "space/hangar_smallA" })),
    // đá, tinh thể, thùng: chỗ nấp 3m (nhảy lên được nhờ trọng lực thấp)
    ...sym4(stand("block", -28, -28, 4.6, 4.2, 2.4, 0, { m: "space/rock_largeA" })),
    ...sym4(stand("block", -42, -22, 3.7, 4.1, 2.3, 0, { m: "space/rock_crystalsLargeA" })),
    ...sym4(stand("crate", -36, -12, 2.4, 2.4, 2.4)),
    ...sym4(stand("block", -8, -26, 4.4, 2.8, 2.6, 0, { m: "space/craft_cargoA" })),
    // lan can quanh base
    ...sym4(stand("wall", -52, -38, 1, 9, 3, 0, { c: "#b8bcc6" })),
    ...stairs(0, -10, "z", 1, 5, 4, 0.35, 0.75, 0, "stair", { c: "#aeb6c6" }).flatMap(sym4),
  ],
  props: [
    // tên lửa xếp chồng trên khối đế
    { a: "space/rocket_sidesA", p: [0, 7.8, 0], h: 6 }, { a: "space/rocket_fuelA", p: [0, 13.8, 0], h: 3 }, { a: "space/rocket_topA", p: [0, 16.8, 0], h: 5 },
    ...sym4p({ a: "space/rocket_finsA", p: [-3.6, 1.4, -3.6], h: 3 }),
    ...sym4p({ a: "space/satelliteDish_large", p: [-50, 0, -22], h: 6, ry: 0.8 }),
    ...sym4p({ a: "space/rover", p: [-38, 0, -40], h: 2, ry: 0.5 }),
    ...sym4p({ a: "space/astronautA", p: [-30, 0, -46], h: 2.2, ry: 1 }),
    ...sym4p({ a: "space/rock_crystalsLargeB", p: [-47, 0, -48], h: 3 }),
    ...sym4p({ a: "space/meteor", p: [-22, 0, -48], h: 2 }),
    ...sym4p({ a: "space/crater", p: [-14, 0.01, -14], s: 6 }),
    ...sym4p({ a: "space/barrels", p: [-40, 0, -30], h: 1.5 }),
    ...sym4p({ a: "space/turret_double", p: [-44, 0, -44], h: 2.2, ry: 0.8 }),
    ...sym4p({ a: "space/machine_generatorLarge", p: [-8, 0, -8], h: 3 }),
    ...sym4p({ a: "space/alien", p: [-56, 0, -8], h: 2.2, ry: 2 }),
  ],
  // monorail quét ngang 2 làn (cao 3.2m, tránh bằng cách nhảy xa/ né sang bên)
  sweepers: sym4s({ a: "space/monorail_trainBox", size: [4.4, 3.2, 2.4], from: [-48, -33], to: [48, -33], y: 0, period: 13, phase: 0, ry: HP }),
  ...baseSets({ v: 48, s: 43, lane: 18, side: 18 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "big_head"],
  theme: { sky: "#05060f", fog: "#0a0d1c", water: "#02030a", colors: { floor: "#8d909a", platform: "#d6d9df", wall: "#b8bcc6", crate: "#c9783a", block: "#a9adb8" } },
});
