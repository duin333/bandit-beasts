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
    ...[-1, 1].flatMap(x => [-17.5, 17.5].map(z => pfDecor('pf/vietnam-maps/cai_rang_market/flat-river-boat-6bac37', x * 16.6, -0.95, z, { s: 1.55, ry: x * 0.55 }))),
  ],
  mechanics: [{ id: 'market_boats', kind: 'floating_boats', moverIndices: [0, 1, 2, 3], bobAmp: 0.18, driftOutPerSec: 0.065 }],
  theme: { sky: '#ffe1ae', fog: '#efcf9d', water: '#657a53', colors: { dock: '#a26a47' } },
});
