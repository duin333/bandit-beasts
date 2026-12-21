import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAPS, type MapId} from '@bb/shared';
import {modeMaps,modeFormats,normalizeModePool} from '../../web/src/ui/mode-options';
test('wizard reads non-enumerable development maps from the shared catalogue',()=>{
  assert.ok(modeMaps('last_stand').includes('ha_long_bay'));
  assert.ok(modeMaps('heist_rush').includes('hoi_an_lantern'));
  for(const id of modeMaps('last_stand'))assert.ok(MAPS[id].modes?.includes('last_stand'));
});
test('wizard filters forged/unsupported IDs and duplicate pool entries',()=>{
  assert.deepEqual(normalizeModePool('last_stand',['ha_long_bay','ha_long_bay','harbor_sunset','missing' as MapId]),['ha_long_bay']);
  assert.deepEqual(normalizeModePool('last_stand',[]),[]);
  assert.deepEqual(modeFormats('team_score'),['3x2','2x2']);
  assert.deepEqual(modeFormats('last_stand'),['1x4','2x3']);
});
