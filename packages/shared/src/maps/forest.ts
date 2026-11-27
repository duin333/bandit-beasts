// 9 · Rừng Sinh Tồn — 4 khu rừng chia bởi dòng sông chữ thập chảy từ hồ giữa ra 4 thác ngoài mép. Cơ chế: sông đẩy người, rơi thác = ring-out.
import { baseSets, box, defineMap, ring, slab, stand, sym4, sym4p, sym4z, HALF_PI_ as HP } from "../mapkit";

export const FOREST = defineMap({
  id: "wild_forest",
  name: "Rừng Sinh Tồn",
  tag: "Sông đẩy người, thác ring-out",
  half: 56,
  sky: "day",
  below: "floor",
  boxes: [
    // 4 khu đất (cách sông 4m mỗi bên) + lòng sông nông (thấp 0.6m) + hồ giữa
    ...sym4(slab("floor", -30, -30, 52, 52, 0, 2, { c: "#6aa84f" })),
    ...sym4(slab("floor", -30, 0, 52, 8, -0.4, 2, { c: "#5aa0c8" })),
    slab("floor", 0, 0, 8, 8, -0.4, 2, { c: "#5aa0c8" }),
    // 4 cầu gỗ bắc ngang sông (giữa mỗi nhánh)
    ...sym4(box("bridge", -22, -0.4, 0, 6, 0.8, 10.5, { c: "#b08355" })),
    // chướng ngại rừng: thân gỗ, đá, bụi
    ...sym4(stand("block", -18, -14, 4, 1.6, 1.4, 0, { m: "nature/log_large" })),
    ...sym4(stand("block", -34, -18, 3.2, 4.4, 2.2, 0, { m: "nature/stone_tallB" })),
    ...sym4(stand("block", -10, -36, 4.8, 4.2, 2.4, 0, { m: "nature/rock_largeC" })),
    ...sym4(stand("block", -26, -42, 3.6, 3.6, 2.6, 0, { m: "nature/rock_tallC" })),
    ...sym4(stand("crate", -14, -24, 2, 2, 1.5)),
    ...sym4(stand("crate", -40, -8, 2, 2, 1.5)),
    // hàng rào gỗ trước base
    ...sym4(stand("wall", -50, -36, 1, 9, 1.8, 0, { c: "#8a6040" })),
  ],
  props: [
    // rừng thông/sồi dày ở rìa và giữa khu
    ...sym4p({ a: "nature/tree_pineTallA", p: [-52, 0, -52], h: 11 }),
    ...sym4p({ a: "nature/tree_pineTallB", p: [-46, 0, -54], h: 10 }),
    ...sym4p({ a: "nature/tree_pineTallC", p: [-54, 0, -44], h: 12 }),
    ...sym4p({ a: "nature/tree_oak", p: [-32, 0, -30], h: 7 }),
    ...sym4p({ a: "nature/tree_default", p: [-22, 0, -36], h: 7 }),
    ...sym4p({ a: "nature/tree_fat", p: [-12, 0, -46], h: 6 }),
    ...sym4p({ a: "nature/tree_detailed", p: [-44, 0, -20], h: 7 }),
    ...sym4p({ a: "nature/tree_thin", p: [-6, 0, -20], h: 7 }),
    ...sym4p({ a: "nature/tree_oak_fall", p: [-24, 0, -12], h: 6 }),
    ...sym4p({ a: "nature/plant_bushLargeTriangle", p: [-28, 0, -22], h: 1.6 }),
    ...sym4p({ a: "nature/plant_bushLarge", p: [-16, 0, -30], h: 1.6 }),
    ...sym4p({ a: "nature/mushroom_redGroup", p: [-38, 0, -34], h: 1 }),
    ...sym4p({ a: "nature/flower_yellowA", p: [-20, 0, -20], h: 0.7 }),
    // trại ở góc base
    ...sym4p({ a: "survival/tent", p: [-45, 0, -46], h: 3.2, ry: 0.6 }),
    ...sym4p({ a: "survival/campfire-pit", p: [-40, 0, -42], h: 0.6 }),
    ...sym4p({ a: "nature/log_stack", p: [-48, 0, -32], h: 1.2 }),
    ...sym4p({ a: "nature/canoe", p: [-34, -0.5, 1.5], h: 1.2, ry: HP }),
    ...sym4p({ a: "survival/bucket", p: [-42, 0, -38], h: 0.9 }),
    ...sym4p({ a: "survival/signpost", p: [-30, 0, -6], h: 2.6 }),
    // thác ở 4 đầu sông (vách đá)
    ...sym4p({ a: "nature/cliff_waterfall_rock", p: [-56, -4, 0], h: 5, ry: HP }),
    { a: "nature/statue_column", p: [0, -0.6, 0], h: 4 },
  ],
  zones: [
    // dòng sông chảy từ hồ giữa ra 4 thác: nhánh tây chảy -x, xoay 90° → mọi nhánh chảy ra ngoài
    ...sym4z({ k: "push", c: [-30, 0], size: [52, 8], y: [-1.2, 0.1], v: [-4.2, 0, 0] }),
    // hồ giữa: nước xoáy nhẹ ra 4 phía không có hướng riêng → để trống
  ],
  ...baseSets({ v: 46, s: 40, lane: 40, side: 14 }),
  // điểm rơi/thùng tránh lòng sông (nằm trên 4 trục)
  coinSpawns: [...ring([-12, 0.6, -30]), ...ring([-30, 0.6, -12]), [0, 2, 0]],
  dropPoints: ring([-12, 0.6, -30]),
  dropMinBase: 20,
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "big_head", "low_grav"],
  theme: { sky: "#9fd3ff", fog: "#cfe9ff", water: "#3f7fa8", colors: { floor: "#6aa84f", bridge: "#b08355", wall: "#8a6040", crate: "#c9783a", block: "#808a90" } },
});
