import { box, pfDecor, slab } from '../mapkit';
import { points, survival, waveArena, waterDrops } from './wave1-kit';

const id = 'cai_rang_market';
const movers = [-1, 1].flatMap(side => [-7, 7].map((z, i) => ({
  size: [7, 1.25, 11] as [number, number, number],
  from: [side * 10.2, -0.68, z] as [number, number, number],
  to: [side * 11.4, -0.68, z + (i ? 0.8 : -0.8)] as [number, number, number],
  period: 10, phase: (i + Number(side > 0)) / 4, c: '#9c6039',
  m: 'pf/vietnam-maps/cai_rang_market/dock-cargo-barge-69dc4b',
})));
export const CAI_RANG_MARKET = waveArena({
  id, name: 'Chợ Nổi Cái Răng', tag: 'Ghe nổi bob · dạt ra xa', half: 28, modes: survival, sky: 'morning', below: 'water',
  ...points(3, 12, 0, waterDrops(5)),
  boxes: [
    slab('dock', 0, 0, 14.8, 40, 0, 1.15), slab('dock', 0, 0, 23, 3.4, 0, 0.85),
    ...[-7, 7].map(z => slab('dock', 0, z, 20, 3.2, 0, 0.85)),
    ...[-1, 1].flatMap(side => [-12, 12].flatMap(z => [
      box('block', side * 7.1, 2.15, z, 0.13, 4.3, 0.13, { ghost: true, c: '#744c2c' }),
      box('block', side * 7.1, 3.82, z + 0.32, 0.28, 0.43, 0.48, { ghost: true, c: '#eab64e' }),
    ])),
  ],
  movers,
  props: [
    ...[-18.1, 18.1].flatMap(z => [-5.25, 5.25].map(x => pfDecor('pf/vietnam-maps/cai_rang_market/basket-of-produce-7420cf', x, 0, z, { s: 2.1 }))),
    // Authentic Mekong ghe bầu sampans with painted bow eyes, arched canopies & cây bẹo fruit poles
    { a: 'vietnam-terrain/cai-rang-sampan', p: [-18, -1.6, -19], ry: 0.45, s: 1.45 },
    { a: 'vietnam-terrain/cai-rang-sampan', p: [19, -1.6, -18], ry: -0.55, s: 1.45 },
    { a: 'vietnam-terrain/cai-rang-sampan', p: [-20, -1.6, 18], ry: 2.5, s: 1.4 },
    { a: 'vietnam-terrain/cai-rang-sampan', p: [20, -1.6, 19], ry: -2.4, s: 1.4 },
    { a: 'vietnam-terrain/cai-rang-sampan', p: [-32, -1.6, -4], ry: 0.2, s: 1.5 },
    { a: 'vietnam-terrain/cai-rang-sampan', p: [33, -1.6, 5], ry: -2.9, s: 1.5 },
    pfDecor('pf/vietnam-maps/shared/caique-fishing-boat-262c24', -34, -1.7, -28, { s: 1.4, ry: 0.6 }),
    pfDecor('pf/vietnam-maps/shared/caique-fishing-boat-262c24', 36, -1.7, -26, { s: 1.4, ry: -0.7 }),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', -26, -1.45, 2, { s: 1.7, ry: 0.25 }),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', 27, -1.45, -3, { s: 1.7, ry: -0.35 }),
    // Lush smooth Mekong riverbanks lining BOTH sides of the wide Can Tho river
    { a: 'vietnam-terrain/mekong-riverbank', p: [-64, -3.5, -24], ry: Math.PI / 2, s: 1.45 },
    { a: 'vietnam-terrain/mekong-riverbank', p: [-64, -3.5, 42], ry: Math.PI / 2, s: 1.45 },
    { a: 'vietnam-terrain/mekong-riverbank', p: [64, -3.5, -24], ry: -Math.PI / 2, s: 1.45 },
    { a: 'vietnam-terrain/mekong-riverbank', p: [64, -3.5, 42], ry: -Math.PI / 2, s: 1.45 },
    { a: 'vietnam-terrain/mekong-riverbank', p: [0, -4.0, -82], ry: 0, s: 1.9 },
    // Polyfork Minka traditional timber houses solidly grounded along the Mekong riverbanks (replaces boxy Blender houses!)
    ...[-42, -14, 16, 44].map(x => pfDecor('pf/vietnam-maps/shared/minka-farmhouse-680475', x, -0.9, -76, { s: 1.45 })),
    ...[-28, 12, 46].flatMap(z => [
      pfDecor('pf/vietnam-maps/shared/minka-farmhouse-680475', -60, -0.9, z, { s: 1.35, ry: Math.PI / 2 }),
      pfDecor('pf/vietnam-maps/shared/minka-farmhouse-680475', 60, -0.9, z, { s: 1.35, ry: -Math.PI / 2 }),
    ]),
    // Tall riverside coconut palms rooted along the distant banks
    ...[-52, -26, 0, 26, 52].map(x => pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x, -1.6, -72, { s: 2.2, ry: x * 0.1 })),
    ...[-40, -10, 20, 48].flatMap(z => [
      pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', -55, -1.6, z, { s: 2.0, ry: z * 0.1 }),
      pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', 55, -1.6, z, { s: 2.0, ry: -z * 0.1 }),
    ]),
  ],
  mechanics: [{ id: 'market_boats', kind: 'floating_boats', moverIndices: [0, 1, 2, 3], bobAmp: 0.18, driftOutPerSec: 0.065 }],
  theme: { sky: '#ffe1ae', fog: '#efcf9d', water: '#657a53', colors: { dock: '#a26a47' } },
});
