// 1 · Cảng Cá Hoàng Hôn — Bến cảng rộng quanh tháp hải đăng trung tâm, container 2 tầng, bệ nâng & xe tải tuần tra.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, sym4Pf, sym4p, sym4s, sym4z } from "../mapkit";

const CONT = "pf/chrome-arcology-transit-kit-87a0e1/modular-freight-container-412fd5";

const SOLIDS = splitPf([
  // Tháp hải đăng trung tâm
  pfSolid("pf/coast-and-boardwalk-d883fd/lifeguard-tower-183c37", 0, 0, 0),
  // Container 2 tầng đối xứng 4 góc (chừa hành lang sạch quanh mover x=±26)
  ...sym4Pf(pfSolid(CONT, -16, 0, -17, { ry: HP })),
  ...sym4Pf(pfSolid(CONT, -16, 0, -15, { ry: HP })),
  ...sym4Pf(pfSolid(CONT, -16, 2.0, -16, { ry: HP })),
  ...sym4Pf(pfSolid(CONT, -34, 0, -16)),
  ...sym4Pf(pfSolid(CONT, -16, 0, -34, { ry: HP })),
  // Nhà ven cảng & vật chắn tầm nhìn (lớp L1 22–26m, L2 chicane 31–32m, L3 cổng căn cứ 40m & cánh)
  ...sym4Pf(pfSolid("pf/coast-and-boardwalk-d883fd/beach-cafe-kiosk-9e8f6d", -38, 0, -26, { ry: HP })),
  ...sym4Pf(pfSolid("pf/coast-and-boardwalk-d883fd/harbour-master-s-hut-226f34", -26, 0, -38)),
  ...sym4Pf(pfSolid("pf/warehouse-and-logistics-activity-f7e79d/ibc-tote-88385a", -11.5, 0, -23, { kind: "crate", s: 1.5 })),
  ...sym4Pf(pfSolid("pf/warehouse-and-logistics-activity-f7e79d/stretch-wrapped-pallet-load-b4169b", -23, 0, -12, { ry: HP, kind: "crate", s: 1.5 })),
  ...sym4Pf(pfSolid(CONT, -19, 0, -26.5, { ry: HP })),
  ...sym4Pf(pfSolid(CONT, -27, 0, -18.5)),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/composite-supply-crate-1547cb", -28.5, 0, -28.5, { kind: "crate", s: 1.6 })),
  ...sym4Pf(pfSolid("pf/warehouse-and-logistics-activity-f7e79d/ibc-tote-88385a", -40, 0, -8, { kind: "crate", s: 1.5 })),
  ...sym4Pf(pfSolid("pf/warehouse-and-logistics-activity-f7e79d/pedestrian-safety-barrier-run-2afeca", -11, 0, -42, { kind: "wall", s: 1.5 })),
  // Tường chắn biển & rào góc cảng (chừa rộng 4 hành lang biên cho fence.test 4/4)
  ...sym4Pf(pfSolid("pf/coast-and-boardwalk-d883fd/sea-wall-run-91e459", -50, 0, -34, { ry: HP, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/coast-and-boardwalk-d883fd/sea-wall-run-91e459", -34, 0, -50, { kind: "wall" })),
  ...sym4Pf(pfSolid("pf/warehouse-and-logistics-activity-f7e79d/pedestrian-safety-barrier-run-2afeca", -48, 0, -24, { ry: HP, kind: "wall", s: 1.5 })),
]);

export const HARBOR = defineMap({
  id: "harbor_sunset",
  name: "Cảng Cá Hoàng Hôn",
  tag: "Xe tải tuần tra vòng cảng & container 2 tầng",
  half: 56,
  sky: "morning",
  below: "water",
  keepCenter: true,
  boxes: [
    // Mặt bến cảng liền mạch rộng rãi, bao quanh bởi biển
    slab("dock", 0, 0, 108, 108, 0, 2),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    // Đội tàu hàng & sà lan ngoài khơi
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/dock-cargo-barge-69dc4b", 0, -3.1, -64, { ry: HP })),
    ...sym4p(pfDecor("pf/coast-and-boardwalk-d883fd/small-fishing-boat-4ac0e3", -62, -3.1, -18, { ry: 0.2 })),
    ...sym4p(pfDecor("pf/coast-and-boardwalk-d883fd/rowing-dinghy-022673", -58, -3.1, 18, { ry: 0.6 })),
    ...sym4p(pfDecor("pf/pirate-cove-2ebea4/sea-stack-369791", -62, -3.3, -58, { s: 1.5 })),
    // Đèn cảng, cọc neo, bẫy tôm & pallet trang trí (0 collider)
    ...sym4p(pfDecor("pf/coast-and-boardwalk-d883fd/seafront-lamp-post-28bada", -10, 0, -10)),
    ...sym4p(pfDecor("pf/coast-and-boardwalk-d883fd/seafront-lamp-post-28bada", -32, 0, -32)),
    ...sym4p(pfDecor("pf/coast-and-boardwalk-d883fd/mooring-bollard-2d4bc9", -52, 0, -14)),
    ...sym4p(pfDecor("pf/coast-and-boardwalk-d883fd/mooring-bollard-2d4bc9", -14, 0, -52)),
    ...sym4p(pfDecor("pf/coast-and-boardwalk-d883fd/lobster-pot-stack-d870f0", -41, 0, -26, { s: 1.8 })),
    ...sym4p(pfDecor("pf/coast-and-boardwalk-d883fd/net-pile-0bd489", -46, 0, -16)),
    ...sym4p(pfDecor("pf/warehouse-and-logistics-activity-f7e79d/timber-eur-pallet-a1f655", -19, 0, -16)),
  ],
  zones: [
    ...sym4z({ k: "pad", c: [-16, -11.5], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12, 0] }),
    ...sym4z({ k: "pad", c: [-31, -16], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 11.5, 0] }),
  ],
  // Bệ nâng container di động trên cao nối giữa các cụm container
  movers: [
    { size: [5, 0.7, 5], from: [-26, 2.3, -8], to: [-26, 2.3, 8], period: 9, phase: 0, c: "#d99b52" },
    { size: [5, 0.7, 5], from: [26, 2.3, 8], to: [26, 2.3, -8], period: 9, phase: 0.5, c: "#d99b52" },
    { size: [5, 0.7, 5], from: [-8, 2.3, -26], to: [8, 2.3, -26], period: 9, phase: 0.25, c: "#d99b52" },
    { size: [5, 0.7, 5], from: [8, 2.3, 26], to: [-8, 2.3, 26], period: 9, phase: 0.75, c: "#d99b52" },
  ],
  sweepers: sym4s({ a: "pf/chrome-arcology-transit-kit-87a0e1/boxy-delivery-van-a3ceae", size: [2.04, 2.9, 6.0], from: [-42, -32.5], to: [42, -32.5], y: 0, period: 17, phase: 0 }),
  ...baseSets({ v: 44, s: 38, lane: 18, side: 38 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#f6a46b", fog: "#f6a46b", water: "#2a7ab5", colors: { dock: "#a8794f", platform: "#e0b25a", crate: "#c9783a", wall: "#6c8ea8", block: "#7d8ea0", bridge: "#9a6c42" } },
});
