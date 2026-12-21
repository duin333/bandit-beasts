import { box, pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef } from './seabed';
import { ascent, points, waveArena } from './wave1-kit';

const id = 'hanoi_station';
const pi = Math.PI;
const drops: V3[] = [[0, 1.4, 0], [-10, 1.4, -4], [10, 1.4, 4], [0, 1.4, -14]];

const layers: SceneryLayerDef[] = [
  // Foreground: Yellow railway platform safety strips + 4 Railway Portal Gates sealing track exits (players blocked by x=±24.2 wall collider; trains pass freely!)
  { layer: 'foreground', asset: 'proc/safety-n1', primitive: 'box', pos: [0, 0.62, -5.75], size: [43.5, 0.04, 0.28], solid: false, color: '#e6b835' },
  { layer: 'foreground', asset: 'proc/safety-s1', primitive: 'box', pos: [0, 0.62, 5.75], size: [43.5, 0.04, 0.28], solid: false, color: '#e6b835' },
  { layer: 'foreground', asset: 'proc/safety-n2', primitive: 'box', pos: [0, 0.62, -12.25], size: [43.5, 0.04, 0.28], solid: false, color: '#e6b835' },
  { layer: 'foreground', asset: 'proc/safety-s2', primitive: 'box', pos: [0, 0.62, 12.25], size: [43.5, 0.04, 0.28], solid: false, color: '#e6b835' },
  // Red-and-white railway barrier gates & iron gantry arches at all 4 track exits (x = ±24.0, z = ±9)
  ...[-24.0, 24.0].flatMap((gx) => [-9, 9].flatMap((gz): SceneryLayerDef[] => [
    { layer: 'foreground', asset: 'proc/rail-post-l', primitive: 'box', pos: [gx, 2.3, gz - 2.35], size: [0.36, 4.6, 0.36], solid: false, color: '#3b4248' },
    { layer: 'foreground', asset: 'proc/rail-post-r', primitive: 'box', pos: [gx, 2.3, gz + 2.35], size: [0.36, 4.6, 0.36], solid: false, color: '#3b4248' },
    { layer: 'foreground', asset: 'proc/rail-gantry', primitive: 'box', pos: [gx, 4.55, gz], size: [0.38, 0.38, 5.1], solid: false, color: '#3b4248' },
    // Striped red-and-white crossing gate bar at waist height visually marking player boundary
    { layer: 'foreground', asset: 'proc/rail-bar-r1', primitive: 'box', pos: [gx, 1.15, gz - 1.4], size: [0.16, 0.22, 1.5], solid: false, color: '#d9382e' },
    { layer: 'foreground', asset: 'proc/rail-bar-w', primitive: 'box', pos: [gx, 1.15, gz], size: [0.16, 0.22, 1.4], solid: false, color: '#f4f6f8' },
    { layer: 'foreground', asset: 'proc/rail-bar-r2', primitive: 'box', pos: [gx, 1.15, gz + 1.4], size: [0.16, 0.22, 1.5], solid: false, color: '#d9382e' },
  ])),
  // Polyfork Buffer Stops placed far out at the extended railway corridor ends (x = ±76)
  { layer: 'midground', asset: 'pf/vietnam-maps/hanoi_station/buffer-stop-4871fc', pos: [-76, 0.9, -9], size: [4.0, 1.8, 4.0], ry: pi / 2, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/hanoi_station/buffer-stop-4871fc', pos: [76, 0.9, -9], size: [4.0, 1.8, 4.0], ry: -pi / 2, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/hanoi_station/buffer-stop-4871fc', pos: [-76, 0.9, 9], size: [4.0, 1.8, 4.0], ry: pi / 2, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/hanoi_station/buffer-stop-4871fc', pos: [76, 0.9, 9], size: [4.0, 1.8, 4.0], ry: -pi / 2, solid: false },

  // Midground: Iconic Ga Hà Nội French-colonial station headhouse (Polyfork Country Station + Colonial Clock Tower + detailed ochre wings)
  { layer: 'midground', asset: 'pf/vietnam-maps/hanoi_station/country-station-building-2d8f5e', pos: [0, 5.8, -25.5], size: [10, 11.6, 18], ry: pi / 2, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/clock-tower-752081', pos: [0, 7.6, -24.0], size: [6.5, 15.2, 6.5], solid: false },
  { layer: 'midground', asset: 'proc/ga-wing-w', primitive: 'box', pos: [-14.5, 4.2, -25.5], size: [14, 8.4, 6.5], solid: false, color: '#e2c47d' },
  { layer: 'midground', asset: 'proc/ga-wing-e', primitive: 'box', pos: [14.5, 4.2, -25.5], size: [14, 8.4, 6.5], solid: false, color: '#e2c47d' },
  { layer: 'midground', asset: 'proc/ga-cornice-w', primitive: 'box', pos: [-14.5, 4.4, -22.15], size: [14.4, 0.45, 0.35], solid: false, color: '#f2e8cf' },
  { layer: 'midground', asset: 'proc/ga-cornice-e', primitive: 'box', pos: [14.5, 4.4, -22.15], size: [14.4, 0.45, 0.35], solid: false, color: '#f2e8cf' },
  // French-colonial green shuttered windows & arched doorways across both Ga Hà Nội wings
  ...[-19.5, -16.2, -12.8, -9.5, 9.5, 12.8, 16.2, 19.5].flatMap((wx): SceneryLayerDef[] => [
    { layer: 'midground', asset: 'proc/ga-win-hi', primitive: 'box', pos: [wx, 6.3, -22.18], size: [1.6, 2.2, 0.25], solid: false, color: '#395e48' },
    { layer: 'midground', asset: 'proc/ga-win-lo', primitive: 'box', pos: [wx, 2.4, -22.18], size: [1.7, 2.6, 0.25], solid: false, color: '#47362b' },
  ]),
  { layer: 'midground', asset: 'proc/ga-roof-w', primitive: 'box', pos: [-14.5, 8.7, -25.5], size: [15.2, 0.9, 7.6], solid: false, color: '#9c4330' },
  { layer: 'midground', asset: 'proc/ga-roof-e', primitive: 'box', pos: [14.5, 8.7, -25.5], size: [15.2, 0.9, 7.6], solid: false, color: '#9c4330' },
  // Grounded Lê Duẩn Avenue & Hanoi railway corridor ground extending seamlessly under background hills (ZERO void!)
  { layer: 'midground', asset: 'proc/hanoi-urban-ground', primitive: 'box', pos: [0, -1.55, 0], size: [270, 2.8, 270], solid: false, color: '#6b6d68' },
  { layer: 'midground', asset: 'proc/rail-ballast-n', primitive: 'box', pos: [0, -0.1, -9], size: [184, 0.16, 4.6], solid: false, color: '#544e47' },
  { layer: 'midground', asset: 'proc/rail-ballast-s', primitive: 'box', pos: [0, -0.1, 9], size: [184, 0.16, 4.6], solid: false, color: '#544e47' },
  // Dense Hanoi Old Quarter & Train Street shophouses aligned PARALLEL to the railway corridor (|z| >= 22, 100% clear of tracks at z = ±9!)
  ...[-58, -46, -34, 34, 46, 58].map((x): SceneryLayerDef => ({
    layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [x, 5.2, -26], size: [11.5, 10.5, 7], solid: false,
  })),
  ...[-50, -34, -18, 18, 34, 50].map((x): SceneryLayerDef => ({
    layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/three-storey-shophouse-2f6378', pos: [x, 6.4, -44], size: [12, 12.8, 8], solid: false,
  })),
  ...[-58, -46, -34, 34, 46, 58].map((x): SceneryLayerDef => ({
    layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [x, 5.2, 26], size: [11.5, 10.5, 7], ry: pi, solid: false,
  })),

  // Background: Smooth undulating distant Red River & Ba Vì horizon hills cleanly behind Hanoi cityscape
  { layer: 'background', asset: 'proc/hanoi-hills-n', primitive: 'river_terrain', pos: [0, 3.5, -124], size: [260, 22, 86], solid: false, color: '#6b8568', accent: '#536e55' },
  { layer: 'background', asset: 'proc/hanoi-hills-w', primitive: 'river_terrain', pos: [-124, 2.5, 0], size: [84, 18, 220], solid: false, color: '#6b8568', accent: '#536e55' },
  { layer: 'background', asset: 'proc/hanoi-hills-e', primitive: 'river_terrain', pos: [124, 2.5, 0], size: [84, 18, 220], solid: false, color: '#6b8568', accent: '#536e55' },
  { layer: 'background', asset: 'proc/hanoi-hills-s', primitive: 'river_terrain', pos: [0, 2.5, 124], size: [260, 18, 86], solid: false, color: '#6b8568', accent: '#536e55' },
];

export const HANOI_STATION = waveArena({
  id,
  name: 'Ga Hà Nội',
  tag: 'Kiện than · 2 tàu hỏa · cửa ga',
  half: 29,
  modes: ['team_score', 'heist_rush'],
  targetScore: 100,
  enclosed: false,
  sky: 'morning',
  below: 'floor',
  ...points(14, 2, 0.6, drops),
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Ga Hà Nội (Hà Nội)',
    lat0: 21.0245,
    lon0: 105.8412,
    scale: 0.26,
    playableRadius: 30,
  },
  boxes: [
    // Full railbed base at y = 0
    slab('floor', 0, 0, 48, 38, 0, 1.4, { c: '#4d4a47' }),
    // Center island platform (y = 0.6, 44x12m -> clear 10x10m center!)
    slab('platform', 0, 0, 44, 12, 0.6, 0.6, { c: '#d8c5a0' }),
    // North & South concourse platforms (y = 0.6)
    slab('platform', 0, -15.5, 44, 7, 0.6, 0.6, { c: '#d8c5a0' }),
    slab('platform', 0, 15.5, 44, 7, 0.6, 0.6, { c: '#d8c5a0' }),
    // Smooth walkable 2-step stairs across both rail trenches
    ...[-12, 12].flatMap(x => [
      ...ascent(x, -7, 1, 2, 0.6, 3.6, 0.9),
      ...ascent(x, 7, -1, 2, 0.6, 3.6, 0.9),
    ]),
    // Tall invisible 12m perimeter boundary colliders around full 48x38m railway yard
    box('wall', 0, 6.0, -19.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', 0, 6.0, 19.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', -24.2, 6.0, 0, 0.5, 12.0, 38.8, { hidden: true }),
    box('wall', 24.2, 6.0, 0, 0.5, 12.0, 38.8, { hidden: true }),
    // Symmetrical brick concourse pillars (outside center 10x10m, lane >= 3.5m)
    box('wall', -9.5, 2.2, -13.5, 2.4, 3.2, 1.4, { cover: true, c: '#9e4736' }),
    box('wall', 9.5, 2.2, -13.5, 2.4, 3.2, 1.4, { cover: true, c: '#9e4736' }),
    box('wall', -9.5, 2.2, 13.5, 2.4, 3.2, 1.4, { cover: true, c: '#9e4736' }),
    box('wall', 9.5, 2.2, 13.5, 2.4, 3.2, 1.4, { cover: true, c: '#9e4736' }),
    ...sceneryBoxes(layers),
  ],
  props: [
    // Reused Team Vaults at West & East platform deposit hubs
    { a: 'vault', p: [-17.5, 0.6, 0], ry: pi / 2, s: 1.0 },
    { a: 'vault', p: [17.5, 0.6, 0], ry: -pi / 2, s: 1.0 },
    // Extended 152m Polyfork railway tracks stretching far beyond the station into the Hanoi railway corridor!
    ...Array.from({ length: 39 }, (_, i) => -76 + i * 4).flatMap(x => [
      pfDecor('pf/countryside-railway-9b4c57/straight-track-d4cf38', x, 0.02, -9, { ry: pi / 2, s: 1.05 }),
      pfDecor('pf/countryside-railway-9b4c57/straight-track-d4cf38', x, 0.02, 9, { ry: pi / 2, s: 1.05 }),
    ]),
    // Polyfork Platform Canopies sheltering North & South concourses
    ...[-16, -12, 12, 16].flatMap(x => [
      pfDecor('pf/vietnam-maps/hanoi_station/platform-canopy-run-bc2275', x, 0.6, -16.2, { s: 1.05 }),
      pfDecor('pf/vietnam-maps/hanoi_station/platform-canopy-run-bc2275', x, 0.6, 16.2, { ry: pi, s: 1.05 }),
    ]),
    // Station Benches & Luggage Trolleys
    ...[-15, -7, 7, 15].flatMap(x => [
      pfDecor('pf/vietnam-maps/hanoi_station/station-bench-5f56b4', x, 0.6, -4.6, { s: 1.1 }),
      pfDecor('pf/vietnam-maps/hanoi_station/station-bench-5f56b4', x, 0.6, 4.6, { ry: pi, s: 1.1 }),
    ]),
    pfDecor('pf/vietnam-maps/hanoi_station/luggage-trolley-0bb740', -15.5, 0.6, -3.5, { ry: 0.4, s: 1.0 }),
    pfDecor('pf/vietnam-maps/hanoi_station/luggage-trolley-0bb740', 15.5, 0.6, 3.5, { ry: -2.6, s: 1.0 }),
    // Coal deposit wagons, tank wagon, clock posts, lamps, signal boxes & poster boards
    pfDecor('pf/countryside-railway-9b4c57/covered-goods-van-34fce3', -21.2, 0.6, 0, { ry: pi / 2, s: 0.98 }),
    pfDecor('pf/countryside-railway-9b4c57/covered-goods-van-34fce3', 21.2, 0.6, 0, { ry: -pi / 2, s: 0.98 }),
    pfDecor('pf/vietnam-maps/hanoi_station/tank-wagon-d860fa', 18.5, 0.6, -15.8, { ry: -pi / 2, s: 0.85 }),
    pfDecor('pf/countryside-railway-9b4c57/station-clock-post-eaaf63', -11, 0.6, -4.5, { s: 1.15 }),
    pfDecor('pf/countryside-railway-9b4c57/station-clock-post-eaaf63', 11, 0.6, 4.5, { ry: pi, s: 1.15 }),
    ...[-18, -6, 6, 18].flatMap(x => [
      pfDecor('pf/countryside-railway-9b4c57/station-lamp-post-7d14dd', x, 0.6, -17.8, { s: 1.15 }),
      pfDecor('pf/countryside-railway-9b4c57/station-lamp-post-7d14dd', x, 0.6, 17.8, { ry: pi, s: 1.15 }),
    ]),
    pfDecor('pf/countryside-railway-9b4c57/platform-poster-board-271c7a', -14, 0.6, -17.5, { s: 1.1 }),
    pfDecor('pf/countryside-railway-9b4c57/platform-poster-board-271c7a', 14, 0.6, -17.5, { s: 1.1 }),
    pfDecor('pf/countryside-railway-9b4c57/signal-box-f57a2d', -21.2, 0.6, -15.5, { s: 0.95 }),
    pfDecor('pf/countryside-railway-9b4c57/signal-box-f57a2d', 21.2, 0.6, 15.5, { ry: pi, s: 0.95 }),
    // Polyfork French-Colonial Wrought-Iron & Stone-Pillar Fence tightly sealing all platform borders
    ...Array.from({ length: 12 }, (_, i) => -22 + i * 4).flatMap(x => [
      pfDecor('pf/vietnam-maps/shared/wrought-iron-cemetery-fence-f1a113', x, 0.6, -19.0, { s: 1.03 }),
      pfDecor('pf/vietnam-maps/shared/wrought-iron-cemetery-fence-f1a113', x, 0.6, 19.0, { ry: pi, s: 1.03 }),
    ]),
    ...[-17, -13, -4, 0, 4, 13, 17].flatMap(z => [
      pfDecor('pf/vietnam-maps/shared/wrought-iron-cemetery-fence-f1a113', -24.0, 0.6, z, { ry: pi / 2, s: 1.03 }),
      pfDecor('pf/vietnam-maps/shared/wrought-iron-cemetery-fence-f1a113', 24.0, 0.6, z, { ry: -pi / 2, s: 1.03 }),
    ]),
    // Street trees & Hanoi skyline towers seated flush on y=-0.15 urban ground (100% clear of railway corridor z = ±9!)
    ...[-64, -52, -40, -28, 28, 40, 52, 64].flatMap(x => [
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, -0.15, -18.5, { s: 1.35 }),
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, -0.15, 18.5, { s: 1.35 }),
    ]),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -48, -0.15, -66, { s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', 48, -0.15, -66, { s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', 0, -0.15, -70, { s: 0.95 }),
  ],
  layers,
  sweepers: [
    // BOTH full-size 9m Polyfork Steam Locomotives running cleanly through the station portal gates (x = ±24)
    {
      fixed: true,
      a: 'pf/vietnam-maps/hanoi_station/tank-steam-locomotive-314bb1',
      size: [9.0, 4.0, 2.8],
      from: [-30, -9],
      to: [30, -9],
      y: 0.15,
      period: 15,
      phase: 0.18,
      ry: pi / 2,
    },
    {
      fixed: true,
      a: 'pf/vietnam-maps/hanoi_station/tank-steam-locomotive-314bb1',
      size: [9.0, 4.0, 2.8],
      from: [30, 9],
      to: [-30, 9],
      y: 0.15,
      period: 15,
      phase: 0.22,
      ry: -pi / 2,
    },
  ],
  mechanics: [
    {
      id: 'coal_cargo',
      kind: 'score_ball',
      variant: 'coal',
      spawn: [0, 1.4, 0],
      radius: 0.62,
      points: 20,
      goals: [
        { team: 0, pos: [19.8, 1.5, 0], size: [2.6, 2.6, 5.2] },
        { team: 1, pos: [-19.8, 1.5, 0], size: [2.6, 2.6, 5.2] },
      ],
    },
    {
      id: 'station_gate',
      kind: 'escape_gate',
      gates: [
        { pos: [0, 0.6, -15.5], radius: 2.6, label: 'Cổng Bắc' },
        { pos: [0, 0.6, 15.5], radius: 2.6, label: 'Cổng Nam' },
      ],
      openSec: 9,
      rotateSec: 13,
    },
  ],
  theme: {
    sky: '#7fb2de',
    fog: '#c9d7e3',
    water: null,
    colors: { floor: '#4d4a47', wall: '#dfca96', platform: '#d8c5a0' },
  },
});
