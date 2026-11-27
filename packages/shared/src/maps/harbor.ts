// 1 · Cảng Cá Hoàng Hôn — Bến cảng rộng quanh đảo hải đăng 2 tầng, container xếp tầng & xe tải tuần tra.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4s, sym4z } from "../mapkit";

const CONT_A = "water/cargo-container-a", CONT_B = "water/cargo-container-b", CONT_C = "water/cargo-container-c";

export const HARBOR = defineMap({
  id: "harbor_sunset",
  name: "Cảng Cá Hoàng Hôn",
  tag: "Xe tải tuần tra vòng cảng & container 2 tầng",
  half: 56,
  sky: "morning",
  below: "water",
  boxes: [
    // Mặt bến cảng liền mạch rộng rãi, bao quanh bởi biển
    slab("dock", 0, 0, 108, 108, 0, 2),
    // Đảo Hải Đăng trung tâm 2 tầng
    stand("platform", 0, 0, 18, 18, 1.6, 0),
    stand("block", 0, 0, 3.8, 3.8, 11.5, 1.6, { m: "pirate/tower-complete-large" }),
    ...stairs(0, -12, "z", 1, 5.6, 4, 0.4, 0.75, 0, "stair", { c: "#c29263" }).flatMap(sym4),
    // Container xếp tạo hành lang & tầng 2 leo bằng bệ bật
    ...sym4(stand("block", -15, -15, 6.4, 3.2, 2.6, 0, { m: CONT_A })),
    ...sym4(stand("block", -15, -15, 6.0, 2.8, 2.4, 2.6, { m: CONT_C })),
    ...sym4(stand("block", -36, -16, 3.2, 6.4, 2.6, 0, { m: CONT_B, ry: HP })),
    ...sym4(stand("block", -16, -36, 6.4, 3.2, 2.6, 0, { m: CONT_A })),
    // Sạp chợ cá ven bến
    ...sym4(stand("block", -38, -28, 2.4, 3.2, 1.2, 0, { m: "fantasy/stall-red" })),
    ...sym4(stand("block", -28, -38, 3.2, 2.4, 1.2, 0, { m: "fantasy/stall", ry: HP })),
    // Thùng gỗ & tường chắn lưng két
    ...sym4(stand("crate", -12, -24, 2, 2, 1.5)),
    ...sym4(stand("crate", -24, -12, 2, 2, 1.5)),
    ...sym4(stand("wall", -49, -39, 1.1, 8, 2.2, 0, { c: "#6b4f35" })),
    ...sym4(stand("wall", -39, -49, 8, 1.1, 2.2, 0, { c: "#6b4f35" })),
  ],
  props: [
    // Đội tàu hàng & thuyền buồm ngoài khơi
    { a: "water/ship-cargo-a", p: [0, -3.4, -74], h: 8.5, ry: 0.1 },
    { a: "water/ship-cargo-b", p: [0, -3.4, 74], h: 8.5, ry: 3.2 },
    { a: "water/ship-cargo-b", p: [-74, -3.4, 4], h: 8.5, ry: 1.6 },
    { a: "water/ship-cargo-a", p: [74, -3.4, -4], h: 8.5, ry: -1.5 },
    ...sym4p({ a: "water/boat-tug-a", p: [-64, -3.4, -44], h: 5, ry: 0.6 }),
    ...sym4p({ a: "water/boat-fishing-small", p: [-60, -3.4, -20], h: 4.5, ry: 1.2 }),
    ...sym4p({ a: "water/boat-sail-a", p: [-66, -3.4, 22], h: 7, ry: 0.4 }),
    ...sym4p({ a: "water/buoy-flag", p: [-58, -3, -10], h: 3 }),
    ...sym4p({ a: "water/buoy", p: [-58, -3, -34], h: 3 }),
    ...sym4p({ a: "nature/rock_tallC", p: [-65, -3.5, -60], h: 7.5 }),
    ...sym4p({ a: "water/cargo-pile-a", p: [-50, 0, -20], h: 2.5, ry: HP }),
    ...sym4p({ a: "water/cargo-pile-b", p: [-20, 0, -50], h: 2.5 }),
    ...sym4p({ a: "pirate/barrel", p: [-45, 0, -31], h: 1.3 }),
    ...sym4p({ a: "fantasy/lantern", p: [-10, 1.6, -10], h: 3.2 }),
    ...sym4p({ a: "survival/fish-large", p: [-38, 1.2, -28], s: 4 }),
    ...sym4p({ a: "survival/campfire-fishing-stand", p: [-42, 0, -14], h: 2.2 }),
  ],
  zones: [
    ...sym4z({ k: "pad", c: [-15, -10.5], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12, 0] }),
    ...sym4z({ k: "pad", c: [-31, -16], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 11.5, 0] }),
  ],
  // Bệ nâng container di động trên cao nối giữa các cụm container
  movers: [
    { size: [5, 0.7, 5], from: [-26, 2.3, -8], to: [-26, 2.3, 8], period: 9, phase: 0, c: "#d99b52" },
    { size: [5, 0.7, 5], from: [26, 2.3, 8], to: [26, 2.3, -8], period: 9, phase: 0.5, c: "#d99b52" },
    { size: [5, 0.7, 5], from: [-8, 2.3, -26], to: [8, 2.3, -26], period: 9, phase: 0.25, c: "#d99b52" },
    { size: [5, 0.7, 5], from: [8, 2.3, 26], to: [-8, 2.3, 26], period: 9, phase: 0.75, c: "#d99b52" },
  ],
  sweepers: sym4s({ a: "car/truck", size: [4.7, 1.9, 2.4], from: [-42, -32.5], to: [42, -32.5], y: 0, period: 17, phase: 0, ry: HP }),
  ...baseSets({ v: 44, s: 38, lane: 18, side: 38 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#f6a46b", fog: "#f6a46b", water: "#2a7ab5", colors: { dock: "#a8794f", platform: "#e0b25a", crate: "#c9783a", wall: "#6c8ea8", block: "#7d8ea0", bridge: "#9a6c42" } },
});
