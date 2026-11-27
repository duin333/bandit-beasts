// 10 · Phòng Đồ Chơi Khổng Lồ — thú bé tí giữa đồ chơi khổng lồ. Cơ chế: đường đua nổi vòng quanh, xe đua đồ chơi lao qua (đụng là choáng).
import { baseSets, box, defineMap, slab, stairs, stand, sym4, sym4p, sym4s, HALF_PI_ as HP } from "../mapkit";

export const TOY = defineMap({
  id: "toy_room",
  name: "Phòng Đồ Chơi Khổng Lồ",
  tag: "Đường đua nổi, xe đồ chơi",
  half: 52,
  sky: "none",
  below: "void",
  boxes: [
    slab("floor", 0, 0, 100, 100, 0, 2, { c: "#e8b7c8" }),
    // đường đua nổi hình vuông (cao 1.2m, rộng 8m) quanh sàn, lên bằng 3 bậc thang
    ...sym4(box("floor", -24, 0.6, 0, 8, 1.2, 56, { m: "toy/track-road-wide-straight", c: "#4a4f66" })),
    ...stairs(-16.7, -8, "x", -1, 3, 3, 0.4, 1.1).flatMap((b) => sym4(b)),
    ...stairs(-31.3, 8, "x", 1, 3, 3, 0.4, 1.1).flatMap((b) => sym4(b)),
    // đồ chơi lớn làm vật cản
    ...sym4(stand("block", -10, -10, 3.2, 5.6, 5.4, 0, { m: "toy/vehicle-monster-truck" })),
    ...sym4(stand("block", -40, -20, 4.4, 4.4, 3.4, 0, { m: "toy/item-box" })),
    ...sym4(stand("block", -20, -40, 4.4, 4.4, 3.4, 0, { m: "toy/item-box" })),
    ...sym4(stand("block", -36, -6, 3.4, 5.4, 5, 0, { m: "toy/vehicle-suv", ry: 0 })),
    ...sym4(stand("block", -6, -36, 5.4, 3.4, 5, 0, { m: "toy/vehicle-truck", ry: HP })),
    ...sym4(stand("crate", -30, -38, 2, 2, 1.5)),
    ...sym4(stand("crate", -14, -18, 2, 2, 1.5)),
    // khối xếp hình ở giữa
    stand("platform", 0, 0, 10, 10, 1.4, 0, { c: "#ffd23f" }),
    stand("block", 0, 0, 3.4, 3.4, 3.4, 1.4, { m: "toy/item-box" }),
    ...stairs(0, -8, "z", 1, 4, 4, 0.35, 0.75, 0, "stair", { c: "#eba965" }).flatMap(sym4),
  ],
  props: [
    ...sym4p({ a: "toy/gate-finish", p: [-44, 0, -36], s: 8, ry: 0 }),
    ...sym4p({ a: "toy/tree", p: [-48, 0, -48], h: 12 }),
    ...sym4p({ a: "toy/tree-pine", p: [-48, 0, -26], h: 10 }),
    ...sym4p({ a: "toy/item-coin-gold", p: [-30, 1.4, -16], h: 3 }),
    ...sym4p({ a: "toy/item-banana", p: [-16, 0, -4], h: 2 }),
    ...sym4p({ a: "toy/wheel-large", p: [-44, 0, -10], h: 7, ry: HP }),
    ...sym4p({ a: "toy/vehicle-speedster", p: [-46, 0, -44], h: 3, ry: 0.8 }),
    ...sym4p({ a: "toy/supports", p: [-24, -0.5, 30], h: 0.01 }),
    ...sym4p({ a: "toy/smoke", p: [-12, 0, -44], h: 3 }),
    ...sym4p({ a: "toy/item-cone", p: [-20, 0, -32], h: 2.4 }),
  ],
  // xe đua đồ chơi chạy dọc 4 cạnh đường đua (cao 2.4m; chạy trên mặt đường 1.2m)
  sweepers: sym4s({ a: "toy/vehicle-racer", size: [2.6, 2.4, 4.4], from: [-24, -24], to: [-24, 24], y: 1.2, period: 6, phase: 0 }),
  ...baseSets({ v: 44, s: 39, lane: 14, side: 32 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "big_head", "low_grav"],
  theme: { sky: "#f7d9e6", fog: "#f7d9e6", water: "#d99ab5", colors: { floor: "#e8b7c8", platform: "#ffd23f", wall: "#8aa7e0", crate: "#c9783a", block: "#7f8fe0", stair: "#4a4f66" } },
});
