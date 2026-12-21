// Âm thanh: file .ogg trong public/assets/audio (Kenney + nhạc menu của chủ dự án) + soundscape WebAudio procedural.
import { ProceduralSoundscape, type SoundscapeFrame, type MechanicAudioCue } from './soundscape';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let ambientGain: GainNode | null = null;
let soundscape: ProceduralSoundscape | null = null;
let soundscapeMap: string | null = null;

export function stopSoundscape() {
  soundscape?.dispose(); soundscape = null; soundscapeMap = null;
}
export function updateSoundscape(frame: SoundscapeFrame) {
  if (!frame.inMatch) { stopSoundscape(); return; }
  if (!ctx || !ambientGain || !musicGain) return;
  if (soundscapeMap !== frame.mapId) stopSoundscape();
  if (!soundscape) {
    soundscape = new ProceduralSoundscape(ctx, ambientGain, musicGain);
    soundscapeMap = frame.mapId;
  }
  soundscape.update(frame);
}
export function triggerThunderAudio(delaySec = 0.65, intensity = 0.85) {
  if (!document.hidden && ctx?.state === 'running') soundscape?.triggerThunder(delaySec, intensity);
}
export function triggerMechanicAudio(cue: MechanicAudioCue) {
  if (!document.hidden && ctx?.state === 'running') soundscape?.triggerMechanicCue(cue);
}
export function playExposureCue(kind: 'water' | 'snow' | 'gas', intensity: number) {
  if (!ctx || !ambientGain || document.hidden || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0, t);
  envelope.gain.linearRampToValueAtTime(0.06 + intensity * 0.08, t + 0.06);
  envelope.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  envelope.connect(ambientGain);
  if (kind === 'gas') {
    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.45), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const breath = ctx.createBufferSource();
    breath.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + 0.35);
    breath.connect(filter).connect(envelope);
    breath.start(t);
    return;
  }
  const tone = ctx.createOscillator();
  tone.frequency.setValueAtTime(kind === 'snow' ? 1280 : 125, t);
  tone.frequency.exponentialRampToValueAtTime(kind === 'snow' ? 1820 : 48, t + 0.26);
  tone.connect(envelope);
  tone.start(t);
  tone.stop(t + 0.46);
}

let muted = localStorage.getItem("bb.mute") === "1";
let volumes = { master: 0.8, sfx: 0.9, music: 0.6 };
const buffers = new Map<string, AudioBuffer>();
const loading = new Map<string, Promise<AudioBuffer | null>>();
const NAMES = ["ui_click", "ui_hover", "ui_back", "ui_open", "ui_ok", "ui_error", "ui_toggle", "ui_select", "hit", "hit_heavy", "daze", "ringout", "shield", "pop", "lightning", "land", "step", "pickup", "deposit", "steal", "jump", "throw", "chest", "win", "lose", "alarm"];

export function setVolumes(m: number, s: number, mu?: number) {
  volumes = { master: m, sfx: s, music: mu ?? volumes.music };
  if (master) master.gain.value = muted ? 0 : volumes.master;
  if (musicGain) musicGain.gain.value = volumes.music * 0.55;
  if (ambientGain) ambientGain.gain.value = volumes.sfx;
}

function load(name: string): Promise<AudioBuffer | null> {
  const hit = loading.get(name);
  if (hit) return hit;
  const p = (async () => {
    if (!ctx) return null;
    try {
      const res = await fetch(`/assets/audio/${name}.ogg`);
      const buf = await ctx.decodeAudioData(await res.arrayBuffer());
      buffers.set(name, buf);
      return buf;
    } catch { return null; }
  })();
  loading.set(name, p);
  return p;
}

/** Tab ẩn: tạm dừng âm thanh; quay lại thì phát tiếp */
export function setAudioPaused(p: boolean) { if (!ctx) return; if (p) void ctx.suspend(); else void ctx.resume(); }

/** iOS/Chrome yêu cầu unlock AudioContext ở lần chạm/click đầu tiên */
export function unlockAudio() {
  if (ctx) return void ctx.resume();
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : volumes.master;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = volumes.music * 0.55;
  musicGain.connect(master);
  ambientGain = ctx.createGain(); ambientGain.gain.value = volumes.sfx; ambientGain.connect(master);
  NAMES.forEach((n) => void load(n));
  if (wantMusic) startMusic();
}
addEventListener("pointerdown", unlockAudio);
addEventListener("keydown", unlockAudio);

export function toggleMute() {
  muted = !muted;
  localStorage.setItem("bb.mute", muted ? "1" : "0");
  if (master) master.gain.value = muted ? 0 : volumes.master;
  dispatchEvent(new Event('bb:mute'));
  return muted;
}

function play(name: string, vol = 1, rate = 1) {
  if (!ctx || !master) return;
  const b = buffers.get(name);
  if (!b) { void load(name); return; }
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
  const g = ctx.createGain();
  g.gain.value = vol * volumes.sfx;
  src.connect(g).connect(master);
  src.start();
}

// ---- nhạc nền menu (lặp) ----
let wantMusic = false;
let musicSrc: AudioBufferSourceNode | null = null;
async function startMusic() {
  if (!ctx || !musicGain || musicSrc) return;
  const b = await load("menu");
  if (!b || !wantMusic || musicSrc || !ctx || !musicGain) return;
  const src = ctx.createBufferSource();
  src.buffer = b; src.loop = true;
  src.connect(musicGain); src.start();
  musicSrc = src;
}
export function menuMusic(on: boolean) {
  wantMusic = on;
  if (on) void startMusic();
  else if (musicSrc) { try { musicSrc.stop(); } catch { /* đã dừng */ } musicSrc = null; }
}

/** vol theo khoảng cách tới camera (0..1) */
export const sfx = {
  hit: (v = 1) => play(v > 0.8 ? "hit_heavy" : "hit", 0.9 * v),
  blast: (v = 1) => play("hit_heavy", 0.95 * v, 0.72),
  bombBeep: (v = 1, urgency = 0) => play("ui_select", 0.55 * v, 1 + urgency),
  daze: (v = 1) => play("daze", 0.7 * v),
  pickup: (v = 1) => play("pickup", 0.8 * v),
  deposit: (v = 1) => { play("deposit", 0.9 * v); play("chest", 0.6 * v); },
  steal: (v = 1) => play("steal", 0.9 * v),
  alarm: () => play("alarm", 0.7),
  ringout: (v = 1) => play("ringout", 0.9 * v),
  jump: (v = 1) => play("jump", 0.6 * v),
  throw: (v = 1) => play("throw", 0.8 * v),
  shield: (v = 1) => play("shield", 0.8 * v),
  pop: (v = 1) => play("pop", 0.8 * v),
  lightning: (v = 1) => play("lightning", 1 * v),
  land: (v = 1) => play("land", 0.8 * v),
  step: (v = 1) => play("step", 0.4 * v),
  vote: () => play("ui_select", 0.8),
  win: () => play("win", 0.9),
  lose: () => play("lose", 0.9),
  ui: {
    click: () => play("ui_click", 0.7), hover: () => play("ui_hover", 0.35), back: () => play("ui_back", 0.7),
    open: () => play("ui_open", 0.7), ok: () => play("ui_ok", 0.8), error: () => play("ui_error", 0.7),
    toggle: () => play("ui_toggle", 0.7), select: () => play("ui_select", 0.7),
  },
};
