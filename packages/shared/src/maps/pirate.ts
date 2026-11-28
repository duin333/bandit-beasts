// 3 · Đảo Hải Tặc — Đảo cát liền mạch bao quanh pháo đài đá 2 tầng, tường thành, đại bác & đội thuyền hải tặc ngoài vịnh.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, stairs, sym4, sym4Pf, sym4p, sym4s, sym4z } from "../mapkit";

const SOLIDS = splitPf([
  // Tháp canh tầng 2 & 4 tường pháo đài trên nền 1.5m (căn tâm z=-0.17 để phần mái hiên đối xứng 4 hướng quanh (0,0))
  pfSolid("pf/pirate-cove-2ebea4/lookout-watchtower-f1a5ce", 0, 1.5, -0.17),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/battery-wall-section-51b723", -7.5, 1.5, -9.25)),
  // Xưởng đóng thuyền, tường pháo đài, cụm chắn L1/L2, cánh & rào đá trên 4 góc đảo
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/shipwright-boat-shed-9cbbc1", -28, 0, -28)),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/battery-wall-section-51b723", -38, 0, -22, { ry: HP })),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/battery-wall-section-51b723", -22, 0, -38)),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/barrel-8d63c4", -14.5, 0, -14.5, { kind: "crate", s: 1.8 })),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/cargo-crate-9afc44", -15.8, 0, -14.5, { kind: "crate", s: 1.9 })),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/cargo-crate-9afc44", -21.5, 0, -10.5, { kind: "crate", s: 2.0 })),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/battery-wall-section-51b723", -18, 0, -24)),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/large-coastal-boulder-a2cab1", -26, 0, -18, { ry: HP, s: 1.4 })),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/cargo-crate-9afc44", -33, 0, -13, { kind: "crate", s: 1.9 })),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/palisade-fence-section-471b1b", -40, 0, -10, { ry: HP, kind: "wall", s: 1.5 })),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/palisade-fence-section-471b1b", -10, 0, -40, { kind: "wall", s: 1.5 })),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/large-coastal-boulder-a2cab1", -48, 0, -20, { ry: HP, s: 1.4 })),
  // Hàng rào gỗ góc đảo (chừa sạch 4 hành lang biên |x|<=2, |z|<=2 cho fence.test 4/4)
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/palisade-fence-section-471b1b", -49, 0, -34, { ry: HP, kind: "wall", s: 1.5 })),
  ...sym4Pf(pfSolid("pf/pirate-cove-2ebea4/palisade-fence-section-471b1b", -34, 0, -49, { kind: "wall", s: 1.5 })),
]);

export const PIRATE = defineMap({
  id: "pirate_isle",
  name: "Đảo Hải Tặc",
  tag: "Pháo đài 2 tầng, đại bác & chiến thuyền hải tặc",
  half: 56,
  sky: "day",
  below: "water",
  keepCenter: true,
  boxes: [
    // Mặt đảo cát liền mạch rộng rãi, bao quanh bởi biển xanh
    slab("island", 0, 0, 108, 108, 0, 2.4, { c: "#e6cc8a" }),
    // Đường ván gỗ chữ thập dẫn thẳng vào pháo đài trung tâm
    ...sym4(slab("bridge", -26, 0, 28, 6.4, 0.06, 0.16, { c: "#8a5a32" })),
    // Nền pháo đài hải tặc 2 tầng ở giữa đảo (cao 1.5m, dùng kind="island" để không sập dưới tháp canh)
    slab("island", 0, 0, 20, 20, 1.5, 1.5, { c: "#8c8478" }),
    ...stairs(0, -13, "z", 1, 5.4, 4, 0.375, 0.78, 0, "stair", { c: "#a3988a" }).flatMap(sym4),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    // Đại bác, rương báu & đuốc trên pháo đài trung tâm
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/deck-cannon-17849e", -7.5, 1.5, -3.5, { ry: -HP, s: 1.8 })),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/treasure-chest-c2ac4f", -4.5, 1.5, -4.5)),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/torch-stake-d82a2c", -3.8, 1.5, -9.5)),
    // Cây dừa, đèn lồng, cờ hải tặc & lửa trại trên đảo (0 collider)
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/palm-tree-a307da", -46, 0, -24, { ry: 0.7 })),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/palm-tree-a307da", -24, 0, -46)),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/palm-tree-a307da", -48, 0, -48, { ry: 2.1 })),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/dock-lantern-post-5e58a4", -13, 0, -4)),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/jolly-roger-pole-803c5a", -46, 0, -36)),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/campfire-4390aa", -34, 0, -24)),
    // Chiến thuyền hải tặc, xác tàu đắm, thuyền buồm & đá tảng ngoài vịnh
    pfDecor("pf/pirate-cove-2ebea4/pirate-galleon-2e9aea", 0, -3.1, -70, { ry: 0.15 }),
    pfDecor("pf/pirate-cove-2ebea4/pirate-galleon-2e9aea", 0, -3.1, 70, { ry: 3.25 }),
    pfDecor("pf/pirate-cove-2ebea4/wrecked-hull-section-ca6755", -68, -3.1, 8, { ry: 1.4 }),
    pfDecor("pf/pirate-cove-2ebea4/pirate-sloop-d8ead0", 68, -3.1, -8, { ry: -1.5 }),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/rowboat-c42d85", -59, -3.05, 14, { ry: 0.5 })),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/sea-stack-369791", -58, -3.2, -58, { s: 1.8 })),
  ],
  zones: [
    // Bệ bật gần tường thành giúp nhảy thẳng lên pháo đài
    ...sym4z({ k: "pad", c: [-13, -6], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
  ],
  sweepers: sym4s({ a: "pf/pirate-cove-2ebea4/rowboat-c42d85", size: [1.34, 0.72, 3.0], from: [-36, -18], to: [36, -18], y: 0, period: 16, phase: 0 }),
  ...baseSets({ v: 44, s: 38, lane: 38, side: 24 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head"],
  theme: { sky: "#5ec4f0", fog: "#8fd9f7", water: "#1b8eb8", colors: { island: "#e6cc8a", bridge: "#8a5a32", platform: "#8c8478", crate: "#b87a3d", wall: "#735032", block: "#8c8478" } },
});
