// 2 · Ngân Hàng Trên Mây — 4 đảo bay nối pháo đài két vàng lơ lửng trên mây; cầu ánh sáng bật bằng cần gạt & ống gió nâng tầng.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4z } from "../mapkit";

export const SKY = defineMap({
  id: "sky_bank",
  name: "Ngân Hàng Trên Mây",
  tag: "Đảo bay, cầu ánh sáng cần gạt & ống gió đẩy lên",
  half: 54,
  sky: "day",
  below: "clouds",
  boxes: [
    // 4 đảo base góc (rộng 34×34) tách rời trên mây
    ...sym4(slab("island", -34, -34, 34, 34, 0, 3.2, { c: "#e6ecf7" })),
    // 4 hành lang vành ngoài nối trực tiếp giữa các đảo base
    ...sym4(slab("bridge", 0, -36, 36, 7, 0, 1.4, { c: "#c2d8f2" })),
    // Đảo Ngân Hàng trung tâm (2 tầng)
    slab("island", 0, 0, 26, 26, 0, 3.4, { c: "#f2f5fb" }),
    stand("platform", 0, 0, 14, 14, 2.0, 0, { c: "#f0c850" }),
    stand("block", 0, 0, 5.2, 5.2, 6.2, 2.0, { m: "space/hangar_smallA" }),
    ...stairs(0, -10.5, "z", 1, 5.2, 5, 0.4, 0.72, 0, "stair", { c: "#d8e3f5" }).flatMap(sym4),
    // 4 cầu chéo rộng nối đảo base vào đảo trung tâm
    ...sym4(slab("bridge", -17, -17, 13, 13, 0, 1.4, { c: "#d4e4f7" })),
    // Trụ đá & hộp chắn tầm nhìn trên đảo base
    ...sym4(stand("block", -24, -38, 2.4, 2.4, 4.4, 0, { m: "fantasy/pillar-stone" })),
    ...sym4(stand("block", -38, -24, 2.4, 2.4, 4.4, 0, { m: "fantasy/pillar-stone" })),
    ...sym4(stand("block", -28, -28, 3.2, 3.2, 2.2, 0, { m: "space/machine_generatorLarge" })),
    ...sym4(stand("wall", -47, -38, 1.0, 7, 2.2, 0, { c: "#8fa8cc" })),
    ...sym4(stand("wall", -38, -47, 7, 1.0, 2.2, 0, { c: "#8fa8cc" })),
  ],
  props: [
    ...sym4p({ a: "fantasy/banner-red", p: [-12, 0, -12], h: 5.5 }),
    ...sym4p({ a: "fantasy/lantern", p: [-17, 0, -34], h: 3.6 }),
    ...sym4p({ a: "fantasy/lantern", p: [-34, 0, -17], h: 3.6 }),
    ...sym4p({ a: "space/satelliteDish_large", p: [-44, 0, -22], h: 4.5, ry: HP }),
    ...sym4p({ a: "space/craft_cargoA", p: [-56, 3.5, -12], h: 4.5, ry: 0.4 }),
    ...sym4p({ a: "space/rock_crystalsLargeA", p: [-46, 0, -46], h: 4.2 }),
    ...sym4p({ a: "space/rock_crystalsLargeB", p: [-10, 2.0, -10], h: 2.6 }),
  ],
  // Ống gió đẩy thẳng lên tầng két vàng giữa map + bệ bật góc
  zones: [
    ...sym4z({ k: "lift", c: [-10, -10], size: [3.2, 3.2], y: [-0.5, 4.2], v: [0, 9.5, 0] }),
    ...sym4z({ k: "pad", c: [0, -36], size: [2.8, 2.8], y: [-0.5, 0.8], v: [0, 12.5, 0] }),
  ],
  // 4 cầu ánh sáng phụ đóng/mở bằng cần gạt ở 4 đảo
  levers: [
    { pos: [-22, 0, -22], shut: [], open: sym4(slab("bridge", 0, -22, 16, 5.5, 0, 1.0, { c: "#5ad1ff" })) },
    { pos: [22, 0, -22], shut: [], open: [], link: 0 },
    { pos: [22, 0, 22], shut: [], open: [], link: 0 },
    { pos: [-22, 0, 22], shut: [], open: [], link: 0 },
  ],
  ...baseSets({ v: 42, s: 36, lane: 36, side: 17 }),
  allowedEvents: ["foam_drop", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#8ad4ff", fog: "#cfefff", water: null, colors: { island: "#e6ecf7", bridge: "#c2d8f2", platform: "#f0c850", wall: "#8fa8cc", block: "#9fb6d4" } },
});
