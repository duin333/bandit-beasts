import assert from 'node:assert/strict';
import {spawnIsolatedServer,connectWithSiws,WsClient} from './e2e/harness';
const server=await spawnIsolatedServer({NO_START_AUG:'1',REPLAY_OFF:'1',VOICE_ICE_SERVERS:'[]'});
const clients:WsClient[]=[];
try{
  const a=await connectWithSiws(server.wsUrl),b=await connectWithSiws(server.wsUrl);clients.push(a.client,b.client);
  a.client.sendRaw({t:'friendRequest',wallet:b.pubkey});
  await b.client.waitForMsg(message=>message.t==='friendsState'&&(message.state as {incoming:string[]}).incoming.includes(a.pubkey));
  b.client.sendRaw({t:'friendAccept',wallet:a.pubkey});
  const accepted=await a.client.waitForMsg(message=>message.t==='friendsState'&&(message.state as {friends:{wallet:string;online:boolean}[]}).friends.some(friend=>friend.wallet===b.pubkey&&friend.online));
  assert.equal((accepted.state as {friends:unknown[]}).friends.length,1);
  a.client.sendRaw({t:'create',name:'Voice A',animal:'bear',mode:'duo',bots:false});const lobby=await a.client.waitForMsg('lobby');
  b.client.sendRaw({t:'join',code:lobby.code,name:'Voice B',animal:'cat'});await b.client.waitForMsg('lobby');
  a.client.sendRaw({t:'voiceJoin',on:true});b.client.sendRaw({t:'voiceJoin',on:true});
  const peers=await a.client.waitForMsg(message=>message.t==='voicePeers'&&(message.peers as string[]).length===1);
  const signal={description:{type:'offer',sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'}};
  a.client.sendRaw({t:'voiceSignal',to:(peers.peers as string[])[0],from:'spoof',signal});
  const received=await b.client.waitForMsg('voiceSignal');assert.notEqual(received.from,'spoof');assert.deepEqual(received.signal,signal);
  b.client.sendRaw({t:'leaveRoom'});await a.client.waitForMsg(message=>message.t==='voicePeers'&&(message.peers as string[]).length===0);
  b.client.sendRaw({t:'siwsLogout'});await a.client.waitForMsg(message=>message.t==='friendsState'&&(message.state as {friends:{wallet:string;online:boolean}[]}).friends.some(friend=>friend.wallet===b.pubkey&&!friend.online));
  b.client.sendRaw({t:'friendRequest',wallet:a.pubkey});const rejected=await b.client.waitForMsg('error');assert.equal(rejected.code,'FRIEND_AUTH_REQUIRED');
  console.log('Signed-wallet request/consent/presence/logout + room voice relay/leave: PASS');
}finally{await Promise.all(clients.map(client=>client.close()));await server.close();}
