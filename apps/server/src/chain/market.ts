// Kết nối Solana Devnet cho program Anchor `bb-market`: đăng ký asset/creator/referral, keeper đấu giá/offer,
// xác minh txSig tức thì và đồng bộ sự kiện theo con trỏ (cursor/recovery).
import { PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { BB_MARKET_PROGRAM_ID, RARITY_ORDER, SEASON_ID, type LootRarity } from "@bb/shared";
import {
  CORE_PROGRAM_ID,
  decodeMarketAccount,
  decodeMarketEventsFromLogs,
  marketInstruction,
  marketPda,
  type MarketAccountMap,
  type MarketEvent,
} from "@bb/shared/src/bbmarket.ts";
import { chain } from "./chain.js";
import { rpc } from "./solana.js";
import { getCreator } from "../storage/creatorstore.js";
import { getIndexerCursor, indexMarketEvents, setIndexerCursor } from "../storage/marketstore.js";

export function marketProgramId(): PublicKey | null {
  const raw = process.env.BB_MARKET_PROGRAM_ID;
  if (raw !== undefined) {
    const t = raw.trim();
    if (!t || /^1{32,}$/.test(t)) return null;
    try {
      return new PublicKey(t);
    } catch {
      return null;
    }
  }
  return new PublicKey(BB_MARKET_PROGRAM_ID);
}

/** Chỉ bật luồng ký/đồng bộ authority Devnet khi có cả SERVER_KEYPAIR và BB_MARKET_PROGRAM_ID hợp lệ */
export const marketChainEnabled = () => !!(chain.authority && marketProgramId());

let cachedConfig: { pid: string; value: MarketAccountMap["MarketConfig"]; exp: number } | null = null;
let syncInFlight = false;

export async function fetchMarketConfig(pid = marketProgramId()): Promise<MarketAccountMap["MarketConfig"] | null> {
  if (!pid) return null;
  const pidStr = pid.toBase58();
  if (cachedConfig && cachedConfig.pid === pidStr && cachedConfig.exp > Date.now()) {
    return cachedConfig.value;
  }
  try {
    const info = await chain.conn.getAccountInfo(marketPda(pid, "config"), "confirmed");
    if (!info || !info.owner.equals(pid)) return null;
    const cfg = decodeMarketAccount("MarketConfig", info.data);
    cachedConfig = { pid: pidStr, value: cfg, exp: Date.now() + 60_000 };
    return cfg;
  } catch (e) {
    console.warn("[market-chain] fetchMarketConfig lỗi:", (e as Error).message);
    return null;
  }
}

async function sendMarketIx(ix: ReturnType<typeof marketInstruction>, label: string): Promise<string | null> {
  if (!chain.authority) return null;
  try {
    const tx = new Transaction().add(ix);
    const sig = await sendAndConfirmTransaction(chain.conn, tx, [chain.authority], { commitment: "confirmed" });
    console.log(`[market-chain] ${label} ${sig}`);
    return sig;
  } catch (e) {
    console.warn(`[market-chain] ${label} lỗi:`, (e as Error).message);
    return null;
  }
}

export async function registerAssetOnchain(input: {
  asset: string;
  itemId: string;
  instanceId: string;
  rarity: LootRarity | number;
  serialNo: number | bigint;
  maxSupply?: number | null;
  seasonId?: string;
}): Promise<string | null> {
  const pid = marketProgramId();
  if (!pid || !chain.authority) return null;
  try {
    const assetPk = new PublicKey(input.asset);
    const config = marketPda(pid, "config");
    const assetState = marketPda(pid, "asset", assetPk);
    const existing = await chain.conn.getAccountInfo(assetState, "confirmed");
    if (existing && existing.owner.equals(pid)) return "already_registered";

    const rarity = typeof input.rarity === "number" ? input.rarity : RARITY_ORDER.indexOf(input.rarity);
    if (rarity < 0 || rarity > 4) return null;
    const serialNo = BigInt(Math.max(1, Number(input.serialNo || 1)));
    const maxSupply = Math.max(0, Math.floor(input.maxSupply ?? 0));
    const seasonId = (input.seasonId || SEASON_ID).slice(0, 8);

    const ix = marketInstruction(
      pid,
      {
        kind: "register_asset",
        itemId: input.itemId,
        instanceId: input.instanceId,
        rarity,
        serialNo,
        maxSupply,
        seasonId,
      },
      {
        config,
        authority: chain.authority.publicKey,
        asset: assetPk,
        assetState,
        systemProgram: SystemProgram.programId,
      },
    );
    return await sendMarketIx(ix, `register_asset(${input.instanceId})`);
  } catch (e) {
    console.warn("[market-chain] registerAssetOnchain lỗi:", (e as Error).message);
    return null;
  }
}

export async function ensureAssetRegisteredOnchain(
  input: Parameters<typeof registerAssetOnchain>[0],
): Promise<string | null> {
  const first = await registerAssetOnchain(input);
  if (first) return first;
  await new Promise((r) => setTimeout(r, 400));
  return registerAssetOnchain(input);
}

export async function registerCreatorOnchain(wallet: string, code: string): Promise<string | null> {
  const pid = marketProgramId();
  if (!pid || !chain.authority) return null;
  try {
    const walletPk = new PublicKey(wallet);
    const normCode = code.trim().toUpperCase();
    const config = marketPda(pid, "config");
    const creator = marketPda(pid, "creator", walletPk);
    const existing = await chain.conn.getAccountInfo(creator, "confirmed");
    if (existing && existing.owner.equals(pid)) {
      const c = decodeMarketAccount("Creator", existing.data);
      if (c.wallet.equals(walletPk) && c.code === normCode) return "already_registered";
      if (c.wallet.equals(walletPk) && c.code !== normCode) return null;
    }
    const ix = marketInstruction(
      pid,
      { kind: "register_creator", code: normCode },
      {
        config,
        authority: chain.authority.publicKey,
        creator,
        wallet: walletPk,
        systemProgram: SystemProgram.programId,
      },
    );
    return await sendMarketIx(ix, `register_creator(${normCode})`);
  } catch (e) {
    console.warn("[market-chain] registerCreatorOnchain lỗi:", (e as Error).message);
    return null;
  }
}

export async function bindReferralOnchain(
  buyerWallet: string,
  creatorWallet: string,
  creatorCode?: string,
): Promise<string | null> {
  const pid = marketProgramId();
  if (!pid || !chain.authority) return null;
  if (!buyerWallet || !creatorWallet || buyerWallet === creatorWallet) return null;
  try {
    const buyerPk = new PublicKey(buyerWallet);
    const creatorWalletPk = new PublicKey(creatorWallet);
    const config = marketPda(pid, "config");
    const creator = marketPda(pid, "creator", creatorWalletPk);
    const referral = marketPda(pid, "referral", buyerPk);

    const creatorInfo = await chain.conn.getAccountInfo(creator, "confirmed");
    if (!creatorInfo || !creatorInfo.owner.equals(pid)) {
      const code = creatorCode ?? getCreator(creatorWallet)?.code;
      if (!code) return null;
      const regSig = await registerCreatorOnchain(creatorWallet, code);
      if (!regSig) return null;
    }

    const ix = marketInstruction(
      pid,
      { kind: "bind_referral" },
      {
        config,
        authority: chain.authority.publicKey,
        creator,
        buyer: buyerPk,
        referral,
        systemProgram: SystemProgram.programId,
      },
    );
    return await sendMarketIx(ix, `bind_referral(${buyerWallet.slice(0, 6)})`);
  } catch (e) {
    console.warn("[market-chain] bindReferralOnchain lỗi:", (e as Error).message);
    return null;
  }
}

export async function settleAuctionOnchain(assetAddress: string): Promise<string | null> {
  const pid = marketProgramId();
  if (!pid || !chain.authority) return null;
  try {
    const assetPk = new PublicKey(assetAddress);
    const config = marketPda(pid, "config");
    const assetState = marketPda(pid, "asset", assetPk);
    const listing = marketPda(pid, "listing", assetPk);

    const [listingInfo, cfg] = await Promise.all([
      chain.conn.getAccountInfo(listing, "confirmed"),
      fetchMarketConfig(pid),
    ]);
    if (!listingInfo || !listingInfo.owner.equals(pid) || !cfg) return null;

    const l = decodeMarketAccount("Listing", listingInfo.data);
    if (l.kind !== 1) return null;

    const slot = await chain.conn.getSlot("confirmed");
    const nowSec = (await chain.conn.getBlockTime(slot)) ?? Math.floor(Date.now() / 1000);
    if (nowSec < l.endsAt) return null;

    if (l.highestBid > 0n) {
      const stateInfo = await chain.conn.getAccountInfo(assetState, "confirmed");
      if (stateInfo && stateInfo.owner.equals(pid)) {
        const st = decodeMarketAccount("AssetState", stateInfo.data);
        if (st.lastSoldAt > 0 && nowSec < st.lastSoldAt + 300) return null;
      }
    }

    const ix = marketInstruction(
      pid,
      { kind: "settle_auction" },
      {
        config,
        keeper: chain.authority.publicKey,
        seller: l.seller,
        buyer: l.highestBid > 0n ? l.highestBidder : l.seller,
        asset: l.asset,
        assetState,
        listing,
        treasury: cfg.treasury,
        affiliate: l.highestBid > 0n ? l.affiliate : cfg.treasury,
        coreProgram: CORE_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      },
    );
    const sig = await sendMarketIx(ix, `settle_auction(${assetAddress.slice(0, 8)})`);
    if (sig) await verifyAndIndexMarketTx(sig);
    return sig;
  } catch (e) {
    console.warn("[market-chain] settleAuctionOnchain lỗi:", (e as Error).message);
    return null;
  }
}

export async function expireOfferOnchain(assetAddress: string, buyerWallet: string): Promise<string | null> {
  const pid = marketProgramId();
  if (!pid || !chain.authority) return null;
  try {
    const assetPk = new PublicKey(assetAddress);
    const buyerPk = new PublicKey(buyerWallet);
    const offerPda = marketPda(pid, "offer", assetPk, buyerPk);
    const offerInfo = await chain.conn.getAccountInfo(offerPda, "confirmed");
    if (!offerInfo || !offerInfo.owner.equals(pid)) return null;

    const o = decodeMarketAccount("Offer", offerInfo.data);
    const slot = await chain.conn.getSlot("confirmed");
    const nowSec = (await chain.conn.getBlockTime(slot)) ?? Math.floor(Date.now() / 1000);
    if (nowSec < o.expiresAt) return null;

    const ix = marketInstruction(
      pid,
      { kind: "expire_offer" },
      {
        keeper: chain.authority.publicKey,
        buyer: o.buyer,
        offer: offerPda,
      },
    );
    const sig = await sendMarketIx(ix, `expire_offer(${offerPda.toBase58().slice(0, 8)})`);
    if (sig) await verifyAndIndexMarketTx(sig);
    return sig;
  } catch (e) {
    console.warn("[market-chain] expireOfferOnchain lỗi:", (e as Error).message);
    return null;
  }
}

interface JsonTxResult {
  slot?: number;
  blockTime?: number | null;
  meta?: { err: unknown; logMessages?: string[] } | null;
}

export async function verifyAndIndexMarketTx(
  txSig: string,
  expectedKind?: MarketEvent["name"][],
  hints?: { sellerNameHint?: string; bidderNameHint?: string; buyerNameHint?: string },
): Promise<{ ok: true; events: MarketEvent[]; touchedWallets: string[]; indexed: number } | { ok: false; error: string }> {
  const pid = marketProgramId();
  if (!pid) return { ok: false, error: "Chợ on-chain chưa được cấu hình" };
  const sig = String(txSig ?? "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,100}$/.test(sig)) {
    return { ok: false, error: "Chữ ký giao dịch Solana không hợp lệ" };
  }

  let txRes: JsonTxResult | null = null;
  for (let i = 0; i < 10; i++) {
    try {
      txRes = await rpc<JsonTxResult | null>("getTransaction", [
        sig,
        { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
      ]);
      if (txRes) break;
    } catch (e) {
      console.warn("[market-chain] getTransaction lỗi:", (e as Error).message);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  if (!txRes) return { ok: false, error: "Chờ xác nhận giao dịch quá lâu" };
  if (txRes.meta?.err) return { ok: false, error: "Giao dịch thất bại trên Solana" };

  const events = decodeMarketEventsFromLogs(txRes.meta?.logMessages ?? [], pid);
  if (events.length === 0 || (expectedKind && !events.some((e) => expectedKind.includes(e.name)))) {
    return { ok: false, error: "Không xác minh được giao dịch chợ trên Solana" };
  }

  const res = indexMarketEvents({
    programId: pid.toBase58(),
    txSig: sig,
    slot: txRes.slot ?? 0,
    blockTimeSec: txRes.blockTime ?? null,
    events,
    updateCursor: false,
    ...hints,
  });

  return { ok: true, events, touchedWallets: res.touchedWallets, indexed: res.indexed };
}

export async function syncMarketCursor(): Promise<number> {
  if (!marketChainEnabled() || syncInFlight) return 0;
  const pid = marketProgramId();
  if (!pid) return 0;

  syncInFlight = true;
  try {
    const pidStr = pid.toBase58();
    const cursor = getIndexerCursor(pidStr);
    const collected: Array<{ signature: string; slot: number; err: unknown; blockTime?: number | null }> = [];
    let before: string | undefined;
    const MAX_PAGES = 20;
    const PAGE_SIZE = 50;
    let reachedCap = false;

    for (let page = 0; page < MAX_PAGES; page++) {
      const batch = await chain.conn.getSignaturesForAddress(
        pid,
        { until: cursor.lastSignature ?? undefined, before, limit: PAGE_SIZE },
        "confirmed",
      );
      if (!batch.length) break;
      collected.push(...batch);
      if (batch.length < PAGE_SIZE) break;
      before = batch[batch.length - 1].signature;
      if (page === MAX_PAGES - 1) reachedCap = true;
    }

    if (reachedCap) {
      console.warn(
        `[market-chain] syncMarketCursor đã chạm giới hạn ${MAX_PAGES * PAGE_SIZE} giao dịch trước cursor ${cursor.lastSignature ?? "genesis"}; lịch sử cũ hơn có thể bị cắt bớt`,
      );
    }

    if (!collected.length) return 0;

    // Xử lý từ cũ tới mới để đảm bảo thứ tự & cập nhật cursor liên tục không bỏ sót
    collected.reverse();
    let totalIndexed = 0;
    let lastGoodSig = cursor.lastSignature;
    let lastGoodSlot = cursor.lastSlot;

    for (const s of collected) {
      if (s.err !== null) {
        lastGoodSig = s.signature;
        lastGoodSlot = Math.max(lastGoodSlot, s.slot);
        continue;
      }
      let txRes: JsonTxResult | null = null;
      try {
        txRes = await rpc<JsonTxResult | null>("getTransaction", [
          s.signature,
          { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
        ]);
      } catch (e) {
        console.warn("[market-chain] sync getTransaction lỗi:", (e as Error).message);
        break;
      }
      if (!txRes) break;

      if (!txRes.meta?.err) {
        const events = decodeMarketEventsFromLogs(txRes.meta?.logMessages ?? [], pid);
        const r = indexMarketEvents({
          programId: pidStr,
          txSig: s.signature,
          slot: txRes.slot ?? s.slot,
          blockTimeSec: txRes.blockTime ?? s.blockTime ?? null,
          events,
          updateCursor: true,
        });
        totalIndexed += r.indexed;
      }
      lastGoodSig = s.signature;
      lastGoodSlot = Math.max(lastGoodSlot, txRes.slot ?? s.slot);
    }

    if (lastGoodSig && lastGoodSig !== cursor.lastSignature) {
      setIndexerCursor(pidStr, lastGoodSig, lastGoodSlot);
    }
    return totalIndexed;
  } catch (e) {
    console.warn("[market-chain] syncMarketCursor lỗi:", (e as Error).message);
    return 0;
  } finally {
    syncInFlight = false;
  }
}
