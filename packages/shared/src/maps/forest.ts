// 9 · Rừng Nguyên Sinh — 4 ngọn đồi trại sinh tồn bao quanh đảo cổ thụ, dòng sông chảy xiết đẩy trôi & cầu thân cây.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4z } from "../mapkit";

export const FOREST = defineMap({
  id: "wild_forest",
  name: "Rừng Nguyên Sinh",
  tag: "Dòng sông chảy xiết, cầu thân cây & đồi cổ thụ",
  half: 56,
  sky: "day",
  below: "water",
  boxes: [
    // Mặt rừng xanh + vòng sông chảy xiết xanh ngọc bao quanh đảo trung tâm
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#4e8a45" }),
    ...sym4(slab("dock", 0, -21, 36, 7.2, 0.05, 0.15, { c: "#2e9bc4" })),
    // Đảo Cổ Thụ trung tâm cao 1.6m
    stand("platform", 0, 0, 22, 22, 1.6, 0, { c: "#5c994e" }),
    stand("block", 0, 0, 4.5, 4.5, 9.8, 1.6, { m: "nature/tree_oak" }),
    ...stairs(0, -14, "z", 1, 5.2, 4, 0.4, 0.78, 0, "stair", { c: "#8a6845" }).flatMap(sym4),
    // 4 cầu thân cây bắc qua dòng sông chảy xiết
    ...sym4(stand("bridge", 0, -21, 4.2, 8.2, 0.5, 0, { c: "#7d5432" })),
    // Vách đá & trại gỗ rải quanh 4 góc rừng
    ...sym4(stand("block", -30, -30, 5.2, 4.2, 3.2, 0, { m: "survival/tent" })),
    ...sym4(stand("block", -36, -16, 4.0, 4.0, 3.4, 0, { m: "nature/cliff_block_rock" })),
    ...sym4(stand("block", -16, -36, 4.0, 4.0, 3.4, 0, { m: "nature/rock_largeC" })),
    ...sym4(stand("crate", -28, -14, 3.4, 1.8, 1.4, 0, { m: "nature/log_stack" })),
    ...sym4(stand("wall", -49, -39, 1.2, 8, 2.2, 0, { c: "#6b4d32" })),
    ...sym4(stand("wall", -39, -49, 8, 1.2, 2.2, 0, { c: "#6b4d32" })),
  ],
  props: [
    ...sym4p({ a: "nature/tree_pineTallA", p: [-46, 0, -20], h: 9.2 }),
    ...sym4p({ a: "nature/tree_pineTallB", p: [-20, 0, -46], h: 8.8 }),
    ...sym4p({ a: "nature/tree_pineTallC", p: [-48, 0, -48], h: 9.6 }),
    ...sym4p({ a: "nature/tree_oak_fall", p: [-38, 0, -28], h: 7.4 }),
    ...sym4p({ a: "nature/tree_fat", p: [-28, 0, -38], h: 6.8 }),
    ...sym4p({ a: "nature/canoe", p: [-10, 0.1, -21], h: 1.4, ry: HP }),
    ...sym4p({ a: "nature/mushroom_redGroup", p: [-12, 1.6, -8], h: 1.2 }),
    ...sym4p({ a: "nature/plant_bushLarge", p: [-24, 0, -28], h: 1.8 }),
    ...sym4p({ a: "nature/flower_yellowB", p: [-8, 1.6, -12], h: 0.8 }),
    ...sym4p({ a: "survival/campfire-pit", p: [-34, 0, -34], h: 1.2 }),
    ...sym4p({ a: "survival/signpost", p: [-6, 0, -26], h: 2.2 }),
  ],
  // Vòng sông chảy xiết đẩy người chơi trôi dọc theo dòng nước
  zones: [
    ...sym4z({ k: "push", c: [0, -21], size: [34, 7.0], y: [-0.5, 0.45], v: [5.4, 0, 0] }),
    ...sym4z({ k: "pad", c: [-12, -12], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.0, 0] }),
  ],
  ...baseSets({ v: 44, s: 38, lane: 30, side: 36 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#78c8e8", fog: "#a8dfcf", water: "#2e9bc4", colors: { floor: "#4e8a45", dock: "#2e9bc4", platform: "#5c994e", bridge: "#7d5432", wall: "#6b4d32", block: "#6c7864" } },
});
