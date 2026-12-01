import { box, pfDecor, slab, type V3 } from '../mapkit';
import { points, waveArena } from './wave1-kit';

const id = 'landmark_81';
const pi = Math.PI;
const drops: V3[] = [[0, 0.8, 0], [-14, 0.8, -11], [14, 0.8, -11], [-14, 0.8, 11], [14, 0.8, 11]];

/**
 * A4.5 — Sảnh Kính Landmark 81 (Landmark 81 Rooftop Skydeck)
 * Open-air high-rise rooftop glass skydeck overlooking the full 360° Saigon skyline & starry night sky!
 * Sleek 2m glass railings (no boxy ceiling/walls!), 4 weight-breaking glass floor panels over clouds,
 * 2 moving sky-elevators, luxury reception desks, planters, security arches, team vaults, neon pylons,
 * multi-tower Polyfork Saigon skyline & iconic Blender Landmark 81 bundled-tube spire.
 */
export const LANDMARK_81 = waveArena({
  id,
  name: 'Sảnh Kính Landmark 81',
  tag: 'Sàn kính vỡ · thang máy thoát hiểm',
  half: 29,
  modes: ['heist_rush', 'team_score'],
  targetScore: 100,
  enclosed: false,
  // The authored Skyview GLB has a coffered roof/LED soffit at y≈11.22m.
  // Keep jumping/follow cameras inside its windows even though the central atrium is open.
  ceilingY: 11.2,
  indoorBounds: { min: [-22.9, -15, -19.9], max: [22.9, 11.2, 19.9] },
  sky: 'night',
  below: 'clouds',
  ...points(14, 12, 0, drops),
  boxes: [
    // [0..5] Permanent solid marble skydeck ring + central objective hub
    slab('floor', 0, 0, 10, 10, 0, 1.2, { c: '#e4ecf5' }),            // [0] central hub (10x10m clear!)
    slab('floor', 0, -14.5, 46, 11, 0, 1.2, { c: '#dce5f0' }),       // [1] North marble concourse
    slab('floor', 0, 14.5, 46, 11, 0, 1.2, { c: '#dce5f0' }),        // [2] South marble concourse
    slab('floor', -17, 0, 12, 18, 0, 1.2, { c: '#dce5f0' }),         // [3] West elevator lobby
    slab('floor', 17, 0, 12, 18, 0, 1.2, { c: '#dce5f0' }),          // [4] East elevator lobby
    slab('floor', 0, 0, 46, 3.6, 0, 1.2, { c: '#e4ecf5' }),          // [5] Cross-bridge spine connecting W-Center-E
    // [6..9] Four weight-breaking sky-glass panels (trigger: 'weight', warnSec: 2.2s, maxPlayers: 2)
    slab('bridge', -8, -5.4, 6.0, 7.2, 0, 0.4, { glass: true, c: '#74d0f5' }), // [6]
    slab('bridge', 8, -5.4, 6.0, 7.2, 0, 0.4, { glass: true, c: '#74d0f5' }),  // [7]
    slab('bridge', -8, 5.4, 6.0, 7.2, 0, 0.4, { glass: true, c: '#74d0f5' }),  // [8]
    slab('bridge', 8, 5.4, 6.0, 7.2, 0, 0.4, { glass: true, c: '#74d0f5' }),   // [9]
    // Tall invisible 12m perimeter window boundary colliders so players cannot walk or jump out of the tower (center glass panels still break!)
    box('wall', 0, 6.0, -20.1, 46.6, 12.0, 0.4, { hidden: true }),
    box('wall', 0, 6.0, 20.1, 46.6, 12.0, 0.4, { hidden: true }),
    box('wall', -23.1, 6.0, 0, 0.4, 12.0, 40.6, { hidden: true }),
    box('wall', 23.1, 6.0, 0, 0.4, 12.0, 40.6, { hidden: true }),
    // Symmetrical marble lobby cover columns (outside 10x10m center, >= 4m clear lanes)
    box('wall', -11, 2.0, -13.5, 2.0, 4.0, 2.0, { cover: true, c: '#c8d6e5' }),
    box('wall', 11, 2.0, -13.5, 2.0, 4.0, 2.0, { cover: true, c: '#c8d6e5' }),
    box('wall', -11, 2.0, 13.5, 2.0, 4.0, 2.0, { cover: true, c: '#c8d6e5' }),
    box('wall', 11, 2.0, 13.5, 2.0, 4.0, 2.0, { cover: true, c: '#c8d6e5' }),
  ],
  movers: [
    // Two synchronized glass sky-elevators gliding along the West & East lobby shafts
    { size: [4.2, 0.5, 4.2], from: [-19.5, -0.25, -5.5], to: [-19.5, -0.25, 5.5], period: 9, phase: 0, c: '#5cc8ff' },
    { size: [4.2, 0.5, 4.2], from: [19.5, -0.25, 5.5], to: [19.5, -0.25, -5.5], period: 9, phase: 0.5, c: '#5cc8ff' },
  ],
  props: [
    // Inside Landmark 81 Skyview (Floors 79-81): 4-sided floor-to-ceiling windows, coffered ceiling + stepped bundled-tube crown!
    { a: 'vietnam-terrain/landmark81-tower-interior', p: [0, 0, 0] },
    // Dense 360° Polyfork Saigon Night Skyline surrounding all sides of Landmark 81 Skyview!
    pfDecor('pf/vietnam-maps/landmark_81/art-deco-setback-tower-b3a788', -38, -32, -50, { ry: 0.3, s: 0.95 }),
    pfDecor('pf/vietnam-maps/landmark_81/art-deco-setback-tower-b3a788', 58, -36, -64, { ry: -0.2, s: 0.9 }),
    pfDecor('pf/vietnam-maps/landmark_81/monolith-office-tower-422420', 36, -28, -48, { ry: -0.25, s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/monolith-office-tower-422420', -64, -30, -34, { ry: 0.4, s: 0.95 }),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -18, -22, -54, { ry: 0.15, s: 1.15 }),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', 2, -20, -64, { ry: -0.1, s: 1.2 }),
    pfDecor('pf/vietnam-maps/landmark_81/office-tower-1538cc', -56, -24, -12, { ry: 0.5, s: 1.05 }),
    pfDecor('pf/vietnam-maps/landmark_81/vertical-farm-tower-77d887', 19, -18, -50, { ry: -0.2, s: 1.2 }),
    pfDecor('pf/vietnam-maps/landmark_81/vertical-farm-tower-77d887', -32, -18, -68, { ry: 0.1, s: 1.15 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', -44, -22, 16, { ry: 0.5, s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', 44, -22, 16, { ry: -0.5, s: 1.0 }),
    pfDecor('pf/vietnam-maps/landmark_81/capsule-residential-tower-80300b', 58, -24, -18, { ry: -0.4, s: 1.05 }),
    // Reused Team Vaults at North & South sky-concierge flanks
    { a: 'vault', p: [-18.5, 0, -14.5], ry: pi / 4, s: 0.95 },
    { a: 'vault', p: [18.5, 0, -14.5], ry: -pi / 4, s: 0.95 },
    // Luxury Polyfork Skydeck Interior: Grand Front Desks, Planters, Elevator Security Arches, Neon Pylons & Lamps
    pfDecor('pf/vietnam-maps/landmark_81/grand-front-desk-run-84d70a', -2, 0, -18.2, { s: 1.25 }),
    pfDecor('pf/vietnam-maps/landmark_81/grand-front-desk-run-84d70a', 2, 0, 18.2, { ry: pi, s: 1.25 }),
    ...[-7, 7].flatMap(x => [
      pfDecor('pf/vietnam-maps/landmark_81/planter-trough-divider-1b0ead', x, 0, -10.2, { s: 1.25 }),
      pfDecor('pf/vietnam-maps/landmark_81/planter-trough-divider-1b0ead', x, 0, 10.2, { ry: pi, s: 1.25 }),
    ]),
    pfDecor('pf/vietnam-maps/landmark_81/walk-through-security-arch-5c2a43', -15.6, 0, 0, { ry: pi / 2, s: 1.35 }),
    pfDecor('pf/vietnam-maps/landmark_81/walk-through-security-arch-5c2a43', 15.6, 0, 0, { ry: -pi / 2, s: 1.35 }),
    pfDecor('pf/chrome-arcology-transit-kit-87a0e1/neon-sign-pylon-dcc03c', -18.5, 0, -17.8, { s: 1.1 }),
    pfDecor('pf/chrome-arcology-transit-kit-87a0e1/neon-sign-pylon-dcc03c', 18.5, 0, -17.8, { s: 1.1 }),
    ...[-14, 0, 14].map(x => pfDecor('pf/chrome-arcology-transit-kit-87a0e1/glazed-curtain-screen-5bad70', x, 0, -19.5, { s: 1.25 })),
    ...[-15, 15].flatMap(x => [-14, 14].map(z => pfDecor('pf/chrome-arcology-transit-kit-87a0e1/arc-street-lamp-bd9eab', x, 0, z, { s: 1.05 }))),
  ],
  mechanics: [
    {
      id: 'sky_glass',
      kind: 'break_floor',
      boxIndices: [6, 7, 8, 9],
      trigger: 'weight',
      warnSec: 2.2,
      maxPlayers: 2,
    },
    {
      id: 'elevator_gate',
      kind: 'escape_gate',
      gates: [
        { pos: [-17.5, 0, 0], radius: 2.6, label: 'Thang Máy Tây' },
        { pos: [17.5, 0, 0], radius: 2.6, label: 'Thang Máy Đông' },
      ],
      openSec: 8,
      rotateSec: 12,
    },
    {
      id: 'sky_core',
      kind: 'score_ball',
      variant: 'coal',
      spawn: [0, 0.9, 0],
      radius: 0.62,
      points: 20,
      goals: [
        { team: 0, pos: [0, 1.0, -16.5], size: [5.0, 2.4, 2.4] },
        { team: 1, pos: [0, 1.0, 16.5], size: [5.0, 2.4, 2.4] },
      ],
    },
  ],
  theme: {
    sky: '#14243d',
    fog: '#1f3659',
    water: null,
    colors: { floor: '#dce5f0', wall: '#8fc5e8', bridge: '#74d0f5' },
  },
});
