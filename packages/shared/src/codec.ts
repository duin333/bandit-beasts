// Mã hóa snapshot nhị phân (mục 5.3): vị trí 16 bit/trục, quaternion 4×int16, cờ bitfield.
// Phần hiếm (fx, hazards, zone…) để JSON ở đuôi gói. Danh tính người chơi gửi riêng qua message "roster".
import type { AnimalId } from "./animals";
import type { SkinId } from "./skins";
import type { PlayerSnap, Snapshot } from "./protocol";

export interface RosterEntry { id: string; name: string; team: number; animal: AnimalId; bot: boolean; skin?: SkinId }

const POS_RANGE = 128; // ±128m → bước ~3.9mm
const qp = (v: number) => Math.max(-32767, Math.min(32767, Math.round((v / POS_RANGE) * 32767)));
const dp = (v: number) => (v / 32767) * POS_RANGE;
const qq = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
const dq = (v: number) => v / 32767;

const F = { dazed: 1, dead: 2, punching: 4, marked: 8, invis: 16, weapon: 32, bot: 64 };
export const SNAP_TAG = 0x53; // 'S'

export function encodeSnapshot(s: Snapshot, roster: RosterEntry[]): Uint8Array {
  const idx = new Map(roster.map((r, i) => [r.id, i]));
  const tail = new TextEncoder().encode(JSON.stringify({ fx: s.fx, hazards: s.hazards, zone: s.zone, collapsed: s.collapsed }));
  const size = 1 + 4 + 4 + 1 + s.players.length * 21 + 2 + s.coins.length * 12 + 4 * 5 + 4 + tail.length;
  const buf = new ArrayBuffer(size);
  const v = new DataView(buf);
  let o = 0;
  v.setUint8(o, SNAP_TAG); o += 1;
  v.setFloat32(o, s.time, true); o += 4;
  v.setUint32(o, s.ackSeq >>> 0, true); o += 4; // offset 5: server vá theo từng người nhận
  v.setUint8(o, s.players.length); o += 1;
  for (const p of s.players) {
    v.setUint8(o, idx.get(p.id) ?? 255); o += 1;
    for (const c of p.p) { v.setInt16(o, qp(c), true); o += 2; }
    for (const c of p.q) { v.setInt16(o, qq(c), true); o += 2; }
    v.setUint16(o, Math.min(65535, p.carry), true); o += 2;
    const flags = (p.dazed ? F.dazed : 0) | (p.dead ? F.dead : 0) | (p.punching ? F.punching : 0) | (p.marked ? F.marked : 0) | (p.invis ? F.invis : 0) | (p.weapon ? F.weapon : 0) | (p.bot ? F.bot : 0);
    v.setUint8(o, flags); o += 1;
    v.setUint8(o, p.grabbing ? idx.get(p.grabbing) ?? 255 : 255); o += 1;
    v.setUint8(o, Math.round(p.stealing * 255)); o += 1;
    v.setUint8(o, Math.round(p.scale * 50)); o += 1;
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
    v.setUint8(o, vt?.cracked ? 1 : 0); o += 1;
  }
  v.setUint32(o, tail.length, true); o += 4;
  new Uint8Array(buf, o).set(tail);
  return new Uint8Array(buf);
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
  const time = v.getFloat32(o, true); o += 4;
  const ackSeq = v.getUint32(o, true); o += 4;
  const n = v.getUint8(o); o += 1;
  const players: PlayerSnap[] = [];
  for (let i = 0; i < n; i++) {
    const r = roster[v.getUint8(o)]; o += 1;
    const p: [number, number, number] = [dp(v.getInt16(o, true)), dp(v.getInt16(o + 2, true)), dp(v.getInt16(o + 4, true))]; o += 6;
    const q: [number, number, number, number] = [dq(v.getInt16(o, true)), dq(v.getInt16(o + 2, true)), dq(v.getInt16(o + 4, true)), dq(v.getInt16(o + 6, true))]; o += 8;
    const carry = v.getUint16(o, true); o += 2;
    const f = v.getUint8(o); o += 1;
    const g = v.getUint8(o); o += 1;
    const stealing = v.getUint8(o) / 255; o += 1;
    const scale = v.getUint8(o) / 50; o += 1;
    if (!r) continue;
    players.push({
      id: r.id, name: r.name, team: r.team, animal: r.animal, skin: r.skin, p, q, carry,
      dazed: !!(f & F.dazed), dead: !!(f & F.dead), punching: !!(f & F.punching), marked: !!(f & F.marked),
      invis: !!(f & F.invis), weapon: !!(f & F.weapon), bot: !!(f & F.bot),
      grabbing: g === 255 ? null : roster[g]?.id ?? null, stealing, scale,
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
  for (let i = 0; i < 4; i++) { vaults.push({ team: i, bank: v.getUint32(o, true), cracked: v.getUint8(o + 4) === 1 }); o += 5; }
  const len = v.getUint32(o, true); o += 4;
  const tail = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o, len)));
  return { t: "snap", time, players, coins, vaults, ackSeq, fx: tail.fx, hazards: tail.hazards, zone: tail.zone, collapsed: tail.collapsed };
}
