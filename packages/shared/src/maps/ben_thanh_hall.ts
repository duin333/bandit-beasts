import { box, pfDecor, slab, type V3 } from '../mapkit';
import { points, waveArena } from './wave1-kit';

const id = 'ben_thanh_hall';
const pi = Math.PI;
const drops: V3[] = [[0, 0.8, 0], [-10, 0.8, -8], [10, 0.8, -8], [-10, 0.8, 8], [10, 0.8, 8]];

/**
 * A4.3 — Chợ Bến Thành (Ben Thanh Market & Quách Thị Trang Square)
 * Open-air colonial market plaza (no boxy walls/ceiling!) showing blue Saigon sky & District 1 skyline.
 * Iconic Ben Thanh Clock Tower Gate, 6 Polyfork market stalls on 3 axes, team vaults, East/West welcome arches,
 * and surrounding Saigon shophouses, skyscrapers, trees, street lamps & vans.
 */
export const BEN_THANH_HALL = waveArena({
  id,
  name: 'Chợ Bến Thành',
  tag: '4 cổng luân phiên · sạp chợ 3 trục',
  half: 29,
  modes: ['heist_rush', 'team_score'],
  targetScore: 100,
  enclosed: false,
  sky: 'day',
  below: 'floor',
  ...points(13, 12, 0, drops),
  boxes: [
    // Main tiled market plaza floor (46x42m)
    slab('floor', 0, 0, 46, 42, 0, 1.4, { c: '#d8c7a8' }),
    // Tall invisible 12m perimeter boundary colliders around full 46x42m market plaza so players cannot walk or jump out!
    box('wall', 0, 6.0, -21.2, 46.6, 12.0, 0.5, { hidden: true }),
    box('wall', 0, 6.0, 21.2, 46.6, 12.0, 0.5, { hidden: true }),
    box('wall', -23.2, 6.0, 0, 0.5, 12.0, 42.8, { hidden: true }),
    box('wall', 23.2, 6.0, 0, 0.5, 12.0, 42.8, { hidden: true }),
    // Organized 3-axis market stall colliders (hidden so Polyfork market stalls render cleanly!)
    box('wall', -10.5, 1.2, -7.5, 3.6, 2.4, 2.2, { cover: true, hidden: true }),
    box('wall', 10.5, 1.2, -7.5, 3.6, 2.4, 2.2, { cover: true, hidden: true }),
    box('wall', -10.5, 1.2, 7.5, 3.6, 2.4, 2.2, { cover: true, hidden: true }),
    box('wall', 10.5, 1.2, 7.5, 3.6, 2.4, 2.2, { cover: true, hidden: true }),
    box('wall', 0, 1.2, -11.5, 3.8, 2.4, 2.0, { cover: true, hidden: true }),
    box('wall', 0, 1.2, 11.5, 3.8, 2.4, 2.0, { cover: true, hidden: true }),
  ],
  props: [
    // Grounded 190m Saigon District 1 & Quách Thị Trang Roundabout + Ben Thanh Clock Tower Gate
    { a: 'vietnam-terrain/ben-thanh-plaza-ground', p: [0, -0.30, 0] },
    { a: 'vietnam-terrain/ben-thanh-gate-facade', p: [0, 0, -19.2], ry: 0, s: 1.1 },
    // Reused Team Vaults at the 4 market corners
    { a: 'vault', p: [-17.5, 0, -15.5], ry: pi / 4, s: 0.95 },
    { a: 'vault', p: [17.5, 0, -15.5], ry: -pi / 4, s: 0.95 },
    { a: 'vault', p: [-17.5, 0, 15.5], ry: 3 * pi / 4, s: 0.95 },
    { a: 'vault', p: [17.5, 0, 15.5], ry: -3 * pi / 4, s: 0.95 },
    // Polyfork Market Welcome Arches framing the East & West Gates
    pfDecor('pf/vietnam-maps/ben_thanh_hall/town-welcome-arch-d2af7d', -21.5, 0, 0, { ry: pi / 2, s: 0.95 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/town-welcome-arch-d2af7d', 21.5, 0, 0, { ry: -pi / 2, s: 0.95 }),
    // Polyfork Market Stalls seated on ALL 6 organized stall islands
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', -10.5, 0, -7.5, { s: 0.96 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', 10.5, 0, -7.5, { s: 0.96 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', -10.5, 0, 7.5, { ry: pi, s: 0.96 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', 10.5, 0, 7.5, { ry: pi, s: 0.96 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', 0, 0, -11.5, { s: 0.98 }),
    pfDecor('pf/vietnam-maps/ben_thanh_hall/market-stall-9d0b29', 0, 0, 11.5, { ry: pi, s: 0.98 }),
    // Perimeter Vietnamese market shopfronts & street food stalls
    ...[-14, -7, 7, 14].flatMap(z => [
      pfDecor('pf/japanese-suburban-city-street-baa482/ramen-yatai-stall-53974b', -21.2, 0, z, { ry: pi / 2, s: 1.05 }),
      pfDecor('pf/japanese-suburban-city-street-baa482/ramen-yatai-stall-53974b', 21.2, 0, z, { ry: -pi / 2, s: 1.05 }),
    ]),
    ...[-14, 14].map(x => pfDecor('pf/vietnam-maps/hoi_an_lantern/village-shopfront-d3088e', x, 0, -19.8, { s: 1.25 })),
    // Market wares clusters (produce baskets, wooden barrels, fish crates)
    ...[[-10.5, -5.5], [10.5, -5.5], [-10.5, 5.5], [10.5, 5.5], [0, -9.6], [0, 9.6]].flatMap(([x, z]) => [
      pfDecor('pf/vietnam-maps/cai_rang_market/basket-of-produce-7420cf', x - 0.9, 0, z, { s: 1.35 }),
      pfDecor('pf/vietnam-maps/ben_thanh_hall/wooden-barrel-6afab0', x + 1.0, 0, z, { s: 1.1 }),
      pfDecor('pf/vietnam-maps/ben_thanh_hall/fish-crate-3c3f7b', x, 0, z + Math.sign(z) * -0.4, { s: 1.5 }),
    ]),
    // Polyfork Classic Black Wrought-Iron Saigon Market Railing tightly sealing all 4 edges with ZERO gaps!
    ...Array.from({ length: 12 }, (_, i) => -22 + i * 4).flatMap(x => [
      pfDecor('pf/vietnam-maps/shared/area-railing-a771da', x, 0, -21.0, { s: 1.05 }),
      pfDecor('pf/vietnam-maps/shared/area-railing-a771da', x, 0, 21.0, { ry: pi, s: 1.05 }),
    ]),
    ...Array.from({ length: 11 }, (_, i) => -20 + i * 4).flatMap(z => [
      pfDecor('pf/vietnam-maps/shared/area-railing-a771da', -23.0, 0, z, { ry: pi / 2, s: 1.05 }),
      pfDecor('pf/vietnam-maps/shared/area-railing-a771da', 23.0, 0, z, { ry: -pi / 2, s: 1.05 }),
    ]),
    // Dense 360° Saigon District 1 / Quảng trường Quách Thị Trang Cityscape Background!
    ...[-60, -48, -36, -24, -14, 14, 24, 36, 48, 60].map(x =>
      pfDecor('pf/japanese-suburban-city-street-baa482/two-storey-shophouse-183790', x, 0, -40, { s: 1.45 })),
    ...[-44, -36, 36, 44].flatMap(x => [-26, -14, -2, 10, 22].map(z =>
      pfDecor('pf/japanese-suburban-city-street-baa482/two-storey-shophouse-183790', x, 0, z, { ry: x < 0 ? pi / 2 : -pi / 2, s: 1.35 }))),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -56, -2, -56, { s: 1.05 }),
    pfDecor('pf/vietnam-maps/landmark_81/art-deco-setback-tower-b3a788', -32, -16, -60, { s: 0.95 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', 0, -6, -64, { s: 1.05 }),
    pfDecor('pf/vietnam-maps/landmark_81/vertical-farm-tower-77d887', 30, -4, -58, { s: 1.15 }),
    pfDecor('pf/vietnam-maps/landmark_81/monolith-office-tower-422420', 56, -8, -54, { s: 0.95 }),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -58, -4, -14, { ry: pi / 2, s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/monolith-office-tower-422420', 58, -10, -14, { ry: -pi / 2, s: 0.9 }),
    ...[-28, 28].flatMap(x => [-18, -6, 6, 18].map(z => pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, 0, z, { s: 1.35 }))),
    ...[-42, -20, 20, 42].map(x => pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, 0, -34, { s: 1.4 })),
    pfDecor('pf/japanese-suburban-city-street-baa482/kei-van-211ed5', -22, 0, -29, { ry: pi / 2, s: 1.15 }),
    pfDecor('pf/japanese-suburban-city-street-baa482/kei-van-211ed5', 22, 0, -29, { ry: -pi / 2, s: 1.15 }),
    pfDecor('pf/japanese-suburban-city-street-baa482/kei-van-211ed5', -31, 0, -4, { ry: 0, s: 1.15 }),
    pfDecor('pf/japanese-suburban-city-street-baa482/kei-van-211ed5', 31, 0, 4, { ry: pi, s: 1.15 }),
  ],
  mechanics: [
    {
      id: 'ben_thanh_gates',
      kind: 'escape_gate',
      gates: [
        { pos: [19.8, 0, 0], radius: 2.5, label: 'Cửa Đông' },
        { pos: [0, 0, 17.2], radius: 2.5, label: 'Cửa Nam' },
        { pos: [-19.8, 0, 0], radius: 2.5, label: 'Cửa Tây' },
        { pos: [0, 0, -17.2], radius: 2.5, label: 'Cửa Bắc' },
      ],
      openSec: 8,
      rotateSec: 11,
    },
    {
      id: 'market_cargo',
      kind: 'score_ball',
      variant: 'coal',
      spawn: [0, 0.9, 0],
      radius: 0.62,
      points: 20,
      goals: [
        { team: 0, pos: [19.5, 1.0, 0], size: [2.4, 2.4, 4.8] },
        { team: 1, pos: [-19.5, 1.0, 0], size: [2.4, 2.4, 4.8] },
      ],
    },
  ],
  theme: {
    sky: '#76b5e8',
    fog: '#cfe0ed',
    water: null,
    colors: { floor: '#d8c7a8', wall: '#e5be63', platform: '#c9a679' },
  },
});
