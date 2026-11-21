// Client TypeScript cho program Anchor `bb_vote` (programs/bb_vote). Viết tay, không cần IDL/Anchor TS.
// Không export từ index.ts để bundle client chỉ tải @solana/web3.js khi thật sự cần (dynamic import).
import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";
import { Buffer } from "buffer";

// sha256("global:<tên instruction>")[0..8] — test so khớp với Rust ở apps/server/test/bbvote.test.ts
export const DISC = {
  init_round: Uint8Array.from([0x93, 0xf4, 0x3e, 0x12, 0xda, 0xf8, 0x2c, 0xea]),
  cast_vote: Uint8Array.from([0x14, 0xd4, 0x0f, 0xbd, 0x45, 0xb4, 0x45, 0x97]),
  finalize: Uint8Array.from([0xab, 0x3d, 0xda, 0x38, 0x7f, 0x73, 0x0c, 0xd9]),
  withdraw: Uint8Array.from([0xb7, 0x12, 0x46, 0x9c, 0x94, 0x6d, 0xa1, 0x22]),
  VoteRound: Uint8Array.from([0x9b, 0xd2, 0x0a, 0xa6, 0xe2, 0x6c, 0x3c, 0xb6]), // sha256("account:VoteRound")
};

export const MAX_OPTIONS = 4;
export const UNIT_LAMPORTS = 1_000_000;

/** matchId (uuid) → 16 byte */
export function matchIdBytes(matchId: string): Uint8Array {
  const hex = matchId.replace(/-/g, "").padEnd(32, "0").slice(0, 32);
  return Uint8Array.from(hex.match(/../g)!.map((h) => parseInt(h, 16)));
}

export function roundPda(programId: PublicKey, matchId: string, window: number) {
  return PublicKey.findProgramAddressSync([new TextEncoder().encode("round"), matchIdBytes(matchId), Uint8Array.from([window])], programId)[0];
}

export function ballotPda(programId: PublicKey, round: PublicKey, voter: PublicKey) {
  return PublicKey.findProgramAddressSync([new TextEncoder().encode("ballot"), round.toBytes(), voter.toBytes()], programId)[0];
}

const u16 = (n: number) => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, n, true); return b; };
const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };
const i64 = (n: number) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(Math.floor(n)), true); return b; };
const u64 = (n: bigint) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, n, true); return b; };
const cat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const ix = (programId: PublicKey, keys: TransactionInstruction["keys"], data: Uint8Array) =>
  new TransactionInstruction({ programId, keys, data: Buffer.from(data) });

export function initRoundIx(programId: PublicKey, authority: PublicKey, matchId: string, window: number, numOptions: number, endsAtUnix: number) {
  const round = roundPda(programId, matchId, window);
  return ix(programId, [
    { pubkey: round, isSigner: false, isWritable: true },
    { pubkey: authority, isSigner: true, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ], cat(DISC.init_round, matchIdBytes(matchId), Uint8Array.from([window, numOptions]), i64(endsAtUnix)));
}

export function castVoteIx(programId: PublicKey, voter: PublicKey, round: PublicKey, option: number, qty: number) {
  return ix(programId, [
    { pubkey: round, isSigner: false, isWritable: true },
    { pubkey: ballotPda(programId, round, voter), isSigner: false, isWritable: true },
    { pubkey: voter, isSigner: true, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ], cat(DISC.cast_vote, Uint8Array.from([option]), u16(qty)));
}

export function finalizeIx(programId: PublicKey, authority: PublicKey, round: PublicKey, free: number[], freeVotesHash: Uint8Array, tieBreakSeed: bigint) {
  const f = [0, 1, 2, 3].map((i) => u32(free[i] ?? 0));
  return ix(programId, [
    { pubkey: round, isSigner: false, isWritable: true },
    { pubkey: authority, isSigner: true, isWritable: false },
  ], cat(DISC.finalize, ...f, freeVotesHash, u64(tieBreakSeed)));
}

export function withdrawIx(programId: PublicKey, authority: PublicKey, round: PublicKey, treasury: PublicKey) {
  return ix(programId, [
    { pubkey: round, isSigner: false, isWritable: true },
    { pubkey: authority, isSigner: true, isWritable: false },
    { pubkey: treasury, isSigner: false, isWritable: true },
  ], DISC.withdraw);
}

export interface VoteRoundAccount {
  authority: PublicKey; matchId: Uint8Array; window: number; numOptions: number; endsAt: number;
  paid: number[]; free: number[]; finalized: boolean; winner: number; freeVotesHash: Uint8Array; bump: number;
}

/** Giải mã account VoteRound (Borsh, sau 8 byte discriminator) */
export function decodeVoteRound(data: Uint8Array): VoteRoundAccount {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 8;
  const authority = new PublicKey(data.slice(o, o + 32)); o += 32;
  const matchId = data.slice(o, o + 16); o += 16;
  const window = data[o++], numOptions = data[o++];
  const endsAt = Number(v.getBigInt64(o, true)); o += 8;
  const paid = [0, 1, 2, 3].map((i) => v.getUint32(o + i * 4, true)); o += 16;
  const free = [0, 1, 2, 3].map((i) => v.getUint32(o + i * 4, true)); o += 16;
  const finalized = data[o++] === 1, winner = data[o++];
  const freeVotesHash = data.slice(o, o + 32); o += 32;
  return { authority, matchId, window, numOptions, endsAt, paid, free, finalized, winner, freeVotesHash, bump: data[o] };
}

/** Σ n² cho phiếu thứ already+1..already+qty (khớp quadratic_cost trong Rust) */
export const quadraticCostFrom = (already: number, qty: number) => {
  let s = 0;
  for (let n = already + 1; n <= already + qty; n++) s += n * n;
  return s * UNIT_LAMPORTS;
};
