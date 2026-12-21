// Mã hóa snapshot nhị phân (mục 5.3): vị trí 16 bit/trục, quaternion 4×int16, cờ bitfield.
// Phần hiếm (fx, hazards, zone…) để JSON ở đuôi gói. Danh tính người chơi gửi riêng qua message "roster".
import type { AnimalId } from "./animals";
import type { SkinId } from "./skins";
import type { FrameId, FxId, FxSlots } from "./cosmetics";
import { TREASURE_KINDS, WEAPON_KINDS, type EquippedLootVisual, type MimicState, type PlayerSnap, type PowerWeaponSnap, type Snapshot, type TreasureSnap, type TreasureState } from "./protocol";

import { decodeMechanics, encodeMechanics } from "./mechanics-codec";

const TSTATES: TreasureState[] = ["incoming", "ground", "carried", "selling", "thrown"];

export interface RosterEntry { id: string; name: string; team: number; animal: AnimalId; bot: boolean; skin?: SkinId; frame?: FrameId; fx?: FxId; fxSlots?: FxSlots; avatar?: string; equippedItem?: EquippedLootVisual | null; vipRank?: 1 | 2 | 3 }

const POS_RANGE = 128; // ±128m → bước ~3.9mm
const qp = (v: number) => Math.max(-32767, Math.min(32767, Math.round((v / POS_RANGE) * 32767)));
const dp = (v: number) => (v / 32767) * POS_RANGE;
const qq = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
const dq = (v: number) => v / 32767;

const qv = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v * 512))); // ±64 m/s, bước 2mm/s
const dv = (v: number) => v / 512;
export const SNAP_HZ_TICKS = 60; // thời gian snapshot gửi dạng số tick nguyên (60/s): không tích lũy sai số float32
const F = { dazed: 1, dead: 2, punching: 4, marked: 8, invis: 16, weapon: 32, bot: 64, treasure: 128 };
const F2_SUBMERGE = 32; // optional uint8 quantized submergeRatio (0..255) immediately after stam
export const SNAP_TAG = 0x53; // 'S'
const F2_EXPOSURE = 64;
const F2_HAZARD_KO = 128;

export function encodeSnapshot(s: Snapshot, roster: RosterEntry[]): Uint8Array {
  const idx = new Map(roster.map((r, i) => [r.id, i]));
  const sold = s.vaults.some(v => v.sold !== undefined && v.sold !== v.bank) ? s.vaults.map(v => v.sold ?? v.bank) : undefined;
  const power: [number, PowerWeaponSnap | undefined, number | undefined][] = [];
  for (let i = 0; i < s.players.length; i++) {
    const p = s.players[i];
    if (p.pw || p.bombT !== undefined) power.push([i, p.pw, p.bombT]);
  }
  const mimics: [number, MimicState, number][] = [];
  for (const t of s.treasures) if (t.isMimic) mimics.push([t.id, t.mimicState ?? "idle", t.mimicYaw ?? 0]);
  const tail = new TextEncoder().encode(JSON.stringify({
    sold, fx: s.fx, hazards: s.hazards, zone: s.zone, collapsed: s.collapsed,
    powerPads: s.powerPads, projectiles: s.projectiles, modeState: s.modeState,
    power: power.length ? power : undefined, mimics: mimics.length ? mimics : undefined,
  }));
  const mechanics = s.mechanics && encodeMechanics(s.mechanics, roster);
  const playerBytes = s.players.reduce((sum, p) =>
    sum + 29 + Number((p.submergeRatio ?? 0) > 0) + Number((p.exposure ?? 0) > 0), 0);
  const size = 1 + 4 + 4 + 1 + playerBytes + 2 + s.coins.length * 12 + 4 * 5 + 1 + s.treasures.length * 19 + 4 + tail.length + (mechanics?.length ?? 0);
  const buf = new ArrayBuffer(size);
  const v = new DataView(buf);
  let o = 0;
  v.setUint8(o, SNAP_TAG); o += 1;
  v.setUint32(o, Math.round(s.time * SNAP_HZ_TICKS) >>> 0, true); o += 4;
  v.setUint32(o, s.ackSeq >>> 0, true); o += 4; // offset 5: server vá theo từng người nhận
  v.setUint8(o, s.players.length); o += 1;
  for (const p of s.players) {
    v.setUint8(o, idx.get(p.id) ?? 255); o += 1;
    for (const c of p.p) { v.setInt16(o, qp(c), true); o += 2; }
    for (const c of p.q) { v.setInt16(o, qq(c), true); o += 2; }
    for (const c of p.v ?? [0, 0, 0]) { v.setInt16(o, qv(c), true); o += 2; }
    v.setUint16(o, Math.min(65535, p.carry), true); o += 2;
    const flags = (p.dazed ? F.dazed : 0) | (p.dead ? F.dead : 0) | (p.punching ? F.punching : 0) | (p.marked ? F.marked : 0) | (p.invis ? F.invis : 0) | (p.weapon ? F.weapon : 0) | (p.bot ? F.bot : 0) | (p.treasure ? F.treasure : 0);
    v.setUint8(o, flags); o += 1;
    v.setUint8(o, p.grabbing ? idx.get(p.grabbing) ?? 255 : 255); o += 1;
    v.setUint8(o, Math.round(p.stealing * 255)); o += 1;
    v.setUint8(o, Math.round(p.scale * 50)); o += 1;
    const hasSubmerge = (p.submergeRatio ?? 0) > 0;
    const exposure = Math.min(1, p.exposure ?? 0);
    const extraFlags = (p.hang ? 1 : 0) | (Math.max(0, WEAPON_KINDS.indexOf(p.wk ?? "fish")) << 1)
      | (p.diving ? 16 : 0) | (hasSubmerge ? F2_SUBMERGE : 0)
      | (exposure > 0 ? F2_EXPOSURE : 0) | (p.hazardKO ? F2_HAZARD_KO : 0);
    v.setUint8(o++, extraFlags);
    v.setUint8(o, Math.max(0, Math.min(255, Math.round(p.stam ?? 0)))); o += 1;
    if (hasSubmerge) { v.setUint8(o, Math.max(1, Math.min(255, Math.round(Math.min(1, p.submergeRatio!) * 255)))); o += 1; }
    if (exposure > 0) v.setUint8(o++, Math.max(1, Math.round(exposure * 255)));
  }
  v.setUint16(o, s.coins.length, true); o += 2;
  for (const c of s.coins) {
    v.setUint32(o, c.id, true); o += 4;
    for (const x of c.p) { v.setInt16(o, qp(x), true); o += 2; }
    v.setUint16(o, Math.min(65535, c.v), true); o += 2;
  }
  for (let i = 0; i < 4; i++) {
    const vt = s.vaults[i];
    v.setUint32(o, Math.max(0, vt?.bank ?? 0), true); o += 4;
    v.setUint8(o, !vt ? 255 : vt.cracked ? 1 : 0); o += 1;
  }
  v.setUint8(o, s.treasures.length); o += 1;
  for (const t of s.treasures) {
    v.setUint16(o, t.id & 0xffff, true); o += 2;
    v.setUint8(o, Math.max(0, TSTATES.indexOf(t.state))); o += 1;
    for (const c of t.p) { v.setInt16(o, qp(c), true); o += 2; }
    v.setUint8(o, t.carrier ? idx.get(t.carrier) ?? 255 : 255); o += 1;
    v.setUint8(o, t.sellTeam + 1); o += 1;
    v.setUint8(o, Math.round(Math.max(0, Math.min(1, t.sellProgress)) * 255)); o += 1;
    v.setUint16(o, (t.value & 0xff) | (Math.max(0, TREASURE_KINDS.indexOf(t.kind ?? "normal")) << 8), true); o += 2; // byte thấp = value, byte cao = loại rương
    v.setFloat32(o, t.landAt, true); o += 4;
    v.setUint8(o, t.stolenFrom + 1); o += 1;
  }
  v.setUint32(o, tail.length, true); o += 4;
  new Uint8Array(buf, o).set(tail);
  if (mechanics) new Uint8Array(buf, o + tail.length).set(mechanics);
  return new Uint8Array(buf);
}

// ---- D1: nén delta giữa hai gói liên tiếp của CÙNG một kết nối (WebSocket có thứ tự, không mất gói) ----
// Gói delta = [0x44][độ dài gói đầy đủ u32] rồi các đoạn (số byte giống nhau varint, số byte khác varint, các byte XOR).
// Phần dài hơn gói trước được coi như XOR với 0. Gói đầu tiên và mỗi DELTA_KEY_EVERY gói là gói đầy đủ (keyframe).
export const DELTA_TAG = 0x44; // 'D'
export const DELTA_KEY_EVERY = 40; // ≈ 2 giây ở 20 Hz
const putVar = (out: number[], n: number) => { while (n >= 128) { out.push((n & 127) | 128); n >>>= 7; } out.push(n); };
export function encodeDelta(prev: Uint8Array, cur: Uint8Array): Uint8Array {
  const out: number[] = [DELTA_TAG, cur.length & 255, (cur.length >> 8) & 255, (cur.length >> 16) & 255, (cur.length >>> 24) & 255];
  let i = 0;
  const x = (k: number) => cur[k] ^ (k < prev.length ? prev[k] : 0);
  while (i < cur.length) {
    let z = 0; while (i + z < cur.length && x(i + z) === 0) z++;
    i += z;
    let j = i; // đoạn khác: kết thúc khi gặp ≥ 3 byte giống liên tiếp (rẻ hơn mở đoạn mới) hoặc hết gói
    while (j < cur.length) { if (x(j) === 0) { let k = j; while (k < cur.length && x(k) === 0 && k - j < 3) k++; if (k - j >= 3 || k >= cur.length) break; j = k; } else j++; }
    putVar(out, z); putVar(out, j - i);
    for (let k = i; k < j; k++) out.push(x(k));
    i = j;
  }
  return Uint8Array.from(out);
}
export function applyDelta(prev: Uint8Array, d: Uint8Array): Uint8Array {
  const len = (d[1] | (d[2] << 8) | (d[3] << 16) | (d[4] << 24)) >>> 0;
  const out = new Uint8Array(len);
  let o = 5, i = 0;
  const getVar = () => { let n = 0, sh = 0, b: number; do { b = d[o++]; n |= (b & 127) << sh; sh += 7; } while (b & 128); return n >>> 0; };
  while (o < d.length) {
    const z = getVar(), l = getVar();
    for (let k = 0; k < z; k++, i++) out[i] = i < prev.length ? prev[i] : 0;
    for (let k = 0; k < l; k++, i++) out[i] = d[o++] ^ (i < prev.length ? prev[i] : 0);
  }
  while (i < len) { out[i] = i < prev.length ? prev[i] : 0; i++; }
  return out;
}

/** Trạng thái nén delta của một kết nối (phía server): gọi pack() cho mỗi gói đầy đủ, gửi mảng trả về */
export class DeltaSender {
  private prev: Uint8Array | null = null;
  private n = 0;
  pack(full: Uint8Array): Uint8Array {
    const prev = this.prev;
    this.prev = full;
    if (!prev || ++this.n >= DELTA_KEY_EVERY) { this.n = 0; return full; }
    const d = encodeDelta(prev, full);
    if (d.length >= full.length) { this.n = 0; return full; }
    return d;
  }
}

/** Vá ackSeq cho từng người nhận mà không mã hóa lại */
export function withAck(bytes: Uint8Array, ack: number) {
  const copy = bytes.slice();
  new DataView(copy.buffer).setUint32(5, ack >>> 0, true);
  return copy;
}

export function decodeSnapshot(buf: ArrayBuffer, roster: RosterEntry[]): Snapshot {
  const v = new DataView(buf);
  let o = 1;
  const time = v.getUint32(o, true) / SNAP_HZ_TICKS; o += 4;
  const ackSeq = v.getUint32(o, true); o += 4;
  const n = v.getUint8(o); o += 1;
  const players: PlayerSnap[] = [];
  for (let i = 0; i < n; i++) {
    const r = roster[v.getUint8(o)]; o += 1;
    const p: [number, number, number] = [dp(v.getInt16(o, true)), dp(v.getInt16(o + 2, true)), dp(v.getInt16(o + 4, true))]; o += 6;
    const q: [number, number, number, number] = [dq(v.getInt16(o, true)), dq(v.getInt16(o + 2, true)), dq(v.getInt16(o + 4, true)), dq(v.getInt16(o + 6, true))]; o += 8;
    const vel: [number, number, number] = [dv(v.getInt16(o, true)), dv(v.getInt16(o + 2, true)), dv(v.getInt16(o + 4, true))]; o += 6;
    const carry = v.getUint16(o, true); o += 2;
    const f = v.getUint8(o); o += 1;
    const g = v.getUint8(o); o += 1;
    const stealing = v.getUint8(o) / 255; o += 1;
    const scale = v.getUint8(o) / 50; o += 1;
    const f2 = v.getUint8(o); o += 1;
    const stam = v.getUint8(o); o += 1;
    const submergeRatio = (f2 & F2_SUBMERGE) ? v.getUint8(o++) / 255 : 0;
    const exposure = (f2 & F2_EXPOSURE) ? v.getUint8(o++) / 255 : 0;
    if (!r) continue;
    players.push({
      id: r.id, name: r.name, team: r.team, animal: r.animal, skin: r.skin, frame: r.frame, fx: r.fx, fxSlots: r.fxSlots, avatar: r.avatar, equippedItem: r.equippedItem, ...(r.vipRank !== undefined ? { vipRank: r.vipRank } : {}), p, q, v: vel, carry,
      dazed: !!(f & F.dazed), dead: !!(f & F.dead), punching: !!(f & F.punching), marked: !!(f & F.marked),
      invis: !!(f & F.invis), weapon: !!(f & F.weapon), bot: !!(f & F.bot), treasure: !!(f & F.treasure),
      grabbing: g === 255 ? null : roster[g]?.id ?? null, stealing, scale, hang: !!(f2 & 1), diving: !!(f2 & 16), stam, wk: WEAPON_KINDS[(f2 >> 1) & 7] ?? "fish", submergeRatio,
      exposure, hazardKO: Boolean(f2 & F2_HAZARD_KO),
    });
  }
  const nc = v.getUint16(o, true); o += 2;
  const coins: Snapshot["coins"] = [];
  for (let i = 0; i < nc; i++) {
    const id = v.getUint32(o, true); o += 4;
    const p: [number, number, number] = [dp(v.getInt16(o, true)), dp(v.getInt16(o + 2, true)), dp(v.getInt16(o + 4, true))]; o += 6;
    coins.push({ id, p, v: v.getUint16(o, true) }); o += 2;
  }
  const vaults: Snapshot["vaults"] = [];
  for (let i = 0; i < 4; i++) { if (v.getUint8(o + 4) !== 255) vaults.push({ team: i, bank: v.getUint32(o, true), cracked: v.getUint8(o + 4) === 1 }); o += 5; }
  const ntr = v.getUint8(o); o += 1;
  const treasures: TreasureSnap[] = [];
  for (let i = 0; i < ntr; i++) {
    const id = v.getUint16(o, true); o += 2;
    const state = TSTATES[v.getUint8(o)] ?? "ground"; o += 1;
    const p: [number, number, number] = [dp(v.getInt16(o, true)), dp(v.getInt16(o + 2, true)), dp(v.getInt16(o + 4, true))]; o += 6;
    const ci = v.getUint8(o); o += 1;
    const sellTeam = v.getUint8(o) - 1; o += 1;
    const sellProgress = v.getUint8(o) / 255; o += 1;
    const rawV = v.getUint16(o, true); o += 2;
    const value = rawV & 0xff, kind = TREASURE_KINDS[rawV >> 8] ?? "normal";
    const landAt = v.getFloat32(o, true); o += 4;
    const stolenFrom = v.getUint8(o) - 1; o += 1;
    treasures.push({ id, state, p, carrier: ci === 255 ? null : roster[ci]?.id ?? null, sellTeam, sellProgress, value, landAt, stolenFrom, kind });
  }
  const len = v.getUint32(o, true); o += 4;
  const tail = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o, len)));
  if (Array.isArray(tail.sold)) for (const v of vaults) v.sold = tail.sold[v.team];
  for (const [index, pw, bombT] of tail.power ?? []) {
    if (!players[index]) continue;
    if (pw) players[index].pw = pw;
    if (typeof bombT === "number") players[index].bombT = bombT;
  }
  for (const [id, mimicState, mimicYaw] of tail.mimics ?? []) {
    const t = treasures.find(t => t.id === id);
    if (t) { t.isMimic = true; t.mimicState = mimicState; t.mimicYaw = mimicYaw; }
  }
  return {
    t: "snap", time, players, coins, vaults, treasures, ackSeq, fx: tail.fx, hazards: tail.hazards, zone: tail.zone, collapsed: tail.collapsed,
    ...(tail.powerPads ? { powerPads: tail.powerPads } : {}),
    ...(tail.projectiles ? { projectiles: tail.projectiles } : {}),
    ...(tail.modeState ? { modeState: tail.modeState } : {}),
    ...(o + len < buf.byteLength ? { mechanics: decodeMechanics(buf, o + len, roster) } : tail.mechanics ? { mechanics: tail.mechanics } : {}),
  };
}
