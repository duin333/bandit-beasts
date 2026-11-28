// 2 · Ngân Hàng Trên Mây — 4 đảo bay nối pháo đài két vàng lơ lửng trên mây; cầu ánh sáng bật bằng cần gạt & ống gió nâng tầng.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, stairs, sym4, sym4Pf, sym4p, sym4z } from "../mapkit";

const SOLIDS = splitPf([
  // Trụ sở Ngân Hàng trung tâm trên tầng 2
  pfSolid("pf/spaceship-wars-kit-234642/station-hub-67f667", 0, 2.0, 0),
  // Công trình & chắn tầm nhìn đối xứng trên 4 đảo góc (chừa thông hành lang vành ngoài ±36)
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/facade-wall-module-31f5ab", -24, 0, -46)),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/glazed-curtain-screen-5bad70", -46, 0, -24, { ry: HP })),
  ...sym4Pf(pfSolid("pf/spaceship-wars-kit-234642/fuel-depot-e57cdc", -27, 0, -27)),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/modular-freight-container-412fd5", -31, 0, -46, { ry: HP })),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/composite-supply-crate-1547cb", -46, 0, -31, { s: 1.6 })),
  // Lớp vật chắn sole trên cầu chéo (18–24m), cửa đảo (28–34m), đầu cầu vành ngoài & cổng căn cứ (36–46m)
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/composite-supply-crate-1547cb", -20.5, 0, -13.5, { s: 1.5 })),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/composite-supply-crate-1547cb", -13.5, 0, -20.5, { s: 1.5 })),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/modular-freight-container-412fd5", -28, 0, -19, { ry: HP })),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/modular-freight-container-412fd5", -19, 0, -28)),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/composite-supply-crate-1547cb", -19, 0, -33, { s: 1.5 })),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/composite-supply-crate-1547cb", -33, 0, -19, { s: 1.5 })),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/boundary-fence-run-ed6782", -29.5, 0, -36.5, { ry: HP })),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/boundary-fence-run-ed6782", -36.5, 0, -29.5)),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/boundary-fence-run-ed6782", -49.5, 0, -37, { ry: HP })),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/boundary-fence-run-ed6782", -37, 0, -49.5)),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/neon-sign-pylon-dcc03c", -49, 0, -49)),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/arc-street-lamp-bd9eab", -47, 0, -19.5, { ry: HP })),
  ...sym4Pf(pfSolid("pf/chrome-arcology-transit-kit-87a0e1/arc-street-lamp-bd9eab", -19.5, 0, -47)),
]);

export const SKY = defineMap({
  id: "sky_bank",
  name: "Ngân Hàng Trên Mây",
  tag: "Đảo bay, cầu ánh sáng cần gạt & ống gió đẩy lên",
  half: 54,
  sky: "day",
  below: "clouds",
  keepCenter: true,
  boxes: [
    // 4 đảo base góc (rộng 34×34) tách rời trên mây
    ...sym4(slab("island", -34, -34, 34, 34, 0, 3.2, { c: "#e6ecf7" })),
    // 4 hành lang vành ngoài nối trực tiếp giữa các đảo base
    ...sym4(slab("bridge", 0, -36, 36, 7, 0, 1.4, { c: "#c2d8f2" })),
    // Đảo Ngân Hàng trung tâm (2 tầng — tầng 2 dùng kind="island" để không bị MP08 sập dưới công trình)
    slab("island", 0, 0, 26, 26, 0, 3.4, { c: "#f2f5fb" }),
    slab("island", 0, 0, 14, 14, 2.0, 2.0, { c: "#f0c850" }),
    ...stairs(0, -10.5, "z", 1, 5.2, 5, 0.4, 0.7, 0, "stair", { c: "#d8e3f5" }).flatMap(sym4),
    // 4 cầu chéo rộng nối đảo base vào đảo trung tâm
    ...sym4(slab("bridge", -17, -17, 15, 15, 0, 1.4, { c: "#d4e4f7" })),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    ...sym4p(pfDecor("pf/chrome-arcology-transit-kit-87a0e1/crossing-and-pad-decal-0bab8c", -42, 0, -42)),
    ...sym4p(pfDecor("pf/chrome-arcology-transit-kit-87a0e1/composite-plaza-tile-618067", -26, 0, -36)),
    ...sym4p(pfDecor("pf/chrome-arcology-transit-kit-87a0e1/composite-plaza-tile-618067", -36, 0, -26)),
    ...sym4p(pfDecor("pf/spaceship-wars-kit-234642/gunship-d2c5a9", -58, 3.5, -12, { ry: 0.4 })),
    ...sym4p(pfDecor("pf/spaceship-wars-kit-234642/medium-asteroid-ba674f", -60, -4, -56, { ry: 0.7 })),
    ...sym4p(pfDecor("pf/spaceship-wars-kit-234642/comm-satellite-fdc2cd", -55, 8, -32, { ry: 0.8 })),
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
  ...baseSets({ v: 42, s: 36, lane: 36, side: 11 }),
  allowedEvents: ["foam_drop", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#8ad4ff", fog: "#cfefff", water: null, colors: { island: "#e6ecf7", bridge: "#c2d8f2", platform: "#f0c850", wall: "#8fa8cc", block: "#9fb6d4" } },
});
