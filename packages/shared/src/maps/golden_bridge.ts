import { box, pfSolid, slab, splitPf, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef } from './seabed';
import { points, survival, waveArena } from './wave1-kit';

const id = 'golden_bridge';
export const bridgeHeight = (x: number) => .5 + .75 * Math.max(0, 1 - (x / 20) ** 2);
const cover = splitPf([-12, 0, 12].map(x => pfSolid('pf/vietnam-maps/golden_bridge/broken-stone-column-c91287', x, bridgeHeight(x), -.45 - x*x/105, { kind: 'wall', s: 1.24 })));
const deck = Array.from({ length: 41 }, (_, i) => {
  const x = i - 20;
  const z = 5.2 - x * x / 105;
  return slab('bridge', x, z, 1.01, 14, bridgeHeight(x), 0.7, { hidden: true });
});
const drops = ( [[-7, 0.4, 1], [7, 0.4, 1], [0, 0.4, 4], [0, 0.4, 7]] as V3[]).map(([x,y,z]): V3 => [x, y + bridgeHeight(x), z]);

const layers: SceneryLayerDef[] = [
  // Foreground: Smooth continuous 76m sweeping curved Golden Bridge ribbon (timber walkway + brushed-gold side girders + balustrades + purple lobelia)
  { layer: 'foreground', asset: 'proc/golden-ribbon', primitive: 'golden_ribbon', pos: [0, 0, 0], size: [76, 1.8, 14.0], solid: false, color: '#d8b254', accent: '#7f4ea8' },

  // Midground: Twin Monumental Weathered Mossy Stone Hands cradling the curved Golden Bridge (emerging from cliffside, 0 deck clipping)
  { layer: 'midground', asset: 'proc/golden-hand-l', primitive: 'golden_hand', pos: [-13.2, bridgeHeight(13.2) - .5, 3.54], size: [14.5, 22, 16], ry: -0.24, solid: false, color: '#9ca7a2', accent: '#5d6847' },
  { layer: 'midground', asset: 'proc/golden-hand-r', primitive: 'golden_hand', pos: [13.2, bridgeHeight(13.2) - .5, 3.54], size: [-14.5, 22, 16], ry: 0.24, solid: false, color: '#9ca7a2', accent: '#5d6847' },

  // Midground: Dark-olive steel V-pillar yokes supporting the sweeping ribbon into the emerald valley
  { layer: 'midground', asset: 'proc/bridge-v-arch', primitive: 'arch', pos: [-26, -11.5, -1.2], size: [6.8, 22, 4.0], ry: -0.42, solid: false, color: '#3b5c47', accent: '#2f4a39' },
  { layer: 'midground', asset: 'proc/bridge-v-arch', primitive: 'arch', pos: [0, -11.5, 5.2], size: [7.2, 22, 4.0], solid: false, color: '#3b5c47', accent: '#2f4a39' },
  { layer: 'midground', asset: 'proc/bridge-v-arch', primitive: 'arch', pos: [26, -11.5, -1.2], size: [6.8, 22, 4.0], ry: 0.42, solid: false, color: '#3b5c47', accent: '#2f4a39' },

  // Midground: Lush Bà Nà Hills emerald rainforest mountainsides anchoring both bridge ends & cliffside beneath hands
  { layer: 'midground', asset: 'proc/bana-forest-w', primitive: 'forest_slope', pos: [-44, -8, -8], size: [48, 26, 46], ry: 0.2, solid: false, color: '#3b663f', accent: '#4d7c46' },
  { layer: 'midground', asset: 'proc/bana-forest-e', primitive: 'forest_slope', pos: [44, -8, -8], size: [48, 26, 46], ry: -0.2, solid: false, color: '#3b663f', accent: '#4d7c46' },
  { layer: 'midground', asset: 'proc/bana-forest-valley', primitive: 'forest_slope', pos: [0, -19, -12], size: [92, 22, 64], solid: false, color: '#2f5737', accent: '#447041' },
  { layer: 'midground', asset: 'proc/bana-forest-front', primitive: 'forest_slope', pos: [0, -22, 26], size: [86, 20, 48], solid: false, color: '#335d3b', accent: '#4b7844' },

  // Midground: Polyfork Bà Nà rainforest trees, French Village castle spires & cable car pylons
  { layer: 'midground', asset: 'pf/nature-forest-kit-f29d6a/broadleaf-oak-997c22', pos: [-26, -3.5, -12], size: [9, 12, 9], ry: 0.4, solid: false },
  { layer: 'midground', asset: 'pf/nature-forest-kit-f29d6a/broadleaf-oak-997c22', pos: [27, -3.5, -11], size: [9.5, 12.5, 9.5], ry: -0.7, solid: false },
  { layer: 'midground', asset: 'pf/nature-forest-kit-f29d6a/broadleaf-oak-997c22', pos: [-34, -2.0, 2], size: [10, 13, 10], ry: 1.2, solid: false },
  { layer: 'midground', asset: 'pf/nature-forest-kit-f29d6a/broadleaf-oak-997c22', pos: [35, -2.0, 3], size: [10, 13, 10], ry: -1.1, solid: false },
  { layer: 'midground', asset: 'pf/nature-forest-kit-f29d6a/tall-pine-tree-ab4108', pos: [-29, -3.5, -16], size: [6, 13, 6], ry: 0.3, solid: false },
  { layer: 'midground', asset: 'pf/nature-forest-kit-f29d6a/tall-pine-tree-ab4108', pos: [30, -3.5, -15], size: [6, 13, 6], ry: -0.5, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/golden_bridge/castle-round-tower-cde2e6', pos: [-34, 4.0, -30], size: [8.5, 22, 8.5], ry: 0.4, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/golden_bridge/castle-round-tower-cde2e6', pos: [36, 3.5, -28], size: [8.0, 20, 8.0], ry: -0.5, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/fansipan_peak/lift-pylon-4e4385', pos: [-32, -4, -22], size: [7, 20, 7], ry: 0.35, solid: false },
  { layer: 'midground', asset: 'pf/vietnam-maps/fansipan_peak/lift-pylon-4e4385', pos: [34, -4.5, -20], size: [7, 20, 7], ry: -0.35, solid: false },

  // Background: 360-degree golden-hour misty Bà Nà Hills layered mountain ranges + warm sunlit clouds
  { layer: 'background', asset: 'proc/bana-ridge', primitive: 'mountain', pos: [-96, -2, -92], size: [108, 72, 84], ry: 0.3, solid: false, color: '#5c734b', accent: '#48603e' },
  { layer: 'background', asset: 'proc/bana-ridge', primitive: 'mountain', pos: [0, 2, -124], size: [130, 82, 92], ry: 0.0, solid: false, color: '#6b7a4e', accent: '#556642' },
  { layer: 'background', asset: 'proc/bana-ridge', primitive: 'mountain', pos: [98, -2, -88], size: [110, 74, 84], ry: -0.4, solid: false, color: '#5c734b', accent: '#48603e' },
  { layer: 'background', asset: 'proc/bana-ridge', primitive: 'mountain', pos: [-126, -8, 18], size: [96, 62, 88], ry: 1.3, solid: false, color: '#6a7852', accent: '#546444' },
  { layer: 'background', asset: 'proc/bana-ridge', primitive: 'mountain', pos: [128, -8, 20], size: [98, 64, 86], ry: -1.3, solid: false, color: '#6a7852', accent: '#546444' },
  { layer: 'background', asset: 'proc/bana-ridge', primitive: 'mountain', pos: [0, -10, 122], size: [116, 58, 80], ry: 3.1, solid: false, color: '#707d57', accent: '#5a6849' },
  { layer: 'background', asset: 'proc/bana-cloud', primitive: 'cloud', pos: [-56, -15, -36], size: [40, 9, 26], solid: false, color: '#fae4c4' },
  { layer: 'background', asset: 'proc/bana-cloud', primitive: 'cloud', pos: [54, -16, -30], size: [42, 9, 28], solid: false, color: '#fae4c4' },
  { layer: 'background', asset: 'proc/bana-cloud', primitive: 'cloud', pos: [0, -18, 44], size: [48, 10, 30], solid: false, color: '#fae4c4' },
];

export const GOLDEN_BRIDGE = waveArena({
  id, name: 'Cầu Vàng Đà Nẵng', tag: 'Gió giật · núp sau trụ', half: 27, modes: survival, sky: 'morning', below: 'clouds',
  survival: { hazard: 'gas', levels: [-5, 2.12, 2.72] },
  ...points(15, 1.4, bridgeHeight(15), drops),
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Cầu Vàng, Bà Nà Hills (Đà Nẵng)',
    lat0: 15.9951,
    lon0: 107.9964,
    scale: 0.28,
    playableRadius: 27,
  },
  boxes: [
    ...deck,
    ...[-20.7, 20.7].map(x => slab('dock', x, 1.12, 3.7, 14.6, .5, 0.75, { hidden: true })),
    ...cover.boxes.map(b => ({ ...b, cover: true })),
    ...deck.map(b => box('wall', b.pos[0], bridgeHeight(b.pos[0]) + 0.52, b.pos[2] + 6.87, b.size[0], 0.86, 0.22, { hidden: true })),
    ...sceneryBoxes(layers),
  ],
  props: [
    ...cover.props,
  ],
  layers,
  mechanics: [{ id: 'bridge_gust', kind: 'wind_gust', dir: [1, 0], force: 11, windSpeed: 7.2, periodSec: 14, warnSec: 3, activeSec: 4 }],
  theme: { sky: '#f0b668', fog: '#e6b87c', water: null, colors: { bridge: '#d7a650', wall: '#e3b450', block: '#777e75' } },
});
