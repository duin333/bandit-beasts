import { box, pfDecor, slab, type V3 } from '../mapkit';
import { ascent, points, waveArena } from './wave1-kit';

const id = 'hue_citadel';
const pi = Math.PI;
const drops: V3[] = [[0, 1.2, 0], [-10, 0.8, -8], [10, 0.8, -8], [-10, 0.8, 8], [10, 0.8, 8]];

/**
 * A4.4 — Đại Nội Huế (Hue Imperial Courtyard — Ngọ Môn, Hồ Thái Dịch & Điện Thái Hòa)
 * Open-air golden morning imperial citadel surrounded by Hồ Thái Dịch lotus moat (below: 'water')
 * and distant Ngự Bình mountains! Features Polyfork Ngọ Môn City Gate, Điện Thái Hòa pavilions,
 * 4 Wall Corner Towers, 4 Coiled Dragon Pillars, Que Pillar Towers, team vaults & 2 Cửu Vị Thần Công cannons.
 */
export const HUE_CITADEL = waveArena({
  id,
  name: 'Cố Đô Huế',
  tag: 'Cầu lửa thần công · cổng Ngọ Môn',
  half: 29,
  modes: ['team_score', 'heist_rush'],
  targetScore: 100,
  enclosed: false,
  sky: 'morning',
  below: 'floor',
  ...points(13, 11, 0, drops),
  boxes: [
    // Imperial Thanh-stone courtyard Sân Đại Triều Nghi (48x38m) surrounded by Hồ Thái Dịch moat
    slab('floor', 0, 0, 48, 38, 0, 1.4, { c: '#cbb796' }),
    // Central raised ceremonial dais (10x10m, y = 0.4m, 1-step smooth stairs on E/W)
    slab('platform', 0, 0, 10, 10, 0.4, 0.4, { c: '#d4b06a' }),
    ...ascent(-6, 0, 1, 1, 0.4, 5.0, 1.0),
    ...ascent(6, 0, -1, 1, 0.4, 5.0, 1.0),
    // Tall invisible 12m perimeter boundary colliders around 48x38m imperial courtyard so players cannot walk or jump out!
    box('wall', 0, 6.0, -19.2, 48.6, 12.0, 0.6, { hidden: true }),
    box('wall', 0, 6.0, 19.2, 48.6, 12.0, 0.6, { hidden: true }),
    box('wall', -24.2, 6.0, 0, 0.6, 12.0, 38.8, { hidden: true }),
    box('wall', 24.2, 6.0, 0, 0.6, 12.0, 38.8, { hidden: true }),
    // Symmetrical Coiled Dragon Pillar cover colliders (hidden so Polyfork dragon pillars render cleanly!)
    box('wall', -11, 2.4, -8.5, 2.0, 4.8, 2.0, { cover: true, hidden: true }),
    box('wall', 11, 2.4, -8.5, 2.0, 4.8, 2.0, { cover: true, hidden: true }),
    box('wall', -11, 2.4, 8.5, 2.0, 4.8, 2.0, { cover: true, hidden: true }),
    box('wall', 11, 2.4, 8.5, 2.0, 4.8, 2.0, { cover: true, hidden: true }),
  ],
  props: [
    // Grounded 200m Hue royal green parkland, narrow Ho Thai Dich moat + stone bridges + Ngu Binh hills
    { a: 'vietnam-terrain/hue-imperial-mountains', p: [0, -0.35, 0] },
    // Polyfork Ngọ Môn Imperial City Gate at North focal axis (facing courtyard)
    pfDecor('pf/vietnam-maps/hue_citadel/city-gate-77d012', 0, 0, -18.2, { s: 1.15 }),
    // Polyfork Wall Corner Towers at all 4 imperial bastion corners
    pfDecor('pf/vietnam-maps/hue_citadel/wall-corner-tower-524c61', -21.8, 0, -16.8, { s: 0.95 }),
    pfDecor('pf/vietnam-maps/hue_citadel/wall-corner-tower-524c61', 21.8, 0, -16.8, { ry: -pi / 2, s: 0.95 }),
    pfDecor('pf/vietnam-maps/hue_citadel/wall-corner-tower-524c61', -21.8, 0, 16.8, { ry: pi / 2, s: 0.95 }),
    pfDecor('pf/vietnam-maps/hue_citadel/wall-corner-tower-524c61', 21.8, 0, 16.8, { ry: pi, s: 0.95 }),
    // 4 Polyfork Coiled Dragon Pillars serving as ornate imperial cover columns
    pfDecor('pf/vietnam-maps/hue_citadel/coiled-dragon-pillar-7d526a', -11, 0, -8.5, { s: 0.72 }),
    pfDecor('pf/vietnam-maps/hue_citadel/coiled-dragon-pillar-7d526a', 11, 0, -8.5, { s: 0.72 }),
    pfDecor('pf/vietnam-maps/hue_citadel/coiled-dragon-pillar-7d526a', -11, 0, 8.5, { ry: pi, s: 0.72 }),
    pfDecor('pf/vietnam-maps/hue_citadel/coiled-dragon-pillar-7d526a', 11, 0, 8.5, { ry: pi, s: 0.72 }),
    // Imperial Que Pillar Towers, Điện Thái Hòa Pavilion Wings & Bell Towers
    pfDecor('pf/vietnam-maps/hue_citadel/que-pillar-tower-40d7f3', -12.5, 0, -17.5, { s: 0.95 }),
    pfDecor('pf/vietnam-maps/hue_citadel/que-pillar-tower-40d7f3', 12.5, 0, -17.5, { s: 0.95 }),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', -22.2, 0, -7.2, { ry: pi / 2, s: 0.78 }),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', 22.2, 0, -7.2, { ry: -pi / 2, s: 0.78 }),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', -22.2, 0, 7.2, { ry: pi / 2, s: 0.78 }),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', 22.2, 0, 7.2, { ry: -pi / 2, s: 0.78 }),
    pfDecor('pf/vietnam-maps/shared/temple-bell-tower-745387', -32, 0, -28, { s: 1.25 }),
    pfDecor('pf/vietnam-maps/shared/temple-bell-tower-745387', 32, 0, -28, { s: 1.25 }),
    // 2 Blender Cửu Vị Thần Công Imperial Bronze Cannons + Reused Team Vaults
    { a: 'vietnam-terrain/hue-imperial-cannon', p: [-20.8, 0, 0], ry: pi / 2, s: 1.25 },
    { a: 'vietnam-terrain/hue-imperial-cannon', p: [20.8, 0, 0], ry: -pi / 2, s: 1.25 },
    { a: 'vault', p: [-17.5, 0, -13.5], ry: pi / 4, s: 0.95 },
    { a: 'vault', p: [17.5, 0, -13.5], ry: -pi / 4, s: 0.95 },
    // Polyfork Imperial Ochre Citadel Wall (exact same kit & masonry as Ngọ Môn and 4 watchtowers!) sealing all 4 courtyard edges with ZERO gaps!
    ...Array.from({ length: 21 }, (_, i) => -21.0 + i * 2.1).flatMap(x => [
      pfDecor('pf/vietnam-maps/hue_citadel/city-wall-run-1f4c31', x, -1.75, -19.2, { ry: pi, s: 0.55 }),
      pfDecor('pf/vietnam-maps/hue_citadel/city-wall-run-1f4c31', x, -1.75, 19.2, { s: 0.55 }),
    ]),
    ...Array.from({ length: 15 }, (_, i) => -14.7 + i * 2.1).flatMap(z => [
      pfDecor('pf/vietnam-maps/hue_citadel/city-wall-run-1f4c31', -24.2, -1.75, z, { ry: -pi / 2, s: 0.55 }),
      pfDecor('pf/vietnam-maps/hue_citadel/city-wall-run-1f4c31', 24.2, -1.75, z, { ry: pi / 2, s: 0.55 }),
    ]),
    // Imperial Stone Lanterns, Andon Floor Lanterns & Dense 360° Royal Hue Gardens, Pines & Pavilions beyond the moat!
    ...[-15, 15].flatMap(x => [-12, 12].map(z => pfDecor('pf/vietnam-maps/shared/stone-lantern-d56d0a', x, 0, z, { s: 1.35 }))),
    ...[-4.6, 4.6].flatMap(x => [-4.6, 4.6].map(z => pfDecor('pf/vietnam-maps/hue_citadel/andon-floor-lantern-b1b7ea', x, 0.4, z, { s: 1.2 }))),
    ...[-56, -44, -32, -20, -10, 10, 20, 32, 44, 56].map(x =>
      pfDecor('pf/vietnam-maps/shared/tall-pine-tree-ab4108', x, 0, -36, { s: 1.65 })),
    ...[-50, -36, -24, 24, 36, 50].map(x =>
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, 0, -44, { s: 1.6 })),
    ...[-44, -36, 36, 44].flatMap(x => [-24, -12, 0, 12, 24].map(z =>
      pfDecor('pf/vietnam-maps/shared/chinese-scholar-tree-059fce', x, 0, z, { s: 1.45 }))),
    ...[-52, 52].flatMap(x => [-18, 0, 18].map(z =>
      pfDecor('pf/vietnam-maps/shared/tall-pine-tree-ab4108', x, 0, z, { s: 1.55 }))),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', -44, 0, -38, { ry: 0.25, s: 1.05 }),
    pfDecor('pf/vietnam-maps/shared/buddhist-temple-hall-f0aa09', 44, 0, -38, { ry: -0.25, s: 1.05 }),
    pfDecor('pf/vietnam-maps/shared/machiya-townhouse-8ef64e', -46, 0, 12, { ry: pi / 2, s: 1.35 }),
    pfDecor('pf/vietnam-maps/shared/machiya-townhouse-8ef64e', 46, 0, 12, { ry: -pi / 2, s: 1.35 }),
  ],
  mechanics: [
    {
      id: 'imperial_fireball',
      kind: 'score_ball',
      variant: 'fireball',
      spawn: [0, 1.2, 0],
      radius: 0.65,
      points: 25,
      goals: [
        { team: 0, pos: [19.2, 1.2, 0], size: [2.6, 2.4, 5.0] },
        { team: 1, pos: [-19.2, 1.2, 0], size: [2.6, 2.4, 5.0] },
      ],
    },
    {
      id: 'imperial_gate',
      kind: 'escape_gate',
      gates: [
        { pos: [0, 0, -15.5], radius: 2.6, label: 'Cổng Hòa Bình' },
        { pos: [0, 0, 15.5], radius: 2.6, label: 'Cổng Ngọ Môn' },
      ],
      openSec: 9,
      rotateSec: 13,
    },
  ],
  theme: {
    sky: '#e8b36b',
    fog: '#dec194',
    water: '#2e6f73',
    colors: { floor: '#cbb796', wall: '#8c2d23', platform: '#d4b06a' },
  },
});
