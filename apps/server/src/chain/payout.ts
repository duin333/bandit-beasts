// Tự động rút SOL doanh thu Creator (B4.2): khóa số dư trong SQLite IMMEDIATE transaction trước khi gửi tx on-chain.
import crypto from "node:crypto";
import fs from "node:fs";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import {
  confirmWithdrawal,
  failWithdrawal,
  getCreatorData,
  getWithdrawal,
  markWithdrawalSubmitted,
  MIN_WITHDRAW_LAMPORTS,
  prepareWithdrawal,
  reserveWithdrawal,
} from "../storage/creatorstore.js";
const SOLANA_RPC = process.env.SOLANA_RPC ?? "https://api.devnet.solana.com";

export interface PayoutResult {
  id: string;
  amountLamports: number;
  txSig: string;
  explorerUrl: string;
  balanceLamports: number;
}

export interface PayoutTransport {
  prepare(wallet: string, amountLamports: number): Promise<{ signature: string; signedTx: string; lastValidBlockHeight: number }>;
  submitAndConfirm(signedTx: string, signature: string, lastValidBlockHeight: number): Promise<void>;
}

const inFlight = new Set<string>();

function loadPayoutKeypair(): Keypair {
  const inline = process.env.PAYOUT_KEYPAIR_JSON || process.env.MINT_AUTHORITY_KEYPAIR_JSON;
  if (inline) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(inline)));
  const filePath = process.env.PAYOUT_KEYPAIR_PATH || process.env.TREASURY_KEYPAIR_PATH || process.env.MINT_AUTHORITY_KEYPAIR_PATH;
  if (filePath && fs.existsSync(filePath)) {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(filePath, "utf8"))));
  }
  throw new Error("Chưa cấu hình ví chi trả (PAYOUT_KEYPAIR_PATH / MINT_AUTHORITY_KEYPAIR_PATH)");
}

function explorerUrlFor(sig: string): string {
  const cluster = /mainnet/i.test(SOLANA_RPC) ? "" : "?cluster=devnet";
  return `https://explorer.solana.com/tx/${sig}${cluster}`;
}

export function createRpcPayoutTransport(rpcUrl = SOLANA_RPC): PayoutTransport {
  const conn = new Connection(rpcUrl, "confirmed");
  return {
    async prepare(wallet: string, amountLamports: number) {
      const payer = loadPayoutKeypair();
      const toPubkey = new PublicKey(wallet);
      const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
      const tx = new Transaction({ feePayer: payer.publicKey, blockhash, lastValidBlockHeight }).add(
        SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey, lamports: amountLamports }),
      );
      tx.sign(payer);
      const raw = tx.serialize();
      const signature = tx.signature ? (await import("bs58")).default.encode(tx.signature) : "";
      if (!signature) throw new Error("Không tạo được chữ ký giao dịch rút SOL");
      return { signature, signedTx: raw.toString("base64"), lastValidBlockHeight };
    },
    async submitAndConfirm(signedTx: string, signature: string, lastValidBlockHeight: number) {
      const raw = Buffer.from(signedTx, "base64");
      await conn.sendRawTransaction(raw, { skipPreflight: false, maxRetries: 3 });
      const { blockhash } = await conn.getLatestBlockhash("confirmed");
      const res = await conn.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, "confirmed");
      if (res.value.err) throw new Error(`Giao dịch rút SOL thất bại: ${JSON.stringify(res.value.err)}`);
    },
  };
}

/**
 * Rút SOL an toàn cho Creator:
 * 1. Kiểm tra tối thiểu >= 0.01 SOL và khóa số dư atomic trong SQLite (`reserveWithdrawal`).
 * 2. Chống gọi song song trên cùng ví / cùng withdrawId.
 * 3. Ký & lưu `prepared` trước khi gửi lên RPC; chỉ hoàn số dư khi lỗi xảy ra TRƯỚC lúc gửi (hoặc đã xác minh on-chain thất bại).
 */
export async function executeCreatorWithdraw(
  wallet: string,
  amountLamports: number,
  withdrawId?: string,
  transport: PayoutTransport = createRpcPayoutTransport(),
): Promise<PayoutResult> {
  if (!Number.isSafeInteger(amountLamports) || amountLamports < MIN_WITHDRAW_LAMPORTS) {
    throw new Error("Số tiền rút tối thiểu 0.01 SOL");
  }
  const id = (withdrawId && withdrawId.trim()) || `wd_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
  if (inFlight.has(wallet) || inFlight.has(id)) {
    throw new Error("Đang có giao dịch rút SOL khác đang xử lý cho ví này");
  }
  inFlight.add(wallet);
  inFlight.add(id);
  try {
    // Bước 1: Khóa số dư atomic trong SQLite IMMEDIATE transaction
    const reserved = reserveWithdrawal(wallet, amountLamports, id);
    if (reserved.status === "confirmed" && reserved.signature) {
      const bal = getCreatorData(wallet)?.balanceLamports ?? 0;
      return { id, amountLamports: reserved.amount_lamports, txSig: reserved.signature, explorerUrl: explorerUrlFor(reserved.signature), balanceLamports: bal };
    }

    // Bước 2: Chuẩn bị & ký giao dịch (nếu lỗi trước khi gửi → hoàn số dư an toàn)
    let signature = reserved.signature ?? "";
    let signedTx = reserved.signed_tx ?? "";
    let lastValidBlockHeight = reserved.last_valid_block_height ?? 0;
    if (reserved.status === "reserved") {
      try {
        const prep = await transport.prepare(wallet, amountLamports);
        signature = prep.signature;
        signedTx = prep.signedTx;
        lastValidBlockHeight = prep.lastValidBlockHeight;
        prepareWithdrawal(id, signature, signedTx, lastValidBlockHeight);
      } catch (e) {
        failWithdrawal(id, (e as Error).message, false);
        throw e;
      }
    }

    // Bước 3: Gửi & xác nhận on-chain (nếu RPC timeout sau khi gửi, KHÔNG tự hoàn số dư để tránh double-spend)
    markWithdrawalSubmitted(id);
    await transport.submitAndConfirm(signedTx, signature, lastValidBlockHeight);
    confirmWithdrawal(id);

    const updated = getWithdrawal(id);
    const txSig = updated?.signature ?? signature;
    const bal = getCreatorData(wallet)?.balanceLamports ?? 0;
    return { id, amountLamports, txSig, explorerUrl: explorerUrlFor(txSig), balanceLamports: bal };
  } finally {
    inFlight.delete(wallet);
    inFlight.delete(id);
  }
}
