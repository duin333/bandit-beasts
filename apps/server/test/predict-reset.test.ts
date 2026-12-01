import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Predictor } from '../../web/src/net/predict';
import { snapshotFixture } from './fixtures/vietnam-contracts';
import { modeFixtures } from './fixtures/vietnam-contracts';
import { MAPS, MUTATORS, PHYS, predictStep, resolveStats, type InputState, type MutatorId, type PlayerSnap, type Snapshot } from '@bb/shared';

const player: PlayerSnap = { id: 'p0', name: 'Test', team: 0, animal: 'bear', p: [0, 1, 0], q: [0, 0, 0, 1], carry: 0, dazed: false, dead: false, grabbing: null, punching: false, stealing: 0, marked: false, scale: 1, bot: false };
const roundSnapshot = (round: number, x: number): Snapshot => ({ ...structuredClone(snapshotFixture), players: [{ ...player, p: [x, 1, 0] }], modeState: { ...structuredClone(modeFixtures[0]), round } });

test('late previous-round snapshot cannot rewind local prediction', () => {
  const predictor = new Predictor();
  predictor.onSnapshot(roundSnapshot(2, 5), 'p0');
  predictor.onSnapshot(roundSnapshot(1, 100), 'p0');
  assert.equal(predictor.state?.x, 5);
  predictor.reset();
  predictor.onSnapshot(roundSnapshot(1, 2), 'p0');
  assert.equal(predictor.state?.x, 2, 'new match may start from round one');
});

test('spectator snapshot clears an existing local prediction', () => {
  const predictor = new Predictor();
  predictor.active = true;
  predictor.offset.x = 4;
  predictor.onSnapshot(snapshotFixture, 'spectator');
  assert.equal(predictor.active, false);
  assert.equal(predictor.offset.x, 0);
});

test('reset drops fractional input time from the previous match', () => {
  const predictor = new Predictor();
  const noInput = () => { throw new Error('Old fractional time triggered an input in the new match'); };
  predictor.step(0.01, noInput);
  predictor.reset();
  assert.deepEqual(predictor.step(0.01, noInput), []);
});

test('resync drops fractional input time while returning from a hidden tab', () => {
  const predictor = new Predictor();
  const noInput = () => { throw new Error('Stale input time survived resync'); };
  predictor.step(0.01, noInput);
  predictor.resync();
  assert.deepEqual(predictor.step(0.01, noInput), []);
});

test('Chaos movement matches server multipliers, stacks legacy events and clears next round', () => {
  const configurations: MutatorId[][] = [[], ...MUTATORS.map(id => [id]), ['low_gravity', 'turbo_speed'], ['slippery_floor', 'turbo_speed']];
  for (const mutators of configurations) {
    const predictor = new Predictor();
    const snapshot = roundSnapshot(1, 0);
    snapshot.mechanics = [];
    snapshot.players[0] = { ...player, p: [0, 30, 0], v: [0, -1, 0] };
    snapshot.modeState!.mutators = mutators;
    predictor.onSnapshot(snapshot, 'p0');
    predictor.lowGrav = true;
    predictor.turboRush = true;
    const expected = structuredClone(predictor.state!);
    expected.stam = undefined;
    const stats = resolveStats([]), map = MAPS[predictor.mapId];
    for (let step = 0; step < 30; step++) {
      const input: InputState = { seq: step, mx: 1, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false };
      predictStep(expected, 1 / 60, input, false, {
        animal: 'bear', stats: { ...stats, speedMul: stats.speedMul * 1.65 * (mutators.includes('turbo_speed') ? 1.3 : 1) },
        carry: 0, scale: 1, burden: false, slippery: mutators.includes('slippery_floor'),
        boxes: map.boxes.filter(box => !box.ghost), others: [], zones: map.zones,
        gravity: PHYS.gravity * (map.gravityMul ?? 1) * 0.45 * (mutators.includes('low_gravity') ? 0.55 : 1),
      });
      predictor.step(1 / 60, () => ({ ...input }));
    }
    assert.deepEqual(predictor.state, expected, mutators.join('+') || 'no mutators');
    predictor.reset();
    const next = roundSnapshot(2, 0); next.mechanics = []; next.modeState!.mutators = [];
    predictor.onSnapshot(next, 'p0');
    const clean = new Predictor(); clean.onSnapshot(next, 'p0');
    const input = { seq: 0, mx: 1, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false };
    predictor.step(1 / 60, () => ({ ...input })); clean.step(1 / 60, () => ({ ...input }));
    assert.deepEqual(predictor.state, clean.state, 'reset clears round modifiers');
  }
});
