import { box, pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef, type SeabedDef } from './seabed';
import { points, refuge, terrainBoxes, waveArena } from './wave1-kit';
import { hoiAnTerrain } from './wave1-terrain-data';

const id = 'hoi_an_lantern';
const drops: V3[] = [[-9, 1.8, -3], [9, 1.8, -3], [0, 1.8, -8], [0, 3.5, 0]];
const pi = Math.PI;
const LANTERN_COLORS = ['#ff5a36', '#ffd147', '#ff3d68', '#ff9e2c', '#48d9a8'] as const;

const layers: SceneryLayerDef[] = [
  // Foreground: Radiant rows of glowing Hội An silk lanterns criss-crossing the Old Town street, eaves & riverfront quay!
  ...[-16, -12, -8, -4, 0, 4, 8, 12, 16].flatMap((x, i): SceneryLayerDef[] => [
    { layer: 'foreground', asset: 'proc/lantern-wire-1', primitive: 'lantern_glow', pos: [x, 5.15, -9], size: [0.85, 1.15, 0.85], solid: false, color: LANTERN_COLORS[i % 5], accent: '#3d251e' },
    { layer: 'foreground', asset: 'proc/lantern-wire-2', primitive: 'lantern_glow', pos: [x, 5.15, 2], size: [0.85, 1.15, 0.85], solid: false, color: LANTERN_COLORS[(i + 2) % 5], accent: '#3d251e' },
  ]),
  // Eave lanterns along the north & side shophouses + riverfront quay posts
  ...[-15, -9, -3, 3, 9, 15].map((x, i): SceneryLayerDef => ({
    layer: 'foreground', asset: 'proc/lantern-eave', primitive: 'lantern_glow', pos: [x, 4.6, -13.6], size: [0.75, 1.0, 0.75], solid: false, color: LANTERN_COLORS[(i + 1) % 5], accent: '#3d251e',
  })),
  ...[-16, -8, 8, 16].flatMap((x, i): SceneryLayerDef[] => [
    // Grounded dark-wood quay lantern post rising from wooden dock (y=1.4 -> 4.35)
    { layer: 'foreground', asset: 'proc/lantern-post', primitive: 'cylinder', pos: [x, 2.88, 13.5], size: [0.16, 2.96, 0.16], solid: false, color: '#3d251e' },
    { layer: 'foreground', asset: 'proc/lantern-arm', primitive: 'box', pos: [x, 4.32, 13.85], size: [0.12, 0.12, 0.85], solid: false, color: '#3d251e' },
    { layer: 'foreground', asset: 'proc/lantern-quay', primitive: 'lantern_glow', pos: [x, 3.85, 14.15], size: [0.8, 1.05, 0.8], solid: false, color: LANTERN_COLORS[(i + 3) % 5], accent: '#3d251e' },
  ]),
  // Glowing lanterns framing Chùa Cầu entrance & roof
  { layer: 'foreground', asset: 'proc/lantern-bridge', primitive: 'lantern_glow', pos: [-19.5, 4.8, 15.8], size: [0.95, 1.25, 0.95], solid: false, color: '#ff5a36', accent: '#3d251e' },
  { layer: 'foreground', asset: 'proc/lantern-bridge', primitive: 'lantern_glow', pos: [-25.5, 5.4, 18.2], size: [0.95, 1.25, 0.95], solid: false, color: '#ffd147', accent: '#3d251e' },
  // Glowing floating hoa đăng lotus lanterns drifting across Hoài River!
  ...[
    [-18, 24], [-11, 27], [-5, 25], [2, 28], [7, 24], [14, 26], [20, 23],
    [-22, 16], [-15, 22], [18, 28], [-7, 29], [11, 21],
  ].map(([x, z], i): SceneryLayerDef => ({
    layer: 'foreground', asset: 'proc/hoa-dang', primitive: 'lantern_glow', pos: [x, -0.78, z], size: [0.75, 0.36, 0.75], solid: false, color: i % 2 === 0 ? '#ffd147' : '#ff7b47', accent: '#3d251e',
  })),
  { layer: 'foreground', asset: 'proc/quay-ramp-base', primitive: 'box', pos: [0, 0.35, 17.5], size: [9.5, 1.2, 6.5], solid: false, color: '#a87d52' },

  // Midground: Iconic Chùa Cầu (Polyfork Covered Wooden Bridge) arching over west canal on grounded stone abutments
  { layer: 'midground', asset: 'proc/chua-cau-abut-w', primitive: 'box', pos: [-30, -0.6, 20.5], size: [7, 4.5, 9], ry: 0.35, solid: false, color: '#8f7d67' },
  { layer: 'midground', asset: 'proc/chua-cau-abut-e', primitive: 'box', pos: [-19, -0.6, 16.5], size: [6, 4.5, 9], ry: 0.35, solid: false, color: '#8f7d67' },
  { layer: 'midground', asset: 'pf/vietnam-maps/hoi_an_lantern/covered-wooden-bridge-eaca64', pos: [-24.5, 5.2, 18.5], size: [8.5, 10.5, 22], ry: 0.35 + pi / 2, solid: false },

  // Midground: Grounded ochre-stone Old Town riverbanks extending seamlessly under twilight hills
  { layer: 'midground', asset: 'proc/hoian-bank-n', primitive: 'box', pos: [0, -0.5, -45], size: [170, 3.8, 60], solid: false, color: '#7d6b58' },
  { layer: 'midground', asset: 'proc/hoian-bank-w', primitive: 'box', pos: [-56, -0.5, 4], size: [54, 3.8, 128], solid: false, color: '#7d6b58' },
  { layer: 'midground', asset: 'proc/hoian-bank-e', primitive: 'box', pos: [56, -0.5, 4], size: [54, 3.8, 128], solid: false, color: '#7d6b58' },
  { layer: 'midground', asset: 'proc/hoian-bank-s', primitive: 'box', pos: [0, -0.5, 54], size: [130, 3.8, 30], solid: false, color: '#7d6b58' },
  // Dense double rows of Old Town shophouses enclosing North, West, East, and South across Hoài River
  ...[-44, -33, -22, -11, 0, 11, 22, 33, 44].map((x): SceneryLayerDef => ({
    layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [x, 6.2, -25], size: [11.5, 10.5, 7], solid: false,
  })),
  ...[-38, -24, -10, 4, 18, 32].map((x): SceneryLayerDef => ({
    layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [x, 6.8, -38], size: [12, 11.5, 7.5], solid: false,
  })),
  ...[-36, -24, -12, 0, 12, 24, 36].map((x): SceneryLayerDef => ({
    layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [x, 6.2, 46], size: [11.5, 10.5, 7], ry: pi, solid: false,
  })),
  ...[-16, -4, 8, 20].flatMap((z): SceneryLayerDef[] => [
    { layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [-35, 6.2, z], size: [11.5, 10.5, 7], ry: pi / 2, solid: false },
    { layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [35, 6.2, z], size: [11.5, 10.5, 7], ry: -pi / 2, solid: false },
  ]),
  // Hanging silk lanterns tucked right under the eaves of EVERY surrounding Old Town shophouse (N, W, E, S)
  ...[-44, -33, -22, -11, 0, 11, 22, 33, 44].flatMap((x, i): SceneryLayerDef[] => [
    { layer: 'midground', asset: 'proc/lantern-n-1', primitive: 'lantern_glow', pos: [x - 3.4, 5.2, -22.0], size: [0.85, 1.1, 0.85], solid: false, color: LANTERN_COLORS[i % 5], accent: '#3d251e' },
    { layer: 'midground', asset: 'proc/lantern-n-2', primitive: 'lantern_glow', pos: [x + 3.4, 5.2, -22.0], size: [0.85, 1.1, 0.85], solid: false, color: LANTERN_COLORS[(i + 2) % 5], accent: '#3d251e' },
  ]),
  // 2nd row North shophouses: glowing upper eave lanterns
  ...[-38, -24, -10, 4, 18, 32].map((x, i): SceneryLayerDef => ({
    layer: 'midground', asset: 'proc/lantern-n2', primitive: 'lantern_glow', pos: [x, 6.4, -34.8], size: [0.85, 1.1, 0.85], solid: false, color: LANTERN_COLORS[(i + 1) % 5], accent: '#3d251e',
  })),
  // West & East riverfront shophouses: glowing silk lanterns tucked under every eave + storefront entrance
  ...[-16, -4, 8, 20].flatMap((z, i): SceneryLayerDef[] => [
    { layer: 'midground', asset: 'proc/lantern-w-1', primitive: 'lantern_glow', pos: [-32.0, 5.2, z - 3.2], size: [0.85, 1.1, 0.85], solid: false, color: LANTERN_COLORS[i % 5], accent: '#3d251e' },
    { layer: 'midground', asset: 'proc/lantern-w-2', primitive: 'lantern_glow', pos: [-32.0, 5.2, z + 3.2], size: [0.85, 1.1, 0.85], solid: false, color: LANTERN_COLORS[(i + 3) % 5], accent: '#3d251e' },
    { layer: 'midground', asset: 'proc/lantern-e-1', primitive: 'lantern_glow', pos: [32.0, 5.2, z - 3.2], size: [0.85, 1.1, 0.85], solid: false, color: LANTERN_COLORS[(i + 1) % 5], accent: '#3d251e' },
    { layer: 'midground', asset: 'proc/lantern-e-2', primitive: 'lantern_glow', pos: [32.0, 5.2, z + 3.2], size: [0.85, 1.1, 0.85], solid: false, color: LANTERN_COLORS[(i + 4) % 5], accent: '#3d251e' },
  ]),
  // South bank across Hoài River: glowing lanterns under eaves reflected on water
  ...[-36, -24, -12, 0, 12, 24, 36].map((x, i): SceneryLayerDef => ({
    layer: 'midground', asset: 'proc/lantern-s', primitive: 'lantern_glow', pos: [x, 5.2, 43.0], size: [0.85, 1.1, 0.85], solid: false, color: LANTERN_COLORS[i % 5], accent: '#3d251e',
  })),

  // Background: Smooth undulating twilight Quảng Nam rolling hills (continuous river_terrain, no flat blobs!)
  { layer: 'background', asset: 'proc/hoian-hills-n', primitive: 'river_terrain', pos: [0, 3, -96], size: [210, 26, 86], solid: false, color: '#39405e', accent: '#2c334f' },
  { layer: 'background', asset: 'proc/hoian-hills-w', primitive: 'river_terrain', pos: [-102, 2, 10], size: [80, 20, 170], solid: false, color: '#39405e', accent: '#2c334f' },
  { layer: 'background', asset: 'proc/hoian-hills-e', primitive: 'river_terrain', pos: [102, 2, 10], size: [80, 20, 170], solid: false, color: '#39405e', accent: '#2c334f' },
  { layer: 'background', asset: 'proc/hoian-hills-s', primitive: 'river_terrain', pos: [0, 2, 102], size: [200, 20, 76], solid: false, color: '#3f4666', accent: '#313854' },
];

const seabed: SeabedDef = {
  floorY: -4.5,
  shallowRadius: 24,
  shelfColor: '#9c8c6c',
  deepColor: '#1c344a',
  props: [
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lotus-flower-cluster-bc129a', pos: [-16, -2.0, 26], size: [3.2, 2.2, 3.2], ry: 0.4, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lotus-flower-cluster-bc129a', pos: [16, -2.0, 26], size: [3.4, 2.3, 3.4], ry: -0.7, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lotus-flower-cluster-bc129a', pos: [0, -2.0, 28], size: [3.0, 2.1, 3.0], ry: 1.2, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lily-pad-cluster-457382', pos: [-8, -2.2, 25], size: [3.6, 0.8, 3.6], ry: 0.8, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lily-pad-cluster-457382', pos: [9, -2.2, 24], size: [3.8, 0.8, 3.8], ry: -1.1, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [-22, -3.5, 29], size: [4.0, 2.1, 3.6], ry: 0.5, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [22, -3.5, 29], size: [4.2, 2.2, 3.6], ry: 1.9, solid: false },
  ],
};

export const HOI_AN_LANTERN = waveArena({
  id, name: 'Phố Cổ Hội An', tag: 'Nước lũ · bến thoát luân phiên', half: 29, modes: ['last_stand', 'chaos_lab', 'heist_rush'], sky: 'night', below: 'water',
  ...points(13, 7, 1.4, drops),
  survival: { hazard: 'water', levels: [-1.2, 1.8, 2.85] },
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Phố cổ Hội An & sông Hoài (Quảng Nam)',
    lat0: 15.8771,
    lon0: 108.3261,
    scale: 0.25,
    playableRadius: 29,
  },
  boxes: [
    slab('floor', 0, -3, 40, 26, 1.4, 2),
    slab('dock', 0, 13, 38, 6, 1.4, 1.1),
    slab('dock', -13, 18.4, 8.6, 6.5, 1.4, 1.1), slab('dock', 13, 18.4, 8.6, 6.5, 1.4, 1.1),
    ...terrainBoxes(hoiAnTerrain),
    ...refuge(0, 1.4, 3.1, 8, 6),
    ...Array.from({length:4}, (_,i) => slab('dock', 0, 21.1 + i*.2, 8, .21, -.11*(i+1), .8)),
    slab('dock', 0, 22.42, 8, 1.26, -.44, .8),
    ...[-8.3, 8.3].map(x => box('wall', x, 2.52, -11.3, 4.8, 2.24, 0.5, { c: '#c9883e' })),
    box('wall', 0, 3.6, -16, 40, 4.4, 0.36),
    ...[-19.9, 19.9].map(x => box('wall', x, 3.6, -3, 0.36, 4.4, 26)),
    ...[-13, -6.5, 0, 6.5, 13].map(x => box('wall', x, 5.9, -14.6, 6.5, 0.24, 2.6)),
    ...[-9, 2].map(z => box('block', 0, 5.52, z, 39.8, 0.06, 0.06, { ghost: true, c: '#4d342b' })),
    ...sceneryBoxes(layers),
  ],
  props: [
    ...[-14, -7, 0, 7, 14].flatMap(x => [
      pfDecor('pf/vietnam-maps/hoi_an_lantern/village-shopfront-d3088e', x, 1.4, -15.5, { s: 1.45 }),
      pfDecor('pf/vietnam-maps/hoi_an_lantern/tiled-roof-section-6f1121', x, 5.64, -15.3, { s: 1.75 }),
    ]),
    ...[-1, 1].flatMap(side => [-10, 0, 7].map(z => pfDecor('pf/vietnam-maps/hoi_an_lantern/tiled-roof-section-6f1121', side * 19.2, 5.6, z, { s: 1.75, ry: side * pi / 2 }))),
    ...[-13, 13].map(x => pfDecor('pf/vietnam-maps/hoi_an_lantern/flat-river-boat-6bac37', x + Math.sign(x) * 4.2, -0.9, 17.5, { s: 1.8 })),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', -26, -1.2, 26, { s: 1.6, ry: 0.4 }),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', 26, -1.2, 25, { s: 1.6, ry: -0.5 }),
    pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', -26, 1.4, -16, { s: 1.4, ry: 0.4 }),
    pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', 26, 1.4, -16, { s: 1.4, ry: -0.6 }),
  ],
  layers,
  seabed,
  mechanics: [
    // B02 calibrated: peakY (1.95m) >= lowQuayY (0) + head (1.55m) + 0.35m; holdSec (5s) >= drownSec (2.5s) + 2s; main street y=1.4 >= safeY (1.35)
    { id: 'hoai_flood', kind: 'tide_submerge', baseY: -1.2, peakY: 1.3, safeY: 1.35, periodSec: 20, warnSec: 3, riseSec: 2, holdSec: 6, pushForce: 5, drownSec: 3.5 },
    { id: 'boat_gate', kind: 'escape_gate', gates: [{ pos: [-13, 1.4, 17.4], radius: 2.45, label: 'Bến Tây' }, { pos: [13, 1.4, 17.4], radius: 2.45, label: 'Bến Đông' }], openSec: 8, rotateSec: 12 },
  ],
  theme: { sky: '#2e3357', fog: '#5c495e', water: '#274d6e', colors: { floor: '#c9a165', wall: '#d69c49', dock: '#a3653e' } },
});
