import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeSnapshot, encodeSnapshot, groundY, MAP_IDS, OBJECTIVE, PHYS, PROFILES, type S2C } from '@bb/shared';
import { mechanicFixtures, modeFixtures, snapshotFixture } from './fixtures/vietnam-contracts.ts';
import { matchesRoomMode, readRoomMode, type RoomMode } from '../src/game/modes/room-mode.ts';
import { Match } from '../src/game/match.ts';

test('SH01: mixed exposure and survival boundaries preserve legacy rows and packet offsets', () => {
  const roster = Array.from({ length: 8 }, (_, i) => ({
    id: 'p' + i, name: 'Player ' + i, team: i % 4, animal: 'bear' as const, bot: i > 0,
  }));
  const players = roster.map((entry, i) => ({
    ...entry, p: [1, 2, 3] as [number, number, number], q: [0, 0, 0, 1] as [number, number, number, number],
    v: [0, 0, 0] as [number, number, number], carry: i, dazed: false, dead: false, grabbing: null,
    punching: false, diving: false, stealing: 0, marked: false, scale: 1, hang: false, stam: 100,
    submergeRatio: i === 1 ? 0.5 : 0, exposure: i / 7, hazardKO: i === 7,
  }));
  const base = { ...snapshotFixture, players, mechanics: mechanicFixtures };
  const legacy = encodeSnapshot({ ...base, players: players.map(({ exposure, hazardKO, ...rest }) => rest) }, roster);
  const old = decodeSnapshot(legacy.slice().buffer, roster);
  assert.ok(old.players.every(p => p.exposure === 0 && !p.hazardKO));
  const common = { id: 'zone', round: 2, tick: 7314, phaseLeft: 0, phase: 'active', kind: 'survival' } as const;
  for (const boundary of [
    { ...common, hazard: 'water' as const, height: 1.75 },
    { ...common, hazard: 'gas' as const, height: -0.25 },
    { ...common, hazard: 'snow' as const, center: [1.25, -2] as [number, number], radius: 3.75 },
  ]) {
    const original = { ...base, mechanics: [boundary, ...mechanicFixtures] };
    assert.deepEqual(JSON.parse(JSON.stringify(original)), original);
    const bytes = encodeSnapshot(original, roster);
    const decoded = decodeSnapshot(bytes.slice().buffer, roster);
    assert.deepEqual(decoded.mechanics, original.mechanics);
    decoded.players.forEach((p, i) => {
      assert.ok(Math.abs(p.exposure! - players[i].exposure) <= 1 / 255);
      assert.equal(p.hazardKO, players[i].hazardKO);
      assert.equal(p.carry, i);
    });
    const full = encodeSnapshot({ ...original, players: players.map(p => ({ ...p, exposure: 1 })) }, roster);
    assert.equal(full.length, bytes.length + 1);
    console.log(boundary.hazard, { legacy: legacy.length, mixed: bytes.length, full: full.length });
  }
});

test('binary and JSON preserve mode, schedule and all mechanic variants', () => {
  for (const modeState of modeFixtures) {
    const original = { ...snapshotFixture, modeState, mechanics: mechanicFixtures };
    assert.deepEqual(JSON.parse(JSON.stringify(original)), original);
    assert.deepEqual(decodeSnapshot(encodeSnapshot(original, []).slice().buffer, []), original);
  }
  assert.deepEqual(decodeSnapshot(encodeSnapshot(snapshotFixture, []).slice().buffer, []), snapshotFixture);
});

test('room normalization isolates Classic maps and rejects invalid formats and pools', () => {
  const selection = readRoomMode('classic', 'squad', ['harbor_sunset', 'harbor_sunset']);
  assert.deepEqual(selection?.mapPool, ['harbor_sunset']);
  assert.deepEqual(readRoomMode('classic', undefined, undefined)?.mapPool, MAP_IDS);
  assert.equal(readRoomMode('classic', 'ffa', undefined), null);
  assert.equal(readRoomMode('classic', 'duo', ['harbor_sunset', 'unknown']), null);
  assert.equal(readRoomMode('classic', 'duo', ['harbor_sunset', 'cam_ranh_sub']), null);
  assert.equal(readRoomMode('heist_rush', 'squad', ['harbor_sunset']), null);
  assert.equal(readRoomMode('team_score', 'ffa', undefined), null);
  assert.equal(readRoomMode('chaos_lab', 'duo', []), null);
  assert.equal(readRoomMode('toString', undefined, undefined), null);
  assert.equal(matchesRoomMode(selection!, readRoomMode('classic', 'duo', undefined)!), false);
  assert.equal(matchesRoomMode(selection!, readRoomMode('classic', 'squad', undefined)!), true);
});

test('Match preserves mode options through rematch and locks settings during lineup', async () => {
  const mode = readRoomMode('classic', 'duo', ['harbor_sunset'])!;
  const match = new Match('MODE', 'duo', 'host', false, PROFILES.hackathon_full, () => {}, 'harbor_sunset', mode);
  const previousWave = process.env.BIGUPDATE_WAVE1;
  process.env.BIGUPDATE_WAVE1 = '1';
  let rematch: Match | undefined;
  try {
    match.addPlayer('host', 'Host', 'bear', false, () => {});
    match.players.get('host')!.resumeToken = 'host-test-token';
    match.setReady('host', true);
    assert.equal(match.setRoom('other', { gameMode: 'team_score' }) !== null, true);
    assert.equal(match.setRoom('host', { gameMode: 'team_score' }), null);
    assert.equal(match.settings().teamFormat, '2x2');
    assert.equal(match.players.get('host')?.ready, false);
    match.addPlayer('second', 'Second', 'bear', false, () => {});
    match.addPlayer('third', 'Third', 'bear', false, () => {});
    match.addPlayer('fourth', 'Fourth', 'bear', false, () => {});
    await match.start('host');
    assert.ok(match.settings().lineupEndsAt! > Date.now());
    assert.ok(match.setRoom('host', { gameMode: 'chaos_lab' }));
    rematch = match.rematch(match.map.id, () => {});
    assert.equal(rematch.settings().gameMode, 'team_score');
    assert.deepEqual(rematch.mapPool, match.mapPool);
    assert.equal(rematch.players.get('host')?.resumeToken, 'host-test-token');
  } finally {
    if (previousWave === undefined) delete process.env.BIGUPDATE_WAVE1;
    else process.env.BIGUPDATE_WAVE1 = previousWave;
    rematch?.destroy();
    match.destroy();
  }
});

test('FFA ring-outs use player slots, reset the next round and finish with the solo winner', async () => {
  const mode: RoomMode = { gameMode: 'last_stand', teamFormat: 'ffa', mapPool: ['harbor_sunset'] };
  const match = new Match('FFA', 'duo', 'host', false, PROFILES.hackathon_full, () => {}, 'harbor_sunset', mode);
  const messages: S2C[] = [];
  const previous = process.env.REPLAY_OFF;
  process.env.REPLAY_OFF = '1';
  try {
    match.addPlayer('host', 'Host', 'bear', false, m => messages.push(m), 0);
    match.addPlayer('rival', 'Rival', 'bear', true, () => {}, 0);
    const driver = match as unknown as { startPlaying(by: string): Promise<void>; tick(dt: number): void; loop: NodeJS.Timeout };
    await driver.startPlaying('host');
    clearInterval(driver.loop);
    const host = match.players.get('host')!;
    const rival = match.players.get('rival')!;
    assert.equal(match.allied(host, rival), false);
    host.body!.setTranslation({ x: 0, y: 5, z: 0 }, true);
    rival.body!.setTranslation({ x: 1, y: 5, z: 0 }, true);
    driver.tick(150);
    const overtime = messages.filter(m => m.t === 'snap').at(-1)?.modeState;
    assert.equal(overtime?.phase, 'overtime');
    assert.equal(overtime?.aliveMask, 0b11);
    for (let round = 1; round <= 3; round++) {
      assert.ok(!match.isDead(rival));
      rival.body!.setTranslation({ x: 0, y: PHYS.ringOutY - 1, z: 0 }, true);
      driver.tick(1 / 60);
      assert.ok(match.isDead(rival));
      if (round < 3) driver.tick(3);
    }
    assert.equal(match.state, 'ended');
    assert.equal(messages.find(m => m.t === 'end')?.winnerId, 'host');
    assert.deepEqual(messages.filter(m => m.t === 'snap').at(-1)?.modeState?.scores, [3, 0]);
  } finally {
    if (previous === undefined) delete process.env.REPLAY_OFF;
    else process.env.REPLAY_OFF = previous;
    match.destroy();
  }
});

test('Chaos Lab removes the previous round collider and weapon modifiers', async () => {
  const mode: RoomMode = { gameMode: 'chaos_lab', teamFormat: 'duo', mapPool: ['harbor_sunset'] };
  const match = new Match('CHAOS', 'duo', 'host', true, PROFILES.hackathon_full, () => {}, 'harbor_sunset', mode);
  const driver = match as unknown as { startPlaying(by: string): Promise<void>; tick(dt: number): void; loop: NodeJS.Timeout; seed: number };
  const previous = process.env.REPLAY_OFF;
  process.env.REPLAY_OFF = '1';
  try {
    driver.seed = 0;
    match.addPlayer('host', 'Host', 'bear', false, () => {});
    await driver.startPlaying('host');
    clearInterval(driver.loop);
    const host = match.players.get('host')!;
    assert.equal(host.colliderScale, 1.2);
    const basePads = match.chaos.pads.length;
    driver.tick(1 / 60);
    assert.ok(match.world.gravity.y > PHYS.gravity);
    driver.tick(90);
    driver.tick(3);
    assert.equal(match.roundNumber, 2);
    assert.equal(host.colliderScale, 1);
    assert.ok(match.hasMutator('slippery_floor'));
    assert.ok(match.chaos.pads.length > basePads);
    driver.tick(1 / 60);
    assert.equal(match.world.gravity.y, PHYS.gravity);
    driver.tick(90);
    driver.tick(3);
    assert.equal(match.roundNumber, 3);
    assert.ok(match.hasMutator('double_knockback'));
    assert.equal(match.hasMutator('slippery_floor'), false);
    assert.equal(match.chaos.pads.length, basePads);
  } finally {
    if (previous === undefined) delete process.env.REPLAY_OFF;
    else process.env.REPLAY_OFF = previous;
    match.destroy();
  }
});

test('Heist consumes carried treasure only when extraction is open', async () => {
  const mode: RoomMode = { gameMode: 'heist_rush', teamFormat: 'squad', mapPool: ['hanoi_station'] };
  const match = new Match('HEIST', 'squad', 'host', false, PROFILES.hackathon_full, () => {}, 'hanoi_station', mode);
  const driver = match as unknown as { startPlaying(by: string): Promise<void>; tick(dt: number): void; loop: NodeJS.Timeout };
  const previous = process.env.REPLAY_OFF;
  process.env.REPLAY_OFF = '1';
  const messages: S2C[] = [];
  try {
    match.addPlayer('host', 'Host', 'bear', false, m => messages.push(m), 0);
    match.addPlayer('rival', 'Rival', 'bear', true, () => {}, 1);
    await driver.startPlaying('host');
    clearInterval(driver.loop);
    const host = match.players.get('host')!;
    host.treasure = 1;
    match.tr.list.push({ id: 1, kind: 'heavy', state: 'carried', p: [0, 0, 0], vel: null, carrier: host.id, sellProgress: 0, sellTeam: -1, stolenFrom: -1, landAt: 0, groundSince: 0, lockId: null, lockUntil: 0, announcedAt: 0, firstPickTeam: 0 });
    assert.equal(match.tr.extract(host, false), false);
    assert.equal(host.treasure, 1);
    assert.equal(match.tr.extract(host, true), true);
    assert.equal(match.tr.extract(host, true), false);
    assert.equal(host.treasure, null);
    driver.tick(1 / 20);
    assert.deepEqual(messages.filter(m => m.t === 'snap').at(-1)?.modeState?.scores, [40, 0]);
    assert.ok(match.onObjectiveEvent({ kind: 'extract', id: 'equalizer', round: 1, team: 1, points: 40 }));
    for (let round = 1; round <= 3; round++) {
      driver.tick(90);
      driver.tick(3);
    }
    assert.equal(match.roundNumber, 4);
    const bonus = messages.filter(m => m.t === 'snap').at(-1)!;
    assert.equal(bonus.modeState?.phase, 'overtime');
    assert.deepEqual(bonus.modeState?.scores, [40, 40]);
    const gate = bonus.mechanics?.find(state => state.kind === 'escape_gate');
    assert.ok(gate);
    assert.equal(gate.round, 4);
    assert.equal(gate.tick, 0);
    assert.ok(match.onObjectiveEvent({ kind: 'extract', id: 'bonus', round: 4, team: 1, points: 5 }));
    driver.tick(90);
    assert.equal(messages.find(m => m.t === 'end')?.winner, 1);
  } finally {
    if (previous === undefined) delete process.env.REPLAY_OFF;
    else process.env.REPLAY_OFF = previous;
    match.destroy();
  }
});

test('Classic votes on legacy maps and wins by selling a chest at its own vault', async () => {
  const mode = readRoomMode('classic', 'squad', ['harbor_sunset', 'pirate_isle'])!;
  const match = new Match('CLASSIC', 'squad', 'host', true, PROFILES.hackathon_full, () => {}, 'harbor_sunset', mode);
  const messages: S2C[] = [];
  const previous = { REPLAY_OFF: process.env.REPLAY_OFF, NO_START_AUG: process.env.NO_START_AUG };
  process.env.REPLAY_OFF = process.env.NO_START_AUG = '1';
  try {
    match.matchSec = 300;
    match.addPlayer('host', 'Host', 'bear', false, m => messages.push(m));
    assert.equal(match.startMapVote('host'), null);
    match.setReady('host', true);
    assert.deepEqual(messages.find(m => m.t === 'mapVote')?.options, mode.mapPool);
    match.voteMap('host', 'cam_ranh_sub');
    assert.equal(match.state, 'lobby');
    match.voteMap('host', 'pirate_isle');
    for (let attempt = 0; attempt < 300 && !messages.some(m => m.t === 'start'); attempt++) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    const start = messages.find(m => m.t === 'start');
    assert.equal(start?.gameMode, 'classic');
    assert.equal(start?.mapId, 'pirate_isle');
    assert.equal(start?.target, OBJECTIVE.winCount);
    if (!process.env.MATCH_SECONDS) assert.equal(start?.durationSec, 300);
    assert.equal(match.usesModeRules, false);
    match.openAugVote('map');
    const synced: S2C[] = [];
    match.sendStartTo(message => synced.push(message));
    assert.equal(synced[0].t, 'start');
    const openVote = synced.find(m => m.t === 'augVote');
    assert.ok(openVote);
    const chosenCard = openVote.cards[0].id;
    match.voteAug('host', chosenCard);
    assert.ok((messages.find(m => m.t === 'augResult')?.tally?.[chosenCard] ?? 0) >= 1);
    const host = match.players.get('host')!;
    const [x, , z] = match.map.vaults[host.team];
    const floor = groundY(match.map, x, z);
    assert.notEqual(floor, null);
    host.body!.setTranslation({ x, y: floor! + 1, z }, true);
    host.groundedAt = match.time;
    host.treasure = 999;
    match.tr.telemetry.sold[host.team] = OBJECTIVE.winCount - 1;
    match.tr.list.push({ id: 999, kind: 'normal', state: 'carried', p: [x, floor! + 1, z], vel: null, carrier: host.id, sellProgress: 0.99, sellTeam: -1, stolenFrom: -1, landAt: 0, groundSince: 0, lockId: null, lockUntil: 0, announcedAt: 0, firstPickTeam: host.team });
    match.tr.update(1);
    assert.equal(messages.find(m => m.t === 'end')?.winner, host.team);
    assert.equal(match.tr.telemetry.sold[host.team], OBJECTIVE.winCount);
    assert.equal(match.vaults[host.team].bank, 1);
    assert.equal(messages.filter(m => m.t === 'snap').at(-1)?.modeState, undefined);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    match.destroy();
  }
});

test('the map vote returns to the lobby when a no-bots room loses a required opponent', async () => {
  const mode = readRoomMode('classic', 'squad', ['harbor_sunset', 'pirate_isle'])!;
  const match = new Match('LEAVE', 'squad', 'host', false, PROFILES.hackathon_full, () => {}, 'harbor_sunset', mode);
  const messages: S2C[] = [];
  try {
    match.addPlayer('host', 'Host', 'bear', false, message => messages.push(message), 0);
    match.addPlayer('peer', 'Peer', 'bear', false, () => {}, 1);
    match.setReady('peer', true);
    assert.equal(match.startMapVote('host'), null);
    match.setReady('host', true);
    match.setReady('peer', true);
    match.voteMap('host', 'pirate_isle');
    match.voteMap('peer', 'pirate_isle');
    match.removePlayer('peer');
    for (let attempt = 0; attempt < 300 && !messages.some(m => m.t === 'mapVote' && m.options.length === 0); attempt++) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(match.state, 'lobby');
    assert.ok(messages.some(m => m.t === 'mapVote' && !m.auto && m.options.length === 0));
    assert.ok(!messages.some(m => m.t === 'start'));
  } finally {
    match.destroy();
  }
});
