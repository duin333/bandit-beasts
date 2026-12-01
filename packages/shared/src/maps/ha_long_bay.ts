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
    // Tropical palms framing the playable limestone islands
    pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', -19.5, 0, -10.5, { s: 1.25, ry: 0.4 }),
    pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', 19.5, 0, -10.5, { s: 1.3, ry: -0.6 }),
    pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', -19.5, 0, 10.2, { s: 1.1, ry: 1.8 }),
    // Iconic crimson-sailed Ha Long wooden junk boats + Polyfork coastal fishing boats in the bay
    { a: 'vietnam-terrain/ha-long-junk', p: [-28, -2.4, -22], ry: 0.65, s: 1.45 },
    { a: 'vietnam-terrain/ha-long-junk', p: [34, -2.4, -14], ry: -1.1, s: 1.35 },
    pfDecor('pf/vietnam-maps/ha_long_bay/wooden-rowboat-916981', -13, -1.75, 16, { s: 1.4, ry: 0.5 }),
    pfDecor('pf/vietnam-maps/shared/small-fishing-boat-4ac0e3', -31, -2.45, 14, { s: 1.35, ry: 0.7 }),
    pfDecor('pf/vietnam-maps/shared/small-fishing-boat-4ac0e3', 32, -2.45, 17, { s: 1.35, ry: -0.9 }),
    // Mid-ground sculpted limestone karst islets with emerald forest crowns (32-65m)
    ...[
      [-42, -32, 1.55, 0.3], [-16, -38, 1.4, 1.2], [14, -40, 1.65, -0.5], [44, -30, 1.5, 0.8],
      [-48, 12, 1.35, 2.1], [48, 16, 1.45, -1.4],
    ].map(([x, z, s, ry]) => ({ a: 'vietnam-terrain/ha-long-karst', p: [x, -2.6, z] as V3, s, ry })),
    // Far-ground Ha Long Bay karst horizon panorama (78-145m)
    ...[
      [-92, -74, 2.5, 0.4], [-48, -88, 2.8, 1.6], [-4, -98, 3.1, -0.8], [46, -86, 2.7, 2.2], [94, -72, 2.6, -0.3],
      [-115, -18, 2.3, 1.1], [116, -15, 2.4, -1.7], [-76, 56, 2.1, 0.9], [78, 54, 2.2, -0.6],
    ].map(([x, z, s, ry]) => ({ a: 'vietnam-terrain/ha-long-karst', p: [x, -3.0, z] as V3, s, ry })),
  ],
  mechanics: [{ id: 'bay_bridge', kind: 'break_floor', boxIndices: bridges.map((_, i) => i + 3), trigger: 'timer', warnSec: 3 }],
  theme: { sky: '#b9dedc', fog: '#b3d2cb', water: '#287b72', colors: { island: '#bdc2a0', dock: '#aa7650', bridge: '#d6a56c' } },
});
