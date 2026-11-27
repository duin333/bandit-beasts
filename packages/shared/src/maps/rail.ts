// 7 · Ga Tàu Hàng — 4 sân ga cắt nhau bởi 2 trục đường ray xuyên tâm, đoàn tàu chạy qua & cầu vượt bộ hành tầng 2.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4s, sym4z } from "../mapkit";

export const RAIL = defineMap({
  id: "rail_yard",
  name: "Ga Tàu Hàng",
  tag: "Đoàn tàu chạy xuyên ga & cầu vượt tầng 2",
  half: 56,
  sky: "morning",
  below: "floor",
  boxes: [
    // Nền ga tàu + 4 sân ga nâng nhẹ (0.4m)
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#6b655e" }),
    ...sym4(slab("dock", -32, -32, 42, 42, 0.35, 0.7, { c: "#9c968d" })),
    // Cầu vượt bộ hành trung tâm tầng 2 (y = 3.2m) vượt trên đường ray
    slab("bridge", 0, 0, 16, 16, 3.2, 0.6, { c: "#c98b32" }),
    ...sym4(slab("bridge", -14, -14, 12, 5.2, 3.2, 0.5, { c: "#7d8896" })),
    ...stairs(-20, -14, "x", 1, 4.8, 7, 0.4, 0.85, 0.35, "stair", { c: "#8b94a3" }).flatMap(sym4),
    // Toa tàu đỗ tĩnh làm vật chắn trên sân ga
    ...sym4(stand("block", -28, -18, 9.5, 3.2, 3.2, 0.35, { m: "train/train-carriage-box" })),
    ...sym4(stand("block", -18, -28, 3.2, 9.5, 3.2, 0.35, { m: "train/train-carriage-flatbed", ry: HP })),
    ...sym4(stand("block", -40, -24, 3.4, 3.4, 2.8, 0.35, { m: "factory/box-large" })),
    ...sym4(stand("wall", -49, -39, 1.1, 8, 2.2, 0.35, { c: "#7a5338" })),
    ...sym4(stand("wall", -39, -49, 8, 1.1, 2.2, 0.35, { c: "#7a5338" })),
  ],
  props: [
    // Đường ray chạy dọc theo 2 trục chính
    ...sym4p({ a: "train/railroad-straight", p: [0, 0.04, -18], h: 0.3 }),
    ...sym4p({ a: "train/railroad-straight", p: [0, 0.04, -36], h: 0.3 }),
    ...sym4p({ a: "train/railroad-straight", p: [0, 0.04, -48], h: 0.3 }),
    ...sym4p({ a: "factory/crane", p: [-44, 0.35, -16], h: 8.5, ry: HP }),
    ...sym4p({ a: "factory/warning-orange", p: [-11, 0.35, -11], h: 1.5 }),
    ...sym4p({ a: "factory/cone", p: [-11, 0.35, -24], h: 1.0 }),
    ...sym4p({ a: "fantasy/lantern", p: [-6, 3.2, -6], h: 3.0 }),
    ...sym4p({ a: "water/cargo-pile-a", p: [-46, 0.35, -30], h: 2.2 }),
  ],
  zones: [
    // Bệ bật giúp phóng thẳng lên cầu vượt tầng 2
    ...sym4z({ k: "pad", c: [-14, -6], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.8, 0] }),
  ],
  // Đầu máy & toa container chạy xuyên qua trục đường ray chính
  sweepers: [
    ...sym4s({ a: "train/train-locomotive-a", size: [7.6, 3.2, 3.2], from: [-50, -3.5], to: [50, -3.5], y: 0.05, period: 13, phase: 0, ry: HP }),
    ...sym4s({ a: "train/train-carriage-container-red", size: [7.2, 3.0, 3.2], from: [50, 3.5], to: [-50, 3.5], y: 0.05, period: 15, phase: 0.5, ry: -HP }),
  ],
  ...baseSets({ v: 44, s: 38, lane: 24, side: 34, top: 0.35 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head"],
  theme: { sky: "#e6a87c", fog: "#d9a989", water: null, colors: { floor: "#6b655e", dock: "#9c968d", bridge: "#c98b32", wall: "#7a5338", block: "#8a6d56" } },
});
