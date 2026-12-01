import assert from 'node:assert/strict';import {test} from 'node:test';
import {requestLobbySkin} from '../src/game/lobby-skin';
import {spawnIsolatedServer,WsClient} from './e2e/harness';
test('lobby skin refuses forged IDs and unowned assets',async()=>{
  let verified=0,applied=0;
  const options={admin:false,isCurrent:()=>true,verify:async()=>{verified++;return false;},apply:()=>{applied++;}};
  assert.equal(await requestLobbySkin({id:'__proto__',asset:'forged'},options),'invalid');
  assert.equal(verified,0);assert.equal(await requestLobbySkin({id:'sakura',asset:'forged'},options),'denied');assert.equal(applied,0);
});
test('clearing a skin is allowed but stale verification cannot restore it',async()=>{
  let current=true,skin:string|undefined='ice',finish!:(value:boolean)=>void;
  const result=requestLobbySkin({id:'sakura',asset:'asset'},{admin:false,isCurrent:()=>current,verify:()=>new Promise(resolve=>{finish=resolve;}),apply:value=>{skin=value;}});
  current=false;
  assert.equal(await requestLobbySkin(null,{admin:false,isCurrent:()=>true,verify:async()=>false,apply:value=>{skin=value;}}),'applied');
  finish(true);assert.equal(await result,'stale');assert.equal(skin,undefined);
});
test('verified ownership and server admin mode may equip valid skins',async()=>{
  let skin:string|undefined;
  assert.equal(await requestLobbySkin({id:'sakura',asset:'asset'},{admin:false,isCurrent:()=>true,verify:async()=>true,apply:value=>{skin=value;}}),'applied');
  assert.equal(skin,'sakura');
  assert.equal(await requestLobbySkin({id:'ice',asset:'admin-test'},{admin:true,isCurrent:()=>true,verify:async()=>false,apply:value=>{skin=value;}}),'applied');assert.equal(skin,'ice');
});
test('pickSkin WebSocket route rejects guests and broadcasts confirmed changes',async()=>{
  const server=await spawnIsolatedServer({ENABLE_ADMIN_GRANT:'1',NO_START_AUG:'1',REPLAY_OFF:'1'});
  let client:WsClient|undefined;
  try{
    client=await WsClient.connect(server.wsUrl);const welcome=await client.waitForMsg('welcome');
    const id=welcome.id;assert.equal(typeof id,'string');
    client.sendRaw({t:'create',name:'Skin test',animal:'bear',mode:'duo',bots:false});
    await client.waitForMsg('lobby');
    client.sendRaw({t:'pickSkin',skin:{id:'sakura',asset:'admin-test'}});
    const denied=await client.waitForMsg('toast');assert.equal(denied.kind,'warn');
    client.sendRaw({t:'adminGrant',fid:'skin-test-fixture'});
    client.sendRaw({t:'pickSkin',skin:{id:'sakura',asset:'admin-test'}});
    const selected=await client.waitForMsg<{t:string;players:Array<{id:string;skin?:string}>}>(message=>message.t==='lobby'&&(message.players as Array<{id:string;skin?:string}>).some(player=>player.id===id&&player.skin==='sakura'));
    assert.equal(selected.players.find(player=>player.id===id)?.skin,'sakura');
    client.sendRaw({t:'pickSkin',skin:null});client.sendRaw({t:'setRoom',patch:{name:'skin-cleared'}});
    const cleared=await client.waitForMsg<{t:string;room:{name:string};players:Array<{id:string;skin?:string}>}>(message=>message.t==='lobby'&&(message.room as {name:string}).name==='skin-cleared');
    assert.equal(cleared.players.find(player=>player.id===id)?.skin,undefined);
  }finally{await client?.close();await server.close();}
});
