import { box, pfDecor, pfSolid, slab, splitPf, type V3 } from '../mapkit';
import { points, survival, waveArena } from './wave1-kit';

const id = 'golden_bridge';
const cover = splitPf([-12, 0, 12].map(x => pfSolid('pf/vietnam-maps/golden_bridge/broken-stone-column-c91287', x, 0, -2.8, { kind: 'wall', s: 1.24 })));
const deck = [-18, -12, -6, 0, 6, 12, 18].map(x => {
  const z = 5.2 - x * x / 105;
  return slab('bridge', x, z, 6.05, 14, 0, 0.7);
});
const drops: V3[] = [[-7, 0.4, 1], [7, 0.4, 1], [0, 0.4, 4], [0, 0.4, 7]];
export const GOLDEN_BRIDGE = waveArena({
  id, name: 'Cầu Vàng Đà Nẵng', tag: 'Gió giật · núp sau trụ', half: 27, modes: survival, sky: 'morning', below: 'clouds',
  ...points(15, 1.4, 0, drops),
  boxes: [
    ...deck,
    ...[-20.7, 20.7].map(x => slab('dock', x, 1.12, 3.7, 14.6, 0, 0.75)),

    ...cover.boxes.map(b => ({ ...b, cover: true })),
    ...deck.map(b => box('wall', b.pos[0], 0.52, b.pos[2] + 6.87, b.size[0], 0.86, 0.22)),
  ],
  props: [
    ...cover.props,
    // Long 88m graceful curved Golden Bridge ribbon + purple lobelia planters & 5 green steel V-pillars (bbox.min.y=-34.5)
    { a: 'vietnam-terrain/golden-bridge-arch', p: [0, -34.5, 0] },
    // Widely spaced anatomically-correct stone hands tangent to the curved bridge (33m apart, wide palm clearing both railings!)
    { a: 'vietnam-terrain/golden-bridge-stone-hand', p: [-16.5, -26.3, 2.61], ry: -0.28, s: 1 },
    { a: 'vietnam-terrain/golden-bridge-stone-hand-r', p: [16.5, -26.3, 2.61], ry: 0.28, s: 1 },
    // Smooth multi-layer Ba Na Hills forested mountain valley, rainforest canopy & misty ridges (bbox.min.y=-28.864)
    { a: 'vietnam-terrain/bana-mountain-vista', p: [0, -28.864, 0], ry: 0, s: 1 },
  ],
  mechanics: [{ id: 'bridge_gust', kind: 'wind_gust', dir: [1, 0], force: 9, periodSec: 14, warnSec: 3, activeSec: 4 }],
  theme: { sky: '#e6d3b0', fog: '#e6d4b2', water: null, colors: { bridge: '#d7a650', wall: '#e3b450', block: '#777e75' } },
});
