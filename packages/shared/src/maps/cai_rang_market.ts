import { box, pfDecor, slab } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef, type SeabedDef } from './seabed';
import { points, refuge, survival, waveArena } from './wave1-kit';

const id = 'cai_rang_market';
const movers = [-1, 1].flatMap(side => [-7, 7].map((z, i) => ({
  size: [7, 1.25, 11] as [number, number, number],
  from: [side * 10.2, -0.68, z] as [number, number, number],
  to: [side * 11.4, -0.68, z + (i ? 0.8 : -0.8)] as [number, number, number],
  period: 10, phase: (i + Number(side > 0)) / 4, c: '#9c6039',
  m: 'pf/vietnam-maps/cai_rang_market/dock-cargo-barge-69dc4b',
})));

const layers: SceneryLayerDef[] = [
  // Foreground: Polyfork pier edge trim & floating river reed/hyacinth clusters framing the floating market dock
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/pier-deck-section-7047d7', pos: [0, -0.4, -21.2], size: [6.0, 2.2, 4.0], solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/pier-deck-section-7047d7', pos: [0, -0.4, 21.2], size: [6.0, 2.2, 4.0], ry: Math.PI, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/reed-bed-bbbefb', pos: [-9.2, -1.6, -15], size: [4.2, 1.4, 2.4], ry: 0.4, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/reed-bed-bbbefb', pos: [9.2, -1.6, 15], size: [4.2, 1.4, 2.4], ry: -0.6, solid: false },

  // Midground: Level Mekong earthen riverbanks extending seamlessly under the rolling hills (ZERO water gap, ZERO clipping!)
  { layer: 'midground', asset: 'proc/mekong-bank-w', primitive: 'box', pos: [-72, -2.35, 6], size: [64, 4.0, 196], solid: false, color: '#6b854b' },
  { layer: 'midground', asset: 'proc/mekong-bank-e', primitive: 'box', pos: [72, -2.35, 6], size: [64, 4.0, 196], solid: false, color: '#6b854b' },
  { layer: 'midground', asset: 'proc/mekong-bank-n', primitive: 'box', pos: [0, -2.35, -86], size: [230, 4.0, 64], solid: false, color: '#658047' },

  // DENSE Mekong riverside village seated flush at y=-0.35 on the level riverbanks
  ...[-46, -34, -22, -10, 2, 14, 26, 38, 50].map((x, i): SceneryLayerDef => ({
    layer: 'midground',
    asset: i % 3 === 0 ? 'pf/vietnam-maps/shared/dock-warehouse-bf0967' : 'pf/vietnam-maps/shared/minka-farmhouse-680475',
    pos: [x, i % 3 === 0 ? 3.25 : 3.55, -65 - (i % 2) * 3],
    size: i % 3 === 0 ? [8.5, 7.2, 9.5] : [9.5, 7.8, 8.5],
    ry: (i % 3 - 1) * 0.08,
    solid: false,
  })),
  ...[-36, -22, -8, 6, 20, 34].flatMap((z, i): SceneryLayerDef[] => [
    {
      layer: 'midground',
      asset: i % 2 === 0 ? 'pf/vietnam-maps/shared/dock-warehouse-bf0967' : 'pf/vietnam-maps/shared/minka-farmhouse-680475',
      pos: [-52 - (i % 2) * 3, i % 2 === 0 ? 3.25 : 3.55, z],
      size: i % 2 === 0 ? [8.5, 7.2, 9.5] : [9.5, 7.8, 8.5],
      ry: Math.PI / 2,
      solid: false,
    },
    {
      layer: 'midground',
      asset: i % 2 === 1 ? 'pf/vietnam-maps/shared/dock-warehouse-bf0967' : 'pf/vietnam-maps/shared/minka-farmhouse-680475',
      pos: [52 + (i % 2) * 3, i % 2 === 1 ? 3.25 : 3.55, z],
      size: i % 2 === 1 ? [8.5, 7.2, 9.5] : [9.5, 7.8, 8.5],
      ry: -Math.PI / 2,
      solid: false,
    },
  ]),
  // Distant Cần Thơ cable-stayed bridge arching across the wide Mekong river
  { layer: 'midground', asset: 'proc/can-tho-bridge-deck', primitive: 'box', pos: [0, 12.5, -96], size: [170, 1.8, 6], solid: false, color: '#d4d8dc' },
  { layer: 'midground', asset: 'proc/can-tho-pylon-w', primitive: 'cylinder', pos: [-38, 13.5, -96], size: [2.6, 32, 2.6], solid: false, color: '#c4cad0' },
  { layer: 'midground', asset: 'proc/can-tho-pylon-e', primitive: 'cylinder', pos: [38, 13.5, -96], size: [2.6, 32, 2.6], solid: false, color: '#c4cad0' },

  // Background: Continuous undulating Mekong delta rolling hills placed cleanly BEHIND the riverside village
  { layer: 'background', asset: 'proc/delta-hills-n', primitive: 'river_terrain', pos: [0, 3.5, -132], size: [270, 22, 92], solid: false, color: '#4c703e', accent: '#395932' },
  { layer: 'background', asset: 'proc/delta-hills-w', primitive: 'river_terrain', pos: [-118, 3, 0], size: [92, 18, 230], solid: false, color: '#4c703e', accent: '#395932' },
  { layer: 'background', asset: 'proc/delta-hills-e', primitive: 'river_terrain', pos: [118, 3, 0], size: [92, 18, 230], solid: false, color: '#4c703e', accent: '#395932' },
  { layer: 'background', asset: 'proc/delta-hills-s', primitive: 'river_terrain', pos: [0, 2, 132], size: [240, 16, 80], solid: false, color: '#527544', accent: '#3e5e36' },
];

const seabed: SeabedDef = {
  floorY: -4.8,
  shallowRadius: 24,
  shelfColor: '#b59d6e',
  deepColor: '#2c4a38',
  props: [
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lily-pad-cluster-457382', pos: [-16, -2.4, 16], size: [4.2, 0.9, 4.2], ry: 0.4, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lily-pad-cluster-457382', pos: [17, -2.4, -15], size: [4.4, 0.9, 4.4], ry: 1.5, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lily-pad-cluster-457382', pos: [-18, -2.4, -16], size: [3.8, 0.8, 3.8], ry: -0.7, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/reed-bed-bbbefb', pos: [18, -2.6, 17], size: [4.5, 1.3, 2.6], ry: 0.9, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [-12, -3.6, 22], size: [3.8, 2.0, 3.4], ry: 0.5, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [13, -3.6, -22], size: [4.0, 2.1, 3.5], ry: 2.1, solid: false },
    { layer: 'seabed', asset: 'proc/river-cobble', primitive: 'rock', pos: [-22, -3.9, 2], size: [3.2, 1.4, 2.4], ry: 0.8, solid: false, color: '#5c4632' },
    { layer: 'seabed', asset: 'proc/river-cobble', primitive: 'rock', pos: [23, -3.9, -4], size: [3.0, 1.4, 2.2], ry: -0.6, solid: false, color: '#5c4632' },
  ],
};

export const CAI_RANG_MARKET = waveArena({
  id, name: 'Chợ Nổi Cái Răng', tag: 'Ghe nổi bob · dạt ra xa', half: 28, modes: survival, sky: 'morning', below: 'water',
  ...points(3, 12, 0, [[-5, 0.4, 0], [5, 0.4, 0], [0, 2.7, 0], [0, 0.4, 10]]),
  survival: { hazard: 'water', levels: [-2.2, 1.85, 2.1] },
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Chợ nổi Cái Răng (Cần Thơ)',
    lat0: 10.0028,
    lon0: 105.7448,
    scale: 0.16,
    playableRadius: 28,
  },
  boxes: [
    slab('dock', 0, 0, 14.8, 40, 0, 1.15), slab('dock', 0, 0, 23, 3.4, 0, 0.85),
    ...[-7, 7].map(z => slab('dock', 0, z, 20, 3.2, 0, 0.85)),
    ...refuge(0, 0, 2.3, 7, 6),
    ...[-1, 1].flatMap(side => [-12, 12].flatMap(z => [
      box('block', side * 7.1, 2.15, z, 0.13, 4.3, 0.13, { ghost: true, c: '#744c2c' }),
      box('block', side * 7.1, 3.82, z + 0.32, 0.28, 0.43, 0.48, { ghost: true, c: '#eab64e' }),
    ])),
    ...sceneryBoxes(layers),
  ],
  movers,
  props: [
    ...[-18.1, 18.1].flatMap(z => [-5.25, 5.25].map(x => pfDecor('pf/vietnam-maps/cai_rang_market/basket-of-produce-7420cf', x, 0, z, { s: 2.1 }))),
    pfDecor('pf/vietnam-maps/shared/caique-fishing-boat-262c24', -34, -1.7, -28, { s: 1.4, ry: 0.6 }),
    pfDecor('pf/vietnam-maps/shared/caique-fishing-boat-262c24', 36, -1.7, -26, { s: 1.4, ry: -0.7 }),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', -26, -1.45, 2, { s: 1.7, ry: 0.25 }),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', 27, -1.45, -3, { s: 1.7, ry: -0.35 }),
    // Dense riverside coconut palm groves seated flush on the y=-0.35 riverbank
    ...[-56, -42, -28, -14, 0, 14, 28, 42, 56].map(x => pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x, -0.35, -58, { s: 2.0, ry: x * 0.1 })),
    ...[-40, -24, -8, 8, 24, 40].flatMap(z => [
      pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', -45, -0.35, z, { s: 1.9, ry: z * 0.1 }),
      pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', 45, -0.35, z, { s: 1.9, ry: -z * 0.1 }),
    ]),
  ],
  layers,
  seabed,
  mechanics: [{ id: 'market_boats', kind: 'floating_boats', moverIndices: [0, 1, 2, 3], bobAmp: 0.18, driftOutPerSec: 0.065 }],
  theme: { sky: '#ffe1ae', fog: '#efcf9d', water: '#587856', colors: { dock: '#a26a47' } },
});
