import test from 'node:test';import assert from 'node:assert/strict';import type {Snapshot} from '@bb/shared';
import {resultWon,resultSlotName} from '../../web/src/ui/end-result';
test('FFA rewards only winnerId even when a loser shares its physical team',()=>{
  const result={winner:0,winnerId:'winner'};assert.equal(resultWon(result,'winner',0),true);assert.equal(resultWon(result,'loser',0),false);assert.equal(resultWon(result,'winner',0,true),false);assert.equal(resultWon({winner:-1},'winner',0),false);assert.equal(resultWon({winner:1},'team-mate',1),true);
});
test('result labels follow server mode slots, independently of snapshot player order',()=>{
  const snapshot={players:[{id:'b',name:'Bee'},{id:'a',name:'Aye'}],modeState:{slots:[{id:'a',group:0},{id:'b',group:1}]}} as Snapshot;
  assert.equal(resultSlotName(snapshot,0),'Aye');assert.equal(resultSlotName(snapshot,1),'Bee');assert.equal(resultSlotName(null,2),'3');
});
