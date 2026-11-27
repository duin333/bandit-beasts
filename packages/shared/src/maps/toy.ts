// 10 · Phòng Đồ Chơi — Đường đua đồ chơi rực rỡ, khối xếp hình khổng lồ, xe đồ chơi phóng nhanh & chuỗi bệ bật cao su.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4s, sym4z } from "../mapkit";

export const TOY = defineMap({
  id: "toy_room",
  name: "Phòng Đồ Chơi",
  tag: "Đường đua xe đồ chơi & chuỗi bệ bật liên hoàn",
  half: 56,
  sky: "day",
  below: "floor",
  boxes: [
    // Sàn gỗ phòng chơi + đường đua vòng vuông nổi bật
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#e6c38c" }),
    ...sym4(slab("dock", 0, -25, 58, 9.5, 0.06, 0.16, { c: "#3b4259" })),
    // Đảo Khối Gỗ trung tâm nhiều bậc sắc màu
    stand("platform", 0, 0, 18, 18, 1.6, 0, { c: "#ff6b6b" }),
    stand("platform", 0, 0, 10, 10, 1.6, 1.6, { c: "#ffd23f" }),
    stand("block", 0, 0, 3.6, 3.6, 4.2, 3.2, { m: "toy/item-box" }),
    ...stairs(0, -12, "z", 1, 5.2, 4, 0.4, 0.78, 0, "stair", { c: "#4ecdc4" }).flatMap(sym4),
    // Khối xếp hình & hộp đồ chơi tạo đường nhảy parkour
    ...sym4(stand("block", -15, -15, 4.0, 4.0, 2.4, 0, { c: "#45b7d1" })),
    ...sym4(stand("block", -36, -16, 4.4, 3.6, 2.6, 0, { c: "#f7b731" })),
    ...sym4(stand("block", -16, -36, 3.6, 4.4, 2.6, 0, { c: "#a55eea" })),
    ...sym4(stand("crate", -34, -34, 2.8, 2.8, 2.0, 0, { m: "toy/item-box" })),
    ...sym4(stand("wall", -49, -39, 1.1, 8, 2.2, 0, { c: "#ff6b6b" })),
    ...sym4(stand("wall", -39, -49, 8, 1.1, 2.2, 0, { c: "#4ecdc4" })),
  ],
  props: [
    ...sym4p({ a: "toy/gate-finish", p: [0, 0.06, -25], h: 6.2 }),
    ...sym4p({ a: "toy/tree", p: [-46, 0, -14], h: 5.5 }),
    ...sym4p({ a: "toy/tree-pine", p: [-14, 0, -46], h: 5.8 }),
    ...sym4p({ a: "toy/item-cone", p: [-20, 0, -20], h: 1.4 }),
    ...sym4p({ a: "toy/item-coin-gold", p: [-7, 1.6, -7], h: 1.4 }),
    ...sym4p({ a: "toy/wheel-large", p: [-44, 0, -44], h: 3.2 }),
    ...sym4p({ a: "toy/item-banana", p: [-30, 0, -14], h: 1.2 }),
  ],
  zones: [
    // Chuỗi bệ bật cao su phóng lên tầng trên
    ...sym4z({ k: "pad", c: [-15, -10], size: [2.5, 2.5], y: [-0.5, 0.8], v: [0, 12.8, 0] }),
    ...sym4z({ k: "pad", c: [-10, -15], size: [2.5, 2.5], y: [-0.5, 0.8], v: [0, 12.8, 0] }),
    ...sym4z({ k: "pad", c: [-36, -22], size: [2.5, 2.5], y: [-0.5, 0.8], v: [0, 12.5, 0] }),
  ],
  // Xe đua & xe tải quái vật chạy vòng quanh đường đua đồ chơi
  sweepers: [
    ...sym4s({ a: "toy/vehicle-monster-truck", size: [4.2, 2.4, 2.6], from: [-34, -25], to: [34, -25], y: 0.06, period: 10.5, phase: 0, ry: HP }),
    ...sym4s({ a: "toy/vehicle-speedster", size: [3.8, 1.4, 2.0], from: [34, -21], to: [-34, -21], y: 0.06, period: 8.5, phase: 0.5, ry: -HP }),
  ],
  ...baseSets({ v: 44, s: 38, lane: 34, side: 14 }),
  allowedEvents: ["foam_drop", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#96e0ff", fog: "#d6f2ff", water: null, colors: { floor: "#e6c38c", dock: "#3b4259", platform: "#ff6b6b", crate: "#f7b731", wall: "#ff6b6b", block: "#45b7d1" } },
});
