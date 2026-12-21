import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {MAPS,GAME_MODES,ANIMALS,SKINS,FRAMES,FX,EMOTES,EMOTE_EXTRA,emoteFrames,DAILY_POOL,WEEKLY_POOL,type MapDef,type GameModeId} from '@bb/shared';
const output=path.resolve('docs/reviews/bigupdate');
const entries=JSON.parse(fs.readFileSync('apps/web/public/assets/previews/manifest.json','utf8'));
let bytes=0;const imageFiles=new Set<string>();
for(const entry of entries){
  const data=fs.readFileSync(path.join('apps/web/public',entry.src));if(!imageFiles.has(entry.src)){bytes+=data.length;imageFiles.add(entry.src);}
  assert.equal(data.readUInt32BE(0),0x89504e47,'Invalid PNG '+entry.src);
  const width=data.readUInt32BE(16),height=data.readUInt32BE(20);
  assert.ok(entry.aspect==='1:1'?width===height:Math.abs(width/height-16/9)<.01,'Wrong image aspect '+entry.src);
}
const maps=Object.getOwnPropertyNames(MAPS).map(id=>MAPS[id as keyof typeof MAPS]).filter((map:MapDef)=>map.modes?.length);
const has=(kind:string,id:string,skin='default')=>entries.some((entry:any)=>entry.key.kind===kind&&entry.key.id===id&&entry.key.skin===skin&&entry.key.quality==='high');
const modes=(Object.keys(GAME_MODES) as GameModeId[]).map(mode=>({mode,image:has('mode',mode),maps:maps.filter(map=>map.modes!.includes(mode)).map(map=>map.id)}));
const missingBeasts=Object.keys(ANIMALS).flatMap(animal=>['default',...Object.keys(SKINS)].filter(skin=>!has('beast',animal,skin)).map(skin=>({animal,skin})));
const shopIds=[...Object.keys(FRAMES).map(id=>'frame-'+id),...Object.keys(FX).map(id=>'fx-'+id),...[...EMOTES,...EMOTE_EXTRA].filter(id=>emoteFrames(id).every(frame=>fs.existsSync('apps/web/public/assets/emotes/'+frame+'.png'))).map(id=>'emote-'+id)];
const missingShop=shopIds.filter(id=>!has('shop',id)),missingAchievements=[...DAILY_POOL,...WEEKLY_POOL].filter(item=>!has('achievement',item.id)).map(item=>item.id);
const report={date:new Date().toISOString(),pngEntries:entries.length,uniquePNGs:imageFiles.size,pngBytes:bytes,modes,maps:maps.map(map=>({id:map.id,image:has('map',map.id)})),memberships:modes.reduce((sum,mode)=>sum+mode.maps.length,0),requiredMaps:12,requiredMemberships:24,missingBeasts,shopItems:shopIds.length,missingShop,achievementItems:DAILY_POOL.length+WEEKLY_POOL.length,missingAchievements,scope:'Asset inventory only; does not prove gameplay or device performance',open:[...(maps.length<12?['Wave 2/H4 map data']:[]),...(missingShop.length||missingAchievements.length?['shop/achievement preview coverage']:[]),'full mode-map playtest','physical-device benchmark']};
fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'coverage.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(output,'gallery.md'),`# Gallery B hiện tại\n\n${entries.length} manifest entries dùng ${imageFiles.size} PNG riêng, ${bytes.toLocaleString('en-US')} byte. Đã đọc header/kích thước từng file; ${missingBeasts.length} beast/skin, ${missingShop.length}/${shopIds.length} shop và ${missingAchievements.length}/${report.achievementItems} achievement còn thiếu. Achievement dùng lại portrait GLB thật theo stat, không nhân bản PNG. Đây là kiểm kê asset, chưa phải nghiệm thu toàn bộ B.\n\n| Mode | Ảnh minh họa GLB | Map có dữ liệu |\n|---|---|---|\n${modes.map(mode=>`| ${mode.mode} | ${mode.image?'Có':'Thiếu'} | ${mode.maps.join(', ')||'Chưa có'} |`).join('\n')}\n\nCó ${maps.length}/12 map và ${report.memberships}/24 memberships. Ảnh mode là minh họa từ GLB thật trên stage, không phải ảnh chứng nhận gameplay/map đã có. Full flow và benchmark thiết bị thật vẫn có checkpoint riêng.\n`);
console.log(JSON.stringify({pngEntries:entries.length,uniquePNGs:imageFiles.size,pngBytes:bytes,maps:maps.length,memberships:report.memberships,missingBeasts:missingBeasts.length,missingShop,missingAchievements}));
