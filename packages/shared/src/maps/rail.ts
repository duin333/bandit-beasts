// Rail Yard: fixed rail services, traversable crossings and a high pedestrian bridge.
import { baseSets, defineMap, HALF_PI_ as HP, pfDecor, pfSolid, slab, splitPf, stairs, sym4, sym4Pf, sym4p, sym4s, sym4z, type V3 } from "../mapkit";
import { POLYFORK_BOUNDS } from "../polyfork-bounds";

const TRAIN = "pf/countryside-railway-9b4c57/diesel-shunter-67094b";
const TROLLEY = "pf/countryside-railway-9b4c57/track-maintenance-trolley-50cb76";
const TRACK = "pf/countryside-railway-9b4c57/straight-track-d4cf38";
// Align offset kit origins by the measured center and bottom, without stretching.
const at = (a: string, x: number, y: number, z: number, ry = 0, s = 1): V3 => {
  const b = POLYFORK_BOUNDS[a];
  const cx = (b.min[0] + b.max[0]) * s / 2, cz = (b.min[2] + b.max[2]) * s / 2;
  return [x - cx * Math.cos(ry) - cz * Math.sin(ry), y - b.min[1] * s, z + cx * Math.sin(ry) - cz * Math.cos(ry)];
};
const STATION = "pf/countryside-railway-9b4c57/country-station-building-2d8f5e";
const SOLIDS = splitPf([
  ...sym4Pf(pfSolid(STATION, ...at(STATION, -34, 0.35, -29))),
  ...sym4Pf(pfSolid("pf/countryside-railway-9b4c57/covered-goods-van-34fce3", -25, 0.08, -23)),
  ...sym4Pf(pfSolid("pf/countryside-railway-9b4c57/sleeper-stack-67628e", -20.5, 0.35, -20.5, { s: 1.5, kind: "crate" })),
  ...sym4Pf(pfSolid("pf/countryside-railway-9b4c57/railway-container-1cfbbd", -19, 0.35, -27, { ry: HP })),
  ...sym4Pf(pfSolid("pf/countryside-railway-9b4c57/sleeper-stack-67628e", -20, 0.35, -33, { s: 1.5, kind: "crate" })),
  ...sym4Pf(pfSolid("pf/countryside-railway-9b4c57/railway-container-1cfbbd", -33, 0.35, -20)),
  ...sym4Pf(pfSolid("pf/countryside-railway-9b4c57/lineside-hut-2b43ff", -20, 0.35, -40)),
  ...sym4Pf(pfSolid("pf/countryside-railway-9b4c57/sleeper-stack-67628e", -34, 0.35, -40, { s: 1.5, kind: "crate" })),
  ...sym4Pf(pfSolid("pf/countryside-railway-9b4c57/lineside-retaining-wall-run-581cbd", -44, 0.35, -33, { kind: "wall" })),
  ...sym4Pf(pfSolid("pf/countryside-railway-9b4c57/lineside-retaining-wall-run-581cbd", -33, 0.35, -44, { ry: HP, kind: "wall" })),
]);
const trainSize = POLYFORK_BOUNDS[TRAIN].size;

// Vòng ray khép kín hình tròn dẹt (oval/stadium loop): 2 đoạn thẳng ±Z và 2 vòng cung quay đầu bán kính 10m ở ±X
const OVAL_HALF_X = 30;
const OVAL_R = 10;
const OVAL_CURVE_STEPS = 12;
const OVAL_PATH: [number, number][] = (() => {
  const pts: [number, number][] = [];
  // Đường thẳng dưới (từ -X -> +X tại z = +OVAL_R)
  for (let i = 0; i <= 8; i++) pts.push([-OVAL_HALF_X + (2 * OVAL_HALF_X * i) / 8, OVAL_R]);
  // Vòng cung phải quay đầu (+OVAL_R -> -OVAL_R)
  for (let i = 1; i < OVAL_CURVE_STEPS; i++) {
    const a = Math.PI / 2 - (Math.PI * i) / OVAL_CURVE_STEPS;
    pts.push([OVAL_HALF_X + Math.cos(a) * OVAL_R, Math.sin(a) * OVAL_R]);
  }
  // Đường thẳng trên (từ +X -> -X tại z = -OVAL_R)
  for (let i = 0; i <= 8; i++) pts.push([OVAL_HALF_X - (2 * OVAL_HALF_X * i) / 8, -OVAL_R]);
  // Vòng cung trái quay đầu (-OVAL_R -> +OVAL_R)
  for (let i = 1; i < OVAL_CURVE_STEPS; i++) {
    const a = -Math.PI / 2 - (Math.PI * i) / OVAL_CURVE_STEPS;
    pts.push([-OVAL_HALF_X + Math.cos(a) * OVAL_R, Math.sin(a) * OVAL_R]);
  }
  return pts;
})();

const OVAL_TRACK_PROPS = (() => {
  const out = [];
  // 2 đoạn ray thẳng song song (z = ±10, x từ -28 đến +28)
  for (const z of [-OVAL_R, OVAL_R]) {
    for (let x = -28; x <= 28; x += 4) {
      out.push(pfDecor(TRACK, ...at(TRACK, x, 0.35, z, HP), { ry: HP }));
    }
  }
  // 2 đoạn ray cong quay đầu ở hai phía (+30 và -30)
  for (const side of [-1, 1] as const) {
    const cx = side * OVAL_HALF_X;
    for (let i = 0; i < 8; i++) {
      const a = (side === 1 ? -Math.PI / 2 : Math.PI / 2) + ((i + 0.5) * Math.PI) / 8;
      const px = cx + Math.cos(a) * OVAL_R;
      const pz = Math.sin(a) * OVAL_R;
      const ry = Math.atan2(-Math.sin(a), Math.cos(a));
      out.push(pfDecor(TRACK, ...at(TRACK, px, 0.35, pz, ry), { ry }));
    }
  }
  return out;
})();

export const RAIL = defineMap({
  id: "rail_yard", name: "Ga Tàu Hàng", tag: "Tàu chạy trên ray & cầu vượt bộ hành",
  half: 56, sky: "morning", below: "floor", keepCenter: true,
  boxes: [
    slab("floor", 0, 0, 108, 108, 0.35, 2, { c: "#6b655e" }),
    // Keep the underside above the locomotive's measured 4.635m roof height.
    slab("bridge", 0, 0, 16, 16, 5.6, 0.6, { c: "#c98b32" }),
    ...sym4(slab("bridge", -14, -14, 12, 5.2, 5.6, 0.5, { c: "#7d8896" })),
    ...sym4(slab("bridge", -10, -7, 4, 14, 5.6, 0.5, { c: "#7d8896" })),
    ...stairs(-31, -17.5, "x", 1, 4.8, 13, 0.4, 0.85, 0.35, "stair", { c: "#8b94a3" }).flatMap(sym4),
    ...SOLIDS.boxes,
  ],
  props: [
    ...SOLIDS.props,
    ...OVAL_TRACK_PROPS,
    ...sym4p(pfDecor("pf/countryside-railway-9b4c57/station-lamp-post-7d14dd", -46, 0.35, -25)),
    ...sym4p(pfDecor("pf/countryside-railway-9b4c57/station-clock-post-eaaf63", -23, 0.35, -44)),
    ...sym4p(pfDecor("pf/countryside-railway-9b4c57/platform-poster-board-271c7a", -14, 0.35, -42)),
  ],
  zones: sym4z({ k: "pad", c: [-14, -6], size: [2.4, 2.4], y: [0, 1.1], v: [0, 15.8, 0] }),
  sweepers: [
    // Đúng 2 đoàn tàu ở 2 phía đối xứng chạy liên tục trên đường ray oval có vòng cong quay đầu
    { a: TRAIN, fixed: true, size: [trainSize[0], trainSize[1], trainSize[2]], from: [-30, 10], to: [30, 10], path: OVAL_PATH, y: 0.65, period: 28, phase: 0, ry: 0 },
    { a: TRAIN, fixed: true, size: [trainSize[0], trainSize[1], trainSize[2]], from: [30, -10], to: [-30, -10], path: OVAL_PATH, y: 0.65, period: 28, phase: 0.5, ry: 0 },
  ],
  ...baseSets({ v: 44, s: 38, lane: 24, side: 34, top: 0.35 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head"],
  theme: { sky: "#e6a87c", fog: "#d9a989", water: null, colors: { floor: "#6b655e", dock: "#9c968d", bridge: "#c98b32", wall: "#7a5338", block: "#8a6d56" } },
});

