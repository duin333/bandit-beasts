// Ví Solana (devnet): kết nối Phantom/Solflare/Backpack, SIWS, và gửi "Phiếu Hỗn Loạn" (chuyển SOL + memo).
// Chỉ được gọi khi profile cho phép (server vẫn kiểm tra lại).
import bs58 from "bs58";
import { quadraticCost } from "@bb/shared";

interface Provider {
  publicKey?: { toString(): string; toBytes(): Uint8Array };
  connect(): Promise<{ publicKey: { toString(): string } }>;
  signMessage(msg: Uint8Array, enc?: string): Promise<{ signature: Uint8Array }>;
  signAndSendTransaction(tx: unknown): Promise<{ signature: string }>;
}

const w = window as unknown as { phantom?: { solana?: Provider }; solflare?: Provider; backpack?: Provider; solana?: Provider };

export function getProvider(): Provider | null {
  return w.phantom?.solana ?? w.solflare ?? w.backpack ?? w.solana ?? null;
}

export async function connectWallet(): Promise<string> {
  const p = getProvider();
  if (!p) {
    window.open("https://phantom.app/", "_blank");
    throw new Error("Chưa cài ví Solana (Phantom/Solflare/Backpack)");
  }
  const r = await p.connect();
  return r.publicKey.toString();
}

export async function signSiws(template: string, pubkey: string) {
  const message = template.replace("{PUBKEY}", pubkey);
  const { signature } = await getProvider()!.signMessage(new TextEncoder().encode(message), "utf8");
  return { message, signature: bs58.encode(signature) };
}

const DEVNET = "https://api.devnet.solana.com";
/** RPC client: VITE_SOLANA_RPC (vd http://127.0.0.1:8899 khi test localnet), mặc định devnet */
const rpcUrl = () => import.meta.env.VITE_SOLANA_RPC ?? DEVNET;
const MEMO = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

async function web3() {
  const { Buffer } = await import("buffer");
  (globalThis as unknown as { Buffer: typeof Buffer }).Buffer ??= Buffer;
  return import("@solana/web3.js");
}

/** Phiếu trả phí qua program bb_vote: cast_vote(option, qty), phí quadratic chuyển vào VoteRound PDA */
export async function castVoteOnchain(opts: { program: string; round: string; optionIndex: number; qty: number }) {
  const { Connection, PublicKey, Transaction } = await web3();
  const { castVoteIx } = await import("@bb/shared/src/bbvote.ts");
  const p = getProvider()!;
  const voter = new PublicKey(p.publicKey!.toString());
  const conn = new Connection(rpcUrl(), "confirmed");
  const tx = new Transaction().add(castVoteIx(new PublicKey(opts.program), voter, new PublicKey(opts.round), opts.optionIndex, opts.qty));
  tx.feePayer = voter;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const { signature } = await p.signAndSendTransaction(tx);
  return signature;
}

/** Gửi phiếu trả phí (chế độ dự phòng khi chưa deploy program): chuyển phí quadratic vào kho bạc + memo "bb:<match>:<window>:<option>:<qty>" */
export async function sendPaidVote(opts: { treasury: string; matchId: string; window: number; option: string; qty: number }) {
  const { Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction } = await web3();
  const { Buffer } = await import("buffer");
  const p = getProvider()!;
  const from = new PublicKey(p.publicKey!.toString());
  const conn = new Connection(rpcUrl(), "confirmed");
  const memo = `bb:${opts.matchId}:${opts.window}:${opts.option}:${opts.qty}`;
  const tx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(opts.treasury), lamports: quadraticCost(opts.qty) }),
    new TransactionInstruction({ programId: new PublicKey(MEMO), keys: [{ pubkey: from, isSigner: true, isWritable: false }], data: Buffer.from(memo) }),
  );
  tx.feePayer = from;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const { signature } = await p.signAndSendTransaction(tx);
  return signature;
}

/** Thanh toán chung: chuyển SOL vào kho bạc kèm memo (server kiểm tra memo + số tiền + ví gửi) */
export async function payWithMemo(treasury: string, lamports: number, memo: string) {
  const { Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction } = await web3();
  const { Buffer } = await import("buffer");
  const p = getProvider()!;
  const from = new PublicKey(p.publicKey!.toString());
  const conn = new Connection(rpcUrl(), "confirmed");
  const tx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(treasury), lamports }),
    new TransactionInstruction({ programId: new PublicKey(MEMO), keys: [{ pubkey: from, isSigner: true, isWritable: false }], data: Buffer.from(memo) }),
  );
  tx.feePayer = from;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const { signature } = await p.signAndSendTransaction(tx);
  await conn.confirmTransaction(signature, "confirmed");
  return signature;
}

export const explorerUrl = (kind: "address" | "tx", id: string, cluster: string) =>
  cluster.startsWith("http") ? `https://explorer.solana.com/${kind}/${id}?cluster=custom&customUrl=${encodeURIComponent(cluster)}` : `https://explorer.solana.com/${kind}/${id}?cluster=${cluster}`;

/** Nút "Nhận SOL devnet" cho giám khảo */
export async function airdropDevnet(pubkey: string) {
  const { Connection, PublicKey, LAMPORTS_PER_SOL } = await web3();
  const conn = new Connection(rpcUrl(), "confirmed");
  try {
    const sig = await conn.requestAirdrop(new PublicKey(pubkey), LAMPORTS_PER_SOL);
    return sig;
  } catch {
    window.open("https://faucet.solana.com/", "_blank"); // faucet công khai hay bị giới hạn
    return null;
  }
}

/** Donate (K7): trong MỘT giao dịch gồm chuyển cho kho bạc, chuyển cho host (nếu có) và memo; server kiểm cả hai khoản */
export async function payDonation(opts: { treasury: string; host: string | null; treasuryLamports: number; hostLamports: number; memo: string }) {
  const { Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction } = await web3();
  const { Buffer } = await import("buffer");
  const p = getProvider()!;
  const from = new PublicKey(p.publicKey!.toString());
  const conn = new Connection(rpcUrl(), "confirmed");
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(opts.treasury), lamports: opts.treasuryLamports }));
  if (opts.host && opts.hostLamports > 0) tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(opts.host), lamports: opts.hostLamports }));
  tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO), keys: [{ pubkey: from, isSigner: true, isWritable: false }], data: Buffer.from(opts.memo) }));
  tx.feePayer = from;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const { signature } = await p.signAndSendTransaction(tx);
  await conn.confirmTransaction(signature, "confirmed");
  return signature;
}

/** Donate on-chain (K9): gọi lệnh donate của bb_vote; server nghe log sự kiện Donated nên không cần gửi chữ ký */
export async function donateOnchain(o: { program: string; treasury: string; host: string | null; matchId: string; pack: "fireworks" | "call" | "now" | "bounty"; nonce: string; hostPct: number }) {
  const { Connection, PublicKey, Transaction } = await web3();
  const { donateIx } = await import("@bb/shared/src/bbvote.ts");
  const p = getProvider()!;
  const donor = new PublicKey(p.publicKey!.toString());
  const conn = new Connection(rpcUrl(), "confirmed");
  const tx = new Transaction().add(donateIx(new PublicKey(o.program), donor, new PublicKey(o.treasury), o.host && o.host !== donor.toBase58() ? new PublicKey(o.host) : null, o.matchId, o.pack, o.nonce, o.hostPct));
  tx.feePayer = donor;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const { signature } = await p.signAndSendTransaction(tx);
  await conn.confirmTransaction(signature, "confirmed");
  return signature;
}
