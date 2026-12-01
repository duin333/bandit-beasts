// Ví Solana (devnet): kết nối Phantom/Solflare/Backpack, SIWS, và gửi "Phiếu Hỗn Loạn" (chuyển SOL + memo).
// Chỉ được gọi khi profile cho phép (server vẫn kiểm tra lại).
import bs58 from "bs58";
import { quadraticCost } from "@bb/shared";
import { getNativePlatform, onNativeAppUrl } from "./mobile";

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
const MWA_AUTH_KEY = "bb.mwaAuth";
const APP_IDENTITY = {
  name: "Bandit Beasts",
  uri: "https://bandit-beasts.vercel.app",
  icon: "favicon.ico",
};
let activeProvider: Provider | null = null;
let activeWalletName: string | null = (() => { try { return localStorage.getItem(WALLET_NAME_KEY); } catch { return null; } })();

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Provider Android native (Solana Mobile Seeker / Phantom / Solflare / Seed Vault) qua Mobile Wallet Adapter */
function createMwaProvider(): Provider {
  let pubkeyBytes: Uint8Array | null = null;
  let addrB64: string | null = null;
  let authToken: string | null = (() => { try { return localStorage.getItem(MWA_AUTH_KEY); } catch { return null; } })();

  const makePk = (bytes: Uint8Array) => ({
    toBytes: () => bytes,
    toString: () => bs58.encode(bytes),
  });

  const provider: Provider = {
    get publicKey() {
      return pubkeyBytes ? makePk(pubkeyBytes) : undefined;
    },
    async connect() {
      const { transact } = await import("@solana-mobile/mobile-wallet-adapter-protocol-web3js");
      const res = await transact(async (wallet) => {
        const auth = authToken
          ? await wallet.reauthorize({ auth_token: authToken, identity: APP_IDENTITY }).catch(() =>
              wallet.authorize({ cluster: "devnet", identity: APP_IDENTITY }),
            )
          : await wallet.authorize({ cluster: "devnet", identity: APP_IDENTITY });
        return auth;
      });
      authToken = res.auth_token;
      addrB64 = res.accounts[0]?.address ?? null;
      if (!addrB64) throw new Error("Không nhận được địa chỉ từ Solana Mobile Wallet");
      pubkeyBytes = b64ToBytes(addrB64);
      if (authToken) try { localStorage.setItem(MWA_AUTH_KEY, authToken); } catch { /* bỏ qua */ }
      return { publicKey: makePk(pubkeyBytes) };
    },
    async disconnect() {
      pubkeyBytes = null;
      addrB64 = null;
      authToken = null;
      try { localStorage.removeItem(MWA_AUTH_KEY); } catch { /* bỏ qua */ }
    },
    async signMessage(msg: Uint8Array) {
      const { transact } = await import("@solana-mobile/mobile-wallet-adapter-protocol-web3js");
      const sigs = await transact(async (wallet) => {
        const auth = authToken
          ? await wallet.reauthorize({ auth_token: authToken, identity: APP_IDENTITY }).catch(() =>
              wallet.authorize({ cluster: "devnet", identity: APP_IDENTITY }),
            )
          : await wallet.authorize({ cluster: "devnet", identity: APP_IDENTITY });
        authToken = auth.auth_token;
        addrB64 = auth.accounts[0]?.address ?? addrB64;
        if (!addrB64) throw new Error("Chưa ủy quyền địa chỉ ví MWA");
        return wallet.signMessages({ addresses: [addrB64], payloads: [msg] });
      });
      return sigs[0];
    },
    async signAndSendTransaction(tx: unknown) {
      const { transact } = await import("@solana-mobile/mobile-wallet-adapter-protocol-web3js");
      const sigs = await transact(async (wallet) => {
        const auth = authToken
          ? await wallet.reauthorize({ auth_token: authToken, identity: APP_IDENTITY }).catch(() =>
              wallet.authorize({ cluster: "devnet", identity: APP_IDENTITY }),
            )
          : await wallet.authorize({ cluster: "devnet", identity: APP_IDENTITY });
        authToken = auth.auth_token;
        return wallet.signAndSendTransactions({ transactions: [tx as never] });
      });
      return { signature: sigs[0] };
    },
  };
  return provider;
}

// Cầu nối Deep Link / Universal Link cho ví Solana trên iOS native (Phantom / Solflare)
let pendingIosCallback: ((url: URL) => void) | null = null;
let iosListenerAttached = false;

function ensureIosDeepLinkListener() {
  if (iosListenerAttached) return;
  iosListenerAttached = true;
  onNativeAppUrl((rawUrl) => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "banditbeasts:" && pendingIosCallback) {
        const cb = pendingIosCallback;
        pendingIosCallback = null;
        cb(parsed);
      }
    } catch { /* bỏ qua URL không hợp lệ */ }
  });
}

function createIosDeepLinkProvider(kind: "phantom" | "solflare"): Provider {
  const base = kind === "phantom" ? "https://phantom.app/ul/v1" : "https://solflare.com/ul/v1";
  const redirect = encodeURIComponent("banditbeasts://wallet-callback");
  const appUrl = encodeURIComponent(APP_IDENTITY.uri);
  let pubkeyStr: string | null = null;

  const waitForCallback = (url: string, timeoutMs = 90_000): Promise<URL> => {
    ensureIosDeepLinkListener();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (pendingIosCallback) pendingIosCallback = null;
        reject(new Error(`Hết thời gian chờ phản hồi từ ${kind === "phantom" ? "Phantom" : "Solflare"}`));
      }, timeoutMs);
      pendingIosCallback = (parsed) => {
        clearTimeout(timer);
        if (parsed.searchParams.get("errorCode")) {
          reject(new Error(parsed.searchParams.get("errorMessage") ?? "Người dùng đã hủy ký ví"));
        } else {
          resolve(parsed);
        }
      };
      window.location.href = url;
    });
  };

  return {
    get publicKey() {
      return pubkeyStr ? { toString: () => pubkeyStr!, toBytes: () => bs58.decode(pubkeyStr!) } : undefined;
    },
    async connect() {
      const cb = await waitForCallback(`${base}/connect?app_url=${appUrl}&cluster=devnet&redirect_link=${redirect}`);
      const pk = cb.searchParams.get("public_key") ?? cb.searchParams.get("phantom_encryption_public_key");
      if (!pk) throw new Error(`Không nhận được public_key từ ${kind}`);
      pubkeyStr = pk;
      return { publicKey: { toString: () => pk } };
    },
    async disconnect() {
      pubkeyStr = null;
    },
    async signMessage(msg: Uint8Array) {
      const payload = encodeURIComponent(bs58.encode(msg));
      const cb = await waitForCallback(`${base}/signMessage?app_url=${appUrl}&message=${payload}&redirect_link=${redirect}`);
      const sig = cb.searchParams.get("signature");
      if (!sig) throw new Error("Không nhận được chữ ký SIWS từ ví iOS");
      return { signature: bs58.decode(sig) };
    },
    async signAndSendTransaction(tx: unknown) {
      const serialized = (tx as { serialize?: (o?: unknown) => Uint8Array }).serialize?.({ requireAllSignatures: false });
      const payload = encodeURIComponent(bs58.encode(serialized ?? new Uint8Array()));
      const cb = await waitForCallback(`${base}/signAndSendTransaction?app_url=${appUrl}&transaction=${payload}&redirect_link=${redirect}`);
      const sig = cb.searchParams.get("signature");
      if (!sig) throw new Error("Không nhận được mã giao dịch từ ví iOS");
      return { signature: sig };
    },
  };
}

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
  // Native Android (Solana Mobile Seeker / MWA)
  const nativePlatform = getNativePlatform();
  if (nativePlatform === "android") {
    opts.unshift({
      id: "mwa",
      name: "Solana Mobile Wallet (Seeker)",
      installed: true,
      url: "https://solanamobile.com/",
      color: "#14f195",
      provider: createMwaProvider(),
    });
  } else if (nativePlatform === "ios") {
    opts.unshift(
      { id: "ios-phantom", name: "Phantom (iOS)", installed: true, url: "https://phantom.app/", color: "#ab9ff2", provider: createIosDeepLinkProvider("phantom") },
      { id: "ios-solflare", name: "Solflare (iOS)", installed: true, url: "https://solflare.com/", color: "#fc7227", provider: createIosDeepLinkProvider("solflare") },
    );
  }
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
/** Read-only balance, using the same configured RPC as wallet transactions. */
export async function readWalletBalance(address:string):Promise<number>{
  const {Connection,PublicKey,LAMPORTS_PER_SOL}=await web3();
  return await new Connection(rpcUrl(),'confirmed').getBalance(new PublicKey(address),'confirmed')/LAMPORTS_PER_SOL;
}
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

/** Self-hosted Actions client; signing is always delegated to the user's wallet. */
export async function runSolanaAction(endpoint: string): Promise<string> {
  const url = new URL(endpoint);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) throw new Error("Thanh toán cần đường dẫn HTTPS");
  if (url.username || url.password) throw new Error("Đường dẫn thanh toán không hợp lệ");
  const provider = await ensureConnectedProvider();
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit", redirect: "error", signal: AbortSignal.timeout(10000), body: JSON.stringify({ account: provider.publicKey!.toString() }) });
  const body = await res.json() as { transaction?: string; message?: string };
  if (!res.ok) throw new Error(body.message ?? "Không tạo được giao dịch");
  if (typeof body.transaction !== "string" || body.transaction.length > 8192) throw new Error("Giao dịch không hợp lệ");
  const { Transaction, PublicKey } = await web3();
  const tx = Transaction.from(Uint8Array.from(atob(body.transaction), c => c.charCodeAt(0)));
  if (!tx.feePayer?.equals(new PublicKey(provider.publicKey!.toString()))) throw new Error("Ví ký giao dịch không khớp");
  const result = await provider.signAndSendTransaction(tx);
  return result.signature;
}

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

/** Giao dịch Chợ on-chain (`bb-market` Anchor): mua ngay, đặt giá đấu giá, hủy niêm yết, gửi/chấp nhận/hủy Offer */
async function sendMarketTx(
  build: (ctx: {
    signer: import("@solana/web3.js").PublicKey;
    programId: import("@solana/web3.js").PublicKey;
    config: import("@solana/web3.js").PublicKey;
    coreProgram: import("@solana/web3.js").PublicKey;
    systemProgram: import("@solana/web3.js").PublicKey;
    PublicKey: typeof import("@solana/web3.js").PublicKey;
    marketPda: typeof import("@bb/shared/src/bbmarket.ts").marketPda;
    marketInstruction: typeof import("@bb/shared/src/bbmarket.ts").marketInstruction;
  }) => import("@solana/web3.js").TransactionInstruction,
): Promise<string> {
  const { Connection, PublicKey, SystemProgram, Transaction } = await web3();
  const { BB_MARKET_PROGRAM_ID, CORE_PROGRAM_ID, marketInstruction, marketPda } = await import("@bb/shared/src/bbmarket.ts");
  const p = await ensureConnectedProvider();
  const signer = new PublicKey(p.publicKey!.toString());
  const conn = new Connection(rpcUrl(), "confirmed");
  const programId = BB_MARKET_PROGRAM_ID;
  const config = marketPda(programId, "config");
  const ix = build({ signer, programId, config, coreProgram: CORE_PROGRAM_ID, systemProgram: SystemProgram.programId, PublicKey, marketPda, marketInstruction });
  const tx = new Transaction().add(ix);
  tx.feePayer = signer;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const { signature } = await p.signAndSendTransaction(tx);
  await conn.confirmTransaction(signature, "confirmed");
  return signature;
}

export async function buyMarketOnchain(opts: { mintAddress: string; sellerWallet: string; treasury: string; affiliateWallet?: string | null }) {
  return sendMarketTx(({ signer, programId, config, coreProgram, systemProgram, PublicKey, marketPda, marketInstruction }) => {
    const asset = new PublicKey(opts.mintAddress);
    const seller = new PublicKey(opts.sellerWallet);
    const treasury = new PublicKey(opts.treasury);
    const affiliate = opts.affiliateWallet ? new PublicKey(opts.affiliateWallet) : treasury;
    return marketInstruction(programId, { kind: "buy_now" }, {
      config, buyer: signer, seller, asset,
      assetState: marketPda(programId, "asset", asset),
      listing: marketPda(programId, "listing", asset),
      treasury, affiliate,
      referral: marketPda(programId, "referral", signer),
      coreProgram, systemProgram,
    });
  });
}

export async function bidMarketOnchain(opts: { mintAddress: string; amountLamports: number; previousBidderWallet?: string | null; affiliateWallet?: string | null }) {
  return sendMarketTx(({ signer, programId, config, systemProgram, PublicKey, marketPda, marketInstruction }) => {
    const asset = new PublicKey(opts.mintAddress);
    const previousBidder = opts.previousBidderWallet ? new PublicKey(opts.previousBidderWallet) : signer;
    const affiliate = opts.affiliateWallet ? new PublicKey(opts.affiliateWallet) : signer;
    return marketInstruction(programId, { kind: "place_bid", amount: BigInt(Math.round(opts.amountLamports)) }, {
      config, bidder: signer, asset,
      listing: marketPda(programId, "listing", asset),
      previousBidder, affiliate,
      referral: marketPda(programId, "referral", signer),
      systemProgram,
    });
  });
}

export async function cancelListingOnchain(opts: { mintAddress: string }) {
  return sendMarketTx(({ signer, programId, config, coreProgram, systemProgram, PublicKey, marketPda, marketInstruction }) => {
    const asset = new PublicKey(opts.mintAddress);
    return marketInstruction(programId, { kind: "cancel_listing" }, {
      config, seller: signer, asset,
      assetState: marketPda(programId, "asset", asset),
      listing: marketPda(programId, "listing", asset),
      coreProgram, systemProgram,
    });
  });
}

export async function makeOfferOnchain(opts: { mintAddress: string; priceLamports: number; expiresAtSec: number; affiliateWallet?: string | null }) {
  return sendMarketTx(({ signer, programId, config, systemProgram, PublicKey, marketPda, marketInstruction }) => {
    const asset = new PublicKey(opts.mintAddress);
    const affiliate = opts.affiliateWallet ? new PublicKey(opts.affiliateWallet) : signer;
    return marketInstruction(programId, { kind: "make_offer", price: BigInt(Math.round(opts.priceLamports)), expiresAt: opts.expiresAtSec }, {
      config, buyer: signer, asset,
      assetState: marketPda(programId, "asset", asset),
      offer: marketPda(programId, "offer", asset, signer),
      affiliate,
      referral: marketPda(programId, "referral", signer),
      systemProgram,
    });
  });
}

export async function acceptOfferOnchain(opts: { mintAddress: string; buyerWallet: string; treasury: string; affiliateWallet?: string | null }) {
  return sendMarketTx(({ signer, programId, config, coreProgram, systemProgram, PublicKey, marketPda, marketInstruction }) => {
    const asset = new PublicKey(opts.mintAddress);
    const buyer = new PublicKey(opts.buyerWallet);
    const treasury = new PublicKey(opts.treasury);
    const affiliate = opts.affiliateWallet ? new PublicKey(opts.affiliateWallet) : treasury;
    return marketInstruction(programId, { kind: "accept_offer" }, {
      config, seller: signer, buyer, asset,
      assetState: marketPda(programId, "asset", asset),
      offer: marketPda(programId, "offer", asset, buyer),
      treasury, affiliate, coreProgram, systemProgram,
    });
  });
}

export async function cancelOfferOnchain(opts: { mintAddress: string }) {
  return sendMarketTx(({ signer, programId, PublicKey, marketPda, marketInstruction }) => {
    const asset = new PublicKey(opts.mintAddress);
    return marketInstruction(programId, { kind: "cancel_offer" }, {
      buyer: signer,
      offer: marketPda(programId, "offer", asset, signer),
    });
  });
}
