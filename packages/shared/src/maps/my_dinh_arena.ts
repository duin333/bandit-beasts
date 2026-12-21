import { box, pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef } from './seabed';
import { ascent, points, waveArena } from './wave1-kit';

const id = 'my_dinh_arena';
const pi = Math.PI;
const drops: V3[] = [[0, 0.8, -8], [0, 0.8, 8], [-11, 0.8, 0], [11, 0.8, 0]];

const layers: SceneryLayerDef[] = [
  // Foreground: Crisp white football pitch markings flush at y=0.03 (touchlines, goal lines, halfway line, penalty boxes, center ring)
  { layer: 'foreground', asset: 'proc/line-n', primitive: 'box', pos: [0, 0.03, -11.6], size: [39.4, 0.04, 0.24], solid: false, color: '#f2f7f2' },
  { layer: 'foreground', asset: 'proc/line-s', primitive: 'box', pos: [0, 0.03, 11.6], size: [39.4, 0.04, 0.24], solid: false, color: '#f2f7f2' },
  { layer: 'foreground', asset: 'proc/line-w', primitive: 'box', pos: [-19.6, 0.03, 0], size: [0.24, 0.04, 23.4], solid: false, color: '#f2f7f2' },
  { layer: 'foreground', asset: 'proc/line-e', primitive: 'box', pos: [19.6, 0.03, 0], size: [0.24, 0.04, 23.4], solid: false, color: '#f2f7f2' },
  { layer: 'foreground', asset: 'proc/line-mid', primitive: 'box', pos: [0, 0.03, 0], size: [0.24, 0.04, 23.4], solid: false, color: '#f2f7f2' },
  // Center circle 8-segment crisp white ring
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((k): SceneryLayerDef => {
    const a = (k * pi) / 4;
    return {
      layer: 'foreground',
      asset: `proc/center-ring-${k}`,
      primitive: 'box',
      pos: [Math.cos(a) * 4.4, 0.03, Math.sin(a) * 4.4],
      size: [0.24, 0.04, 3.6],
      ry: -a,
      solid: false,
      color: '#f2f7f2',
    };
  }),
  // West & East penalty boxes
  ...[-1, 1].flatMap((side): SceneryLayerDef[] => [
    { layer: 'foreground', asset: 'proc/pen-v', primitive: 'box', pos: [side * 14.0, 0.03, 0], size: [0.24, 0.04, 13.6], solid: false, color: '#f2f7f2' },
    { layer: 'foreground', asset: 'proc/pen-n', primitive: 'box', pos: [side * 16.8, 0.03, -6.8], size: [5.8, 0.04, 0.24], solid: false, color: '#f2f7f2' },
    { layer: 'foreground', asset: 'proc/pen-s', primitive: 'box', pos: [side * 16.8, 0.03, 6.8], size: [5.8, 0.04, 0.24], solid: false, color: '#f2f7f2' },
  ]),

  // Midground: Iconic Mỹ Đình sleek white steel arch roof canopy over North Grandstand A (South side kept low/open for crystal-clear camera view!)
  { layer: 'midground', asset: 'proc/stand-wall-n', primitive: 'box', pos: [0, 3.6, -21.2], size: [46, 7.2, 1.4], solid: false, color: '#cfd8e3' },
  { layer: 'midground', asset: 'proc/canopy-mid-n', primitive: 'box', pos: [0, 10.2, -19.2], size: [26, 0.45, 7.2], solid: false, color: '#eef3f8' },
  { layer: 'midground', asset: 'proc/canopy-w-n', primitive: 'box', pos: [-17.5, 9.4, -19.6], size: [12, 0.45, 6.4], ry: -0.1, solid: false, color: '#e4ebf2' },
  { layer: 'midground', asset: 'proc/canopy-e-n', primitive: 'box', pos: [17.5, 9.4, -19.6], size: [12, 0.45, 6.4], ry: 0.1, solid: false, color: '#e4ebf2' },
  // Sleek white curved arch steel truss spine crowning North canopy + glowing stadium under-roof light strip
  { layer: 'midground', asset: 'proc/truss-mid', primitive: 'box', pos: [0, 11.6, -21.0], size: [22, 0.65, 0.7], solid: false, color: '#ffffff' },
  { layer: 'midground', asset: 'proc/truss-w', primitive: 'box', pos: [-15.5, 10.6, -21.0], size: [12, 0.55, 0.65], ry: -0.14, solid: false, color: '#f0f5fa' },
  { layer: 'midground', asset: 'proc/truss-e', primitive: 'box', pos: [15.5, 10.6, -21.0], size: [12, 0.55, 0.65], ry: 0.14, solid: false, color: '#f0f5fa' },
  { layer: 'midground', asset: 'proc/roof-led-n', primitive: 'window_glow', pos: [0, 9.9, -15.9], size: [38, 0.25, 0.3], solid: false, color: '#f2f7ff' },
  ...[-21, -11, 11, 21].map((px): SceneryLayerDef => ({
    layer: 'midground', asset: 'proc/canopy-pier', primitive: 'cylinder', pos: [px, 5.1, -21.8], size: [0.85, 10.2, 0.85], solid: false, color: '#d4dde8',
  })),
  // Low South stand concrete backing wall (keeps full pitch, lines & goals 100% visible from camera)
  { layer: 'midground', asset: 'proc/stand-wall-s', primitive: 'box', pos: [0, 1.8, 20.6], size: [46, 3.6, 1.2], solid: false, color: '#cfd8e3' },

  // Midground: Grounded Lê Đức Thọ Stadium Plaza & Hanoi urban ground extending seamlessly under distant hills (ZERO void!)
  { layer: 'midground', asset: 'proc/mydinh-plaza', primitive: 'box', pos: [0, -1.65, 0], size: [280, 2.8, 280], solid: false, color: '#333d4f' },
  { layer: 'midground', asset: 'proc/mydinh-apron', primitive: 'box', pos: [0, -0.22, 0], size: [74, 0.3, 62], solid: false, color: '#465266' },
  // Dense Hanoi urban shophouses around Mỹ Đình boulevard (with native .night.json glowing windows!)
  ...[-60, -48, -36, -24, 24, 36, 48, 60].map((x): SceneryLayerDef => ({
    layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [x, 5.2, -46], size: [11.5, 10.5, 7], solid: false,
  })),
  ...[-32, -16, 0, 16, 32].flatMap((z): SceneryLayerDef[] => [
    { layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [-54, 5.2, z], size: [11.5, 10.5, 7], ry: pi / 2, solid: false },
    { layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [54, 5.2, z], size: [11.5, 10.5, 7], ry: -pi / 2, solid: false },
  ]),

  // Background: Continuous undulating night Hanoi horizon hills cleanly behind the urban skyline
  { layer: 'background', asset: 'proc/hanoi-hills-n', primitive: 'river_terrain', pos: [0, 3, -126], size: [260, 22, 86], solid: false, color: '#27344f', accent: '#1e283f' },
  { layer: 'background', asset: 'proc/hanoi-hills-w', primitive: 'river_terrain', pos: [-126, 2, 0], size: [84, 18, 230], solid: false, color: '#27344f', accent: '#1e283f' },
  { layer: 'background', asset: 'proc/hanoi-hills-e', primitive: 'river_terrain', pos: [126, 2, 0], size: [84, 18, 230], solid: false, color: '#27344f', accent: '#1e283f' },
  { layer: 'background', asset: 'proc/hanoi-hills-s', primitive: 'river_terrain', pos: [0, 2, 126], size: [260, 18, 86], solid: false, color: '#27344f', accent: '#1e283f' },
];

export const MY_DINH_ARENA = waveArena({
  id,
  name: 'Nhà Thi Đấu Mỹ Đình',
  tag: 'Bóng năng lượng · 5 bàn thắng',
  half: 28,
  modes: ['team_score'],
  targetScore: 5,
  enclosed: false,
  sky: 'night',
  below: 'floor',
  ...points(14, 7, 0, drops),
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'SVĐ Quốc gia Mỹ Đình (Hà Nội)',
    lat0: 21.0205,
    lon0: 105.7639,
    scale: 0.24,
    playableRadius: 34,
  },
  boxes: [
    // Main green football pitch (48x36m)
    slab('floor', 0, 0, 48, 36, 0, 1.4, { c: '#2b8a4b' }),
    // Raised red 400m athletics track aprons (North & South, 0.4m step via ramps)
    slab('platform', 0, -15.5, 44, 5, 0.4, 0.4, { c: '#b84a39' }),
    slab('platform', 0, 15.5, 44, 5, 0.4, 0.4, { c: '#b84a39' }),
    ...ascent(-10, -12.5, 1, 1, 0.4, 4, 1),
    ...ascent(10, -12.5, -1, 1, 0.4, 4, 1),
    ...ascent(-10, 12.5, 1, 1, 0.4, 4, 1),
    ...ascent(10, 12.5, -1, 1, 0.4, 4, 1),
    // Tall invisible 12m perimeter boundary colliders around full 48x36m stadium pitch
    box('wall', 0, 6.0, -18.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', 0, 6.0, 18.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', -24.2, 6.0, 0, 0.5, 12.0, 36.8, { hidden: true }),
    box('wall', 24.2, 6.0, 0, 0.5, 12.0, 36.8, { hidden: true }),
    // Symmetrical flank cover bumpers (outside 10x10m center, >= 4m clear corridors)
    box('wall', -10, 0.9, -9.5, 3.2, 1.8, 1.1, { cover: true, c: '#d9483b' }),
    box('wall', 10, 0.9, -9.5, 3.2, 1.8, 1.1, { cover: true, c: '#2e74c8' }),
    box('wall', -10, 0.9, 9.5, 3.2, 1.8, 1.1, { cover: true, c: '#d9483b' }),
    box('wall', 10, 0.9, 9.5, 3.2, 1.8, 1.1, { cover: true, c: '#2e74c8' }),
    // Goalpost backstops (behind goal lines at x = ±22.2)
    box('wall', -22.2, 1.6, 0, 0.5, 3.2, 7.6, { c: '#2e74c8' }),
    box('wall', 22.2, 1.6, 0, 0.5, 3.2, 7.6, { c: '#d9483b' }),
    ...sceneryBoxes(layers),
  ],
  props: [
    // Polyfork Match Goals at West (x = -20.6) & East (x = +20.6)
    pfDecor('pf/vietnam-maps/my_dinh_arena/match-goal-a98b60', -20.6, 0, 0, { ry: pi / 2, s: 1.0 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/match-goal-a98b60', 20.6, 0, 0, { ry: -pi / 2, s: 1.0 }),
    // Continuous ZERO-GAP 29-bay Polyfork stadium bleachers along North & South stands
    ...Array.from({ length: 29 }, (_, i) => -16.1 + i * 1.15).flatMap(x => [
      pfDecor('pf/vietnam-maps/my_dinh_arena/bleacher-stand-run-1627c2', x, 0.4, -15.8, { s: 1.15 }),
      pfDecor('pf/vietnam-maps/my_dinh_arena/bleacher-stand-run-1627c2', x, 0.4, 15.8, { ry: pi, s: 1.15 }),
    ]),
    // 4 Corner Polyfork Stadium Floodlight Masts (glowing crisp white via .night.json!)
    pfDecor('pf/vietnam-maps/my_dinh_arena/floodlight-mast-4482be', -21.6, 0.4, -15.2, { ry: pi / 4, s: 0.95 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/floodlight-mast-4482be', 21.6, 0.4, -15.2, { ry: -pi / 4, s: 0.95 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/floodlight-mast-4482be', -21.6, 0.4, 15.2, { ry: 3 * pi / 4, s: 0.95 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/floodlight-mast-4482be', 21.6, 0.4, 15.2, { ry: -3 * pi / 4, s: 0.95 }),
    // Polyfork Substitutes' Benches, Scoreboards, Clock Posts, Refreshment Kiosks & Ticket Booths
    ...[-6, 6].flatMap(x => [
      pfDecor('pf/vietnam-maps/my_dinh_arena/substitutes-bench-ea0ef7', x, 0.4, -13.2, { s: 1.3 }),
      pfDecor('pf/vietnam-maps/my_dinh_arena/substitutes-bench-ea0ef7', x, 0.4, 13.2, { ry: pi, s: 1.3 }),
    ]),
    pfDecor('pf/stadium-5db167/match-scoreboard-58f51e', 0, 4.6, -18.6, { s: 1.65 }),
    pfDecor('pf/stadium-5db167/match-scoreboard-58f51e', 0, 4.6, 18.6, { ry: pi, s: 1.65 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/stadium-clock-post-4d1ce8', -19.5, 0.4, -13.6, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/stadium-clock-post-4d1ce8', 19.5, 0.4, -13.6, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/refreshment-kiosk-406f65', -21.8, 0, -9.5, { ry: pi / 2, s: 1.05 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/refreshment-kiosk-406f65', 21.8, 0, -9.5, { ry: -pi / 2, s: 1.05 }),
    pfDecor('pf/stadium-5db167/ticket-booth-d127f8', -21.8, 0, 9.5, { ry: pi / 2, s: 1.05 }),
    pfDecor('pf/stadium-5db167/ticket-booth-d127f8', 21.8, 0, 9.5, { ry: -pi / 2, s: 1.05 }),
    // Polyfork Stadium Perimeter Fence wrapping all 4 edges
    ...Array.from({ length: 12 }, (_, i) => -22 + i * 4).flatMap(x => [
      pfDecor('pf/stadium-5db167/perimeter-wall-run-adc811', x, 0, -18.2, { s: 1.0 }),
      pfDecor('pf/stadium-5db167/perimeter-wall-run-adc811', x, 0, 18.2, { ry: pi, s: 1.0 }),
    ]),
    ...Array.from({ length: 9 }, (_, i) => -16 + i * 4).flatMap(z => [
      pfDecor('pf/stadium-5db167/perimeter-wall-run-adc811', -24.1, 0, z, { ry: pi / 2, s: 1.0 }),
      pfDecor('pf/stadium-5db167/perimeter-wall-run-adc811', 24.1, 0, z, { ry: -pi / 2, s: 1.0 }),
    ]),
    // Exterior Plaza: Team Minibuses, Trees & Glowing Night Hanoi Skyline Towers!
    pfDecor('pf/stadium-5db167/team-minibus-f14295', -34, -0.1, -24, { ry: 0.3, s: 1.05 }),
    pfDecor('pf/stadium-5db167/team-minibus-f14295', 34, -0.1, -24, { ry: -0.3, s: 1.05 }),
    pfDecor('pf/stadium-5db167/team-minibus-f14295', -38, -0.1, 12, { ry: 1.2, s: 1.05 }),
    pfDecor('pf/stadium-5db167/team-minibus-f14295', 38, -0.1, 12, { ry: -1.2, s: 1.05 }),
    ...[-56, -44, -32, -20, -8, 8, 20, 32, 44, 56].map(x =>
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, -0.1, -34, { s: 1.45 })),
    ...[-42, -34, 34, 42].flatMap(x => [-20, -6, 8, 22].map(z =>
      pfDecor('pf/vietnam-maps/shared/tall-pine-tree-ab4108', x, -0.1, z, { s: 1.35 }))),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -54, -0.25, -66, { s: 1.05 }),
    pfDecor('pf/vietnam-maps/landmark_81/art-deco-setback-tower-b3a788', -24, -0.25, -72, { s: 0.85 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', 0, -0.25, -68, { s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/vertical-farm-tower-77d887', 26, -0.25, -70, { s: 1.1 }),
    pfDecor('pf/vietnam-maps/landmark_81/monolith-office-tower-422420', 54, -0.25, -64, { s: 0.9 }),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -68, -0.25, -18, { ry: pi / 2, s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', 68, -0.25, -18, { ry: -pi / 2, s: 1.0 }),
  ],
  layers,
  mechanics: [
    {
      id: 'energy_ball',
      kind: 'score_ball',
      variant: 'ball',
      spawn: [0, 1.0, 0],
      radius: 0.72,
      points: 1,
      goals: [
        { team: 0, pos: [20.5, 1.3, 0], size: [2.2, 2.6, 7.2] },
        { team: 1, pos: [-20.5, 1.3, 0], size: [2.2, 2.6, 7.2] },
      ],
    },
  ],
  theme: {
    sky: '#182844',
    fog: '#243a5e',
    water: null,
    colors: { floor: '#2b8a4b', wall: '#26344a', platform: '#b84a39' },
  },
});
