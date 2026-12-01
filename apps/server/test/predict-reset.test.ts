import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Predictor } from '../../web/src/net/predict';
import { snapshotFixture } from './fixtures/vietnam-contracts';

test('spectator snapshot clears an existing local prediction', () => {
  const predictor = new Predictor();
  predictor.active = true;
  predictor.offset.x = 4;
  predictor.onSnapshot(snapshotFixture, 'spectator');
  assert.equal(predictor.active, false);
  assert.equal(predictor.offset.x, 0);
});
