// Âm thanh tổng hợp bằng WebAudio: không cần file, tải 0 KB. Thay bằng file .ogg sau nếu muốn.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem("bb.mute") === "1";

/** iOS/Chrome yêu cầu unlock AudioContext ở lần chạm/click đầu tiên */
export function unlockAudio() {
  if (ctx) return void ctx.resume();
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}
addEventListener("pointerdown", unlockAudio, { once: false });
addEventListener("keydown", unlockAudio);

export function toggleMute() {
  muted = !muted;
  localStorage.setItem("bb.mute", muted ? "1" : "0");
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.3, slideTo?: number, delay = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.3, lowpass = 1200) {
  if (!ctx || !master) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start();
}

/** vol theo khoảng cách tới camera (0..1) */
export const sfx = {
  hit: (v = 1) => { noise(0.12, 0.5 * v, 900); tone(140, 0.15, "sine", 0.5 * v, 60); },
  daze: (v = 1) => { tone(700, 0.5, "triangle", 0.25 * v, 180); tone(900, 0.35, "sine", 0.12 * v, 1300, 0.1); },
  pickup: (v = 1) => { tone(1100, 0.07, "square", 0.08 * v); tone(1650, 0.1, "square", 0.08 * v, undefined, 0.06); },
  deposit: (v = 1) => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, "triangle", 0.18 * v, undefined, i * 0.07)),
  steal: (v = 1) => { tone(300, 0.25, "sawtooth", 0.15 * v, 900); [880, 1175].forEach((f, i) => tone(f, 0.12, "square", 0.1 * v, undefined, 0.2 + i * 0.1)); },
  alarm: () => [0, 0.25].forEach((d) => tone(880, 0.18, "square", 0.12, 660, d)),
  ringout: (v = 1) => { noise(0.5, 0.35 * v, 500); tone(400, 0.4, "sine", 0.2 * v, 80); },
  jump: (v = 1) => tone(320, 0.12, "sine", 0.1 * v, 640),
  throw: (v = 1) => { noise(0.25, 0.25 * v, 2500); tone(500, 0.25, "triangle", 0.12 * v, 200); },
  shield: (v = 1) => tone(1500, 0.3, "sine", 0.2 * v, 2200),
  pop: (v = 1) => { noise(0.08, 0.4 * v, 4000); tone(900, 0.1, "sine", 0.15 * v, 300); },
  lightning: (v = 1) => { noise(0.6, 0.6 * v, 3000); tone(80, 0.6, "sawtooth", 0.25 * v, 40); },
  vote: () => tone(660, 0.1, "triangle", 0.15),
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, "triangle", 0.2, undefined, i * 0.12)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.4, "triangle", 0.18, undefined, i * 0.18)),
};
