// 6 · Khu Phố Ngoại Ô — đường vành đai quanh khu nhà, sân sau rào kín. Cơ chế: xe chạy trên đường vành đai (đụng là choáng).
import { stairs, baseSets, box, defineMap, slab, stand, sym4, sym4p, sym4s, HALF_PI_ as HP } from "../mapkit";

export const SUBURB = defineMap({
  id: "suburb",
  name: "Khu Phố Ngoại Ô",
  tag: "Xe chạy đường vành đai",
  half: 58,
  sky: "day",
  below: "floor",
  boxes: [
    slab("floor", 0, 0, 112, 112, 0, 2, { c: "#7fb069" }),
    // đường nhựa vành đai (ô vuông ở ±38, rộng 6) + 2 đường xuyên tâm
    ...sym4(box("floor", 0, 0.03, -38, 82, 0.06, 6, { c: "#4a4f58" })),
    box("floor", 0, 0.03, 0, 76, 0.06, 6, { c: "#4a4f58" }),
    box("floor", 0, 0.03, 0, 6, 0.06, 76, { c: "#4a4f58" }),
    // công viên giữa: gò đất + cây to
    stand("platform", 0, 0, 14, 14, 1.2, 0, { c: "#6aa84f" }),
    // nhà ở: khối lớn, cản tầm nhìn (cao 5m)
    ...sym4(stand("block", -22, -22, 9, 7, 5, 0, { m: "suburb/building-type-a" })),
    ...sym4(stand("block", -22, -10, 9, 7, 5, 0, { m: "suburb/building-type-m" })),
    ...sym4(stand("block", -10, -22, 7, 9, 5, 0, { m: "suburb/building-type-e", ry: HP })),
    ...sym4(stand("block", -50, -20, 9, 7, 5, 0, { m: "suburb/building-type-c" })),
    ...sym4(stand("block", -20, -50, 7, 9, 5, 0, { m: "suburb/building-type-h", ry: HP })),
    // xe đỗ: chỗ nấp thấp (nhảy qua được)
    ...sym4(stand("block", -30, -30, 2.6, 4.6, 1.9, 0, { m: "car/sedan-sports" })),
    ...sym4(stand("block", -44, -10, 2.6, 4.6, 1.9, 0, { m: "car/taxi" })),
    ...sym4(stand("block", -10, -44, 4.6, 2.6, 1.9, 0, { m: "car/van", ry: HP })),
    // sân sau rào kín
    ...sym4(stand("wall", -30, -22, 1, 12, 1.6, 0, { c: "#e8e0d0" })),
    ...sym4(stand("wall", -16, -30, 12, 1, 1.6, 0, { c: "#e8e0d0" })),
    ...sym4(stand("crate", -4, -14, 2, 2, 1.5)),
    ...stairs(0, -10, "z", 1, 6, 4, 0.3, 0.75, 0, "stair", { c: "#b9ac91" }).flatMap(sym4),
  ],
  props: [
    ...sym4p({ a: "suburb/tree-large", p: [-14, 0, -14], h: 7 }),
    ...sym4p({ a: "suburb/tree-small", p: [-26, 0, -4], h: 4 }),
    ...sym4p({ a: "suburb/planter", p: [-6, 1.2, -2], h: 0.8 }),
    ...sym4p({ a: "suburb/fence-3x3", p: [-54, 0, -34], h: 1.2 }),
    ...sym4p({ a: "suburb/driveway-long", p: [-22, 0.02, -28.5], s: 9 }),
    ...sym4p({ a: "suburb/path-stones-long", p: [-10, 0.02, -29], s: 6 }),
    ...sym4p({ a: "car/cone", p: [-34, 0, -35.5], h: 0.8 }),
    ...sym4p({ a: "car/cone", p: [-36, 0, -35.5], h: 0.8 }),
    ...sym4p({ a: "car/box", p: [-47, 0, -30], h: 1 }),
    ...sym4p({ a: "suburb/tree-large", p: [-52, 0, -52], h: 9 }),
    ...sym4p({ a: "nature/flower_redB", p: [-18, 0, -3], h: 0.6 }),
    ...sym4p({ a: "survival/signpost", p: [-42, 0, -41], h: 2.6 }),
  ],
  // xe chạy 4 cạnh vành đai (cao 1.9m); xe ngang xuyên tâm 2 làn
  sweepers: [
    ...sym4s({ a: "car/taxi", size: [4.7, 1.9, 2.4], from: [-38, -38], to: [38, -38], y: 0, period: 14, phase: 0, ry: HP }),
    { a: "car/firetruck", size: [5.6, 2.2, 2.6], from: [-34, 0], to: [34, 0], y: 0, period: 12, phase: 0.25, ry: HP },
    { a: "car/delivery", size: [2.6, 2.4, 5.4], from: [0, -34], to: [0, 34], y: 0, period: 12, phase: 0.75 },
  ],
  ...baseSets({ v: 48, s: 43, lane: 28, side: 20 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "big_head", "low_grav"],
  theme: { sky: "#9fd3ff", fog: "#cfe9ff", water: "#5a7f50", colors: { floor: "#7fb069", platform: "#6aa84f", wall: "#e8e0d0", crate: "#c9783a", block: "#d9d2c0" } },
});
