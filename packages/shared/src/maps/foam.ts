// 11 · Trường Bắn Xốp — sân tập nhỏ 76m, hợp để làm quen và chơi nhanh. Cơ chế: bệ nhảy lên bục trung tâm, thùng đạn trượt ngang.
import { stairs, baseSets, box, defineMap, slab, stand, sym4, sym4p, sym4s, sym4z, HALF_PI_ as HP } from "../mapkit";

export const FOAM = defineMap({
  id: "foam_range",
  name: "Trường Bắn Xốp",
  tag: "Sân tập nhỏ, bệ nhảy",
  half: 40,
  sky: "day",
  below: "floor",
  boxes: [
    slab("floor", 0, 0, 76, 76, 0, 2, { c: "#a9b79a" }),
    // vạch làn tập (trang trí nổi 0.04)
    ...sym4(box("floor", 0, 0.02, -14, 76, 0.04, 0.6, { c: "#f4f1e8" })),
    // bục giữa + thùng súng
    stand("platform", 0, 0, 12, 12, 1.5, 0, { c: "#ffd23f" }),
    stand("block", 0, 0, 4, 5, 1.15, 1.5, { m: "blaster/crate-medium" }),
    // chắn tập bắn: các thùng thấp 1.15m để nhảy/nấp
    ...sym4(stand("block", -16, -8, 4, 5, 1.15, 0, { m: "blaster/crate-medium" })),
    ...sym4(stand("block", -8, -16, 5, 4, 1.15, 0, { m: "blaster/crate-medium", ry: HP })),
    ...sym4(stand("block", -22, -22, 4, 6, 1.15, 0, { m: "blaster/crate-wide" })),
    ...sym4(stand("block", -30, -12, 4, 6, 1.15, 0, { m: "blaster/crate-wide" })),
    ...sym4(stand("block", -12, -30, 6, 4, 1.15, 0, { m: "blaster/crate-wide", ry: HP })),
    ...sym4(stand("crate", -26, -4, 2, 2, 1.5)),
    ...sym4(stand("wall", -37, -26, 1, 8, 2.2, 0, { c: "#7d8798" })),
    ...stairs(0, -9, "z", 1, 5, 4, 0.375, 0.75, 0, "stair", { c: "#d0b26d" }).flatMap(sym4),
  ],
  props: [
    // bia ngắm ở rìa sân
    ...sym4p({ a: "blaster/target-large", p: [-36, 0.4, -8], h: 3, ry: HP }),
    ...sym4p({ a: "blaster/target-large", p: [-36, 0.4, -16], h: 3, ry: HP }),
    ...sym4p({ a: "blaster/target-small", p: [-30, 0.4, -33], h: 2, ry: 0 }),
    ...sym4p({ a: "blaster/blaster-e", p: [-34, 1.2, -34], h: 1.2, ry: 0.5 }),
    ...sym4p({ a: "blaster/blaster-a", p: [-17, 1.15, -8], h: 1, ry: 1.2 }),
    ...sym4p({ a: "blaster/grenade-a", p: [-20, 0, -10], h: 0.8 }),
    ...sym4p({ a: "blaster/clip-large", p: [-22, 0, -20], h: 0.8 }),
    ...sym4p({ a: "blaster/crate-small", p: [-34, 0, -30], h: 0.8 }),
    ...sym4p({ a: "factory/cone", p: [-26, 0, -18], h: 1.1 }),
    ...sym4p({ a: "factory/warning-orange", p: [-10, 0, -22], h: 1.8 }),
    ...sym4p({ a: "nature/tree_oak", p: [-39, 0, -39], h: 6 }),
  ],
  zones: [
    // 4 bệ nhảy quanh bục giữa (bục cao 1.5 → nhảy lên 3m)
    ...sym4z({ k: "pad", c: [-9, -9], size: [2.2, 2.2], y: [-0.5, 0.8], v: [0, 10, 0] }),
  ],
  // thùng đạn xốp trượt ngang giữa sân (cao 1.15m: nhảy qua được)
  sweepers: sym4s({ a: "blaster/crate-wide", size: [6, 1.15, 4], from: [-20, -15], to: [20, -15], y: 0, period: 8, phase: 0, ry: HP }),
  ...baseSets({ v: 32, s: 28, lane: 22, side: 26 }),
  dropMinBase: 14,
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "big_head", "low_grav"],
  theme: { sky: "#a9dcff", fog: "#d8efff", water: "#7a8a70", colors: { floor: "#a9b79a", platform: "#ffd23f", wall: "#7d8798", crate: "#c9783a", block: "#e8a23a" } },
});
