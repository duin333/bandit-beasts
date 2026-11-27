// 11 · Đấu Trường Súng Xốp — Đấu trường bắn súng chiến thuật 3 lane đối xứng, lô cốt trung tâm & nhiều góc cover thấp.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4z } from "../mapkit";

export const FOAM = defineMap({
  id: "foam_range",
  name: "Đấu Trường Súng Xốp",
  tag: "Đấu trường 3 lane chiến thuật & lô cốt bắn tỉa",
  half: 54,
  sky: "day",
  below: "floor",
  boxes: [
    // Sàn đấu trường paintball / nerf gọn, rõ đường lane
    slab("floor", 0, 0, 104, 104, 0, 2, { c: "#343b52" }),
    ...sym4(slab("dock", 0, -28, 16, 44, 0.05, 0.15, { c: "#434c69" })),
    // Lô cốt trung tâm tầng 2 (y = 2.0m) — điểm chiếm lợi thế bắn tỉa
    stand("platform", 0, 0, 18, 18, 2.0, 0, { c: "#ff8c32" }),
    ...stairs(0, -12, "z", 1, 5.2, 5, 0.4, 0.72, 0, "stair", { c: "#5a668a" }).flatMap(sym4),
    // Tường chắn thấp trên lô cốt trung tâm
    ...sym4(stand("wall", -6.5, -6.5, 3.6, 1.0, 1.3, 2.0, { c: "#1e9bd7" })),
    // Hệ thống cover chiến thuật dọc 3 lane
    ...sym4(stand("block", -18, -18, 4.2, 2.4, 2.0, 0, { m: "blaster/crate-wide" })),
    ...sym4(stand("block", -28, -10, 2.8, 2.8, 1.8, 0, { m: "blaster/crate-medium" })),
    ...sym4(stand("block", -10, -28, 2.8, 2.8, 1.8, 0, { m: "blaster/crate-medium", ry: HP })),
    ...sym4(stand("block", -34, -26, 4.2, 2.4, 2.0, 0, { m: "blaster/crate-wide", ry: HP })),
    ...sym4(stand("block", -26, -34, 2.4, 4.2, 2.0, 0, { m: "blaster/crate-wide" })),
    // Ban công ngắm bắn 2 cánh
    ...sym4(stand("platform", -32, -32, 8, 8, 2.0, 0, { c: "#1e9bd7" })),
    ...sym4(stand("wall", -47, -37, 1.1, 8, 2.4, 0, { c: "#ff8c32" })),
    ...sym4(stand("wall", -37, -47, 8, 1.1, 2.4, 0, { c: "#ff8c32" })),
  ],
  props: [
    ...sym4p({ a: "blaster/target-large", p: [-22, 0, -4], h: 2.6, ry: HP }),
    ...sym4p({ a: "blaster/target-small", p: [-4, 0, -22], h: 2.0 }),
    ...sym4p({ a: "blaster/crate-small", p: [-14, 0, -14], h: 1.2 }),
    ...sym4p({ a: "blaster/clip-large", p: [-32, 2.0, -32], h: 1.6 }),
    ...sym4p({ a: "factory/warning-orange", p: [-12, 0, -20], h: 1.5 }),
    ...sym4p({ a: "factory/screen-wide", p: [-46, 0, -24], h: 3.4, ry: HP }),
  ],
  zones: [
    // Bệ bật phóng lên ban công bắn tỉa & lô cốt trung tâm
    ...sym4z({ k: "pad", c: [-26, -26], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
    ...sym4z({ k: "pad", c: [-12, -12], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
  ],
  ...baseSets({ v: 42, s: 36, lane: 22, side: 36 }),
  allowedEvents: ["foam_drop", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#5ab4f0", fog: "#9ad4fa", water: null, colors: { floor: "#343b52", dock: "#434c69", platform: "#ff8c32", wall: "#1e9bd7", block: "#505d80" } },
});
