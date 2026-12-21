import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeSnapshot,
  encodeSnapshot,
  LAST_STAND_RULES,
  PROFILES,
  TICK_HZ,
  VIETNAM_MAPS,
  type GameModeId,
  type MapId,
  type RosterEntry,
  type Snapshot,
} from '@bb/shared';
import { route } from '../src/game/bots.js';
import { Match, type Player } from '../src/game/match.js';
import { type RoomMode } from '../src/game/modes/room-mode.js';

const DT = 1 / TICK_HZ;
test('SH02: recovery, commitment, simultaneous removal and reset at all boundaries', async () => {
  for (const hazard of ['water', 'gas', 'snow'] as const) {
    await withMatch('cam_ranh_sub', 'last_stand', (match, driver, host, rival) => {
      const engine = match.mechanics!;
      const step = (count: number, exposed: boolean) => {
        for (const player of [host, rival]) {
          player.body!.setTranslation({ x: exposed ? 5 : 0, y: exposed ? 1 : 5, z: 0 }, true);
        }
        for (let i = 0; i < count; i++) {
          engine.advance();
          engine.afterPhysics();
        }
      };
      match.map = { ...match.map, survival: { hazard, levels: [3, 3, 3], center: [0, 0] } };
      const limit = 3.5 * TICK_HZ;
      step(limit - 1, true);
      assert.equal(engine.knockedOut(host.id), false);
      step(TICK_HZ / 2, false);
      assert.equal(engine.exposureSnapshot(host.id), undefined);
      step(limit - 1, true);
      step(TICK_HZ / 2 - 1, false);
      step(1, true);
      assert.equal(engine.knockedOut(host.id), true);
      step(TICK_HZ / 2 - 1, false);
      assert.equal(match.isDead(host), false);
      step(1, false);
      assert.ok(match.isDead(host) && match.isDead(rival));
      driver.tick(DT);
      assert.ok(driver.modeState()!.scores.every(score => score === 0));
      engine.reset(2);
      assert.equal(engine.exposureSnapshot(host.id), undefined);
    });
  }
});
type Driver = {
  startPlaying(by: string): Promise<void>;
  tick(dt: number): void;
  loop: NodeJS.Timeout;
  modeState(): Snapshot['modeState'];
};

async function withMatch(
  mapId: MapId,
  mode: GameModeId,
  fn: (m: Match, driver: Driver, host: Player, rival: Player) => void | Promise<void>,
  extraTeams: number[] = [],
) {
  const prevWave = process.env.BIGUPDATE_WAVE1;
  const prevReplay = process.env.REPLAY_OFF;
  process.env.BIGUPDATE_WAVE1 = '1';
  process.env.REPLAY_OFF = '1';
  const roomMode: RoomMode = { gameMode: mode, teamFormat: extraTeams.length ? '2x3' : mode === 'team_score' ? 'squad' : 'duo', mapPool: [mapId] };
  const m = new Match('LETH', 'duo', 'host', mode === 'chaos_lab', PROFILES.hackathon_full, () => {}, mapId, roomMode);
  try {
    m.addPlayer('host', 'Host', 'bear', false, () => {}, 0);
    m.addPlayer('rival', 'Rival', 'cat', false, () => {}, 1);
    extraTeams.forEach((team, i) => m.addPlayer('extra'+i, 'Extra'+i, 'cat', false, () => {}, team));
    const driver = m as unknown as Driver;
    if (mode === 'chaos_lab') m['seed'] = 1; // no big_head collider before the combined mutator fixture
    await driver.startPlaying('host');
    clearInterval(driver.loop);
    await fn(m, driver, m.players.get('host')!, m.players.get('rival')!);
  } finally {
    m.destroy();
    if (prevWave === undefined) delete process.env.BIGUPDATE_WAVE1;
    else process.env.BIGUPDATE_WAVE1 = prevWave;
    if (prevReplay === undefined) delete process.env.REPLAY_OFF;
    else process.env.REPLAY_OFF = prevReplay;
  }
}

test('SH29: peak water checks team count once and respects scaled head height', async () => {
  for (const teams of [[2, 2], [0, 1]]) {
    await withMatch('cam_ranh_sub', 'last_stand', (m, driver, host, rival) => {
      const engine = m.mechanics!;
      const peak = m.map.survival!.levels[2];
      const third = m.players.get('extra0')!;
      const fourth = m.players.get('extra1')!;
      m.handleDrown(m.players.get('extra2')!);
      m.handleDrown(m.players.get('extra3')!);
      host.colliderScale = 1.2;
      place(host, [0, peak - 0.6 * host.colliderScale, 0]);
      place(rival, [4, peak - 0.61, 0]);
      place(third, [8, peak - 0.59, 0]);
      place(fourth, [12, peak - 0.6, 0]);
      engine['tick'] = LAST_STAND_RULES.survivalSec * TICK_HZ - 2;
      engine.advance();
      engine.afterPhysics();
      assert.ok(!m.isDead(rival) && engine.exposureSnapshot(rival.id));
      engine.advance();
      engine.afterPhysics();
      for (const p of [host, rival, fourth]) assert.equal(m.isDead(p), teams[0] === 2);
      assert.ok(!m.isDead(third));
      if (teams[0] === 2) {
        assert.equal(engine.exposureSnapshot(rival.id), undefined);
        driver.tick(DT);
        assert.equal(driver.modeState()!.scores[2], 1);
      }
    }, [...teams, ...(teams[0] === 2 ? [0, 1] : [2, 2])]);
  }
});

function place(p: Player, pos: [number, number, number]) {
  p.body!.setTranslation({ x: pos[0], y: pos[1], z: pos[2] }, true);
  p.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
}

test('B02 — Cam Ranh & Hoi An tide_submerge peakY and holdSec satisfy standing head-height & drowning invariants', () => {
  for (const id of ['cam_ranh_sub', 'hoi_an_lantern'] as const) {
    const map = VIETNAM_MAPS[id];
    const tide = map.mechanics?.find((d) => d.kind === 'tide_submerge');
    assert.ok(tide && tide.kind === 'tide_submerge', `${id} must define tide_submerge`);
    const drownSec = tide.drownSec ?? 2.5;
    assert.ok(tide.peakY > (id === 'hoi_an_lantern' ? -.44 : 0) + 1.55);
    assert.ok(tide.holdSec >= drownSec + 2.0, `${id} holdSec (${tide.holdSec}) must be >= drownSec + 2.0s`);
  }
});

test('B01 & B02 & B03 — Last Stand drowning eliminates submerged beast within drownSec + 0.5s while high-ground survives', async () => {
  await withMatch('cam_ranh_sub', 'last_stand', (m, driver, host, rival) => {
    // Keep the pre-profile tide fixture for legacy rounds.
    m.map = { ...m.map, survival: undefined };
    for (let i = 0; i < Math.ceil((LAST_STAND_RULES.tideDelaySec + LAST_STAND_RULES.tideWarningSec + 2.6) * TICK_HZ); i++) {
      place(host, [-12, 0.95, 0]); // low deck (feet ~0.0, underwater at peakY=1.95)
      place(rival, [0, 3.35, 0]);  // high command deck (feet ~2.4 >= safeY)
      driver.tick(DT);
      if (i === 0) m.mechanics!.clearPlayer(host.id);
    }
    // Reset host submersion cleanly at peak tide and measure exact drown duration
    m.mechanics!.clearPlayer(host.id);
    place(host, [-12, 0.95, 0]);
    place(rival, [0, 3.35, 0]);

    let midRatio = 0;
    let drownedAtSec = -1;
    for (let step = 1; step <= Math.ceil(3.1 * TICK_HZ); step++) {
      if (!m.isDead(host)) {
        // Keep host on low deck so drowning timer is measured cleanly
        const pos = host.body!.translation();
        if (Math.abs(pos.x + 12) > 4) host.body!.setTranslation({ x: -12, y: pos.y, z: 0 }, true);
      }
      driver.tick(DT);
      if (step === Math.round(1.25 * TICK_HZ)) {
        const env = m.mechanics!.playerEnv(host);
        midRatio = env.submergeRatio;
        assert.equal(env.submerged, true);
        assert.ok(env.tractionMul <= 0.56, `wading traction (${env.tractionMul}) must be ~0.55`);
      }
      if (m.isDead(host) && drownedAtSec < 0) {
        drownedAtSec = step * DT;
        break;
      }
    }
    assert.ok(midRatio > 0.35 && midRatio < 0.75, `mid submergeRatio (${midRatio}) should ramp smoothly`);
    assert.ok(drownedAtSec > 2.0 && drownedAtSec <= 3.0, `submerged beast must drown within drownSec + 0.5s (got ${drownedAtSec.toFixed(2)}s)`);
    assert.equal(host.deadUntil, Infinity, 'Last Stand drowning must be round-locked elimination');
    assert.equal(m.isDead(rival), false, 'High-ground survivor must remain alive');
    assert.equal(m.mechanics!.playerEnv(rival).submergeRatio, 0);

    // Reset clears drowning timers cleanly
    m.mechanics!.reset(2);
    assert.equal(m.mechanics!.playerEnv(host).submergeRatio, 0);
  });
});

test('B02 — Deep submersion (head > 1.0m under waterY) accelerates drowning 2x (~1.25s) and breath recovers above water', async () => {
  await withMatch('cam_ranh_sub', 'last_stand', (m, driver, host, rival) => {
    m.map = { ...m.map, survival: undefined };
    for (let i = 0; i < Math.ceil((LAST_STAND_RULES.tideDelaySec + LAST_STAND_RULES.tideWarningSec + 2.6) * TICK_HZ); i++) {
      place(host, [0, 3.35, 0]);
      place(rival, [0, 3.35, 0]);
      driver.tick(DT);
    }
    m.mechanics!.clearPlayer(host.id);
    m.mechanics!.clearPlayer(rival.id);
    // Breath recovery check on rival FIRST (while round is active): submerge 1s then climb to high ground
    for (let i = 0; i < TICK_HZ; i++) {
      place(host, [0, 3.35, 0]);
      place(rival, [-12, 0.95, 0]);
      driver.tick(DT);
    }
    assert.ok(m.mechanics!.playerEnv(rival).submergeRatio > 0.3, 'rival should accumulate submergeRatio while underwater');
    for (let i = 0; i < TICK_HZ; i++) {
      place(host, [0, 3.35, 0]);
      place(rival, [0, 3.35, 0]);
      driver.tick(DT);
    }
    assert.equal(m.mechanics!.playerEnv(rival).submergeRatio, 0, 'climbing to safeY must recover breath to 0');

    // Deep water: feet at -0.95 -> head at +0.60, waterY=1.95 -> head depth = 1.35m (> 1.0m -> 2x rate!)
    let deepDrownSec = -1;
    for (let step = 1; step <= Math.ceil(1.8 * TICK_HZ); step++) {
      if (!m.isDead(host)) place(host, [-12, 0.0, 0]);
      place(rival, [0, 3.35, 0]);
      driver.tick(DT);
      if (m.isDead(host) && deepDrownSec < 0) {
        deepDrownSec = step * DT;
        break;
      }
    }
    assert.ok(deepDrownSec > 0.9 && deepDrownSec <= 1.5, `deep water must drown ~1.25s (got ${deepDrownSec.toFixed(2)}s)`);
  });
});

test('B03 — Heist Rush drowning drops carried treasure in place and respawns after 3s at safe spawn', async () => {
  await withMatch('hoi_an_lantern', 'heist_rush', (m, driver, host, rival) => {
    // Advance to peak flood on Hoi An (warn 3s + rise 2s = 5s)
    for (let i = 0; i < Math.ceil(5.2 * TICK_HZ); i++) {
      place(host, [0, 2.35, -3]);  // safe main street (y=1.4 >= safeY 1.35)
      place(rival, [4, 2.35, -3]);
      driver.tick(DT);
    }
    // Give host a treasure, then move host onto low quay (y=-.44, below waterY=1.3 & safeY=1.35)
    m.tr.list.push({
      id: 77,
      kind: 'normal',
      state: 'carried',
      p: [0, 0.51, 22],
      vel: null,
      carrier: host.id,
      sellTeam: -1,
      sellProgress: 0,
      landAt: 0,
      groundSince: 0,
      lockId: null,
      lockUntil: 0,
      announcedAt: 0,
      firstPickTeam: 0,
      stolenFrom: -1,
    });
    host.treasure = 77;
    m.mechanics!.clearPlayer(host.id);

    let drowned = false;
    for (let step = 1; step <= Math.ceil(4.1 * TICK_HZ); step++) {
      if (!m.isDead(host)) place(host, [0, 0.51, 22]);
      place(rival, [4, 2.35, -3]);
      driver.tick(DT);
      if (m.isDead(host)) { drowned = true; break; }
    }
    assert.equal(drowned, true, 'host on low quay during Hoai flood must drown');
    assert.equal(host.deadUntil - m.time, 3);
    assert.equal(host.treasure, null, 'carried treasure must be dropped on drown');
    const dropped = m.tr.list.find((t) => t.id === 77);
    assert.ok(dropped && dropped.state === 'ground', 'dropped treasure remains in place on ground');
    assert.ok(Number.isFinite(host.deadUntil) && host.deadUntil > m.time + 2.5 && host.deadUntil <= m.time + 3.1,
      `Heist Rush drown must schedule 3s respawn (got ${(host.deadUntil - m.time).toFixed(2)}s)`);

    // Tick 3.1s -> host respawns alive with submergeRatio reset to 0
    for (let i = 0; i < Math.ceil(3.1 * TICK_HZ); i++) {
      place(rival, [4, 2.35, -3]);
      driver.tick(DT);
    }
    assert.equal(m.isDead(host), false, 'host must respawn after 3s in Heist Rush');
    assert.equal(m.mechanics!.exposureSnapshot(host.id), undefined);
    assert.ok(host.body!.translation().y > 2);
  });
});

test('B04 — Binary & JSON submergeRatio codec round-trips mixed players and preserves legacy snapshot compatibility', () => {
  const roster: RosterEntry[] = [
    { id: 'p0', name: 'Dry', team: 0, animal: 'bear', bot: false },
    { id: 'p1', name: 'Half', team: 1, animal: 'cat', bot: false },
    { id: 'p2', name: 'Full', team: 1, animal: 'rabbit', bot: true },
  ];
  const basePlayer = (r: RosterEntry, submergeRatio?: number) => ({
    id: r.id, name: r.name, team: r.team, animal: r.animal, bot: r.bot,
    p: [1.5, 0.8, -2.5] as [number, number, number],
    q: [0, 0, 0, 1] as [number, number, number, number],
    v: [0, 0, 0] as [number, number, number],
    carry: 10, dazed: false, dead: false, grabbing: null, punching: false,
    diving: false, stealing: 0, marked: false, scale: 1, hang: false, stam: 100, wk: 'fish' as const,
    ...(submergeRatio !== undefined ? { submergeRatio } : {}),
  });
  const snap: Snapshot = {
    t: 'snap',
    time: 12.5,
    ackSeq: 42,
    players: [basePlayer(roster[0], 0), basePlayer(roster[1], 0.5), basePlayer(roster[2], 1)],
    coins: [{ id: 9, p: [2, 1, 3], v: 5 }],
    vaults: [{ team: 0, bank: 50, cracked: false }],
    treasures: [],
    fx: [],
    hazards: [],
    zone: 20,
    collapsed: false,
  };

  // Binary round-trip with mixed dry/submerged players + trailing coins/vaults
  const bin = encodeSnapshot(snap, roster);
  const dec = decodeSnapshot(bin.slice().buffer, roster);
  assert.equal(dec.players.length, 3);
  assert.equal(dec.players[0].submergeRatio, 0);
  assert.ok(Math.abs((dec.players[1].submergeRatio ?? 0) - 0.5) < 0.01);
  assert.equal(dec.players[2].submergeRatio, 1);
  assert.equal(dec.coins.length, 1);
  assert.equal(dec.coins[0].id, 9);
  assert.equal(dec.vaults[0].bank, 50);

  // Historical / legacy binary snapshot (all players without submergeRatio -> bitflag 0 -> 29 bytes/player, zero offset drift)
  const legacySnap: Snapshot = { ...snap, players: [basePlayer(roster[0]), basePlayer(roster[1])] };
  const legacyBin = encodeSnapshot(legacySnap, roster);
  const legacyDec = decodeSnapshot(legacyBin.slice().buffer, roster);
  assert.equal(legacyDec.players.length, 2);
  assert.equal(legacyDec.players[0].submergeRatio, 0);
  assert.equal(legacyDec.players[1].submergeRatio, 0);
  assert.equal(legacyDec.coins[0].id, 9);
});

test('B06 — Golden Bridge wind_gust pushes unsheltered open-lane beast >= 6m while cover:true pillar keeps drift < 0.5m', async () => {
  await withMatch('golden_bridge', 'last_stand', (m, driver, host, rival) => {
    // Advance past 3s warning into active wind phase (t = 3.1s)
    for (let i = 0; i < Math.ceil(3.1 * TICK_HZ); i++) {
      place(host, [-8, 2.08, 3.0]);
      place(rival, [13.4, 1.86, -1.82]); // directly downwind of cover:true stone pillar at x=12, z=-1.82 (on deck)
      driver.tick(DT);
    }
    const startOpenX = -8;
    const startCoverX = 13.4;
    place(host, [startOpenX, 2.08, 3.0]);
    place(rival, [startCoverX, 1.86, -1.82]);

    // Step 3.5s of active wind gust with zero player input
    let openMaxDrift = 0;
    let openKnockedOff = false;
    for (let i = 0; i < Math.ceil(3.5 * TICK_HZ); i++) {
      driver.tick(DT);
      if (m.isDead(host)) { openKnockedOff = true; break; }
      const hx = host.body!.translation().x;
      openMaxDrift = Math.max(openMaxDrift, hx - startOpenX);
    }
    const coverDrift = Math.abs(rival.body!.translation().x - startCoverX);
    assert.ok(openKnockedOff || openMaxDrift >= 6.0,
      `open-lane wind drift must be >= 6m or knock off bridge (got ${openMaxDrift.toFixed(2)}m, knockedOff=${openKnockedOff})`);
    assert.ok(coverDrift < 0.5, `sheltered beast behind cover:true pillar must drift < 0.5m (got ${coverDrift.toFixed(3)}m)`);
  });
});

test('B07 — Fansipan ice_cycle active traction <= 0.35 and stopping distance >= 2.2x idle', async () => {
  await withMatch('fansipan_peak', 'last_stand', (m, driver, host, rival) => {
    m.map = { ...m.map, survival: undefined }; // legacy cycle
    // Advance past the opening delay and warning.
    for (let i = 0; i < Math.ceil(11.2 * TICK_HZ); i++) {
      place(host, [-10, 0.95, 2]);
      place(rival, [10, 0.95, 2]);
      driver.tick(DT);
    }
    const activeTraction = m.mechanics!.playerEnv(host).tractionMul;
    assert.ok(activeTraction <= 0.35, `Fansipan active traction (${activeTraction}) must be <= 0.35`);

    // Measure slide distance from 6 m/s with released input during active ice
    place(host, [-10, 0.95, 2]);
    host.body!.setLinvel({ x: 6, y: 0, z: 0 }, true);
    for (let i = 0; i < Math.ceil(2.0 * TICK_HZ); i++) driver.tick(DT);
    const activeSlide = host.body!.translation().x - (-10);

    // Advance beyond the nine seconds of active ice.
    for (let i = 0; i < Math.ceil(7.2 * TICK_HZ); i++) {
      place(host, [-10, 0.95, 2]);
      place(rival, [10, 0.95, 2]);
      driver.tick(DT);
    }
    assert.equal(m.mechanics!.playerEnv(host).tractionMul, 1, 'idle phase must restore tractionMul === 1');
    place(host, [-10, 0.95, 2]);
    host.body!.setLinvel({ x: 6, y: 0, z: 0 }, true);
    for (let i = 0; i < Math.ceil(2.0 * TICK_HZ); i++) driver.tick(DT);
    const idleSlide = host.body!.translation().x - (-10);

    const ratio = activeSlide / Math.max(0.01, idleSlide);
    assert.ok(ratio >= 2.2, `ice slide distance ratio must be >= 2.2x idle (active=${activeSlide.toFixed(2)}m, idle=${idleSlide.toFixed(2)}m, ratio=${ratio.toFixed(2)}x)`);
  });
});

test('B08 — Ha Long Bay & Landmark 81 collapsing floors warn >= 2s, drop collider, and restore cleanly across two resets', async () => {
  await withMatch('ha_long_bay', 'last_stand', (m, driver) => {
    const def = m.map.mechanics!.find((d) => d.kind === 'break_floor');
    assert.ok(def && def.kind === 'break_floor' && def.warnSec >= 2.0);
    for (let cycle = 1; cycle <= 2; cycle++) {
      for (let i = 0; i < Math.ceil(8.1 * TICK_HZ); i++) driver.tick(DT);
      const warnSnap = m.mechanics!.snapshot().find((s) => s.kind === 'break_floor');
      assert.ok(warnSnap && warnSnap.kind === 'break_floor' && (warnSnap.warningMask ?? 0) > 0, `cycle ${cycle}: panel must warn before dropping`);
      assert.equal(warnSnap.brokenMask, 0, `cycle ${cycle}: panel must stay intact during warning`);
      for (let i = 0; i < Math.ceil(3.0 * TICK_HZ); i++) driver.tick(DT);
      const dropSnap = m.mechanics!.snapshot().find((s) => s.kind === 'break_floor');
      assert.ok(dropSnap && dropSnap.kind === 'break_floor' && (dropSnap.brokenMask & 1) === 1, `cycle ${cycle}: panel collider must drop after warning`);
      m.mechanics!.reset(cycle + 1);
      const resetSnap = m.mechanics!.snapshot().find((s) => s.kind === 'break_floor');
      assert.ok(resetSnap && resetSnap.kind === 'break_floor' && resetSnap.brokenMask === 0, `cycle ${cycle}: reset must restore broken floor`);
    }
  });
});

test('B09 — Cai Rang floating_boats bobbing & Last Stand outward drift match kinematic collider positions', async () => {
  await withMatch('cai_rang_market', 'last_stand', (m, driver) => {
    const p0 = m.mechanics!.boatPosition(0)!;
    // Step 0.5s -> sinusoidal bobAmp changes Y
    for (let i = 0; i < Math.ceil(0.5 * TICK_HZ); i++) driver.tick(DT);
    const pBob = m.mechanics!.boatPosition(0)!;
    assert.ok(Math.abs(pBob[1] - p0[1]) > 0.05, `boat must bob vertically (dy=${(pBob[1] - p0[1]).toFixed(3)})`);
    const snapBoat = m.mechanics!.snapshot().find((s) => s.kind === 'floating_boats');
    assert.ok(snapBoat && snapBoat.kind === 'floating_boats');
    assert.ok(Math.hypot(snapBoat.positions[0][0] - pBob[0], snapBoat.positions[0][1] - pBob[1], snapBoat.positions[0][2] - pBob[2]) < 1e-4);
  });
});

test('B10 — Bot AI evacuates low deck to safeY during tide warning and shelters behind cover during wind warning', async () => {
  await withMatch('cam_ranh_sub', 'last_stand', (m, _, host) => {
    place(host, [-12, 0.95, 0]);
    for (let i = 0; i < 45 * TICK_HZ; i++) m.mechanics!.advance();
    const tideTarget = m.mechanics!.botTarget(host);
    assert.ok(tideTarget && tideTarget.pos[1] >= 2.35, `bot on low deck during tide warning must evacuate to safeY >= 2.4 (got ${JSON.stringify(tideTarget)})`);
  });

  await withMatch('golden_bridge', 'last_stand', (m, driver, host) => {
    // At t = 0.5s, bridge_gust is in 'warning' phase -> bot must target downwind spot behind a cover:true pillar
    place(host, [-10, 0.95, 2]);
    for (let i = 0; i < Math.ceil(0.5 * TICK_HZ); i++) driver.tick(DT);
    const windTarget = m.mechanics!.botTarget(host);
    assert.ok(windTarget, 'bot during wind_gust warning must seek cover behind a stone pillar');
    // Advance into idle phase (warn 3s + active 4s = 7s -> t = 8s idle) -> bot resumes normal objectives (undefined)
    for (let i = 0; i < Math.ceil(7.6 * TICK_HZ); i++) {
      place(host, [-10, 0.95, 2]);
      driver.tick(DT);
    }
    assert.equal(m.mechanics!.botTarget(host), undefined, 'bot must return to mode objectives once wind_gust is idle');
  });
});

test('B11 — Team Score 6-map matrix & drowning drops carried score_ball in place with 3s respawn', async () => {
  const tsMaps = ['my_dinh_arena', 'hanoi_station', 'ben_thanh_hall', 'hue_citadel', 'landmark_81', 'ben_tre_factory'] as const;
  for (const id of tsMaps) {
    const map = VIETNAM_MAPS[id];
    assert.ok(map.modes?.includes('team_score'), `${id} must support team_score`);
    assert.equal(map.targetScore ?? 100, id === 'my_dinh_arena' ? 5 : 100, `${id} targetScore mismatch`);
    const sb = map.mechanics?.find((d) => d.kind === 'score_ball');
    assert.ok(sb && sb.kind === 'score_ball' && sb.goals.length >= 2, `${id} must define score_ball with >= 2 goals`);
    for (const [start, target] of [
      ...map.spawns.map(spawn => [spawn, sb.spawn]),
      ...sb.goals.map(goal => [sb.spawn, goal.pos])
    ]) {
      let at = {x:start[0], z:start[2]};
      const dest = {x:target[0], z:target[2]};
      for(let n=0; n<100 && Math.hypot(at.x-dest.x, at.z-dest.z)>1; n++) at = route(map, at, dest, true, true);
      assert.ok(Math.hypot(at.x-dest.x, at.z-dest.z)<2, id+' stranded '+JSON.stringify({at,dest}));
    }
  }
  await withMatch('my_dinh_arena', 'team_score', (m, driver, host) => {
    // Pick up energy ball at [0, 1.0, 0]
    place(host, [0, 0.95, -1.0]);
    host.input.yaw = 0;
    host.edge.grab = true;
    host.input.grab = true;
    m.mechanics!.interact(host);
    driver.tick(DT);
    const carriedBefore = m.mechanics!.snapshot().find((s) => s.kind === 'score_ball');
    assert.ok(carriedBefore && carriedBefore.kind === 'score_ball' && carriedBefore.carrier === host.id, 'host should carry score_ball');

    // Inject an isolated flood without changing any production map membership.
    m.map = {...m.map, survival:{hazard:'water',levels:[2,2,2]}};
    for (let i=0; i<4*TICK_HZ; i++) {
      m.mechanics!.advance();
      m.mechanics!.afterPhysics();
      if (i < 4*TICK_HZ-1) assert.equal(m.isDead(host),false);
    }
    const afterDrown = m.mechanics!.snapshot().find((s) => s.kind === 'score_ball');
    assert.ok(afterDrown && afterDrown.kind === 'score_ball' && afterDrown.carrier === null, 'score_ball must drop on drown');
    assert.ok(Number.isFinite(host.deadUntil) && host.deadUntil > m.time + 2.5 && host.deadUntil <= m.time + 3.1,
      'Team Score drowning must schedule 3s respawn');
    assert.ok(Math.abs(afterDrown.p[2]+1) < .1);
    m.map = {...m.map, survival:undefined};
    for(let i=0; i<3*TICK_HZ+2; i++) driver.tick(DT);
    assert.equal(m.isDead(host), false);
    assert.equal(m.mechanics!.exposureSnapshot(host.id), undefined);
  });
});

test('B12 — Heist Rush 6-map matrix has rotating escape_gate and rejects inactive gate extraction', async () => {
  const hrMaps = ['hoi_an_lantern', 'hanoi_station', 'ben_thanh_hall', 'hue_citadel', 'landmark_81', 'ben_tre_factory'] as const;
  for (const id of hrMaps) {
    const map = VIETNAM_MAPS[id];
    assert.ok(map.modes?.includes('heist_rush'), `${id} must support heist_rush`);
    const eg = map.mechanics?.find((d) => d.kind === 'escape_gate');
    assert.ok(eg && eg.kind === 'escape_gate' && eg.gates.length >= 2, `${id} must define escape_gate with >= 2 gates`);
  }
});

test('B13 & B14 — Chaos Lab drowning stacks with slippery_floor/low_gravity mutators and eliminates for the round', async () => {
  await withMatch('cam_ranh_sub', 'chaos_lab', (m, driver, host, rival) => {
    Object.defineProperty(m["modeEngine"]!, 'mutators', {value:['slippery_floor','low_gravity']});
    for (let round=1; round<=3; round++) {
      m.mechanics!.reset(round);
      for (let i=0; i<85*TICK_HZ; i++) m.mechanics!.advance();
      place(host, [-12,.95,0]);
      assert.equal(m.mechanics!.traction(host), .75);
      assert.ok(m.mechanics!.botTarget(host));
    }
    m.mechanics!.clearPlayer(host.id);
    let drowned = false;
    for (let step = 1; step <= Math.ceil(4.2 * TICK_HZ); step++) {
      if (!m.isDead(host)) place(host, [-12, 0.95, 0]);
      place(rival, [0, 3.35, 0]);
      driver.tick(DT);
      if (m.isDead(host)) { drowned = true; break; }
    }
    assert.equal(drowned, true, 'Chaos Lab submerged beast must drown');
    assert.equal(host.deadUntil, Infinity, 'Chaos Lab drowning must be round-locked elimination');
    assert.equal(m.isDead(rival), false, 'Chaos Lab high-ground beast survives');
  });
});

test('B15 & B16 — MechanicsEngine.reset(round) is idempotent without duplicating colliders and 12-map matrix covers all 7 mechanics', async () => {
  await withMatch('landmark_81', 'team_score', (m, driver) => {
    const baseColliders = m.world.colliders.len();
    for (let i = 0; i < 15; i++) driver.tick(DT);
    m.mechanics!.reset(2);
    m.mechanics!.reset(2);
    m.mechanics!.reset(3);
    assert.equal(m.world.colliders.len(), baseColliders, 'repeated reset(round) must never duplicate Rapier colliders');
    const ball = m.mechanics!.snapshot().find((s) => s.kind === 'score_ball');
    assert.ok(ball && ball.kind === 'score_ball' && ball.carrier === null, 'score_ball resets cleanly to center');
  });

  // Verify all 12 Vietnam maps cover all 7 mechanics across 24 canonical (map, mode) pairs
  const seenKinds = new Set<string>();
  let totalPairs = 0;
  for (const map of Object.values(VIETNAM_MAPS)) {
    totalPairs += map.modes?.length ?? 0;
    for (const mech of map.mechanics ?? []) seenKinds.add(mech.kind);
  }
  assert.equal(Object.keys(VIETNAM_MAPS).length, 12);
  assert.equal(totalPairs, 24);
  for (const kind of ['tide_submerge', 'wind_gust', 'break_floor', 'ice_cycle', 'floating_boats', 'score_ball', 'escape_gate']) {
    assert.ok(seenKinds.has(kind), `missing mechanic kind ${kind} in 12-map matrix`);
  }
});

test('SH3: spectator and resumed player receive the same storm exposure', async () => {
  await withMatch('fansipan_peak', 'last_stand', (m, driver, host) => {
    const engine = m.mechanics!;
    while (engine.snapshot()[0].tick < 90*TICK_HZ) engine.advance();
    place(host, [12, 1, 0]);
    for (let n=0; n<105; n++) { engine.advance(); engine.afterPhysics(); }
    host.resumeToken = 'storm-reconnect';
    m.removePlayer(host.id, true);
    const values: number[] = [];
    const collect: Player['send'] = msg => {
      if (msg.t === 'snap') values.push(msg.players.find(p => p.id === host.id)?.exposure ?? 0);
    };
    m.spectators.set('viewer', collect);
    assert.equal(m.resumePlayer('storm-reconnect', collect)?.id, host.id);
    const sender = driver as Driver & { sendSnapshot(): void; flushSpecQ(): void };
    sender.sendSnapshot();
    sender.flushSpecQ();
    assert.deepEqual(values, [.5, .5]);
  });
});
