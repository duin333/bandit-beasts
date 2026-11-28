// Keep the Android tactical map and wire-protocol test fixtures tied to shared game data.
import fs from 'node:fs';
import { MAPS } from '../packages/shared/src/maps/index.ts';
import { mapForMode } from '../packages/shared/src/mapkit.ts';
import { encodeSnapshot, encodeDelta } from '../packages/shared/src/codec.ts';
const root = new URL('../mobile-native/app/src/', import.meta.url);
fs.mkdirSync(new URL('main/assets/', root), { recursive: true });
const maps = Object.fromEntries(Object.entries(MAPS).map(([id, original]) => {
  const m = mapForMode(original, 'duo');
  return [id, { half: m.half, vaults: m.vaults, boxes: m.boxes.filter(b => b.kind !== 'dock' && b.kind !== 'floor').map(b => ({ pos: b.pos, size: b.size })) }];
}));
fs.writeFileSync(new URL('main/assets/maps.json', root), JSON.stringify(maps));
const roster = [{ id: 'captain', name: 'Captain', team: 0, animal: 'fox', bot: true }];
const player = { id: 'captain', name: 'Captain', team: 0, animal: 'fox', p: [12.3, 1, -4.5], q: [0, 0, 0, 1], v: [0, 0, 0], carry: 0, dazed: false, dead: false, punching: false, marked: false, invis: false, weapon: false, bot: true, treasure: true, grabbing: null, stealing: 0, scale: 1, hang: false, stam: 100 };
const s = { t: 'snap', time: 1.25, ackSeq: 0, players: [player], coins: [], vaults: [0,1,2,3].map(team => ({team,bank:team===0?1:0,cracked:false})), treasures: [{id:1,state:'carried',p:[-4.2,0,7],carrier:'captain',sellTeam:0,sellProgress:0.5,value:1,landAt:0,stolenFrom:-1}], fx:[],hazards:[],zone:null,collapsed:false };
const first=encodeSnapshot(s,roster);
const second=encodeSnapshot({...s,time:1.3,players:[{...player,p:[12.7,1,-4.6]}]},roster);
fs.mkdirSync(new URL('test/resources/',root),{recursive:true});
for(const [name,bytes] of [['snapshot.bin',first],['delta.bin',encodeDelta(first,second)]])fs.writeFileSync(new URL('test/resources/'+name,root),bytes);
console.log(`Generated ${Object.keys(maps).length} native maps and cross-language snapshot fixtures.`);
