// 4 · Nhà Máy Băng Chuyền — Sàn công nghiệp liền mạch, vòng băng chuyền tốc độ cao & piston tuần tra.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4s, sym4z } from "../mapkit";

export const FACTORY = defineMap({
  id: "factory",
  name: "Nhà Máy Băng Chuyền",
  tag: "Băng chuyền chạy vòng tròn & xe đẩy công nghiệp",
  half: 54,
  sky: "morning",
  below: "void",
  boxes: [
    // Sàn nhà máy liền mạch chắc chắn
    slab("floor", 0, 0, 108, 108, 0, 2.2, { c: "#5a6270" }),
    // Bệ lò phản ứng trung tâm 2 tầng
    stand("platform", 0, 0, 16, 16, 1.6, 0, { c: "#d99126" }),
    stand("block", 0, 0, 4.6, 4.6, 8.5, 1.6, { m: "factory/hopper-high-round" }),
    ...stairs(0, -11, "z", 1, 5.2, 4, 0.4, 0.75, 0, "stair", { c: "#7d8796" }).flatMap(sym4),
    // 4 đường băng chuyền nổi màu vàng-xám tạo thành vòng vuông quanh tâm
    ...sym4(slab("platform", 0, -16, 26, 4.4, 0.12, 0.3, { c: "#3f4654" })),
    // Máy móc & thùng công nghiệp chắn tầm nhìn
    ...sym4(stand("block", -34, -14, 4.4, 3.6, 3.2, 0, { m: "factory/machine-fortified" })),
    ...sym4(stand("block", -14, -34, 3.6, 4.4, 3.2, 0, { m: "factory/machine", ry: HP })),
    ...sym4(stand("block", -36, -30, 3.0, 3.0, 2.6, 0, { m: "factory/box-large" })),
    ...sym4(stand("wall", -48, -38, 1.1, 8, 2.4, 0, { c: "#d99126" })),
    ...sym4(stand("wall", -38, -48, 8, 1.1, 2.4, 0, { c: "#d99126" })),
  ],
  props: [
    ...sym4p({ a: "factory/crane", p: [-48, 0, -12], h: 9.5, ry: HP }),
    ...sym4p({ a: "factory/robot-arm-a", p: [-14, 0, -14], h: 4.2, ry: 0.8 }),
    ...sym4p({ a: "factory/hopper-high-square", p: [-46, 0, -46], h: 6.5 }),
    ...sym4p({ a: "factory/pipe-large-long", p: [-28, 0, -48], h: 3.4 }),
    ...sym4p({ a: "factory/screen-wide", p: [-6, 1.6, -6], h: 2.4, ry: 0.78 }),
    ...sym4p({ a: "factory/warning-orange", p: [-16, 0, -22], h: 1.5 }),
    ...sym4p({ a: "factory/warning-orange", p: [-22, 0, -16], h: 1.5 }),
    ...sym4p({ a: "factory/cog-a", p: [-4, 1.6, 4], h: 1.8 }),
    ...sym4p({ a: "factory/cone", p: [-30, 0, -24], h: 1.0 }),
  ],
  // 4 băng chuyền đẩy theo chiều kim đồng hồ quanh tâm + 4 bệ nhảy vượt hố
  zones: [
    ...sym4z({ k: "push", c: [0, -16], size: [26, 4.4], y: [-0.5, 0.8], v: [6.2, 0, 0] }),
    ...sym4z({ k: "pad", c: [-29, -22], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
  ],
  sweepers: sym4s({ a: "factory/piston-square", size: [3.2, 2.2, 3.2], from: [-38, -28], to: [12, -28], y: 0, period: 11, phase: 0 }),
  ...baseSets({ v: 44, s: 38, lane: 30, side: 38 }),
  allowedEvents: ["foam_drop", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#d89a6a", fog: "#c99573", water: null, colors: { floor: "#5a6270", platform: "#d99126", crate: "#b8732a", wall: "#d99126", block: "#6c7685" } },
});
