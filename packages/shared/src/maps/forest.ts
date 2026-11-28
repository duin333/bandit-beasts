// Forest: flowing river, log crossings, a raised ancient tree and campsite cover.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, stairs, sym4, sym4Pf, sym4p, sym4z } from "../mapkit";
const SOLIDS = splitPf([
  pfSolid("pf/nature-forest-kit-f29d6a/broadleaf-oak-997c22", 0, 1.6, 0),
  ...sym4Pf(pfSolid("pf/nature-forest-kit-f29d6a/camp-tent-3c5c89", -19, 0, -19)),
  ...sym4Pf(pfSolid("pf/campground-lake-ad32b0/canvas-wall-tent-de8a04", -30, 0, -30)),
  ...sym4Pf(pfSolid("pf/campground-lake-ad32b0/porch-log-cabin-d2f3ef", -37, 0, -19)),
  ...sym4Pf(pfSolid("pf/nature-forest-kit-f29d6a/rock-spire-13819c", -16, 0, -36)),
  ...sym4Pf(pfSolid("pf/nature-forest-kit-f29d6a/rock-spire-13819c", -18, 0, -36)),
  ...sym4Pf(pfSolid("pf/campground-lake-ad32b0/cordwood-pile-b5229b", -28, 0, -14, { s: 1.6, kind: "crate" })),
  ...sym4Pf(pfSolid("pf/campground-lake-ad32b0/cordwood-pile-b5229b", -35, 0, -38, { s: 1.6, kind: "crate" })),
  ...sym4Pf(pfSolid("pf/nature-forest-kit-f29d6a/wooden-fence-section-5f04b7", -42, 0, -32, { s: 1.5, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/nature-forest-kit-f29d6a/wooden-fence-section-5f04b7", -32, 0, -42, { s: 1.5, ry: HP, kind: "wall" })),
  ...sym4Pf(pfSolid("pf/nature-forest-kit-f29d6a/wooden-fence-section-5f04b7", -49, 0, -36, { s: 1.5, ry: HP, kind: "wall" })),
]);
export const FOREST = defineMap({
  id: "wild_forest", name: "Rừng Nguyên Sinh", tag: "Dòng sông chảy xiết, cầu thân cây & đồi cổ thụ",
  half: 56, sky: "day", below: "water", keepCenter: true,
  boxes: [
    slab("floor", 0, 0, 108, 108, 0, 2, { c: "#4e8a45" }),
    ...sym4(slab("dock", 0, -21, 36, 7.2, 0.05, 0.15, { c: "#2e9bc4" })),
    slab("island", 0, 0, 22, 22, 1.6, 1.6, { c: "#5c994e" }),
    ...stairs(0, -14, "z", 1, 5.2, 4, 0.4, 0.78, 0, "stair", { c: "#8a6845" }).flatMap(sym4),
    ...sym4(slab("bridge", 0, -21, 4.2, 8.2, 0.5, 0.5, { c: "#7d5432" })),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    ...sym4p(pfDecor("pf/nature-forest-kit-f29d6a/tall-pine-tree-ab4108", -49, 0, -49)),
    ...sym4p(pfDecor("pf/nature-forest-kit-f29d6a/tall-pine-tree-ab4108", -47, 0, -25)),
    ...sym4p(pfDecor("pf/nature-forest-kit-f29d6a/tall-pine-tree-ab4108", -25, 0, -47)),
    ...sym4p(pfDecor("pf/nature-forest-kit-f29d6a/lantern-post-f47665", -12, 0, -28)),
    ...sym4p(pfDecor("pf/campground-lake-ad32b0/stone-ring-campfire-8a0c6f", -30, 0, -36)),
  ],
  zones: [
    ...sym4z({ k: "push", c: [0, -21], size: [34, 7], y: [-0.5, 0.45], v: [5.4, 0, 0] }),
    ...sym4z({ k: "pad", c: [-12, -12], size: [2.4, 2.4], y: [-0.5, 0.8], v: [0, 12, 0] }),
  ],
  ...baseSets({ v: 44, s: 38, lane: 30, side: 36 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#78c8e8", fog: "#a8dfcf", water: "#2e9bc4", colors: { floor: "#4e8a45", dock: "#2e9bc4", platform: "#5c994e", bridge: "#7d5432", wall: "#6b4d32", block: "#6c7864" } },
});

