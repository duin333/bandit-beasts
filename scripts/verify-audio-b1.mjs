import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { findChrome, launchChrome, connectCdp, removeDirRobust } from './render-map-thumbs.mjs';

const url = process.argv[2] ?? 'http://127.0.0.1:5187/preview.html';
const out = path.resolve('docs/reviews/bigupdate/b1/audio'); fs.mkdirSync(out, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-audio-b1-'));
assert.ok(profile.startsWith(path.join(os.tmpdir(), 'bb-audio-b1-')));
let chrome, cdp;
const results = [];
try {
  chrome = await launchChrome(findChrome(), profile, { hardware: true });
  cdp = await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 720, deviceScaleFactor: 1, mobile: false});
  await cdp.send('Page.navigate', { url });
  for (let i = 0; i < 200; i++) {
    if (await cdp.evalJs('Boolean(window.__b0?.ready)').catch(() => false)) break;
    await delay(100);
  }
  const cases = [
    ...['cam_ranh_sub', 'ha_long_bay', 'golden_bridge', 'fansipan_peak', 'cai_rang_market', 'hoi_an_lantern'].map(map => ({ map })),
    ...['tide_warn', 'wind_warn', 'ice_freeze', 'bridge_crack','gate_open','gate_closing','ball_pickup','ball_release','objective_score'].map(cue => ({ map: 'cam_ranh_sub', cue })),
    { map: 'cam_ranh_sub', muted: true }, { map: 'cam_ranh_sub', dispose: true },
    { map: 'cam_ranh_sub', musicOnly: true, mutedMusic: true },
    ...['ice_freeze','gate_open','gate_closing','ball_pickup','ball_release','objective_score'].flatMap(cue=>[
      {map:'cam_ranh_sub',cue,isolatedCue:true,mutedMusic:true},
      {map:'cam_ranh_sub',cue,isolatedCue:true,sfxMuted:true},
    ]),
  ];
  for (const item of cases) {
    const result = await cdp.evalJs(`(async () => {
      const { ProceduralSoundscape } = await import('/src/engine/soundscape.ts');
      const config = ${JSON.stringify(item)};
      const ctx = new OfflineAudioContext(1, 72000, 24000);
      const ambience = ctx.createGain(), music = ctx.createGain(), master = ctx.createGain();
      master.gain.value = config.muted ? 0 : 1;
      ambience.gain.value = config.musicOnly||config.sfxMuted ? 0 : 0.9;
      music.gain.value = config.mutedMusic ? 0 : 0.33;
      ambience.connect(master); music.connect(master); master.connect(ctx.destination);
      const synth = new ProceduralSoundscape(ctx, ambience, music);
      synth.update({mapId: config.map, hasWater: !['golden_bridge','fansipan_peak'].includes(config.map), night: config.map === 'hoi_an_lantern', rain: 0, snow: false, storm: 0, dawn: 0, windStrength: 0.2, boatDist: Infinity, boatSpeed: 0, inMatch: true});
      if(config.isolatedCue){
        // Suppress ambient/music beds so the assertion measures only the cue path.
        for(const bus of [synth.ambBus,synth.musBus]){bus.gain.cancelScheduledValues(0);bus.gain.value=0;}
      }
      if(config.cue) synth.triggerMechanicCue(config.cue);
      if(config.dispose) { synth.dispose(); synth.dispose(); synth.update({inMatch: true}); }
      const rendered = await ctx.startRendering(); const data = rendered.getChannelData(0);
      let energy = 0, peak = 0; const pcm = new Int16Array(data.length);
      for(let i=0;i<data.length;i++){ energy += data[i]*data[i]; peak = Math.max(peak, Math.abs(data[i])); pcm[i] = Math.round(Math.max(-1, Math.min(1, data[i])) * 32767); }
      synth.dispose();
      const bytes = new Uint8Array(pcm.buffer); let binary='';
      for(let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
      return {rms: Math.sqrt(energy/data.length), peak, pcm: btoa(binary)};
    })()`);
    if (item.muted || item.dispose || item.sfxMuted || (item.mutedMusic&&!item.isolatedCue)) assert.equal(result.rms, 0, 'Muted/disposed graph must be silent');
    else { assert.ok(result.rms > 0.0001); assert.ok(result.peak < 1, 'Audio must not clip'); }
    const name = item.cue ? item.cue+(item.isolatedCue?(item.sfxMuted?'-sfx-muted':'-music-muted'):'') : (item.muted ? 'muted' : item.dispose ? 'disposed' : item.mutedMusic ? 'both-buses-muted' : item.map);
    const pcm = Buffer.from(result.pcm, 'base64'), header = Buffer.alloc(44);
    header.write('RIFF'); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVEfmt ', 8);
    header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
    header.writeUInt32LE(24000, 24); header.writeUInt32LE(48000, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
    header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
    if (!item.muted && !item.dispose && !item.sfxMuted && (!item.mutedMusic||item.isolatedCue)) fs.writeFileSync(path.join(out, name + '.wav'), Buffer.concat([header, pcm]));
    results.push({ ...item, rms: result.rms, peak: result.peak }); console.log(`${name}: PASS`);
  }
  await cdp.evalJs(`(() => {
    window.__audioLive = {active: 0, started: 0};
    for (const name of ['createBufferSource', 'createOscillator']) {
      const original = AudioContext.prototype[name];
      AudioContext.prototype[name] = function(...args) {
        const node = original.apply(this, args), start = node.start.bind(node), stop = node.stop.bind(node);
        let active = false;
        const end = () => { if(active){active=false;window.__audioLive.active--;} };
        node.start = (...params) => {start(...params);active=true;window.__audioLive.active++;window.__audioLive.started++;};
        node.stop = (...params) => {stop(...params);end();};
        node.addEventListener('ended', end);
        return node;
      };
    }
  })()`);
  await cdp.evalJs("import('/src/engine/audio.ts').then(audio => { window.__testAudio = audio; })");
  await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: 20, y: 300, button: 'left', clickCount: 1});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: 20, y: 300, button: 'left', clickCount: 1});
  const lifecycle = await cdp.evalJs(`(async () => {
    const audio = window.__testAudio;
    const frame = {mapId: 'cam_ranh_sub', hasWater: true, night: false, rain: 0, snow: false, storm: 0, dawn: 0, windStrength: 0.2, boatDist: Infinity, boatSpeed: 0, inMatch: true};
    const cycles = [];
    for(let i=0;i<20;i++) {
      audio.updateSoundscape({...frame,mapId: i%2 ? 'hoi_an_lantern' : 'cam_ranh_sub'});
      audio.triggerMechanicAudio('tide_warn');
      const playing = window.__audioLive.active;
      audio.stopSoundscape();
      cycles.push({playing, afterStop: window.__audioLive.active});
    }
    return cycles;
  })()`);
  results.push({ lifecycle });
  assert.ok(lifecycle.every(cycle => cycle.playing >= 4 && cycle.afterStop === 0), JSON.stringify(lifecycle));
  console.log('live AudioContext: 20 open/close cycles PASS');
  assert.deepEqual(cdp.events.filter(e => e.method === 'Runtime.exceptionThrown'), []);
} finally {
  fs.writeFileSync(path.join(out, 'verification.json'), JSON.stringify({ date: new Date().toISOString(), results }, null, 2));
  cdp?.ws.close(); chrome?.proc.kill(); await delay(500); await removeDirRobust(profile);
}
