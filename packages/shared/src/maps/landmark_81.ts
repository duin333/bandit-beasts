import { box, pfDecor, slab, type V3 } from '../mapkit';
import { sceneryBoxes, type SceneryLayerDef } from './seabed';
import { points, waveArena } from './wave1-kit';

const id = 'landmark_81';
const pi = Math.PI;
const drops: V3[] = [[0, 0.8, 0], [-14, 0.8, -11], [14, 0.8, -11], [-14, 0.8, 11], [14, 0.8, 11]];

const layers: SceneryLayerDef[] = [
  // Foreground: Sleek Landmark 81 structural steel perimeter mullion columns & glass balustrade framing the 46x40m skydeck
  ...[-22.8, -11.4, 0, 11.4, 22.8].flatMap((x): SceneryLayerDef[] => [
    { layer: 'foreground', asset: 'proc/mullion-n', primitive: 'box', pos: [x, 5.4, -19.9], size: [0.45, 10.8, 0.45], solid: false, color: '#394b63' },
    { layer: 'foreground', asset: 'proc/mullion-s', primitive: 'box', pos: [x, 1.3, 19.9], size: [0.45, 2.6, 0.45], solid: false, color: '#394b63' },
  ]),
  ...[-12, 0, 12].flatMap((z): SceneryLayerDef[] => [
    { layer: 'foreground', asset: 'proc/mullion-w', primitive: 'box', pos: [-22.9, 5.4, z], size: [0.45, 10.8, 0.45], solid: false, color: '#394b63' },
    { layer: 'foreground', asset: 'proc/mullion-e', primitive: 'box', pos: [22.9, 5.4, z], size: [0.45, 10.8, 0.45], solid: false, color: '#394b63' },
  ]),
  // Upper steel skydeck ring beam & glowing cyan LED crown rim (leaves center atrium open for crisp gameplay view!)
  { layer: 'foreground', asset: 'proc/beam-n', primitive: 'box', pos: [0, 10.9, -19.9], size: [46.2, 0.55, 0.7], solid: false, color: '#465c78' },
  { layer: 'foreground', asset: 'proc/beam-w', primitive: 'box', pos: [-22.9, 10.9, 0], size: [0.7, 0.55, 40.2], solid: false, color: '#465c78' },
  { layer: 'foreground', asset: 'proc/beam-e', primitive: 'box', pos: [22.9, 10.9, 0], size: [0.7, 0.55, 40.2], solid: false, color: '#465c78' },
  { layer: 'foreground', asset: 'proc/rail-s', primitive: 'box', pos: [0, 2.45, 19.9], size: [46.2, 0.16, 0.22], solid: false, color: '#78d8ff' },
  // Structural under-deck bundled-tube skyscraper core dropping below the skydeck into the clouds
  { layer: 'foreground', asset: 'proc/tower-core', primitive: 'box', pos: [0, -18.6, 0], size: [44, 34, 38], solid: false, color: '#24344d' },

  // Midground: Iconic Landmark 81 stepped bundled-tube bamboo crown spire rising cleanly behind the North skydeck!
  { layer: 'midground', asset: 'proc/l81-tube-c', primitive: 'box', pos: [0, 12, -26], size: [6.4, 48, 6.4], solid: false, color: '#2b4366' },
  { layer: 'midground', asset: 'proc/l81-tube-w1', primitive: 'box', pos: [-6.6, 8, -26], size: [6.2, 40, 6.2], solid: false, color: '#243a59' },
  { layer: 'midground', asset: 'proc/l81-tube-e1', primitive: 'box', pos: [6.6, 8, -26], size: [6.2, 40, 6.2], solid: false, color: '#243a59' },
  { layer: 'midground', asset: 'proc/l81-tube-w2', primitive: 'box', pos: [-13.0, 4, -26], size: [6.0, 32, 6.0], solid: false, color: '#1e324f' },
  { layer: 'midground', asset: 'proc/l81-tube-e2', primitive: 'box', pos: [13.0, 4, -26], size: [6.0, 32, 6.0], solid: false, color: '#1e324f' },
  // Glowing horizontal glass-curtain LED bands climbing the iconic Landmark 81 bundled-tube facade!
  ...[4, 8, 12, 16, 20, 24, 28, 32].map((ly): SceneryLayerDef => ({
    layer: 'midground', asset: 'proc/l81-band-c', primitive: 'window_glow', pos: [0, ly, -22.7], size: [5.4, 0.55, 0.2], solid: false, color: ly % 8 === 0 ? '#8ee6ff' : '#ffd98e',
  })),
  ...[4, 8, 12, 16, 20, 24].flatMap((ly): SceneryLayerDef[] => [
    { layer: 'midground', asset: 'proc/l81-band-w1', primitive: 'window_glow', pos: [-6.6, ly, -22.8], size: [5.2, 0.5, 0.2], solid: false, color: ly % 8 === 0 ? '#8ee6ff' : '#ffd98e' },
    { layer: 'midground', asset: 'proc/l81-band-e1', primitive: 'window_glow', pos: [6.6, ly, -22.8], size: [5.2, 0.5, 0.2], solid: false, color: ly % 8 === 0 ? '#8ee6ff' : '#ffd98e' },
  ]),
  ...[4, 8, 12, 16].flatMap((ly): SceneryLayerDef[] => [
    { layer: 'midground', asset: 'proc/l81-band-w2', primitive: 'window_glow', pos: [-13.0, ly, -22.9], size: [5.0, 0.48, 0.2], solid: false, color: '#ffd98e' },
    { layer: 'midground', asset: 'proc/l81-band-e2', primitive: 'window_glow', pos: [13.0, ly, -22.9], size: [5.0, 0.48, 0.2], solid: false, color: '#ffd98e' },
  ]),
  // Glowing LED spire needle & bundled-tube crown tips
  { layer: 'midground', asset: 'proc/l81-spire', primitive: 'cylinder', pos: [0, 41, -26], size: [0.45, 12, 0.45], solid: false, color: '#b5eeff' },
  { layer: 'midground', asset: 'proc/l81-crown-c', primitive: 'window_glow', pos: [0, 36.2, -26], size: [6.6, 0.55, 6.6], solid: false, color: '#8ee6ff' },
  { layer: 'midground', asset: 'proc/l81-crown-w', primitive: 'window_glow', pos: [-6.6, 28.2, -26], size: [6.4, 0.5, 6.4], solid: false, color: '#8ee6ff' },
  { layer: 'midground', asset: 'proc/l81-crown-e', primitive: 'window_glow', pos: [6.6, 28.2, -26], size: [6.4, 0.5, 6.4], solid: false, color: '#8ee6ff' },
  { layer: 'midground', asset: 'proc/l81-crown-w2', primitive: 'window_glow', pos: [-13.0, 20.2, -26], size: [6.2, 0.45, 6.2], solid: false, color: '#8ee6ff' },
  { layer: 'midground', asset: 'proc/l81-crown-e2', primitive: 'window_glow', pos: [13.0, 20.2, -26], size: [6.2, 0.45, 6.2], solid: false, color: '#8ee6ff' },

  // Background: High-altitude cloud sea below the glass skydeck & distant Saigon night skyline horizon
  { layer: 'background', asset: 'proc/cloud-1', primitive: 'cloud', pos: [-32, -16, -24], size: [26, 5.5, 18], solid: false, color: '#3e5478' },
  { layer: 'background', asset: 'proc/cloud-2', primitive: 'cloud', pos: [34, -18, -20], size: [28, 6.0, 20], solid: false, color: '#3e5478' },
  { layer: 'background', asset: 'proc/cloud-3', primitive: 'cloud', pos: [0, -19, 32], size: [34, 5.5, 18], solid: false, color: '#364b6e' },
  { layer: 'background', asset: 'proc/cloud-4', primitive: 'cloud', pos: [-48, -14, 22], size: [24, 5.0, 16], solid: false, color: '#3a4f73' },
  { layer: 'background', asset: 'proc/cloud-5', primitive: 'cloud', pos: [48, -15, 24], size: [24, 5.0, 16], solid: false, color: '#3a4f73' },
  { layer: 'background', asset: 'proc/saigon-horizon', primitive: 'box', pos: [0, -34, 0], size: [340, 2.0, 340], solid: false, color: '#142038' },
];

export const LANDMARK_81 = waveArena({
  id,
  name: 'Sảnh Kính Landmark 81',
  tag: 'Sàn kính vỡ · thang máy thoát hiểm',
  half: 29,
  modes: ['heist_rush', 'team_score'],
  targetScore: 100,
  enclosed: false,
  ceilingY: 11.2,
  indoorBounds: { min: [-22.9, -15, -19.9], max: [22.9, 11.2, 19.9] },
  sky: 'night',
  below: 'clouds',
  ...points(14, 12, 0, drops),
  osm: {
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    anchorName: 'Landmark 81 Skyview (TP.HCM)',
    lat0: 10.795,
    lon0: 106.7218,
    scale: 0.32,
    playableRadius: 28,
  },
  boxes: [
    // [0..5] Permanent solid marble skydeck ring + central objective hub
    slab('floor', 0, 0, 10, 10, 0, 1.2, { c: '#e4ecf5' }),
    slab('floor', 0, -14.5, 46, 11, 0, 1.2, { c: '#dce5f0' }),
    slab('floor', 0, 14.5, 46, 11, 0, 1.2, { c: '#dce5f0' }),
    slab('floor', -17, 0, 12, 18, 0, 1.2, { c: '#dce5f0' }),
    slab('floor', 17, 0, 12, 18, 0, 1.2, { c: '#dce5f0' }),
    slab('floor', 0, 0, 46, 3.6, 0, 1.2, { c: '#e4ecf5' }),
    // [6..9] Four weight-breaking sky-glass panels (trigger: 'weight', warnSec: 2.2s, maxPlayers: 2)
    slab('bridge', -8, -5.4, 6.0, 7.2, 0, 0.4, { glass: true, c: '#74d0f5' }),
    slab('bridge', 8, -5.4, 6.0, 7.2, 0, 0.4, { glass: true, c: '#74d0f5' }),
    slab('bridge', -8, 5.4, 6.0, 7.2, 0, 0.4, { glass: true, c: '#74d0f5' }),
    slab('bridge', 8, 5.4, 6.0, 7.2, 0, 0.4, { glass: true, c: '#74d0f5' }),
    // Tall invisible 12m perimeter window boundary colliders
    box('wall', 0, 6.0, -20.1, 46.6, 12.0, 0.4, { hidden: true }),
    box('wall', 0, 6.0, 20.1, 46.6, 12.0, 0.4, { hidden: true }),
    box('wall', -23.1, 6.0, 0, 0.4, 12.0, 40.6, { hidden: true }),
    box('wall', 23.1, 6.0, 0, 0.4, 12.0, 40.6, { hidden: true }),
    // Symmetrical marble lobby cover columns
    box('wall', -11, 2.0, -13.5, 2.0, 4.0, 2.0, { cover: true, c: '#c8d6e5' }),
    box('wall', 11, 2.0, -13.5, 2.0, 4.0, 2.0, { cover: true, c: '#c8d6e5' }),
    box('wall', -11, 2.0, 13.5, 2.0, 4.0, 2.0, { cover: true, c: '#c8d6e5' }),
    box('wall', 11, 2.0, 13.5, 2.0, 4.0, 2.0, { cover: true, c: '#c8d6e5' }),
    ...sceneryBoxes(layers),
  ],
  movers: [
    { size: [4.2, 0.5, 4.2], from: [-19.5, -0.25, -5.5], to: [-19.5, -0.25, 5.5], period: 9, phase: 0, c: '#5cc8ff' },
    { size: [4.2, 0.5, 4.2], from: [19.5, -0.25, 5.5], to: [19.5, -0.25, -5.5], period: 9, phase: 0.5, c: '#5cc8ff' },
  ],
  props: [
    // Dense 360° Glowing Polyfork Saigon Night Skyline (with native .night.json lit skyscraper windows!)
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
  layers,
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
