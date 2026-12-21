import assert from 'node:assert/strict';
import test from 'node:test';
import { gateSchedule, hazardSchedule, inWindShadow, LAST_STAND_RULES } from '@bb/shared';

test('lethal hazards give two seconds of warning and gates close on their deadline', () => {
  assert.equal(hazardSchedule(119, 600, 120, 60).phase, 'warning');
  assert.equal(hazardSchedule(120, 600, 120, 60).phase, 'active');
  assert.equal(gateSchedule(240, 4, 8, 2).open, false);
  assert.equal(gateSchedule(480, 4, 8, 2).activeGateIdx, 1);
});

test('wind cover only shelters downwind bodies', () => {
  const cover = [{ kind: 'wall', cover: true, pos: [0, 1, 0], size: [2, 2, 2] }] as const;
  assert.equal(inWindShadow({ x: 4, y: 1, z: 0 }, [1, 0], cover), true);
  assert.equal(inWindShadow({ x: -4, y: 1, z: 0 }, [1, 0], cover), false);
  assert.equal(inWindShadow({ x: 4, y: 3, z: 0 }, [1, 0], cover), false);
});

import { arenaSupport, encodeMechanics, PROFILES, stepHorizontalVel, type ArenaMechanicDef, type BoxDef, type MechanicSnapshot, type S2C } from '@bb/shared';
import { Match, type Player } from '../src/game/match.ts';
import { type RoomMode } from '../src/game/modes/room-mode.ts';
import { mechanicFixtures } from './fixtures/vietnam-contracts.ts';
import { arenaObjectiveFixture, arenaSceneFixture } from './fixtures/arena-scene.ts';
import { botThink } from '../src/game/bots.ts';

type Mode = 'last_stand' | 'team_score' | 'heist_rush' | 'chaos_lab';
type Driver = { startPlaying(by: string): Promise<void>; tick(dt: number): void; loop: NodeJS.Timeout; sendSnapshot(): void };
const [deck] = arenaSceneFixture.boxes;
const dt = 1 / 60;

async function withArena(mode: Mode, mechanics: ArenaMechanicDef[], body: (m: Match, driver: Driver, players: Player[], messages: S2C[]) => void,
  boxes = [deck], movers: Match['map']['movers'] = [], bots = false, routes: Partial<Pick<Match['map'], 'levers' | 'zones'>> = {}) {
  const cfg: RoomMode = { gameMode: mode, teamFormat: mode === 'team_score' || mode === 'heist_rush' ? 'squad' : 'duo', mapPool: ['harbor_sunset'] };
  const match = new Match('A2', cfg.teamFormat === 'squad' ? 'squad' : 'duo', 'host', bots, PROFILES.hackathon_full, () => {}, 'harbor_sunset', cfg);
  const driver = match as unknown as Driver;
  const messages: S2C[] = [];
  const previous = process.env.REPLAY_OFF;
  process.env.REPLAY_OFF = '1';
  try {
    match.map = { ...match.map, ...arenaSceneFixture, boxes, movers, mechanics, ...routes };
    match.addPlayer('host', 'Host', 'bear', false, m => messages.push(m), 0);
    match.addPlayer('rival', 'Rival', 'bear', false, () => {}, 1);
    await driver.startPlaying('host');
    clearInterval(driver.loop);
    body(match, driver, [...match.players.values()], messages);
  } finally {
    if (previous === undefined) delete process.env.REPLAY_OFF;
    else process.env.REPLAY_OFF = previous;
    match.destroy();
  }
}

const place = (p: Player, x: number, y: number, z: number) => {
  p.body!.setTranslation({ x, y, z }, true);
  p.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
};
const state = <K extends MechanicSnapshot['kind']>(m: Match, kind: K) =>
  m.mechanics!.snapshot().find(x => x.kind === kind) as Extract<MechanicSnapshot, { kind: K }>;
const chest = (m: Match, p: Player, id = 1) => {
  p.treasure = id;
  m.tr.list.push({ id, kind: 'heavy', state: 'carried', p: [0, 0, 0], vel: null, carrier: p.id, sellProgress: 0, sellTeam: -1, stolenFrom: -1, landAt: 0, groundSince: 0, lockId: null, lockUntil: 0, announcedAt: 0, firstPickTeam: -1 });
};

test('arena panel warning, ice traction, tide shelter and reset use authoritative state', async () => {
  const panel: BoxDef = { kind: 'platform', pos: [-4, 0.25, 0], size: [4, 0.5, 4] };
  const cover: BoxDef = { kind: 'wall', cover: true, pos: [0, 1, 0], size: [1, 2, 2] };
  await withArena('last_stand', [
    { id: 'tide', kind: 'tide_submerge', baseY: -1, peakY: 1, safeY: 1, periodSec: 8, warnSec: 1, riseSec: 1, holdSec: 1, pushForce: 12 },
    { id: 'wind', kind: 'wind_gust', dir: [1, 0], force: 12, periodSec: 8, warnSec: 1, activeSec: 4 },
    { id: 'glass', kind: 'break_floor', boxIndices: [1], trigger: 'weight', maxPlayers: 1, warnSec: 1.2 },
    { id: 'ice', kind: 'ice_cycle', periodSec: 8, activeSec: 4, frictionMul: 0.22, boxIndices: [0] },
  ], (m, _, [a, b]) => {
    place(a, -4, 1.45, 0); place(b, 4, 1.99, 0);
    const engine = m.mechanics!;
    engine.advance();
    assert.equal(state(m, 'break_floor').phase, 'warning');
    assert.equal(state(m, 'break_floor').warningMask, 1);
    assert.equal(state(m, 'break_floor').phaseLeft, 2);
    assert.ok(!engine.botMap().boxes.includes(panel));
    place(a, -3, 0.95, 3);
    for (let i = 0; i < 119; i++) engine.advance();
    assert.equal(engine.traction(a), 0.22);
    const ice = stepHorizontalVel(5, 0, 0, 0, false, true, false, dt, engine.traction(a));
    assert.ok(ice[0] > stepHorizontalVel(5, 0, 0, 0, false, true, false, dt)[0]);
    engine.beforePhysics(dt);
    assert.ok(a.body!.linvel().x > 0);
    assert.equal(b.body!.linvel().x, 0); // high enough for tide, covered from wind
    engine.advance();
    assert.equal(state(m, 'break_floor').brokenMask, 1);
    assert.ok(!arenaSupport(m.map, engine.snapshot()).boxes.includes(panel));
    assert.equal(m.treasureGround(-4, 0), 0);
    assert.equal(state(m, 'tide_submerge').phase, 'idle');
    while (state(m, 'tide_submerge').tick < (LAST_STAND_RULES.tideDelaySec + LAST_STAND_RULES.tideWarningSec + 1) * 60) engine.advance();
    assert.equal(state(m, 'tide_submerge').waterY, 1);
    place(a, 4, 0.95, 0);
    engine.beforePhysics(dt);
    assert.ok(a.body!.linvel().x > 0); // Wind is blocked here, only water pushes.
    assert.equal(b.body!.linvel().x, 0);
    engine.reset(2);
    assert.equal(state(m, 'break_floor').round, 2);
    assert.equal(state(m, 'break_floor').brokenMask, 0);
    assert.equal(m.treasureGround(-4, 0), 0.5);
    assert.equal(engine.traction(a), 1);
  }, [deck, panel, cover]);
});

test('timer panels warn for the full minimum interval and reset clears pending breaks', async () => {
  const panel: BoxDef = { kind: 'bridge', pos: [0, 0.25, 0], size: [4, 0.5, 4] };
  await withArena('last_stand', [
    { id: 'bridge', kind: 'break_floor', boxIndices: [1], trigger: 'timer', warnSec: 1 },
  ], m => {
    const engine = m.mechanics!;
    for (let i = 0; i < 479; i++) engine.advance();
    assert.equal(state(m, 'break_floor').phase, 'idle');
    engine.advance();
    assert.equal(state(m, 'break_floor').phaseLeft, 2);
    engine.reset(2);
    for (let i = 0; i < 599; i++) engine.advance();
    assert.equal(state(m, 'break_floor').brokenMask, 0);
    engine.advance();
    assert.equal(state(m, 'break_floor').brokenMask, 1);
  }, [deck, panel]);
});

test('only the live gate extracts and its state survives binary snapshots', async () => {
  await withArena('heist_rush', arenaObjectiveFixture, (m, driver, [a, b], messages) => {
    chest(m, a); chest(m, b, 2);
    place(a, 6, 0.95, 0); place(b, 6.2, 0.95, 0);
    m.mechanics!.afterPhysics();
    assert.equal(a.treasure, 1);
    for (let i = 0; i < 60; i++) m.mechanics!.advance();
    assert.equal(state(m, 'escape_gate').open, false);
    place(a, 0, 0.95, 0);
    m.mechanics!.afterPhysics();
    assert.equal(a.treasure, 1);
    for (let i = 0; i < 60; i++) m.mechanics!.advance();
    place(a, 6, 0.95, 0);
    m.mechanics!.afterPhysics();
    m.mechanics!.afterPhysics();
    assert.equal(a.treasure, null);
    assert.equal(b.treasure, null);
    driver.sendSnapshot();
    const snap = messages.filter(x => x.t === 'snap').at(-1);
    assert.deepEqual(snap?.modeState?.scores, [40, 40]);
    assert.equal(snap?.mechanics?.[0].tick, 120);
  });
});

test('score ball grabs once, relinquishes on disconnect, sweeps a thin goal and respawns', async () => {
  await withArena('team_score', arenaObjectiveFixture, (m, driver, [a, b], messages) => {
    place(a, -1, 1, 0); place(b, 1, 1, 0);
    m.world.step();
    a.input.yaw = Math.PI / 2; b.input.yaw = -Math.PI / 2;
    a.input.grab = b.input.grab = a.edge.grab = b.edge.grab = true;
    assert.equal(m.mechanics!.interact(a), true);
    assert.equal(m.mechanics!.interact(b), false);
    assert.equal(state(m, 'score_ball').carrier, a.id);
    a.bot = true;
    m.mechanics!.beforePhysics(dt);
    assert.equal(state(m, 'score_ball').carrier, null);
    a.bot = false;
    a.edge.grab = true;
    assert.equal(m.mechanics!.interact(a), true);
    a.edge.punch = true;
    a.input.yaw = 0;
    assert.equal(m.mechanics!.interact(a), true);
    assert.equal(state(m, 'score_ball').carrier, null);
    assert.ok(state(m, 'score_ball').v[2] >= 19);
    b.edge.grab = false;
    b.edge.dive = true;
    assert.equal(m.mechanics!.interact(b), true);
    assert.ok(state(m, 'score_ball').v[0] < -18);
    const ball = m.mechanics as unknown as { balls: { body: Player['body'] }[] };
    ball.balls[0].body!.setTranslation({ x: 0, y: 1, z: 5 }, true);
    m.mechanics!.afterPhysics();
    m.mechanics!.afterPhysics();
    assert.equal(state(m, 'score_ball').phase, 'idle');
    driver.sendSnapshot();
    assert.deepEqual(messages.filter(x => x.t === 'snap').at(-1)?.modeState?.scores, [1, 0]);
    for (let i = 0; i < 122; i++) driver.tick(dt);
    assert.equal(state(m, 'score_ball').phase, 'active');
  });
});

test('boats carry a player and ground loot and expose live support to bots', async () => {
  await withArena('last_stand', [{ id: 'boats', kind: 'floating_boats', moverIndices: [0], bobAmp: 0.2 }],
    (m, driver, [a]) => {
      place(a, 0, 1.95, 0);
      chest(m, a);
      const loot = m.tr.list[0]; loot.p = [0, 1.4, 0]; loot.state = 'ground'; loot.carrier = null; a.treasure = null;
      for (let i = 0; i < 180; i++) driver.tick(dt);
      const [boat] = state(m, 'floating_boats').positions;
      assert.ok(Math.abs(m.pos(a).x - boat[0]) < 0.4, JSON.stringify({ rider: m.pos(a), boat }));
      assert.ok(Math.abs(m.pos(a).z - boat[2]) < 0.1);
      assert.ok(Math.abs(loot.p[0] - boat[0]) < 0.02);
      assert.ok(m.mechanics!.botMap().boxes.some(x => x.kind === 'platform'));
    }, [deck], [{ size: [4, 1, 4], from: [0, 0.5, 0], to: [4, 0.5, 0], phase: 0, period: 4 }]);
});

test('mechanics codec fits max-size panel mask, a ball, gates and eight moving boats', () => {
  const sample: MechanicSnapshot[] = mechanicFixtures.map(s => {
    if (s.kind === 'floating_boats') return { ...s, positions: Array.from({ length: 8 }, (_, i) => [i, 0.5, i] as [number, number, number]) };
    if (s.kind === 'break_floor') return { ...s, brokenMask: 0x7fffffff, warningMask: 0x80000000 };
    if (s.kind === 'escape_gate') return { ...s, activeGateIdx: 254 };
    return s;
  });
  const roster = Array.from({ length: 8 }, (_, i) => ({ id: 'p' + i }));
  const bytes = encodeMechanics(sample, roster).length;
  assert.ok(bytes < 200);
  console.log('Worst integration fixture mechanics bytes:', bytes);
});

test('Heist bot with carried loot heads to the active gate', async () => {
  await withArena('heist_rush', [{ id: 'gate', kind: 'escape_gate', gates: [{ pos: [4, 0, 0], radius: 2, label: 'A' }], openSec: 2, rotateSec: 4 }],
    (m, _, [a]) => {
      place(a, 0, 0.95, 0);
      chest(m, a);
      assert.ok(botThink(m, a).mx > 0);
    });
});

test('a bot opens a reachable lever when a barrier blocks its extraction route', async () => {
  await withArena('heist_rush', arenaObjectiveFixture, (m, driver, [a]) => {
    a.bot = true;
    chest(m, a);
    place(a, -4, 0.95, 0);
    driver.tick(dt);
    assert.equal(m.arenaLeverMask, 1);
    assert.ok(!m.mechanics!.botMap().boxes.some(box => box.kind === 'wall'));
    for (let i = 0; i < 8; i++) driver.tick(dt);
    assert.ok(m.pos(a).x > -3.9);
  }, [deck], [], false, {
    levers: [{ pos: [-4, 0, 0], shut: [{ kind: 'wall', pos: [-1, 1.5, 0], size: [2, 3, 28] }], open: [] }],
    zones: [{ k: 'push', c: [-4, 0], size: [3, 3], y: [-0.5, 1], v: [1, 0, 0] }],
  });
});

test('eight Chaos bots run across round reset without reviving an eliminated team', async () => {
  await withArena('chaos_lab', [
    { id: 'gust', kind: 'wind_gust', dir: [1, 0], force: 1, periodSec: 8, warnSec: 2, activeSec: 1 },
  ], (m, driver, players, messages) => {
    assert.equal(players.length, 8);
    for (const [i, p] of players.entries()) {
      p.bot = true;
      if (p.team === 0) place(p, 0, -50, 0);
      else place(p, (i % 4) * 2 - 4, 1, 4 * Math.floor(i / 4) - 2);
    }
    driver.tick(dt);
    driver.tick(90);
    for (let i = 0; i < 200; i++) driver.tick(dt);
    assert.equal(m.roundNumber, 2);
    for (const p of players) assert.equal(m.isDead(p), p.team === 0);
    players[0].bot = false; // Read the same authoritative snapshot a reconnecting client receives.
    driver.sendSnapshot();
    assert.deepEqual(messages.filter(x => x.t === 'snap').at(-1)?.modeState?.eliminatedTeams, [0]);
  }, [deck], [], true);
});
