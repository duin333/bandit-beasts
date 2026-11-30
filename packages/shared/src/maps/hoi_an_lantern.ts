import { box, pfDecor, slab, type V3 } from '../mapkit';
import { points, terrainBoxes, waveArena } from './wave1-kit';
import { hoiAnTerrain } from './wave1-terrain-data';

const id = 'hoi_an_lantern';
const drops: V3[] = [[-9, 1.8, -3], [9, 1.8, -3], [0, 1.8, -7], [0, 1.8, 5]];
const pi = Math.PI;
export const HOI_AN_LANTERN = waveArena({
  id, name: 'Phố Cổ Hội An', tag: 'Nước lũ · bến thoát luân phiên', half: 29, modes: ['last_stand', 'chaos_lab', 'heist_rush'], sky: 'night', below: 'water',
  ...points(13, 7, 1.4, drops),
  boxes: [
    slab('floor', 0, -3, 40, 26, 1.4, 2),
    slab('dock', 0, 13, 38, 6, 1.4, 1.1),
    slab('dock', -13, 18.4, 8.6, 6.5, 1.4, 1.1), slab('dock', 13, 18.4, 8.6, 6.5, 1.4, 1.1),
    ...terrainBoxes(hoiAnTerrain),
    slab('dock', 0, 22, 8, 2.1, 0, 0.8),
    ...[-8.3, 8.3].map(x => box('wall', x, 2.52, -11.3, 4.8, 2.24, 0.5, { c: '#a96741' })),
    box('wall', 0, 3.6, -16, 40, 4.4, 0.36),
    ...[-19.9, 19.9].map(x => box('wall', x, 3.6, -3, 0.36, 4.4, 26)),
    ...[-13, -6.5, 0, 6.5, 13].map(x => box('wall', x, 5.9, -14.6, 6.5, 0.24, 2.6)),
    ...[-9, 2].map(z => box('block', 0, 5.52, z, 39.8, 0.06, 0.06, { ghost: true, c: '#4d342b' })),
  ],
  props: [
    { a: hoiAnTerrain.asset, p: [0, 0.008, 0] },
    ...[-14, -7, 0, 7, 14].flatMap(x => [
      pfDecor('pf/vietnam-maps/hoi_an_lantern/village-shopfront-d3088e', x, 1.4, -15.5, { s: 1.45 }),
      pfDecor('pf/vietnam-maps/hoi_an_lantern/tiled-roof-section-6f1121', x, 5.64, -15.3, { s: 1.75 }),
      ...[-9, 2].map(z => pfDecor('pf/vietnam-maps/hoi_an_lantern/paper-lantern-3387e9', x, 5.15, z, { s: 3.4 })),
    ]),
    ...[-1, 1].flatMap(side => [-10, 0, 7].map(z => pfDecor('pf/vietnam-maps/hoi_an_lantern/tiled-roof-section-6f1121', side * 19.2, 5.6, z, { s: 1.75, ry: side * pi / 2 }))),
    ...[-13, 13].map(x => pfDecor('pf/vietnam-maps/hoi_an_lantern/flat-river-boat-6bac37', x + Math.sign(x) * 4.2, -0.9, 17.5, { s: 1.8 })),
    pfDecor('pf/vietnam-maps/hoi_an_lantern/covered-wooden-bridge-eaca64', 0, -0.7, 25.1, { s: 0.8, ry: pi / 2 }),
  ],
  mechanics: [
    { id: 'hoai_flood', kind: 'tide_submerge', baseY: -1.2, peakY: 0.8, safeY: 1.35, periodSec: 19, warnSec: 3, riseSec: 2, holdSec: 4, pushForce: 5 },
    { id: 'boat_gate', kind: 'escape_gate', gates: [{ pos: [-13, 1.4, 17.4], radius: 2.45, label: 'Bến Tây' }, { pos: [13, 1.4, 17.4], radius: 2.45, label: 'Bến Đông' }], openSec: 8, rotateSec: 12 },
  ],
  theme: { sky: '#353c63', fog: '#66506d', water: '#355979', colors: { floor: '#c09965', wall: '#c2824b', dock: '#9c613e' } },
});
