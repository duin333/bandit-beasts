import { box, pfDecor, slab, type V3 } from '../mapkit';
import { ascent, points, survival, waveArena } from './wave1-kit';

const id = 'cam_ranh_sub';
const drops: V3[] = [[-8, 0.4, 4.5], [8, 0.4, 4.5], [0, 2.8, 0], [0, 0.4, 5]];
export const CAM_RANH_SUB = waveArena({
  id, name: 'Tàu Ngầm Cam Ranh', tag: 'Nước dâng · lên tháp', half: 27, modes: survival, sky: 'morning', below: 'water',
  ...points(11, 3.1, 0, drops),
  boxes: [
    slab('dock', 0, 0, 39, 14, 0, 1.2),
    slab('dock', -21.5, 0, 4, 8, 0, 1.3), slab('dock', 21.5, 0, 4, 8, 0, 1.3),
    box('platform', 0, 1.2, 0, 7, 2.4, 6),
    ...ascent(-9.5, 0, 1, 24, 2.4, 4, 0.25), ...ascent(9.5, 0, -1, 24, 2.4, 4, 0.25),
    box('block', 0, -1.6, 0, 46, 4.2, 15.4, { ghost: true, stretchModel: true, m: 'pf/vietnam-maps/cam_ranh_sub/one-person-submarine-0b9d14' }),
    box('wall', 0.2, 3.15, -1.98, 3, 1.5, 0.36),
  ],
  props: [
    { a: 'vietnam-terrain/cam-ranh-headland', p: [-25, -6.7, -25], ry: 0.25, s: 1.55 },
    { a: 'vietnam-terrain/cam-ranh-headland', p: [23, -6.9, -32], ry: -0.42, s: 1.48 },
    { a: 'vietnam-terrain/cam-ranh-headland', p: [1, -8.2, -42], ry: 0.14, s: 1.45 },
    pfDecor('pf/vietnam-maps/cam_ranh_sub/one-person-submarine-0b9d14', 0, 2.47, -1.85, { s: 1.45, ry: Math.PI / 2 }),
    pfDecor('pf/vietnam-maps/cam_ranh_sub/small-fishing-boat-4ac0e3', -12, -2.7, 14, { ry: 0.66 }),
    pfDecor('pf/vietnam-maps/cam_ranh_sub/small-fishing-boat-4ac0e3', 13, -2.7, -15, { ry: -0.6 }),
  ],
  mechanics: [{ id: 'cam_tide', kind: 'tide_submerge', baseY: -2.2, peakY: 1.32, safeY: 2.4, periodSec: 18, warnSec: 3, riseSec: 2.5, holdSec: 3, pushForce: 7 }],
  theme: { sky: '#98c7de', fog: '#a8cddb', water: '#256783', colors: { dock: '#536972', platform: '#536975', stair: '#728b8d', wall: '#e4aa49' } },
});
