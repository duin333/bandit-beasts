// 1 · Cảng Cá Hoàng Hôn — bến 108m, biển bao quanh. Cơ chế: xe tải chạy vòng quanh bến + bệ nhảy lên container.
import { stairs, baseSets, box, defineMap, slab, stand, sym4, sym4p, sym4s, sym4z, HALF_PI_ as HP } from "../mapkit";

const CONT = "water/cargo-container-a", CONT_B = "water/cargo-container-b";
export const HARBOR = defineMap({
  id: "harbor_sunset",
  name: "Cảng Cá Hoàng Hôn",
  tag: "Xe tải chạy vòng bến",
  half: 56,
  sky: "morning",
  below: "water",
  boxes: [
    slab("dock", 0, 0, 108, 108, 0, 2),
    // quảng trường giữa + hải đăng
    stand("platform", 0, 0, 14, 14, 1.5),
    stand("block", 0, 0, 3.6, 3.6, 10.2, 1.5, { m: "pirate/tower-complete-large" }),
    // container: hành lang chắn tầm nhìn quanh quảng trường
    ...sym4(stand("block", -17, -6, 3.3, 6.6, 2.6, 0, { m: CONT })),
    ...sym4(stand("block", -6, -17, 6.6, 3.3, 2.6, 0, { m: CONT_B, ry: HP })),
    ...sym4(stand("block", -27, -20, 3.3, 6.6, 2.6, 0, { m: CONT_B })),
    ...sym4(stand("block", -20, -27, 6.6, 3.3, 2.6, 0, { m: CONT, ry: HP })),
    // chợ cá: sạp thấp để nhảy qua / nấp
    ...sym4(stand("block", -33, -8, 2, 3, 1.1, 0, { m: "fantasy/stall-red" })),
    ...sym4(stand("block", -33, -14, 2, 3, 1.1, 0, { m: "fantasy/stall" })),
    ...sym4(stand("block", -8, -33, 3, 2, 1.1, 0, { m: "fantasy/stall", ry: HP })),
    ...sym4(stand("block", -14, -33, 3, 2, 1.1, 0, { m: "fantasy/stall-red", ry: HP })),
    // thùng gỗ rải
    ...sym4(stand("crate", -12, -26, 2, 2, 1.5)),
    ...sym4(stand("crate", 12, -22, 2, 2, 1.5)),
    ...sym4(stand("crate", -24, -9, 2, 2, 1.5)),
    // chân base: hàng rào thấp chắn lưng
    ...sym4(stand("wall", -48, -37, 1, 8, 2.2, 0, { c: "#7a5a3a" })),
    ...sym4(stand("wall", -37, -48, 8, 1, 2.2, 0, { c: "#7a5a3a" })),
    ...stairs(0, -10, "z", 1, 6, 4, 0.375, 0.75, 0, "stair", { c: "#b58b64" }).flatMap(sym4),
  ],
  props: [
    // tàu neo ngoài khơi
    { a: "water/ship-cargo-a", p: [0, -3.4, -74], h: 8, ry: 0.1 }, { a: "water/ship-cargo-b", p: [0, -3.4, 74], h: 8, ry: 3.2 },
    { a: "water/ship-cargo-b", p: [-74, -3.4, 4], h: 8, ry: 1.6 }, { a: "water/ship-cargo-a", p: [74, -3.4, -4], h: 8, ry: -1.5 },
    ...sym4p({ a: "water/boat-tug-a", p: [-66, -3.4, -44], h: 5, ry: 0.6 }),
    ...sym4p({ a: "water/boat-fishing-small", p: [-62, -3.4, -22], h: 4.5, ry: 1.2 }),
    ...sym4p({ a: "water/boat-sail-a", p: [-66, -3.4, 24], h: 7, ry: 0.4 }),
    ...sym4p({ a: "water/buoy-flag", p: [-58, -3, -10], h: 3 }),
    ...sym4p({ a: "water/buoy", p: [-58, -3, -34], h: 3 }),
    ...sym4p({ a: "nature/rock_tallC", p: [-64, -3.5, -60], h: 7 }),
    // đồ bến cảng
    ...sym4p({ a: "water/cargo-pile-a", p: [-50, 0, -20], h: 2.4, ry: HP }),
    ...sym4p({ a: "water/cargo-pile-b", p: [-20, 0, -50], h: 2.4 }),
    ...sym4p({ a: "pirate/barrel", p: [-44, 0, -32], h: 1.3 }),
    ...sym4p({ a: "pirate/barrel", p: [-45.6, 0, -33.5], h: 1.3 }),
    ...sym4p({ a: "pirate/flag-pirate-high-pennant", p: [-46, 0, -46], h: 6 }),
    ...sym4p({ a: "fantasy/lantern", p: [-30, 0, -4], h: 3.2 }),
    ...sym4p({ a: "fantasy/lantern", p: [-4, 0, -30], h: 3.2 }),
    ...sym4p({ a: "survival/fish-large", p: [-33, 1.1, -8], s: 4 }),
    ...sym4p({ a: "pirate/cannon", p: [-52, 0, -4], h: 1.6, ry: HP }),
    ...sym4p({ a: "survival/campfire-fishing-stand", p: [-40, 0, -16], h: 2.2 }),
  ],
  zones: [
    // bệ nhảy bên cạnh mỗi container lớn → leo lên nóc (2.6m)
    ...sym4z({ k: "pad", c: [-14, -6], size: [2.2, 2.2], y: [-0.5, 0.8], v: [0, 11, 0] }),
    ...sym4z({ k: "pad", c: [-6, -14], size: [2.2, 2.2], y: [-0.5, 0.8], v: [0, 11, 0] }),
  ],
  sweepers: sym4s({ a: "car/truck", size: [4.7, 1.9, 2.4], from: [-40, -30.5], to: [40, -30.5], y: 0, period: 16, phase: 0, ry: HP }),
  ...baseSets({ v: 44, s: 38, lane: 22, side: 26 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#f6a46b", fog: "#f6a46b", water: "#2f7fb8", colors: { dock: "#a8794f", platform: "#e0b25a", crate: "#c9783a", wall: "#6c8ea8", block: "#7d8ea0" } },
});
