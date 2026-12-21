import { box, pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef, type SeabedDef } from './seabed';
import { ascent, points, survival, waveArena } from './wave1-kit';

const id = 'cam_ranh_sub';
const drops: V3[] = [[-8, 0.4, 4.5], [8, 0.4, 4.5], [0, 2.8, 0], [0, 0.4, 5]];

const layers: SceneryLayerDef[] = [
  // Foreground: Kilo-class submarine outer hull fairing flush under deck + dorsal periscope mast + solid Polyfork bollards + naval dive buoys
  { layer: 'foreground', asset: 'proc/sub-hull', primitive: 'hull', pos: [0, -1.55, 0], size: [46, 2.5, 13.8], solid: false, color: '#2b3a44', accent: '#1e2a32' },
  { layer: 'foreground', asset: 'proc/sub-periscope', primitive: 'cylinder', pos: [-0.8, 4.2, -1.8], size: [0.32, 3.4, 0.32], solid: false, color: '#26343d' },
  { layer: 'foreground', asset: 'proc/sub-radar', primitive: 'cylinder', pos: [1.1, 3.85, -1.8], size: [0.24, 2.7, 0.24], solid: false, color: '#394b56' },
  { layer: 'foreground', asset: 'pf/coast-and-boardwalk-d883fd/mooring-bollard-2d4bc9', pos: [-18.2, 0.45, 5.6], size: [0.9, 0.9, 0.9], solid: true, kind: 'block' },
  { layer: 'foreground', asset: 'pf/coast-and-boardwalk-d883fd/mooring-bollard-2d4bc9', pos: [18.2, 0.45, 5.6], size: [0.9, 0.9, 0.9], solid: true, kind: 'block' },
  { layer: 'foreground', asset: 'pf/coast-and-boardwalk-d883fd/mooring-bollard-2d4bc9', pos: [-18.2, 0.45, -5.6], size: [0.9, 0.9, 0.9], solid: true, kind: 'block' },
  { layer: 'foreground', asset: 'pf/coast-and-boardwalk-d883fd/mooring-bollard-2d4bc9', pos: [18.2, 0.45, -5.6], size: [0.9, 0.9, 0.9], solid: true, kind: 'block' },
  { layer: 'foreground', asset: 'pf/vietnam-maps/cam_ranh_sub/dive-marker-buoy-21beb7', pos: [-22, -1.4, 11], size: [1.2, 4.2, 1.2], solid: false },
  { layer: 'foreground', asset: 'pf/vietnam-maps/cam_ranh_sub/dive-marker-buoy-21beb7', pos: [22, -1.4, 10], size: [1.2, 4.2, 1.2], solid: false },

  // Midground: Iconic Cam Ranh / Bình Ba floating lobster-farm cages (lồng bè) + grounded naval pier, lighthouse headland & mini-sub
  { layer: 'midground', asset: 'proc/lobster-raft-1', primitive: 'lobster_raft', pos: [-34, -2.1, 20], size: [10, 2.8, 10], ry: 0.2, solid: false, color: '#e6e0d5', accent: '#2c82b5' },
  { layer: 'midground', asset: 'proc/lobster-raft-2', primitive: 'lobster_raft', pos: [-46, -2.1, 8], size: [9.5, 2.6, 9.5], ry: -0.15, solid: false, color: '#e6e0d5', accent: '#c94c3e' },
  { layer: 'midground', asset: 'proc/lobster-raft-3', primitive: 'lobster_raft', pos: [36, -2.1, 18], size: [10.5, 2.8, 10.5], ry: 0.35, solid: false, color: '#e6e0d5', accent: '#2e9968' },
  { layer: 'midground', asset: 'proc/lobster-raft-4', primitive: 'lobster_raft', pos: [48, -2.1, 4], size: [9, 2.6, 9], ry: -0.25, solid: false, color: '#e6e0d5', accent: '#2c82b5' },
  { layer: 'midground', asset: 'proc/lobster-raft-5', primitive: 'lobster_raft', pos: [14, -2.1, -28], size: [9.5, 2.6, 9.5], ry: 0.1, solid: false, color: '#e6e0d5', accent: '#c94c3e' },

  // Grounded lighthouse rocky headland & naval base pier with sandy cove (0 floating platforms!)
  { layer: 'midground', asset: 'proc/lighthouse-islet', primitive: 'rock', pos: [-40, -2.2, -34], size: [20, 6.5, 18], ry: 0.4, solid: false, color: '#8f8c7b' },
  { layer: 'midground', asset: 'pf/vietnam-maps/shared/old-lighthouse-48ca6c', pos: [-38, 6.8, -34], size: [11, 18, 11], ry: 0.4, solid: false },
  { layer: 'midground', asset: 'proc/naval-headland', primitive: 'forest_slope', pos: [46, -1.8, -42], size: [38, 14, 28], ry: -0.3, solid: false, color: '#6b7d4c', accent: '#4d6b3c' },
  { layer: 'midground', asset: 'proc/naval-sand-cove', primitive: 'dome', pos: [34, -2.4, -36], size: [22, 1.8, 14], solid: false, color: '#dfd0a6' },
  { layer: 'midground', asset: 'proc/naval-pier-n', primitive: 'box', pos: [38, -1.2, -31], size: [26, 3.6, 14], ry: -0.25, solid: false, color: '#6b7780' },
  { layer: 'midground', asset: 'pf/vietnam-maps/shared/dock-cargo-crane-ccd97f', pos: [40, 7.5, -32], size: [14, 20, 14], ry: -0.8, solid: false },
  { layer: 'midground', asset: 'pf/coast-and-boardwalk-d883fd/harbour-master-s-hut-226f34', pos: [33, 2.8, -30], size: [6.5, 5.5, 6.5], ry: -0.35, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/cam_ranh_sub/one-person-submarine-0b9d14', pos: [-30, -1.0, -18], size: [6, 3.2, 3.2], ry: 0.55, solid: false },
  { layer: 'midground', asset: 'pf/pirate-cove-2ebea4/large-coastal-boulder-a2cab1', pos: [-44, 0.5, -28], size: [14, 8, 12], ry: 0.3, solid: false },

  // Background: 360-degree Cam Ranh / Bình Ba warm green-ochre peninsula hills & coastal islets (90–180m)
  { layer: 'background', asset: 'proc/cam-ranh-ridge', primitive: 'mountain', pos: [-88, 12, -82], size: [80, 32, 64], ry: 0.3, solid: false, color: '#6b7d53', accent: '#4b6844' },
  { layer: 'background', asset: 'proc/cam-ranh-ridge', primitive: 'mountain', pos: [0, 14, -112], size: [104, 38, 70], ry: 0.05, solid: false, color: '#788459', accent: '#536c48' },
  { layer: 'background', asset: 'proc/cam-ranh-ridge', primitive: 'mountain', pos: [92, 12, -78], size: [82, 34, 62], ry: -0.4, solid: false, color: '#6b7d53', accent: '#4b6844' },
  { layer: 'background', asset: 'proc/cam-ranh-ridge', primitive: 'mountain', pos: [-118, 9, 14], size: [68, 26, 74], ry: 1.4, solid: false, color: '#6e815a', accent: '#4f6c4a' },
  { layer: 'background', asset: 'proc/cam-ranh-ridge', primitive: 'mountain', pos: [120, 10, 18], size: [70, 28, 72], ry: -1.3, solid: false, color: '#6e815a', accent: '#4f6c4a' },
  { layer: 'background', asset: 'proc/cam-ranh-ridge', primitive: 'mountain', pos: [-56, 7, 108], size: [66, 22, 52], ry: 2.6, solid: false, color: '#748763', accent: '#557050' },
  { layer: 'background', asset: 'proc/cam-ranh-ridge', primitive: 'mountain', pos: [60, 8, 110], size: [70, 24, 54], ry: -2.5, solid: false, color: '#748763', accent: '#557050' },
];

const seabed: SeabedDef = {
  floorY: -5.5,
  shallowRadius: 26,
  shelfColor: '#d9cb9e',
  deepColor: '#125c73',
  props: [
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/table-coral-193fa6', pos: [-16, -3.3, 11], size: [3.2, 1.4, 3.2], ry: 0.4, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/table-coral-193fa6', pos: [14, -3.4, 12], size: [3.5, 1.5, 3.5], ry: 1.5, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lettuce-coral-e16e43', pos: [-10, -3.4, -11], size: [2.8, 1.5, 2.8], ry: 2.1, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/lettuce-coral-e16e43', pos: [18, -3.5, -10], size: [3.0, 1.6, 3.0], ry: 0.9, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/cam_ranh_sub/admiralty-anchor-bd6882', pos: [-4, -3.3, 13], size: [3.2, 2.6, 1.4], ry: 0.6, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [-24, -3.6, 4], size: [4.8, 2.6, 4.2], ry: 0.5, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [25, -3.7, -3], size: [5.0, 2.7, 4.4], ry: 1.8, solid: false },
    { layer: 'seabed', asset: 'pf/vietnam-maps/shared/encrusted-reef-boulder-972d95', pos: [8, -3.6, 15], size: [4.4, 2.4, 3.8], ry: -1.1, solid: false },
  ],
};

export const CAM_RANH_SUB = waveArena({
  id, name: 'Tàu Ngầm Cam Ranh', tag: 'Nước dâng · lên tháp', half: 27, modes: survival, sky: 'morning', below: 'water',
  ...points(11, 3.1, 0, drops),
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Cam Ranh Naval Bay (Khánh Hòa)',
    lat0: 11.9082,
    lon0: 109.1894,
    scale: 0.14,
    playableRadius: 27,
  },
  boxes: [
    slab('dock', 0, 0, 39, 14, 0, 1.2),
    slab('dock', -21.5, 0, 4, 8, 0, 1.3), slab('dock', 21.5, 0, 4, 8, 0, 1.3),
    box('platform', 0, 1.2, 0, 7, 2.4, 6),
    ...ascent(-9.5, 0, 1, 24, 2.4, 4, 0.25), ...ascent(9.5, 0, -1, 24, 2.4, 4, 0.25),
    box('wall', 0.2, 3.15, -1.98, 3, 1.5, 0.36),
    ...sceneryBoxes(layers),
  ],
  props: [
    pfDecor('pf/vietnam-maps/shared/caique-fishing-boat-262c24', -26, -2.6, 22, { s: 1.3, ry: 0.9 }),
    pfDecor('pf/vietnam-maps/cam_ranh_sub/small-fishing-boat-4ac0e3', 28, -2.6, 18, { s: 1.15, ry: -0.7 }),
  ],
  layers,
  seabed,
  survival: { hazard: 'water', levels: [-2.2, 1.95, 2.32] },
  // B02 calibrated: peakY (1.95m) >= lowDeckY (0) + head (1.55m) + 0.35m; holdSec (5s) >= drownSec (2.5s) + 2s
  mechanics: [{ id: 'cam_tide', kind: 'tide_submerge', baseY: -2.2, peakY: 1.95, safeY: 2.4, periodSec: 20, warnSec: 3, riseSec: 2.5, holdSec: 5, pushForce: 7, drownSec: 2.5 }],
  theme: { sky: '#92cde6', fog: '#a3d4e3', water: '#168ba6', colors: { dock: '#536972', platform: '#536975', stair: '#728b8d', wall: '#e4aa49' } },
});
