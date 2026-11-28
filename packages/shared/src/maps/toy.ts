// Toy Room: colourful stacked stages, a clear race ring and twelve rubber jump pads.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, stairs, sym4, sym4Pf, sym4p, sym4s, sym4z } from "../mapkit";
import { POLYFORK_BOUNDS } from "../polyfork-bounds";
const CAR = "pf/this-is-a-whimsical-dd1bde/bumper-car-eda915";
const SOLIDS = splitPf([
  pfSolid("pf/this-is-a-whimsical-dd1bde/castle-round-tower-cde2e6", 0, 3.2, 0),
  ...sym4Pf(pfSolid("pf/this-is-a-whimsical-dd1bde/cotton-candy-cart-b6ab7d", -18.5, 0, -18.5)),
  ...sym4Pf(pfSolid("pf/this-is-a-whimsical-dd1bde/fairground-prize-game-stall-83ad1f", -33, 0, -33)),
  ...sym4Pf(pfSolid("pf/this-is-a-whimsical-dd1bde/modern-cube-house-453bc4", -37, 0, -20)),
  ...sym4Pf(pfSolid("pf/skatepark-0922a9/container-snack-kiosk-7036e5", -18, 0, -38)),
  ...sym4Pf(pfSolid("pf/this-is-a-whimsical-dd1bde/cotton-candy-cart-b6ab7d", -35, 0, -39)),
  ...sym4Pf(pfSolid("pf/skatepark-0922a9/skated-jersey-barrier-7f0a04", -43, 0, -33, { s: 2, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/skatepark-0922a9/skated-jersey-barrier-7f0a04", -33, 0, -43, { s: 2, ry: HP, kind: "wall" })),
]);
export const TOY = defineMap({
  id: "toy_room", name: "Phòng Đồ Chơi", tag: "Đường đua xe đồ chơi & chuỗi bệ bật liên hoàn",
  half: 56, sky: "day", below: "floor", keepCenter: true,
  boxes: [
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#e6c38c" }),
    ...sym4(slab("dock", 0, -25, 58, 9.5, 0.06, 0.16, { c: "#3b4259" })),
    slab("island", 0, 0, 18, 18, 1.6, 1.6, { c: "#ff6b6b" }),
    slab("island", 0, 0, 10, 10, 3.2, 1.6, { c: "#ffd23f" }),
    ...stairs(0, -12, "z", 1, 5.2, 4, 0.4, 0.78, 0, "stair", { c: "#4ecdc4" }).flatMap(sym4),
    ...stairs(0, -7.6, "z", 1, 3.5, 4, 0.4, 0.65, 1.6, "stair", { c: "#4ecdc4" }).flatMap(sym4),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    ...sym4p(pfDecor("pf/this-is-a-whimsical-dd1bde/cone-toy-tree-4a5365", -49, 0, -49)),
    ...sym4p(pfDecor("pf/this-is-a-whimsical-dd1bde/cone-toy-tree-4a5365", -15, 0, -15)),
    ...sym4p(pfDecor("pf/this-is-a-whimsical-dd1bde/fairground-lamp-post-8961cf", -46, 0, -26)),
  ],
  zones: [
    ...sym4z({ k: "pad", c: [-15, -10], size: [2.5, 2.5], y: [-0.5, 0.8], v: [0, 12.8, 0] }),
    ...sym4z({ k: "pad", c: [-10, -15], size: [2.5, 2.5], y: [-0.5, 0.8], v: [0, 12.8, 0] }),
    ...sym4z({ k: "pad", c: [-36, -22], size: [2.5, 2.5], y: [-0.5, 0.8], v: [0, 12.5, 0] }),
  ],
  sweepers: sym4s({ a: CAR, size: POLYFORK_BOUNDS[CAR].size, from: [-34, -25], to: [34, -25], y: 0.06, period: 10.5, phase: 0 }),
  ...baseSets({ v: 44, s: 38, lane: 34, side: 14 }),
  allowedEvents: ["foam_drop", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#96e0ff", fog: "#d6f2ff", water: null, colors: { floor: "#e6c38c", dock: "#3b4259", platform: "#ff6b6b", crate: "#f7b731", wall: "#ff6b6b", block: "#45b7d1" } },
});

