import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MechanicCueTracker } from '../../web/src/engine/mechanic-cues';
import type { MechanicSnapshot } from '@bb/shared';

test('warning cue is emitted once per phase and stale packets cannot re-arm it', () => {
  const tracker = new MechanicCueTracker();
  const warning: MechanicSnapshot = { id: 'wind', kind: 'wind_gust', round: 1, tick: 10, phase: 'warning', phaseLeft: 3 };
  assert.deepEqual(tracker.update([warning]), ['wind_warn']);
  assert.deepEqual(tracker.update([warning]), []);
  assert.deepEqual(tracker.update([{ ...warning, tick: 11, phase: 'active' }]), []);
  assert.deepEqual(tracker.update([warning]), []);
  assert.deepEqual(tracker.update([{ ...warning, round: 2, tick: 1 }]), ['wind_warn']);
  assert.deepEqual(tracker.update([warning]), []);
  tracker.reset();
  assert.deepEqual(tracker.update([warning]), ['wind_warn']);
});

test('ice sounds on activation, floor warning tracks newly threatened panels', () => {
  const tracker = new MechanicCueTracker();
  const ice: MechanicSnapshot = { id: 'ice', kind: 'ice_cycle', round: 1, tick: 1, phase: 'warning', phaseLeft: 3 };
  assert.deepEqual(tracker.update([ice]), []);
  assert.deepEqual(tracker.update([{ ...ice, tick: 2, phase: 'active' }]), ['ice_freeze']);
  const floor: MechanicSnapshot = { id: 'floor', kind: 'break_floor', round: 1, tick: 1, phase: 'warning', phaseLeft: 3, brokenMask: 0, warningMask: 1 };
  assert.deepEqual(tracker.update([floor]), ['bridge_crack']);
  assert.deepEqual(tracker.update([{ ...floor, tick: 2 }]), []);
  assert.deepEqual(tracker.update([{ ...floor, tick: 3, warningMask: 3 }]), ['bridge_crack']);
});
