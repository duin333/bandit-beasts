// Fairy Town: windmills, market roof shortcuts and staggered village cover.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, stairs, sym4, sym4Pf, sym4p, sym4z } from "../mapkit";

const SOLIDS = splitPf([
  pfSolid("pf/medieval-village-kit-ca0b43/village-well-f8e361", 0, 1.2, 0),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/windmill-3aad49", -24, 0, -24)),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/thatched-cottage-0e63f5", -15, 0, -34)),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/thatched-cottage-0e63f5", -34, 0, -15, { ry: HP })),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/market-stall-94937d", -14, 0.08, -14)),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/haystack-77b0dd", -20, 0, -18, { kind: "crate" })),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/market-stall-94937d", -28, 0, -10)),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/market-stall-94937d", -10, 0, -28, { ry: HP })),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/haystack-77b0dd", -31, 0, -30, { kind: "crate" })),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/barrel-aadc94", -35, 0, -37, { s: 1.8, kind: "crate" })),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7", -40, 0, -30, { s: 1.5, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7", -30, 0, -40, { s: 1.5, ry: HP, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7", -49, 0, -36, { s: 1.5, ry: HP, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/this-is-a-whimsical-dd1bde/fairground-prize-game-stall-83ad1f", -39, 0, -24)),
]);

export const FAIRY = defineMap({
  id: "fairy_town", name: "Thị Trấn Cổ Tích", tag: "Cối xay gió, ngõ chợ & lối tắt nhảy mái",
  half: 56, sky: "morning", below: "water", keepCenter: true,
  boxes: [
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#6ea854" }),
    slab("dock", 0, 0, 38, 38, 0.08, 0.2, { c: "#c9c2b2" }),
    ...sym4(slab("dock", 0, -34, 14, 34, 0.08, 0.2, { c: "#c9c2b2" })),
    slab("island", 0, 0, 12, 12, 1.2, 1.2, { c: "#d9d2c5" }),
    ...stairs(0, -8.5, "z", 1, 4.6, 3, 0.4, 0.8, 0, "stair", { c: "#cfc7b8" }).flatMap(sym4),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    ...sym4p(pfDecor("pf/medieval-village-kit-ca0b43/oak-tree-50ee7c", -49, 0, -49)),
    ...sym4p(pfDecor("pf/medieval-village-kit-ca0b43/lamp-post-c9e409", -10, 0.08, -18)),
    ...sym4p(pfDecor("pf/this-is-a-whimsical-dd1bde/fairground-lamp-post-8961cf", -18, 0.08, -10)),
  ],
  zones: [
    ...sym4z({ k: "pad", c: [-15, -29], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 15, 0] }),
    ...sym4z({ k: "pad", c: [-29, -15], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 15, 0] }),
  ],
  ...baseSets({ v: 44, s: 38, lane: 22, side: 36 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#94d9ff", fog: "#c9ecff", water: "#3da3d9", colors: { floor: "#6ea854", dock: "#c9c2b2", platform: "#d9d2c5", wall: "#969084", block: "#b89c78" } },
});

