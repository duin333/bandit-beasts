import assert from 'node:assert/strict';import {test} from 'node:test';import type {C2S} from '@bb/shared';import {RoomVoice} from '../../web/src/services/room-voice';
test('cancel while permission is pending stops a late microphone stream without joining voice',async()=>{
  let resolve!:(stream:MediaStream)=>void,stops=0;const messages:C2S[]=[];
  const voice=new RoomVoice(message=>messages.push(message),()=>{},()=>{},()=>true,()=>new Promise(done=>{resolve=done;}));
  const pending=voice.start();assert.equal(voice.pending,true);voice.stop();
  resolve({getTracks:()=>[{stop:()=>stops++}]} as unknown as MediaStream);await pending;
  assert.equal(stops,1);assert.equal(voice.active,false);assert.equal(messages.some(message=>message.t==='voiceJoin'&&message.on),false);
});
test('outside a room or denied permission never starts signaling',async()=>{
  const messages:C2S[]=[],errors:string[]=[];let acquired=0;
  const voice=new RoomVoice(message=>messages.push(message),()=>{},message=>errors.push(message),()=>false,async()=>{acquired++;throw new Error('denied');});
  await voice.start();assert.equal(acquired,0);assert.equal(messages.length,0);assert.equal(errors.length,1);
  const denied=new RoomVoice(message=>messages.push(message),()=>{},message=>errors.push(message),()=>true,async()=>{throw new Error('denied');});
  await denied.start();assert.equal(denied.active,false);assert.equal(denied.pending,false);assert.equal(messages.length,0);
});
