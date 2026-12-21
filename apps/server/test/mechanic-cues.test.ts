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

test('gate and ball cues follow confirmed changes without inventing goals',()=>{
  const tracker=new MechanicCueTracker();
  const gate:MechanicSnapshot={id:'gate',kind:'escape_gate',round:1,tick:1,phase:'active',phaseLeft:5,open:true,activeGateIdx:0};
  assert.deepEqual(tracker.update([gate]),['gate_open']);
  assert.deepEqual(tracker.update([{...gate,tick:2}]),[]);
  assert.deepEqual(tracker.update([{...gate,tick:3,activeGateIdx:1}]),['gate_open']);
  const ball:MechanicSnapshot={id:'ball',kind:'score_ball',round:1,tick:1,phase:'active',phaseLeft:0,p:[0,1,0],v:[0,0,0],carrier:null};
  assert.deepEqual(tracker.update([ball]),[]);
  assert.deepEqual(tracker.update([{...ball,tick:2,carrier:'player'}]),['ball_pickup']);
  assert.deepEqual(tracker.update([{...ball,tick:3}]),['ball_release']);
  assert.deepEqual(tracker.update([ball]),[]);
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
test('gate closing cue crosses the server two-second boundary once',()=>{
  const tracker=new MechanicCueTracker();
  const gate:MechanicSnapshot={id:'gate',kind:'escape_gate',round:1,tick:1,phase:'active',phaseLeft:3,open:true,activeGateIdx:0};
  assert.deepEqual(tracker.update([gate]),['gate_open']);
  assert.deepEqual(tracker.update([{...gate,tick:2,phaseLeft:2}]),['gate_closing']);
  assert.deepEqual(tracker.update([{...gate,tick:3,phaseLeft:1}]),[]);
  assert.deepEqual(tracker.update([gate]),[]);
});
