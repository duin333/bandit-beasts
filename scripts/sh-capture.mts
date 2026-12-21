import {PRESETS} from '../apps/web/src/state/settings.ts';
const quality = process.argv.includes('--high') ? 'high':'low';
const graphics = {quality,...PRESETS[quality],dynamicRes:false,reduceMotion:process.argv.includes('--reduced')};
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { PNG } from 'pngjs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { ANIMALS, SKINS, GAME_MODES, MAP_IDS, MAPS, mapsForGameMode, matchTeamCapacities, VIETNAM_IDS, type GameModeId } from '@bb/shared';
import { spawnIsolatedServer, WsClient } from '../apps/server/test/e2e/harness';
import { findChrome, launchChrome, connectCdp, removeDirRobust, startStaticServer } from './render-map-thumbs.mjs';

const selected = process.argv.find(arg => arg.startsWith('--maps='))?.slice(7).split(',');
const selectedModes = process.argv.find(arg => arg.startsWith('--modes='))?.slice(8).split(',');
const renderer = process.argv.find(arg => arg.startsWith('--renderer='))?.slice(11);
const captureScreenshots = !process.argv.includes('--no-screenshots');
const maps = [...VIETNAM_IDS, ...MAP_IDS].filter(id => !selected || selected.includes(id));
const pairs = maps.flatMap(map => (MAPS[map].modes ?? ['classic'] as const).filter(mode => !selectedModes || selectedModes.includes(mode)).map(mode => ({ map, mode })));
assert.ok(pairs.length, 'At least one known map is required');
const output = process.argv.find(arg => arg.startsWith('--out-dir='))?.slice(10) ?? 'docs/review/SH14/manual';
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-gameplay-flow-'));
const results: Record<string, unknown>[] = [];
let chrome: any, cdp: any, web: any, server: Awaited<ReturnType<typeof spawnIsolatedServer>> | undefined, peer: WsClient | undefined;

async function wait(expression: string, label: string, timeout = 25000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (await cdp.evalJs(expression).catch(() => false)) return;
    await delay(100);
  }
  throw new Error('Timed out: ' + label);
}

const click = (selector: string) => cdp.evalJs(`document.querySelector(${JSON.stringify(selector)}).click()`);
const visible = (id: string) => `!document.getElementById('${id}').classList.contains('hidden')`;

async function capture(name: string) {
  if (!captureScreenshots) return;
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(output, name + '.png'), Buffer.from(shot.data, 'base64'));
}

async function selectMode(mode: GameModeId) {
  await click('[data-quick]');
  await click(`[data-game-mode="${mode}"]`);
  await click('#stepNext');
}

async function checkStudio(id: string) {
  await wait("document.getElementById('" + id + "').offsetWidth > 0", id);
  await click('#'+id);
  await wait("document.getElementById('creator-panel').open", 'open Studio via '+id);
  await capture('studio-'+id);
  await click('[data-creator-close]');
  await wait("!document.getElementById('creator-panel').open", 'close Studio');
}

async function enterVote(withPeer: boolean) {
  if (withPeer) {
    peer!.sendRaw({ t: 'ready', on: true });
    await wait("!document.getElementById('btnStart').disabled", 'peer ready');
  }
  await click('#btnStart');
  await wait('Boolean(__flowLobby.room.lineupEndsAt && document.querySelector("[data-lineup-pick]"))', 'lineup');
  if (process.argv.includes('--lobby')) { await delay(500); await capture('lineup'); await checkStudio('lineupStudio'); }
  if (withPeer) peer!.sendRaw({ t: 'ready', on: true });
  await click('[data-lineup-pick]');
  await wait(visible('mapVoteScr'), 'map vote after lineup');
}

async function voteAndPlay(map: string, mode: GameModeId, playerCount: number) {
  const options = await cdp.evalJs("[...document.querySelectorAll('.mv-card')].map(button => button.dataset.mv)");
  assert.deepEqual(options, mapsForGameMode(mode));
  peer!.sendRaw({ t: 'voteMap', map });
  await click(`.mv-card[data-mv="${map}"]`);
  await wait(`Boolean(${visible('hud')} && __gs.latest?.players.length === ${playerCount} && __gs.mapDef.id === ${JSON.stringify(map)})`, 'live gameplay');
  await cdp.evalJs('__gs.mapAssetsReady.then(() => true)');
  await wait(`__BB_RENDER_INFO.backend === 'legacy' || window.__BB_TSL_STATE__?.mapId === ${JSON.stringify(map)}`, 'renderer switched to voted map');
  assert.equal(await cdp.evalJs('__gs.showSellVaults'), mode === 'classic');
  assert.equal(await cdp.evalJs('__gs.latest.modeState?.mode ?? null'), mode === 'classic' ? null : mode);
  if (mode === 'heist_rush' || mode === 'team_score') {
    const kind = mode === 'heist_rush' ? 'escape_gate' : 'score_ball';
    assert.equal(await cdp.evalJs(`__gs.latest.mechanics.some(state => state.kind === '${kind}')`), true);
  }
}

async function reloadMatch(map: string, playerCount: number) {
  const beforeReload = await cdp.evalJs('performance.timeOrigin');
  await cdp.send('Page.reload', { ignoreCache: true });
  await wait(`Boolean(performance.timeOrigin !== ${beforeReload} && window.__flowResumed &&
    __gs.latest?.players.length === ${playerCount} && __gs.mapDef.id === '${map}')`, 'reload and resume', 45000);
  if (renderer) assert.equal(await cdp.evalJs("new URLSearchParams(location.search).get('renderer')"), renderer);
}

fs.mkdirSync(output, { recursive: true });
try {
  server = await spawnIsolatedServer({ NO_START_AUG: '1', REPLAY_OFF: '1' }, new URL('../apps/server/test/e2e/b5-controlled-server.ts', import.meta.url));
  web = await startStaticServer(path.resolve('apps/web/dist'));
  const singleProcess = process.argv.includes('--single-process');
  chrome = await launchChrome(findChrome(), profile, { hardware: process.argv.includes('--hardware'), singleProcess, noSandbox: singleProcess });
  cdp = await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  if (singleProcess) await cdp.send('Network.setBypassServiceWorker', { bypass: true });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('bb.name', 'Flow browser');
    localStorage.setItem('bb.lang', 'vi');
    localStorage.setItem('bb.settings', JSON.stringify(${JSON.stringify(graphics)}));
    window.__flowRematches = 0;
    window.__flowTransitions = [];
    const trace = (event) => {
      const events = JSON.parse(sessionStorage.getItem('bb.flowAudit') || '[]');
      events.push(event);
      sessionStorage.setItem('bb.flowAudit', JSON.stringify(events.slice(-40)));
    };
    addEventListener('pagehide', () => trace({ type: 'pagehide', gameplay: !document.getElementById('hud')?.classList.contains('hidden') }));
    window.WebSocket = class extends WebSocket {
      send(data) {
        if (typeof data === 'string') {
          const { t } = JSON.parse(data);
          if (t === 'resume' || t === 'leaveRoom') trace({ type: t, direction: 'sent' });
        }
        return super.send(data);
      }
      constructor(...args) {
        super(...args);
        this.addEventListener('message', event => {
          if (typeof event.data !== 'string') return;
          const m = JSON.parse(event.data);
          if (['resumeToken','welcome','resumed','start','end','left'].includes(m.t)) trace({ type: m.t, direction: 'received' });
          if (['welcome','resumed','start','end','error','left','nextMatch'].includes(m.t)) {
            window.__flowTransitions.push({ type: m.t, code: m.code, map: m.mapId, mode: m.gameMode });
          }
          if (m.t === 'start') window.__flowSeed = { commit: m.seedCommit, sweeper: m.sweeperSeed };
          if (m.t === 'lobby') window.__flowLobby = m;
          if (m.t === 'end') window.__flowEnd = m;
          if (m.t === 'nextMatch') window.__flowRematches++;
          if (m.t === 'resumed') window.__flowResumed = m;
        });
      }
    };
  ` });
  const url = new URL(`http://127.0.0.1:${web.port}/`);
  url.searchParams.set('server', server.wsUrl);
  if (renderer) url.searchParams.set('renderer', renderer);
  await cdp.send('Page.navigate', { url: url.href });
  await wait("Boolean(window.__gs && window.__BB_RENDER_INFO?.ready && document.body.classList.contains('ready'))", 'application ready', 90000);

  if (process.argv.includes('--submenus')) {
    await wait(visible('title'), 'main menu');
    for (const id of ['settings','invScr','find','live']) {
      await click('#title [data-go="'+id+'"]');
      await wait(visible(id), id);
      await delay(480);
      const image = await cdp.evalJs("getComputedStyle(document.body,'::before').backgroundImage");
      assert.match(image, /treasure-night/);
      await capture(id);
      await click('#'+id+' [data-back]');
      await wait(visible('title'), 'return from '+id);
    }
  }
  if (process.argv.includes('--menu')) {
    await wait(visible('title'), 'main menu');
    await cdp.evalJs('document.fonts.ready.then(() => true)');
    await cdp.evalJs(`window.dispatchEvent(new Event('beforeinstallprompt',{cancelable:true}))`);
    const motion = await cdp.evalJs(`(async()=>{
      const letters=[...document.querySelectorAll('.hub-brand .lch')];
      const names=letters.flatMap(el=>el.getAnimations().map(a=>a.animationName));
      const positions = new Set();
      for(let i=0;i<12;i++){
        positions.add(letters.map(el=>getComputedStyle(el).transform).join('|'));
        await new Promise(resolve=>setTimeout(resolve,120));
      }
      return {text:letters.map(el=>el.textContent).join(''),names,frames:positions.size};
    })()`);
    fs.writeFileSync(path.join(output,'logo.json'),JSON.stringify(motion,null,2));
    assert.equal(motion.text,'ZOOZDAYS');
    if(!graphics.reduceMotion) {
      assert.equal(motion.names.filter((name:string)=>name.startsWith('logoWave')).length,8);
      assert.ok(motion.frames>1,'logo letters move');
    }
    for (const [width,height] of [[1920,1080],[1680,720],[1024,768],[844,390],[667,375],[568,320],[1280,720]]) {
      const mobile = width < 900;
      await cdp.send('Emulation.setTouchEmulationEnabled', {enabled:mobile});
      await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
      await delay(600);
      const sample = await cdp.evalJs(`(async () => {
        const frame = __gs.renderer.info.render;
        const box = el => {
          const {x,y,width,height}=el.getBoundingClientRect();
          return {x,y,width,height};
        };
        const buttons=[...document.querySelectorAll('#titleMenu button')].map(el=>{
          const b=box(el);
          const use=el.querySelector('.bb-ic use');
          return {...b, label:el.innerText, shared:el.classList.contains('bb-btn') && !!use && use.getBBox().width>0, clipped:el.scrollWidth>el.clientWidth+1,
            reachable:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))};
        });
        let t=await new Promise(requestAnimationFrame);
        const samples=[];
        for(let i=0;i<30;i++) {
          const next=await new Promise(requestAnimationFrame);
          samples.push(next-t); t=next;
        }
        samples.sort((a,b)=>a-b);
        const footerOverflow = [...document.querySelectorAll('.bb-bottom-left,.bb-bottom-right')].map(el=>el.scrollWidth-el.clientWidth);
        return {buttons, footerOverflow, footer:box(document.querySelector('.bb-global-bottom-bar')),
          background:getComputedStyle(document.querySelector('#title'),'::before').backgroundImage,
          mobile:document.body.classList.contains('ui-mobile'),
          drawCalls:frame.drawCalls??frame.calls, triangles:frame.triangles, p50:samples[14],p95:samples[28]};
      })()`);
      await capture('menu-'+width);
      results.push({screen:'menu',width,height,...sample});
      assert.match(sample.background, /treasure-night/);
      assert.equal(sample.buttons.length,7);
      assert.ok(sample.buttons.every((b:any)=>b.shared), "shared menu buttons and icons");
      assert.ok(sample.buttons.every((b:any)=>b.reachable && !b.clipped && b.y+b.height <= sample.footer.y + 0.5), 'menu buttons at '+width);

    }
  }

  if (process.argv.includes('--guide')) {
    await click('#title [data-go=guide], #bookBtn');
    await wait("document.getElementById('guideBody').textContent.includes('3,5 giây')",'guide content');
    for (const width of [1280,390]) {
      await cdp.send('Emulation.setDeviceMetricsOverride',{width,height:width===390?844:720,deviceScaleFactor:1,mobile:width===390});
      await cdp.evalJs("document.querySelectorAll('#g-modes h3')[1].scrollIntoView({block:'start',behavior:'instant'})");
      await delay(400);
      await capture('guide-'+width);
      assert.ok(await cdp.evalJs("document.querySelector('#g-modes').scrollWidth <= document.querySelector('#g-modes').clientWidth+1"));
    }
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
    await click('#guide [data-back]');
  }
  if (process.argv.includes('--practice')) {
    await wait(visible('title'),'title');
    await click('[data-practice]');
    await wait(visible('practicePanel') + " && __gs.latest?.players.length > 1", "practice started");
    await cdp.evalJs('__gs.mapAssetsReady.then(()=>true)');
    await delay(2000);
    await capture('field');
    if (process.argv.includes('--faces')) {
      const models = await cdp.evalJs(`(() => {
        const g=__gs, players=g.latest.players.filter(p=>p.bot);
        const bots=players.map(p=>g.animals.get(p.id));
        const render=g.renderFrame;
        const focus=bots[1].root.position.clone();
        g.renderFrame=function(...args){
          this.camera.position.set(focus.x,focus.y+0.22,focus.z-3.1);
          this.camera.lookAt(focus.x,focus.y+0.1,focus.z);
          this.camera.updateMatrixWorld();
          return render.apply(this,args);
        };
        window.restoreFaceView=()=>{g.renderFrame=render};
        return bots.map(v=>({animal:v.animal,model:!!v.model,
          scarf:v.torso.children.some(c=>c.geometry?.type==='TorusGeometry' && c.geometry.parameters.radius===0.44 && c.visible)}));
      })()`);
      fs.writeFileSync(path.join(output,'faces.json'),JSON.stringify(models,null,2));
      await delay(600);
      await capture('face');
      await cdp.evalJs('window.restoreFaceView()');
      if (!process.argv.includes('--baseline')) assert.ok(models.every((v:any)=>v.model && !v.scarf));
    }

    const player = '__gs.latest.players.find(p=>p.id===__gs.myId)';
    for (const [id,value,key] of [['practiceAnimal','koala','animal'],['practiceSkin','gold','skin'],['practiceAnimal','fox','animal']]) {
      const keys = key === 'animal' ? Object.keys(ANIMALS) : ['',...Object.keys(SKINS)];
      const current = await cdp.evalJs(player+'.'+key+' ?? ""');
      const steps = (keys.indexOf(value)-keys.indexOf(current)+keys.length)%keys.length;
      for(let i=0;i<steps;i++) await click('[data-stepper="'+id+'"] [data-dir="1"]');
      await wait(player + '.'+key+' === "'+value+'"',id);
      await delay(600);
      await capture(value);
    }
    await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyW',key:'w',windowsVirtualKeyCode:87});
    await wait(player+'.wk === "lollipop"','collect lollipop');
    await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyW',key:'w',windowsVirtualKeyCode:87});
    await delay(450);
    await capture('rack');
    if (process.argv.includes('--faces')) {
      await server.control({op:'practice-foam',code:await cdp.evalJs('__flowLobby.code')});
      await wait('!!document.getElementById("foamHud")','foam pickup');
      await delay(500);
      await cdp.evalJs(`(() => {
        const g=__gs, render=g.renderFrame;
        g.renderFrame=function(...args){
          const pos=g.animals.get(g.myId).root.position;
          this.camera.position.set(pos.x-2.6,pos.y+0.4,pos.z+2.1);
          this.camera.lookAt(pos.x,pos.y,pos.z+0.12);
          this.camera.updateMatrixWorld();
          return render.apply(this,args);
        };
        window.restoreFaceView=()=>{g.renderFrame=render};
      })()`);
      await delay(400);
      await capture('foam');
      await cdp.evalJs('window.restoreFaceView()');
      if (!process.argv.includes('--baseline')) {
        await wait('__gs.animals.get(__gs.myId).foamGun?.visible','visible blaster');
      }
    }
    await click('#practiceReset');
    await wait(player+'.p[2] < -9','reset');
    if(process.argv.includes('--faces') && !process.argv.includes('--baseline')) {
      await wait('!document.getElementById("foamHud") && !__gs.animals.get(__gs.myId).foamGun?.visible','foam cleared');
    }
    if(process.argv.includes('--skills')){
      const keys=Object.keys(ANIMALS);
      const checked=[];
      await cdp.evalJs(`(()=>{
        const g=__gs, play=g.playSkillFx;
        window.testFx=[];
        g.playSkillFx=function(id,animal,...rest){
          const result=play.call(this,id,animal,...rest);
          if(id===this.myId)testFx.push(animal);
          return result;
        };
      })()`);
      let current=await cdp.evalJs(player+'.animal');
      for(const animal of keys) {
        const steps=(keys.indexOf(animal)-keys.indexOf(current)+keys.length)%keys.length;
        for(let i=0;i<steps;i++)await click('[data-stepper="practiceAnimal"] [data-dir="1"]');
        await click('#practiceReset');
        await wait(player+'.animal==="'+animal+'" && __gs.animals.get(__gs.myId)?.animal==="'+animal+'"',animal);
        await delay(350);
        await cdp.evalJs(`document.getElementById('skillBtn').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);
        await wait('testFx.includes("'+animal+'")','skill '+animal);
        if(animal==='pig'){
          await cdp.evalJs(`new Promise((resolve,reject)=>{
            const start=performance.now(),sample=()=>{
              const x=__gs.animals.get(__gs.myId)?.rollPivot?.rotation.x;
              if(x>1.4)return resolve(x);
              if(performance.now()-start>1500)return reject(Error('missing roll'));
              requestAnimationFrame(sample);
            };sample();
          })`);
        } else await delay(16); // Short dash arcs can expire during CDP polling and capture.
        await capture('skill-'+animal);
        await delay(280);
        if(animal==='pig')await wait('__gs.animals.get(__gs.myId)?.rollPivot?.rotation.x===0','roll finished');
        checked.push(animal);
        fs.writeFileSync(path.join(output,'skills.json'),JSON.stringify(checked));
        current=animal;
      }
      assert.equal(checked.length,27);
    }
    const stats=await cdp.evalJs(`(async()=>{
      const g=__gs, samples=[];
      let prior=await new Promise(requestAnimationFrame);
      for(let i=0;i<60;i++){const t=await new Promise(requestAnimationFrame);samples.push(t-prior);prior=t}
      samples.sort((a,b)=>a-b);
      const info=g.renderer.info.render;
      return {map:g.mapDef.id,bots:g.latest.players.filter(p=>p.bot).length,
        drawCalls:info.drawCalls??info.calls,triangles:info.triangles,p50:samples[29],p95:samples[56],
        stations:g.mapGroup.children.filter(c=>c.name.startsWith('practice-')).length,
        loaded:g.mapGroup.children.filter(c=>c.name.startsWith('practice-') && c.children.length===2 && c.children[1].children[0]?.isGroup).length};
    })()`);
    results.push(stats);
    assert.equal(stats.stations,12);
    assert.equal(stats.loaded,12);
    assert.ok(stats.drawCalls>0 && stats.triangles>0);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
    await delay(900);
    await capture('mobile');
    assert.ok(await cdp.evalJs(`[...document.querySelectorAll('#practicePanel button')].every(el=>{
      const r=el.getBoundingClientRect();
      return r.width>0 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight;
    })`));
    await click('#practicePanel [data-tut-exit]');
    await wait(visible('title'),'leave practice');
  } else for (const { map, mode } of pairs) {
    const format = mode === 'last_stand' && (map === 'cam_ranh_sub' || process.argv.includes('--solo')) && !process.argv.includes('--duo') ? '1x4'
      : mode === 'team_score' && process.argv.includes('--three-per-team') ? '3x2' : GAME_MODES[mode].defaultFormat;
    const capacities = matchTeamCapacities(format);
    const playerCount = capacities?.reduce((sum, n) => sum + n, 0) ?? 8;
    const result: Record<string, unknown> = { map, mode, format, graphics, status: 'running' };
    results.push(result);
    await cdp.evalJs('window.__flowLobby = window.__flowEnd = null');
    await selectMode(mode);
    await click(`[data-format="${format}"]`);
    if (format === '1x4') {
      assert.equal(await cdp.evalJs("document.querySelector('[data-format=\"1x4\"]').textContent.trim()"), '1vs3');
      await capture('last-stand-1vs3-picker');
    }
    if (!await cdp.evalJs("document.querySelector('[data-opt=bots]').checked")) await click('[data-opt=bots]');
    assert.equal(await cdp.evalJs("Boolean(document.querySelector('[data-stepper=wizDur]'))"), mode === 'classic');
    if (process.argv.includes('--lobby')) await cdp.evalJs(`(()=>{
      window.roomCalls = {buildMap:0, renderFrame:0, animateMap:0};
      for (const key of Object.keys(roomCalls)) {
        const fn=__gs[key];
        __gs[key]=function(...args){roomCalls[key]++;return fn.apply(this,args)};
      }
    })()`);
    await click('#stepNext');
    await wait('Boolean(window.__flowLobby)', 'create room');
    const lobby = await cdp.evalJs('__flowLobby');
    assert.equal(lobby.room.gameMode, mode);
    assert.equal(lobby.room.teamFormat, format);
    assert.deepEqual(lobby.room.mapPool, mapsForGameMode(mode));

    if (process.argv.includes('--lobby')) {
      await wait(visible('lobby'),'visible room');
      await delay(800);
      result.lobby=await cdp.evalJs(`({...roomCalls,art:document.body.classList.contains('bb-menu-2d-bg'),
        studioButtons: ['lbStudio','creator-open'].filter(id=>document.getElementById(id)?.offsetWidth)})`);
      await capture('lobby');
      assert.deepEqual(result.lobby,{buildMap:0,renderFrame:0,animateMap:0,art:true,studioButtons:['lbStudio']});
    }
    if (mode === 'classic') await enterVote(false);
    peer = await WsClient.connect(server.wsUrl);
    await peer.waitForMsg('welcome');
    peer.sendRaw({ t: 'join', code: lobby.code, name: 'Flow peer', animal: process.argv.includes('--koala') ? 'koala' : 'cat', gameMode: mode, teamFormat: format, mapPool: mapsForGameMode(mode) });
    await peer.waitForMsg('lobby');
    await wait('__flowLobby.players.length === 2', 'peer join');
    if (mode === 'classic') {
      await peer.waitForMsg('mapVote');
      assert.ok(await cdp.evalJs(visible('mapVoteScr')), 'host stays in map vote when a peer joins');
      if (map === 'pirate_isle') {
        await wait("[...document.querySelectorAll('.mv-card img')].every(img => img.complete && img.naturalWidth > 0)", 'all Classic map thumbnails');
        assert.ok(await cdp.evalJs("document.getElementById('mvStatus').textContent.startsWith('Chọn bản đồ bạn muốn chơi')"));
        await capture('classic-map-vote');
      }
    } else await enterVote(true);
    if (process.argv.includes('--lobby')) {
      await capture('vote');
      assert.equal(await cdp.evalJs('roomCalls.buildMap + roomCalls.renderFrame'),0);
    }
    await voteAndPlay(map, mode, playerCount);
    if (capacities) await wait(`__gs.latest?.modeState?.scores.length === ${capacities.length}`, 'scoreboard has the expected teams');
    await delay(250);
    const metrics = await cdp.evalJs(`(() => {
      const frame = __gs.renderer.info.render;
      return { drawCalls: frame.drawCalls ?? frame.calls, triangles: frame.triangles,
        backend: __BB_RENDER_INFO.backend, stats: __gs.stats() };
    })()`);
    assert.ok(metrics.drawCalls > 0 && metrics.triangles > 0, 'renderer drew the match');
    result.renderer = metrics;
    await capture(`${map}-${mode}-play`);
    result.frames = await cdp.evalJs(`(async () => {
      let prior = await new Promise(requestAnimationFrame);
      const samples = [];
      for (let i = 0; i < 60; i++) {
        const next = await new Promise(requestAnimationFrame);
        samples.push(next - prior);
        prior = next;
      }
      samples.sort((a,b) => a-b);
      const adapter = await navigator.gpu?.requestAdapter();
      return { p50:samples[29], p95:samples[56], seed:window.__flowSeed, gpu:adapter?.info?.description,
        vendor:adapter?.info?.vendor, time:__gs.latest.time, mechanics:__gs.latest.mechanics };
    })()`);
    if (process.argv.includes('--lobby')) {
      result.studio=await cdp.evalJs(`document.getElementById('creator-open').textContent.trim()`);
      assert.equal(result.studio,'Studio streamer');
      await checkStudio('creator-open');
      const sizes=[];
      for(const [width,height] of [[873,813],[844,390]]) {
        const mobile=height===390;
        await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:mobile});
        await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
        await delay(300);
        await click('#hudSet');
        await click('#mTabs [data-tab="audio"]');
        await delay(300);
        await capture('settings-'+width);
        const tabs=await cdp.evalJs(`[...document.querySelectorAll('#mTabs button')].map(el=>{
          const r=el.getBoundingClientRect(), p=el.parentElement.getBoundingClientRect();
          return {name:el.textContent.trim(),fits:r.left>=p.left-1 && r.right<=p.right+1 && r.right<=innerWidth && el.scrollWidth<=el.clientWidth+1 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
        })`);
        sizes.push({width,height,tabs});
        assert.ok(tabs.length===4 && tabs.every((t:any)=>t.fits), JSON.stringify(tabs));
        await click('#mTabs [data-tab="disp"]');
        await checkStudio('msetStudio');
        await click('#msetClose');
      }
      result.settings=sizes;
      result.status='passed';
      break;
    }
    if (process.argv.includes('--peak-water')) {
      const samples=[];
      for(const peak of [false,true]) {
        await server.control({op:'peak-water',code:lobby.code,peak});
        await wait("__gs.latest.mechanics.find(s=>s.kind==='survival')?.tick==="+(peak?9000:8999),'peak tick');
        await delay(350);
        const row=await cdp.evalJs(`({boundary:__gs.latest.mechanics.find(s=>s.kind==='survival'),dead:__gs.latest.players.find(p=>p.id===__gs.myId).dead,alive:__gs.latest.players.filter(p=>!p.dead).length})`);
        await capture(peak?'peak':'before');
        samples.push(row);
        assert.equal(!!row.dead,peak,JSON.stringify(row));
        assert.equal(row.alive,peak?3:4);
      }
      result.samples=samples;
      result.status='passed';
      break;
    }
    if (process.argv.includes('--resume-hazard')) {
      await server.control({op:'hold-exposure',code:lobby.code});
      const player = '__gs.latest.players.find(p=>p.id===__gs.myId)';
      await wait(player + '?.exposure > .48','mid-exposure');
      await capture('before-reload');
      await reloadMatch(map,playerCount);
      await wait("!document.getElementById('hazardEdge').hidden",'restored HUD');
      result.restored = await cdp.evalJs(player);
      assert.ok(Math.abs((result.restored as any).exposure-.5)<.005);
      await wait('__gs.mapGroup.visible && !__gs.orbit && __gs.animals.size > 0 && document.body.classList.contains("ready")','resume into gameplay',45000);
      await delay(2200);
      assert.equal(await cdp.evalJs("document.body.classList.contains('bb-menu-2d-bg')"),false);
      await capture('resumed');
    }
    if (process.argv.includes('--spectate')) {
      await server.control({op:'ring-out',code:lobby.code});
      const follow = '__gs.latest?.players.find(player => player.id === __gs.eliminationFollowId)';
      const local = '__gs.latest?.players.find(player => player.id === __gs.myId)';
      await wait(local+'?.dead && '+follow+'?.team === '+local+'?.team','teammate');
      await delay(450);
      await capture('teammate');
      await server.control({op:'ring-out',code:lobby.code,team:true});
      await wait(local+'?.dead && '+follow+' && '+follow+'.team !== '+local+'.team','opponent');
      await delay(450);
      await capture('opponent');
      assert.ok(await cdp.evalJs("document.getElementById('hazardEdge').hidden"));
    }
    if (process.argv.includes('--rounds')) {
      await server.control({ op: 'round-transition', code: lobby.code });
      await wait("__gs.latest.modeState.phase==='overtime'", 'overtime');
      result.overtime = await cdp.evalJs('__gs.latest.modeState');
      await delay(400);
      await capture('overtime');
      await server.control({ op: 'next-round', code: lobby.code });
      await wait("__gs.latest.modeState.round===2", 'round 2');
      result.second = await cdp.evalJs('__gs.latest.modeState');
      await delay(400);
      await capture('second');
    }
    if (process.argv.includes('--punch')) {
      await delay(5600);
      await capture('idle');
      await cdp.evalJs(`(() => {
        const g=__gs, v=g.animals.get(g.myId), m=v.model;
        window.punchSamples=[];
        const start=performance.now();
        function sample(){
          const snap=g.latest.players.find(p=>p.id===g.myId);
          punchSamples.push({ms:performance.now()-start,animal:v.animal, punch:snap.punching,clip:v.clip.name,
            prev:v.clip.punchPrev, attack:m?.attack?.getClip().name, t:m?.attack?.time, rig:!!m?.rig, model:!!m,
            arms:m?.rig?.shoulders.map(o=>o.rotation.x),spine:m?.rig?.spine.rotation.x,da:snap.dazed});
          if(performance.now()-start<4000)requestAnimationFrame(sample);
        }
        sample();
      })()`);
      for(let i=0;i<2;i++){
        await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyJ',key:'j',windowsVirtualKeyCode:74});
        await wait("__gs.animals.get(__gs.myId)?.model?.attack?.getClip().name.endsWith(':"+(i===0?'L':'R')+"')", "alternating strike");
        await delay(80);
        await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyJ',key:'j',windowsVirtualKeyCode:74});
        await capture('strike-'+i);
        await delay(540);
      }
      result.punch=await cdp.evalJs('punchSamples');
      fs.writeFileSync(path.join(output,'punch.json'),JSON.stringify(result.punch,null,2));
    }
    if (process.argv.includes('--gfx')) {
      await server.control({op:'timeline', code:lobby.code, seconds:0});
      const changes = [];
      result.changes = changes;
      const presets = quality === 'high' ? ['ultra','low','medium','high','ultra-again'] : ['medium','high','ultra','low','medium-again'];
      for (const name of [...presets, 'shadow', 'water']) {
        const control = name === 'shadow' ? 'shadowQ' : name === 'water' ? 'water' : 'quality';
        const dir = 1;
        await click('#hudSet');
        await click('#mBody [data-stepper="'+control+'"] [data-dir="'+dir+'"]');
        await delay(450);
        await click('#msetClose');
        await delay(650);
        await capture(name);
        const metrics = await cdp.evalJs(`(async()=>{
          const frame = __gs.renderer.info.render;
          const samples=[];
          let t=await new Promise(requestAnimationFrame);
          for(let i=0;i<20;i++){
            const next=await new Promise(requestAnimationFrame);
            samples.push(next-t);t=next;
          }
          samples.sort((a,b)=>a-b);
          return {calls:frame.drawCalls??frame.calls,triangles:frame.triangles,frame:__gs.renderer.info.frame,
            p50:samples[9],p95:samples[18], post:window.__BB_TSL_STATE__?.postFx,
            backend:__BB_RENDER_INFO.backend, quality:JSON.parse(localStorage.getItem('bb.settings')).quality};
        })()`);
        const {width,height,data} = PNG.sync.read(fs.readFileSync(path.join(output,name+'.png')));
        let lit=0, total=0;
        for(let y=Math.floor(height*.2);y<height*.8;y+=6) for(let x=Math.floor(width*.2);x<width*.8;x+=6){
          const p=(y*width+x)*4;
          if(Math.max(data[p],data[p+1],data[p+2])>24) lit++;
          total++;
        }
        changes.push({name,litFraction:lit/total,...metrics});
        fs.writeFileSync(path.join(output,'changes.json'),JSON.stringify(changes,null,2));
        assert.ok(lit/total>.12 && metrics.calls>0 && metrics.triangles>0, name+' has visible gameplay');
      }
    }
    if (process.argv.includes('--combat')) {
      await server.control({op:'timeline',code:lobby.code,seconds:0});
      await delay(500);
      const shots = [];
      const yaw = await cdp.evalJs(`(() => {
        const g=__gs,[x,,z]=g.animalPos(g.myId);
        return Math.atan2(g.camera.position.x-x,g.camera.position.z-z)+1.18;
      })()`);
      for (const effect of process.argv.includes('--blast') ? ['explosion','repeat','third'] : ['explosion','hammer','bat','fish','shovel','lollipop','plunger','balloon','pan','blower','lion','elephant','donkey']) {
        const animal = ['lion','elephant','donkey'].includes(effect) ? effect : 'bear';
        const weapon = ['explosion','repeat','third','blower','lion','elephant','donkey'].includes(effect) ? undefined : effect;
        await server.control({op:'combat-loadout', code:lobby.code, animal, weapon, yaw});
        await delay(480);
        const sample = await cdp.evalJs(`(async () => {
          const g = __gs, id = g.myId, [x,y,z] = g.animalPos(id), effect = '${effect}';
          const yaw = ${yaw};
          const dx = Math.sin(yaw), dz = Math.cos(yaw);
          const point = r => [x+dx*r,y,z+dz*r];
          const fx = (k,r) => g.playFx({k,p:point(r),v:4,id,yaw,wk:effect});
          let t = await new Promise(requestAnimationFrame), frames=[];
          if (['lion','elephant','donkey'].includes(effect)) g.playSkillFx(id,effect,point(0),[dx,dz]);
          else if (['explosion','repeat','third'].includes(effect)) fx('explosion',2.7);
          else if (effect==='blower') fx(effect,0);
          else if (effect==='balloon') fx('pop',1.8);
          else if (effect==='pan') fx('shield',0);
          else {fx('swing',0.95);fx('hit',2.2)}

          for (let i=0;i<5;i++) {
            const next=await new Promise(requestAnimationFrame);
            frames.push(next-t); t=next;
          }
          const frame=g.renderer.info.render;
          return {effect,frames,drawCalls:frame.drawCalls??frame.calls,triangles:frame.triangles};
        })()`);
        await capture(effect);
        shots.push(sample);
        await delay(850);
      }
      result.combat = shots;
      await cdp.evalJs(`(() => {
        const g = __gs, [x,y,z] = g.animalPos(g.myId);
        for (const offset of [-3, 3]) g.playFx({k:'explosion',p:[x+offset,y,z],v:2});
        return true;
      })()`);
      await delay(950);

      assert.equal(await cdp.evalJs('__gs.skillWaves.length'), 0);
    }
    if (process.argv.includes('--koala')) {
      await server.control({op:'koala-setup',code:lobby.code});
      await delay(650);
      await capture('before-pull');
      await server.control({op:'koala-cast',code:lobby.code});
      await delay(110);
      await capture('koala');
      result.pull = await cdp.evalJs(`(() => {
        const frame=__gs.renderer.info.render;
        return {drawCalls:frame.drawCalls??frame.calls,triangles:frame.triangles,
          players:__gs.latest.players.map(p=>({animal:p.animal,position:p.p}))};
      })()`);
    }
    if (process.argv.includes('--golden')) {
      await server.control({op:'golden',code:lobby.code});
      await wait("__gs.latest.modeState.phase==='overtime'",'golden score');
      await delay(700);
      result.golden = await cdp.evalJs('__gs.latest.modeState');
      await capture('golden');
    }
    if (process.argv.includes('--gates')) {
      const gates = [];
      for (let seconds=0; seconds<90; seconds+=12) {
        await server.control({op:'heist-route',code:lobby.code,seconds});
        await delay(600);
        const gate = await cdp.evalJs("__gs.latest.mechanics.find(m=>m.kind==='escape_gate')");
        assert.equal(gate.activeGateIdx, (seconds/12)%2);
        gates.push(gate);
        await capture('gate-'+seconds);
        await server.control({op:'extract',code:lobby.code});
      }
      result.gates = gates;
    }
    if (process.argv.includes('--under')) {
      await cdp.evalJs(`(()=>{
        const r = __gs.renderer, render = r.render.bind(r);
        r.render = (scene, cam) => {
          if(cam === __gs.camera) { cam.position.set(2,-4,21); cam.lookAt(12,0,4); }
          return render(scene,cam);
        };
      })()`);
      await delay(700);
      await capture('under');
    }
    if (process.argv.includes('--timeline')) {
      const timeline = [];
      for (const seconds of mode === 'chaos_lab' ? [0,45,75,90] : map === 'golden_bridge' ? [0,45,65,90,150,180] : [0,45,90,150,180]) {
        await server.control({ op: 'timeline', code: lobby.code, seconds });
        await wait(`__gs.latest.mechanics.some(m => m.kind==='survival' && m.tick===${seconds * 60})`, 'timeline');
        await delay(700);
        const sample = await cdp.evalJs(`({
          mutators:__gs.latest.modeState?.mutators,
          boundary:__gs.latest.mechanics.find(m=>m.kind==='survival'),
          mesh:__gs.mapGroup.getObjectByName('snow-edge')?.scale.x ?? __gs.mapGroup.getObjectByName('gas-edge')?.position.y ?? __gs.water?.position.y,
          boats:__gs.ambientLife.actors.filter(a=>a.spec.kind==='boat').map(a=>a.root.position.y),
          roaming:__gs.boatNodes.map(node=>node.position.y),
          movers:__gs.moverViews.map(m=>m.obj.position.toArray()),
          decks:__gs.latest.mechanics.find(m=>m.kind==='floating_boats')?.positions,
          drawCalls:__gs.renderer.info.render.drawCalls ?? __gs.renderer.info.render.calls,
          triangles:__gs.renderer.info.render.triangles
        })`);
        timeline.push({seconds, ...sample});
        result.timeline = timeline;
        await capture(map + '-' + seconds);
        if (sample.boundary.hazard !== 'snow') assert.ok(Math.abs(sample.mesh - sample.boundary.height) < 0.05, JSON.stringify(sample));
        if (sample.boundary.hazard === 'snow') assert.ok(Math.abs(sample.mesh - sample.boundary.radius) <= .15);
        if (sample.decks) {
          for (const [i, deck] of sample.decks.entries()) {
            assert.ok(Math.abs(deck[1] - sample.mesh) <= 0.19);
            assert.ok(deck.every((v:number, axis:number) => Math.abs(v - sample.movers[i][axis]) < 0.05));
          }
        }
        if (map === 'cam_ranh_sub') {
          assert.equal(sample.boats.length, 5);
          assert.equal(sample.roaming.length, 2);
          for (const y of [...sample.boats, ...sample.roaming]) assert.ok(Math.abs(y - sample.mesh) < 0.6, JSON.stringify(sample));
        }
      }
    }
    if (process.argv.includes('--exposure-test')) {
      const hazard = process.argv.find(arg => arg.startsWith('--hazard='))?.slice(9) ?? 'water';
      const { host } = await server.control({ op: 'exposure-test', code: lobby.code, hazard });
      const player = `__gs.latest.players.find(p => p.id === ${JSON.stringify(host)})`;
      if (hazard === 'snow') {
        await wait(player + '?.exposure > 0.12', 'first frost');
        await capture('frost');
        await server.control({op:'rescue', code:lobby.code});
        await wait('!' + player + '?.exposure', 'thawed');
        await delay(300);
        await capture('thawed');
        await server.control({op:'exposure-test', code:lobby.code, hazard});
      }
      await wait(player + '?.exposure > 0.45', 'mid exposure');
      await capture('middle');
      if (mode === 'last_stand') assert.equal(await cdp.evalJs("getComputedStyle(document.getElementById('timer')).display"), 'none');
      assert.equal(await cdp.evalJs("document.getElementById('hazardEdge').dataset.hazard"), hazard);
      await wait(player + '?.hazardKO', 'committed KO', 8000);
      result.knockout = await cdp.evalJs(player);
      await capture('committed');
      await wait(player + '?.dead', 'completed KO', 3000);
      result.removed = await cdp.evalJs(player);
      await wait("document.getElementById('hazardEdge').hidden", 'clear warning');
      await capture('removed');
      if(mode==='heist_rush') {
        await wait('!' + player + '?.dead', 'safe respawn', 5500);
        await delay(350);
        await capture('respawn');
      }
    }
    result.status = 'captured';
  }
  const errors = cdp.events.filter((event: any) => event.method === 'Runtime.exceptionThrown' ||
    (event.method === 'Runtime.consoleAPICalled' && event.params.type === 'error') ||
    (event.method === 'Log.entryAdded' && event.params.entry.level === 'error' && event.params.entry.source !== 'network'));
  const networkErrors = cdp.events.filter((event: any) => event.method === 'Log.entryAdded' &&
    event.params.entry.level === 'error' && event.params.entry.source === 'network').map((event: any) => event.params.entry);
  const warnings = [...new Set(cdp.events.flatMap((event: any) => {
    if (event.method === 'Log.entryAdded' && event.params.entry.level === 'warning') return [event.params.entry.text];
    if (event.method === 'Runtime.consoleAPICalled' && event.params.type === 'warning') {
      return [event.params.args.map((arg: any) => arg.value ?? arg.description).join(' ')];
    }
    return [];
  }))];
  fs.writeFileSync(path.join(output, 'browser.json'), JSON.stringify({
    capture: 'live match',
    results, errors, networkErrors, warnings,
  }, null, 2) + '\n');
  assert.deepEqual(errors, [], 'Browser console or shader errors');
  assert.deepEqual(warnings.filter(message => /Destroyed texture|Post-processing failed|Index range|Invalid (?:CommandBuffer|BindGroup)|Shader Error/i.test(message)), [], 'GPU validation errors');
} catch (error) {
  fs.writeFileSync(path.join(output, 'browser-failure.json'), JSON.stringify({
    error: String(error), results,
    screen: await cdp?.evalJs('document.body.innerText.slice(-1400)').catch(() => null),
    transitions: await cdp?.evalJs('window.__flowTransitions').catch(() => null),
    reloadTrace: await cdp?.evalJs('JSON.parse(sessionStorage.getItem("bb.flowAudit") || "[]")').catch(() => null),
    console: cdp?.events.filter((event: any) => event.method === 'Runtime.exceptionThrown' ||
      event.method === 'Runtime.consoleAPICalled' || event.method === 'Log.entryAdded')
      .filter((event: any, i: number, events: any[]) => event.method === 'Runtime.exceptionThrown' ||
        i === events.findIndex(other => other.method === event.method &&
          (other.params.entry?.text ?? other.params.args?.[0]?.value) === (event.params.entry?.text ?? event.params.args?.[0]?.value))).slice(0, 45),
    server: server?.stderr().slice(-2000),
  }, null, 2) + '\n');
  throw error;
} finally {
  cdp?.ws.close();
  chrome?.proc.kill();
  await peer?.close();
  await server?.close();
  if (web) await new Promise<void>(resolve => web.server.close(() => resolve()));
  await removeDirRobust(profile);
}
