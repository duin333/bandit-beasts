import { box, pfDecor, pfSolid, slab, splitPf, type V3 } from '../mapkit';
import { points, survival, waveArena } from './wave1-kit';

const id = 'golden_bridge';
const cover = splitPf([-12, 0, 12].map(x => pfSolid('pf/vietnam-maps/golden_bridge/broken-stone-column-c91287', x, 0, -2.8, { kind: 'wall', s: 1.24 })));
const deck = [-18, -12, -6, 0, 6, 12, 18].map(x => {
  const z = 5 - x * x / 125;
  return slab('bridge', x, z, 6.05, 14, 0, 0.7);
});
const drops: V3[] = [[-7, 0.4, 1], [7, 0.4, 1], [0, 0.4, 4], [0, 0.4, 7]];
export const GOLDEN_BRIDGE = waveArena({
  id, name: 'Cầu Vàng Đà Nẵng', tag: 'Gió giật · núp sau trụ', half: 27, modes: survival, sky: 'morning', below: 'clouds',
  ...points(15, 1.4, 0, drops),
  boxes: [
    ...deck,
    ...[-20.7, 20.7].map(x => slab('dock', x, 2.15, 3.7, 14.6, 0, 0.75)),

    ...cover.boxes.map(b => ({ ...b, cover: true })),
    ...deck.map(b => box('wall', b.pos[0], 0.52, b.pos[2] + 6.87, b.size[0], 0.86, 0.22)),
  ],
  props: [
    ...cover.props,
    { a: 'vietnam-terrain/golden-bridge-stone-hand', p: [-9, -7.3, -5.7], ry: -0.55, s: 1.14 },
    { a: 'vietnam-terrain/golden-bridge-stone-hand', p: [8, -7.3, -5.95], ry: 0.7, s: 1.14 },
    ...[-19, -10, 0, 13, 21].map((x, i) => pfDecor('pf/vietnam-maps/golden_bridge/sea-stack-369791', x, -19, -18 - i % 2 * 3, { s: 3.65 })),
  ],
  mechanics: [{ id: 'bridge_gust', kind: 'wind_gust', dir: [1, 0], force: 9, periodSec: 14, warnSec: 3, activeSec: 4 }],
  theme: { sky: '#e6d3b0', fog: '#e6d4b2', water: null, colors: { bridge: '#d7a650', wall: '#e3b450', block: '#777e75' } },
});
