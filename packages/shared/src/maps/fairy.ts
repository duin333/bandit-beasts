// 5 · Thị Trấn Cổ Tích — Quảng trường đá 2 bậc quanh đài phun nước, cối xay gió & lối tắt chạy trên mái sạp chợ.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4z } from "../mapkit";

export const FAIRY = defineMap({
  id: "fairy_town",
  name: "Thị Trấn Cổ Tích",
  tag: "Cối xay gió, ngõ chợ & lối tắt nhảy mái",
  half: 56,
  sky: "morning",
  below: "water",
  boxes: [
    // Mặt đất cỏ xanh + quảng trường đá lát chữ thập
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#6ea854" }),
    slab("dock", 0, 0, 38, 38, 0.08, 0.2, { c: "#c9c2b2" }),
    ...sym4(slab("dock", 0, -34, 14, 34, 0.08, 0.2, { c: "#c9c2b2" })),
    // Đài phun nước & bậc thang trung tâm
    stand("platform", 0, 0, 12, 12, 1.2, 0, { c: "#d9d2c5" }),
    stand("block", 0, 0, 4.4, 4.4, 3.2, 1.2, { m: "fantasy/fountain-round" }),
    ...stairs(0, -8.5, "z", 1, 4.6, 3, 0.4, 0.8, 0, "stair", { c: "#cfc7b8" }).flatMap(sym4),
    // 4 cối xay gió sừng sững tạo góc khuất chiến thuật
    ...sym4(stand("block", -24, -24, 5.4, 5.4, 9.6, 0, { m: "fantasy/windmill" })),
    // Dãy nhà & sạp chợ tạo ngõ hẻm cổ tích (có thể nhảy lên mái đi tắt)
    ...sym4(stand("block", -15, -34, 5.2, 4.2, 3.2, 0, { m: "fantasy/roof-gable" })),
    ...sym4(stand("block", -34, -15, 4.2, 5.2, 3.2, 0, { m: "fantasy/roof-high", ry: HP })),
    ...sym4(stand("block", -14, -14, 2.8, 3.6, 1.6, 0, { m: "fantasy/stall-red" })),
    ...sym4(stand("block", -28, -10, 2.8, 3.6, 1.6, 0, { m: "fantasy/stall-green" })),
    ...sym4(stand("block", -10, -28, 3.6, 2.8, 1.6, 0, { m: "fantasy/stall", ry: HP })),
    // Tường đá chắn góc base
    ...sym4(stand("wall", -49, -39, 1.2, 8, 2.2, 0, { m: "fantasy/wall-block" })),
    ...sym4(stand("wall", -39, -49, 8, 1.2, 2.2, 0, { m: "fantasy/wall-block", ry: HP })),
  ],
  props: [
    ...sym4p({ a: "fantasy/tree-high", p: [-44, 0, -18], h: 7.5 }),
    ...sym4p({ a: "fantasy/tree-crooked", p: [-18, 0, -44], h: 6.5, ry: 1.1 }),
    ...sym4p({ a: "fantasy/tree", p: [-48, 0, -48], h: 6.2 }),
    ...sym4p({ a: "fantasy/hedge-large", p: [-36, 0, -28], h: 1.6 }),
    ...sym4p({ a: "fantasy/hedge-large", p: [-28, 0, -36], h: 1.6, ry: HP }),
    ...sym4p({ a: "fantasy/cart-high", p: [-20, 0, -12], h: 2.1, ry: 0.4 }),
    ...sym4p({ a: "fantasy/cart", p: [-12, 0, -20], h: 1.8, ry: 1.9 }),
    ...sym4p({ a: "fantasy/lantern", p: [-8, 0, -18], h: 3.4 }),
    ...sym4p({ a: "fantasy/lantern", p: [-18, 0, -8], h: 3.4 }),
    ...sym4p({ a: "fantasy/banner-red", p: [-7, 1.2, -7], h: 4.5 }),
    ...sym4p({ a: "nature/flower_redA", p: [-30, 0, -4], h: 0.8 }),
    ...sym4p({ a: "nature/flower_yellowA", p: [-4, 0, -30], h: 0.8 }),
  ],
  zones: [
    // Bệ bật lò xo cho phép nhảy thẳng lên mái nhà & sạp chợ
    ...sym4z({ k: "pad", c: [-15, -29], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
    ...sym4z({ k: "pad", c: [-29, -15], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
  ],
  ...baseSets({ v: 44, s: 38, lane: 22, side: 36 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#94d9ff", fog: "#c9ecff", water: "#3da3d9", colors: { floor: "#6ea854", dock: "#c9c2b2", platform: "#d9d2c5", wall: "#969084", block: "#b89c78" } },
});
