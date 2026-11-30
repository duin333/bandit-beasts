import { box, pfDecor, slab, type V3 } from '../mapkit';
import { ascent, points, survival, waveArena } from './wave1-kit';

const id = 'fansipan_peak';
const drops: V3[] = [[-7, 0.4, 0], [7, 0.4, 0], [0, 0.4, -7], [0, 0.4, 7]];
const lamps: V3[] = [[-10, 7, -9], [10, 7, -9], [-10, 7, 5], [10, 7, 5]];
export const FANSIPAN_PEAK = waveArena({
  id, name: 'Đỉnh Fansipan', tag: 'Sàn băng · cabin băng qua', half: 29, modes: survival, sky: 'day', below: 'clouds',
  enclosed: true, ceilingY: 16, indoorBounds: { min: [-20, 0, -16.5], max: [20, 16, 16] },
  indoorLight: { ambient: '#d1eafa', key: '#ffce87', intensity: 1.25, warmPoints: lamps },
  ...points(12, 9, 0, drops),
  boxes: [
    slab('floor', 0, 0, 41, 32, 0, 2.4),
    box('wall', 0, 16.32, -0.5, 41, 0.64, 33),
    box('wall', -20.3, 8, -0.3, 0.5, 16, 32.4, { glass: true }),
    box('wall', 20.3, 8, -0.3, 0.5, 16, 32.4, { glass: true }),
    box('wall', 0, 8, -16.5, 40.9, 16, 0.5, { glass: true }),
    ...[-15, -8, 0, 8, 15].map(x => box('wall', x, 8, -16.1, 0.45, 16, 0.45)),
    ...[-13, -6, 2, 10].flatMap(z => [-19.9, 19.9].map(x => box('wall', x, 8, z, 0.45, 16, 0.45))),
    slab('platform', 0, -12.4, 10, 2.9, 1.05),
    ...ascent(-8, -12.4, 1, 10, 1.05, 2.9, 0.3), ...ascent(8, -12.4, -1, 10, 1.05, 2.9, 0.3),
    box('wall', 0, 4.35, -5.2, 40.3, 0.24, 0.25, { ghost: true }),
  ],
  props: [
    pfDecor('pf/vietnam-maps/fansipan_peak/lift-top-station-46d313', 0, -1, -21, { s: 0.9 }),
    pfDecor('pf/vietnam-maps/fansipan_peak/window-panel-37ba8e', 0, 4.2, -16.84, { s: 12 }),
    ...lamps.map(([x, y, z]) => pfDecor('pf/vietnam-maps/fansipan_peak/wall-lantern-abf2b1', x, y, z, { s: 1.5 })),
    ...[-29, -24, -19, 19, 24, 29].map((x, i) => pfDecor('pf/vietnam-maps/fansipan_peak/rock-outcrop-158ac3', x, -8 - i % 2 * 2, 23, { s: 5.8 })),
  ],
  sweepers: [{ a: 'pf/vietnam-maps/fansipan_peak/gondola-cabin-c05230', from: [-18.2, -5.2], to: [18.2, -5.2], size: [1.6, 3.4, 1.63], y: 0.6, period: 22, phase: 0, fixed: true }],
  mechanics: [{ id: 'peak_ice', kind: 'ice_cycle', periodSec: 16, activeSec: 7, frictionMul: 0.22, boxIndices: [0] }],
  theme: { sky: '#b8d5ec', fog: '#b8d5ec', water: null, colors: { floor: '#dbe5ec', wall: '#485a69', platform: '#a0b4bf', stair: '#a0b4bf' } },
});
