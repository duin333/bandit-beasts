import { box, pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef, type SeabedDef } from './seabed';
import { ascent, points, waveArena } from './wave1-kit';

const id = 'ben_tre_factory';
const pi = Math.PI;
const drops: V3[] = [[0, 0.8, 0], [-10, 0.8, -8], [10, 0.8, 8], [-10, 0.8, 8], [10, 0.8, -8]];

const layers: SceneryLayerDef[] = [
  // Foreground: River pier timber pilings grounding the factory dock into Hàm Luông river
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/pier-deck-section-7047d7', pos: [0, -0.6, 20.5], size: [8, 2.4, 4.2], ry: pi, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/pier-deck-section-7047d7', pos: [0, -0.6, -20.5], size: [8, 2.4, 4.2], solid: false },

  // Midground: Level Bến Tre earthen riverbanks extending seamlessly under the rolling hills (ZERO water gap, ZERO clipping!)
  { layer: 'midground', asset: 'proc/bentre-bank-n', primitive: 'box', pos: [0, -2.25, -56], size: [210, 4.0, 62], solid: false, color: '#618248' },
  { layer: 'midground', asset: 'proc/bentre-bank-w', primitive: 'box', pos: [-64, -2.25, 4], size: [60, 4.0, 175], solid: false, color: '#618248' },
  { layer: 'midground', asset: 'proc/bentre-bank-e', primitive: 'box', pos: [64, -2.25, 4], size: [60, 4.0, 175], solid: false, color: '#618248' },

  // DENSE riverside industrial village seated flush at y=-0.25 on level banks
  { layer: 'midground', asset: 'pf/vietnam-maps/ben_tre_factory/brick-depot-warehouse-3dd642', pos: [-26, 4.25, -34], size: [15, 9.0, 10], solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/ben_tre_factory/brick-depot-warehouse-3dd642', pos: [26, 4.25, -34], size: [15, 9.0, 10], solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/ben_tre_factory/brick-depot-warehouse-3dd642', pos: [-46, 4.0, -35], size: [14, 8.5, 9.5], ry: 0.15, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/ben_tre_factory/brick-depot-warehouse-3dd642', pos: [46, 4.0, -35], size: [14, 8.5, 9.5], ry: -0.15, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/shared/dock-warehouse-bf0967', pos: [-10, 3.15, -35], size: [8.5, 6.8, 10], solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/shared/dock-warehouse-bf0967', pos: [10, 3.15, -35], size: [8.5, 6.8, 10], solid: false },
  ...[-22, -8, 6, 20].flatMap((z, i): SceneryLayerDef[] => [
    {
      layer: 'midground',
      asset: i % 2 === 0 ? 'pf/vietnam-maps/shared/dock-warehouse-bf0967' : 'pf/vietnam-maps/shared/minka-farmhouse-680475',
      pos: [-44 - (i % 2) * 3, i % 2 === 0 ? 3.15 : 3.55, z],
      size: i % 2 === 0 ? [8.5, 6.8, 10] : [9.5, 7.6, 8.5],
      ry: pi / 2,
      solid: false,
    },
    {
      layer: 'midground',
      asset: i % 2 === 1 ? 'pf/vietnam-maps/shared/dock-warehouse-bf0967' : 'pf/vietnam-maps/shared/minka-farmhouse-680475',
      pos: [44 + (i % 2) * 3, i % 2 === 1 ? 3.15 : 3.55, z],
      size: i % 2 === 1 ? [8.5, 6.8, 10] : [9.5, 7.6, 8.5],
      ry: -pi / 2,
      solid: false,
    },
  ]),

  // Background: Continuous undulating Mekong delta rolling hills placed cleanly BEHIND the riverside village
  { layer: 'background', asset: 'proc/bentre-hills-n', primitive: 'river_terrain', pos: [0, 4.0, -104], size: [260, 22, 94], solid: false, color: '#456d3b', accent: '#34572f' },
  { layer: 'background', asset: 'proc/bentre-hills-w', primitive: 'river_terrain', pos: [-110, 3, 0], size: [88, 18, 220], solid: false, color: '#456d3b', accent: '#34572f' },
  { layer: 'background', asset: 'proc/bentre-hills-e', primitive: 'river_terrain', pos: [110, 3, 0], size: [88, 18, 220], solid: false, color: '#456d3b', accent: '#34572f' },
  { layer: 'background', asset: 'proc/bentre-hills-s', primitive: 'river_terrain', pos: [0, 2, 114], size: [230, 16, 80], solid: false, color: '#4b7340', accent: '#395d34' },
];

const seabed: SeabedDef = {
  floorY: -4.8,
  shallowRadius: 26,
  shelfColor: '#b8a074',
  deepColor: '#214d4a',
  props: [
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lily-pad-cluster-457382', pos: [-16, -2.3, 25], size: [4.2, 0.9, 4.2], ry: 0.4, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lily-pad-cluster-457382', pos: [16, -2.3, 25], size: [4.4, 0.9, 4.4], ry: -0.7, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/reed-bed-bbbefb', pos: [-30, -2.4, 16], size: [4.5, 1.3, 2.6], ry: 0.6, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/reed-bed-bbbefb', pos: [30, -2.4, 16], size: [4.5, 1.3, 2.6], ry: -0.6, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [-12, -3.6, 29], size: [4.2, 2.2, 3.6], ry: 0.5, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [14, -3.6, 29], size: [4.4, 2.3, 3.8], ry: 1.8, solid: false },
    { layer: 'seabed', asset: 'proc/coconut-husk-rock', primitive: 'rock', pos: [0, -3.5, 26], size: [3.2, 1.6, 2.8], ry: 1.1, solid: false, color: '#6b533b' },
  ],
};

export const BEN_TRE_FACTORY = waveArena({
  id,
  name: 'Xưởng Kẹo Dừa Bến Tre',
  tag: 'Kẹo dừa · băng chuyền 2 tầng · bến sông',
  half: 29,
  modes: ['team_score', 'heist_rush'],
  targetScore: 100,
  enclosed: false,
  sky: 'day',
  below: 'water',
  ...points(13, 12, 0, drops),
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Xưởng kẹo dừa sông Hàm Luông (Bến Tre)',
    lat0: 10.2333,
    lon0: 106.3756,
    scale: 0.24,
    playableRadius: 30,
  },
  boxes: [
    slab('dock', 0, 0, 48, 38, 0, 1.4, { c: '#d6be96' }),
    slab('platform', 0, -15.5, 24, 6, 2.0, 0.4, { c: '#8d6e4e' }),
    slab('platform', 0, 15.5, 24, 6, 2.0, 0.4, { c: '#8d6e4e' }),
    ...ascent(-17, -15.5, 1, 5, 2.0, 3.6, 1.0),
    ...ascent(17, -15.5, -1, 5, 2.0, 3.6, 1.0),
    ...ascent(-17, 15.5, 1, 5, 2.0, 3.6, 1.0),
    ...ascent(17, 15.5, -1, 5, 2.0, 3.6, 1.0),
    box('wall', 0, 6.0, -19.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', 0, 6.0, 19.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', -24.2, 6.0, 0, 0.5, 12.0, 38.8, { hidden: true }),
    box('wall', 24.2, 6.0, 0, 0.5, 12.0, 38.8, { hidden: true }),
    box('wall', -11, 1.1, -6.5, 3.0, 2.2, 1.6, { cover: true, c: '#9e6238' }),
    box('wall', 11, 1.1, -6.5, 3.0, 2.2, 1.6, { cover: true, c: '#9e6238' }),
    box('wall', -11, 1.1, 6.5, 3.0, 2.2, 1.6, { cover: true, c: '#9e6238' }),
    box('wall', 11, 1.1, 6.5, 3.0, 2.2, 1.6, { cover: true, c: '#9e6238' }),
    ...sceneryBoxes(layers),
  ],
  zones: [
    { k: 'push', c: [0, -8.5], size: [22, 3.0], y: [-0.3, 0.6], v: [5.5, 0, 0] },
    { k: 'push', c: [0, 8.5], size: [22, 3.0], y: [-0.3, 0.6], v: [-5.5, 0, 0] },
    { k: 'push', c: [0, -15.5], size: [18, 2.6], y: [1.7, 2.6], v: [5.0, 0, 0] },
    { k: 'push', c: [0, 15.5], size: [18, 2.6], y: [1.7, 2.6], v: [-5.0, 0, 0] },
  ],
  levers: [
    {
      pos: [-7.5, 0, -11.2],
      shut: [box('wall', 0, 1.0, -8.5, 0.8, 2.0, 2.8, { c: '#d97a2b' })],
      open: [box('wall', 0, 1.0, 8.5, 0.8, 2.0, 2.8, { c: '#2fa86a' })],
    },
    { pos: [7.5, 0, 11.2], shut: [], open: [], link: 0 },
  ],
  props: [
    ...[-6, 6].flatMap(x => [
      pfDecor('pf/vietnam-maps/ben_tre_factory/x-ray-baggage-conveyor-b3d1cc', x, 0, -10.8, { s: 0.95 }),
      pfDecor('pf/vietnam-maps/ben_tre_factory/x-ray-baggage-conveyor-b3d1cc', x, 0, 10.8, { ry: pi, s: 0.95 }),
      pfDecor('pf/vietnam-maps/ben_tre_factory/regolith-conveyor-b8a9fa', x, 2.0, -17.4, { s: 0.85 }),
      pfDecor('pf/vietnam-maps/ben_tre_factory/regolith-conveyor-b8a9fa', x, 2.0, 17.4, { ry: pi, s: 0.85 }),
    ]),
    pfDecor('pf/vietnam-maps/ben_tre_factory/candy-shop-39a917', -21.8, 0, 0, { ry: pi / 2, s: 1.1 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/candy-shop-39a917', 21.8, 0, 0, { ry: -pi / 2, s: 1.1 }),
    { a: 'vault', p: [-18.5, 0, -12.5], ry: pi / 4, s: 0.95 },
    { a: 'vault', p: [18.5, 0, 12.5], ry: -3 * pi / 4, s: 0.95 },
    pfDecor('pf/vietnam-maps/ben_tre_factory/bronze-tripod-cauldron-7ee4ba', -11, 2.2, -6.5, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/bronze-tripod-cauldron-7ee4ba', 11, 2.2, -6.5, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/bronze-tripod-cauldron-7ee4ba', -11, 2.2, 6.5, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/bronze-tripod-cauldron-7ee4ba', 11, 2.2, 6.5, { s: 1.2 }),
    ...[-15, 15].flatMap(x => [
      pfDecor('pf/vietnam-maps/ben_tre_factory/rooftop-water-tank-5c6c16', x, 0, -17.2, { s: 1.65 }),
      pfDecor('pf/vietnam-maps/ben_tre_factory/rooftop-water-tank-5c6c16', x, 0, 17.2, { ry: pi, s: 1.65 }),
    ]),
    pfDecor('pf/vietnam-maps/ben_tre_factory/please-take-one-candy-2eed38', -16.5, 0, -4.5, { s: 2.6 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/please-take-one-candy-2eed38', 16.5, 0, 4.5, { s: 2.6 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/pile-of-wrapped-candy-7fe300', -17, 0, 4.5, { s: 3.4 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/pile-of-wrapped-candy-7fe300', 17, 0, -4.5, { s: 3.4 }),
    pfDecor('pf/this-is-a-whimsical-dd1bde/cotton-candy-cart-b6ab7d', -21, 0, -14, { ry: pi / 2, s: 1.05 }),
    pfDecor('pf/this-is-a-whimsical-dd1bde/cotton-candy-cart-b6ab7d', 21, 0, 14, { ry: -pi / 2, s: 1.05 }),
    ...[-7, 7].flatMap(z => [
      pfDecor('pf/warehouse-and-logistics-activity-f7e79d/stretch-wrapped-pallet-load-b4169b', -21.5, 0, z, { s: 1.15 }),
      pfDecor('pf/warehouse-and-logistics-activity-f7e79d/stretch-wrapped-pallet-load-b4169b', 21.5, 0, z, { s: 1.15 }),
    ]),
    pfDecor('pf/warehouse-and-logistics-activity-f7e79d/ibc-tote-88385a', -21.5, 0, 10.5, { s: 1.25 }),
    pfDecor('pf/warehouse-and-logistics-activity-f7e79d/ibc-tote-88385a', 21.5, 0, -10.5, { s: 1.25 }),
    ...[-6, 0, 6].flatMap(x => [
      pfDecor('pf/warehouse-and-logistics-activity-f7e79d/pedestrian-safety-barrier-run-2afeca', x, 2.0, -12.8, { s: 1.0 }),
      pfDecor('pf/warehouse-and-logistics-activity-f7e79d/pedestrian-safety-barrier-run-2afeca', x, 2.0, 12.8, { ry: pi, s: 1.0 }),
    ]),
    ...Array.from({ length: 23 }, (_, i) => -23.65 + i * 2.15).flatMap(x => [
      pfDecor('pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7', x, 0, -19.0, { s: 1.15 }),
      pfDecor('pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7', x, 0, 19.0, { ry: pi, s: 1.15 }),
    ]),
    ...Array.from({ length: 18 }, (_, i) => -18.275 + i * 2.15).flatMap(z => [
      pfDecor('pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7', -24.0, 0, z, { ry: pi / 2, s: 1.15 }),
      pfDecor('pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7', 24.0, 0, z, { ry: -pi / 2, s: 1.15 }),
    ]),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', -26, -1.6, 26, { s: 1.6, ry: 0.3 }),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', 26, -1.6, 25, { s: 1.6, ry: -0.4 }),
    ...[-21.5, -18.5, 18.5, 21.5].flatMap(x => [-16.5, 16.5].map(z => pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x, 0, z, { s: 1.35 }))),
    // Dense Bến Tre coconut groves & riverside cottages seated flush on the y=-0.25 riverbank
    ...[-56, -42, -30, -18, -6, 6, 18, 30, 42, 56].map(x => pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x, -0.25, -28, { s: 1.85 })),
    ...[-48, -36, -24, 24, 36, 48].map(x => pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x, -0.25, -44, { s: 2.0 })),
    ...[-42, 42].flatMap(x => [-16, -4, 8, 20].map(z => pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x, -0.25, z, { s: 1.75 }))),
    pfDecor('pf/medieval-village-kit-ca0b43/thatched-cottage-0e63f5', -42, -0.25, 14, { ry: pi / 2, s: 1.4 }),
    pfDecor('pf/medieval-village-kit-ca0b43/thatched-cottage-0e63f5', 42, -0.25, 14, { ry: -pi / 2, s: 1.4 }),
    pfDecor('pf/vietnam-maps/shared/minka-farmhouse-680475', 0, -0.25, -35, { s: 1.25 }),
  ],
  layers,
  seabed,
  mechanics: [
    {
      id: 'giant_candy',
      kind: 'score_ball',
      variant: 'candy',
      spawn: [0, 0.9, 0],
      radius: 0.65,
      points: 20,
      goals: [
        { team: 0, pos: [20.2, 1.0, 0], size: [2.4, 2.4, 5.0] },
        { team: 1, pos: [-20.2, 1.0, 0], size: [2.4, 2.4, 5.0] },
      ],
    },
    {
      id: 'factory_gate',
      kind: 'escape_gate',
      gates: [
        { pos: [19.5, 0, -12.5], radius: 2.5, label: 'Bến Xuồng Đông' },
        { pos: [-19.5, 0, 12.5], radius: 2.5, label: 'Bến Xuồng Tây' },
      ],
      openSec: 9,
      rotateSec: 13,
    },
  ],
  theme: {
    sky: '#6ec4eb',
    fog: '#c4e3ed',
    water: '#3c858c',
    colors: { floor: '#d6be96', dock: '#d6be96', wall: '#c9a46d', platform: '#8d6e4e' },
  },
});
