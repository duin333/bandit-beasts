// 4 · Nhà Máy Băng Chuyền — sàn nhà máy lơ lửng. Cơ chế: băng chuyền vòng cuốn người theo chiều kim đồng hồ, piston tuần tra vòng trong.
import { stairs, baseSets, box, defineMap, slab, stand, sym4, sym4p, sym4s, sym4z, HALF_PI_ as HP } from "../mapkit";

const BELT = "#3e4452";
export const FACTORY = defineMap({
  id: "factory",
  name: "Nhà Máy Băng Chuyền",
  tag: "Băng chuyền vòng + piston",
  half: 52,
  sky: "none",
  below: "void",
  boxes: [
    slab("floor", 0, 0, 100, 100, 0, 2, { c: "#7d8798" }),
    // băng chuyền vòng ngoài (cao 0.3m, bước lên được) — chạy theo vùng push bên dưới
    ...sym4(box("floor", 0, 0.15, -26, 56, 0.3, 4.4, { c: BELT })),
    // trạm máy giữa: bục cao 1.5 + khối máy
    stand("platform", 0, 0, 14, 14, 1.5, 0, { c: "#f2b705" }),
    stand("block", 0, 0, 4.5, 4, 3.9, 1.5, { m: "factory/machine" }),
    // máy móc & thùng chắn đường
    ...sym4(stand("block", -14, -14, 4.5, 4, 3.9, 0, { m: "factory/machine-fortified" })),
    ...sym4(stand("block", -36, -8, 3.3, 3, 1.65, 0, { m: "factory/box-large" })),
    ...sym4(stand("block", -8, -36, 3, 3.3, 1.65, 0, { m: "factory/box-large", ry: HP })),
    ...sym4(stand("block", -36, -14, 3.3, 3, 1.65, 0, { m: "factory/box-large" })),
    ...sym4(stand("block", -14, -36, 3, 3.3, 1.65, 0, { m: "factory/box-large", ry: HP })),
    // tường vách chắn trước base
    ...sym4(stand("wall", -32, -44, 1, 9, 3.6, 0, { m: "factory/structure-wall" })),
    ...sym4(stand("wall", -44, -32, 9, 1, 3.6, 0, { m: "factory/structure-wall", ry: HP })),
    ...sym4(stand("crate", -22, -20, 2, 2, 1.5)),
    ...stairs(0, -10, "z", 1, 5, 4, 0.375, 0.75, 0, "stair", { c: "#ddb258" }).flatMap(sym4),
  ],
  props: [
    // cần cẩu, ống, màn hình: dựng không khí nhà máy
    ...sym4p({ a: "factory/crane", p: [-26, 0, -26], h: 9, ry: 0.8 }),
    ...sym4p({ a: "factory/hopper-high-round", p: [-47, 0, -22], h: 5 }),
    ...sym4p({ a: "factory/hopper-high-square", p: [-22, 0, -47], h: 5 }),
    ...sym4p({ a: "factory/pipe-large-long", p: [-47, 4.5, -10], s: 4, ry: HP }),
    ...sym4p({ a: "factory/cog-a", p: [-3, 1.5, -6.5], s: 3 }),
    ...sym4p({ a: "factory/screen-wide", p: [-42, 3.6, -50], h: 3 }),
    ...sym4p({ a: "factory/warning-orange", p: [-30, 0, -20], h: 1.6 }),
    ...sym4p({ a: "factory/cone", p: [-34, 0, -24], h: 1 }),
    ...sym4p({ a: "factory/robot-arm-a", p: [-20, 0.3, -26], h: 3, ry: 0.4 }),
    ...sym4p({ a: "factory/indicator-special-lines", p: [-44, 0.02, -44], h: 0.1 }),
  ],
  zones: [
    // băng chuyền vòng: tâm (0,-26) chạy +x; xoay 90° → (26,0) chạy +z … tạo vòng kín theo chiều kim đồng hồ
    ...sym4z({ k: "push", c: [0, -26], size: [56, 4.4], y: [-0.5, 0.9], v: [5.5, 0, 0] }),
  ],
  // piston trượt trên 4 cạnh quanh trạm giữa (cao 1.5m: nhảy qua được)
  sweepers: sym4s({ a: "factory/piston-square", size: [3, 1.6, 3], from: [-16, -10], to: [-16, 10], y: 0.0, period: 7, phase: 0 }),
  ...baseSets({ v: 44, s: 39, lane: 26, side: 20 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "quake", "big_head", "low_grav"],
  theme: { sky: "#2c3140", fog: "#2c3140", water: "#1a1d27", colors: { floor: "#7d8798", platform: "#f2b705", wall: "#586071", crate: "#c9783a", block: "#6b7385" } },
});
