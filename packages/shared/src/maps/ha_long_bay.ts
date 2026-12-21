import { pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef, type SeabedDef } from './seabed';
import { points, refuge, survival, terrainBoxes, waveArena } from './wave1-kit';
import { haLongTerrain } from './wave1-terrain-data';

const id = 'ha_long_bay';
const drops: V3[] = [[-12, 0.4, 0], [12, 0.4, 0], [0, 2.7, 0], [0, 0.4, 8]];
const bridges = [-7.5, 7.5].flatMap(x => Array.from({ length: 3 }, (_, i) => slab('bridge', x + (i - 1) * 1.4, 0, 1.42, 5, 0, 0.35)));

const layers: SceneryLayerDef[] = [
  // Foreground: rugged limestone skirts, sandy beach rims & tropical foliage grounding the 3 playable islands (0 bare floating slabs)
  { layer: 'foreground', asset: 'proc/limestone-skirt', primitive: 'rock', pos: [-15, -2.0, 0], size: [15.5, 3.6, 28.5], solid: false, color: '#6b7370' },
  { layer: 'foreground', asset: 'proc/limestone-skirt', primitive: 'rock', pos: [0, -2.0, 0], size: [15.2, 3.6, 30.0], solid: false, color: '#6b7370' },
  { layer: 'foreground', asset: 'proc/limestone-skirt', primitive: 'rock', pos: [15, -2.0, 0], size: [15.5, 3.6, 28.5], solid: false, color: '#6b7370' },
  { layer: 'foreground', asset: 'proc/beach-rim', primitive: 'dome', pos: [-15, -2.3, 12.2], size: [13, 1.6, 8], solid: false, color: '#d8c99a' },
  { layer: 'foreground', asset: 'proc/beach-rim', primitive: 'dome', pos: [15, -2.3, 12.2], size: [13, 1.6, 8], solid: false, color: '#d8c99a' },
  { layer: 'foreground', asset: 'proc/rock-bank-cap', primitive: 'dome', pos: [0, 0.0, -7.0], size: [10.4, 1.25, 9.6], solid: false, color: '#b4ba97' },
  { layer: 'foreground', asset: 'pf/pirate-cove-2ebea4/large-coastal-boulder-a2cab1', pos: [-22.2, -0.8, 0], size: [6.2, 4.2, 8.0], ry: 0.4, solid: false },
  { layer: 'foreground', asset: 'pf/pirate-cove-2ebea4/large-coastal-boulder-a2cab1', pos: [22.2, -0.8, 2], size: [6.4, 4.4, 7.6], ry: -0.7, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/palm-tree-a307da', pos: [-19.5, 3.2, -10.5], size: [4.2, 6.4, 4.2], ry: 0.4, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/palm-tree-a307da', pos: [19.5, 3.3, -10.5], size: [4.4, 6.6, 4.4], ry: -0.6, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/palm-tree-a307da', pos: [-19.5, 2.9, 10.2], size: [3.8, 5.8, 3.8], ry: 1.8, solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/shared/palm-tree-a307da', pos: [19.5, 3.0, 10.4], size: [3.9, 6.0, 3.9], ry: -1.4, solid: false },
  { layer: 'foreground', asset: 'pf/nature-forest-kit-f29d6a/broadleaf-oak-997c22', pos: [-20.5, 1.4, -5.5], size: [4.2, 5.0, 4.2], ry: 0.8, solid: false },
  { layer: 'foreground', asset: 'pf/nature-forest-kit-f29d6a/broadleaf-oak-997c22', pos: [20.5, 1.4, -4.5], size: [4.2, 5.0, 4.2], ry: -0.9, solid: false },

  // Midground: Rugged dark-limestone striated karst cliffs draped in lush emerald tropical foliage + Polyfork sea stacks
  { layer: 'midground', asset: 'proc/ha-long-karst-mid', primitive: 'karst', pos: [-46, 8, -28], size: [36, 30, 32], ry: 0.3, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'midground', asset: 'proc/ha-long-karst-mid', primitive: 'karst', pos: [48, 9, -26], size: [38, 32, 34], ry: -0.7, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'midground', asset: 'proc/ha-long-karst-mid', primitive: 'karst', pos: [-22, 6, -48], size: [26, 24, 24], ry: 1.2, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'midground', asset: 'proc/ha-long-karst-mid', primitive: 'karst', pos: [20, 7, -50], size: [28, 26, 26], ry: -0.5, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'midground', asset: 'proc/ha-long-karst-mid', primitive: 'karst', pos: [-54, 7, 16], size: [30, 24, 28], ry: 2.1, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'midground', asset: 'proc/ha-long-karst-mid', primitive: 'karst', pos: [56, 8, 18], size: [32, 26, 28], ry: -1.4, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'midground', asset: 'pf/vietnam-maps/ha_long_bay/sea-stack-369791', pos: [-34, 4.5, -36], size: [12, 16, 12], ry: 0.5, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/ha_long_bay/sea-stack-369791', pos: [35, 5.0, -34], size: [13, 17, 13], ry: -0.6, solid: false },

  // Background: 360-degree layered Vịnh Hạ Long rugged forested karst mountain walls framing the emerald cove
  { layer: 'background', asset: 'proc/ha-long-karst-far', primitive: 'karst', pos: [-94, 15, -78], size: [58, 48, 48], ry: 0.4, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'background', asset: 'proc/ha-long-karst-far', primitive: 'karst', pos: [-46, 14, -96], size: [52, 44, 44], ry: 1.6, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'background', asset: 'proc/ha-long-karst-far', primitive: 'karst', pos: [6, 12, -108], size: [48, 38, 42], ry: -0.8, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'background', asset: 'proc/ha-long-karst-far', primitive: 'karst', pos: [54, 16, -92], size: [58, 48, 48], ry: 2.2, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'background', asset: 'proc/ha-long-karst-far', primitive: 'karst', pos: [98, 17, -72], size: [62, 52, 50], ry: -0.3, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'background', asset: 'proc/ha-long-karst-far', primitive: 'karst', pos: [-116, 14, -14], size: [54, 44, 48], ry: 1.1, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'background', asset: 'proc/ha-long-karst-far', primitive: 'karst', pos: [118, 15, -10], size: [56, 46, 48], ry: -1.7, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'background', asset: 'proc/ha-long-karst-far', primitive: 'karst', pos: [-74, 12, 82], size: [48, 38, 42], ry: 0.9, solid: false, color: '#566063', accent: '#3d7d37' },
  { layer: 'background', asset: 'proc/ha-long-karst-far', primitive: 'karst', pos: [76, 13, 80], size: [50, 40, 44], ry: -0.6, solid: false, color: '#566063', accent: '#3d7d37' },
];

const seabed: SeabedDef = {
  floorY: -5.4,
  shallowRadius: 28,
  shelfColor: '#d4c896',
  deepColor: '#135952',
  props: [
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/table-coral-193fa6', pos: [-7.5, -3.5, -6], size: [3.0, 1.3, 3.0], ry: 0.3, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/table-coral-193fa6', pos: [7.5, -3.5, 11], size: [3.2, 1.4, 3.2], ry: -0.6, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lettuce-coral-e16e43', pos: [7.5, -3.5, -5], size: [2.8, 1.4, 2.8], ry: 1.4, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lettuce-coral-e16e43', pos: [-7.5, -3.5, 11], size: [2.9, 1.5, 2.9], ry: 2.0, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [-25, -3.7, 6], size: [4.8, 2.5, 4.0], ry: 0.7, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [25, -3.8, -4], size: [5.0, 2.6, 4.2], ry: 1.9, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [0, -3.7, 17], size: [5.2, 2.4, 3.8], ry: 0.2, solid: false },
    { layer: 'seabed', asset: 'proc/seagrass-pad', primitive: 'lilypad', pos: [-11, -3.4, 14], size: [3.2, 0.2, 3.2], ry: 0.5, solid: false, color: '#3d8a64' },
    { layer: 'seabed', asset: 'proc/seagrass-pad', primitive: 'lilypad', pos: [12, -3.4, -15], size: [3.4, 0.2, 3.4], ry: 1.1, solid: false, color: '#3d8a64' },
  ],
};

export const HA_LONG_BAY = waveArena({
  id, name: 'Vịnh Hạ Long', tag: 'Cầu gỗ sập theo nhịp', half: 31, modes: survival, sky: 'day', below: 'water',
  ...points(14, 4.8, 0, drops),
  survival: { hazard: 'water', levels: [-2.2, 1.78, 2.05] },
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Vịnh Hạ Long (Quảng Ninh)',
    lat0: 20.9101,
    lon0: 107.1839,
    scale: 0.12,
    playableRadius: 31,
  },
  boxes: [
    slab('island', -15, 0, 12, 25, 0, 3), slab('island', 15, 0, 12, 25, 0, 3),
    slab('island', 0, 0, 12, 27, 0, 3),
    ...bridges,
    slab('dock', -7.5, 7, 3.2, 3.7), slab('dock', 7.5, 7, 3.2, 3.7),
    ...terrainBoxes(haLongTerrain),
    ...refuge(-0.25, 0, 2.3, 7, 3.5).filter(step => step.kind === 'platform' || step.pos[2] > 0),
    ...sceneryBoxes(layers),
  ],
  props: [
    pfDecor('pf/vietnam-maps/ha_long_bay/wooden-rowboat-916981', -13, -1.75, 16, { s: 1.4, ry: 0.5 }),
    pfDecor('pf/vietnam-maps/shared/small-fishing-boat-4ac0e3', -31, -2.45, 14, { s: 1.35, ry: 0.7 }),
    pfDecor('pf/vietnam-maps/shared/small-fishing-boat-4ac0e3', 32, -2.45, 17, { s: 1.35, ry: -0.9 }),
  ],
  layers,
  seabed,
  mechanics: [{ id: 'bay_bridge', kind: 'break_floor', boxIndices: bridges.map((_, i) => i + 3), trigger: 'timer', warnSec: 3 }],
  theme: { sky: '#9fd7ea', fog: '#a9d8d6', water: '#1d9384', colors: { island: '#c9c89f', dock: '#aa7650', bridge: '#d6a56c' } },
});
