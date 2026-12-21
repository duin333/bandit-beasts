import type { MechanicSnapshot } from './mechanics';

const kinds = ['tide_submerge', 'wind_gust', 'break_floor', 'ice_cycle', 'floating_boats', 'score_ball', 'escape_gate', 'survival'] as const;
const hazards = ['water', 'gas', 'snow'] as const;
const phases = ['idle', 'warning', 'active'] as const;
const TAG = 0x4d;
export const MECHANICS_MAX_BYTES = 199;
type Identity = { id: string };

// Each packet has one epoch for all rows. Positions use centimeters and timers
// use float32. Roster ordinals keep UUIDs out of ordinary gameplay snapshots.
export function encodeMechanics(states: readonly MechanicSnapshot[], roster: readonly Identity[]) {
  const buffer = new ArrayBuffer(MECHANICS_MAX_BYTES);
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const encoder = new TextEncoder();
  let i = 0;
  const u8 = (n: number) => { view.setUint8(i, n); i++; };
  const u32 = (n: number) => { view.setUint32(i, n, true); i += 4; };
  const f32 = (n: number) => { view.setFloat32(i, n, true); i += 4; };
  const text = (s: string) => { const data = encoder.encode(s); u8(data.length); bytes.set(data, i); i += data.length; };
  const point = (p: readonly number[]) => {
    for (const n of p) { view.setInt16(i, Math.max(-32768, Math.min(32767, Math.round(n * 100))), true); i += 2; }
  };
  u8(TAG);
  u32(states[0]?.round ?? 0);
  u32(states[0]?.tick ?? 0);
  u8(states.length);
  for (const state of states) {
    if (state.round !== states[0].round || state.tick !== states[0].tick) throw Error('Mechanics rows must share a tick and round');
    text(state.id);
    const warningMask = state.kind === 'break_floor' && state.warningMask !== undefined;
    u8(kinds.indexOf(state.kind) | (phases.indexOf(state.phase) << 3) | (warningMask ? 32 : 0));
    f32(state.phaseLeft);
    switch (state.kind) {
      case 'survival':
        u8(hazards.indexOf(state.hazard));
        if (state.hazard === 'snow') {
          point(state.center);
          f32(state.radius);
        } else f32(state.height);
        break;
      case 'tide_submerge': f32(state.waterY); break;
      case 'break_floor':
        u32(state.brokenMask);
        if (state.warningMask !== undefined) u32(state.warningMask);
        break;
      case 'floating_boats':
        u8(state.positions.length);
        for (const p of state.positions) point(p);
        break;
      case 'score_ball': {
        point(state.p); point(state.v);
        const slot = state.carrier === null ? 255 : roster.findIndex(r => r.id === state.carrier);
        u8(slot < 0 ? 254 : slot);
        if (slot < 0) text(state.carrier!);
        break;
      }
      case 'escape_gate': u8(state.activeGateIdx); u8(Number(state.open)); break;
    }
  }
  return bytes.slice(0, i);
}

export function decodeMechanics(buffer: ArrayBuffer, offset: number, roster: readonly Identity[]): MechanicSnapshot[] {
  if (buffer.byteLength - offset > MECHANICS_MAX_BYTES) throw Error('Mechanics snapshot exceeds budget');
  const view = new DataView(buffer);
  const decoder = new TextDecoder();
  let i = offset;
  const u8 = () => view.getUint8(i++);
  const u32 = () => { const n = view.getUint32(i, true); i += 4; return n; };
  const f32 = () => { const n = view.getFloat32(i, true); i += 4; return n; };
  const text = () => { const n = u8(); const s = decoder.decode(new Uint8Array(buffer, i, n)); i += n; return s; };
  const cm = () => { const n = view.getInt16(i, true); i += 2; return n / 100; };
  const point = (): [number, number, number] => [cm(), cm(), cm()];
  if (u8() !== TAG) throw Error('Unknown mechanics snapshot tag');
  const round = u32(), tick = u32(), count = u8();
  const states: MechanicSnapshot[] = [];
  for (let n = 0; n < count; n++) {
    const id = text(), flags = u8();
    const kind = kinds[flags & 7], phase = phases[(flags >> 3) & 3];
    if (!kind || !phase) throw Error('Unknown mechanic kind or phase');
    const base = { id, round, tick, phase, phaseLeft: f32() };
    switch (kind) {
      case 'survival': {
        const hazard = hazards[u8()];
        if (!hazard) throw Error('Unknown survival hazard');
        if (hazard === 'snow') states.push({ ...base, kind, hazard, center: [cm(), cm()], radius: f32() });
        else states.push({ ...base, kind, hazard, height: f32() });
        break;
      }
      case 'tide_submerge': states.push({ ...base, kind, waterY: f32() }); break;
      case 'break_floor': states.push({ ...base, kind, brokenMask: u32(), ...(flags & 32 ? { warningMask: u32() } : {}) }); break;
      case 'floating_boats': states.push({ ...base, kind, positions: Array.from({ length: u8() }, point) }); break;
      case 'score_ball': {
        const p = point(), v = point(), slot = u8();
        const carrier = slot === 254 ? text() : roster[slot]?.id ?? null;
        states.push({ ...base, kind, p, v, carrier });
        break;
      }
      case 'escape_gate': states.push({ ...base, kind, activeGateIdx: u8(), open: !!u8() }); break;
      default: states.push({ ...base, kind });
    }
  }
  if (i !== view.byteLength) throw Error('Trailing data in mechanics snapshot');
  return states;
}
