// Kết nối Solana phía server: mở/đọc/chốt VoteRound của program bb_vote.
// Mọi lỗi chain đều bị nuốt + log: trận không bao giờ bị kẹt vì chain (mục 10.2).
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import bs58 from "bs58";
import { Connection, Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { decodeVoteRound, finalizeIx, initRoundIx, roundPda, withdrawIx } from "@bb/shared/src/bbvote.ts";
import { RPC_URL } from "./solana.js";

function loadKeypair(): Keypair | null {
  const v = process.env.SERVER_KEYPAIR?.trim();
  if (!v) return null;
  try {
    if (v.startsWith("[")) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(v)));
    if (v.endsWith(".json")) {
      const candidates = [
        resolve(import.meta.dirname, "../../../..", v), // repo root
        resolve(process.cwd(), v),
        resolve(import.meta.dirname, "../../..", v),
      ];
      const fullPath = candidates.find((p) => existsSync(p));
      if (!fullPath) {
        console.log(`[chain] Không tìm thấy file keypair: ${v} (chạy chế độ không Solana)`);
        return null;
      }
      return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(fullPath, "utf8"))));
    }
    return Keypair.fromSecretKey(bs58.decode(v));
  } catch (e) {
    console.warn("[chain] SERVER_KEYPAIR không hợp lệ:", (e as Error).message);
    return null;
  }
}

export class Chain {
  readonly authority = loadKeypair();
  readonly programId = process.env.BB_VOTE_PROGRAM_ID ? new PublicKey(process.env.BB_VOTE_PROGRAM_ID) : null;
  readonly conn = new Connection(RPC_URL, "confirmed");
  get enabled() { return !!(this.authority && this.programId); }

  round(matchId: string, window: number) { return roundPda(this.programId!, matchId, window); }

  async openRound(matchId: string, window: number, numOptions: number, endsAtUnix: number) {
    if (!this.enabled) return null;
    try {
      const tx = new Transaction().add(initRoundIx(this.programId!, this.authority!.publicKey, matchId, window, numOptions, endsAtUnix));
      const sig = await sendAndConfirmTransaction(this.conn, tx, [this.authority!], { commitment: "confirmed" });
      console.log(`[chain] init_round ${matchId}#${window} ${sig}`);
      return sig;
    } catch (e) {
      console.warn("[chain] init_round lỗi:", (e as Error).message);
      return null;
    }
  }

  /** Đọc số phiếu trả phí trên chain (timeout ngắn) */
  async readPaid(matchId: string, window: number, timeoutMs = 2000): Promise<number[] | null> {
    if (!this.enabled) return null;
    try {
      const info = await Promise.race([
        this.conn.getAccountInfo(this.round(matchId, window), "confirmed"),
        new Promise<null>((r) => setTimeout(() => r(null), timeoutMs)),
      ]);
      return info ? decodeVoteRound(info.data).paid : null;
    } catch (e) {
      console.warn("[chain] đọc VoteRound lỗi:", (e as Error).message);
      return null;
    }
  }

  /** Chốt vòng: ghi phiếu free + hash danh sách phiếu free, rồi rút phí về kho bạc */
  async finalize(matchId: string, window: number, free: number[], freeVoters: string[], seed: number) {
    if (!this.enabled) return null;
    try {
      const round = this.round(matchId, window);
      const hash = createHash("sha256").update(freeVoters.join("\n")).digest();
      const tx = new Transaction().add(finalizeIx(this.programId!, this.authority!.publicKey, round, free, hash, BigInt(seed >>> 0)));
      const treasury = process.env.TREASURY_PUBKEY;
      if (treasury) tx.add(withdrawIx(this.programId!, this.authority!.publicKey, round, new PublicKey(treasury)));
      const sig = await sendAndConfirmTransaction(this.conn, tx, [this.authority!], { commitment: "confirmed" });
      console.log(`[chain] finalize ${matchId}#${window} ${sig}`);
      return sig;
    } catch (e) {
      console.warn("[chain] finalize lỗi:", (e as Error).message);
      return null;
    }
  }
}

export const chain = new Chain();
