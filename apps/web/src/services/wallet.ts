// Ví Solana (devnet): kết nối Phantom/Solflare/Backpack, SIWS, và gửi "Phiếu Hỗn Loạn" (chuyển SOL + memo).
// Chỉ được gọi khi profile cho phép (server vẫn kiểm tra lại).
import bs58 from "bs58";
import { quadraticCost } from "@bb/shared";

interface Provider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toString(): string; toBytes(): Uint8Array };
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey?: { toString(): string } } | boolean | void>;
  disconnect?(): Promise<void>;
  signMessage(msg: Uint8Array, enc?: string): Promise<{ signature: Uint8Array } | Uint8Array>;
  signAndSendTransaction(tx: unknown): Promise<{ signature: string }>;
}

interface WinWallets {
  phantom?: { solana?: Provider };
  solflare?: Provider;
  backpack?: Provider & { solana?: Provider };
  okxwallet?: { solana?: Provider };
  coinbaseSolana?: Provider;
  solana?: Provider;
}

const w = window as unknown as WinWallets;

export interface WalletOption {
  id: string;
  name: string;
  installed: boolean;
  url: string;
  color: string;
  provider: Provider | null;
}

const WALLET_KEY = "bb.walletId";
const WALLET_NAME_KEY = "bb.walletName";
const WALLET_ADDR_KEY = "bb.wallet";
let activeProvider: Provider | null = null;
let activeWalletName: string | null = (() => { try { return localStorage.getItem(WALLET_NAME_KEY); } catch { return null; } })();

export function getSavedWallet(): { address: string; token: string; walletId: string | null; name: string | null } | null {
  try {
    const address = localStorage.getItem(WALLET_ADDR_KEY);
    const token = localStorage.getItem("bb.token");
    if (!address || !token) return null;
    return { address, token, walletId: localStorage.getItem(WALLET_KEY), name: localStorage.getItem(WALLET_NAME_KEY) };
  } catch { return null; }
}

/** Kết nối lại provider ví âm thầm sau khi F5 để sẵn sàng ký giao dịch mà không hiện popup */
export async function trySilentConnect(): Promise<void> {
  const saved = getSavedWallet();
  if (!saved) return;
  const all = listWallets();
  const target = (saved.walletId ? all.find((x) => x.id === saved.walletId && x.provider) : null) ?? all.find((x) => x.provider);
  if (!target?.provider) return;
  activeProvider = target.provider;
  activeWalletName = target.name;
  try { await target.provider.connect({ onlyIfTrusted: true }); } catch { /* một số ví sẽ tự mở lại khi ký tx */ }
}

export function listWallets(): WalletOption[] {
  const phantom = w.phantom?.solana ?? (w.solana?.isPhantom ? w.solana : null);
  const solflare = w.solflare ?? (w.solana?.isSolflare ? w.solana : null);
  const backpack = w.backpack?.solana ?? w.backpack ?? null;
  const okx = w.okxwallet?.solana ?? null;
  const coinbase = w.coinbaseSolana ?? null;

  const opts: WalletOption[] = [
    { id: "phantom", name: "Phantom", installed: !!phantom, url: "https://phantom.app/", color: "#ab9ff2", provider: phantom },
    { id: "solflare", name: "Solflare", installed: !!solflare, url: "https://solflare.com/", color: "#fc7227", provider: solflare },
    { id: "backpack", name: "Backpack", installed: !!backpack, url: "https://backpack.app/", color: "#e33e3f", provider: backpack },
    { id: "okx", name: "OKX Wallet", installed: !!okx, url: "https://www.okx.com/web3", color: "#222222", provider: okx },
    { id: "coinbase", name: "Coinbase Wallet", installed: !!coinbase, url: "https://www.coinbase.com/wallet", color: "#0052ff", provider: coinbase },
  ];
  // Nếu có ví chuẩn window.solana khác chưa nằm trong danh sách trên
  if (w.solana && !opts.some((o) => o.provider === w.solana)) {
    opts.push({ id: "solana", name: "Ví Solana khác", installed: true, url: "https://solana.com/ecosystem/explore?categories=wallet", color: "#14f195", provider: w.solana });
  }
  return opts.sort((a, b) => Number(b.installed) - Number(a.installed));
}

export function getProvider(): Provider | null {
  if (activeProvider) return activeProvider;
  const saved = (() => { try { return localStorage.getItem(WALLET_KEY); } catch { return null; } })();
  const all = listWallets();
  const picked = (saved ? all.find((x) => x.id === saved && x.provider) : null) ?? all.find((x) => x.provider);
  return picked?.provider ?? null;
}

export const getActiveWalletName = () => activeWalletName;

export async function connectWallet(walletId?: string): Promise<string> {
  const all = listWallets();
  const target = walletId ? all.find((x) => x.id === walletId) : all.find((x) => x.installed);
  if (!target || !target.provider) {
    if (target?.url) window.open(target.url, "_blank");
    throw new Error(`Chưa cài ví ${target?.name ?? "Solana"}`);
  }
  const p = target.provider;
  const res = await p.connect();
  const pk = (typeof res === "object" && res && "publicKey" in res ? res.publicKey : undefined) ?? p.publicKey;
  if (!pk) throw new Error(`Không lấy được địa chỉ từ ví ${target.name}`);
  activeProvider = p;
  activeWalletName = target.name;
  const addr = pk.toString();
  try {
    localStorage.setItem(WALLET_KEY, target.id);
    localStorage.setItem(WALLET_NAME_KEY, target.name);
    localStorage.setItem(WALLET_ADDR_KEY, addr);
  } catch { /* riêng tư */ }
  return addr;
}

export async function disconnectWallet() {
  try { await activeProvider?.disconnect?.(); } catch { /* bỏ qua */ }
  activeProvider = null;
  activeWalletName = null;
  try {
    localStorage.removeItem(WALLET_KEY);
    localStorage.removeItem(WALLET_NAME_KEY);
    localStorage.removeItem(WALLET_ADDR_KEY);
    localStorage.removeItem("bb.token");
  } catch { /* riêng tư */ }
}

export async function signSiws(template: string, pubkey: string) {
  const message = template.replace("{PUBKEY}", pubkey);
  const res = await getProvider()!.signMessage(new TextEncoder().encode(message), "utf8");
  const sig = res instanceof Uint8Array ? res : res.signature;
  return { message, signature: bs58.encode(sig) };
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

/** Đảm bảo provider ví đã mở khóa và có publicKey trước khi ký giao dịch (tránh crash sau khi F5) */
async function ensureConnectedProvider(): Promise<Provider> {
  let p = getProvider();
  if (!p) {
    await connectWallet();
    p = getProvider();
  }
  if (!p) throw new Error("Chưa tìm thấy ví Solana (hãy cài Phantom / Solflare / Backpack)");
  if (!p.publicKey) {
    await p.connect();
  }
  if (!p.publicKey) throw new Error("Ví Solana chưa được mở khóa — hãy kết nối lại ví");
  return p;
}

/** Phiếu trả phí qua program bb_vote: cast_vote(option, qty), phí quadratic chuyển vào VoteRound PDA */
export async function castVoteOnchain(opts: { program: string; round: string; optionIndex: number; qty: number }) {
  const { Connection, PublicKey, Transaction } = await web3();
  const { castVoteIx } = await import("@bb/shared/src/bbvote.ts");
  const p = await ensureConnectedProvider();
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
  const p = await ensureConnectedProvider();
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
  const p = await ensureConnectedProvider();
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

/** Donate (K7): trong MỘT giao dịch gồm chuyển cho kho bạc (>0), chuyển cho host (>0) và memo; server kiểm cả hai khoản */
export async function payDonation(opts: { treasury: string; host: string | null; treasuryLamports: number; hostLamports: number; memo: string }) {
  const { Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction } = await web3();
  const { Buffer } = await import("buffer");
  const p = await ensureConnectedProvider();
  const from = new PublicKey(p.publicKey!.toString());
  const conn = new Connection(rpcUrl(), "confirmed");
  const tx = new Transaction();
  if (opts.treasuryLamports > 0) tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(opts.treasury), lamports: opts.treasuryLamports }));
  if (opts.host && opts.hostLamports > 0) tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(opts.host), lamports: opts.hostLamports }));
  tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO), keys: [{ pubkey: from, isSigner: true, isWritable: false }], data: Buffer.from(opts.memo) }));
  tx.feePayer = from;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const { signature } = await p.signAndSendTransaction(tx);
  await conn.confirmTransaction(signature, "confirmed");
  return signature;
}

/** Donate on-chain (K9): gọi lệnh donate của bb_vote; đồng thời trả signature để server fallback xác minh nếu WebSocket logsSubscribe bị rớt */
export async function donateOnchain(o: { program: string; treasury: string; host: string | null; matchId: string; pack: "fireworks" | "call" | "now" | "bounty"; nonce: string; hostPct: number }) {
  const { Connection, PublicKey, Transaction } = await web3();
  const { donateIx } = await import("@bb/shared/src/bbvote.ts");
  const p = await ensureConnectedProvider();
  const donor = new PublicKey(p.publicKey!.toString());
  const conn = new Connection(rpcUrl(), "confirmed");
  const tx = new Transaction().add(donateIx(new PublicKey(o.program), donor, new PublicKey(o.treasury), o.host && o.host !== donor.toBase58() ? new PublicKey(o.host) : null, o.matchId, o.pack, o.nonce, o.hostPct));
  tx.feePayer = donor;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const { signature } = await p.signAndSendTransaction(tx);
  await conn.confirmTransaction(signature, "confirmed");
  return signature;
}
