import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {spawnIsolatedServer,WsClient} from '../apps/server/test/e2e/harness';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-vietnam-flow-'));let chrome:any,cdp:any,server:any,peer:WsClient|undefined;
const results:Record<string,unknown>={};
const wait=async(expression:string,label:string,timeout=15000)=>{
  const until=Date.now()+timeout;while(Date.now()<until){if(await cdp.evalJs(expression).catch(()=>false))return;await delay(75);}throw new Error('Timed out: '+label);
};
async function press(code:string,key:string){
  await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',code,key});await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',code,key});
}
try{
  server=await spawnIsolatedServer({BIGUPDATE_WAVE1:'1',ENABLE_ADMIN_GRANT:'1',NO_START_AUG:'1',REPLAY_OFF:'1'});
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    localStorage.setItem('bb.name','Flow browser');localStorage.setItem('bb.settings',JSON.stringify({quality:'low',dynamicRes:false,bloom:false,grading:false}));
    window.__flowOutbound=[];
    window.WebSocket=class extends WebSocket{constructor(...args){super(...args);if(String(args[0])!==${JSON.stringify(server.wsUrl)})return;
      window.__flowSocket=this;const nativeSend=this.send.bind(this);this.send=value=>{if(typeof value==='string'){window.__flowOutbound.push(JSON.parse(value));if(window.__flowOutbound.length>300)window.__flowOutbound.shift();}nativeSend(value);};
      this.addEventListener('message',event=>{if(typeof event.data!=='string')return;const message=JSON.parse(event.data);if(message.t==='welcome')window.__flowWelcome=message;if(message.t==='lobby')window.__flowLobby=message;if(message.t==='resumed')window.__flowResumed=message;});
    }};
  `});
  const url='http://127.0.0.1:5187/?admin=1&server='+encodeURIComponent(server.wsUrl);
  await cdp.send('Page.navigate',{url});await wait("Boolean(window.__flowWelcome&&document.body.classList.contains('ready'))",'app ready');
  await cdp.evalJs(`(()=>{document.querySelector('[data-quick]').click();document.querySelector('[data-game-mode="last_stand"]').click();document.querySelector('[data-format="ffa"]').click();document.getElementById('stepNext').click();document.querySelector('[data-none]').click();document.querySelector('[data-map="cam_ranh_sub"]').click();document.getElementById('stepNext').click();})()`);
  await wait('Boolean(window.__flowLobby)','UI create → lobby');
  const lobby=await cdp.evalJs('window.__flowLobby');const browserId=await cdp.evalJs('__flowWelcome.id');
  assert.equal(lobby.room.gameMode,'last_stand');assert.equal(lobby.room.teamFormat,'ffa');assert.deepEqual(lobby.room.mapPool,['cam_ranh_sub']);
  const hostControls=await cdp.evalJs("document.querySelectorAll('[data-lobby-mode]').length");assert.equal(hostControls,4);
  peer=await WsClient.connect(server.wsUrl);const welcome=await peer.waitForMsg('welcome');
  peer.sendRaw({t:'join',code:lobby.code,name:'Flow peer',animal:'cat'});await peer.waitForMsg('lobby');
  await wait(`__flowLobby.players.some(player=>player.id===${JSON.stringify(welcome.id)})`,'second client joined');
  peer.sendRaw({t:'setRoom',patch:{gameMode:'chaos_lab',teamFormat:'duo',mapPool:['cam_ranh_sub']}});await delay(100);
  assert.equal(await cdp.evalJs('__flowLobby.room.gameMode'),'last_stand');results.nonHostRuleChangeRejected=true;
  await cdp.evalJs("document.getElementById('btnLeave').click()");
  await peer.waitForMsg(message=>message.t==='lobby'&&message.host===welcome.id);
  await cdp.evalJs(`__flowSocket.send(JSON.stringify({t:'join',code:${JSON.stringify(lobby.code)},name:'Flow browser',animal:'tiger'}))`);
  await wait(`__flowLobby.players.some(player=>player.id===${JSON.stringify(browserId)})&&__flowLobby.host!==${JSON.stringify(browserId)}`,'rejoin as non-host');
  assert.equal(await cdp.evalJs("[...document.querySelectorAll('[data-lobby-mode],[data-lobby-format],[data-lobby-map]')].every(control=>control.disabled)"),true);
  await press('Space',' ');await wait(`__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)}).ready`,'ready before rule change');
  results.formats=[];
  for(const [gameMode,teamFormat,mapPool,groups,slots] of [
    ['chaos_lab','duo',['cam_ranh_sub'],4,8],['heist_rush','squad',['hoi_an_lantern'],2,8],['last_stand','ffa',['cam_ranh_sub'],8,8],
  ] as const){
    peer.sendRaw({t:'setRoom',patch:{gameMode,teamFormat,mapPool:[...mapPool]}});
    await wait(`__flowLobby.room.gameMode===${JSON.stringify(gameMode)}&&__flowLobby.room.teamFormat===${JSON.stringify(teamFormat)}`,'authoritative mode switch');
    assert.equal(await cdp.evalJs(`__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)}).ready`),false);
    const rendered=await cdp.evalJs("({groups:document.querySelectorAll('#teams4 .tc').length,slots:document.querySelectorAll('#teams4 .slot').length})");
    assert.deepEqual(rendered,{groups,slots});(results.formats as unknown[]).push({gameMode,teamFormat,...rendered});
  }
  results.modeSwitchResetsReady=true;
  await cdp.evalJs(`(()=>{const input=document.querySelector('#lobbyChat input');input.focus();window.__guardBefore=__flowOutbound.filter(message=>['pickAnimal','pickSkin','ready'].includes(message.t)).length;})()`);
  await press('KeyS','s');await press('KeyD','d');
  assert.equal(await cdp.evalJs("__flowOutbound.filter(message=>['pickAnimal','pickSkin','ready'].includes(message.t)).length===window.__guardBefore"),true);
  await cdp.evalJs('document.activeElement.blur()');await press('KeyS','s');
  await wait(`Boolean(__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)})?.skin)`,'server-confirmed skin');
  await press('KeyD','d');await wait(`__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)}).animal!=='tiger'`,'server-confirmed beast');
  await press('Space',' ');await wait(`__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)}).ready`,'Space ready');
  peer.sendRaw({t:'start'});await wait('Boolean(__flowLobby.room.lineupEndsAt&&__gs.lobbyStage?.decor&&__gs.lobbyStage.rows.length===Math.min(8,__flowLobby.players.length))','lineup GLBs and props');
  results.lineup=await cdp.evalJs('({deadline:__flowLobby.room.lineupEndsAt,countdown:Number(document.getElementById("lineupCountdown").textContent),players:__gs.lobbyStage.rows.length,skin:localStorage.getItem("bb.equip")})');
  assert.ok((results.lineup as any).countdown>0&&(results.lineup as any).countdown<=10);
  const skinBefore=await cdp.evalJs(`__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)}).skin??null`);
  await cdp.evalJs("document.querySelector('.bb-lineup-skin:last-child').scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})");
  const touch=await cdp.evalJs("(()=>{const button=document.querySelector('.bb-lineup-skin:last-child'),r=button.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(document.elementFromPoint(x,y)!==button)throw new Error('Touch target obstructed: '+document.elementFromPoint(x,y)?.outerHTML);return {x,y}})()");
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...touch,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait(`(__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)}).skin??null)!==${JSON.stringify(skinBefore)}`,'touch skin server confirmation');results.touchSkin=true;
  await peer.close();peer=undefined;
  await wait(`__flowLobby.host===${JSON.stringify(browserId)}`,'host disconnect transfer');results.hostTransferred=true;
  await wait("Boolean(__gs.latest?.players.length>=8&&__gs.mapDef.id==='cam_ranh_sub'&&!document.getElementById('hud').classList.contains('hidden'))",'lineup → actual match',25000);
  assert.equal(await cdp.evalJs('__gs.lobbyStage===null'),true);results.actualMatch=true;
  await cdp.send('Page.reload',{ignoreCache:true});
  await wait("Boolean(window.__flowResumed&&__gs.latest?.players.length>=8&&!document.getElementById('hud').classList.contains('hidden'))",'reload → resume',25000);
  results.resumed=await cdp.evalJs('({id:__flowResumed.id,map:__gs.mapDef.id,round:__gs.latest.modeState.round,players:__gs.latest.players.length})');
  assert.equal((results.resumed as any).id,browserId);assert.equal((results.resumed as any).map,'cam_ranh_sub');
  assert.deepEqual(cdp.events.filter((event:any)=>event.method==='Runtime.exceptionThrown'),[]);
  console.log('UI create / 2 clients / FFA rules / guarded hotkeys / lineup / host disconnect / match / reload resume: PASS');
}finally{
  fs.mkdirSync('docs/reviews/bigupdate/b5-flow',{recursive:true});fs.writeFileSync('docs/reviews/bigupdate/b5-flow/local-flow.json',JSON.stringify(results,null,2)+'\n');
  cdp?.ws.close();chrome?.proc.kill();await peer?.close();await server?.close();await delay(500);await removeDirRobust(profile);
}
