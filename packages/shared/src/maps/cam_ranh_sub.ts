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
    box('wall', 0.2, 3.15, -1.98, 3, 1.5, 0.36),
  ],
  props: [
    // Iconic Kilo-class submarine hull & conning tower wrapping the arena deck
    { a: 'vietnam-terrain/cam-ranh-sub-hull', p: [0, 0, 0] },
    // Natural coastal mountain ridges enclosing Cam Ranh Bay (mid & far)
    { a: 'vietnam-terrain/cam-ranh-headland', p: [-62, 0, -56], ry: 0.45, s: 1.15 },
    { a: 'vietnam-terrain/cam-ranh-headland', p: [64, 0, -58], ry: -0.45, s: 1.15 },
    { a: 'vietnam-terrain/cam-ranh-headland', p: [0, 0, -96], ry: 0.05, s: 1.45 },
    { a: 'vietnam-terrain/cam-ranh-headland', p: [-102, 0, 8], ry: 1.45, s: 1.3 },
    { a: 'vietnam-terrain/cam-ranh-headland', p: [104, 0, 10], ry: -1.45, s: 1.3 },
    pfDecor('pf/vietnam-maps/shared/old-lighthouse-48ca6c', -38, -2.5, -34, { s: 1.15, ry: 0.4 }),
    pfDecor('pf/vietnam-maps/shared/dock-cargo-crane-ccd97f', 40, -2.4, -32, { s: 1.8, ry: -0.8 }),
    pfDecor('pf/vietnam-maps/shared/caique-fishing-boat-262c24', -26, -2.6, 22, { s: 1.3, ry: 0.9 }),
    pfDecor('pf/vietnam-maps/cam_ranh_sub/small-fishing-boat-4ac0e3', 28, -2.6, 18, { s: 1.15, ry: -0.7 }),
  ],
  mechanics: [{ id: 'cam_tide', kind: 'tide_submerge', baseY: -2.2, peakY: 1.32, safeY: 2.4, periodSec: 18, warnSec: 3, riseSec: 2.5, holdSec: 3, pushForce: 7 }],
  theme: { sky: '#98c7de', fog: '#a8cddb', water: '#256783', colors: { dock: '#536972', platform: '#536975', stair: '#728b8d', wall: '#e4aa49' } },
});
