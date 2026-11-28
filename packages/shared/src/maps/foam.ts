// Foam Range: symmetric three-lane cover, four sniper balconies and the central bunker.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, stairs, sym4, sym4Pf, sym4p, sym4z } from "../mapkit";
const SOLIDS = splitPf([
  ...sym4Pf(pfSolid("pf/skatepark-0922a9/skated-jersey-barrier-7f0a04", -6.5, 2, -6.5, { s: 2, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/stadium-5db167/blocking-sled-d83edd", -18, 0, -18)),
  ...sym4Pf(pfSolid("pf/stadium-5db167/blocking-sled-d83edd", -28, 0, -10)),
  ...sym4Pf(pfSolid("pf/stadium-5db167/blocking-sled-d83edd", -10, 0, -28, { ry: HP })),
  ...sym4Pf(pfSolid("pf/stadium-5db167/ticket-booth-d127f8", -34, 0, -25)),
  ...sym4Pf(pfSolid("pf/skatepark-0922a9/container-snack-kiosk-7036e5", -25, 0, -34)),
  ...sym4Pf(pfSolid("pf/stadium-5db167/tackle-dummy-06aba2", -35, 0, -39)),
  ...sym4Pf(pfSolid("pf/stadium-5db167/perimeter-wall-run-adc811", -47, 0, -37, { ry: HP, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/stadium-5db167/perimeter-wall-run-adc811", -37, 0, -47, { kind: "wall" })),
]);
export const FOAM = defineMap({
  id: "foam_range", name: "Đấu Trường Súng Xốp", tag: "Đấu trường 3 lane chiến thuật & lô cốt bắn tỉa",
  half: 54, sky: "day", below: "floor", keepCenter: true,
  boxes: [
    slab("floor", 0, 0, 104, 104, 0, 2, { c: "#343b52" }),
    ...sym4(slab("dock", 0, -28, 16, 44, 0.05, 0.15, { c: "#434c69" })),
    slab("island", 0, 0, 18, 18, 2, 2, { c: "#ff8c32" }),
    ...stairs(0, -12, "z", 1, 5.2, 5, 0.4, 0.72, 0, "stair", { c: "#5a668a" }).flatMap(sym4),
    ...sym4(slab("island", -32, -32, 8, 8, 2, 2, { c: "#1e9bd7" })),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    ...sym4p(pfDecor("pf/stadium-5db167/match-scoreboard-58f51e", -46, 0, -24, { ry: HP })),
    ...sym4p(pfDecor("pf/skatepark-0922a9/skatepark-floodlight-column-5f7964", -48, 0, -48)),
  ],
  zones: [
    ...sym4z({ k: "pad", c: [-26, -26], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
    ...sym4z({ k: "pad", c: [-12, -12], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12.2, 0] }),
  ],
  // Spawn outside the restored balconies, rather than inside their corner colliders.
  ...baseSets({ v: 42, s: 38, lane: 22, side: 36 }),
  allowedEvents: ["foam_drop", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#5ab4f0", fog: "#9ad4fa", water: null, colors: { floor: "#343b52", dock: "#434c69", platform: "#ff8c32", wall: "#1e9bd7", block: "#505d80" } },
});

