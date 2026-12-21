import { box, pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef } from './seabed';
import { points, waveArena } from './wave1-kit';

const id = 'ben_thanh_hall';
const pi = Math.PI;
const drops: V3[] = [[0, 0.8, 0], [-10, 0.8, -8], [10, 0.8, -8], [-10, 0.8, 8], [10, 0.8, 8]];

const layers: SceneryLayerDef[] = [
  // Foreground: Iconic Chợ Bến Thành South Clock Tower & Cream-Ochre Colonial Arched Facade (Polyfork + clean structural wings, 0 Blender overlays)
  { layer: 'foreground', asset: 'pf/vietnam-maps/ben_thanh_hall/clock-tower-752081', pos: [0, 8.5, -21.8], size: [8.0, 17.0, 7.5], solid: false },
  { layer: 'foreground', asset: 'proc/ben-thanh-wing-w', primitive: 'box', pos: [-11.5, 3.6, -21.8], size: [15.5, 7.2, 3.2], solid: false, color: '#e6d29e' },
  { layer: 'foreground', asset: 'proc/ben-thanh-wing-e', primitive: 'box', pos: [11.5, 3.6, -21.8], size: [15.5, 7.2, 3.2], solid: false, color: '#e6d29e' },
  { layer: 'foreground', asset: 'proc/ben-thanh-roof-w', primitive: 'box', pos: [-11.5, 7.6, -21.8], size: [16.2, 1.0, 3.8], solid: false, color: '#b5563c' },
  { layer: 'foreground', asset: 'proc/ben-thanh-roof-e', primitive: 'box', pos: [11.5, 7.6, -21.8], size: [16.2, 1.0, 3.8], solid: false, color: '#b5563c' },
  // Colonial arched window louvers & Polyfork fabric awnings dressing the Ben Thanh market wings
  ...[-16, -11.5, -7, 7, 11.5, 16].map((x): SceneryLayerDef => ({
    layer: 'foreground', asset: 'proc/ben-thanh-louver', primitive: 'box', pos: [x, 4.6, -20.1], size: [2.2, 2.8, 0.3], solid: false, color: '#6e523a',
  })),
  ...[-15, -9, 9, 15].map((x): SceneryLayerDef => ({
    layer: 'foreground', asset: 'pf/vietnam-maps/ben_thanh_hall/fabric-awning-4d6acc', pos: [x, 2.2, -19.8], size: [4.2, 2.0, 1.8], solid: false,
  })),

  // Midground: Grounded Saigon District 1 asphalt boulevard & Quách Thị Trang roundabout (y=-0.9m below playable floor)
  { layer: 'midground', asset: 'proc/saigon-asphalt', primitive: 'box', pos: [0, -1.0, 0], size: [175, 1.2, 175], solid: false, color: '#586068' },
  { layer: 'midground', asset: 'proc/roundabout-plaza', primitive: 'cylinder', pos: [0, -0.32, 34], size: [20, 0.35, 20], solid: false, color: '#97a38c' },
  // Polyfork Wide & 3-Storey Saigon Shophouses framing all 4 sides of Quách Thị Trang Square
  ...[-54, -40, -26, 26, 40, 54].map((x): SceneryLayerDef => ({
    layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/wide-shophouse-089f20', pos: [x, 5.2, -38], size: [12, 11.2, 7], solid: false,
  })),
  ...[-42, -26, -10, 10, 26, 42].map((x): SceneryLayerDef => ({
    layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/three-storey-shophouse-2f6378', pos: [x, 5.8, 52], size: [8.5, 12.4, 8], ry: pi, solid: false,
  })),
  ...[-22, -6, 10, 26].flatMap((z): SceneryLayerDef[] => [
    { layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/three-storey-shophouse-2f6378', pos: [-38, 5.8, z], size: [8.5, 12.4, 8], ry: pi / 2, solid: false },
    { layer: 'midground', asset: 'pf/vietnam-maps/ben_thanh_hall/three-storey-shophouse-2f6378', pos: [38, 5.8, z], size: [8.5, 12.4, 8], ry: -pi / 2, solid: false },
  ]),

  // Background: Saigon District 1 high-rise skyline ring (zero empty void!)
  { layer: 'background', asset: 'pf/vietnam-maps/landmark_81/office-tower-1538cc', pos: [-56, 15, -58], size: [12, 34, 12], solid: false },
  { layer: 'background', asset: 'pf/vietnam-maps/landmark_81/art-deco-setback-tower-b3a788', pos: [-26, 17, -64], size: [14, 38, 14], solid: false },
  { layer: 'background', asset: 'pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', pos: [2, 18, -68], size: [14, 40, 14], solid: false },
  { layer: 'background', asset: 'pf/vietnam-maps/landmark_81/vertical-farm-tower-77d887', pos: [30, 16, -62], size: [13, 36, 13], solid: false },
  { layer: 'background', asset: 'pf/vietnam-maps/landmark_81/monolith-office-tower-422420', pos: [58, 15, -56], size: [12, 34, 12], solid: false },
  { layer: 'background', asset: 'pf/vietnam-maps/landmark_81/office-tower-1538cc', pos: [-64, 14, -8], size: [12, 32, 12], ry: pi / 2, solid: false },
  { layer: 'background', asset: 'pf/vietnam-maps/landmark_81/monolith-office-tower-422420', pos: [64, 14, -8], size: [12, 32, 12], ry: -pi / 2, solid: false },
];

export const BEN_THANH_HALL = waveArena({
  id,
  name: 'Chợ Bến Thành',
  tag: '4 cổng luân phiên · sạp chợ 3 trục',
  half: 29,
  modes: ['heist_rush', 'team_score'],
  targetScore: 100,
  enclosed: false,
  sky: 'day',
  below: 'floor',
  ...points(13, 12, 0, drops),
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Chợ Bến Thành (TP.HCM)',
    lat0: 10.7725,
    lon0: 106.698,
    scale: 0.3,
    playableRadius: 29,
  },
  boxes: [
    slab('floor', 0, 0, 46, 42, 0, 1.4, { c: '#d8c7a8' }),
    box('wall', 0, 6.0, -21.2, 46.6, 12.0, 0.5, { hidden: true }),
    box('wall', 0, 6.0, 21.2, 46.6, 12.0, 0.5, { hidden: true }),
    box('wall', -23.2, 6.0, 0, 0.5, 12.0, 42.8, { hidden: true }),
    box('wall', 23.2, 6.0, 0, 0.5, 12.0, 42.8, { hidden: true }),
    box('wall', -10.5, 1.2, -7.5, 3.6, 2.4, 2.2, { cover: true, hidden: true }),
    box('wall', 10.5, 1.2, -7.5, 3.6, 2.4, 2.2, { cover: true, hidden: true }),
    box('wall', -10.5, 1.2, 7.5, 3.6, 2.4, 2.2, { cover: true, hidden: true }),
    box('wall', 10.5, 1.2, 7.5, 3.6, 2.4, 2.2, { cover: true, hidden: true }),
    box('wall', 0, 1.2, -11.5, 3.8, 2.4, 2.0, { cover: true, hidden: true }),
    box('wall', 0, 1.2, 11.5, 3.8, 2.4, 2.0, { cover: true, hidden: true }),
    ...sceneryBoxes(layers),
  ],
  props: [
    { a: 'vault', p: [-17.5, 0, -15.5], ry: pi / 4, s: 0.95 },
    { a: 'vault', p: [17.5, 0, -15.5], ry: -pi / 4, s: 0.95 },
    { a: 'vault', p: [-17.5, 0, 15.5], ry: 3 * pi / 4, s: 0.95 },
    { a: 'vault', p: [17.5, 0, 15.5], ry: -3 * pi / 4, s: 0.95 },
    pfDecor('pf/vietnam-maps/ben_thanh_hall/town-welcome-arch-d2af7d', -21.5, 0, 0, { ry: pi / 2, s: 0.95 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/town-welcome-arch-d2af7d', 21.5, 0, 0, { ry: -pi / 2, s: 0.95 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', -10.5, 0, -7.5, { s: 0.96 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', 10.5, 0, -7.5, { s: 0.96 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', -10.5, 0, 7.5, { ry: pi, s: 0.96 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', 10.5, 0, 7.5, { ry: pi, s: 0.96 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', 0, 0, -11.5, { s: 0.98 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', 0, 0, 11.5, { ry: pi, s: 0.98 }),
    ...[-14, -7, 7, 14].flatMap(z => [
      pfDecor('pf/japanese-suburban-city-street-baa482/ramen-yatai-stall-53974b', -21.2, 0, z, { ry: pi / 2, s: 1.05 }),
      pfDecor('pf/japanese-suburban-city-street-baa482/ramen-yatai-stall-53974b', 21.2, 0, z, { ry: -pi / 2, s: 1.05 }),
    ]),
    ...[[-10.5, -5.5], [10.5, -5.5], [-10.5, 5.5], [10.5, 5.5], [0, -9.6], [0, 9.6]].flatMap(([x, z]) => [
      pfDecor('pf/vietnam-maps/cai_rang_market/basket-of-produce-7420cf', x - 0.9, 0, z, { s: 1.35 }),
      pfDecor('pf/vietnam-maps/ben_thanh_hall/wooden-barrel-6afab0', x + 1.0, 0, z, { s: 1.1 }),
      pfDecor('pf/vietnam-maps/ben_thanh_hall/fish-crate-3c3f7b', x, 0, z + Math.sign(z) * -0.4, { s: 1.5 }),
    ]),
    ...Array.from({ length: 12 }, (_, i) => -22 + i * 4).flatMap(x => [
      pfDecor('pf/vietnam-maps/shared/area-railing-a771da', x, 0, -21.0, { s: 1.05 }),
      pfDecor('pf/vietnam-maps/shared/area-railing-a771da', x, 0, 21.0, { ry: pi, s: 1.05 }),
    ]),
    ...Array.from({ length: 11 }, (_, i) => -20 + i * 4).flatMap(z => [
      pfDecor('pf/vietnam-maps/shared/area-railing-a771da', -23.0, 0, z, { ry: pi / 2, s: 1.05 }),
      pfDecor('pf/vietnam-maps/shared/area-railing-a771da', 23.0, 0, z, { ry: -pi / 2, s: 1.05 }),
    ]),
    ...[-28, 28].flatMap(x => [-18, -6, 6, 18].map(z => pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, -0.35, z, { s: 1.35 }))),
    ...[-42, -20, 20, 42].map(x => pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, -0.35, -30, { s: 1.4 })),
  ],
  layers,
  mechanics: [
    {
      id: 'ben_thanh_gates',
      kind: 'escape_gate',
      gates: [
        { pos: [19.8, 0, 0], radius: 2.5, label: 'Cửa Đông' },
        { pos: [0, 0, 17.2], radius: 2.5, label: 'Cửa Nam' },
        { pos: [-19.8, 0, 0], radius: 2.5, label: 'Cửa Tây' },
        { pos: [0, 0, -17.2], radius: 2.5, label: 'Cửa Bắc' },
      ],
      openSec: 8,
      rotateSec: 11,
    },
    {
      id: 'market_cargo',
      kind: 'score_ball',
      variant: 'coal',
      spawn: [0, 0.9, 0],
      radius: 0.62,
      points: 20,
      goals: [
        { team: 0, pos: [19.5, 1.0, 0], size: [2.4, 2.4, 4.8] },
        { team: 1, pos: [-19.5, 1.0, 0], size: [2.4, 2.4, 4.8] },
      ],
    },
  ],
  theme: {
    sky: '#7dc7f2',
    fog: '#d8e9f5',
    water: null,
    colors: { floor: '#d8c7a8', wall: '#c7a474', platform: '#8f6b47' },
  },
});
