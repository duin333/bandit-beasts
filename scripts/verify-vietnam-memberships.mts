import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAME_MODES, MAP_IDS, MAPS, SNAP_TAG, VIETNAM_MAPS, decodeSnapshot, mapsForGameMode, matchTeamCapacities, type GameModeId, type MapDef, type MapId, type RosterEntry } from '@bb/shared';
import { spawnIsolatedServer, WsClient } from '../apps/server/test/e2e/harness';

const output = process.argv.find(arg => arg.startsWith('--out-dir='))?.slice(10) ?? 'docs/reviews/bigupdate/b5';
const results: { map: string; mode: GameModeId; players: number; resumed: boolean; rematched: boolean }[] = [];
const defaultPools: { mode: GameModeId; maps: MapId[] }[] = [];
const server = await spawnIsolatedServer({ NO_START_AUG: '1', REPLAY_OFF: '1' }, new URL('../apps/server/test/e2e/b5-controlled-server.ts', import.meta.url));

async function verifyDefaultPool(mode: GameModeId) {
  const host = await WsClient.connect(server.wsUrl);
  try {
    await host.waitForMsg('welcome');
    host.sendRaw({ t: 'create', name: 'Catalog host', animal: 'bear', gameMode: mode });
    const lobby = await host.waitForMsg('lobby');
    const room = lobby.room as { gameMode: GameModeId; mapPool: MapId[] };
    const maps = mapsForGameMode(mode);
    assert.equal(maps.length, mode === 'classic' ? 11 : 6);
    assert.equal(room.gameMode, mode);
    assert.deepEqual(room.mapPool, maps);
    assert.equal(lobby.map, maps[0]);
    defaultPools.push({ mode, maps });
    host.sendRaw({ t: 'leaveRoom' });
    await host.waitForMsg('left');
    console.log('PASS default catalog', mode, maps.length);
  } finally {
    await host.close();
  }
}

async function readMatch(client: WsClient, map: MapDef, mode: GameModeId) {
  const start = await client.waitForMsg('start', 25000);
  assert.equal(start.mapId, map.id);
  assert.equal(start.gameMode, mode);
  const roster = await client.waitForMsg('roster');
  for (let i = 0; i < 30; i++) {
    const bytes = await client.waitForBin();
    if (bytes[0] !== SNAP_TAG) continue;
    const snapshot = decodeSnapshot(bytes.slice().buffer as ArrayBuffer, roster.entries as RosterEntry[]);
    assert.equal(snapshot.modeState?.mode, mode === 'classic' ? undefined : mode);
    assert.equal(Boolean(snapshot.mechanics?.length), mode !== 'classic');
    assert.equal(snapshot.players.length, matchTeamCapacities(GAME_MODES[mode].defaultFormat)?.reduce((sum, n) => sum + n, 0) ?? 8);
    return snapshot;
  }
  throw Error(`No gameplay snapshot for ${map.id}/${mode}`);
}

async function verify(map: MapDef, mode: GameModeId) {
  const host = await WsClient.connect(server.wsUrl);
  let guest: WsClient | undefined;
  let resumed: WsClient | undefined;
  try {
    guest = await WsClient.connect(server.wsUrl);
    const [, guestWelcome] = await Promise.all([host.waitForMsg('welcome'), guest.waitForMsg('welcome')]);
    const allowedModes: readonly GameModeId[] = map.modes ?? ['classic'];
    const wrong = (Object.keys(GAME_MODES) as GameModeId[]).find(candidate => !allowedModes.includes(candidate));
    assert.ok(wrong);
    host.sendRaw({ t: 'create', name: 'Invalid pool', animal: 'bear', mode: 'duo', bots: true, gameMode: wrong, mapPool: [map.id] });
    await host.waitForError('BAD_MODE');

    const selection = { gameMode: mode, teamFormat: GAME_MODES[mode].defaultFormat, mapPool: [map.id] };
    host.sendRaw({ t: 'create', name: 'Matrix host', animal: 'bear', mode: 'duo', bots: true, ...selection });
    const lobby = await host.waitForMsg('lobby');
    assert.deepEqual((lobby.room as { mapPool: string[] }).mapPool, [map.id]);
    guest.sendRaw({ t: 'join', code: lobby.code, name: 'Matrix guest', animal: 'cat', ...selection });
    await guest.waitForMsg(message => message.t === 'lobby' && (message.players as unknown[]).length === 2);
    const credentials = await guest.waitForMsg('resumeToken');
    guest.sendRaw({ t: 'ready', on: true });
    await host.waitForMsg(message => message.t === 'lobby' &&
      (message.players as { name: string; ready: boolean }[]).some(player => player.name === 'Matrix guest' && player.ready));
    host.sendRaw({ t: 'start' });
    const first = await readMatch(guest, map, mode);
    await guest.close();
    await host.waitForMsg(message => message.t === 'roster' &&
      (message.entries as RosterEntry[]).some(entry => entry.id === guestWelcome.id && entry.bot));

    resumed = await WsClient.connect(server.wsUrl);
    await resumed.waitForMsg('welcome');
    resumed.sendRaw({ t: 'resume', code: lobby.code, token: credentials.token });
    const resumedPlayer = await resumed.waitForMsg('resumed');
    assert.equal(resumedPlayer.id, guestWelcome.id);
    const restored = await readMatch(resumed, map, mode);
    assert.ok(restored.players.some(player => player.id === resumedPlayer.id));

    host.drain();
    await server.control({ op: 'finish', code: lobby.code });
    const [end, guestEnd] = await Promise.all([host.waitForMsg('end'), resumed.waitForMsg('end')]);
    assert.ok(Number(end.winner) >= 0);
    assert.deepEqual(guestEnd.banks, end.banks);
    assert.equal((await resumed.waitForMsg('nextMatch', 15000)).map, map.id);
    const next = await host.waitForMsg('lobby');
    assert.equal(next.code, lobby.code);
    const nextRoom = next.room as typeof selection;
    assert.equal(nextRoom.gameMode, mode);
    assert.equal(nextRoom.teamFormat, selection.teamFormat);
    assert.deepEqual(nextRoom.mapPool, [map.id]);
    for (const client of [host, resumed]) {
      client.sendRaw({ t: 'leaveRoom' });
      await client.waitForMsg('left');
    }
    results.push({ map: map.id, mode, players: first.players.length, resumed: true, rematched: true });
    console.log('PASS', map.id, mode);
  } finally {
    await Promise.all([host.close(), guest?.close(), resumed?.close()]);
  }
}

const vietnamPairs = Object.values(VIETNAM_MAPS).flatMap(map => map.modes!.map(mode => ({ map, mode })));
const classicPairs = MAP_IDS.map(id => ({ map: MAPS[id], mode: 'classic' as const }));
const pairs = [...vietnamPairs, ...classicPairs];
try {
  assert.equal(vietnamPairs.length, 24);
  assert.equal(classicPairs.length, 11);
  for (const mode of Object.keys(GAME_MODES) as GameModeId[]) await verifyDefaultPool(mode);
  for (let i = 0; i < pairs.length; i += 3) {
    await Promise.all(pairs.slice(i, i + 3).map(({ map, mode }) => verify(map, mode)));
  }
} finally {
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(`${output}/membership-network.json`, JSON.stringify({ defaultPools, expected: pairs.length, completed: results.length, results }, null, 2) + '\n');
  await server.close();
}
