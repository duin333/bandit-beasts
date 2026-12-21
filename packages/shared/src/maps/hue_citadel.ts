import { box, pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef, type SeabedDef } from './seabed';
import { ascent, points, waveArena } from './wave1-kit';

const id = 'hue_citadel';
const pi = Math.PI;
const drops: V3[] = [[0, 1.2, 0], [-10, 0.8, -8], [10, 0.8, -8], [-10, 0.8, 8], [10, 0.8, 8]];

const layers: SceneryLayerDef[] = [
  // Foreground: 2 Polyfork Cửu Vị Thần Công Imperial Cannons + 2 Trung Đạo Arched Stone Bridges crossing Hồ Thái Dịch lotus moat!
  { layer: 'foreground', asset: 'pf/vietnam-maps/hue_citadel/deck-cannon-17849e', pos: [-20.8, 1.15, 0], size: [2.4, 2.3, 4.8], ry: pi / 2, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/hue_citadel/deck-cannon-17849e', pos: [20.8, 1.15, 0], size: [2.4, 2.3, 4.8], ry: -pi / 2, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/hue_citadel/arched-stone-bridge-9474cf', pos: [0, 0.7, 25.2], size: [12.5, 5.0, 5.2], ry: pi / 2, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/hue_citadel/arched-stone-bridge-9474cf', pos: [0, 0.7, -25.2], size: [12.5, 5.0, 5.2], ry: pi / 2, solid: false },

  // Midground: Grounded Hue imperial parkland banks framing Hồ Thái Dịch lotus moat (extending seamlessly under Ngự Bình hills!)
  { layer: 'midground', asset: 'proc/hue-bank-n', primitive: 'box', pos: [0, -2.3, -62], size: [220, 4.0, 62], solid: false, color: '#5c7c46' },
  { layer: 'midground', asset: 'proc/hue-bank-w', primitive: 'box', pos: [-66, -2.3, 2], size: [62, 4.0, 184], solid: false, color: '#5c7c46' },
  { layer: 'midground', asset: 'proc/hue-bank-e', primitive: 'box', pos: [66, -2.3, 2], size: [62, 4.0, 184], solid: false, color: '#5c7c46' },
  { layer: 'midground', asset: 'proc/hue-bank-s', primitive: 'box', pos: [0, -2.3, 62], size: [220, 4.0, 62], solid: false, color: '#5c7c46' },

  // Iconic Kỳ Đài (Hue Flag Tower) rising on the North-West imperial bastion with golden-star red Vietnam flag!
  { layer: 'midground', asset: 'proc/ky-dai-tier1', primitive: 'box', pos: [-38, 1.8, -42], size: [12, 4.2, 12], solid: false, color: '#8f8474' },
  { layer: 'midground', asset: 'proc/ky-dai-tier2', primitive: 'box', pos: [-38, 4.9, -42], size: [8.4, 2.6, 8.4], solid: false, color: '#9e9280' },
  { layer: 'midground', asset: 'proc/ky-dai-pole', primitive: 'cylinder', pos: [-38, 12.6, -42], size: [0.32, 14.0, 0.32], solid: false, color: '#e6e8eb' },
  { layer: 'midground', asset: 'proc/ky-dai-flag', primitive: 'box', pos: [-35.6, 17.6, -42], size: [4.6, 2.8, 0.14], solid: false, color: '#da251d' },
  { layer: 'midground', asset: 'proc/ky-dai-star', primitive: 'box', pos: [-35.6, 17.6, -42], size: [0.95, 0.95, 0.2], solid: false, color: '#ffcd00' },

  // Dense Imperial Palace Pavilions, Pagodas & Royal Gardens surrounding the lotus moat
  { layer: 'midground', asset: 'pf/vietnam-maps/fansipan_peak/chinese-octagonal-pagoda-e8d7aa', pos: [38, 6.2, -42], size: [10, 13.0, 10], solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', pos: [-16, 4.6, -42], size: [14, 9.8, 10], solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', pos: [16, 4.6, -42], size: [14, 9.8, 10], solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', pos: [-46, 4.6, -16], size: [13, 9.5, 10], ry: pi / 2, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', pos: [46, 4.6, -16], size: [13, 9.5, 10], ry: -pi / 2, solid: false },

  // Background: Smooth undulating Ngự Bình mountain range framing the golden Huế horizon (ZERO gaps!)
  { layer: 'background', asset: 'proc/ngu-binh-n', primitive: 'river_terrain', pos: [0, 5.0, -112], size: [260, 26, 94], solid: false, color: '#4c7044', accent: '#395736' },
  { layer: 'background', asset: 'proc/ngu-binh-w', primitive: 'river_terrain', pos: [-116, 3.5, 0], size: [88, 20, 220], solid: false, color: '#4c7044', accent: '#395736' },
  { layer: 'background', asset: 'proc/ngu-binh-e', primitive: 'river_terrain', pos: [116, 3.5, 0], size: [88, 20, 220], solid: false, color: '#4c7044', accent: '#395736' },
  { layer: 'background', asset: 'proc/ngu-binh-s', primitive: 'river_terrain', pos: [0, 3.0, 114], size: [240, 18, 86], solid: false, color: '#527549', accent: '#3f5d3b' },
];

const seabed: SeabedDef = {
  floorY: -4.6,
  shallowRadius: 28,
  shelfColor: '#ad986e',
  deepColor: '#214d4c',
  props: [
    // Hồ Thái Dịch & Hào Sen lotus moat ecosystem (Polyfork lotus flowers, lily pads, reeds & imperial stone boulders)
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lotus-flower-cluster-bc129a', pos: [-16, -2.0, 25], size: [3.6, 2.3, 3.6], ry: 0.4, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lotus-flower-cluster-bc129a', pos: [16, -2.0, 25], size: [3.8, 2.4, 3.8], ry: -0.7, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lotus-flower-cluster-bc129a', pos: [-16, -2.0, -25], size: [3.5, 2.2, 3.5], ry: 1.2, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lotus-flower-cluster-bc129a', pos: [16, -2.0, -25], size: [3.6, 2.3, 3.6], ry: -1.1, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lotus-flower-cluster-bc129a', pos: [-29, -2.0, 8], size: [3.4, 2.2, 3.4], ry: 0.8, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lotus-flower-cluster-bc129a', pos: [29, -2.0, -8], size: [3.4, 2.2, 3.4], ry: -0.5, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lily-pad-cluster-457382', pos: [-9, -2.2, 26], size: [4.0, 0.8, 4.0], ry: 0.5, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lily-pad-cluster-457382', pos: [9, -2.2, 26], size: [4.0, 0.8, 4.0], ry: -0.8, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/reed-bed-bbbefb', pos: [-30, -2.4, -12], size: [4.2, 1.3, 2.4], ry: 0.4, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/reed-bed-bbbefb', pos: [30, -2.4, 12], size: [4.2, 1.3, 2.4], ry: -0.4, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [-22, -3.6, 28], size: [4.0, 2.0, 3.4], ry: 0.6, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [22, -3.6, 28], size: [4.2, 2.1, 3.6], ry: 1.7, solid: false },
  ],
};

export const HUE_CITADEL = waveArena({
  id,
  name: 'Cố Đô Huế',
  tag: 'Cầu lửa thần công · cổng Ngọ Môn',
  half: 29,
  modes: ['team_score', 'heist_rush'],
  targetScore: 100,
  enclosed: false,
  sky: 'morning',
  below: 'water',
  ...points(13, 11, 0, drops),
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Ngọ Môn — Kinh thành Huế',
    lat0: 16.4674,
    lon0: 107.5786,
    scale: 0.22,
    playableRadius: 32,
  },
  boxes: [
    // Imperial Thanh-stone courtyard Sân Đại Triều Nghi (48x38m) surrounded by Hồ Thái Dịch lotus moat
    slab('floor', 0, 0, 48, 38, 0, 1.4, { c: '#cbb796' }),
    // Central raised ceremonial dais (10x10m, y = 0.4m, 1-step smooth stairs on E/W)
    slab('platform', 0, 0, 10, 10, 0.4, 0.4, { c: '#d4b06a' }),
    ...ascent(-6, 0, 1, 1, 0.4, 5.0, 1.0),
    ...ascent(6, 0, -1, 1, 0.4, 5.0, 1.0),
    // Tall invisible 12m perimeter boundary colliders around 48x38m imperial courtyard
    box('wall', 0, 6.0, -19.2, 48.6, 12.0, 0.6, { hidden: true }),
    box('wall', 0, 6.0, 19.2, 48.6, 12.0, 0.6, { hidden: true }),
    box('wall', -24.2, 6.0, 0, 0.6, 12.0, 38.8, { hidden: true }),
    box('wall', 24.2, 6.0, 0, 0.6, 12.0, 38.8, { hidden: true }),
    // Symmetrical Coiled Dragon Pillar cover colliders
    box('wall', -11, 2.4, -8.5, 2.0, 4.8, 2.0, { cover: true, hidden: true }),
    box('wall', 11, 2.4, -8.5, 2.0, 4.8, 2.0, { cover: true, hidden: true }),
    box('wall', -11, 2.4, 8.5, 2.0, 4.8, 2.0, { cover: true, hidden: true }),
    box('wall', 11, 2.4, 8.5, 2.0, 4.8, 2.0, { cover: true, hidden: true }),
    ...sceneryBoxes(layers),
  ],
  props: [
    // Polyfork Ngọ Môn Imperial City Gate at North focal axis (facing courtyard)
    pfDecor('pf/vietnam-maps/hue_citadel/city-gate-77d012', 0, 0, -18.2, { s: 1.15 }),
    // Polyfork Wall Corner Towers at all 4 imperial bastion corners
    pfDecor('pf/vietnam-maps/hue_citadel/wall-corner-tower-524c61', -21.8, 0, -16.8, { s: 0.95 }),
    pfDecor('pf/vietnam-maps/hue_citadel/wall-corner-tower-524c61', 21.8, 0, -16.8, { ry: -pi / 2, s: 0.95 }),
    pfDecor('pf/vietnam-maps/hue_citadel/wall-corner-tower-524c61', -21.8, 0, 16.8, { ry: pi / 2, s: 0.95 }),
    pfDecor('pf/vietnam-maps/hue_citadel/wall-corner-tower-524c61', 21.8, 0, 16.8, { ry: pi, s: 0.95 }),
    // 4 Polyfork Coiled Dragon Pillars serving as ornate imperial cover columns
    pfDecor('pf/vietnam-maps/hue_citadel/coiled-dragon-pillar-7d526a', -11, 0, -8.5, { s: 0.72 }),
    pfDecor('pf/vietnam-maps/hue_citadel/coiled-dragon-pillar-7d526a', 11, 0, -8.5, { s: 0.72 }),
    pfDecor('pf/vietnam-maps/hue_citadel/coiled-dragon-pillar-7d526a', -11, 0, 8.5, { ry: pi, s: 0.72 }),
    pfDecor('pf/vietnam-maps/hue_citadel/coiled-dragon-pillar-7d526a', 11, 0, 8.5, { ry: pi, s: 0.72 }),
    // Imperial Que Pillar Towers, Điện Thái Hòa Pavilion Wings & Bell Towers
    pfDecor('pf/vietnam-maps/hue_citadel/que-pillar-tower-40d7f3', -12.5, 0, -17.5, { s: 0.95 }),
    pfDecor('pf/vietnam-maps/hue_citadel/que-pillar-tower-40d7f3', 12.5, 0, -17.5, { s: 0.95 }),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', -22.2, 0, -7.2, { ry: pi / 2, s: 0.78 }),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', 22.2, 0, -7.2, { ry: -pi / 2, s: 0.78 }),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', -22.2, 0, 7.2, { ry: pi / 2, s: 0.78 }),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', 22.2, 0, 7.2, { ry: -pi / 2, s: 0.78 }),
    pfDecor('pf/vietnam-maps/shared/temple-bell-tower-745387', -32, -0.3, -34, { s: 1.25 }),
    pfDecor('pf/vietnam-maps/shared/temple-bell-tower-745387', 32, -0.3, -34, { s: 1.25 }),
    // Reused Team Vaults
    { a: 'vault', p: [-17.5, 0, -13.5], ry: pi / 4, s: 0.95 },
    { a: 'vault', p: [17.5, 0, -13.5], ry: -pi / 4, s: 0.95 },
    // Polyfork Imperial Ochre Citadel Wall sealing all 4 courtyard edges
    ...Array.from({ length: 21 }, (_, i) => -21.0 + i * 2.1).flatMap(x => [
      pfDecor('pf/vietnam-maps/hue_citadel/city-wall-run-1f4c31', x, -1.75, -19.2, { ry: pi, s: 0.55 }),
      pfDecor('pf/vietnam-maps/hue_citadel/city-wall-run-1f4c31', x, -1.75, 19.2, { s: 0.55 }),
    ]),
    ...Array.from({ length: 15 }, (_, i) => -14.7 + i * 2.1).flatMap(z => [
      pfDecor('pf/vietnam-maps/hue_citadel/city-wall-run-1f4c31', -24.2, -1.75, z, { ry: -pi / 2, s: 0.55 }),
      pfDecor('pf/vietnam-maps/hue_citadel/city-wall-run-1f4c31', 24.2, -1.75, z, { ry: pi / 2, s: 0.55 }),
    ]),
    // Imperial Stone Lanterns, Andon Floor Lanterns & Royal Hue Gardens seated flush at y=-0.3 on moat banks
    ...[-15, 15].flatMap(x => [-12, 12].map(z => pfDecor('pf/vietnam-maps/shared/stone-lantern-d56d0a', x, 0, z, { s: 1.35 }))),
    ...[-4.6, 4.6].flatMap(x => [-4.6, 4.6].map(z => pfDecor('pf/vietnam-maps/hue_citadel/andon-floor-lantern-b1b7ea', x, 0.4, z, { s: 1.2 }))),
    ...[-56, -44, -30, -18, 18, 30, 44, 56].map(x =>
      pfDecor('pf/vietnam-maps/shared/tall-pine-tree-ab4108', x, -0.3, -36, { s: 1.65 })),
    ...[-50, -34, -22, 22, 34, 50].map(x =>
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, -0.3, -48, { s: 1.6 })),
    ...[-46, -38, 38, 46].flatMap(x => [-24, -10, 4, 18].map(z =>
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, -0.3, z, { s: 1.45 }))),
    pfDecor('pf/vietnam-maps/shared/machiya-townhouse-8ef64e', -46, -0.3, 12, { ry: pi / 2, s: 1.35 }),
    pfDecor('pf/vietnam-maps/shared/machiya-townhouse-8ef64e', 46, -0.3, 12, { ry: -pi / 2, s: 1.35 }),
  ],
  layers,
  seabed,
  mechanics: [
    {
      id: 'imperial_fireball',
      kind: 'score_ball',
      variant: 'fireball',
      spawn: [0, 1.2, 0],
      radius: 0.65,
      points: 25,
      goals: [
        { team: 0, pos: [19.2, 1.2, 0], size: [2.6, 2.4, 5.0] },
        { team: 1, pos: [-19.2, 1.2, 0], size: [2.6, 2.4, 5.0] },
      ],
    },
    {
      id: 'imperial_gate',
      kind: 'escape_gate',
      gates: [
        { pos: [0, 0, -15.5], radius: 2.6, label: 'Cổng Hòa Bình' },
        { pos: [0, 0, 15.5], radius: 2.6, label: 'Cổng Ngọ Môn' },
      ],
      openSec: 9,
      rotateSec: 13,
    },
  ],
  theme: {
    sky: '#e8b36b',
    fog: '#dec194',
    water: '#2e6f73',
    colors: { floor: '#cbb796', wall: '#8c2d23', platform: '#d4b06a' },
  },
});
