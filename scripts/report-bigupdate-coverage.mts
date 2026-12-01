import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {MAPS,GAME_MODES,ANIMALS,SKINS,type MapDef,type GameModeId} from '@bb/shared';
const output=path.resolve('docs/reviews/bigupdate');
const entries=JSON.parse(fs.readFileSync('apps/web/public/assets/previews/manifest.json','utf8'));
let bytes=0;
for(const entry of entries){
  const data=fs.readFileSync(path.join('apps/web/public',entry.src));bytes+=data.length;
  assert.equal(data.readUInt32BE(0),0x89504e47,'Invalid PNG '+entry.src);
  const width=data.readUInt32BE(16),height=data.readUInt32BE(20);
  assert.ok(entry.aspect==='1:1'?width===height:Math.abs(width/height-16/9)<.01,'Wrong image aspect '+entry.src);
}
const maps=Object.getOwnPropertyNames(MAPS).map(id=>MAPS[id as keyof typeof MAPS]).filter((map:MapDef)=>map.modes?.length);
const has=(kind:string,id:string,skin='default')=>entries.some((entry:any)=>entry.key.kind===kind&&entry.key.id===id&&entry.key.skin===skin&&entry.key.quality==='high');
const modes=(Object.keys(GAME_MODES) as GameModeId[]).map(mode=>({mode,image:has('mode',mode),maps:maps.filter(map=>map.modes!.includes(mode)).map(map=>map.id)}));
const missingBeasts=Object.keys(ANIMALS).flatMap(animal=>['default',...Object.keys(SKINS)].filter(skin=>!has('beast',animal,skin)).map(skin=>({animal,skin})));
const report={date:new Date().toISOString(),pngEntries:entries.length,pngBytes:bytes,modes,maps:maps.map(map=>({id:map.id,image:has('map',map.id)})),memberships:modes.reduce((sum,mode)=>sum+mode.maps.length,0),requiredMaps:12,requiredMemberships:24,missingBeasts,scope:'Asset inventory only; does not prove gameplay or device performance',open:['Wave 2/H4 map data','shop/frame/FX/achievement preview coverage','full mode-map playtest','physical-device benchmark']};
fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'coverage.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(output,'gallery.md'),`# Gallery B hiện tại\n\n${entries.length} PNG, ${bytes.toLocaleString('en-US')} byte. Đã đọc header/kích thước của từng file; ${missingBeasts.length} beast/skin còn thiếu. Đây là kiểm kê asset, chưa phải nghiệm thu toàn bộ B.\n\n| Mode | Ảnh minh họa GLB | Map có dữ liệu |\n|---|---|---|\n${modes.map(mode=>`| ${mode.mode} | ${mode.image?'Có':'Thiếu'} | ${mode.maps.join(', ')||'Chưa có'} |`).join('\n')}\n\nCó ${maps.length}/12 map và ${report.memberships}/24 memberships. Ảnh mode là minh họa từ GLB thật trên stage, không phải ảnh chứng nhận gameplay/map đã có. Chưa đủ shop/frame/FX/achievement coverage hoặc full flow/benchmark thiết bị thật.\n`);
console.log(JSON.stringify({pngEntries:entries.length,pngBytes:bytes,maps:maps.length,memberships:report.memberships,missingBeasts:missingBeasts.length}));
