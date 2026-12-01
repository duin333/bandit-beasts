import { box, pfDecor, slab, type V3 } from '../mapkit';
import { ascent, points, waveArena } from './wave1-kit';

const id = 'hanoi_station';
const pi = Math.PI;
const drops: V3[] = [[0, 1.4, 0], [-10, 1.4, -4], [10, 1.4, 4], [0, 1.4, -14]];

/**
 * A4.2 — Ga Hà Nội (Hanoi Station)
 * Open-air historic Hanoi railway yard & platforms (no boxy ceiling/walls!).
 * Two full-size 9m Polyfork Steam Locomotives running forward on BOTH North & South tracks,
 * colonial Ga Hà Nội facade, platform canopies, team vaults, Hanoi Old Quarter shophouse & tree backdrop.
 */
export const HANOI_STATION = waveArena({
  id,
  name: 'Ga Hà Nội',
  tag: 'Kiện than · 2 tàu hỏa · cửa ga',
  half: 29,
  modes: ['team_score', 'heist_rush'],
  targetScore: 100,
  enclosed: false,
  sky: 'morning',
  below: 'floor',
  ...points(14, 2, 0.6, drops),
  boxes: [
    // Full railbed base at y = 0
    slab('floor', 0, 0, 48, 38, 0, 1.4, { c: '#4d4a47' }),
    // Center island platform (y = 0.6, 44x12m -> clear 10x10m center!)
    slab('platform', 0, 0, 44, 12, 0.6, 0.6, { c: '#d8c5a0' }),
    // North & South concourse platforms (y = 0.6)
    slab('platform', 0, -15.5, 44, 7, 0.6, 0.6, { c: '#d8c5a0' }),
    slab('platform', 0, 15.5, 44, 7, 0.6, 0.6, { c: '#d8c5a0' }),
    // Smooth walkable 2-step stairs (0.30m rise each <= 0.40m) across both rail trenches
    ...[-12, 12].flatMap(x => [
      ...ascent(x, -7, 1, 2, 0.6, 3.6, 0.9),
      ...ascent(x, 7, -1, 2, 0.6, 3.6, 0.9),
    ]),
    // Tall invisible 12m perimeter boundary colliders around full 48x38m railway yard so players cannot walk or jump out!
    box('wall', 0, 6.0, -19.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', 0, 6.0, 19.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', -24.2, 6.0, 0, 0.5, 12.0, 38.8, { hidden: true }),
    box('wall', 24.2, 6.0, 0, 0.5, 12.0, 38.8, { hidden: true }),
    // Symmetrical brick concourse pillars (outside center 10x10m, lane >= 3.5m)
    box('wall', -9.5, 2.2, -13.5, 2.4, 3.2, 1.4, { cover: true, c: '#9e4736' }),
    box('wall', 9.5, 2.2, -13.5, 2.4, 3.2, 1.4, { cover: true, c: '#9e4736' }),
    box('wall', -9.5, 2.2, 13.5, 2.4, 3.2, 1.4, { cover: true, c: '#9e4736' }),
    box('wall', 9.5, 2.2, 13.5, 2.4, 3.2, 1.4, { cover: true, c: '#9e4736' }),
  ],
  props: [
    // Grounded 190m Hanoi city & railway corridor surround + iconic Ga Hà Nội colonial facade
    { a: 'vietnam-terrain/hanoi-urban-ground', p: [0, -0.30, 0] },
    { a: 'vietnam-terrain/hanoi-station-facade', p: [0, 0.6, -17.6], ry: 0, s: 1.18 },
    // Reused Team Vaults at West & East platform deposit hubs
    { a: 'vault', p: [-17.5, 0.6, 0], ry: pi / 2, s: 1.0 },
    { a: 'vault', p: [17.5, 0.6, 0], ry: -pi / 2, s: 1.0 },
    // Seamless 4m-spaced Polyfork railway tracks extending beyond the platforms
    ...[-28, -24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24, 28].flatMap(x => [
      pfDecor('pf/countryside-railway-9b4c57/straight-track-d4cf38', x, 0.02, -9, { ry: pi / 2, s: 1.05 }),
      pfDecor('pf/countryside-railway-9b4c57/straight-track-d4cf38', x, 0.02, 9, { ry: pi / 2, s: 1.05 }),
    ]),
    // Polyfork Platform Canopies sheltering North & South concourses
    ...[-16, -12, 12, 16].flatMap(x => [
      pfDecor('pf/vietnam-maps/hanoi_station/platform-canopy-run-bc2275', x, 0.6, -16.2, { s: 1.05 }),
      pfDecor('pf/vietnam-maps/hanoi_station/platform-canopy-run-bc2275', x, 0.6, 16.2, { ry: pi, s: 1.05 }),
    ]),
    // Station Benches & Luggage Trolleys
    ...[-15, -7, 7, 15].flatMap(x => [
      pfDecor('pf/vietnam-maps/hanoi_station/station-bench-5f56b4', x, 0.6, -4.6, { s: 1.1 }),
      pfDecor('pf/vietnam-maps/hanoi_station/station-bench-5f56b4', x, 0.6, 4.6, { ry: pi, s: 1.1 }),
    ]),
    pfDecor('pf/vietnam-maps/hanoi_station/luggage-trolley-0bb740', -15.5, 0.6, -3.5, { ry: 0.4, s: 1.0 }),
    pfDecor('pf/vietnam-maps/hanoi_station/luggage-trolley-0bb740', 15.5, 0.6, 3.5, { ry: -2.6, s: 1.0 }),
    // Coal deposit wagons, tank wagon, containers, clock posts, lamps, signal boxes & poster boards
    pfDecor('pf/countryside-railway-9b4c57/covered-goods-van-34fce3', -21.2, 0.6, 0, { ry: pi / 2, s: 0.98 }),
    pfDecor('pf/countryside-railway-9b4c57/covered-goods-van-34fce3', 21.2, 0.6, 0, { ry: -pi / 2, s: 0.98 }),
    pfDecor('pf/vietnam-maps/hanoi_station/tank-wagon-d860fa', 18.5, 0.6, -15.8, { ry: -pi / 2, s: 0.85 }),
    pfDecor('pf/countryside-railway-9b4c57/station-clock-post-eaaf63', -11, 0.6, -4.5, { s: 1.15 }),
    pfDecor('pf/countryside-railway-9b4c57/station-clock-post-eaaf63', 11, 0.6, 4.5, { ry: pi, s: 1.15 }),
    ...[-18, -6, 6, 18].flatMap(x => [
      pfDecor('pf/countryside-railway-9b4c57/station-lamp-post-7d14dd', x, 0.6, -17.8, { s: 1.15 }),
      pfDecor('pf/countryside-railway-9b4c57/station-lamp-post-7d14dd', x, 0.6, 17.8, { ry: pi, s: 1.15 }),
    ]),
    pfDecor('pf/countryside-railway-9b4c57/platform-poster-board-271c7a', -14, 0.6, -17.5, { s: 1.1 }),
    pfDecor('pf/countryside-railway-9b4c57/platform-poster-board-271c7a', 14, 0.6, -17.5, { s: 1.1 }),
    pfDecor('pf/countryside-railway-9b4c57/signal-box-f57a2d', -21.2, 0.6, -15.5, { s: 0.95 }),
    pfDecor('pf/countryside-railway-9b4c57/signal-box-f57a2d', 21.2, 0.6, 15.5, { ry: pi, s: 0.95 }),
    // Polyfork French-Colonial Wrought-Iron & Stone-Pillar Fence tightly sealing all platform borders (merged in 1 draw call!)
    ...Array.from({ length: 12 }, (_, i) => -22 + i * 4).flatMap(x => [
      pfDecor('pf/vietnam-maps/shared/wrought-iron-cemetery-fence-f1a113', x, 0.6, -19.0, { s: 1.03 }),
      pfDecor('pf/vietnam-maps/shared/wrought-iron-cemetery-fence-f1a113', x, 0.6, 19.0, { ry: pi, s: 1.03 }),
    ]),
    ...[-17, -13, -4, 0, 4, 13, 17].flatMap(z => [
      pfDecor('pf/vietnam-maps/shared/wrought-iron-cemetery-fence-f1a113', -24.0, 0.6, z, { ry: pi / 2, s: 1.03 }),
      pfDecor('pf/vietnam-maps/shared/wrought-iron-cemetery-fence-f1a113', 24.0, 0.6, z, { ry: -pi / 2, s: 1.03 }),
    ]),
    // Dense 360° Hanoi Old Quarter & Lê Duẩn Avenue Cityscape Background (shophouses, trees, vans, distant skyline!)
    ...[-60, -48, -36, -24, -14, 14, 24, 36, 48, 60].map(x =>
      pfDecor('pf/japanese-suburban-city-street-baa482/two-storey-shophouse-183790', x, 0, -36, { s: 1.45 })),
    ...[-54, -40, -26, -12, 0, 12, 26, 40, 54].map(x =>
      pfDecor('pf/vietnam-maps/shared/machiya-townhouse-8ef64e', x, 0, -52, { s: 1.55 })),
    ...[-56, -44, -32, -20, -10, 10, 20, 32, 44, 56].map(x =>
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, 0, -24, { s: 1.4 })),
    ...[-44, -34, 34, 44].flatMap(x => [-22, -12, 12, 22].map(z =>
      pfDecor('pf/vietnam-maps/shared/machiya-townhouse-8ef64e', x, 0, z, { ry: x < 0 ? pi / 2 : -pi / 2, s: 1.4 }))),
    ...[-52, -38, 38, 52].flatMap(x => [-16, 16].map(z =>
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, 0, z, { s: 1.45 }))),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -48, -6, -68, { s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', 48, -6, -68, { s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', 0, -10, -72, { s: 0.95 }),
    pfDecor('pf/japanese-suburban-city-street-baa482/kei-van-211ed5', -30, 0, -27, { ry: pi / 2, s: 1.15 }),
    pfDecor('pf/japanese-suburban-city-street-baa482/kei-van-211ed5', 28, 0, -27, { ry: -pi / 2, s: 1.15 }),
    pfDecor('pf/japanese-suburban-city-street-baa482/kei-van-211ed5', -10, 0, -28, { ry: pi / 2, s: 1.15 }),
  ],
  sweepers: [
    // BOTH full-size 9m Polyfork Steam Locomotives clearly visible on BOTH tracks, auto-facing forward!
    {
      fixed: true,
      a: 'pf/vietnam-maps/hanoi_station/tank-steam-locomotive-314bb1',
      size: [9.0, 4.0, 2.8],
      from: [-20, -9],
      to: [20, -9],
      y: 0.15,
      period: 14,
      phase: 0.18,
      ry: pi / 2,
    },
    {
      fixed: true,
      a: 'pf/vietnam-maps/hanoi_station/tank-steam-locomotive-314bb1',
      size: [9.0, 4.0, 2.8],
      from: [20, 9],
      to: [-20, 9],
      y: 0.15,
      period: 14,
      phase: 0.22,
      ry: -pi / 2,
    },
  ],
  mechanics: [
    {
      id: 'coal_cargo',
      kind: 'score_ball',
      variant: 'coal',
      spawn: [0, 1.4, 0],
      radius: 0.62,
      points: 20,
      goals: [
        { team: 0, pos: [19.8, 1.5, 0], size: [2.6, 2.6, 5.2] },
        { team: 1, pos: [-19.8, 1.5, 0], size: [2.6, 2.6, 5.2] },
      ],
    },
    {
      id: 'station_gate',
      kind: 'escape_gate',
      gates: [
        { pos: [0, 0.6, -15.5], radius: 2.6, label: 'Cổng Bắc' },
        { pos: [0, 0.6, 15.5], radius: 2.6, label: 'Cổng Nam' },
      ],
      openSec: 9,
      rotateSec: 13,
    },
  ],
  theme: {
    sky: '#7fb2de',
    fog: '#c9d7e3',
    water: null,
    colors: { floor: '#4d4a47', wall: '#dfca96', platform: '#d8c5a0' },
  },
});
