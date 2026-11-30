import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeSnapshot, encodeSnapshot, PHYS, PROFILES, type S2C } from '@bb/shared';
import { mechanicFixtures, modeFixtures, snapshotFixture } from './fixtures/vietnam-contracts.ts';
import { matchesRoomMode, readRoomMode } from '../src/game/modes/room-mode.ts';
import { Match } from '../src/game/match.ts';

test('binary and JSON preserve mode, schedule and all mechanic variants', () => {
  for (const modeState of modeFixtures) {
    const original = { ...snapshotFixture, modeState, mechanics: mechanicFixtures };
    assert.deepEqual(JSON.parse(JSON.stringify(original)), original);
    assert.deepEqual(decodeSnapshot(encodeSnapshot(original, []).slice().buffer, []), original);
  }
  assert.deepEqual(decodeSnapshot(encodeSnapshot(snapshotFixture, []).slice().buffer, []), snapshotFixture);
});

test('room normalization rejects incompatible formats and empty pools', () => {
  const selection = readRoomMode('last_stand', 'ffa', ['harbor_sunset', 'unknown', 'harbor_sunset']);
  assert.deepEqual(selection?.mapPool, ['harbor_sunset']);
  assert.equal(readRoomMode('team_score', 'ffa', undefined), null);
  assert.equal(readRoomMode('chaos_lab', 'duo', []), null);
  assert.equal(readRoomMode('toString', undefined, undefined), null);
  assert.equal(matchesRoomMode(selection!, readRoomMode('last_stand', 'duo', undefined)!), false);
  assert.equal(matchesRoomMode(selection!, readRoomMode('last_stand', 'ffa', undefined)!), true);
});

test('Match preserves mode options through rematch and locks settings during lineup', async () => {
  const mode = readRoomMode('last_stand', 'ffa', ['harbor_sunset'])!;
  const match = new Match('MODE', 'duo', 'host', false, PROFILES.hackathon_full, () => {}, 'harbor_sunset', mode);
  let rematch: Match | undefined;
  try {
    match.addPlayer('host', 'Host', 'bear', false, () => {});
    match.setReady('host', true);
    assert.equal(match.setRoom('other', { gameMode: 'team_score' }) !== null, true);
    assert.equal(match.setRoom('host', { gameMode: 'team_score' }), null);
    assert.equal(match.settings().teamFormat, 'squad');
    assert.equal(match.players.get('host')?.ready, false);
    match.addPlayer('second', 'Second', 'bear', false, () => {});
    await match.start('host');
    assert.ok(match.settings().lineupEndsAt! > Date.now());
    assert.ok(match.setRoom('host', { gameMode: 'chaos_lab' }));
    rematch = match.rematch(match.map.id, () => {});
    assert.equal(rematch.settings().gameMode, 'team_score');
    assert.deepEqual(rematch.mapPool, match.mapPool);
  } finally {
    rematch?.destroy();
    match.destroy();
  }
});

test('FFA ring-outs use player slots, reset the next round and finish with the solo winner', async () => {
  const mode = readRoomMode('last_stand', 'ffa', ['harbor_sunset'])!;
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
    const rival = match.players.get('rival')!;
    assert.equal(match.allied(match.players.get('host')!, rival), false);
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
  const mode = readRoomMode('chaos_lab', 'duo', ['harbor_sunset'])!;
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
  const mode = readRoomMode('heist_rush', 'squad', ['harbor_sunset'])!;
  const match = new Match('HEIST', 'squad', 'host', false, PROFILES.hackathon_full, () => {}, 'harbor_sunset', mode);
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
  } finally {
    if (previous === undefined) delete process.env.REPLAY_OFF;
    else process.env.REPLAY_OFF = previous;
    match.destroy();
  }
});
