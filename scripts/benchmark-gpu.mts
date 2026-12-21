import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import { startStaticServer, findChrome, launchChrome, connectCdp, removeDirRobust } from './render-map-thumbs.mjs';
import { spawnIsolatedServer, WsClient } from '../apps/server/test/e2e/harness.ts';
import {VIETNAM_IDS,VIETNAM_MAPS} from '../packages/shared/src/maps/vietnam-development.ts';
import {GAME_MODES,type VietnamMapId} from '@bb/shared';
import {PRESETS,type Quality} from '../apps/web/src/state/settings.ts';

const vietnam=process.argv.includes('--vietnam');
const quality=process.argv.find(arg=>arg.startsWith('--quality='))?.split('=')[1]??'medium';
if(!['low','medium','high','ultra'].includes(quality))throw new Error('Invalid quality');
const graphicsPreset=PRESETS[quality as Exclude<Quality,'custom'>];
const sampleSeconds=Number(process.argv.find(arg=>arg.startsWith('--sample-seconds='))?.split('=')[1]??(vietnam?60:30));
if(!Number.isFinite(sampleSeconds)||sampleSeconds<5||sampleSeconds>120)throw new Error('Sample seconds must be 5..120');
const selectedMaps=process.argv.find(arg=>arg.startsWith('--maps='))?.slice(7).split(',');
const preferDiscrete=process.argv.includes('--prefer-discrete');
const worstCase=process.argv.includes('--worst-case');
const out = path.resolve(process.argv.find(arg=>arg.startsWith('--output='))?.slice(9)??(vietnam?`docs/reviews/bigupdate/b5-benchmark/${quality}.json`:'docs/reviews/track-a/gpu-benchmark.json'));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-gpu-'));
const profiles = [profile];
const report: any = { date: new Date().toISOString(), status: 'pending', viewport: [1920, 1080], deviceScaleFactor: 1,
  quality,graphicsPreset,preferDiscrete,worstCase, os:{platform:os.platform(),release:os.release(),cpu:os.cpus()[0]?.model},dynamicResolution: false, motionBlur: false, sampleSeconds, warmupSeconds: 10, results: [],
  scope: vietnam?'Vietnam 12-map development catalog, day/first supported mode per map; local Chrome headless D3D11, actual host + 7 bot roster slots and spectator follow camera. No deliberately maximized cosmetic VFX; no physical mobile or whole-match guarantee.':'Local Chrome headless D3D11, actual server matches, host + 7 bots, spectator follow camera; not a whole-match or all-device guarantee' };
let proc: any, cdp: any, srv: any, staticServer: any;
const clients: WsClient[] = [];
if (process.argv.includes('--resume') && fs.existsSync(out)) {
  const previous=JSON.parse(fs.readFileSync(out,'utf8'));
  if(previous.quality!==quality||previous.sampleSeconds!==sampleSeconds)throw new Error('Resume requires the same quality and sample duration');
  report.results=previous.results??[];
}
const save = () => { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n'); };
try {
  const chrome = await launchChrome(findChrome(), profile, { hardware: true,preferDiscrete }); proc = chrome.proc;
  cdp = await connectCdp(chrome.debugPort);
  report.renderer = await cdp.evalJs(`(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return {available:false};
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const result = {available:true, renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER), vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR)};
    gl.getExtension('WEBGL_lose_context')?.loseContext(); return result;
  })()`);
  console.log(JSON.stringify({ renderer: report.renderer }));
  if (!report.renderer.available || /swiftshader|software|llvmpipe|microsoft basic|warp/i.test(report.renderer.renderer)) {
    report.status = 'blocked_no_hardware_webgl'; save();
  } else if (process.argv.includes('--probe')) {
    report.status = 'hardware_available_probe_only'; save();
  } else {
    srv = await spawnIsolatedServer({ NO_START_AUG: '1',PERF_LOG:'1',...(vietnam?{BIGUPDATE_WAVE1:'1'}:{}) },worstCase?new URL('../apps/server/test/e2e/b5-controlled-server.ts',import.meta.url):undefined);
    if(worstCase)report.scope+=' Deliberate load fixture: all 8 server actors equip skins and the densest VFX per slot; target/round duration extended and eliminated actors respawned before snapshots to retain 8 visible beasts. Not competitive gameplay acceptance.';
    const web = await startStaticServer(path.resolve('apps/web/dist')); staticServer = web.server;
    async function configurePage() {
      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');
      await cdp.send('Log.enable');
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__benchMessages=[];localStorage.setItem('bb.settings',${JSON.stringify(JSON.stringify({quality,...graphicsPreset,dynamicRes:false,fpsCap:0,motionBlur:false}))}); window.WebSocket=class extends WebSocket {constructor(){super(${JSON.stringify(srv.wsUrl)});this.addEventListener('message',e=>{if(typeof e.data==='string'){const m=JSON.parse(e.data);window.__benchMessages.push(m);if(window.__benchMessages.length>20)window.__benchMessages.shift();}});}};` });
    }
    const catalog = vietnam?VIETNAM_IDS:['moon_base','sky_bank','harbor_sunset','pirate_isle','factory','rail_yard','fairy_town','suburb','wild_forest','toy_room','foam_range'];
    if(selectedMaps?.some(map=>!(catalog as string[]).includes(map)))throw new Error('Unknown benchmark map');
    const maps=selectedMaps??catalog;report.selectedMaps=maps;
    for (const map of maps) for (const night of vietnam?[false]:[false, true]) {
      if (report.results.some((r:any)=>r.map===map && r.night===night)) continue;
      report.current={map,night};
      if (proc.killed) {
        const nextProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-gpu-')); profiles.push(nextProfile);
        const chrome = await launchChrome(findChrome(), nextProfile, { hardware: true,preferDiscrete }); proc = chrome.proc;
        cdp = await connectCdp(chrome.debugPort);
      }
      await configurePage();
      console.log(`Starting ${map} ${night ? 'night' : 'day'}`);
      const host = await WsClient.connect(srv.wsUrl); clients.push(host); await host.waitForMsg('welcome');
      const gameMode=vietnam?VIETNAM_MAPS[map as VietnamMapId].modes![0]:undefined;
      host.sendRaw({ t:'create', name:'GPU bench', animal:'bear', mode:'duo', bots:true, map,...(gameMode?{gameMode,teamFormat:GAME_MODES[gameMode].defaultFormat,mapPool:[map]}:{}), room:{visibility:'public',night,durationSec:180} });
      const lobby = await host.waitForMsg('lobby'); host.sendRaw({t:'start'}); await host.waitForMsg('start',30000);
      const fixture=worstCase?await srv.control({op:'load',code:lobby.code}):undefined;
      await cdp.send('Page.navigate', { url:`http://127.0.0.1:${web.port}/?watch=${lobby.code}` });
      report.phase='waiting_match';console.log(report.phase);
      const ready = await cdp.evalJs(`new Promise(resolve=>{const t=Date.now();const tick=()=>{if(window.__gs?.latest?.players?.length>=8&&document.body.classList.contains('ready'))return resolve({ok:true});if(Date.now()-t>35000)return resolve({ok:false,ready:document.body.className,map:window.__gs?.mapDef?.id,players:window.__gs?.latest?.players?.length,messages:window.__benchMessages,text:document.body.innerText.slice(-1000)});setTimeout(tick,100)};tick()})`);
      if (!ready.ok) {
        report.diagnostic = {...ready,map,night,errors:cdp.events.filter((e:any)=>e.method==='Runtime.exceptionThrown').slice(-4),serverErrors:srv.stderr().slice(-3000)};
        throw new Error(`Match not ready: ${JSON.stringify(report.diagnostic)}`);
      }
      report.phase='waiting_assets';console.log(report.phase);
      await cdp.evalJs(`new Promise((resolve,reject)=>{const t=Date.now();const tick=()=>{const gs=window.__gs;if(gs.mapDef.id!==${JSON.stringify(map)})return reject(new Error('Wrong map'));if(gs.sweepViews.length>=gs.mapDef.sweepers.length&&window.__getMissingMapModels().length===0)return resolve(true);if(Date.now()-t>30000)return reject(new Error('Map assets not ready'));setTimeout(tick,100)};tick()})`);
      report.phase='warmup';console.log(report.phase);
      await cdp.evalJs(`(async()=>{await __gs.ambientAssetsReady;if(__gs.missingAmbientAssets.length)throw new Error('Ambient assets missing');})()`);
      await delay(10000);
      report.phase='sampling';console.log(report.phase);
      await cdp.evalJs(`(()=>{
        window.__bbBench={done:false};
        const gs=window.__gs, frames=[],calls=[],pr=[],visible=[],particles=[],layers=new Set(),phases=new Set(); const original=gs.render; let last=performance.now(),start=last;
        gs.render=function(dt){const now=performance.now();original.call(this,dt);frames.push(now-last);last=now;calls.push(this.renderer.info.render.calls);visible.push([...this.animals.values()].filter(view=>view.root.visible).length);particles.push(this.vfx.alive+this.vfx.sAlive);phases.add(this.latest?.modeState?.phase);if(frames.length===1)for(const view of this.animals.values())view.root.traverse(child=>{if(child.name.startsWith('fur-shell-'))layers.add(Number(child.name.slice(10)));});pr.push(this.renderer.getPixelRatio());if(now-start>=${sampleSeconds*1000}){gs.render=original;frames.shift();const sorted=[...frames].sort((a,b)=>a-b);const pct=q=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*q))];window.__bbBench={done:true,result:{sampleSeconds:${sampleSeconds},fps:1000/(frames.reduce((a,b)=>a+b,0)/frames.length),medianMs:pct(.5),p95ms:pct(.95),p99ms:pct(.99),maxMs:Math.max(...frames),slowFramesOver33ms:frames.filter(x=>x>33.34).length,frames:frames.length,drawCallsMax:Math.max(...calls),pixelRatioMin:Math.min(...pr),players:gs.latest.players.length,minVisiblePlayers:Math.min(...visible),maxVisiblePlayers:Math.max(...visible),maxParticles:Math.max(...particles),shellLayers:[...layers].sort(),phases:[...phases],stats:gs.stats(),renderer:this.renderer.getContext().getParameter(this.renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}};}};
      })()`);
      let result:any;const deadline=Date.now()+(sampleSeconds+30)*1000;
      while(Date.now()<deadline){await delay(500);const sample=await cdp.evalJs('window.__bbBench');if(sample?.done){result=sample.result;break;}}
      if(!result)throw new Error('Render loop stalled during benchmark');
      const tickLogs=srv.stdout().split('\n').filter((line:string)=>line.includes('[perf] '+lobby.code+' '));
      report.results.push({map,night,gameMode,fixture,tickLogs,...result}); save(); console.log(JSON.stringify(report.results.at(-1)));
      host.sendRaw({t:'leaveRoom'}); await host.close();
      cdp.ws.close();
      const exited = new Promise<void>(resolve => proc.once('exit', () => resolve())); proc.kill(); await exited;
    }
    report.gameplayWindowComplete=report.results.every((r:any)=>!r.phases.includes('match_end'));
    report.loadFixtureObserved=!worstCase||report.results.every((r:any)=>r.maxVisiblePlayers===8&&r.maxParticles>0&&r.shellLayers.length===(quality==='low'?0:quality==='medium'?3:5));
    report.averageTargetMet = report.results.every((r:any)=>r.fps>=60);
    report.pacingWindowPassed = report.results.every((r:any)=>r.p95ms<=18.5 && r.p99ms<=33.34);
    report.hasFrameSpikes = report.results.some((r:any)=>r.slowFramesOver33ms>0);
    report.status = !report.gameplayWindowComplete||!report.loadFixtureObserved?'incomplete_load_window':!report.averageTargetMet || !report.pacingWindowPassed ? 'target_not_met'
      : report.hasFrameSpikes ? 'average_target_met_with_frame_spikes' : 'passed_sample_window';
    report.evaluation = 'Average target >=60fps; pacing window p95 <=18.5ms, p99 <=33.34ms. Isolated frames >33.34ms remain visible in the report and prevent certifying uninterrupted stable 60fps.';
    save();
  }
} catch(error) { report.status='failed';report.error=String(error);report.runtimeErrors=cdp?.events.filter((event:any)=>event.method==='Runtime.exceptionThrown').slice(-5);report.browserLog=cdp?.events.filter((event:any)=>event.method==='Log.entryAdded'||event.method==='Runtime.consoleAPICalled').slice(-10);save();throw error; }
finally {
  cdp?.ws.close(); proc?.kill(); await Promise.all(clients.map(c=>c.close()));
  await srv?.close(); if(staticServer) await new Promise<void>(r=>staticServer.close(()=>r()));
  for (const dir of profiles) await removeDirRobust(dir);
}
