// 6 · Khu Phố Ngoại Ô — Giao lộ 4 ngã có công viên tròn giữa, 4 khu nhà vườn & xe hơi phóng nhanh qua ngã tư.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stand, sym4, sym4p, sym4s } from "../mapkit";

export const SUBURB = defineMap({
  id: "suburb",
  name: "Khu Phố Ngoại Ô",
  tag: "Ngã tư xe cộ chạy nhanh & 4 khu nhà vườn",
  half: 56,
  sky: "day",
  below: "floor",
  boxes: [
    // Thảm cỏ khu phố + 2 đại lộ nhựa cắt ngang tạo ngã tư
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#6ca652" }),
    slab("dock", 0, 0, 108, 14, 0.06, 0.16, { c: "#434854" }),
    slab("dock", 0, 0, 14, 108, 0.06, 0.16, { c: "#434854" }),
    // Vòng xuyến công viên ở giữa ngã tư
    stand("platform", 0, 0, 10, 10, 0.7, 0, { c: "#74b358" }),
    stand("block", 0, 0, 2.4, 2.4, 4.2, 0.7, { m: "suburb/tree-large" }),
    // 4 khu nhà ngoại ô đối xứng
    ...sym4(stand("block", -24, -24, 9.5, 8.2, 6.2, 0, { m: "suburb/building-type-a" })),
    ...sym4(stand("block", -38, -18, 7.6, 7.0, 5.4, 0, { m: "suburb/building-type-c", ry: HP })),
    ...sym4(stand("block", -18, -38, 7.0, 7.6, 5.4, 0, { m: "suburb/building-type-e" })),
    // Hàng rào & bồn hoa chắn góc
    ...sym4(stand("block", -14, -14, 3.2, 3.2, 1.1, 0, { m: "suburb/planter" })),
    ...sym4(stand("wall", -49, -39, 1.0, 8, 1.8, 0, { m: "suburb/fence-3x3" })),
    ...sym4(stand("wall", -39, -49, 8, 1.0, 1.8, 0, { m: "suburb/fence-3x3", ry: HP })),
  ],
  props: [
    ...sym4p({ a: "suburb/tree-large", p: [-46, 0, -12], h: 6.2 }),
    ...sym4p({ a: "suburb/tree-small", p: [-12, 0, -46], h: 4.4 }),
    ...sym4p({ a: "suburb/tree-small", p: [-32, 0, -32], h: 4.6 }),
    ...sym4p({ a: "suburb/driveway-long", p: [-24, 0.05, -14], h: 0.2 }),
    ...sym4p({ a: "suburb/path-stones-long", p: [-34, 0.05, -28], h: 0.2 }),
    ...sym4p({ a: "car/cone", p: [-9, 0, -9], h: 0.9 }),
    ...sym4p({ a: "fantasy/lantern", p: [-10, 0, -24], h: 3.2 }),
    ...sym4p({ a: "fantasy/lantern", p: [-24, 0, -10], h: 3.2 }),
    ...sym4p({ a: "nature/flower_redB", p: [-4, 0.7, -4], h: 0.8 }),
  ],
  // 4 làn xe hơi tốc độ cao băng qua giao lộ
  sweepers: [
    ...sym4s({ a: "car/sedan-sports", size: [4.2, 1.6, 2.1], from: [-48, -3.6], to: [48, -3.6], y: 0.06, period: 9.5, phase: 0, ry: HP }),
    ...sym4s({ a: "car/taxi", size: [4.2, 1.6, 2.1], from: [48, 3.6], to: [-48, 3.6], y: 0.06, period: 11.5, phase: 0.5, ry: -HP }),
  ],
  ...baseSets({ v: 44, s: 38, lane: 24, side: 32 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head"],
  theme: { sky: "#7cc8f8", fog: "#b5e2ff", water: null, colors: { floor: "#6ca652", dock: "#434854", platform: "#74b358", wall: "#d4d8e2", block: "#d9b48f" } },
});
