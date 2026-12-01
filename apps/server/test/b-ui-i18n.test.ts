import assert from 'node:assert/strict';import {test} from 'node:test';import {readFileSync} from 'node:fs';
import {MAPS,type MapId} from '@bb/shared';
import {RAW} from '../../web/src/i18n/i18n-dict';
const dictionary=new Map(RAW.split('\n').map(line=>line.split(' | ').map(value=>value.trim())).filter(columns=>columns.length>=2).map(([key,...values])=>[key,values]));
test('B UI literal keys and canonical map names/tags have four nonempty translations',()=>{
  const modules=['screens/ModeWizard.ts','screens/ProfileAchievements.ts','components/ProfileIdentity.ts','components/ProfilePins.ts','components/GlobalBottomBar.ts','components/FriendsPanel.ts','hud/mode-hud.ts'];
  const keys=new Set<string>();
  for(const module of modules){
    const source=readFileSync(new URL('../../web/src/ui/'+module,import.meta.url),'utf8');
    for(const match of source.matchAll(/\btr\(\s*(['"])([^'"\r\n]+)\1\s*\)/g))keys.add(match[2]);
    if(module==='hud/mode-hud.ts')for(const match of source.matchAll(/\b(?:low_gravity|big_head|weapon_rain|slippery_floor|turbo_speed|double_knockback):'([^']+)'/g))keys.add(match[1]);
    if(module==='components/FriendsPanel.ts')for(const match of source.matchAll(/action\([^,]+,'friend(?:Accept|Remove)','([^']+)'\)/g))keys.add(match[1]);
  }
  for(const id of Object.getOwnPropertyNames(MAPS)){
    const map=MAPS[id as MapId];if(map.modes?.length){keys.add(map.name);keys.add(map.tag);}
  }
  const voice=readFileSync(new URL('../../web/src/services/room-voice.ts',import.meta.url),'utf8');
  for(const match of voice.matchAll(/this\.error\('([^']+)'\)/g))keys.add(match[1]);
  const missing=[...keys].filter(key=>dictionary.get(key)?.length!==4||dictionary.get(key)!.some(value=>!value));
  assert.deepEqual(missing,[],'Missing B UI translations: '+missing.join(', '));
});
