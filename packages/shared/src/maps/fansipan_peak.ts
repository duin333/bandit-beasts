import { box, pfDecor, slab, type V3 } from '../mapkit';
import { ascent, points, survival, waveArena } from './wave1-kit';

const id = 'fansipan_peak';
const drops: V3[] = [[-7, 0.4, 0], [7, 0.4, 0], [0, 0.4, -7], [0, 0.4, 7]];
export const FANSIPAN_PEAK = waveArena({
  id, name: 'Đỉnh Fansipan', tag: 'Sàn băng · biển mây 3.143m', half: 29, modes: survival, sky: 'day', below: 'clouds',
  ...points(12, 9, 0, drops),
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
  ],
  props: [
    // Rebuilt open-air Fansipan summit: emerald peak, lower glass station, cliffside temple, 3,143m pyramid & 5-point star Vietnam flag (bbox.min.y=-28)
    { a: 'vietnam-terrain/fansipan-summit-landmark', p: [0, -28.0, 0] },
    // Polyfork steel cable-car pylons anchoring both ends of the twin haul cables (s=0.65 -> sheave height exactly 8.0*0.65 = 5.20m!)
    pfDecor('pf/vietnam-maps/fansipan_peak/lift-pylon-4e4385', -20.0, 0, -6.37, { s: 0.65, ry: Math.PI / 2 }),
    pfDecor('pf/vietnam-maps/fansipan_peak/lift-pylon-4e4385', 20.0, 0, -6.37, { s: 0.65, ry: Math.PI / 2 }),
    // Polyfork Buddhist Temple Hall (Bích Vân Thiền Tự) on the left cliff terrace & Bell Tower (Đại Hồng Chung) on rear deck
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', -27.5, -3.4, 2.5, { s: 1.05, ry: Math.PI / 2 }),
    pfDecor('pf/vietnam-maps/shared/temple-bell-tower-745387', -10.5, 1.45, -23.5, { s: 1.05 }),
    pfDecor('pf/vietnam-maps/shared/stone-lantern-d56d0a', -18.2, 0, -14.2, { s: 1.3 }),
    pfDecor('pf/vietnam-maps/shared/stone-lantern-d56d0a', 18.2, 0, -14.2, { s: 1.3 }),
    // Smooth Hoang Lien Son emerald ridges + billowy Sea of White Clouds below (bbox.min.y=-33.783)
    { a: 'vietnam-terrain/hoang-lien-peaks', p: [0, -33.783, 0], ry: 0, s: 1 },
  ],
  // Polyfork gondola cabin clamped flush onto the y=5.20m active haul cable (0.55 + 4.65 = 5.20m!)
  sweepers: [{ a: 'pf/vietnam-maps/fansipan_peak/gondola-cabin-c05230', from: [-18.2, -5.2], to: [18.2, -5.2], size: [1.75, 4.65, 1.78], y: 0.55, period: 22, phase: 0, fixed: true }],
  mechanics: [{ id: 'peak_ice', kind: 'ice_cycle', periodSec: 16, activeSec: 7, frictionMul: 0.22, boxIndices: [0] }],
  theme: { sky: '#5a9be0', fog: '#cfe2f3', water: null, colors: { floor: '#cfd6dc', wall: '#7c848b', platform: '#b4bec7', stair: '#b4bec7' } },
});
