import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {VIETNAM_MAPS,GAME_MODES,type GameModeId} from '@bb/shared';
import {spawnIsolatedServer,WsClient} from '../apps/server/test/e2e/harness';
import {findChrome,launchChrome,connectCdp,removeDirRobust,startStaticServer} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-final-flow-')),results:any[]=[];
const ids=process.argv.find(arg=>arg.startsWith('--maps='))?.slice(7).split(',');
let chrome:any,cdp:any,server:any,web:any,peer:WsClient|undefined;
const output='docs/reviews/bigupdate/b5/final-flow'+(ids?'-'+ids.join('-'):'')+'.json';
const wait=async(expression:string,label:string,seconds=25)=>{const until=Date.now()+seconds*1000;while(Date.now()<until){if(await cdp.evalJs(expression).catch(()=>false))return;await delay(80);}throw new Error('Timed out: '+label);};
async function voteAndStart(code:string,map:string){
  const host=await cdp.evalJs("!document.getElementById('btnStart').classList.contains('hidden')");
  if(host){peer!.sendRaw({t:'ready',on:true});await wait("!document.getElementById('btnStart').disabled",'peer ready');await cdp.evalJs("document.getElementById('btnStart').click()");}
  else{await cdp.evalJs("document.getElementById('btnReady').click()");await delay(150);peer!.sendRaw({t:'startMapVote'});}
  await wait(`Boolean(document.querySelector('[data-mv="${map}"]'))`,'native map vote');
  const options=await cdp.evalJs("[...document.querySelectorAll('.mv-card[data-mv]')].map(button=>button.dataset.mv)");assert.deepEqual(options,[map]);
  peer!.sendRaw({t:'voteMap',map});await cdp.evalJs(`document.querySelector('[data-mv="${map}"]').click()`);
  await wait('Boolean(__b5Lobby?.room.lineupEndsAt&&__gs.lobbyStage?.rows.length===2)','native lineup');
  await server.control({op:'begin',code}); // advance the existing 10s lineup timer after observing it
  await wait(`Boolean(__gs.latest?.players.length===8&&__gs.mapDef.id==='${map}'&&!document.getElementById('hud').classList.contains('hidden'))`,'actual match');
}
try{
  server=await spawnIsolatedServer({BIGUPDATE_VIETNAM:'1',NO_START_AUG:'1',REPLAY_OFF:'1'},new URL('../apps/server/test/e2e/b5-controlled-server.ts',import.meta.url));
  web=await startStaticServer(path.resolve('apps/web/dist'));
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('bb.name','B5 browser');localStorage.setItem('bb.settings',JSON.stringify({quality:'low',dynamicRes:false,bloom:false,grading:false}));window.__b5Lobby=null;window.__b5Resumed=null;window.__b5Ends=0;window.__b5Rematches=0;window.WebSocket=class extends WebSocket{constructor(...args){super(...args);this.addEventListener('message',event=>{if(typeof event.data!=='string')return;const m=JSON.parse(event.data);if(m.t==='lobby')window.__b5Lobby=m;if(m.t==='end'){window.__b5End=m;__b5Ends++;}if(m.t==='nextMatch')__b5Rematches++;if(m.t==='resumed')window.__b5Resumed=m;});}};`});
  await cdp.send('Page.navigate',{url:`http://127.0.0.1:${web.port}/?server=`+encodeURIComponent(server.wsUrl)});await wait("Boolean(window.__gs&&document.body.classList.contains('ready'))",'application');
  const pairs=Object.values(VIETNAM_MAPS).filter(map=>!ids||ids.includes(map.id)).flatMap(map=>map.modes!.map(mode=>({map,mode})));
  for(const [index,{map,mode}] of pairs.entries()){
    const format=mode==='last_stand'?(index%2?'duo':'ffa'):mode==='heist_rush'?(index%2?'duo':'squad'):GAME_MODES[mode].defaultFormat;
    const result:any={map:map.id,mode,format,status:'running'};results.push(result);
    await cdp.evalJs(`(()=>{window.__b5Lobby=null;window.__b5End=null;document.querySelector('[data-quick]').click();document.querySelector('[data-game-mode="${mode}"]').click();document.querySelector('[data-format="${format}"]').click();document.getElementById('stepNext').click();document.querySelector('[data-none]').click();document.querySelector('[data-map="${map.id}"]').click();document.getElementById('stepNext').click();})()`);
    await wait('Boolean(__b5Lobby)','create');const lobby=await cdp.evalJs('__b5Lobby');assert.equal(lobby.room.gameMode,mode);assert.equal(lobby.room.teamFormat,format);assert.deepEqual(lobby.room.mapPool,[map.id]);result.code=lobby.code;
    peer=await WsClient.connect(server.wsUrl);await peer.waitForMsg('welcome');peer.sendRaw({t:'join',code:lobby.code,name:'B5 peer',animal:'cat',gameMode:mode,teamFormat:format,mapPool:[map.id]});await peer.waitForMsg('lobby');
    await wait('__b5Lobby.players.length===2','peer join');await voteAndStart(lobby.code,map.id);result.firstMatch=true;
    await cdp.evalJs('window.__b5Resumed=null');await cdp.send('Page.reload',{ignoreCache:true});await wait(`Boolean(__b5Resumed&&__gs.latest?.players.length===8&&__gs.mapDef.id==='${map.id}')`,'reload resume');result.resume=true;const expectedHost=(await server.control({op:'inspect',code:lobby.code})).host;
    await server.control({op:'finish',code:lobby.code});
    await wait("Boolean(__b5End&&!document.getElementById('end').classList.contains('hidden')&&document.getElementById('endBanks').children.length)",'authoritative result');
    result.result=await cdp.evalJs('({winner:__b5End.winner,scores:__b5End.banks,seed:document.getElementById("endSeed").textContent,rematch:__b5Rematches})');
    assert.equal(result.result.scores.length,format==='ffa'?8:format==='squad'?2:4);
    assert.ok(result.result.seed.length>0,'seed verification must render');
    await wait("!document.getElementById('mapVote').classList.contains('hidden')",'automatic rematch countdown');
    const shot=await cdp.send('Page.captureScreenshot',{format:'png'});fs.mkdirSync('docs/reviews/bigupdate/b5/results',{recursive:true});fs.writeFileSync(`docs/reviews/bigupdate/b5/results/${map.id}-${mode}.png`,Buffer.from(shot.data,'base64'));
    await wait(`__b5Rematches>${result.result.rematch}&&!document.getElementById('lobby').classList.contains('hidden')&&__b5Lobby?.players.length===2`,'real 8s rematch timer');
    const next=await cdp.evalJs('__b5Lobby');assert.equal(next.code,lobby.code);assert.equal(next.host,expectedHost);assert.equal(next.room.gameMode,mode);assert.equal(next.room.teamFormat,format);assert.deepEqual(next.room.mapPool,[map.id]);
    await voteAndStart(lobby.code,map.id);result.rematch=true;
    await cdp.evalJs("document.getElementById('btnLeave').click()");await wait("!document.getElementById('title').classList.contains('hidden')",'leave');await peer.close();peer=undefined;
    assert.deepEqual(cdp.events.filter((event:any)=>event.method==='Runtime.exceptionThrown'),[]);result.status='passed';console.log('PASS full flow',map.id,mode,format);
    fs.writeFileSync(output,JSON.stringify({scope:'Native browser create/vote/lineup/match/reload/result/real8s rematch/vote/match. Server objectives and lineup clock advanced by test-only IPC, no synthetic S2C end or production debug route.',results},null,2)+'\n');
  }
}catch(error){fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify({error:String(error),results,diagnostic:await cdp?.evalJs('({screen:document.body.innerText.slice(-1200),lobby:window.__b5Lobby,end:window.__b5End,map:window.__gs?.mapDef?.id})').catch(()=>null),server:server?.stderr()},null,2)+'\n');throw error;}
finally{cdp?.ws.close();chrome?.proc.kill();await peer?.close();await server?.close();if(web)await new Promise<void>(resolve=>web.server.close(()=>resolve()));await delay(500);await removeDirRobust(profile);}
