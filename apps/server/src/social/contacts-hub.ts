import type {FriendsSnapshot,S2C,VoiceIceServer,VoiceSignal} from '@bb/shared';
import {FriendsStore,validFriendWallet} from '../storage/friends-store.js';
export interface ContactSession { id():string; wallet():string|null; room():string|null; send(message:S2C):void }
type Entry={identity:string|null;voiceRoom:string|null;voiceAt:number;voiceCount:number;friendAt:number;friendCount:number};
export function voiceIceServers(raw=process.env.VOICE_ICE_SERVERS):VoiceIceServer[]{
  if(!raw)return [{urls:['stun:stun.l.google.com:19302']}];
  const parsed:unknown=JSON.parse(raw);
  if(!Array.isArray(parsed)||parsed.length>4)throw new Error('Invalid VOICE_ICE_SERVERS');
  return parsed.map(item=>{
    const urls=typeof item?.urls==='string'?[item.urls]:item?.urls;
    if(!Array.isArray(urls)||!urls.length||urls.length>4||urls.some(url=>typeof url!=='string'||url.length>512||!/^turns?:[^\s]+$|^stuns?:[^\s]+$/.test(url)))throw new Error('Invalid ICE URL');
    if((item.username!==undefined&&typeof item.username!=='string')||(item.credential!==undefined&&typeof item.credential!=='string'))throw new Error('Invalid ICE credentials');
    return {urls,...(item.username?{username:item.username}:{}),...(item.credential?{credential:item.credential}:{})};
  });
}
function voiceSignal(raw:unknown):VoiceSignal|null{
  if(!raw||typeof raw!=='object')return null;
  const value=raw as Record<string,unknown>;
  if(('description'in value)===('candidate'in value))return null;
  if(value.description&&typeof value.description==='object'){
    const d=value.description as Record<string,unknown>;
    if((d.type!=='offer'&&d.type!=='answer')||typeof d.sdp!=='string'||d.sdp.length>16384||!/^m=audio /m.test(d.sdp)||/^m=(?!audio )/m.test(d.sdp))return null;
    return {description:{type:d.type,sdp:d.sdp}};
  }
  if(!value.candidate||typeof value.candidate!=='object')return null;
  const c=value.candidate as Record<string,unknown>;
  if(typeof c.candidate!=='string'||c.candidate.length>2048||!(c.sdpMid===null||typeof c.sdpMid==='string'&&c.sdpMid.length<64)||!(c.sdpMLineIndex===null||Number.isInteger(c.sdpMLineIndex)&&Number(c.sdpMLineIndex)>=0&&Number(c.sdpMLineIndex)<16))return null;
  if(c.usernameFragment!==undefined&&c.usernameFragment!==null&&(typeof c.usernameFragment!=='string'||c.usernameFragment.length>256))return null;
  return {candidate:{candidate:c.candidate,sdpMid:c.sdpMid as string|null,sdpMLineIndex:c.sdpMLineIndex as number|null,...(c.usernameFragment===undefined?{}:{usernameFragment:c.usernameFragment as string|null})}};
}
/** Uses trusted session callbacks, never a wallet/from/room supplied in a message. */
export class ContactsHub{
  private sessions=new Map<ContactSession,Entry>();
  constructor(private store=new FriendsStore(),private ice:VoiceIceServer[]=voiceIceServers()){}
  register(session:ContactSession){this.sessions.set(session,{identity:null,voiceRoom:null,voiceAt:0,voiceCount:0,friendAt:0,friendCount:0});if(session.wallet())this.identityChanged(session);}
  unregister(session:ContactSession){const entry=this.sessions.get(session);this.sessions.delete(session);if(entry?.identity)this.publishFriends(entry.identity);if(entry?.voiceRoom)this.publishVoice(entry.voiceRoom);}
  friends(session:ContactSession):FriendsSnapshot{
    const owner=session.wallet();if(!owner)return {friends:[],incoming:[],outgoing:[]};
    const online=new Set([...this.sessions.keys()].map(client=>client.wallet()).filter(Boolean));
    const state=this.store.snapshot(owner);return {...state,friends:state.friends.map(wallet=>({wallet,online:online.has(wallet)}))};
  }
  private publishFriends(wallet:string){
    const related=new Set([wallet,...this.store.snapshot(wallet).friends]);
    for(const client of this.sessions.keys())if(client.wallet()&&related.has(client.wallet()!))client.send({t:'friendsState',wallet:client.wallet(),state:this.friends(client)});
  }
  identityChanged(session:ContactSession){
    const entry=this.sessions.get(session);if(!entry)return;const old=entry.identity;entry.identity=session.wallet();
    if(old&&old!==entry.identity)this.publishFriends(old);
    if(entry.identity)this.publishFriends(entry.identity);else session.send({t:'friendsState',wallet:null,state:{friends:[],incoming:[],outgoing:[]}});
  }
  private voiceState(session:ContactSession){
    const room=this.sessions.get(session)?.voiceRoom??null;
    const peers=room?[...this.sessions].filter(([client,entry])=>client!==session&&entry.voiceRoom===room&&client.room()===room).map(([client])=>client.id()):[];
    session.send({t:'voicePeers',self:session.id(),room,peers,iceServers:room?this.ice:[]});
  }
  private publishVoice(room:string){for(const [client,entry] of this.sessions)if(entry.voiceRoom===room)this.voiceState(client);}
  leaveVoice(session:ContactSession,notify=true){const entry=this.sessions.get(session);if(!entry?.voiceRoom)return;const room=entry.voiceRoom;entry.voiceRoom=null;if(notify)this.voiceState(session);this.publishVoice(room);}
  reconcile(){for(const [client,entry] of this.sessions)if(entry.voiceRoom&&client.room()!==entry.voiceRoom)this.leaveVoice(client);}
  handle(session:ContactSession,raw:unknown):boolean{
    if(!raw||typeof raw!=='object')return false;const m=raw as Record<string,unknown>;
    if(!['friendsGet','friendRequest','friendAccept','friendRemove','voiceJoin','voiceSignal'].includes(String(m.t)))return false;
    const entry=this.sessions.get(session);if(!entry)return true;
    const fail=(code:string)=>session.send({t:'error',code,msg:code==='FRIEND_AUTH_REQUIRED'?'Hãy kết nối ví (SIWS) trước':'Không hợp lệ'});
    const now=Date.now();
    if(String(m.t).startsWith('voice')){
      if(now-entry.voiceAt>1000){entry.voiceAt=now;entry.voiceCount=0;}if(++entry.voiceCount>80)return true;
      if(m.t==='voiceJoin'){
        if(typeof m.on!=='boolean'){fail('VOICE_INVALID');return true;}
        if(!m.on){this.leaveVoice(session,false);return true;}
        const room=session.room();if(!room){fail('VOICE_ROOM_REQUIRED');return true;}
        if(entry.voiceRoom&&entry.voiceRoom!==room)this.leaveVoice(session);entry.voiceRoom=room;this.publishVoice(room);return true;
      }
      const room=session.room(),signal=voiceSignal(m.signal);
      const target=[...this.sessions.keys()].find(client=>client!==session&&client.id()===m.to&&this.sessions.get(client)?.voiceRoom===room&&client.room()===room);
      if(!room||entry.voiceRoom!==room||!signal||!target){fail('VOICE_INVALID');return true;}
      target.send({t:'voiceSignal',from:session.id(),signal});return true;
    }
    const owner=session.wallet();if(!owner){fail('FRIEND_AUTH_REQUIRED');return true;}
    if(m.t==='friendsGet'){session.send({t:'friendsState',wallet:owner,state:this.friends(session)});return true;}
    if(now-entry.friendAt>60000){entry.friendAt=now;entry.friendCount=0;}if(++entry.friendCount>12){fail('FRIEND_RATE_LIMITED');return true;}
    if(!validFriendWallet(m.wallet)){fail('FRIEND_INVALID');return true;}
    const ok=m.t==='friendRequest'?this.store.request(owner,m.wallet):m.t==='friendAccept'?this.store.accept(owner,m.wallet):this.store.remove(owner,m.wallet);
    if(!ok)fail('FRIEND_INVALID');this.publishFriends(owner);this.publishFriends(m.wallet);return true;
  }
}
