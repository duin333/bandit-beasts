// 5 · Thị Trấn Cổ Tích — quảng trường đài phun nước, nhà thấp có cầu thang lên mái. Cơ chế: xe kéo lăn dọc phố.
import { baseSets, box, defineMap, slab, stairs, stand, sym4, sym4p, sym4s, HALF_PI_ as HP } from "../mapkit";

const HOUSE = "fantasy/wall-block";
export const FAIRY = defineMap({
  id: "fairy_town",
  name: "Thị Trấn Cổ Tích",
  tag: "Xe kéo lăn dọc phố",
  half: 56,
  sky: "morning",
  below: "floor",
  boxes: [
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#8fc46a" }),
    // phố đá chữ thập (hơi nổi 0.06 để nhìn ra lối)
    box("floor", 0, 0.03, 0, 108, 0.06, 10, { c: "#b7b0a2" }),
    box("floor", 0, 0.03, 0, 10, 0.06, 108, { c: "#b7b0a2" }),
    // đài phun nước giữa
    stand("block", 0, 0, 12, 12, 1.7, 0, { m: "fantasy/fountain-round" }),
    stand("block", 0, 0, 2, 2, 5, 1.7, { c: "#d9d2c0" }),
    // nhà thấp (cao 3.2m) — leo mái bằng cầu thang ngoài
    ...sym4(stand("block", -24, -24, 9, 9, 3.2, 0, { m: HOUSE, c: "#efe6d2" })),
    ...stairs(-24 + 4.5 + 7.2, -24, "x", -1, 4.5, 8, 0.4, 0.9, 0).flatMap((b) => sym4(b)),
    ...sym4(stand("block", -34, -10, 8, 8, 3.2, 0, { m: HOUSE, c: "#e6d3b8" })),
    ...sym4(stand("block", -10, -34, 8, 8, 3.2, 0, { m: HOUSE, c: "#e6d3b8" })),
    // chợ: sạp thấp
    ...sym4(stand("block", -17, -8, 2, 2, 1.24, 0, { m: "fantasy/stall-red" })),
    ...sym4(stand("block", -8, -17, 2, 2, 1.24, 0, { m: "fantasy/stall-green" })),
    ...sym4(stand("block", -14, -2, 2, 2, 1.24, 0, { m: "fantasy/stall" })),
    // hàng rào cây
    ...sym4(stand("wall", -44, -22, 1.2, 10, 1.8, 0, { c: "#4f9a4a" })),
    ...sym4(stand("wall", -22, -44, 10, 1.2, 1.8, 0, { c: "#4f9a4a" })),
    ...sym4(stand("crate", -30, -38, 2, 2, 1.5)),
  ],
  props: [
    // mái nhà trên các nhà thấp
    ...sym4p({ a: "fantasy/roof-gable", p: [-34, 3.2, -10], s: 8 }),
    ...sym4p({ a: "fantasy/roof-gable", p: [-10, 3.2, -34], s: 8, ry: HP }),
    ...sym4p({ a: "fantasy/tree-high", p: [-44, 0, -44], h: 8 }),
    ...sym4p({ a: "fantasy/tree", p: [-40, 0, -34], h: 5 }),
    ...sym4p({ a: "fantasy/tree-crooked", p: [-34, 0, -44], h: 5 }),
    ...sym4p({ a: "fantasy/lantern", p: [-6.5, 0, -6.5], h: 3.4 }),
    ...sym4p({ a: "fantasy/lantern", p: [-20, 0, -5.5], h: 3.4 }),
    ...sym4p({ a: "fantasy/lantern", p: [-5.5, 0, -20], h: 3.4 }),
    ...sym4p({ a: "fantasy/banner-red", p: [-44, 0, -41], h: 5 }),
    ...sym4p({ a: "fantasy/hedge-large", p: [-28, 0, -4], h: 1.3, ry: HP }),
    ...sym4p({ a: "fantasy/cart-high", p: [-12, 0, -26], h: 1.8, ry: 0.6 }),
    ...sym4p({ a: "fantasy/windmill", p: [-58, 0, -58], h: 12, ry: 0.8 }),
    ...sym4p({ a: "fantasy/fence", p: [-47, 0, -8], h: 1.4, ry: HP }),
    ...sym4p({ a: "fantasy/rock-large", p: [-50, 0, -30], h: 2.5 }),
    ...sym4p({ a: "survival/campfire-pit", p: [-30, 0, -26], h: 0.5 }),
  ],
  // xe kéo: 4 chiếc chạy dọc 4 con phố ngoài (cao 1.5m — nhảy qua được)
  sweepers: sym4s({ a: "fantasy/cart", size: [1.4, 1.5, 2.8], from: [-4.5, -46], to: [-4.5, 46], y: 0, period: 12, phase: 0 }),
  ...baseSets({ v: 44, s: 40, lane: 18, side: 26 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "big_head", "low_grav"],
  theme: { sky: "#bfe3ff", fog: "#d8ecff", water: "#6bb0e8", colors: { floor: "#8fc46a", platform: "#e0b25a", wall: "#4f9a4a", crate: "#c9783a", block: "#e6d3b8", stair: "#b7b0a2" } },
});
