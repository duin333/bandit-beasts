import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Predictor } from '../../web/src/net/predict';
import { snapshotFixture } from './fixtures/vietnam-contracts';
import { modeFixtures } from './fixtures/vietnam-contracts';
import type { PlayerSnap, Snapshot } from '@bb/shared';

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
