// 3 · Đảo Hải Tặc — Đảo cát liền mạch bao quanh pháo đài đá 2 tầng, tường thành, đại bác & đội thuyền hải tặc ngoài vịnh.
import { baseSets, defineMap, HALF_PI_ as HP, slab, stairs, stand, sym4, sym4p, sym4z } from "../mapkit";

export const PIRATE = defineMap({
  id: "pirate_isle",
  name: "Đảo Hải Tặc",
  tag: "Pháo đài 2 tầng, đại bác & chiến thuyền hải tặc",
  half: 56,
  sky: "day",
  below: "water",
  boxes: [
    // Mặt đảo cát liền mạch rộng rãi, bao quanh bởi biển xanh
    slab("island", 0, 0, 108, 108, 0, 2.4, { c: "#e6cc8a" }),
    // Đường ván gỗ chữ thập dẫn thẳng vào pháo đài trung tâm
    ...sym4(slab("bridge", -26, 0, 28, 6.4, 0.06, 0.16, { c: "#8a5a32" })),
    // Pháo đài hải tặc 2 tầng ở giữa đảo
    stand("platform", 0, 0, 20, 20, 1.8, 0, { c: "#8c8478" }),
    stand("block", 0, 0, 4.2, 4.2, 9.5, 1.8, { m: "pirate/tower-watch" }),
    ...stairs(0, -13, "z", 1, 5.4, 4, 0.45, 0.78, 0, "stair", { c: "#a3988a" }).flatMap(sym4),
    // Tường thành góc pháo đài
    ...sym4(stand("block", -8.5, -8.5, 3.2, 3.2, 2.2, 1.8, { m: "pirate/tower-base" })),
    // Rào đá, thùng rượu, hòm gỗ rải trên 4 mũi đảo
    ...sym4(stand("block", -38, -22, 4.5, 1.8, 2.2, 0, { m: "pirate/castle-wall" })),
    ...sym4(stand("block", -22, -38, 1.8, 4.5, 2.2, 0, { m: "pirate/castle-wall", ry: HP })),
    ...sym4(stand("crate", -32, -32, 2.2, 2.2, 1.6, 0, { m: "pirate/crate-bottles" })),
    ...sym4(stand("crate", -14, -14, 2.0, 2.0, 1.5, 0, { m: "pirate/barrel" })),
    ...sym4(stand("wall", -49, -39, 1.1, 8, 2.2, 0, { c: "#735032" })),
    ...sym4(stand("wall", -39, -49, 8, 1.1, 2.2, 0, { c: "#735032" })),
  ],
  props: [
    // Chiến thuyền hải tặc & xác tàu đắm quanh vịnh
    { a: "pirate/ship-pirate-large", p: [0, -3.2, -72], h: 11, ry: 0.15 },
    { a: "pirate/ship-pirate-large", p: [0, -3.2, 72], h: 11, ry: 3.25 },
    { a: "pirate/ship-wreck", p: [-70, -3.2, 6], h: 8, ry: 1.4 },
    { a: "pirate/ship-large", p: [70, -3.2, -6], h: 10, ry: -1.5 },
    ...sym4p({ a: "pirate/boat-row-large", p: [-60, -3.0, 14], h: 2.6, ry: 0.5 }),
    ...sym4p({ a: "pirate/palm-detailed-bend", p: [-46, 0, -24], h: 7.5, ry: 0.7 }),
    ...sym4p({ a: "pirate/palm-detailed-straight", p: [-24, 0, -46], h: 8.2 }),
    ...sym4p({ a: "pirate/palm-bend", p: [-48, 0, -48], h: 7.2, ry: 2.1 }),
    ...sym4p({ a: "pirate/cannon", p: [-8, 1.8, -4], h: 1.7, ry: HP }),
    ...sym4p({ a: "pirate/flag-pirate-high-pennant", p: [-46, 0, -36], h: 6.5 }),
    ...sym4p({ a: "pirate/chest", p: [-10, 1.8, 0], h: 1.2 }),
    ...sym4p({ a: "pirate/rocks-sand-a", p: [-56, -1.8, -56], h: 4.5 }),
    ...sym4p({ a: "pirate/rocks-sand-c", p: [-60, -2.5, -14], h: 4.2 }),
  ],
  zones: [
    // Bệ bật gần tường thành giúp nhảy thẳng lên pháo đài
    ...sym4z({ k: "pad", c: [-13, -6], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
  ],
  ...baseSets({ v: 44, s: 38, lane: 38, side: 24 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head"],
  theme: { sky: "#5ec4f0", fog: "#8fd9f7", water: "#1b8eb8", colors: { island: "#e6cc8a", bridge: "#8a5a32", platform: "#8c8478", crate: "#b87a3d", wall: "#735032", block: "#8c8478" } },
});
