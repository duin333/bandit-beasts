import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  decodeSnapshot, encodeSnapshot, mapsForGameMode, matchTeamCapacities, POWER_PAD_RADIUS,
  PROFILES, TICK_HZ, VIETNAM_MAPS,
  type GameModeId, type MapId, type RoundModeId, type S2C, type TeamFormat,
} from '@bb/shared';
import { Match } from '../src/game/match.ts';
import { ModeEngine } from '../src/game/modes/mode-engine.ts';
import { matchesRoomMode, readRoomMode } from '../src/game/modes/room-mode.ts';
import { eliminationCameraTarget } from '../../web/src/engine/elimination-camera.ts';

const lastStandMaps = ['cam_ranh_sub', 'ha_long_bay', 'golden_bridge', 'fansipan_peak', 'cai_rang_market', 'hoi_an_lantern'] as const;
const scoreMaps = ['my_dinh_arena', 'hanoi_station', 'ben_thanh_hall', 'hue_citadel', 'landmark_81', 'ben_tre_factory'] as const;
const pools = {
  classic: ['harbor_sunset', 'sky_bank', 'pirate_isle', 'factory', 'fairy_town', 'suburb', 'rail_yard', 'moon_base', 'wild_forest', 'toy_room', 'foam_range'],
  last_stand: lastStandMaps,
  team_score: scoreMaps,
  heist_rush: ['hoi_an_lantern', 'hanoi_station', 'ben_thanh_hall', 'hue_citadel', 'landmark_81', 'ben_tre_factory'],
  chaos_lab: lastStandMaps,
} satisfies Record<GameModeId, readonly MapId[]>;
const formats: Record<GameModeId, readonly TeamFormat[]> = {
  classic: ['squad', 'duo'], last_stand: ['1x4', '2x3'], team_score: ['3x2', '2x2'], heist_rush: ['squad', 'duo'], chaos_lab: ['duo'],
};
const allFormats = ['squad', 'duo', 'ffa', '1x4', '2x3', '3x2', '2x2'] as const;
const modes = Object.keys(pools) as GameModeId[];
const arenaIds = [...pools.classic, ...lastStandMaps, ...scoreMaps];
const envNames = ['BIGUPDATE_VIETNAM', 'BIGUPDATE_WAVE1', 'REPLAY_OFF', 'NO_START_AUG'] as const;
const previousEnv = envNames.map(name => process.env[name]);

before(() => {
  delete process.env.BIGUPDATE_VIETNAM;
  delete process.env.BIGUPDATE_WAVE1;
  process.env.REPLAY_OFF = '1';
  process.env.NO_START_AUG = '1';
});
after(() => {
  envNames.forEach((name, index) => {
    const previous = previousEnv[index];
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  });
});

function assertWire(snapshot: Extract<S2C, { t: 'snap' }>) {
  const bytes = encodeSnapshot(snapshot, []);
  assert.deepEqual(decodeSnapshot(bytes.slice().buffer, []).modeState, snapshot.modeState);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)).modeState, snapshot.modeState);
}

for (const mode of modes) {
  const pool: readonly MapId[] = pools[mode];
  for (const map of arenaIds) {
    const allowed = pool.includes(map);
    test(`${mode}: ${allowed ? 'accepts' : 'rejects'} explicit arena ${map}`, () => {
      const requested = readRoomMode(mode, undefined, [map]);
      const defaultRoom = readRoomMode(mode, undefined, undefined)!;
      assert.equal(mapsForGameMode(mode).includes(map), allowed);
      if (allowed) {
        assert.deepEqual(requested?.mapPool, [map]);
        assert.equal(matchesRoomMode(defaultRoom, requested!), true);
      } else {
        assert.equal(requested, null);
        assert.equal(readRoomMode(mode, undefined, [pool[0], map]), null);
      }
    });
  }
  for (const format of allFormats) {
    test(`${mode}/${format}: room format and matchmaking compatibility`, () => {
      const room = readRoomMode(mode, format, undefined);
      if (!formats[mode].includes(format)) {
        assert.equal(room, null);
        return;
      }
      assert.equal(room?.teamFormat, format);
      assert.deepEqual([...room!.mapPool].sort(), [...pool].sort());
      for (const other of allFormats) {
        const requested = readRoomMode(mode, other, [pool[0]]);
        if (requested) assert.equal(matchesRoomMode(room!, requested), other === format);
      }
      assert.equal(matchesRoomMode(room!, readRoomMode(mode, format, [pool[0]])!), true);
      assert.equal(matchesRoomMode(readRoomMode(mode, format, [pool[1]])!, readRoomMode(mode, format, [pool[0]])!), false);
    });
  }
}

const roundModes: RoundModeId[] = ['last_stand', 'team_score', 'heist_rush', 'chaos_lab'];
for (const mode of roundModes) {
  for (const map of pools[mode]) {
    test(`${mode}/${map}: real match emits the correct clock, objective and wire state`, async () => {
      const room = readRoomMode(mode, undefined, [map])!;
      const match = new Match('MATRIX', room.teamFormat === 'squad' ? 'squad' : 'duo', 'host', false, PROFILES.hackathon_full, () => {}, map, room);
      const messages: S2C[] = [];
      const driver = match as unknown as { startPlaying(id: string): Promise<void>; tick(dt: number): void; loop: NodeJS.Timeout };
      try {
        const slots = (matchTeamCapacities(room.teamFormat) ?? (mode === 'chaos_lab' ? [1, 1, 1, 1] : [1, 1]))
          .flatMap((capacity, group) => Array.from({ length: capacity }, () => group));
        const players = slots.map((group, i) => ({ id: i === 0 ? 'host' : 'peer-' + i, group }));
        for (const { id, group } of players) {
          match.addPlayer(id, id, 'bear', false, message => { if (id === 'host') messages.push(message); }, group);
        }
        await driver.startPlaying('host');
        clearInterval(driver.loop);
        driver.tick(1 / 20);
        const start = messages.find(message => message.t === 'start');
        const snapshot = messages.filter(message => message.t === 'snap').at(-1)!;
        assert.equal(start?.mapId, map);
        const profiled = mode === 'last_stand' && match.map.survival;
        assert.equal(start?.durationSec, mode === 'team_score' ? 180 : profiled ? 150 : 90);
        assert.ok(snapshot.modeState);
        assert.equal(snapshot.modeState.mode, mode);
        assert.equal(snapshot.modeState.round, 1);
        assert.equal(snapshot.modeState.aliveMask, (1 << players.length) - 1);
        assert.deepEqual(snapshot.modeState.slots, players);
        assert.equal(snapshot.mechanics?.some(state => state.kind === 'score_ball'), mode === 'team_score');
        assert.equal(snapshot.mechanics?.some(state => state.kind === 'escape_gate'), mode === 'heist_rush');
        assert.equal(snapshot.modeState.mutators.length, mode === 'chaos_lab' ? 2 : 0);
        assertWire(snapshot);
      } finally {
        match.destroy();
      }
    });
  }
}

for (const [mode, format, map, capacities] of [
  ['last_stand', '1x4', 'cam_ranh_sub', [1, 1, 1, 1]],
  ['last_stand', '2x3', 'fansipan_peak', [2, 2, 2]],
  ['team_score', '2x2', 'my_dinh_arena', [2, 2]],
  ['team_score', '3x2', 'hanoi_station', [3, 3]],
] as const) {
  test(`${mode}/${format}: fills every team to its exact capacity and rejects overflow`, async () => {
    const room = readRoomMode(mode, format, [map])!;
    const match = new Match('FORMAT', 'squad', 'host', true, PROFILES.hackathon_full, () => {}, map, room);
    const driver = match as unknown as { startPlaying(id: string): Promise<void>; loop: NodeJS.Timeout };
    try {
      match.addPlayer('host', 'Host', 'bear', false, () => {});
      await driver.startPlaying('host');
      clearInterval(driver.loop);
      const seats = capacities.map((_, team) => [...match.players.values()].filter(player => player.team === team).length);
      assert.deepEqual(seats, capacities);
      assert.equal(match.players.size, match.maxHumans);
    } finally {
      match.destroy();
    }
    const lobby = new Match('FULL', 'squad', 'host', false, PROFILES.hackathon_full, () => {}, map, room);
    try {
      for (let i = 0; i < lobby.maxHumans - 1; i++) lobby.addPlayer(i ? 'p' + i : 'host', 'Player', 'bear', false, () => {}, 0);
      await lobby.start('host');
      assert.equal(lobby.settings().lineupEndsAt, undefined);
      lobby.addPlayer('last', 'Last', 'bear', false, () => {}, 0);
      lobby.addPlayer('overflow', 'Overflow', 'bear', false, () => {}, 0);
      assert.equal(lobby.players.has('overflow'), false);
      assert.deepEqual(capacities.map((_, team) => [...lobby.players.values()].filter(p => p.team === team).length), capacities);
    } finally {
      lobby.destroy();
    }
  });
}

test('Cam Ranh rises continuously, holds through overtime and resets each round', async () => {
  const room = readRoomMode('last_stand', '1x4', ['cam_ranh_sub'])!;
  const match = new Match('TIDE', 'duo', 'host', true, PROFILES.hackathon_full, () => {}, 'cam_ranh_sub', room);
  const driver = match as unknown as { startPlaying(id: string): Promise<void>; loop: NodeJS.Timeout };
  try {
    match.addPlayer('host', 'Host', 'bear', false, () => {});
    await driver.startPlaying('host');
    clearInterval(driver.loop);
    const engine = match.mechanics!;
    const height = () => {
      const state = engine.snapshot().find(s => s.kind === 'survival');
      assert.ok(state?.hazard === 'water');
      return state.height;
    };
    let prior = height();
    assert.equal(prior, -2.2);
    for (let tick = 1; tick <= 180 * TICK_HZ; tick++) {
      engine.advance();
      const current = height();
      if (tick <= 150 * TICK_HZ) assert.ok(current > prior && current - prior < 0.002);
      else assert.equal(current, prior);
      if (tick === 90 * TICK_HZ) assert.ok(current > 1.55);
      prior = current;
    }
    engine.reset(2);
    assert.equal(height(), -2.2);
  } finally {
    match.destroy();
  }
});

test('Last Stand clamps long stuns and spawns varied, collectible weapon clusters on the round clock', async () => {
  const room = readRoomMode('last_stand', '2x3', ['fansipan_peak'])!;
  const match = new Match('DROPS', 'duo', 'host', true, PROFILES.hackathon_full, () => {}, 'fansipan_peak', room);
  const driver = match as unknown as { startPlaying(id: string): Promise<void>; loop: NodeJS.Timeout };
  try {
    match.addPlayer('host', 'Host', 'bear', false, () => {});
    await driver.startPlaying('host');
    clearInterval(driver.loop);
    const host = match.players.get('host')!;
    match.daze(host, undefined, 6);
    assert.equal(host.dazedUntil - match.time, 2);
    match.time = host.stunImmuneUntil + 0.01;
    match.daze(host, undefined, 0.5);
    assert.ok(host.dazedUntil - match.time < 2);
    for (const player of match.players.values()) player.body!.setTranslation({ x: 100, y: 3, z: 100 }, true);
    match.time = 4.99;
    match.chaos.update(0);
    assert.deepEqual(match.chaos.padSnapshot(), []);
    let roll = 0;
    match.rand = () => [0.03, 0.4, 0.79, 0.55, 0.92][roll++ % 5];
    match.time = 5;
    match.chaos.update(0);
    const first = match.chaos.padSnapshot();
    assert.equal(first.length, 3);
    assert.ok(new Set(first.map(pad => pad.kind)).size > 1);
    for (const [i, a] of first.entries()) for (const b of first.slice(i + 1)) {
      const distance = Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]);
      assert.ok(distance >= POWER_PAD_RADIUS * 2 && distance <= 6.0001);
    }
    const [x, y, z] = first[0].p;
    host.dazedUntil = 0;
    host.body!.setTranslation({ x, y: y + 0.95, z }, true);
    match.chaos.update(0);
    host.body!.setTranslation({ x: 100, y: 3, z: 100 }, true);
    assert.equal(match.chaos.padSnapshot().some(pad => pad.id === first[0].id), false);
    roll = 0;
    match.rand = () => [0.55, 0.61, 0.03, 0.4, 0.92][roll++ % 5];
    match.time = 23;
    match.chaos.update(0);
    const second = match.chaos.padSnapshot();
    assert.equal(second.length, 3);
    assert.ok(second.every(pad => !first.some(old => old.id === pad.id)));
    assert.notDeepEqual(second.map(pad => pad.p), first.map(pad => pad.p));
    match.chaos.resetRound();
    assert.deepEqual(match.chaos.padSnapshot(), []);
  } finally {
    match.destroy();
  }
});

test('Elimination camera follows surviving teammates, then a living opponent, then clears on revival', () => {
  const players = [
    { id: 'me', team: 0, dead: true },
    { id: 'opponent-a', team: 1, dead: false },
    { id: 'teammate', team: 0, dead: false },
    { id: 'opponent-b', team: 2, dead: false },
  ];
  const snapshot = () => ({ players: players as Extract<S2C, { t: 'snap' }>['players'] });
  assert.equal(eliminationCameraTarget(snapshot(), 'me', 'opponent-a'), 'teammate');
  players[2].dead = true;
  assert.equal(eliminationCameraTarget(snapshot(), 'me', 'teammate'), 'opponent-a');
  assert.equal(eliminationCameraTarget(snapshot(), 'me', 'opponent-b'), 'opponent-b');
  players[1].dead = players[3].dead = true;
  assert.equal(eliminationCameraTarget(snapshot(), 'me', 'opponent-b'), null);
  players[0].dead = players[2].dead = false;
  assert.equal(eliminationCameraTarget(snapshot(), 'me', 'teammate'), null);
});

const duoSlots = [0, 0, 1, 1, 2, 2, 3, 3];
const survivalFormats = { '1x4': [0, 1, 2, 3], '2x3': [0, 0, 1, 1, 2, 2], duo: duoSlots, ffa: [0, 1, 2, 3, 4, 5, 6, 7] };
for (const [format, slots] of Object.entries(survivalFormats)) {
  const groups = [...new Set(slots)];
  for (const winner of groups) {
    test(`last_stand/${format}: group ${winner} wins on exactly its third star`, () => {
      const engine = new ModeEngine('last_stand', groups.length, 0, undefined, slots);
      for (let round = 1; round <= 3; round++) {
        for (const [slot, group] of slots.entries()) {
          if (group === winner) continue;
          const event = { kind: 'ring_out', id: `slot-${slot}`, round, slot } as const;
          assert.equal(engine.onObjectiveEvent({ ...event, round: round - 1 }), false);
          assert.equal(engine.onObjectiveEvent(event), true);
          assert.equal(engine.onObjectiveEvent({ ...event, id: 'second-event' }), false);
        }
        engine.step(1 / 60);
        const state = engine.snapshot();
        assert.deepEqual(state.scores, groups.map(group => group === winner ? round : 0));
        assert.equal(state.winner, round === 3 ? winner : undefined);
        if (round < 3) {
          assert.equal(state.phase, 'round_end');
          engine.step(3);
          assert.equal(engine.snapshot().aliveMask, (1 << slots.length) - 1);
        }
      }
    });
  }
}

for (const group of [0, 1, 2, 3]) {
  test(`last_stand/duo: losing one member of group ${group} preserves its contention`, () => {
    const engine = new ModeEngine('last_stand', 4, 0, undefined, duoSlots);
    assert.equal(engine.onObjectiveEvent({ kind: 'ring_out', round: 1, id: 'first', slot: group * 2 }), true);
    engine.step(1 / 60);
    assert.equal(engine.snapshot().aliveMask, 0xff & ~(1 << (group * 2)));
    assert.equal(engine.snapshot().phase, 'play');
    assert.deepEqual(engine.snapshot().scores, [0, 0, 0, 0]);
  });
}

for (const map of scoreMaps) {
  const target = map === 'my_dinh_arena' ? 5 : 100;
  const newEngine = () => new ModeEngine('team_score', 2, 0, VIETNAM_MAPS[map].targetScore);
  test(`team_score/${map}: ${target}-point threshold is immediate and idempotent`, () => {
    const engine = newEngine();
    const goal = { kind: 'goal', round: 1, id: 'goal', team: 0, points: target - 1 } as const;
    assert.equal(engine.onObjectiveEvent(goal), true);
    assert.equal(engine.onObjectiveEvent(goal), false);
    assert.equal(engine.snapshot().phase, 'play');
    assert.equal(engine.onObjectiveEvent({ ...goal, id: 'threshold', points: 1 }), true);
    assert.equal(engine.snapshot().winner, 0);
    assert.equal(engine.onObjectiveEvent({ ...goal, id: 'late', team: 1 }), false);
  });
  test(`team_score/${map}: tied score goes to golden goal without resetting points`, () => {
    const engine = newEngine();
    const goal = { kind: 'goal', round: 1, id: 'a', team: 0, points: 1 } as const;
    engine.onObjectiveEvent(goal);
    engine.onObjectiveEvent({ ...goal, id: 'b', team: 1 });
    engine.step(180);
    assert.deepEqual(engine.snapshot().scores, [1, 1]);
    assert.equal(engine.snapshot().phase, 'overtime');
    assert.equal(engine.snapshot().phaseLeft, 30);
    assert.equal(engine.onObjectiveEvent({ ...goal, id: 'golden', team: 1 }), true);
    assert.equal(engine.snapshot().winner, 1);
  });
  test(`team_score/${map}: invalid objective events cannot break a scoreless draw`, () => {
    const engine = newEngine();
    const goal = { kind: 'goal', round: 1, id: 'invalid', team: 0, points: 1 } as const;
    for (const invalid of [{ round: 2 }, { team: 2 }, { points: -1 }, { points: 0 }, { points: 0.5 }, { points: NaN }]) {
      assert.equal(engine.onObjectiveEvent({ ...goal, ...invalid }), false);
    }
    assert.equal(engine.onObjectiveEvent({ ...goal, kind: 'extract' }), false);
    engine.step(180);
    engine.step(30);
    assert.equal(engine.snapshot().winner, -1);
    assert.deepEqual(engine.snapshot().scores, [0, 0]);
  });
}

for (const format of ['squad', 'duo'] as const) {
  const groups = format === 'squad' ? 2 : 4;
  for (const scenario of ['regulation', 'bonus lead', 'bonus draw', 'bonus stale events'] as const) {
    test(`heist_rush/${format}: ${scenario} respects cumulative extraction`, () => {
      const engine = new ModeEngine('heist_rush', groups, 0);
      const extract = { kind: 'extract', id: 'chest', team: 0, round: 1, points: 40 } as const;
      for (let round = 1; round <= 3; round++) {
        assert.equal(engine.onObjectiveEvent({ ...extract, round }), true);
        assert.equal(engine.onObjectiveEvent({ ...extract, round }), false);
        if (scenario !== 'regulation') {
          assert.equal(engine.onObjectiveEvent({ ...extract, id: 'rival-chest', round, team: groups - 1 }), true);
        }
        engine.step(90);
        if (engine.snapshot().phase === 'round_end') engine.step(3);
      }
      if (scenario === 'regulation') {
        assert.equal(engine.snapshot().round, 3);
        assert.equal(engine.snapshot().winner, 0);
        return;
      }
      assert.equal(engine.snapshot().round, 4);
      assert.equal(engine.snapshot().phase, 'overtime');
      if (scenario === 'bonus lead') {
        assert.equal(engine.onObjectiveEvent({ ...extract, round: 4, team: groups - 1, points: 5 }), true);
      } else if (scenario === 'bonus stale events') {
        assert.equal(engine.onObjectiveEvent({ ...extract, round: 3 }), false);
        assert.equal(engine.onObjectiveEvent({ ...extract, round: 4, kind: 'goal' }), false);
      }
      engine.step(90);
      assert.equal(engine.snapshot().winner, scenario === 'bonus lead' ? groups - 1 : -1);
    });
  }
}

for (const seed of [0, 1, 2, -1, 2 ** 32, 2 ** 32 + 1]) {
  test(`chaos_lab seed ${seed}: mutator rotation and eliminations stay in sync for three rounds`, () => {
    const rotation = [['low_gravity', 'big_head'], ['weapon_rain', 'slippery_floor'], ['turbo_speed', 'double_knockback']];
    const engine = new ModeEngine('chaos_lab', 4, seed, undefined, duoSlots);
    for (let round = 1; round <= 3; round++) {
      assert.deepEqual(engine.snapshot().mutators, rotation[((seed >>> 0) + round - 1) % 3]);
      const group = 4 - round;
      for (const slot of [group * 2, group * 2 + 1]) {
        assert.equal(engine.onObjectiveEvent({ kind: 'ring_out', id: String(slot), round, slot }), true);
      }
      engine.step(90);
      assert.deepEqual(engine.snapshot().mutators, []);
      if (round < 3) {
        engine.step(3);
        assert.deepEqual(engine.snapshot().eliminatedTeams, [3, 2].slice(0, round));
        assert.equal(engine.snapshot().aliveMask, (1 << ((4 - round) * 2)) - 1);
      }
    }
    assert.equal(engine.snapshot().winner, 0);
    assert.equal(engine.snapshot().phase, 'match_end');
  });
}
