import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {spawnIsolatedServer,WsClient} from '../apps/server/test/e2e/harness';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
import WebSocket,{WebSocketServer} from 'ws';
import {VIETNAM_IDS,VIETNAM_MAPS} from '../packages/shared/src/maps/vietnam-development';
import {GAME_MODES,type GameModeId,type VietnamMapId} from '@bb/shared';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-vietnam-flow-'));let chrome:any,cdp:any,server:any,peer:WsClient|undefined;
const map=process.argv.find(arg=>arg.startsWith('--map='))?.slice(6)??'cam_ranh_sub';
if(!(VIETNAM_IDS as string[]).includes(map))throw new Error('Unknown Vietnam map');
const gameMode=(process.argv.find(arg=>arg.startsWith('--mode='))?.slice(7)??VIETNAM_MAPS[map as VietnamMapId].modes![0]) as GameModeId;
if(!VIETNAM_MAPS[map as VietnamMapId].modes!.includes(gameMode))throw new Error('Unsupported mode/map pair');
const format=gameMode==='last_stand'?'ffa':GAME_MODES[gameMode].defaultFormat;
const latency=Number(process.argv.find(arg=>arg.startsWith('--delay-ms='))?.slice(11)??0);
if(!Number.isFinite(latency)||latency<0||latency>500)throw new Error('Invalid delay');
const jitter=Number(process.argv.find(arg=>arg.startsWith('--jitter-ms='))?.slice(12)??0);
if(!Number.isFinite(jitter)||jitter<0||jitter>latency)throw new Error('Jitter must be0..one-way delay');
const deliveryTimes=new WeakMap<WebSocket,number>(),networkSamples:number[]=[];let messageSequence=0;
let relay:WebSocketServer|undefined;const relaySockets=new Set<WebSocket>(),relayTimers=new Set<ReturnType<typeof setTimeout>>();
const results:Record<string,unknown>={map,gameMode,oneWayDelayMs:latency,jitterMs:jitter};
const wait=async(expression:string,label:string,timeout=15000)=>{
  const until=Date.now()+timeout;while(Date.now()<until){if(await cdp.evalJs(expression).catch(()=>false))return;await delay(75);}throw new Error('Timed out: '+label);
};
async function press(code:string,key:string){
  await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',code,key});await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',code,key});
}
try{
  server=await spawnIsolatedServer({BIGUPDATE_WAVE1:'1',ENABLE_ADMIN_GRANT:'1',NO_START_AUG:'1',REPLAY_OFF:'1'});
  let browserWsUrl=server.wsUrl;
  if(latency){
    relay=new WebSocketServer({host:'127.0.0.1',port:0});await new Promise<void>(resolve=>relay!.once('listening',resolve));
    browserWsUrl='ws://127.0.0.1:'+(relay.address() as {port:number}).port;
    relay.on('connection',client=>{
      const upstream=new WebSocket(server.wsUrl);relaySockets.add(client);relaySockets.add(upstream);
      const queues=new WeakMap<WebSocket,{items:{at:number;sent:number;data:WebSocket.RawData;binary:boolean}[];pending:boolean}>();
      const send=(target:WebSocket,data:WebSocket.RawData,binary:boolean)=>{
        const sent=Date.now(),at=Math.max(sent+latency+((messageSequence++%3)-1)*jitter,deliveryTimes.get(target)??0);deliveryTimes.set(target,at);
        let queue=queues.get(target);if(!queue){queue={items:[],pending:false};queues.set(target,queue);}queue.items.push({at,sent,data,binary});
        const drain=()=>{if(queue!.pending||!queue!.items.length)return;queue!.pending=true;const timer=setTimeout(()=>{relayTimers.delete(timer);queue!.pending=false;while(queue!.items.length&&queue!.items[0].at<=Date.now()){const next=queue!.items.shift()!;if(target.readyState===WebSocket.OPEN){if(networkSamples.length<10000)networkSamples.push(Date.now()-next.sent);target.send(next.data,{binary:next.binary});}}drain();},Math.max(0,queue!.items[0].at-Date.now()));relayTimers.add(timer);};drain();
      };
      client.on('message',(data,binary)=>{if(upstream.readyState===WebSocket.OPEN)send(upstream,data,binary);else upstream.once('open',()=>send(upstream,data,binary));});
      upstream.on('message',(data,binary)=>send(client,data,binary));
      for(const socket of [client,upstream]){socket.on('error',()=>{});socket.on('close',()=>{relaySockets.delete(socket);const other=socket===client?upstream:client;if(other.readyState===WebSocket.OPEN)other.close();});}
    });
  }
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    localStorage.setItem('bb.name','Flow browser');localStorage.setItem('bb.settings',JSON.stringify({quality:'low',dynamicRes:false,bloom:false,grading:false}));
    window.__flowOutbound=[];
    window.WebSocket=class extends WebSocket{constructor(...args){super(...args);if(String(args[0])!==${JSON.stringify(browserWsUrl)})return;
      window.__flowSocket=this;const nativeSend=this.send.bind(this);this.send=value=>{if(typeof value==='string'){window.__flowOutbound.push(JSON.parse(value));if(window.__flowOutbound.length>300)window.__flowOutbound.shift();}nativeSend(value);};
      this.addEventListener('message',event=>{if(typeof event.data!=='string')return;const message=JSON.parse(event.data);if(message.t==='welcome')window.__flowWelcome=message;if(message.t==='lobby')window.__flowLobby=message;if(message.t==='resumed')window.__flowResumed=message;if(message.t==='left')window.__flowLeft=true;});
    }};
  `});
  const url='http://127.0.0.1:5187/?admin=1&server='+encodeURIComponent(browserWsUrl);
  await cdp.send('Page.navigate',{url});await wait("Boolean(window.__flowWelcome&&document.body.classList.contains('ready'))",'app ready');
  await cdp.evalJs(`(()=>{
    document.querySelector('[data-go="shopScr"]').click();document.querySelector('#shopTabs [data-tab="trail"]').click();
    for(const [slot,id] of [['body_hand','bubbles'],['footprint','leaves'],['head','stars']]){document.querySelector('[data-fxslot="'+slot+'"]').click();document.querySelector('[data-use="fx:'+id+'"]').click();}
    document.querySelector('#shopTabs [data-tab="skin"]').click();document.querySelector('[data-equip]').click();
    document.querySelector('[data-bottom-audio]').click();document.querySelector('[data-bottom-audio]').click();
    document.getElementById('hubBeastBtn').click();
    document.querySelector('[data-favorite]').click();
    document.querySelector('[data-pin-animal]').click();
  })()`);
  await wait('Boolean(__gs.room?.view.model&&__gs.roomCentered)','locker GLB ready');
  const yawBefore=await cdp.evalJs('__gs.room.yaw');
  await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x:640,y:330,button:'left',clickCount:1});
  await cdp.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:720,y:330,button:'left',buttons:1});
  await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:720,y:330,button:'left',clickCount:1});
  assert.ok(Math.abs(await cdp.evalJs('__gs.room.yaw')-yawBefore)>.5,'mouse drag rotates locker');
  const mouseYaw=await cdp.evalJs('__gs.room.yaw');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:640,y:330,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:700,y:330,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(Math.abs(await cdp.evalJs('__gs.room.yaw')-mouseYaw)>.3,'touch drag rotates locker');
  results.locker=await cdp.evalJs(`({favorite:JSON.parse(localStorage.getItem('bb.favoriteAnimals')).length>0,pinned:localStorage.getItem('bb.pinnedAnimal'),pinnedFirst:document.querySelector('#profileBody .beast-grid [data-animal]').dataset.animal===localStorage.getItem('bb.pinnedAnimal'),skin:localStorage.getItem('bb.equip'),fxSlots:JSON.parse(localStorage.getItem('bb.fxSlots')),centered:__gs.roomCentered})`);
  assert.equal((results.locker as any).pinnedFirst,true);
  assert.deepEqual((results.locker as any).fxSlots,{body_hand:'bubbles',footprint:'leaves',head:'stars'});
  await cdp.evalJs("import('/src/ui/ui.ts').then(ui=>ui.go('title'))");
  results.wizardNavigation=await cdp.evalJs(`(()=>{
    document.querySelector('[data-quick]').click();document.querySelector('[data-game-mode="${gameMode}"]').click();document.querySelector('[data-format="${format}"]').click();document.getElementById('stepNext').click();
    document.querySelector('[data-none]').click();document.querySelector('[data-map="${map}"]').click();document.querySelector('#play [data-back]').click();document.getElementById('stepNext').click();
    const preserved=[...document.querySelectorAll('[data-map][aria-pressed="true"]')].map(button=>button.dataset.map);
    document.querySelector('[data-cancel]').click();return {preserved,cancelled:!document.getElementById('title').classList.contains('hidden')};
  })()`);
  assert.deepEqual((results.wizardNavigation as any).preserved,[map]);assert.equal((results.wizardNavigation as any).cancelled,true);
  await cdp.evalJs("document.querySelector('[data-quick]').click();document.getElementById('stepNext').click();document.querySelector('[data-find]').click()");
  await wait('Boolean(window.__flowLobby)','Find Lobby → server room');
  const found=await cdp.evalJs('__flowLobby');assert.equal(found.room.gameMode,gameMode);assert.equal(found.room.teamFormat,format);assert.deepEqual(found.room.mapPool,[map]);results.findLobby=true;
  await cdp.evalJs("window.__flowLeft=false;document.getElementById('btnLeave').click()");await wait('window.__flowLeft===true','leave acknowledged before creating another room');await cdp.evalJs('window.__flowLobby=null');
  await cdp.evalJs(`(()=>{document.querySelector('[data-quick]').click();document.querySelector('[data-game-mode="${gameMode}"]').click();document.querySelector('[data-format="${format}"]').click();document.getElementById('stepNext').click();document.querySelector('[data-none]').click();document.querySelector('[data-map="${map}"]').click();document.getElementById('stepNext').click();})()`);
  await wait('Boolean(window.__flowLobby)','UI create → lobby');
  const browserId=await cdp.evalJs('__flowWelcome.id');
  await wait(`__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)})?.skin===${JSON.stringify((results.locker as any).skin)}`,'server-confirmed initial skin after create');
  const lobby=await cdp.evalJs('window.__flowLobby');
  assert.equal(lobby.room.gameMode,gameMode);assert.equal(lobby.room.teamFormat,format);assert.deepEqual(lobby.room.mapPool,[map]);
  const initialPlayer=lobby.players.find((player:any)=>player.id===browserId);
  assert.equal(initialPlayer.skin,(results.locker as any).skin);assert.deepEqual(initialPlayer.fxSlots,(results.locker as any).fxSlots);
  const hostControls=await cdp.evalJs("document.querySelectorAll('[data-lobby-mode]').length");assert.equal(hostControls,4);
  peer=await WsClient.connect(server.wsUrl);const welcome=await peer.waitForMsg('welcome');
  peer.sendRaw({t:'join',code:lobby.code,name:'Flow peer',animal:'cat'});await peer.waitForMsg('lobby');
  await wait(`__flowLobby.players.some(player=>player.id===${JSON.stringify(welcome.id)})`,'second client joined');
  peer.sendRaw({t:'setRoom',patch:{gameMode:'chaos_lab',teamFormat:'duo',mapPool:['cam_ranh_sub']}});await delay(100);
  assert.equal(await cdp.evalJs('__flowLobby.room.gameMode'),gameMode);results.nonHostRuleChangeRejected=true;
  await cdp.evalJs("document.getElementById('btnLeave').click()");
  await peer.waitForMsg(message=>message.t==='lobby'&&message.host===welcome.id);
  await cdp.evalJs(`(async()=>{document.getElementById('hubBeastBtn').click();document.querySelector('#profileBody [data-animal="tiger"]').click();const ui=await import('/src/ui/ui.ts');ui.prefillCode(${JSON.stringify(lobby.code)});document.getElementById('fJoin').click();})()`);
  await wait("Boolean(document.getElementById('mOk'))",'code-join password prompt');
  await cdp.evalJs("document.getElementById('mOk').click()");
  await wait(`__flowLobby.players.some(player=>player.id===${JSON.stringify(browserId)})&&__flowLobby.host!==${JSON.stringify(browserId)}`,'rejoin as non-host');
  assert.equal(await cdp.evalJs("[...document.querySelectorAll('[data-lobby-mode],[data-lobby-format],[data-lobby-map]')].every(control=>control.disabled)"),true);
  await press('Space',' ');await wait(`__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)}).ready`,'ready before rule change');
  results.formats=[];
  for(const [loopMode,teamFormat,mapPool,groups,slots] of [
    ['chaos_lab','duo',['cam_ranh_sub'],4,8],['heist_rush','squad',['hoi_an_lantern'],2,8],[gameMode,format,[map],format==='ffa'?8:format==='squad'?2:4,8],
  ] as const){
    peer.sendRaw({t:'setRoom',patch:{gameMode:loopMode,teamFormat,mapPool:[...mapPool]}});
    await wait(`__flowLobby.room.gameMode===${JSON.stringify(loopMode)}&&__flowLobby.room.teamFormat===${JSON.stringify(teamFormat)}`,'authoritative mode switch');
    assert.equal(await cdp.evalJs(`__flowLobby.players.find(player=>player.id===${JSON.stringify(browserId)}).ready`),false);
    const rendered=await cdp.evalJs("({groups:document.querySelectorAll('#teams4 .tc').length,slots:document.querySelectorAll('#teams4 .slot').length})");
    assert.deepEqual(rendered,{groups,slots});(results.formats as unknown[]).push({gameMode:loopMode,teamFormat,...rendered});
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
  await wait(`Boolean(__gs.latest?.players.length>=8&&__gs.mapDef.id==='${map}'&&!document.getElementById('hud').classList.contains('hidden'))`,'lineup → actual match',25000);
  assert.equal(await cdp.evalJs('__gs.lobbyStage===null'),true);results.actualMatch=true;
  const matchLoadout=await cdp.evalJs(`(()=>{const player=__gs.latest.players.find(player=>player.id===${JSON.stringify(browserId)});return {skin:player.skin??null,fxSlots:player.fxSlots,favorite:JSON.parse(localStorage.getItem('bb.favoriteAnimals')).length>0}})()`);
  assert.deepEqual(matchLoadout.fxSlots,(results.locker as any).fxSlots);assert.equal(matchLoadout.favorite,true);results.matchLoadout=matchLoadout;
  results.mechanicTransforms=await cdp.evalJs(`(async()=>{let checked=0,maxError=0;for(let frame=0;frame<30;frame++){await new Promise(resolve=>requestAnimationFrame(resolve));const gs=__gs;for(const state of gs.arenaStates){if(state.kind==='floating_boats'){const def=gs.mapDef.mechanics.find(def=>def.id===state.id);def.moverIndices.forEach((index,slot)=>{maxError=Math.max(maxError,gs.moverViews[index].obj.position.distanceTo({x:state.positions[slot][0],y:state.positions[slot][1],z:state.positions[slot][2]}));checked++;});}if(state.kind==='tide_submerge'&&gs.water){maxError=Math.max(maxError,Math.abs(gs.water.position.y-state.waterY));checked++;}}}return {checked,maxError};})()`);
  assert.ok((results.mechanicTransforms as any).maxError<.0001);
  if(map==='fansipan_peak'){
    await wait("__gs.arenaStates.some(state=>state.kind==='ice_cycle'&&state.phase==='active')",'active ice snapshot',25000);
    results.ice=await cdp.evalJs("(()=>{const state=__gs.arenaStates.find(state=>state.kind==='ice_cycle');return {round:state.round,tick:state.tick,phase:state.phase,visible:__gs.arenaMarkers.get(state.id).some(marker=>marker.visible)}})()");
    assert.equal((results.ice as any).visible,true);
  }
  await cdp.send('Page.reload',{ignoreCache:true});
  await wait("Boolean(window.__flowResumed&&__gs.latest?.players.length>=8&&!document.getElementById('hud').classList.contains('hidden'))",'reload → resume',25000);
  results.resumed=await cdp.evalJs('({id:__flowResumed.id,map:__gs.mapDef.id,round:__gs.latest.modeState.round,players:__gs.latest.players.length})');
  assert.equal((results.resumed as any).id,browserId);assert.equal((results.resumed as any).map,map);
  assert.deepEqual(cdp.events.filter((event:any)=>event.method==='Runtime.exceptionThrown'),[]);
  if(networkSamples.length){const sorted=[...networkSamples].sort((a,b)=>a-b);results.networkDelivery={messages:sorted.length,minMs:sorted[0],medianMs:sorted[Math.floor(sorted.length*.5)],p95ms:sorted[Math.floor(sorted.length*.95)],maxMs:sorted.at(-1),scope:'Per-direction relay delays measured at delivery, ordered like TCP; not an Internet route guarantee'};}
  results.status='passed';
  console.log('UI create / 2 clients / FFA rules / guarded hotkeys / lineup / host disconnect / match / reload resume: PASS');
}catch(error){results.status='failed';results.error=String(error);
  results.diagnostic=await cdp?.evalJs(`({ready:document.body.className,resumed:window.__flowResumed??null,map:window.__gs?.mapDef?.id,players:window.__gs?.latest?.players?.length,hudHidden:document.getElementById('hud')?.classList.contains('hidden'),socketState:window.__flowSocket?.readyState,body:document.body.innerText.slice(-1200),exceptions:[]})`).catch(()=>({unresponsive:true}));
  results.runtimeErrors=cdp?.events.filter((event:any)=>event.method==='Runtime.exceptionThrown').slice(-3);results.serverErrors=server?.stderr().slice(-1500);throw error;
}finally{
  fs.mkdirSync('docs/reviews/bigupdate/b5-flow',{recursive:true});fs.writeFileSync('docs/reviews/bigupdate/b5-flow/'+(latency||map!=='cam_ranh_sub'?map+'-'+gameMode+'-delay-'+latency:'local-flow')+(jitter?'-jitter-'+jitter:'')+'.json',JSON.stringify(results,null,2)+'\n');
  cdp?.ws.close();chrome?.proc.kill();await peer?.close();for(const timer of relayTimers)clearTimeout(timer);for(const socket of relaySockets)socket.terminate();if(relay)await new Promise<void>(resolve=>relay!.close(()=>resolve()));await server?.close();await delay(500);await removeDirRobust(profile);
}
