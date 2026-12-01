import {test} from 'node:test';import assert from 'node:assert/strict';
import {BoatAudioTracker} from '../../web/src/engine/boat-audio';
import type {MechanicSnapshot} from '@bb/shared';
test('boat ambience uses server displacement and clears across round/map changes',()=>{
  const tracker=new BoatAudioTracker();
  const state:MechanicSnapshot={id:'boats',kind:'floating_boats',round:1,tick:60,phase:'active',phaseLeft:0,positions:[[0,0,0]]};
  tracker.update([state]);assert.deepEqual(tracker.nearest({x:0,y:0,z:0}),{boatDist:0,boatSpeed:0});
  tracker.update([{...state,tick:120,positions:[[3,0,0]]}]);assert.deepEqual(tracker.nearest({x:0,y:0,z:0}),{boatDist:3,boatSpeed:3});
  tracker.update([state]);assert.equal(tracker.nearest({x:0,y:0,z:0}).boatDist,3);
  tracker.update([{...state,round:2,tick:1}]);assert.equal(tracker.nearest({x:0,y:0,z:0}).boatSpeed,0);
  tracker.reset();assert.deepEqual(tracker.nearest({x:0,y:0,z:0}),{boatDist:Infinity,boatSpeed:0});
});
