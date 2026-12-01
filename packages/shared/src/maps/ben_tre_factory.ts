import { box, pfDecor, slab, type V3 } from '../mapkit';
import { ascent, points, waveArena } from './wave1-kit';

const id = 'ben_tre_factory';
const pi = Math.PI;
const drops: V3[] = [[0, 0.8, 0], [-10, 0.8, -8], [10, 0.8, 8], [-10, 0.8, 8], [10, 0.8, -8]];

/**
 * A4.6 — Xưởng Kẹo Dừa Bến Tre (Ben Tre Mekong Riverside Candy Factory)
 * Open-air tropical Mekong riverside coconut-candy workshop (no boxy walls/ceiling!),
 * surrounded by Mekong river water (below: 'water'), lush coconut palm groves, wooden stilt houses & riverboats!
 * Features 2-tier conveyor push zones, levers, Polyfork conveyors, candy packing houses, cauldrons,
 * syrup tanks, candy piles, team vaults & warehouse pallets.
 */
export const BEN_TRE_FACTORY = waveArena({
  id,
  name: 'Xưởng Kẹo Dừa Bến Tre',
  tag: 'Kẹo dừa · băng chuyền 2 tầng · bến sông',
  half: 29,
  modes: ['team_score', 'heist_rush'],
  targetScore: 100,
  enclosed: false,
  sky: 'day',
  below: 'floor',
  ...points(13, 12, 0, drops),
  boxes: [
    // Main riverside timber-and-concrete factory deck over Mekong river (48x38m)
    slab('dock', 0, 0, 48, 38, 0, 1.4, { c: '#d6be96' }),
    // Two upper mezzanine catwalks (y = 2.0m) along North & South lines, 5-step smooth stairs (0.40m rise <= 0.40m)
    slab('platform', 0, -15.5, 24, 6, 2.0, 0.4, { c: '#8d6e4e' }),
    slab('platform', 0, 15.5, 24, 6, 2.0, 0.4, { c: '#8d6e4e' }),
    ...ascent(-17, -15.5, 1, 5, 2.0, 3.6, 1.0),
    ...ascent(17, -15.5, -1, 5, 2.0, 3.6, 1.0),
    ...ascent(-17, 15.5, 1, 5, 2.0, 3.6, 1.0),
    ...ascent(17, 15.5, -1, 5, 2.0, 3.6, 1.0),
    // Tall invisible 12m perimeter boundary colliders around 48x38m factory deck so players cannot walk or jump out!
    box('wall', 0, 6.0, -19.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', 0, 6.0, 19.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', -24.2, 6.0, 0, 0.5, 12.0, 38.8, { hidden: true }),
    box('wall', 24.2, 6.0, 0, 0.5, 12.0, 38.8, { hidden: true }),
    // Symmetrical boiler/packing cover stations (outside 10x10m center, >= 3.6m clear corridors)
    box('wall', -11, 1.1, -6.5, 3.0, 2.2, 1.6, { cover: true, c: '#9e6238' }),
    box('wall', 11, 1.1, -6.5, 3.0, 2.2, 1.6, { cover: true, c: '#9e6238' }),
    box('wall', -11, 1.1, 6.5, 3.0, 2.2, 1.6, { cover: true, c: '#9e6238' }),
    box('wall', 11, 1.1, 6.5, 3.0, 2.2, 1.6, { cover: true, c: '#9e6238' }),
  ],
  zones: [
    // Lower tier conveyor belts flanking center (North pushes East +X, South pushes West -X)
    { k: 'push', c: [0, -8.5], size: [22, 3.0], y: [-0.3, 0.6], v: [5.5, 0, 0] },
    { k: 'push', c: [0, 8.5], size: [22, 3.0], y: [-0.3, 0.6], v: [-5.5, 0, 0] },
    // Upper tier mezzanine candy chutes
    { k: 'push', c: [0, -15.5], size: [18, 2.6], y: [1.7, 2.6], v: [5.0, 0, 0] },
    { k: 'push', c: [0, 15.5], size: [18, 2.6], y: [1.7, 2.6], v: [-5.0, 0, 0] },
  ],
  levers: [
    {
      pos: [-7.5, 0, -11.2],
      shut: [box('wall', 0, 1.0, -8.5, 0.8, 2.0, 2.8, { c: '#d97a2b' })],
      open: [box('wall', 0, 1.0, 8.5, 0.8, 2.0, 2.8, { c: '#2fa86a' })],
    },
    { pos: [7.5, 0, 11.2], shut: [], open: [], link: 0 },
  ],
  props: [
    // Grounded 200m Ben Tre coconut-grove riverbanks flanking the Mekong river canal (NO open ocean!)
    { a: 'vietnam-terrain/ben-tre-river-ground', p: [0, -0.45, 0] },
    // Polyfork 7.5m Industrial Conveyors & Inclined Loaders along both candy production lines
    ...[-6, 6].flatMap(x => [
      pfDecor('pf/vietnam-maps/ben_tre_factory/x-ray-baggage-conveyor-b3d1cc', x, 0, -10.8, { s: 0.95 }),
      pfDecor('pf/vietnam-maps/ben_tre_factory/x-ray-baggage-conveyor-b3d1cc', x, 0, 10.8, { ry: pi, s: 0.95 }),
      pfDecor('pf/vietnam-maps/ben_tre_factory/regolith-conveyor-b8a9fa', x, 2.0, -17.4, { s: 0.85 }),
      pfDecor('pf/vietnam-maps/ben_tre_factory/regolith-conveyor-b8a9fa', x, 2.0, 17.4, { ry: pi, s: 0.85 }),
    ]),
    // Polyfork Candy Packing Houses anchoring both East & West shipping goals + Reused Team Vaults
    pfDecor('pf/vietnam-maps/ben_tre_factory/candy-shop-39a917', -21.8, 0, 0, { ry: pi / 2, s: 1.1 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/candy-shop-39a917', 21.8, 0, 0, { ry: -pi / 2, s: 1.1 }),
    { a: 'vault', p: [-18.5, 0, -12.5], ry: pi / 4, s: 0.95 },
    { a: 'vault', p: [18.5, 0, 12.5], ry: -3 * pi / 4, s: 0.95 },
    // Polyfork Bronze Coconut-Milk Cooking Cauldrons + Syrup Vats
    pfDecor('pf/vietnam-maps/ben_tre_factory/bronze-tripod-cauldron-7ee4ba', -11, 2.2, -6.5, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/bronze-tripod-cauldron-7ee4ba', 11, 2.2, -6.5, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/bronze-tripod-cauldron-7ee4ba', -11, 2.2, 6.5, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/bronze-tripod-cauldron-7ee4ba', 11, 2.2, 6.5, { s: 1.2 }),
    ...[-15, 15].flatMap(x => [
      pfDecor('pf/vietnam-maps/ben_tre_factory/rooftop-water-tank-5c6c16', x, 0, -17.2, { s: 1.65 }),
      pfDecor('pf/vietnam-maps/ben_tre_factory/rooftop-water-tank-5c6c16', x, 0, 17.2, { ry: pi, s: 1.65 }),
    ]),
    // Candy Bowls, Wrapped Candy Piles, Cotton Candy Carts, Warehouse Pallets, IBC Totes & Safety Barriers
    pfDecor('pf/vietnam-maps/ben_tre_factory/please-take-one-candy-2eed38', -16.5, 0, -4.5, { s: 2.6 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/please-take-one-candy-2eed38', 16.5, 0, 4.5, { s: 2.6 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/pile-of-wrapped-candy-7fe300', -17, 0, 4.5, { s: 3.4 }),
    pfDecor('pf/vietnam-maps/ben_tre_factory/pile-of-wrapped-candy-7fe300', 17, 0, -4.5, { s: 3.4 }),
    pfDecor('pf/this-is-a-whimsical-dd1bde/cotton-candy-cart-b6ab7d', -21, 0, -14, { ry: pi / 2, s: 1.05 }),
    pfDecor('pf/this-is-a-whimsical-dd1bde/cotton-candy-cart-b6ab7d', 21, 0, 14, { ry: -pi / 2, s: 1.05 }),
    ...[-7, 7].flatMap(z => [
      pfDecor('pf/warehouse-and-logistics-activity-f7e79d/stretch-wrapped-pallet-load-b4169b', -21.5, 0, z, { s: 1.15 }),
      pfDecor('pf/warehouse-and-logistics-activity-f7e79d/stretch-wrapped-pallet-load-b4169b', 21.5, 0, z, { s: 1.15 }),
    ]),
    pfDecor('pf/warehouse-and-logistics-activity-f7e79d/ibc-tote-88385a', -21.5, 0, 10.5, { s: 1.25 }),
    pfDecor('pf/warehouse-and-logistics-activity-f7e79d/ibc-tote-88385a', 21.5, 0, -10.5, { s: 1.25 }),
    ...[-6, 0, 6].flatMap(x => [
      pfDecor('pf/warehouse-and-logistics-activity-f7e79d/pedestrian-safety-barrier-run-2afeca', x, 2.0, -12.8, { s: 1.0 }),
      pfDecor('pf/warehouse-and-logistics-activity-f7e79d/pedestrian-safety-barrier-run-2afeca', x, 2.0, 12.8, { ry: pi, s: 1.0 }),
    ]),
    // Polyfork Riverside Wooden Fence tightly overlapping around all 4 factory dock edges with ZERO gaps!
    ...Array.from({ length: 23 }, (_, i) => -23.65 + i * 2.15).flatMap(x => [
      pfDecor('pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7', x, 0, -19.0, { s: 1.15 }),
      pfDecor('pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7', x, 0, 19.0, { ry: pi, s: 1.15 }),
    ]),
    ...Array.from({ length: 18 }, (_, i) => -18.275 + i * 2.15).flatMap(z => [
      pfDecor('pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7', -24.0, 0, z, { ry: pi / 2, s: 1.15 }),
      pfDecor('pf/medieval-village-kit-ca0b43/wooden-fence-3d8ee7', 24.0, 0, z, { ry: -pi / 2, s: 1.15 }),
    ]),
    // Dense 360° Ben Tre Mekong Coconut Forest, Wooden Stilt Village & Riverboats on ALL green riverbanks!
    ...[-21.5, -18.5, 18.5, 21.5].flatMap(x => [-16.5, 16.5].map(z => pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x, 0, z, { s: 1.35 }))),
    ...[-60, -48, -36, -24, -12, 0, 12, 24, 36, 48, 60].flatMap(x => [
      pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x, 0, -28, { s: 1.85 }),
      pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x + 5, 0, -42, { s: 2.0 }),
    ]),
    ...[-52, -40, 40, 52].flatMap(x => [-18, -6, 6, 18].map(z =>
      pfDecor('pf/vietnam-maps/shared/palm-tree-a307da', x, 0, z, { s: 1.75 }))),
    ...[-44, -22, 0, 22, 44].map(x =>
      pfDecor('pf/vietnam-maps/shared/minka-farmhouse-680475', x, 0, -34, { ry: x < 0 ? 0.15 : -0.15, s: 1.25 })),
    pfDecor('pf/medieval-village-kit-ca0b43/thatched-cottage-0e63f5', -46, 0, -8, { ry: pi / 2, s: 1.4 }),
    pfDecor('pf/medieval-village-kit-ca0b43/thatched-cottage-0e63f5', 46, 0, -8, { ry: -pi / 2, s: 1.4 }),
    pfDecor('pf/vietnam-maps/shared/minka-farmhouse-680475', -48, 0, 10, { ry: pi / 2, s: 1.25 }),
    pfDecor('pf/vietnam-maps/shared/minka-farmhouse-680475', 48, 0, 10, { ry: -pi / 2, s: 1.25 }),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', -29, -0.35, -4, { ry: pi / 2, s: 1.7 }),
    pfDecor('pf/vietnam-maps/shared/flat-river-boat-6bac37', 29, -0.35, 4, { ry: -pi / 2, s: 1.7 }),
    pfDecor('pf/vietnam-maps/shared/caique-fishing-boat-262c24', -29, -0.35, -18, { ry: 0.4, s: 1.3 }),
    pfDecor('pf/vietnam-maps/shared/caique-fishing-boat-262c24', 29, -0.35, -18, { ry: -0.4, s: 1.3 }),
  ],
  mechanics: [
    {
      id: 'giant_candy',
      kind: 'score_ball',
      variant: 'candy',
      spawn: [0, 0.9, 0],
      radius: 0.65,
      points: 20,
      goals: [
        { team: 0, pos: [20.2, 1.0, 0], size: [2.4, 2.4, 5.0] },
        { team: 1, pos: [-20.2, 1.0, 0], size: [2.4, 2.4, 5.0] },
      ],
    },
    {
      id: 'factory_gate',
      kind: 'escape_gate',
      gates: [
        { pos: [19.5, 0, -12.5], radius: 2.5, label: 'Bến Xuồng Đông' },
        { pos: [-19.5, 0, 12.5], radius: 2.5, label: 'Bến Xuồng Tây' },
      ],
      openSec: 9,
      rotateSec: 13,
    },
  ],
  theme: {
    sky: '#6ec4eb',
    fog: '#c4e3ed',
    water: '#3c858c',
    colors: { floor: '#d6be96', dock: '#d6be96', wall: '#c9a46d', platform: '#8d6e4e' },
  },
});
