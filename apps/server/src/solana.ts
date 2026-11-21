// Xác minh phiếu Hỗn Loạn trả phí trên Solana devnet.
// MVP dùng giao dịch "chuyển SOL vào kho bạc + Memo" (không cần deploy program).
// Khi program Anchor `bb_vote` (thư mục programs/) đã deploy, thay hàm này bằng việc đọc VoteRound PDA.
import { quadraticCost } from "@bb/shared";

const MEMO_PROGRAMS = new Set(["MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo"]);

export const RPC_URL = process.env.SOLANA_RPC ?? "https://api.devnet.solana.com";

if (/mainnet/i.test(RPC_URL)) throw new Error("Bandit Beasts MVP chỉ chạy devnet. Không dùng RPC mainnet.");

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json = (await res.json()) as { result: T; error?: unknown };
  if (json.error) throw new Error(JSON.stringify(json.error));
  return json.result;
}

interface ParsedIx { program?: string; programId: string; parsed?: unknown }
interface ParsedTx {
  meta: { err: unknown } | null;
  transaction: { message: { instructions: ParsedIx[] } };
}

/** Kiểm tra: tx thành công, có memo đúng và chuyển >= minLamports vào kho bạc (từ đúng ví `from` nếu có) */
export function checkPayment(tx: ParsedTx | null, memo: string, minLamports: number, treasury: string, from?: string): boolean {
  if (!tx || tx.meta?.err) return false;
  const ixs = tx.transaction.message.instructions;
  const hasMemo = ixs.some((ix) => MEMO_PROGRAMS.has(ix.programId) && ix.parsed === memo);
  const paid = ixs.some((ix) => {
    const p = ix.parsed as { type?: string; info?: { source?: string; destination?: string; lamports?: number } } | undefined;
    return ix.program === "system" && p?.type === "transfer" && p.info?.destination === treasury && (p.info?.lamports ?? 0) >= minLamports && (!from || p.info?.source === from);
  });
  return hasMemo && paid;
}

/** Phiếu Hỗn Loạn (chế độ memo): phí quadratic */
export const checkParsedTx = (tx: ParsedTx | null, memo: string, qty: number, treasury: string) =>
  qty >= 1 && qty <= 10 && checkPayment(tx, memo, quadraticCost(qty), treasury);

export async function verifyPaidVote({ signature, memo, qty }: { signature: string; memo: string; qty: number }): Promise<boolean> {
  if (qty < 1 || qty > 10) return false;
  return verifyPayment({ signature, memo, minLamports: quadraticCost(qty) });
}

export async function verifyPayment({ signature, memo, minLamports, from }: { signature: string; memo: string; minLamports: number; from?: string }): Promise<boolean> {
  const treasury = process.env.TREASURY_PUBKEY;
  if (!treasury) return false;
  for (let i = 0; i < 6; i++) {
    try {
      const tx = await rpc<ParsedTx | null>("getTransaction", [signature, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]);
      if (tx) return checkPayment(tx, memo, minLamports, treasury, from);
    } catch (e) {
      console.warn("[solana] rpc error", e);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}
