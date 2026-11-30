import { pfDecor, slab, type V3 } from '../mapkit';
import { points, survival, terrainBoxes, waveArena } from './wave1-kit';
import { haLongTerrain } from './wave1-terrain-data';

const id = 'ha_long_bay';
const drops: V3[] = [[-12, 0.4, 0], [12, 0.4, 0], [0, 0.4, 0], [0, 0.4, 7]];
const bridges = [-7.5, 7.5].flatMap(x => Array.from({ length: 3 }, (_, i) => slab('bridge', x + (i - 1) * 1.4, 0, 1.42, 5, 0, 0.35)));
export const HA_LONG_BAY = waveArena({
  id, name: 'Vịnh Hạ Long', tag: 'Cầu gỗ sập theo nhịp', half: 31, modes: survival, sky: 'day', below: 'water',
  ...points(14, 4.8, 0, drops),
  boxes: [
    slab('island', -15, 0, 12, 25, 0, 3), slab('island', 15, 0, 12, 25, 0, 3),
    slab('island', 0, 0, 12, 27, 0, 3),
    ...bridges,
    slab('dock', -7.5, 7, 3.2, 3.7), slab('dock', 7.5, 7, 3.2, 3.7),
    ...terrainBoxes(haLongTerrain),
  ],
  props: [
    { a: haLongTerrain.asset, p: [0, 0.008, 0] },
    ...[-15, 0, 15].map((x): { a: string; p: V3 } => ({ a: 'vietnam-terrain/ha-long-limestone-shore', p: [x, -3.9, 0] })),
    ...[[-20, -14, 3.9], [-15, -17, 2.6], [-9, -19, 3.1], [3, -17, 3.6], [18, -18, 4.2], [24, -12, 2.7], [24, 11, 3.6], [-24, 13, 3.1], [-21, -31, 4.6], [-6, -29, 4.1], [9, -32, 4.9], [29, -24, 3.7]].map(([x, z, s]) =>
      pfDecor('pf/vietnam-maps/ha_long_bay/sea-stack-369791', x, -2, z, { s, ry: x / 10 })),
    pfDecor('pf/vietnam-maps/ha_long_bay/covered-wooden-bridge-eaca64', 4, -1.8, -24, { s: 0.85, ry: Math.PI / 2 }),
    pfDecor('pf/vietnam-maps/ha_long_bay/wooden-rowboat-916981', -13, -1.75, 14, { s: 1.4, ry: 0.5 }),
  ],
  mechanics: [{ id: 'bay_bridge', kind: 'break_floor', boxIndices: bridges.map((_, i) => i + 3), trigger: 'timer', warnSec: 3 }],
  theme: { sky: '#b9dedc', fog: '#b3d2cb', water: '#287b72', colors: { island: '#bdc2a0', dock: '#aa7650', bridge: '#d6a56c' } },
});
