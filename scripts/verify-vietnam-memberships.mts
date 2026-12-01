import assert from 'node:assert/strict';import fs from 'node:fs';
import {VIETNAM_MAPS,GAME_MODES,SNAP_TAG,decodeSnapshot,type GameModeId,type MapDef} from '@bb/shared';
import {spawnIsolatedServer,WsClient} from '../apps/server/test/e2e/harness';
const results:unknown[]=[];const server=await spawnIsolatedServer({BIGUPDATE_VIETNAM:'1',NO_START_AUG:'1',REPLAY_OFF:'1'});
async function verify(map:MapDef,mode:GameModeId){
  const host=await WsClient.connect(server.wsUrl),guest=await WsClient.connect(server.wsUrl);
  try{
    await Promise.all([host.waitForMsg('welcome'),guest.waitForMsg('welcome')]);
    const wrong=(Object.keys(GAME_MODES) as GameModeId[]).find(candidate=>!map.modes!.includes(candidate));
    if(wrong){host.sendRaw({t:'create',name:'Invalid pool',animal:'bear',mode:'duo',bots:true,gameMode:wrong,mapPool:[map.id]});await host.waitForError('BAD_MODE');}
    const teamFormat=GAME_MODES[mode].defaultFormat;
    host.sendRaw({t:'create',name:'Matrix host',animal:'bear',mode:'duo',bots:true,gameMode:mode,teamFormat,mapPool:[map.id]});
    const lobby=await host.waitForMsg('lobby');assert.deepEqual((lobby.room as any).mapPool,[map.id]);
    guest.sendRaw({t:'join',code:lobby.code,name:'Matrix guest',animal:'cat',gameMode:mode,teamFormat,mapPool:[map.id]});
    await guest.waitForMsg(message=>message.t==='lobby'&&(message.players as any[]).length===2);
    guest.sendRaw({t:'ready',on:true});await host.waitForMsg(message=>message.t==='lobby'&&(message.players as any[]).some(player=>player.name==='Matrix guest'&&player.ready));
    host.sendRaw({t:'start'});const start=await guest.waitForMsg('start',25000);assert.equal(start.mapId,map.id);assert.equal(start.gameMode,mode);
    const roster=await guest.waitForMsg('roster');let snapshot:any;
    for(let i=0;i<30;i++){const bytes=await guest.waitForBin();if(bytes[0]!==SNAP_TAG)continue;snapshot=decodeSnapshot(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,roster.entries as any);if(snapshot.modeState?.mode===mode)break;}
    assert.equal(snapshot?.modeState?.mode,mode);assert.equal(snapshot.players.length,8);assert.ok(snapshot.mechanics?.length);
    results.push({map:map.id,mode,teamFormat,players:snapshot.players.length,wrongModeRejected:Boolean(wrong),mechanics:snapshot.mechanics.map((state:any)=>state.kind),status:'passed'});
    for(const client of [host,guest]){client.sendRaw({t:'leaveRoom'});await client.waitForMsg('left');}
    console.log('PASS',map.id,mode);
  }finally{await Promise.all([host.close(),guest.close()]);}
}
try{
  const pairs=Object.values(VIETNAM_MAPS).flatMap(map=>map.modes!.map(mode=>({map,mode})));assert.equal(pairs.length,24);
  for(let i=0;i<pairs.length;i+=3)await Promise.all(pairs.slice(i,i+3).map(({map,mode})=>verify(map,mode)));
}finally{
  fs.mkdirSync('docs/reviews/bigupdate/b5',{recursive:true});fs.writeFileSync('docs/reviews/bigupdate/b5/membership-network.json',JSON.stringify({scope:'Real WebSocket create/join/ready/lineup/start/binary snapshot/leave. Not browser result/vote/rematch acceptance.',expected:24,completed:results.length,results},null,2)+'\n');await server.close();
}
