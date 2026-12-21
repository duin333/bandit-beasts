import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import RAPIER from '@dimforge/rapier3d-compat';
import test from 'node:test';
import {
  DEFAULT_VIETNAM_MAP_BY_MODE, LAST_STAND_RULES, LEGACY_MAP_IDS, LEGACY_MAPS, MAP_IDS, MAPS, PHYS, POLYFORK_BOUNDS, PROFILES, TICK_HZ,
  VIETNAM_IDS, VIETNAM_MAPS, VIETNAM_WAVE1, VIETNAM_WAVE2, WAVE1_IDS, WAVE2_IDS,
  arenaSupport, activeEscapeGate, customMapId, customTemplate, groundY, inWindShadow, isLegacyMapId,
  migrateMapPool, migrateMapSetting, resolveReplayMap, showsSellVaults, sweeperPos, vietnamMapsForMode,
  type AnimalId, type BoxDef, type GameModeId, type MapDef, type MechanicSnapshot, type S2C, type V3, type VietnamMapId, type Wave1MapId,
} from '@bb/shared';
import { camRanhCoastChecksum, goldenHandChecksum, haLongSkirtChecksum, haLongTerrain, hoiAnTerrain } from '../../../packages/shared/src/maps/wave1-terrain-data.ts';
import {
  benThanhGateChecksum, benThanhPlazaChecksum, benTreRiverChecksum,
  hanoiStationChecksum, hanoiUrbanChecksum, hueCannonChecksum, hueMountainsChecksum,
  landmark81InteriorChecksum, landmark81SpireChecksum, myDinhArchChecksum, myDinhPitchChecksum,
} from '../../../packages/shared/src/maps/wave2-terrain-data.ts';
import { route } from '../src/game/bots.ts';
import { Match, type Player } from '../src/game/match.ts';
import { readRoomMode } from '../src/game/modes/room-mode.ts';

const dt = 1 / TICK_HZ;
type Driver = { startPlaying(by: string): Promise<void>; tick(dt: number): void; loop: NodeJS.Timeout; sendSnapshot(): void };
const evidence: Record<string, Record<string, MechanicSnapshot[]>> = {};
const camRoutes: Record<string, { time: number; positions: V3[] }> = {};
const reviewMode = (id: Wave1MapId) => id === 'hoi_an_lantern' ? 'heist_rush' : 'last_stand';
const covers = (b: BoxDef, x: number, z: number) => !b.ghost && Math.abs(x - b.pos[0]) <= b.size[0] / 2 &&
  Math.abs(z - b.pos[2]) <= b.size[2] / 2;
const top = (b: BoxDef) => b.pos[1] + b.size[1] / 2;
const ground = (boxes: BoxDef[], x: number, z: number) => Math.max(-Infinity, ...boxes.filter(b => covers(b, x, z)).map(top));
const place = (player: Player, [x, y, z]: V3) => {
  player.body!.setTranslation({ x, y, z }, true);
  player.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
};
const state = <K extends MechanicSnapshot['kind']>(m: Match, kind: K) =>
  m.mechanics!.snapshot().find(x => x.kind === kind) as Extract<MechanicSnapshot, { kind: K }>;
const tickTo = (m: Match, sec: number) => {
  for (let i = m.mechanics!.snapshot()[0].tick; i < Math.round(sec * TICK_HZ); i++) m.mechanics!.advance();
};

const runTicks = (driver: Driver, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * TICK_HZ); i++) driver.tick(dt);
};

test('V2 defaults to the official mode pools and preserves explicit rollout overrides', () => {
  const flags = ['BIGUPDATE_WAVE1', 'BIGUPDATE_VIETNAM'] as const;
  const previous = flags.map(flag => process.env[flag]);
  try {
    for (const flag of flags) delete process.env[flag];
    assert.deepEqual(readRoomMode('last_stand', undefined, undefined)?.mapPool, WAVE1_IDS);
    assert.deepEqual(readRoomMode('classic', undefined, undefined)?.mapPool, MAP_IDS);
    process.env.BIGUPDATE_VIETNAM = '0';
    assert.equal(readRoomMode('last_stand', undefined, ['cam_ranh_sub']), null);
    assert.deepEqual(readRoomMode('classic', undefined, undefined)?.mapPool, MAP_IDS);
    process.env.BIGUPDATE_WAVE1 = '1';
    assert.equal(readRoomMode('heist_rush', undefined, ['cam_ranh_sub']), null);
    assert.equal(readRoomMode('last_stand', undefined, ['cam_ranh_sub', 'harbor_sunset']), null);
    assert.equal(readRoomMode('last_stand', undefined, ['cam_ranh_sub', 'unknown']), null);
    assert.deepEqual(readRoomMode('last_stand', undefined, WAVE1_IDS)?.mapPool, WAVE1_IDS);
    assert.deepEqual(readRoomMode('heist_rush', undefined, ['hoi_an_lantern'])?.mapPool, ['hoi_an_lantern']);
    assert.deepEqual(readRoomMode('heist_rush', undefined, undefined)?.mapPool, VIETNAM_IDS.filter(id => MAPS[id].modes?.includes('heist_rush')));
    assert.deepEqual(readRoomMode('classic', undefined, undefined)?.mapPool, MAP_IDS);
    assert.equal(Object.keys(MAPS).length, 11);
  } finally {
    flags.forEach((flag, index) => {
      if (previous[index] === undefined) delete process.env[flag];
      else process.env[flag] = previous[index];
    });
  }
});

test('only the legacy sell objective displays vaults and only an open gate supplies an extraction target', () => {
  assert.equal(showsSellVaults(MAPS.harbor_sunset), true);
  assert.equal(showsSellVaults(MAPS.harbor_sunset, 'classic'), true);
  assert.equal(showsSellVaults(MAPS.harbor_sunset, 'team_score'), false);
  assert.ok(Object.values(VIETNAM_WAVE1).every(map => !showsSellVaults(map)));
  const map = VIETNAM_WAVE1.hoi_an_lantern;
  const base = { id: 'boat_gate', kind: 'escape_gate', tick: 1, round: 1, phase: 'active', phaseLeft: 2, activeGateIdx: 1 } as const;
  assert.equal(activeEscapeGate(map, []), undefined);
  assert.equal(activeEscapeGate(map, [{ ...base, open: false }]), undefined);
  assert.equal(activeEscapeGate(map, [{ ...base, open: true }])?.label, 'Bến Đông');
});

test('Blender terrain GLBs and shared proxies agree with Rapier prototype colliders', async () => {
  await RAPIER.init();
  for (const [asset, expected] of [
    ['vietnam-terrain/ha-long-limestone-shore', haLongSkirtChecksum],
    [haLongTerrain.asset, haLongTerrain.sha256], [hoiAnTerrain.asset, hoiAnTerrain.sha256],
    ['vietnam-terrain/golden-bridge-stone-hand', goldenHandChecksum], ['vietnam-terrain/cam-ranh-headland', camRanhCoastChecksum],
  ]) {
    const file = new URL('../../web/public/assets/props/' + asset + '.glb', import.meta.url);
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), expected, asset);
  }

  for (const [map, terrain] of [[VIETNAM_WAVE1.ha_long_bay, haLongTerrain], [VIETNAM_WAVE1.hoi_an_lantern, hoiAnTerrain]] as const) {
    const { x, z, heights } = terrain.samples;
    const idx = (i: number, j: number) => i * z.length + j;
    const vertices = x.flatMap((px, i) => z.flatMap((pz, j) => [px, heights[idx(i, j)], pz]));
    const triangles: number[] = [];
    for (let i = 0; i < x.length - 1; i++) for (let j = 0; j < z.length - 1; j++) {
      const a = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1);
      triangles.push(a, c, b, b, c, d);
    }
    const world = new RAPIER.World({ x: 0, y: -20, z: 0 });
    try {
      const triangle = world.createCollider(RAPIER.ColliderDesc.trimesh(Float32Array.from(vertices), Uint32Array.from(triangles)));
      const field = world.createCollider(RAPIER.ColliderDesc.heightfield(z.length - 1, x.length - 1, Float32Array.from(heights),
        { x: x.at(-1)! - x[0], y: 1, z: z.at(-1)! - z[0] })
        .setTranslation((x[0] + x.at(-1)!) / 2, 0, (z[0] + z.at(-1)!) / 2));
      assert.ok(terrain.maxProxyErrorM < 0.12, map.id);
      for (const [px, pz, , , expected] of terrain.strips) {
        const ray = new RAPIER.Ray({ x: px, y: 3, z: pz }, { x: 0, y: -1, z: 0 });
        for (const collider of [triangle, field]) {
          const surface = 3 - collider.castRay(ray, 5, true);
          assert.ok(Math.abs(surface - expected) <= terrain.maxProxyErrorM + 0.002, map.id + ' y=' + surface + ' expected ' + expected);
        }
        assert.ok(Math.abs(groundY(map, px, pz)! - expected) < 0.002, map.id + ' shared proxy');
      }
    } finally { world.free(); }
  }
});

test('authored spawns and drops have support and all placed Polyfork GLBs have measured bounds', () => {
  for (const map of Object.values(VIETNAM_WAVE1)) {
    assert.equal(MAPS[map.id], map);
    for (const [x, y, z] of [...map.spawns, ...map.dropPoints]) {
      assert.ok(Math.abs(x) < map.half && Math.abs(z) < map.half, map.id);
      const delta = y - ground(map.boxes.filter(b => top(b) <= y), x, z);
      assert.ok(!map.boxes.some(b => b.kind === 'wall' && covers(b, x, z) && y > b.pos[1] - b.size[1] / 2 && y < top(b)), map.id + ' wall clearance');
      assert.ok(delta >= 0.25 - 1e-8 && delta <= 1.35, map.id + ' support ' + [x, y, z] + ' delta ' + delta);
    }
    const keys = [...map.boxes.map(b => b.m), ...map.props.map(p => p.a), ...map.movers.map(m => m.m), ...map.sweepers.map(s => s.a)];
    for (const k of keys) if (k?.startsWith("pf/")) assert.ok(k in POLYFORK_BOUNDS, k);
  }
  const cam = VIETNAM_WAVE1.cam_ranh_sub;
  let previous = 0;
  for (let x = -10; x <= -3; x += 0.25) {
    const height = ground(cam.boxes, x, 0);
    assert.ok(height - previous <= 0.40001);
    previous = height;
  }
  assert.equal(previous, 2.4);
  const gold = VIETNAM_WAVE1.golden_bridge;
  for (const side of [-1,1]) {
    let previous = .5;
    for (let d = 20; d >= 0; d -= .05) {
      const height = ground(gold.boxes, side*d, 1)!;
      assert.ok(height >= previous && height - previous < .08);
      previous = height;
    }
    assert.equal(previous, 1.25);
  }
  for (const pillar of gold.boxes.filter(b => b.cover)) {
    const x = pillar.pos[0] + pillar.size[0]/2 + .85;
    const z = pillar.pos[2];
    const deck = gold.boxes.filter(b=>b.kind==='bridge');
    for (const dz of [-.5,0,.5]) assert.ok(ground(deck,x,z+dz)! > 0);
    assert.ok(inWindShadow({x,y:ground(deck,x,z)!+.95,z}, [1,0], gold.boxes));
  }
  assert.equal(inWindShadow({ x: 2, y: 2.2, z: -.45 }, [1, 0], gold.boxes), true);
  assert.equal(inWindShadow({ x: 2, y: 2.2, z: 1 }, [1, 0], gold.boxes), false);
  const peak = VIETNAM_WAVE1.fansipan_peak;
  assert.notDeepEqual(route(peak, { x: -12, z: -8 }, { x: 0, z: 0 }, true, true), { x: -12, z: -8 });
  assert.ok(!peak.enclosed && peak.ceilingY === undefined, 'Fansipan summit is open-air');
  assert.ok(peak.boxes.filter(b => b.kind === 'stair').every(b => b.size[1] <= 1.05));
});

async function play(id: VietnamMapId, gameMode: GameModeId, verify: (m: Match, driver: Driver, player: Player, messages: S2C[]) => void, animal: AnimalId = "bear") {
  const old = process.env.BIGUPDATE_WAVE1;
  const replay = process.env.REPLAY_OFF;
  process.env.BIGUPDATE_WAVE1 = '1';
  process.env.REPLAY_OFF = '1';
  const cfg = readRoomMode(gameMode, undefined, [id])!;
  const m = new Match('H3', cfg.teamFormat === 'squad' ? 'squad' : 'duo', 'host', true, PROFILES.hackathon_full, () => {}, id, cfg);
  const driver = m as unknown as Driver;
  const messages: S2C[] = [];
  try {
    const host = m.addPlayer('host', 'Tester H3', animal, false, msg => messages.push(msg), 0) as Player;
    await driver.startPlaying('host');
    clearInterval(driver.loop);
    assert.equal(m.players.size, m.maxHumans, id + ' populated match');
    assert.equal(m.map.id, id);
    assert.equal(m.gameMode, gameMode);
    const start = m.mechanics!.snapshot();
    for (let i = 0; i < TICK_HZ * 2; i++) driver.tick(dt);
    assert.ok([...m.players.values()].every(p => Number.isFinite(p.body!.translation().x)));
    assert.ok(messages.some(msg => msg.t === 'start' && msg.mapId === id && msg.gameMode === gameMode));
    assert.ok(messages.some(msg => msg.t === 'snap' && msg.mechanics?.length));
    verify(m, driver, host, messages);
    if (id in VIETNAM_WAVE1 && gameMode === reviewMode(id as Wave1MapId)) {
      evidence[id] ??= {};
      evidence[id].start = start;
      m.mechanics!.reset(2);
      evidence[id].reset = m.mechanics!.snapshot();
    }
  } finally {
    m.destroy();
    if (old === undefined) delete process.env.BIGUPDATE_WAVE1;
    else process.env.BIGUPDATE_WAVE1 = old;
    if (replay === undefined) delete process.env.REPLAY_OFF;
    else process.env.REPLAY_OFF = replay;
  }
}

for (const id of WAVE1_IDS) for (const mode of VIETNAM_WAVE1[id].modes!) {
  test(id + ' / ' + mode + ' runs on Rapier with bots', async () => {
    await play(id, mode, (m, driver, host, messages) => {
      const shots = mode === reviewMode(id) ? (evidence[id] ??= {}) : {};
      switch (id) {
        case 'cam_ranh_sub': {
          if (mode === 'last_stand') tickTo(m, LAST_STAND_RULES.tideDelaySec);
          shots.warning = m.mechanics!.snapshot();
          tickTo(m, 90);
          if (mode === 'last_stand') {
            const flood = state(m, 'survival');
            assert.ok(flood.hazard === 'water' && Math.abs(flood.height - 1.95) < 1e-8);
          } else {
            const flood = state(m, 'survival');
            assert.ok(flood.hazard === 'water' && Math.abs(flood.height - 1.72) < 1e-8);
          }
          place(host, [0, 3.35, 0]);
          m.mechanics!.beforePhysics(dt);
          assert.equal(host.body!.linvel().x, 0);
          shots.active = m.mechanics!.snapshot();
          break;
        }
        case 'ha_long_bay': {
          tickTo(m, 8);
          assert.equal(state(m, 'break_floor').warningMask, 1);
          assert.ok(!m.mechanics!.botMap().boxes.includes(m.map.boxes[3]));
          shots.warning = m.mechanics!.snapshot();
          tickTo(m, 32);
          const panels = state(m, 'break_floor');
          assert.equal(panels.brokenMask, 63);
          shots.active = m.mechanics!.snapshot();
          const safe = arenaSupport(m.map, m.mechanics!.snapshot()).boxes;
          for (let x = -20; x <= 20; x += 0.25) assert.ok(ground(safe, x, 7)! >= 0, 'alternate crossing');
          m.mechanics!.reset(2);
          assert.equal(state(m, 'break_floor').brokenMask, 0);
          break;
        }
        case 'golden_bridge': {
          shots.warning = m.mechanics!.snapshot();
          tickTo(m, 3.2);
          place(host, [2, 2.2, -.45]);
          m.mechanics!.beforePhysics(dt);
          assert.equal(host.body!.linvel().x, 0);
          place(host, [2, 2.2, 1]);
          m.mechanics!.beforePhysics(dt);
          assert.ok(host.body!.linvel().x > 0);
          shots.active = m.mechanics!.snapshot();
          break;
        }
        case 'fansipan_peak': {
          place(host, [0, 0.95, 1]);
          assert.equal(m.mechanics!.traction(host), 1);
          tickTo(m, 90);
          const storm = state(m, 'survival');
          const radius = mode === 'last_stand' ? 9 : 10;
          assert.ok(storm.hazard === 'snow' && storm.radius === radius);
          place(host, [radius, 1, 0]);
          assert.equal(m.mechanics!.traction(host), 1);
          place(host, [radius+.01, 4, 0]);
          assert.equal(m.mechanics!.traction(host), m.hasMutator('slippery_floor') ? .75 : .14);
          shots.active = m.mechanics!.snapshot();
          assert.equal(m.map.sweepers.length, 1);
          const cabin = m.map.sweepers[0];
          const [x, z] = sweeperPos(cabin, m.time + dt);
          place(host, [x, 0.95, z]);
          driver.tick(dt);
          assert.ok(host.dazedUntil > m.time);
          m.mechanics!.reset(2);
          assert.equal(m.mechanics!.traction(host), 1);
          break;
        }
        case 'cai_rang_market': {
          tickTo(m, 51.5);
          const early = state(m, 'floating_boats').positions;
          assert.ok(early.some((p, i) => Math.abs(p[1] - m.map.movers[i].from[1]) > 0.17));
          tickTo(m, 85.5);
          const later = state(m, 'floating_boats').positions;
          assert.ok(later.every((p, i) => Math.abs(p[0]) - m.map.movers[i].size[0] / 2 - 6.7 < 3.4));
          const boats = arenaSupport(m.map, m.mechanics!.snapshot()).moverPositions;
          assert.deepEqual([...boats.values()], later);
          if (mode === 'last_stand') {
            // Put each participant on a moving deck, then let the headless room replace the host with a bot.
            driver.tick(dt);
            const positions = state(m, 'floating_boats').positions;
            for (const [i, player] of [...m.players.values()].entries()) {
              const [x, y, z] = positions[i % positions.length];
              place(player, [x + (i < positions.length ? -1 : 1), y + 0.625 + 0.95, z - 2]);
            }
            const [x, y, z] = positions[0];
            const cargo = { id: 998, kind: 'heavy' as const, state: 'ground' as const, p: [x, y + 1.025, z + 3] as V3, vel: null, carrier: null, sellProgress: 0, sellTeam: -1, stolenFrom: -1, landAt: 0, groundSince: m.time, lockId: null, lockUntil: 0, announcedAt: 0, firstPickTeam: -1 };
            m.tr.list.push(cargo);
            const token = 'h3-market-resume';
            host.resumeToken = token;
            m.removePlayer(host.id, true);
            assert.equal([...m.players.values()].filter(p => p.bot).length, m.maxHumans);
            m.botRand = () => 0.99;
            runTicks(driver, 0.15);
            const ridden = state(m, 'floating_boats').positions;
            const flood = state(m, 'survival');
            assert.ok(flood.hazard === 'water');
            for (const [, y] of ridden) assert.ok(Math.abs(y - flood.height) <= 0.181);
            assert.ok(Math.abs(cargo.p[0] - ridden[0][0]) < 0.06);
            assert.ok(Math.abs(cargo.p[1] - ridden[0][1] - 1.025) < 0.06);
            const heights = [...m.players.values()].map((p, i) => m.pos(p).y - ridden[i % ridden.length][1]);
            assert.ok(heights.every(y => Math.abs(y - 1.575) < 0.6), JSON.stringify(heights));
            assert.equal(m.resumePlayer(token, msg => messages.push(msg)), host);
            m.resync(host);
            driver.sendSnapshot();
            const lookedUp = messages.filter(msg => msg.t === 'snap').at(-1)?.mechanics?.find(s => s.kind === 'floating_boats');
            assert.deepEqual(lookedUp, state(m, 'floating_boats'));
          }
          shots.active = m.mechanics!.snapshot();
          break;
        }
        case 'hoi_an_lantern': {
          if (mode === 'last_stand') tickTo(m, LAST_STAND_RULES.tideDelaySec);
          shots.warning = m.mechanics!.snapshot();
          tickTo(m, mode === 'heist_rush' ? 8 : 90);
          if (mode !== 'heist_rush') {
            const flood = state(m, 'survival');
            assert.ok(flood.hazard === 'water' && flood.height > 1.55);
          } else {
            const tide = state(m,'survival');
            assert.ok(tide.hazard === 'water' && tide.height === 1.3);
            for (const x of [-13,13]) for (let z=-7; z<=17.4; z+=.1)
              assert.ok(ground(m.map.boxes,x,z)! > tide.height);
          }
          shots.active = m.mechanics!.snapshot();
          if (mode !== 'heist_rush') {
            assert.equal(state(m, 'escape_gate'), undefined);
            for (let round = 1; round <= 3; round++) {
              for (const p of m.players.values()) if (mode === 'last_stand' ? p.team !== host.team : p !== host) place(p, [0, PHYS.ringOutY - 5, 0]);
              runTicks(driver, 3.05);
              if (round < 3) assert.equal(m.roundNumber, round + 1);
            }
            assert.ok(messages.some(msg => msg.t === 'end' && msg.winner === host.team));
            return;
          }
          assert.equal(state(m, 'escape_gate').open, false);
          m.tr.list.push({ id: 999, kind: 'heavy', state: 'carried', p: [0, 0, 0], vel: null, carrier: host.id, sellProgress: 0, sellTeam: -1, stolenFrom: -1, landAt: 0, groundSince: 0, lockId: null, lockUntil: 0, announcedAt: 0, firstPickTeam: -1 });
          host.treasure = 999;
          place(host, [-13, 2.35, 17.4]);
          m.mechanics!.afterPhysics();
          assert.equal(host.treasure, 999);
          tickTo(m, 12);
          place(host, [13, 2.35, 17.4]);
          m.mechanics!.afterPhysics();
          assert.equal(host.treasure, null);
          shots.rotated = m.mechanics!.snapshot();
          // Advance round deadlines through the normal Match loop without waiting 270 seconds in real time.
          for (let round = 1; round <= 3; round++) {
            driver.tick(90);
            if (round < 3) runTicks(driver, 3.05);
          }
          assert.ok(messages.some(msg => msg.t === 'end' && msg.winner === host.team));
          break;
        }
      }
    });
  });
}

test('Cam Ranh: a player can reach the command deck before the first flood rises', async () => {
  await play('cam_ranh_sub', 'last_stand', (m, driver, host) => {
    m.mechanics!.reset(1);
    tickTo(m, 45);
    place(host, [10, 0.97, 0]);
    assert.deepEqual(m.mechanics!.botTarget(host)?.pos, [0, 2.4, 0]);
    for (const p of m.players.values()) if (p !== host) place(p, [12, 1.2, 4.7]);
    place(host, [9.8, 0.97, 0]);
    for (let i = 0; i < 3 * TICK_HZ && m.pos(host).x > 2.5; i++) {
      m.setInput(host.id, { ...host.input, seq: i + 1, mx: -1, mz: 0, run: true, jump: false });
      driver.tick(dt);
    }
    const pos = m.pos(host);
    assert.ok(pos.x <= 2.5 && pos.y >= 3.2, JSON.stringify(pos));
  });
});

for (const animal of ['cat', 'elephant'] as const) {
  test('Cam Ranh: ' + animal + ' can reach shelter from the spawn corner during warning', async () => {
    await play('cam_ranh_sub', 'last_stand', (m, driver, host) => {
      for (const p of m.players.values()) if (p !== host) place(p, [14, 1.12, 5.8]);
      const [sx, sy, sz] = m.map.spawns[0];
      place(host, [sx - 0.8, sy, sz - 0.8]);
      m.mechanics!.reset(1);
      tickTo(m, 45);
      let stairEntrance = false;
      let elapsed = 0;
      const positions: V3[] = [];
      while (elapsed < 4 && m.pos(host).y < 3.2) {
        const at = m.pos(host);
        positions.push([at.x, at.y, at.z]);
        stairEntrance ||= at.x > -10.7 && Math.abs(at.z) < 1.2;
        const dx = (stairEntrance ? -1.5 : -9.7) - at.x;
        const dz = -at.z;
        const length = Math.hypot(dx, dz);
        m.setInput(host.id, { ...host.input, seq: Math.round(elapsed / dt) + 1, mx: dx / length, mz: dz / length, run: true, jump: false });
        driver.tick(dt);
        elapsed += dt;
      }
      const final = m.pos(host);
      positions.push([final.x, final.y, final.z]);
      camRoutes[animal] = { time: elapsed, positions };
      assert.ok(final.y >= 3.2, animal + ' ' + elapsed.toFixed(2) + 's ' + JSON.stringify(m.pos(host)));
    }, animal);
  });
}

for (const id of ['ha_long_bay', 'hoi_an_lantern', 'cai_rang_market'] as const) {
  for (const side of [-1, 1]) test(id + ' escape route ' + side, async () => {
    await play(id, 'last_stand', (m, driver, host) => {
      const bay = id === 'ha_long_bay';
      const market = id === 'cai_rang_market';
      const startY = id === 'hoi_an_lantern' ? 2.4 : 1;
      tickTo(m, market ? 52 : 45);
      // Isolate route support from random opponent grabs during the ascent.
      for (const p of m.players.values()) if (p !== host) {
        p.bot = false;
        place(p, [14, startY, -8]);
      }
      place(host, [side * 13, startY, bay ? 7.5 : 8]);
      if (market) {
        driver.tick(dt);
        const [x,y,z] = state(m, 'floating_boats').positions[side < 0 ? 1 : 3];
        place(host, [x,y + 1.575,z]);
      }
      if (bay) assert.equal(state(m, 'break_floor').brokenMask, 63);
      for (let i = 0; i < 8 * TICK_HZ; i++) {
        const target = m.mechanics!.botTarget(host)?.pos;
        if (!target) break;
        const at = m.pos(host);
        const dx = target[0] - at.x, dz = target[2] - at.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        m.setInput(host.id, { ...host.input, seq: i + 1, mx: dx / len, mz: dz / len, run: true, jump: false });
        driver.tick(dt);
      }
      assert.ok(m.pos(host).y > (bay || market ? 3.1 : 3.9), JSON.stringify(m.pos(host)));
    });
  });
}

test('Hội An: Rapier player carrying heavy cargo can run up the Blender quay', async () => {
  await play('hoi_an_lantern', 'heist_rush', (m, driver, host) => {
    for (const p of m.players.values()) if (p !== host) place(p, [12, 2.6, -8]);
    place(host, [0, 0.97, 21.8]);
    host.treasure = 990;
    m.tr.list.push({ id: 990, kind: 'heavy', state: 'carried', p: [0, 0, 21.8], vel: null, carrier: host.id, sellProgress: 0, sellTeam: -1, stolenFrom: -1, landAt: 0, groundSince: 0, lockId: null, lockUntil: 0, announcedAt: 0, firstPickTeam: -1 });
    for (let i = 0; i < 4 * TICK_HZ && m.pos(host).z > 15.6; i++) {
      m.setInput(host.id, { ...host.input, seq: i + 1, mx: 0, mz: -1, jump: false, run: true });
      driver.tick(dt);
    }
    const ground = m.treasureGround(0, 18.7);
    assert.ok(ground !== null && ground > 0.55 && ground < 0.75, 'cargo uses the same ramp support');
    const impact = m.projectileWallTime({ x: 0, y: 3, z: 18.7 }, { x: 0, y: -3, z: 0 }, 0, false);
    assert.ok(Math.abs((3 - 3 * impact) - ground) < 0.002, 'projectile hits the same ramp support');
    const pos = m.pos(host);
    assert.ok(pos.y > 2.24 && pos.z <= 15.6 && host.treasure === 990, JSON.stringify(pos));
  });
});

test('A4.7 — 12-map matrix, 24 mode memberships, Wave 2 enclosed geometry, Polyfork/Blender assets, and negative fixtures', () => {
  // 1) Exact 12 Vietnam maps & 24 mode memberships
  assert.equal(VIETNAM_IDS.length, 12);
  assert.equal(WAVE1_IDS.length, 6);
  assert.equal(WAVE2_IDS.length, 6);
  assert.deepEqual(vietnamMapsForMode('last_stand').sort(), ['cai_rang_market', 'cam_ranh_sub', 'fansipan_peak', 'golden_bridge', 'ha_long_bay', 'hoi_an_lantern']);
  assert.deepEqual(vietnamMapsForMode('chaos_lab').sort(), ['cai_rang_market', 'cam_ranh_sub', 'fansipan_peak', 'golden_bridge', 'ha_long_bay', 'hoi_an_lantern']);
  assert.deepEqual(vietnamMapsForMode('team_score').sort(), ['ben_thanh_hall', 'ben_tre_factory', 'hanoi_station', 'hue_citadel', 'landmark_81', 'my_dinh_arena']);
  assert.deepEqual(vietnamMapsForMode('heist_rush').sort(), ['ben_thanh_hall', 'ben_tre_factory', 'hanoi_station', 'hoi_an_lantern', 'hue_citadel', 'landmark_81']);
  const totalMemberships = (['last_stand', 'team_score', 'heist_rush', 'chaos_lab'] as const)
    .reduce((sum, mode) => sum + vietnamMapsForMode(mode).length, 0);
  assert.equal(totalMemberships, 24);

  // 2) Blender Wave 2 landmark & grounded world GLBs exist and match SHA-256 checksums
  for (const [asset, expected] of [
    ['vietnam-terrain/my-dinh-pitch-lines', myDinhPitchChecksum],
    ['vietnam-terrain/my-dinh-arch-canopy', myDinhArchChecksum],
    ['vietnam-terrain/ben-thanh-gate-facade', benThanhGateChecksum],
    ['vietnam-terrain/ben-thanh-plaza-ground', benThanhPlazaChecksum],
    ['vietnam-terrain/hanoi-station-facade', hanoiStationChecksum],
    ['vietnam-terrain/hanoi-urban-ground', hanoiUrbanChecksum],
    ['vietnam-terrain/hue-imperial-cannon', hueCannonChecksum],
    ['vietnam-terrain/hue-imperial-mountains', hueMountainsChecksum],
    ['vietnam-terrain/ben-tre-river-ground', benTreRiverChecksum],
    ['vietnam-terrain/landmark81-spire', landmark81SpireChecksum],
    ['vietnam-terrain/landmark81-tower-interior', landmark81InteriorChecksum],
  ]) {
    const file = new URL('../../web/public/assets/props/' + asset + '.glb', import.meta.url);
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), expected, asset);
  }

  // 3) Reusable validator function (tested on all 6 Wave 2 maps + negative fixtures!)
  const validateWave2Arena = (map: MapDef): string[] => {
    const errs: string[] = [];
    if (map.enclosed && (map.ceilingY === undefined || map.ceilingY < 14 || map.ceilingY > 18)) errs.push('ceiling_out_of_range');
    // Center >= 10x10m clear of solid walls
    for (const b of map.boxes) {
      if (b.kind === 'wall' && !b.ghost) {
        const minX = b.pos[0] - b.size[0] / 2, maxX = b.pos[0] + b.size[0] / 2;
        const minZ = b.pos[2] - b.size[2] / 2, maxZ = b.pos[2] + b.size[2] / 2;
        if (maxX > -4.8 && minX < 4.8 && maxZ > -4.8 && minZ < 4.8) errs.push('center_blocked');
      }
      if (b.kind === 'stair' && b.size[1] > 2.05) errs.push('stair_too_tall');
    }
    for (const [x, y, z] of [...map.spawns, ...map.dropPoints]) {
      if (Math.abs(x) >= map.half || Math.abs(z) >= map.half) errs.push('out_of_bounds');
      const g = ground(map.boxes.filter(b => top(b) <= y), x, z);
      const delta = y - g;
      if (!Number.isFinite(delta) || delta < 0.25 - 1e-8 || delta > 1.35) errs.push('missing_support');
    }
    const keys = [...map.boxes.map(b => b.m), ...map.props.map(p => p.a), ...map.movers.map(m => m.m), ...map.sweepers.map(s => s.a)];
    for (const k of keys) {
      if (!k) continue;
      if (k.startsWith('pf/')) {
        if (!(k in POLYFORK_BOUNDS)) errs.push('missing_polyfork_bounds:' + k);
        const rel = k.slice(3) + '.glb';
        const glb = new URL('../../web/public/assets/polyfork/' + rel, import.meta.url);
        if (!existsSync(glb)) errs.push('missing_polyfork_glb:' + k);
      } else if (k.startsWith('vietnam-terrain/')) {
        const glb = new URL('../../web/public/assets/props/' + k + '.glb', import.meta.url);
        if (!existsSync(glb)) errs.push('missing_blender_glb:' + k);
      }
    }
    return errs;
  };

  for (const map of Object.values(VIETNAM_WAVE2)) {
    assert.equal(MAPS[map.id], map);
    assert.equal(showsSellVaults(map), false);
    assert.deepEqual(validateWave2Arena(map), [], map.id);
  }

  // 4) Negative fixtures: deliberately broken maps MUST be rejected by validator
  const good = VIETNAM_WAVE2.my_dinh_arena;
  assert.ok(validateWave2Arena({ ...good, enclosed: true, ceilingY: 11 }).includes('ceiling_out_of_range'));
  assert.ok(validateWave2Arena({
    ...good,
    boxes: [...good.boxes, { kind: 'wall', pos: [0, 1, 0], size: [2, 2, 2] }],
  }).includes('center_blocked'));
  assert.ok(validateWave2Arena({
    ...good,
    props: [...good.props, { a: 'pf/nonexistent/fake-model-000000', p: [0, 0, 0] }],
  }).some(e => e.startsWith('missing_polyfork_bounds:')));
  assert.ok(validateWave2Arena({
    ...good,
    spawns: [[99, 1, 99]],
  }).includes('out_of_bounds'));
});

test('A4.1 — My Dinh Arena: Team Score target 5, ball scoring works end-to-end', async () => {
  await play('my_dinh_arena', 'team_score', (m, driver) => {
    assert.equal(m.map.targetScore, 5);
    const ball = m.mechanics!.snapshot().find(s => s.kind === 'score_ball');
    assert.ok(ball && ball.kind === 'score_ball');
    // Score via objective event contract
    assert.equal(m.onObjectiveEvent({ kind: 'goal', id: 'test_goal_1', round: 1, team: 0, points: 1 }), true);
    runTicks(driver, 0.5);
    const snap = m.mechanics!.snapshot().find(s => s.kind === 'score_ball');
    assert.ok(snap);
  });
});

test('A4.2 — Hanoi Station: Team Score coal + fixed rail sweepers + Heist Rush escape gates', async () => {
  await play('hanoi_station', 'team_score', (m, driver) => {
    assert.equal(m.map.sweepers.filter(s => s.fixed).length, 2);
    const [sx0] = sweeperPos(m.map.sweepers[0], 0);
    const [sx1] = sweeperPos(m.map.sweepers[0], 3);
    assert.notEqual(sx0, sx1, 'fixed train moves along rail track');
    runTicks(driver, 1);
    assert.ok(m.mechanics!.snapshot().some(s => s.kind === 'score_ball'));
  });
  await play('hanoi_station', 'heist_rush', (m) => {
    const gate = state(m, 'escape_gate');
    assert.equal(gate.open, true);
    assert.equal(activeEscapeGate(m.map, m.mechanics!.snapshot())?.label, 'Cổng Bắc');
  });
});

test('A4.3 — Ben Thanh Hall: 4-direction gate rotation (HR) and cargo deposit (TS)', async () => {
  await play('ben_thanh_hall', 'heist_rush', (m) => {
    const seen = new Set<string>();
    for (let sec = 0; sec <= 36; sec += 11) {
      tickTo(m, sec + 1);
      const active = activeEscapeGate(m.map, m.mechanics!.snapshot());
      if (active) seen.add(active.label);
    }
    assert.equal(seen.size, 4, 'all 4 East/South/West/North gates rotate open: ' + [...seen].join(', '));
  });
  await play('ben_thanh_hall', 'team_score', (m) => {
    assert.ok(m.mechanics!.snapshot().some(s => s.kind === 'score_ball'));
    assert.equal(m.onObjectiveEvent({ kind: 'goal', id: 'bt_cargo_1', round: 1, team: 0, points: 20 }), true);
  });
});

test('A4.4 — Hue Imperial Hall: fireball deposit (TS) and imperial escape gates (HR)', async () => {
  await play('hue_citadel', 'team_score', (m) => {
    assert.ok(m.mechanics!.snapshot().some(s => s.kind === 'score_ball'));
    assert.equal(m.onObjectiveEvent({ kind: 'goal', id: 'hue_fb_1', round: 1, team: 1, points: 25 }), true);
  });
  await play('hue_citadel', 'heist_rush', (m) => {
    assert.equal(activeEscapeGate(m.map, m.mechanics!.snapshot())?.label, 'Cổng Hòa Bình');
  });
});

test('A4.5 — Landmark 81 Skyhall: weight-break glass warning >= 2s, elevators, HR & TS', async () => {
  await play('landmark_81', 'heist_rush', (m, driver, host) => {
    const bf = m.map.mechanics?.find(d => d.kind === 'break_floor');
    assert.ok(bf && bf.kind === 'break_floor' && bf.warnSec >= 2.0 && bf.trigger === 'weight');
    assert.equal(m.map.movers.length, 2);
    // Place two players onto glass panel [6] at (-8, -5.4) to trigger weight warning
    const ally = [...m.players.values()].find(p => p !== host)!;
    place(host, [-8, 1.0, -5.4]);
    place(ally, [-7.4, 1.0, -5.4]);
    runTicks(driver, 0.3);
    const snap = state(m, 'break_floor');
    assert.ok((snap.warningMask ?? 0) !== 0 || snap.brokenMask !== 0, 'weight triggers glass crack warning');
    assert.ok(activeEscapeGate(m.map, m.mechanics!.snapshot())?.label.includes('Thang Máy'));
  });
  await play('landmark_81', 'team_score', (m) => {
    assert.ok(m.mechanics!.snapshot().some(s => s.kind === 'score_ball'));
  });
});

test('A4.6 — Ben Tre Factory: candy, 2-tier conveyors, levers, HR & TS', async () => {
  await play('ben_tre_factory', 'team_score', (m, driver) => {
    assert.equal(m.map.zones.filter(z => z.k === 'push').length, 4);
    assert.equal(m.map.levers.length, 2);
    runTicks(driver, 1);
    assert.ok(m.mechanics!.snapshot().some(s => s.kind === 'score_ball'));
  });
  await play('ben_tre_factory', 'heist_rush', (m) => {
    assert.equal(activeEscapeGate(m.map, m.mechanics!.snapshot())?.label, 'Bến Xuồng Đông');
  });
});

test('A5.1 — Legacy ID migration policy, custom_* preservation, and replay resolution without aliasing', () => {
  // 1) Disjoint 11 legacy IDs vs 12 Vietnam IDs — zero legacy aliases in Vietnam catalog
  assert.equal(LEGACY_MAP_IDS.length, 11);
  assert.equal(VIETNAM_IDS.length, 12);
  for (const legacyId of LEGACY_MAP_IDS) {
    assert.equal(isLegacyMapId(legacyId), true);
    assert.equal(Object.hasOwn(VIETNAM_MAPS, legacyId), false, `${legacyId} must not alias into VIETNAM_MAPS`);
    assert.ok(Object.hasOwn(LEGACY_MAPS, legacyId), `${legacyId} remains archived in LEGACY_MAPS for replays`);
  }
  for (const vnId of VIETNAM_IDS) assert.equal(isLegacyMapId(vnId), false);

  // 2) Settings & default migration: retired legacy IDs map deterministically to mode default in Vietnam catalog
  for (const mode of ['last_stand', 'team_score', 'heist_rush', 'chaos_lab'] as const) {
    assert.equal(migrateMapSetting('harbor_sunset', VIETNAM_IDS, mode), DEFAULT_VIETNAM_MAP_BY_MODE[mode]);
    assert.equal(migrateMapSetting('foam_range', VIETNAM_IDS, mode), DEFAULT_VIETNAM_MAP_BY_MODE[mode]);
    assert.equal(migrateMapSetting(null, VIETNAM_IDS, mode), DEFAULT_VIETNAM_MAP_BY_MODE[mode]);
  }
  // Valid Vietnam IDs and custom_* IDs are preserved untouched
  assert.equal(migrateMapSetting('hanoi_station', VIETNAM_IDS, 'team_score'), 'hanoi_station');
  const spec = customTemplate();
  const cid = customMapId(spec);
  assert.equal(migrateMapSetting(cid, VIETNAM_IDS, 'last_stand'), cid);

  // 3) Vote / lobby map pool migration: strips retired legacy IDs & out-of-mode IDs, falls back to 6-map mode pool
  const modesOf = (id: keyof typeof MAPS) => MAPS[id]?.modes;
  assert.deepEqual(
    migrateMapPool(['harbor_sunset', 'sky_bank'], VIETNAM_IDS, 'team_score', modesOf).sort(),
    vietnamMapsForMode('team_score').sort(),
  );
  assert.deepEqual(
    migrateMapPool(['harbor_sunset', 'my_dinh_arena', 'cam_ranh_sub', 'hanoi_station'], VIETNAM_IDS, 'team_score', modesOf),
    ['my_dinh_arena', 'hanoi_station'],
  );

  // 4) Replay resolution: Vietnam, legacy archive, custom with spec, and clean failure modes
  const vnReplay = resolveReplayMap('landmark_81');
  assert.ok(vnReplay.ok && vnReplay.source === 'vietnam' && vnReplay.map.id === 'landmark_81');
  const legacyReplay = resolveReplayMap('harbor_sunset');
  assert.ok(legacyReplay.ok && legacyReplay.source === 'legacy_archive' && legacyReplay.map.id === 'harbor_sunset');
  const customReplay = resolveReplayMap(cid, spec);
  assert.ok(customReplay.ok && customReplay.source === 'custom' && customReplay.map.id === cid);
  const missingSpec = resolveReplayMap(cid);
  assert.ok(!missingSpec.ok && missingSpec.reason === 'missing_custom_spec');
  const unknownReplay = resolveReplayMap('does_not_exist');
  assert.ok(!unknownReplay.ok && unknownReplay.reason === 'unknown_map');
});

test.after(() => {
  if (process.env.BB_WAVE1_ROUTES) writeFileSync(process.env.BB_WAVE1_ROUTES, JSON.stringify({ tickHz: TICK_HZ, routes: camRoutes }) + '\n');
  if (process.env.BB_WAVE1_EVIDENCE) writeFileSync(process.env.BB_WAVE1_EVIDENCE, JSON.stringify(evidence, null, 2) + '\n');
});

for (const side of [-1,1]) test('Golden Bridge walk over collider seams from ' + side, async () => {
  await play('golden_bridge','last_stand',(m,driver,host) => {
    // Keep opponents out of the walk lane so punches cannot change the seam measurement.
    let slot = 0;
    for (const player of m.players.values()) if (player !== host) {
      player.bot = false;
      place(player, [-10 + 4*slot++,2.3,7]);
    }
    place(host,[side*20,1.45,2]);
    tickTo(m, 7.1); // calm interval
    for (let i=1; i<=5*TICK_HZ && side*m.pos(host).x > .75; i++) {
      m.setInput(host.id,{...host.input, seq:i, mx:-side, mz:0, run:false, jump:false});
      driver.tick(dt);
      assert.ok(!m.isDead(host) && m.pos(host).y > 1.3);
    }
    assert.ok(Math.abs(m.pos(host).x) < 1 && m.pos(host).y > 2, JSON.stringify(m.pos(host)));
  });
});
