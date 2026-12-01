import { box, pfDecor, slab, type V3 } from '../mapkit';
import { ascent, points, waveArena } from './wave1-kit';

const id = 'my_dinh_arena';
const pi = Math.PI;
const drops: V3[] = [[0, 0.8, -8], [0, 0.8, 8], [-11, 0.8, 0], [11, 0.8, 0]];

/**
 * A4.1 — Sân Vận Động Quốc Gia Mỹ Đình (My Dinh National Stadium)
 * Open-air national stadium (authentic real-world architecture: open sky & open C/D ends,
 * sweeping twin curved white steel arch canopies ONLY over North & South stands A/B!).
 * Continuous 29-bay bleachers, crisp pitch lines, red 400m athletics track, 4 corner floodlights,
 * Hanoi outer plaza trees, team minibuses & urban skyline backdrop.
 */
export const MY_DINH_ARENA = waveArena({
  id,
  name: 'Nhà Thi Đấu Mỹ Đình',
  tag: 'Bóng năng lượng · 5 bàn thắng',
  half: 28,
  modes: ['team_score'],
  targetScore: 5,
  enclosed: false,
  sky: 'night',
  below: 'floor',
  ...points(14, 7, 0, drops),
  boxes: [
    // Main green football pitch (48x36m)
    slab('floor', 0, 0, 48, 36, 0, 1.4, { c: '#2b8a4b' }),
    // Raised red 400m athletics track aprons (North & South, 0.4m step via ramps)
    slab('platform', 0, -15.5, 44, 5, 0.4, 0.4, { c: '#b84a39' }),
    slab('platform', 0, 15.5, 44, 5, 0.4, 0.4, { c: '#b84a39' }),
    ...ascent(-10, -12.5, 1, 1, 0.4, 4, 1),
    ...ascent(10, -12.5, -1, 1, 0.4, 4, 1),
    ...ascent(-10, 12.5, 1, 1, 0.4, 4, 1),
    ...ascent(10, 12.5, -1, 1, 0.4, 4, 1),
    // Tall invisible 12m perimeter boundary colliders around full 48x36m stadium pitch so players cannot walk or jump out!
    box('wall', 0, 6.0, -18.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', 0, 6.0, 18.2, 48.6, 12.0, 0.5, { hidden: true }),
    box('wall', -24.2, 6.0, 0, 0.5, 12.0, 36.8, { hidden: true }),
    box('wall', 24.2, 6.0, 0, 0.5, 12.0, 36.8, { hidden: true }),
    // Symmetrical flank cover bumpers (outside 10x10m center, >= 4m clear corridors)
    box('wall', -10, 0.9, -9.5, 3.2, 1.8, 1.1, { cover: true, c: '#d9483b' }),
    box('wall', 10, 0.9, -9.5, 3.2, 1.8, 1.1, { cover: true, c: '#2e74c8' }),
    box('wall', -10, 0.9, 9.5, 3.2, 1.8, 1.1, { cover: true, c: '#d9483b' }),
    box('wall', 10, 0.9, 9.5, 3.2, 1.8, 1.1, { cover: true, c: '#2e74c8' }),
    // Goalpost backstops (behind goal lines at x = ±22.2)
    box('wall', -22.2, 1.6, 0, 0.5, 3.2, 7.6, { c: '#2e74c8' }),
    box('wall', 22.2, 1.6, 0, 0.5, 3.2, 7.6, { c: '#d9483b' }),
  ],
  props: [
    // Crisp Blender pitch lines + curved elliptical stadium bowl + North arch canopy + 190m Hanoi stadium park/plaza
    { a: 'vietnam-terrain/my-dinh-pitch-lines', p: [0, 0, 0] },
    { a: 'vietnam-terrain/my-dinh-arch-canopy', p: [0, -0.35, 0] },
    // Polyfork Match Goals at West (x = -20.6) & East (x = +20.6)
    pfDecor('pf/vietnam-maps/my_dinh_arena/match-goal-a98b60', -20.6, 0, 0, { ry: pi / 2, s: 1.0 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/match-goal-a98b60', 20.6, 0, 0, { ry: -pi / 2, s: 1.0 }),
    // Continuous ZERO-GAP 29-bay Polyfork stadium bleachers along North & South stands
    ...Array.from({ length: 29 }, (_, i) => -16.1 + i * 1.15).flatMap(x => [
      pfDecor('pf/vietnam-maps/my_dinh_arena/bleacher-stand-run-1627c2', x, 0.4, -15.8, { s: 1.15 }),
      pfDecor('pf/vietnam-maps/my_dinh_arena/bleacher-stand-run-1627c2', x, 0.4, 15.8, { ry: pi, s: 1.15 }),
    ]),
    // 4 Corner Polyfork Stadium Floodlight Masts (16m tall!)
    pfDecor('pf/vietnam-maps/my_dinh_arena/floodlight-mast-4482be', -21.6, 0.4, -15.2, { ry: pi / 4, s: 0.95 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/floodlight-mast-4482be', 21.6, 0.4, -15.2, { ry: -pi / 4, s: 0.95 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/floodlight-mast-4482be', -21.6, 0.4, 15.2, { ry: 3 * pi / 4, s: 0.95 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/floodlight-mast-4482be', 21.6, 0.4, 15.2, { ry: -3 * pi / 4, s: 0.95 }),
    // Polyfork Substitutes' Benches, Scoreboards, Clock Posts, Refreshment Kiosks & Ticket Booths
    ...[-6, 6].flatMap(x => [
      pfDecor('pf/vietnam-maps/my_dinh_arena/substitutes-bench-ea0ef7', x, 0.4, -13.2, { s: 1.3 }),
      pfDecor('pf/vietnam-maps/my_dinh_arena/substitutes-bench-ea0ef7', x, 0.4, 13.2, { ry: pi, s: 1.3 }),
    ]),
    pfDecor('pf/stadium-5db167/match-scoreboard-58f51e', 0, 4.6, -18.6, { s: 1.65 }),
    pfDecor('pf/stadium-5db167/match-scoreboard-58f51e', 0, 4.6, 18.6, { ry: pi, s: 1.65 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/stadium-clock-post-4d1ce8', -19.5, 0.4, -13.6, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/stadium-clock-post-4d1ce8', 19.5, 0.4, -13.6, { s: 1.2 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/refreshment-kiosk-406f65', -21.8, 0, -9.5, { ry: pi / 2, s: 1.05 }),
    pfDecor('pf/vietnam-maps/my_dinh_arena/refreshment-kiosk-406f65', 21.8, 0, -9.5, { ry: -pi / 2, s: 1.05 }),
    pfDecor('pf/stadium-5db167/ticket-booth-d127f8', -21.8, 0, 9.5, { ry: pi / 2, s: 1.05 }),
    pfDecor('pf/stadium-5db167/ticket-booth-d127f8', 21.8, 0, 9.5, { ry: -pi / 2, s: 1.05 }),
    // Polyfork Stadium Perimeter Fence wrapping all 4 edges (merged in 1 draw call!)
    ...Array.from({ length: 12 }, (_, i) => -22 + i * 4).flatMap(x => [
      pfDecor('pf/stadium-5db167/perimeter-wall-run-adc811', x, 0, -18.2, { s: 1.0 }),
      pfDecor('pf/stadium-5db167/perimeter-wall-run-adc811', x, 0, 18.2, { ry: pi, s: 1.0 }),
    ]),
    ...Array.from({ length: 9 }, (_, i) => -16 + i * 4).flatMap(z => [
      pfDecor('pf/stadium-5db167/perimeter-wall-run-adc811', -24.1, 0, z, { ry: pi / 2, s: 1.0 }),
      pfDecor('pf/stadium-5db167/perimeter-wall-run-adc811', 24.1, 0, z, { ry: -pi / 2, s: 1.0 }),
    ]),
    // Dense 360° Hanoi My Dinh Stadium Exterior Plaza, Urban Blocks, Trees, Minibuses & Distant Skyline!
    pfDecor('pf/stadium-5db167/team-minibus-f14295', -34, 0, -24, { ry: 0.3, s: 1.05 }),
    pfDecor('pf/stadium-5db167/team-minibus-f14295', 34, 0, -24, { ry: -0.3, s: 1.05 }),
    pfDecor('pf/stadium-5db167/team-minibus-f14295', -38, 0, 12, { ry: 1.2, s: 1.05 }),
    pfDecor('pf/stadium-5db167/team-minibus-f14295', 38, 0, 12, { ry: -1.2, s: 1.05 }),
    ...[-56, -44, -32, -20, -8, 8, 20, 32, 44, 56].flatMap(x => [
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, 0, -34, { s: 1.45 }),
      pfDecor('pf/vietnam-maps/shared/tall-pine-tree-ab4108', x + 5, 0, -54, { s: 1.5 }),
    ]),
    ...[-44, -36, 36, 44].flatMap(x => [-24, -12, 0, 12, 24].map(z =>
      pfDecor('pf/vietnam-maps/shared/tall-pine-tree-ab4108', x, 0, z, { s: 1.35 }))),
    ...[-62, -46, -28, 28, 46, 62].map(x =>
      pfDecor('pf/japanese-suburban-city-street-baa482/two-storey-shophouse-183790', x, 0, -48, { s: 1.5 })),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -54, -4, -62, { s: 1.05 }),
    pfDecor('pf/vietnam-maps/landmark_81/art-deco-setback-tower-b3a788', -24, -18, -68, { s: 0.9 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', 0, -8, -64, { s: 1.05 }),
    pfDecor('pf/vietnam-maps/landmark_81/vertical-farm-tower-77d887', 26, -6, -66, { s: 1.15 }),
    pfDecor('pf/vietnam-maps/landmark_81/monolith-office-tower-422420', 54, -10, -60, { s: 0.95 }),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -62, -6, -18, { ry: pi / 2, s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', 62, -8, -18, { ry: -pi / 2, s: 1.0 }),
  ],
  mechanics: [
    {
      id: 'energy_ball',
      kind: 'score_ball',
      variant: 'ball',
      spawn: [0, 1.0, 0],
      radius: 0.72,
      points: 1,
      goals: [
        { team: 0, pos: [20.5, 1.3, 0], size: [2.2, 2.6, 7.2] },
        { team: 1, pos: [-20.5, 1.3, 0], size: [2.2, 2.6, 7.2] },
      ],
    },
  ],
  theme: {
    sky: '#182844',
    fog: '#243a5e',
    water: null,
    colors: { floor: '#2b8a4b', wall: '#26344a', platform: '#b84a39' },
  },
});
