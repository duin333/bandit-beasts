import { box, pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef } from './seabed';
import { ascent, points, survival, waveArena } from './wave1-kit';

const id = 'fansipan_peak';
const drops: V3[] = [[-7, 0.4, 0], [7, 0.4, 0], [0, 0.4, -7], [0, 0.4, 7]];

const layers: SceneryLayerDef[] = [
  // Foreground: Iconic 3,143m stainless-steel summit pyramid (solid collider!) + Vietnam flagpole with golden star + summit cliff base
  { layer: 'foreground', asset: 'proc/fansipan-3143-pyramid', primitive: 'pyramid', pos: [0, 2.25, -13.1], size: [1.6, 2.4, 1.6], solid: true, kind: 'block', color: '#cfd8df', accent: '#6d7782' },
  { layer: 'foreground', asset: 'proc/fansipan-flagpole', primitive: 'cylinder', pos: [3.8, 4.5, -13.1], size: [0.2, 6.8, 0.2], solid: false, color: '#b59348' },
  { layer: 'foreground', asset: 'proc/fansipan-flag', primitive: 'box', pos: [4.95, 7.2, -13.1], size: [2.2, 1.35, 0.08], solid: false, color: '#da251d' },
  { layer: 'foreground', asset: 'proc/fansipan-star', primitive: 'box', pos: [4.95, 7.2, -13.1], size: [0.55, 0.55, 0.14], solid: false, color: '#ffde00' },
  { layer: 'foreground', asset: 'proc/summit-cliff-base', primitive: 'mountain', pos: [0, -14.5, 0], size: [54, 26, 44], solid: false, color: '#6b757d', accent: '#446350' },

  // Midground: Solid rocky alpine cliff foundations directly under EVERY surrounding building (zero floating structures!)
  { layer: 'midground', asset: 'proc/cliff-temple-base', primitive: 'rock', pos: [-28, -11.5, 2.5], size: [22, 16, 20], ry: 0.3, solid: false, color: '#636d74' },
  { layer: 'midground', asset: 'proc/cliff-bell-base', primitive: 'rock', pos: [-10.5, -7.5, -24.0], size: [16, 18, 16], ry: -0.4, solid: false, color: '#636d74' },
  { layer: 'midground', asset: 'proc/cliff-pagoda-base', primitive: 'rock', pos: [14.5, -8.5, -25.0], size: [18, 17, 18], ry: 0.2, solid: false, color: '#636d74' },
  { layer: 'midground', asset: 'proc/cliff-station-base', primitive: 'rock', pos: [29.0, -14.0, -8.0], size: [22, 16, 22], ry: -0.2, solid: false, color: '#5c676e' },

  // Midground: Octagonal summit pagoda, cable-car station, Buddhist temple hall, bell tower, rock outcrops & alpine pines (24–78m)
  { layer: 'midground', asset: 'pf/vietnam-maps/fansipan_peak/chinese-octagonal-pagoda-e8d7aa', pos: [14.5, 8.2, -25], size: [9.5, 20, 9.5], ry: -0.25, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/fansipan_peak/lift-top-station-46d313', pos: [28, -2.2, -8], size: [14, 12, 14], ry: -Math.PI / 2, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/fansipan_peak/rock-outcrop-158ac3', pos: [-30, -3.5, -16], size: [14, 11, 12], ry: 0.4, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/fansipan_peak/rock-outcrop-158ac3', pos: [30, -3.5, 14], size: [15, 11, 13], ry: -0.9, solid: false },
  { layer: 'midground', asset: 'pf/nature-forest-kit-f29d6a/tall-pine-tree-ab4108', pos: [-26, -1.0, 14], size: [4.5, 9.5, 4.5], ry: 0.6, solid: false },
  { layer: 'midground', asset: 'pf/nature-forest-kit-f29d6a/tall-pine-tree-ab4108', pos: [26, -1.2, -20], size: [4.8, 10, 4.8], ry: -0.3, solid: false },
  { layer: 'midground', asset: 'pf/nature-forest-kit-f29d6a/tall-pine-tree-ab4108', pos: [-22, -1.5, -24], size: [4.2, 9.0, 4.2], ry: 1.5, solid: false },

  // Background: 360-degree Hoàng Liên Sơn emerald mountain ridges + billowy white sea of clouds
  { layer: 'background', asset: 'proc/hoang-lien-ridge', primitive: 'mountain', pos: [-102, -4, -92], size: [98, 76, 82], ry: 0.2, solid: false, color: '#3b645c', accent: '#2f534d' },
  { layer: 'background', asset: 'proc/hoang-lien-ridge', primitive: 'mountain', pos: [0, 0, -126], size: [120, 86, 90], ry: 0.0, solid: false, color: '#355c57', accent: '#294c48' },
  { layer: 'background', asset: 'proc/hoang-lien-ridge', primitive: 'mountain', pos: [104, -4, -90], size: [100, 78, 84], ry: -0.35, solid: false, color: '#3b645c', accent: '#2f534d' },
  { layer: 'background', asset: 'proc/hoang-lien-ridge', primitive: 'mountain', pos: [-128, -10, 18], size: [92, 64, 88], ry: 1.4, solid: false, color: '#456d66', accent: '#365c55' },
  { layer: 'background', asset: 'proc/hoang-lien-ridge', primitive: 'mountain', pos: [130, -10, 22], size: [94, 66, 88], ry: -1.3, solid: false, color: '#456d66', accent: '#365c55' },
  { layer: 'background', asset: 'proc/hoang-lien-ridge', primitive: 'mountain', pos: [0, -12, 122], size: [114, 58, 82], ry: 3.1, solid: false, color: '#4e7670', accent: '#3f655f' },
  { layer: 'background', asset: 'proc/fansipan-cloud', primitive: 'cloud', pos: [-52, -11, -38], size: [38, 10, 26], solid: false, color: '#eef5fc' },
  { layer: 'background', asset: 'proc/fansipan-cloud', primitive: 'cloud', pos: [54, -12, -34], size: [40, 10, 28], solid: false, color: '#eef5fc' },
  { layer: 'background', asset: 'proc/fansipan-cloud', primitive: 'cloud', pos: [-58, -11, 36], size: [36, 9, 24], solid: false, color: '#eef5fc' },
  { layer: 'background', asset: 'proc/fansipan-cloud', primitive: 'cloud', pos: [60, -11, 40], size: [38, 9, 26], solid: false, color: '#eef5fc' },
  { layer: 'background', asset: 'proc/fansipan-cloud', primitive: 'cloud', pos: [0, -13, 52], size: [46, 11, 30], solid: false, color: '#eef5fc' },
];

export const FANSIPAN_PEAK = waveArena({
  id, name: 'Đỉnh Fansipan', tag: 'Sàn băng · biển mây 3.143m', half: 29, modes: survival, sky: 'day', below: 'clouds',
  ...points(12, 9, 0, drops),
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Đỉnh Fansipan (Lào Cai)',
    lat0: 22.3033,
    lon0: 103.775,
    scale: 0.26,
    playableRadius: 29,
  },
  boxes: [
    // Open-air granite summit observation terrace (index 0 for ice_cycle!)
    slab('floor', 0, 0, 41, 32, 0, 2.4),
    // Low perimeter granite balustrades (open sky — matches real Fansipan rooftop deck!)
    box('wall', 0, 0.52, -16.1, 41.2, 1.04, 0.45),
    box('wall', -20.4, 0.52, -0.5, 0.45, 1.04, 31.6),
    box('wall', 20.4, 0.52, -0.5, 0.45, 1.04, 31.6),
    // Raised north summit viewing platform + twin stone staircases
    slab('platform', 0, -12.4, 10, 2.9, 1.05),
    ...ascent(-8, -12.4, 1, 10, 1.05, 2.9, 0.3), ...ascent(8, -12.4, -1, 10, 1.05, 2.9, 0.3),
    // Sleek twin steel haul cables anchored directly into the sheave trains of both Polyfork lift pylons (y=5.20, z=-5.20 & -7.54)
    box('wall', 0, 5.20, -5.20, 40.2, 0.08, 0.08, { ghost: true, c: '#2f373f' }),
    box('wall', 0, 5.20, -7.54, 40.2, 0.08, 0.08, { ghost: true, c: '#2f373f' }),
    ...sceneryBoxes(layers),
  ],
  props: [
    // Polyfork steel cable-car pylons anchoring both ends of the twin haul cables (s=0.65 -> sheave height exactly 8.0*0.65 = 5.20m!)
    pfDecor('pf/vietnam-maps/fansipan_peak/lift-pylon-4e4385', -20.0, 0, -6.37, { s: 0.65, ry: Math.PI / 2 }),
    pfDecor('pf/vietnam-maps/fansipan_peak/lift-pylon-4e4385', 20.0, 0, -6.37, { s: 0.65, ry: Math.PI / 2 }),
    // Polyfork Buddhist Temple Hall (Bích Vân Thiền Tự) on the left cliff terrace & Bell Tower (Đại Hồng Chung) on rear deck
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', -27.5, -3.4, 2.5, { s: 1.05, ry: Math.PI / 2 }),
    pfDecor('pf/vietnam-maps/shared/temple-bell-tower-745387', -10.5, 1.45, -23.5, { s: 1.05 }),
    pfDecor('pf/vietnam-maps/shared/stone-lantern-d56d0a', -18.2, 0, -14.2, { s: 1.3 }),
    pfDecor('pf/vietnam-maps/shared/stone-lantern-d56d0a', 18.2, 0, -14.2, { s: 1.3 }),
  ],
  layers,
  // Polyfork gondola cabin clamped flush onto the y=5.20m active haul cable (0.55 + 4.65 = 5.20m!)
  survival: { hazard: 'snow', center: [0, 0], levels: [27, 9, 3] },
  sweepers: [{ a: 'pf/vietnam-maps/fansipan_peak/gondola-cabin-c05230', from: [-18.2, -5.2], to: [18.2, -5.2], size: [1.75, 4.65, 1.78], y: 0.55, period: 22, phase: 0, fixed: true }],
  mechanics: [{ id: 'peak_ice', kind: 'ice_cycle', periodSec: 23, delaySec: 8, warnSec: 3, activeSec: 9, frictionMul: 0.14, boxIndices: [0, 4] }],
  theme: { sky: '#5a9be0', fog: '#cfe2f3', water: null, colors: { floor: '#cfd6dc', wall: '#7c848b', platform: '#b4bec7', stair: '#b4bec7' } },
});
