/**
 * 100% Procedural Web Audio API Soundscape & Adaptive Music (zero external audio files),
 * inspired by Tidewright 60-audio.js:
 * - Synthesized wind, sea/river waves, rain, delayed rolling thunder, boat flyby wake
 * - Contextual map mechanic cues (tide horn, wind gust sweep, ice freeze chime, wooden bridge crack)
 * - Adaptive 6/8 procedural music shifting between Vietnamese pentatonic, D Dorian (storm/night), and D Major (dawn/clear)
 */

export type SoundscapeMode = "pentatonic" | "dorian" | "major";
export type {MechanicCue as MechanicAudioCue} from './mechanic-cues';
import type {MechanicCue as MechanicAudioCue} from './mechanic-cues';

export interface SoundscapeFrame {
  mapId: string;
  hasWater: boolean;
  night: boolean;
  rain: number;           // 0..1
  snow: boolean;
  windStrength: number;   // 0..1.5 (spikes during Golden Bridge wind_gust or Fansipan alpine wind)
  storm: number;          // 0..1
  dawn: number;           // 0..1 (shifts D Dorian -> D Major)
  boatDist: number;       // nearest roaming boat distance in meters (Infinity if none)
  boatSpeed: number;      // nearest roaming boat speed in m/s
  inMatch: boolean;
}

const mtof = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// Curated 4-bar progressions per harmonic mood (MIDI note numbers)
const PROGRESSIONS: Record<SoundscapeMode, { bass: number; arp: number[]; pad: number[] }[]> = {
  pentatonic: [
    { bass: 38, arp: [50, 57, 62, 64, 69, 74], pad: [50, 57, 62] }, // D5/add9
    { bass: 43, arp: [55, 59, 62, 67, 69, 74], pad: [55, 59, 62] }, // G
    { bass: 45, arp: [57, 62, 64, 69, 71, 76], pad: [57, 64, 69] }, // A sus4/add9
    { bass: 38, arp: [50, 57, 64, 69, 74, 76], pad: [50, 57, 62] }, // D
  ],
  dorian: [
    { bass: 38, arp: [50, 57, 62, 65, 69, 74], pad: [50, 57, 65] }, // Dm
    { bass: 36, arp: [48, 55, 60, 64, 67, 72], pad: [48, 55, 64] }, // C
    { bass: 43, arp: [55, 59, 62, 67, 71, 74], pad: [55, 59, 62] }, // G (Dorian bright IV!)
    { bass: 45, arp: [57, 60, 64, 69, 72, 76], pad: [57, 60, 64] }, // Am
  ],
  major: [
    { bass: 38, arp: [50, 57, 62, 66, 69, 74], pad: [50, 57, 66] }, // D
    { bass: 43, arp: [55, 59, 62, 67, 71, 74], pad: [55, 59, 67] }, // G
    { bass: 47, arp: [59, 62, 66, 71, 74, 78], pad: [59, 62, 66] }, // Bm
    { bass: 45, arp: [57, 61, 64, 69, 73, 76], pad: [57, 61, 64] }, // A
  ],
};

export function pickSoundscapeMode(frame: Pick<SoundscapeFrame, "mapId" | "night" | "storm" | "dawn">): SoundscapeMode {
  if (frame.dawn >= 0.55) return "major";
  if (frame.night || frame.storm >= 0.42 || frame.mapId === "cam_ranh_sub" || frame.mapId === "hoi_an_lantern" || frame.mapId === "fansipan_peak") {
    return "dorian";
  }
  return "pentatonic";
}

function makeNoiseBuffer(ctx: BaseAudioContext, seconds: number, pink: boolean): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let seed = pink ? 0x13579bdf : 0x2468ace1;
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = (seed / 2147483648) - 1;
    if (!pink) {
      data[i] = white * 0.65;
    } else {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
  }
  return buf;
}

function makeImpulseBuffer(ctx: BaseAudioContext, seconds = 1.6): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  let seed = 0x51a7c3d9;
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const n = (seed / 2147483648) - 1;
      const env = Math.pow(1 - i / length, 2.6);
      out[i] = n * env * 0.28;
    }
  }
  return buf;
}

export class ProceduralSoundscape {
  private readonly ambBus: GainNode;
  private readonly musBus: GainNode;
  private readonly musDuck: GainNode;
  private readonly sfxBus: GainNode;
  private readonly reverbSend: GainNode;
  private readonly windGain: GainNode;
  private readonly windFilter: BiquadFilterNode;
  private readonly waterGain: GainNode;
  private readonly waterFilter: BiquadFilterNode;
  private readonly rainGain: GainNode;
  private readonly boatGain: GainNode;
  private readonly pinkBuf: AudioBuffer;
  private readonly whiteBuf: AudioBuffer;
  private active = false;
  private stepIdx = 0;
  private nextBeatAt = 0;
  private sources = new Set<AudioScheduledSourceNode>();
  private output: AudioNode;
  private disposed = false;
  private track<T extends AudioScheduledSourceNode>(source: T): T {
    this.sources.add(source);
    source.onended = () => { source.disconnect(); this.sources.delete(source); };
    return source;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.active = false;
    for (const source of this.sources) { try { source.stop(); } catch { /* already ended */ } source.disconnect(); }
    this.sources.clear();
    this.ambBus.disconnect(); this.sfxBus.disconnect(); this.musBus.disconnect();
    this.reverbSend.disconnect(); this.output.disconnect();
  }
  private mode: SoundscapeMode = "pentatonic";

  constructor(private readonly ctx: BaseAudioContext, ambDest: AudioNode, musDest: AudioNode) {
    this.pinkBuf = makeNoiseBuffer(ctx, 4.0, true);
    this.whiteBuf = makeNoiseBuffer(ctx, 3.0, false);

    // Master polish chain: 28Hz HPF -> gentle compressor -> destination
    const hpf = ctx.createBiquadFilter();
    hpf.type = "highpass";
    hpf.frequency.value = 28;
    const comp = ctx.createDynamicsCompressor();
    this.output = comp;
    comp.threshold.value = -16;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.015;
    comp.release.value = 0.22;
    hpf.connect(comp).connect(ambDest);

    this.ambBus = ctx.createGain();
    this.ambBus.gain.value = 0;
    this.ambBus.connect(hpf);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.85;
    this.sfxBus.connect(hpf);

    this.musBus = ctx.createGain();
    this.musBus.gain.value = 0;
    this.musDuck = ctx.createGain();
    this.musDuck.gain.value = 1;
    this.musBus.connect(this.musDuck).connect(musDest);

    // Light algorithmic reverb for music & cues
    const rev = ctx.createConvolver();
    rev.buffer = makeImpulseBuffer(ctx, 1.5);
    const revGain = ctx.createGain();
    revGain.gain.value = 0.24;
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.35;
    this.reverbSend.connect(rev).connect(revGain).connect(hpf);

    // 1) Wind bed (pink noise -> resonant bandpass swept by wind strength)
    const windSrc = this.track(ctx.createBufferSource());
    windSrc.buffer = this.pinkBuf;
    windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 1.8;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter).connect(this.windGain).connect(this.ambBus);
    windSrc.start();

    // 2) Ocean / river water bed (pink noise -> lowpass modulated by slow swell)
    const waterSrc = this.track(ctx.createBufferSource());
    waterSrc.buffer = this.pinkBuf;
    waterSrc.loop = true;
    this.waterFilter = ctx.createBiquadFilter();
    this.waterFilter.type = "lowpass";
    this.waterFilter.frequency.value = 420;
    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0;
    waterSrc.connect(this.waterFilter).connect(this.waterGain).connect(this.ambBus);
    waterSrc.start();

    // 3) Rain patter bed (white noise -> highpass)
    const rainSrc = this.track(ctx.createBufferSource());
    rainSrc.buffer = this.whiteBuf;
    rainSrc.loop = true;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = "bandpass";
    rainHp.frequency.value = 3400;
    rainHp.Q.value = 0.7;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainHp).connect(this.rainGain).connect(this.ambBus);
    rainSrc.start();

    // 4) Boat wake water-rush bed (scaled by proximity of nearest roaming boat)
    const boatSrc = this.track(ctx.createBufferSource());
    boatSrc.buffer = this.pinkBuf;
    boatSrc.loop = true;
    const boatBp = ctx.createBiquadFilter();
    boatBp.type = "bandpass";
    boatBp.frequency.value = 760;
    boatBp.Q.value = 1.2;
    this.boatGain = ctx.createGain();
    this.boatGain.gain.value = 0;
    boatSrc.connect(boatBp).connect(this.boatGain).connect(this.ambBus);
    boatSrc.start();
  }

  update(frame: SoundscapeFrame) {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    const on = frame.inMatch;
    this.active = on;
    this.ambBus.gain.setTargetAtTime(on ? 0.52 : 0, now, 0.25);
    this.musBus.gain.setTargetAtTime(on ? 0.36 : 0, now, 0.35);
    if (!on) return;

    this.mode = pickSoundscapeMode(frame);

    // Smoothly modulate wind, water, rain & boat wake beds
    const wind = Math.max(0.08, Math.min(1.5, frame.windStrength + frame.storm * 0.55));
    const swell = 0.75 + 0.25 * Math.sin(now * 0.65);
    this.windFilter.frequency.setTargetAtTime(240 + wind * 580 + (frame.snow ? 220 : 0), now, 0.18);
    this.windGain.gain.setTargetAtTime(Math.min(0.45, 0.08 + wind * 0.22), now, 0.18);

    const waterLvl = frame.hasWater ? (0.14 + frame.storm * 0.14) * swell : 0;
    this.waterFilter.frequency.setTargetAtTime(300 + frame.storm * 360 + swell * 120, now, 0.22);
    this.waterGain.gain.setTargetAtTime(waterLvl, now, 0.22);

    const rainLvl = frame.snow ? 0 : Math.min(0.32, frame.rain * 0.30);
    this.rainGain.gain.setTargetAtTime(rainLvl, now, 0.2);

    const boatProx = frame.hasWater && Number.isFinite(frame.boatDist) ? Math.max(0, 1 - frame.boatDist / 42) : 0;
    const boatLvl = boatProx * boatProx * Math.min(1, frame.boatSpeed / 3.0) * 0.22;
    this.boatGain.gain.setTargetAtTime(boatLvl, now, 0.16);

    // Schedule adaptive 6/8 procedural music notes (lightweight lookahead)
    if (this.nextBeatAt < now - 0.5) this.nextBeatAt = now + 0.05;
    while (this.nextBeatAt < now + 0.28) {
      this.scheduleMusicStep(this.nextBeatAt, this.stepIdx++);
      this.nextBeatAt += 0.34; // ~176 eighth-notes/min -> gentle 6/8 flow
    }
  }

  private scheduleMusicStep(t: number, step: number) {
    const prog = PROGRESSIONS[this.mode];
    const bar = Math.floor(step / 6) % prog.length;
    const beat = step % 6;
    const ch = prog[bar];

    // Beat 0: warm cello/bass root + soft pad triad
    if (beat === 0) {
      this.playVoice(mtof(ch.bass), t, 1.85, "triangle", 0.16, 480);
      for (let i = 0; i < ch.pad.length; i++) {
        this.playVoice(mtof(ch.pad[i]), t, 1.95, "sine", 0.042, 1200);
      }
    }
    // Plucked harp / đàn tranh arpeggio on 6/8 subdivisions
    if (beat === 0 || beat === 2 || beat === 3 || beat === 5) {
      const note = ch.arp[(bar * 3 + beat) % ch.arp.length];
      this.playPluck(mtof(note), t, beat === 0 || beat === 3 ? 0.095 : 0.062);
    }
  }

  private playVoice(freq: number, t: number, dur: number, type: OscillatorType, amp: number, lpfHz: number) {
    const osc = this.track(this.ctx.createOscillator());
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const flt = this.ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(lpfHz, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt).connect(g).connect(this.musBus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private playPluck(freq: number, t: number, amp: number, output=this.musBus) {
    const osc = this.track(this.ctx.createOscillator());
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    const flt = this.ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(freq * 3.8, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.1), t + 0.55);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    osc.connect(flt).connect(g).connect(output);
    osc.start(t);
    osc.stop(t + 1.0);
  }

  private duckMusic(at: number, holdSec: number, depth = 0.45) {
    this.musDuck.gain.setTargetAtTime(depth, at, 0.04);
    this.musDuck.gain.setTargetAtTime(1.0, at + holdSec, 0.45);
  }

  /** Delayed rolling thunder rumble synced with sky lightning flash. */
  triggerThunder(delaySec = 0.65, intensity = 0.85) {
    if (!this.active) return;
    const t = this.ctx.currentTime + Math.max(0.05, delaySec);
    const src = this.track(this.ctx.createBufferSource());
    src.buffer = this.pinkBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(420 * intensity + 140, t);
    lp.frequency.exponentialRampToValueAtTime(68, t + 2.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.42 * intensity, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.9);
    src.connect(lp).connect(g).connect(this.sfxBus);
    g.connect(this.reverbSend);
    src.start(t);
    src.stop(t + 3.0);
    this.duckMusic(t, 1.4, 0.5);
  }

  /** Contextual procedural cue for map mechanics (tide, wind gust, ice freeze, bridge crack). */
  triggerMechanicCue(cue: MechanicAudioCue) {
    if (!this.active) return;
    const t = this.ctx.currentTime + 0.02;
    if (cue === "tide_warn") {
      // Deep naval foghorn / harbour bell warning
      const osc = this.track(this.ctx.createOscillator());
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.linearRampToValueAtTime(104, t + 1.3);
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 340;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.20, t + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      osc.connect(lp).connect(g).connect(this.sfxBus);
      g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + 1.55);
      this.duckMusic(t, 1.0, 0.55);
    } else if (cue === "wind_warn") {
      // Rising whistling mountain gust sweep (Golden Bridge)
      const src = this.track(this.ctx.createBufferSource());
      src.buffer = this.pinkBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 4.5;
      bp.frequency.setValueAtTime(320, t);
      bp.frequency.exponentialRampToValueAtTime(1350, t + 1.1);
      bp.frequency.exponentialRampToValueAtTime(480, t + 2.0);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.65);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
      src.connect(bp).connect(g).connect(this.sfxBus);
      src.start(t);
      src.stop(t + 2.15);
    } else if (cue === "ice_freeze") {
      // Crystalline high chime shimmer (Fansipan Peak)
      for (const [idx, midi] of [84, 91, 98].entries()) {
        this.playPluck(mtof(midi), t + idx * 0.075, 0.085,this.sfxBus);
      }
    } else if(cue==='gate_open'){
      [72,79,84].forEach((midi,index)=>this.playPluck(mtof(midi),t+index*.10,.075,this.sfxBus));
    } else if(cue==='gate_closing'){
      [65,60].forEach((midi,index)=>this.playPluck(mtof(midi),t+index*.14,.10,this.sfxBus));
    } else if(cue==='objective_score'){
      [76,79,84].forEach((midi,index)=>this.playPluck(mtof(midi),t+index*.09,.09,this.sfxBus));
    } else if(cue==='ball_pickup'||cue==='ball_release'){
      this.playPluck(mtof(cue==='ball_pickup'?76:64),t,.09,this.sfxBus);
    } else if (cue === "bridge_crack") {
      // Percussive wooden plank creak/crack (Ha Long Bay)
      const src = this.track(this.ctx.createBufferSource());
      src.buffer = this.whiteBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(520, t);
      bp.frequency.exponentialRampToValueAtTime(160, t + 0.28);
      bp.Q.value = 2.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      src.connect(bp).connect(g).connect(this.sfxBus);
      src.start(t);
      src.stop(t + 0.35);
    }
  }
}
