import assert from 'node:assert/strict';import {test} from 'node:test';
import {ObjectiveCueTracker} from '../../web/src/engine/objective-cues';
import {modeFixtures} from './fixtures/vietnam-contracts';
test('objective cue follows a confirmed score increase once, never input or first state',()=>{
  const tracker=new ObjectiveCueTracker(),mode={...modeFixtures[1],scores:[0,0]};
  assert.equal(tracker.update(mode,10),false);
  assert.equal(tracker.update({...mode,scores:[5,0]},11),true);
  assert.equal(tracker.update({...mode,scores:[5,0]},11),false);
  assert.equal(tracker.update(mode,10),false);
  assert.equal(tracker.update({...mode,scores:[5,0]},12),false);
});
test('round changes/reconnect/reset establish a baseline without replaying old scores',()=>{
  const tracker=new ObjectiveCueTracker(),mode={...modeFixtures[2],round:1,scores:[40,0]};
  tracker.update(mode,10);
  assert.equal(tracker.update({...mode,round:2,scores:[80,0]},0),false);
  assert.equal(tracker.update({...mode,scores:[100,0]},11),false);
  assert.equal(tracker.update({...mode,round:2,scores:[90,0]},1),true);
  tracker.reset();assert.equal(tracker.update({...mode,round:2,scores:[90,0]},1),false);
});
