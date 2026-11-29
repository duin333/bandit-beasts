// Chợ Reselling, Đấu giá (Anti-Snipe), Offer trực tiếp, Lịch sử giao dịch & Indexer sự kiện Solana bb-market.
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { PublicKey } from "@solana/web3.js";
import {
  AUCTION_DURATIONS_SEC,
  BB_MARKET_PROGRAM_ID,
  ITEM_BY_ID,
  MARKET_FEES,
  RARITY_META,
  splitSaleProceeds,
  type LootRarity,
  type MarketListingView,
  type MarketOfferView,
  type MarketTradeView,
} from "@bb/shared";
import { decodeMarketEventsFromLogs, type MarketEvent } from "@bb/shared/src/bbmarket.ts";
import { tx } from "./kvdb.js";
import { getOwnedItem, grantLootItem, lootDb, lootOwnerKey } from "./lootbase.js";
import { creditRevenue, getAffiliate, getCreator } from "./creatorstore.js";

export { getOwnedItem, grantLootItem, lootOwnerKey };

const DEFAULT_PROGRAM_ID = BB_MARKET_PROGRAM_ID;
const ZERO_PUBKEY = PublicKey.default.toBase58();
const RESELL_COOLDOWN_SOURCES = new Set(["market", "auction", "offer"]);

interface PendingAffiliate {
  creatorWallet: string;
  amountLamports: number;
  refId: string;
}

const walletFromOwner = (ownerId: string | null | undefined): string =>
  ownerId && ownerId.startsWith("w:") ? ownerId.slice(2) : (ownerId ?? "");

const shortWallet = (w: string) => (w.length > 10 ? `${w.slice(0, 4)}…${w.slice(-4)}` : w || "Player");

function minimumNextBid(startPrice: number, highestBid: number): number {
  if (highestBid <= 0) return startPrice;
  const step = Number((BigInt(highestBid) * 5n + 99n) / 100n);
  return highestBid + Math.max(step, MARKET_FEES.minBidStepLamports);
}

function flushPendingAffiliates(pending: PendingAffiliate[]) {
  for (const a of pending) {
    if (!a.creatorWallet || a.amountLamports <= 0) continue;
    try {
      if (getCreator(a.creatorWallet)) {
        creditRevenue({
          creatorWallet: a.creatorWallet,
          source: "market_affiliate",
          amountLamports: a.amountLamports,
          refId: a.refId,
          settledOnchain: true,
        });
      }
    } catch (e) {
      console.warn("[marketstore] creditRevenue warning:", (e as Error).message);
    }
  }
}

function resolveActiveAffiliate(buyerWallet: string, now: number): string | null {
  if (!buyerWallet) return null;
  const aff = getAffiliate(`w:${buyerWallet}`, buyerWallet, now);
  if (!aff || aff.wallet === buyerWallet) return null;
  return aff.wallet;
}

function recordSettledTradeInTx(
  d: DatabaseSync,
  pending: PendingAffiliate[],
  input: {
    tradeId?: string;
    itemId: string;
    instanceId: string;
    serialNo: number | null;
    sellerWallet: string;
    buyerWallet: string;
    priceLamports: number;
    sellerNet?: number;
    platformFee?: number;
    affiliateFee?: number;
    affiliateWallet: string | null;
    kind: "fixed" | "auction" | "offer";
    txSig: string | null;
    settledAt: number;
  },
): MarketTradeView | null {
  if (input.txSig) {
    const dup = d.prepare("SELECT trade_id FROM market_trades WHERE tx_sig = ?").get(input.txSig) as { trade_id: string } | undefined;
    if (dup) return null;
  }

  const effectiveAffWallet =
    input.affiliateWallet && input.affiliateWallet !== input.buyerWallet && input.affiliateWallet !== ZERO_PUBKEY
      ? input.affiliateWallet
      : null;

  let sellerNet = input.sellerNet;
  let platformFee = input.platformFee;
  let affiliateFee = input.affiliateFee;

  if (sellerNet === undefined || platformFee === undefined || affiliateFee === undefined) {
    const split = splitSaleProceeds(input.priceLamports, !!effectiveAffWallet);
    sellerNet = split.sellerNet;
    platformFee = split.platformFee;
    affiliateFee = split.affiliateFee;
  } else if (!effectiveAffWallet && affiliateFee > 0) {
    platformFee += affiliateFee;
    affiliateFee = 0;
  }

  const tradeId = input.tradeId ?? randomUUID();
  d.prepare(`
    INSERT INTO market_trades (
      trade_id, item_id, instance_id, serial_no, seller_wallet, buyer_wallet,
      price_lamports, seller_net, platform_fee, affiliate_fee, affiliate_wallet,
      kind, tx_sig, settled_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    tradeId,
    input.itemId,
    input.instanceId,
    input.serialNo,
    input.sellerWallet,
    input.buyerWallet,
    input.priceLamports,
    sellerNet,
    platformFee,
    affiliateFee,
    effectiveAffWallet,
    input.kind,
    input.txSig,
    input.settledAt,
  );

  if (effectiveAffWallet && affiliateFee > 0) {
    pending.push({
      creatorWallet: effectiveAffWallet,
      amountLamports: affiliateFee,
      refId: input.txSig ? `market:${input.txSig}` : `market:${tradeId}`,
    });
  }

  return {
    tradeId,
    itemId: input.itemId,
    instanceId: input.instanceId,
    serialNo: input.serialNo,
    sellerWallet: input.sellerWallet,
    buyerWallet: input.buyerWallet,
    priceLamports: input.priceLamports,
    sellerNet,
    platformFee,
    affiliateFee,
    affiliateWallet: effectiveAffWallet,
    kind: input.kind,
    txSig: input.txSig,
    settledAt: input.settledAt,
  };
}

// ==================== ĐẤU GIÁ HẾT HẠN & DANH SÁCH CHỢ ====================

export function settleExpiredAuctions(now = Date.now()): number {
  const d = lootDb();
  const expired = d.prepare(`
    SELECT m.listing_id, m.instance_id, m.item_id, m.seller_wallet,
           m.highest_bidder_id, m.highest_bidder_wallet, m.highest_bid_lamports,
           i.serial_no
    FROM market_listings m
    LEFT JOIN player_nft_items i ON i.instance_id = m.instance_id
    WHERE m.status = 'active'
      AND m.kind = 'auction'
      AND m.ends_at IS NOT NULL
      AND m.ends_at <= ?
      AND m.listing_pda IS NULL
      AND (m.mint_address IS NULL OR m.tx_sig IS NULL)
  `).all(now) as Array<{
    listing_id: string;
    instance_id: string;
    item_id: string;
    seller_wallet: string;
    highest_bidder_id: string | null;
    highest_bidder_wallet: string | null;
    highest_bid_lamports: number;
    serial_no: number | null;
  }>;
  if (!expired.length) return 0;

  const pending: PendingAffiliate[] = [];
  let settledCount = 0;
  tx(d, () => {
    for (const a of expired) {
      if (a.highest_bidder_id && a.highest_bid_lamports > 0) {
        const upd = d.prepare(
          "UPDATE market_listings SET status = 'sold', settled_at = ? WHERE listing_id = ? AND status = 'active' AND listing_pda IS NULL AND (mint_address IS NULL OR tx_sig IS NULL)",
        ).run(now, a.listing_id);
        if (upd.changes !== 1) continue;
        settledCount++;
        d.prepare(
          "UPDATE player_nft_items SET player_id = ?, equipped = 0, listed_id = NULL, acquired_via = 'auction', acquired_at = ? WHERE instance_id = ?",
        ).run(a.highest_bidder_id, now, a.instance_id);
        const buyerWallet = a.highest_bidder_wallet || walletFromOwner(a.highest_bidder_id);
        const affWallet = resolveActiveAffiliate(buyerWallet, now);
        recordSettledTradeInTx(d, pending, {
          itemId: a.item_id,
          instanceId: a.instance_id,
          serialNo: a.serial_no ?? null,
          sellerWallet: a.seller_wallet,
          buyerWallet,
          priceLamports: a.highest_bid_lamports,
          affiliateWallet: affWallet,
          kind: "auction",
          txSig: null,
          settledAt: now,
        });
      } else {
        const upd = d.prepare(
          "UPDATE market_listings SET status = 'expired', settled_at = ? WHERE listing_id = ? AND status = 'active' AND listing_pda IS NULL AND (mint_address IS NULL OR tx_sig IS NULL)",
        ).run(now, a.listing_id);
        if (upd.changes !== 1) continue;
        settledCount++;
        d.prepare("UPDATE player_nft_items SET listed_id = NULL WHERE instance_id = ?").run(a.instance_id);
      }
    }
  });
  flushPendingAffiliates(pending);
  return settledCount;
}

type ListingQueryRow = {
  listing_id: string;
  instance_id: string;
  seller_id: string;
  seller_wallet: string;
  seller_name: string;
  item_id: string;
  rarity: LootRarity;
  mint_address: string | null;
  kind: "fixed" | "auction";
  price_lamports: number;
  min_floor_lamports: number;
  highest_bid_lamports: number;
  highest_bidder_wallet: string | null;
  highest_bidder_name: string | null;
  bid_count: number;
  ends_at: number | null;
  original_ends_at: number | null;
  tx_sig: string | null;
  created_at: number;
  serial_no: number | null;
  max_supply: number | null;
  season_id: string | null;
  origin: string | null;
  streamer_tag: string | null;
};

function mapListingRow(r: ListingQueryRow): MarketListingView {
  return {
    listingId: r.listing_id,
    instanceId: r.instance_id,
    sellerId: r.seller_id,
    sellerWallet: r.seller_wallet,
    sellerName: r.seller_name,
    itemId: r.item_id,
    rarity: r.rarity,
    mintAddress: r.mint_address,
    kind: r.kind,
    priceLamports: r.price_lamports,
    minFloorLamports: r.min_floor_lamports,
    highestBidLamports: r.highest_bid_lamports,
    highestBidderWallet: r.highest_bidder_wallet,
    highestBidderName: r.highest_bidder_name,
    bidCount: r.bid_count,
    endsAt: r.ends_at,
    originalEndsAt: r.original_ends_at,
    txSig: r.tx_sig,
    createdAt: r.created_at,
    serialNo: r.serial_no,
    maxSupply: r.max_supply,
    seasonId: r.season_id ?? undefined,
    origin: r.origin ?? undefined,
    streamerTag: r.streamer_tag,
  };
}

export function listActiveMarket(): MarketListingView[] {
  settleExpiredAuctions();
  const d = lootDb();
  const rows = d.prepare(`
    SELECT m.listing_id, m.instance_id, m.seller_id, m.seller_wallet, m.seller_name, m.item_id, m.rarity, m.mint_address,
           m.kind, m.price_lamports, m.min_floor_lamports, m.highest_bid_lamports, m.highest_bidder_wallet, m.highest_bidder_name,
           m.bid_count, m.ends_at, m.original_ends_at, m.tx_sig, m.created_at,
           i.serial_no, i.max_supply, i.season_id, i.origin, i.streamer_tag
    FROM market_listings m
    LEFT JOIN player_nft_items i ON i.instance_id = m.instance_id
    WHERE m.status = 'active' ORDER BY m.created_at DESC LIMIT 100
  `).all() as ListingQueryRow[];

  const floorByItem = new Map<string, number>();
  for (const r of rows) {
    const cur = floorByItem.get(r.item_id);
    if (cur === undefined || r.price_lamports < cur) floorByItem.set(r.item_id, r.price_lamports);
  }
  const lastSaleByItem = new Map<string, number>();
  for (const r of d.prepare(`
    SELECT t1.item_id, t1.price_lamports
    FROM market_trades t1
    WHERE NOT EXISTS (
      SELECT 1 FROM market_trades t2
      WHERE t2.item_id = t1.item_id AND (t2.settled_at > t1.settled_at OR (t2.settled_at = t1.settled_at AND t2.rowid > t1.rowid))
    )
  `).all() as { item_id: string; price_lamports: number }[]) {
    lastSaleByItem.set(r.item_id, r.price_lamports);
  }

  return rows.map((r) => ({
    ...mapListingRow(r),
    floorPrice: floorByItem.get(r.item_id) ?? ITEM_BY_ID[r.item_id]?.floorLamports ?? null,
    lastSale: lastSaleByItem.get(r.item_id) ?? null,
  }));
}

export function getListing(listingId: string): MarketListingView | null {
  settleExpiredAuctions();
  const r = lootDb().prepare(`
    SELECT m.listing_id, m.instance_id, m.seller_id, m.seller_wallet, m.seller_name, m.item_id, m.rarity, m.mint_address,
           m.kind, m.price_lamports, m.min_floor_lamports, m.highest_bid_lamports, m.highest_bidder_wallet, m.highest_bidder_name,
           m.bid_count, m.ends_at, m.original_ends_at, m.tx_sig, m.created_at,
           i.serial_no, i.max_supply, i.season_id, i.origin, i.streamer_tag
    FROM market_listings m
    LEFT JOIN player_nft_items i ON i.instance_id = m.instance_id
    WHERE (m.listing_id = ? OR m.listing_pda = ?) AND m.status = 'active'
    ORDER BY m.created_at DESC
    LIMIT 1
  `).get(listingId, listingId) as ListingQueryRow | undefined;
  return r ? mapListingRow(r) : null;
}

export function createMarketListing(input: {
  playerId: string;
  wallet: string;
  sellerName: string;
  instanceId: string;
  kind: "fixed" | "auction";
  priceLamports: number;
  durationSec?: number;
  txSig?: string | null;
  listingPda?: string | null;
}): { ok: true; listingId: string } | { ok: false; code?: "NOT_FOUND" | "ALREADY_LISTED" | "COOLDOWN_ACTIVE" | "FLOOR_PRICE" | "INVALID_ITEM"; error: string } {
  const d = lootDb(), now = Date.now();
  const item = getOwnedItem(input.playerId, input.instanceId);
  if (!item) return { ok: false, code: "NOT_FOUND", error: "Bạn không sở hữu vật phẩm này" };
  if (item.listedId) return { ok: false, code: "ALREADY_LISTED", error: "Vật phẩm đang được rao bán trên Chợ" };
  if (RESELL_COOLDOWN_SOURCES.has(item.acquiredVia) && now - item.acquiredAt < MARKET_FEES.resellCooldownSec * 1000) {
    return { ok: false, code: "COOLDOWN_ACTIVE", error: "Vật phẩm đang trong thời gian chờ 5 phút trước khi bán lại" };
  }
  const def = ITEM_BY_ID[item.itemId];
  if (!def) return { ok: false, code: "INVALID_ITEM", error: "Vật phẩm không hợp lệ" };
  const floorLamports = RARITY_META[item.rarity]?.floorLamports ?? def.floorLamports;
  const price = Math.floor(Number(input.priceLamports) || 0);
  if (!Number.isSafeInteger(price) || price < floorLamports) {
    return { ok: false, code: "FLOOR_PRICE", error: "Giá đăng bán thấp hơn giá sàn quy định" };
  }
  const dur = input.kind === "auction"
    ? (AUCTION_DURATIONS_SEC.includes(input.durationSec as (typeof AUCTION_DURATIONS_SEC)[number]) ? input.durationSec! : 1800)
    : null;
  const endsAt = dur ? now + dur * 1000 : null;
  const listingId = randomUUID();
  try {
    tx(d, () => {
      d.prepare(`
        INSERT INTO market_listings
          (listing_id, instance_id, seller_id, seller_wallet, seller_name, item_id, rarity, mint_address, kind,
           price_lamports, min_floor_lamports, ends_at, original_ends_at, tx_sig, listing_pda, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        listingId, item.instanceId, input.playerId, input.wallet, input.sellerName.slice(0, 18) || "Player",
        item.itemId, item.rarity, item.mintAddress, input.kind, price, floorLamports,
        endsAt, endsAt, input.txSig ?? null, input.listingPda ?? null, now,
      );
      d.prepare("UPDATE player_nft_items SET listed_id = ?, equipped = 0 WHERE instance_id = ?").run(listingId, item.instanceId);
    });
    return { ok: true, listingId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export function cancelMarketListing(playerId: string, listingId: string): { ok: boolean; error?: string } {
  const d = lootDb(), now = Date.now();
  const row = d.prepare("SELECT instance_id, seller_id, bid_count, status FROM market_listings WHERE listing_id = ?")
    .get(listingId) as { instance_id: string; seller_id: string; bid_count: number; status: string } | undefined;
  if (!row || row.status !== "active") return { ok: false, error: "Tin rao không còn hoạt động" };
  if (row.seller_id !== playerId) return { ok: false, error: "Chỉ người bán mới có quyền hủy" };
  if (row.bid_count > 0) return { ok: false, error: "Đấu giá đã có người đặt giá, không thể hủy" };
  tx(d, () => {
    d.prepare("UPDATE market_listings SET status = 'cancelled', settled_at = ? WHERE listing_id = ?").run(now, listingId);
    d.prepare("UPDATE player_nft_items SET listed_id = NULL WHERE instance_id = ?").run(row.instance_id);
  });
  return { ok: true };
}

export function completeFixedBuy(
  buyerId: string,
  listingId: string,
  opts?: { buyerWallet?: string; txSig?: string | null; settledAt?: number },
): { ok: boolean; code?: "ALREADY_SOLD" | "NOT_FOUND" | "SELF_BUY"; trade?: MarketTradeView; error?: string } {
  const d = lootDb();
  const now = opts?.settledAt ?? Date.now();
  const buyerWallet = opts?.buyerWallet || walletFromOwner(buyerId);
  const pending: PendingAffiliate[] = [];
  let trade: MarketTradeView | null = null;
  try {
    const res = tx(d, () => {
      const row = d.prepare(`
        SELECT m.instance_id, m.seller_id, m.seller_wallet, m.item_id, m.kind, m.status, m.price_lamports, i.serial_no
        FROM market_listings m
        LEFT JOIN player_nft_items i ON i.instance_id = m.instance_id
        WHERE m.listing_id = ?
      `).get(listingId) as {
        instance_id: string;
        seller_id: string;
        seller_wallet: string;
        item_id: string;
        kind: string;
        status: string;
        price_lamports: number;
        serial_no: number | null;
      } | undefined;
      if (!row || row.kind !== "fixed") {
        return { ok: false as const, code: "NOT_FOUND" as const, error: "Món đồ không còn bán ngay" };
      }
      if (row.status !== "active") {
        return { ok: false as const, code: "ALREADY_SOLD" as const, error: "Món đồ đã được người khác mua" };
      }
      if (row.seller_id === buyerId || (buyerWallet && row.seller_wallet === buyerWallet)) {
        return { ok: false as const, code: "SELF_BUY" as const, error: "Không thể tự mua vật phẩm của chính mình" };
      }
      const upd = d.prepare(
        "UPDATE market_listings SET status = 'sold', settled_at = ?, settled_tx_sig = COALESCE(settled_tx_sig, ?) WHERE listing_id = ? AND status = 'active' AND kind = 'fixed'",
      ).run(now, opts?.txSig ?? null, listingId);
      if (upd.changes !== 1) {
        return { ok: false as const, code: "ALREADY_SOLD" as const, error: "Món đồ đã được người khác mua" };
      }
      d.prepare(
        "UPDATE player_nft_items SET player_id = ?, equipped = 0, listed_id = NULL, acquired_via = 'market', acquired_at = ? WHERE instance_id = ?",
      ).run(buyerId, now, row.instance_id);
      const affWallet = resolveActiveAffiliate(buyerWallet, now);
      trade = recordSettledTradeInTx(d, pending, {
        itemId: row.item_id,
        instanceId: row.instance_id,
        serialNo: row.serial_no ?? null,
        sellerWallet: row.seller_wallet,
        buyerWallet,
        priceLamports: row.price_lamports,
        affiliateWallet: affWallet,
        kind: "fixed",
        txSig: opts?.txSig ?? null,
        settledAt: now,
      });
      return { ok: true as const };
    });
    if (!res.ok) return res;
    flushPendingAffiliates(pending);
    return { ok: true, trade: trade ?? undefined };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export function placeAuctionBid(input: {
  bidderId: string;
  bidderWallet: string;
  bidderName: string;
  listingId: string;
  bidLamports: number;
  txSig?: string | null;
}): { ok: boolean; endsAt?: number; error?: string } {
  settleExpiredAuctions();
  const d = lootDb(), now = Date.now();
  try {
    return tx(d, () => {
      const row = d.prepare(`
        SELECT seller_id, seller_wallet, kind, status, price_lamports, highest_bid_lamports, ends_at, original_ends_at
        FROM market_listings WHERE listing_id = ?
      `).get(input.listingId) as {
        seller_id: string;
        seller_wallet: string;
        kind: string;
        status: string;
        price_lamports: number;
        highest_bid_lamports: number;
        ends_at: number | null;
        original_ends_at: number | null;
      } | undefined;
      if (!row || row.status !== "active" || row.kind !== "auction") throw new Error("Phiên đấu giá đã kết thúc");
      if (row.ends_at && row.ends_at <= now) throw new Error("Phiên đấu giá đã hết giờ");
      if (row.seller_id === input.bidderId || row.seller_wallet === input.bidderWallet) {
        throw new Error("Không thể tự đặt giá đấu giá của mình");
      }
      const minNext = minimumNextBid(row.price_lamports, row.highest_bid_lamports);
      const bid = Math.floor(Number(input.bidLamports) || 0);
      if (!Number.isSafeInteger(bid) || bid < minNext) {
        throw new Error("Giá đặt chưa đạt bước giá tối thiểu");
      }

      let nextEndsAt = row.ends_at;
      if (nextEndsAt !== null && nextEndsAt - now <= MARKET_FEES.antiSnipeSec * 1000) {
        const origEndsAt = row.original_ends_at ?? nextEndsAt;
        const maxEndsAt = origEndsAt + MARKET_FEES.antiSnipeMaxExtSec * 1000;
        nextEndsAt = Math.min(nextEndsAt + MARKET_FEES.antiSnipeSec * 1000, maxEndsAt);
      }

      d.prepare(`
        UPDATE market_listings
        SET highest_bid_lamports = ?, highest_bidder_id = ?, highest_bidder_wallet = ?, highest_bidder_name = ?,
            bid_count = bid_count + 1, ends_at = ?, original_ends_at = COALESCE(original_ends_at, ?)
        WHERE listing_id = ?
      `).run(
        bid,
        input.bidderId,
        input.bidderWallet,
        input.bidderName.slice(0, 18) || "Player",
        nextEndsAt,
        row.ends_at,
        input.listingId,
      );
      d.prepare(`
        INSERT INTO market_bids (listing_id, bidder_id, bidder_wallet, bidder_name, bid_lamports, tx_sig, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        input.listingId,
        input.bidderId,
        input.bidderWallet,
        input.bidderName.slice(0, 18) || "Player",
        bid,
        input.txSig ?? null,
        now,
      );
      return { ok: true, endsAt: nextEndsAt ?? undefined };
    });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

// ==================== OFFER TRỰC TIẾP ====================

type OfferRow = {
  offer_id: string;
  instance_id: string;
  item_id: string;
  mint_address: string | null;
  buyer_id: string;
  buyer_wallet: string;
  buyer_name: string;
  seller_wallet: string | null;
  price_lamports: number;
  expires_at: number;
  status: "active" | "accepted" | "cancelled" | "expired";
  tx_sig: string | null;
  created_at: number;
};

function mapOfferRow(r: OfferRow): MarketOfferView {
  return {
    offerId: r.offer_id,
    instanceId: r.instance_id,
    itemId: r.item_id,
    mintAddress: r.mint_address,
    buyerWallet: r.buyer_wallet,
    buyerName: r.buyer_name,
    sellerWallet: r.seller_wallet,
    priceLamports: r.price_lamports,
    amountLamports: r.price_lamports,
    expiresAt: r.expires_at,
    status: r.status,
    txSig: r.tx_sig,
    createdAt: r.created_at,
  };
}

export function expireOffers(now = Date.now()): number {
  const res = lootDb().prepare(
    "UPDATE market_offers SET status = 'expired', settled_at = ? WHERE status = 'active' AND expires_at <= ? AND offer_pda IS NULL AND (mint_address IS NULL OR tx_sig IS NULL)",
  ).run(now, now);
  return Number(res.changes ?? 0);
}

export function makeOffer(input: {
  buyerId?: string;
  buyerWallet: string;
  buyerName?: string;
  instanceId?: string;
  itemId?: string;
  mintAddress?: string;
  priceLamports: number;
  expiresInSec?: number;
  txSig?: string | null;
  offerPda?: string | null;
}): { ok: true; offer: MarketOfferView; ownerPlayerId: string } | { ok: false; code?: string; error: string } {
  const d = lootDb(), now = Date.now();
  expireOffers(now);
  const buyerWallet = input.buyerWallet.trim();
  if (!buyerWallet) return { ok: false, code: "NEED_WALLET", error: "Hãy kết nối ví Solana để gửi hoặc quản lý Offer" };
  const buyerId = input.buyerId || `w:${buyerWallet}`;

  let target: {
    instance_id: string;
    player_id: string;
    item_id: string;
    rarity: LootRarity;
    mint_address: string | null;
    listed_id: string | null;
  } | undefined;

  if (input.instanceId) {
    target = d.prepare(
      "SELECT instance_id, player_id, item_id, rarity, mint_address, listed_id FROM player_nft_items WHERE instance_id = ?",
    ).get(input.instanceId) as typeof target;
  } else if (input.mintAddress) {
    target = d.prepare(
      "SELECT instance_id, player_id, item_id, rarity, mint_address, listed_id FROM player_nft_items WHERE mint_address = ?",
    ).get(input.mintAddress) as typeof target;
  }
  if (!target) return { ok: false, code: "NOT_FOUND", error: "Không tìm thấy vật phẩm để gửi Offer" };
  if (target.player_id === buyerId || walletFromOwner(target.player_id) === buyerWallet) {
    return { ok: false, code: "SELF_OFFER", error: "Không thể tự gửi Offer cho vật phẩm của mình" };
  }

  const price = Math.floor(Number(input.priceLamports) || 0);
  const floor = RARITY_META[target.rarity]?.floorLamports ?? ITEM_BY_ID[target.item_id]?.floorLamports ?? 0;
  if (!Number.isSafeInteger(price) || price <= 0 || price < floor) {
    return { ok: false, code: "FLOOR_PRICE", error: "Giá Offer phải lớn hơn hoặc bằng giá sàn" };
  }

  const durSec = typeof input.expiresInSec === "number" && Number.isFinite(input.expiresInSec)
    ? Math.floor(input.expiresInSec)
    : 86400;
  if (durSec < 60 || durSec > 30 * 86400) {
    return { ok: false, code: "INVALID_EXPIRY", error: "Thời hạn Offer không hợp lệ" };
  }

  const sellerWallet = walletFromOwner(target.player_id) || null;
  const affWallet = resolveActiveAffiliate(buyerWallet, now);
  const offerId = randomUUID();
  const buyerName = (input.buyerName || shortWallet(buyerWallet)).slice(0, 18);
  const expiresAt = now + durSec * 1000;

  d.prepare(`
    INSERT INTO market_offers (
      offer_id, instance_id, item_id, mint_address, buyer_id, buyer_wallet, buyer_name,
      seller_wallet, price_lamports, affiliate_wallet, status, tx_sig, offer_pda, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)
  `).run(
    offerId,
    target.instance_id,
    target.item_id,
    target.mint_address,
    buyerId,
    buyerWallet,
    buyerName,
    sellerWallet,
    price,
    affWallet,
    input.txSig ?? null,
    input.offerPda ?? null,
    expiresAt,
    now,
  );

  const row = d.prepare("SELECT * FROM market_offers WHERE offer_id = ?").get(offerId) as OfferRow;
  return { ok: true, offer: mapOfferRow(row), ownerPlayerId: target.player_id };
}

export const makeMarketOffer = makeOffer;

export function acceptOffer(
  sellerIdOrWallet: string,
  offerId: string,
  opts?: { sellerWallet?: string; txSig?: string | null; settledAt?: number },
): { ok: true; offer: MarketOfferView; trade: MarketTradeView; buyerId: string; buyerWallet: string; sellerWallet: string } | { ok: false; code?: string; error: string } {
  const d = lootDb();
  const now = opts?.settledAt ?? Date.now();
  const sellerWallet = opts?.sellerWallet || walletFromOwner(sellerIdOrWallet);
  const sellerId = sellerIdOrWallet.startsWith("w:") ? sellerIdOrWallet : `w:${sellerWallet}`;
  const pending: PendingAffiliate[] = [];

  try {
    const res = tx(d, () => {
      d.prepare(
        "UPDATE market_offers SET status = 'expired', settled_at = ? WHERE status = 'active' AND expires_at <= ? AND offer_pda IS NULL AND (mint_address IS NULL OR tx_sig IS NULL)",
      ).run(now, now);
      const offer = (
        d.prepare("SELECT * FROM market_offers WHERE offer_id = ? LIMIT 1").get(offerId) ??
        d.prepare(
          "SELECT * FROM market_offers WHERE offer_pda = ? ORDER BY (status = 'active') DESC, created_at DESC, rowid DESC LIMIT 1",
        ).get(offerId)
      ) as (OfferRow & { affiliate_wallet: string | null }) | undefined;
      if (!offer || offer.status !== "active" || offer.expires_at <= now) {
        return { ok: false as const, code: "OFFER_INACTIVE", error: "Offer không còn hoạt động" };
      }
      if (offer.buyer_id === sellerId || offer.buyer_wallet === sellerWallet) {
        return { ok: false as const, code: "SELF_TRADE", error: "Không thể tự chấp nhận Offer của chính mình" };
      }
      const item = d.prepare(
        "SELECT instance_id, player_id, item_id, listed_id, acquired_via, acquired_at, serial_no FROM player_nft_items WHERE instance_id = ?",
      ).get(offer.instance_id) as {
        instance_id: string;
        player_id: string;
        item_id: string;
        listed_id: string | null;
        acquired_via: string;
        acquired_at: number;
        serial_no: number | null;
      } | undefined;
      if (!item || item.player_id !== sellerId) {
        return { ok: false as const, code: "NOT_OWNER", error: "Chỉ chủ sở hữu mới có thể chấp nhận Offer" };
      }
      if (item.listed_id) {
        return { ok: false as const, code: "ALREADY_LISTED", error: "Vật phẩm đang được rao bán trên Chợ" };
      }
      if (RESELL_COOLDOWN_SOURCES.has(item.acquired_via) && now - item.acquired_at < MARKET_FEES.resellCooldownSec * 1000) {
        return { ok: false as const, code: "COOLDOWN_ACTIVE", error: "Vật phẩm đang trong thời gian chờ 5 phút trước khi bán lại" };
      }

      const upd = d.prepare(
        "UPDATE market_offers SET status = 'accepted', seller_wallet = ?, settled_at = ?, settled_tx_sig = COALESCE(settled_tx_sig, ?) WHERE offer_id = ? AND status = 'active'",
      ).run(sellerWallet, now, opts?.txSig ?? null, offer.offer_id);
      if (upd.changes !== 1) {
        return { ok: false as const, code: "OFFER_INACTIVE", error: "Offer không còn hoạt động" };
      }
      d.prepare(
        "UPDATE player_nft_items SET player_id = ?, equipped = 0, listed_id = NULL, acquired_via = 'offer', acquired_at = ? WHERE instance_id = ?",
      ).run(offer.buyer_id, now, offer.instance_id);

      const affWallet = offer.affiliate_wallet || resolveActiveAffiliate(offer.buyer_wallet, now);
      const trade = recordSettledTradeInTx(d, pending, {
        itemId: offer.item_id,
        instanceId: offer.instance_id,
        serialNo: item.serial_no ?? null,
        sellerWallet,
        buyerWallet: offer.buyer_wallet,
        priceLamports: offer.price_lamports,
        affiliateWallet: affWallet,
        kind: "offer",
        txSig: opts?.txSig ?? null,
        settledAt: now,
      });
      const updated = d.prepare("SELECT * FROM market_offers WHERE offer_id = ?").get(offer.offer_id) as OfferRow;
      return {
        ok: true as const,
        offer: mapOfferRow(updated),
        trade: trade!,
        buyerId: offer.buyer_id,
        buyerWallet: offer.buyer_wallet,
        sellerWallet,
      };
    });
    if (res.ok) flushPendingAffiliates(pending);
    return res;
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export const acceptMarketOffer = acceptOffer;

export function cancelOffer(
  buyerIdOrWallet: string,
  offerId: string,
): { ok: boolean; offer?: MarketOfferView; error?: string } {
  const d = lootDb(), now = Date.now();
  const buyerWallet = walletFromOwner(buyerIdOrWallet);
  const buyerId = buyerIdOrWallet.startsWith("w:") ? buyerIdOrWallet : `w:${buyerWallet}`;
  const row = (
    d.prepare("SELECT * FROM market_offers WHERE offer_id = ? LIMIT 1").get(offerId) ??
    d.prepare(
      "SELECT * FROM market_offers WHERE offer_pda = ? ORDER BY (status = 'active') DESC, created_at DESC, rowid DESC LIMIT 1",
    ).get(offerId)
  ) as OfferRow | undefined;
  if (!row || row.status !== "active") return { ok: false, error: "Offer không còn hoạt động" };
  if (row.buyer_id !== buyerId && row.buyer_wallet !== buyerWallet) {
    return { ok: false, error: "Chỉ người gửi mới có thể hủy Offer" };
  }
  d.prepare("UPDATE market_offers SET status = 'cancelled', settled_at = ? WHERE offer_id = ? AND status = 'active'").run(now, row.offer_id);
  const updated = d.prepare("SELECT * FROM market_offers WHERE offer_id = ?").get(row.offer_id) as OfferRow;
  return { ok: true, offer: mapOfferRow(updated) };
}

export const cancelMarketOffer = cancelOffer;

export function listOffers(filter?: { wallet?: string; instanceId?: string; itemId?: string }): MarketOfferView[] {
  expireOffers();
  const d = lootDb();
  const where: string[] = ["o.status = 'active'"];
  const params: (string | number)[] = [];
  if (filter?.wallet) {
    where.push("(o.buyer_wallet = ? OR i.player_id = ? OR o.seller_wallet = ?)");
    params.push(filter.wallet, `w:${filter.wallet}`, filter.wallet);
  }
  if (filter?.instanceId) {
    where.push("o.instance_id = ?");
    params.push(filter.instanceId);
  }
  if (filter?.itemId) {
    where.push("o.item_id = ?");
    params.push(filter.itemId);
  }
  const rows = d.prepare(`
    SELECT o.*
    FROM market_offers o
    LEFT JOIN player_nft_items i ON i.instance_id = o.instance_id
    WHERE ${where.join(" AND ")}
    ORDER BY o.created_at DESC
    LIMIT 100
  `).all(...params) as OfferRow[];
  return rows.map(mapOfferRow);
}

export const listOffersForWallet = (wallet: string): MarketOfferView[] => listOffers({ wallet });

// ==================== GIÁ SÀN, LAST SALE & LỊCH SỬ 20 GIAO DỊCH ====================

export type MarketHistoryTradeView = MarketTradeView & { origin?: string; streamerTag?: string | null };

export function getMarketHistory(itemId: string): {
  itemId: string;
  floorPrice: number | null;
  lastSale: number | null;
  history: MarketHistoryTradeView[];
  series7d: Array<{ day: string; avgLamports: number; minLamports: number; maxLamports: number; count: number }>;
} {
  settleExpiredAuctions();
  const d = lootDb();
  const now = Date.now();
  const tradeRows = d.prepare(`
    SELECT t.trade_id, t.item_id, t.instance_id, t.serial_no, t.seller_wallet, t.buyer_wallet,
           t.price_lamports, t.seller_net, t.platform_fee, t.affiliate_fee, t.affiliate_wallet,
           t.kind, t.tx_sig, t.settled_at, i.origin, i.streamer_tag
    FROM market_trades t
    LEFT JOIN player_nft_items i ON i.instance_id = t.instance_id
    WHERE t.item_id = ?
    ORDER BY t.settled_at DESC, t.rowid DESC
    LIMIT 20
  `).all(itemId) as Array<{
    trade_id: string;
    item_id: string;
    instance_id: string;
    serial_no: number | null;
    seller_wallet: string;
    buyer_wallet: string;
    price_lamports: number;
    seller_net: number;
    platform_fee: number;
    affiliate_fee: number;
    affiliate_wallet: string | null;
    kind: "fixed" | "auction" | "offer";
    tx_sig: string | null;
    settled_at: number;
    origin: string | null;
    streamer_tag: string | null;
  }>;

  const history: MarketHistoryTradeView[] = tradeRows.map((r) => ({
    tradeId: r.trade_id,
    itemId: r.item_id,
    instanceId: r.instance_id,
    serialNo: r.serial_no,
    sellerWallet: r.seller_wallet,
    buyerWallet: r.buyer_wallet,
    priceLamports: r.price_lamports,
    sellerNet: r.seller_net > 0 ? r.seller_net : Math.max(0, r.price_lamports - r.platform_fee - r.affiliate_fee),
    platformFee: r.platform_fee,
    affiliateFee: r.affiliate_fee,
    affiliateWallet: r.affiliate_wallet,
    kind: r.kind,
    txSig: r.tx_sig,
    settledAt: r.settled_at,
    ...(r.origin ? { origin: r.origin } : {}),
    ...(r.streamer_tag !== undefined ? { streamerTag: r.streamer_tag } : {}),
  }));

  const minRow = d.prepare(
    "SELECT MIN(price_lamports) AS min_price FROM market_listings WHERE item_id = ? AND status = 'active'",
  ).get(itemId) as { min_price: number | null } | undefined;
  const floorPrice = minRow?.min_price ?? ITEM_BY_ID[itemId]?.floorLamports ?? null;
  const lastSale = history[0]?.priceLamports ?? null;

  const cutoff7d = now - 7 * 86_400_000;
  const aggRows = d.prepare(`
    SELECT strftime('%Y-%m-%d', settled_at / 1000, 'unixepoch') AS day,
           CAST(ROUND(AVG(price_lamports)) AS INTEGER) AS avg_lamports,
           MIN(price_lamports) AS min_lamports,
           MAX(price_lamports) AS max_lamports,
           COUNT(*) AS cnt
    FROM market_trades
    WHERE item_id = ? AND settled_at >= ?
    GROUP BY day
    ORDER BY day ASC
  `).all(itemId, cutoff7d) as Array<{
    day: string;
    avg_lamports: number;
    min_lamports: number;
    max_lamports: number;
    cnt: number;
  }>;

  const series7d = aggRows.map((r) => ({
    day: r.day,
    avgLamports: r.avg_lamports,
    minLamports: r.min_lamports,
    maxLamports: r.max_lamports,
    count: r.cnt,
  }));

  return { itemId, floorPrice, lastSale, history, series7d };
}

// ==================== KEEPER QUERIES & ON-CHAIN EVENT INDEXER ====================

export function listDueAuctionsOnchain(now = Date.now()): Array<{ listingId: string; mintAddress: string }> {
  return lootDb().prepare(`
    SELECT listing_id, mint_address
    FROM market_listings
    WHERE status = 'active' AND kind = 'auction' AND mint_address IS NOT NULL AND ends_at IS NOT NULL AND ends_at <= ?
    ORDER BY ends_at ASC
    LIMIT 20
  `).all(now).map((r) => {
    const row = r as { listing_id: string; mint_address: string };
    return { listingId: row.listing_id, mintAddress: row.mint_address };
  });
}

export function listDueOffersOnchain(now = Date.now()): Array<{ offerId: string; mintAddress: string; buyerWallet: string }> {
  return lootDb().prepare(`
    SELECT offer_id, mint_address, buyer_wallet
    FROM market_offers
    WHERE status = 'active' AND mint_address IS NOT NULL AND expires_at <= ?
    ORDER BY expires_at ASC
    LIMIT 20
  `).all(now).map((r) => {
    const row = r as { offer_id: string; mint_address: string; buyer_wallet: string };
    return { offerId: row.offer_id, mintAddress: row.mint_address, buyerWallet: row.buyer_wallet };
  });
}

export function getIndexerCursor(programId = DEFAULT_PROGRAM_ID): { lastSignature: string | null; lastSlot: number } {
  const row = lootDb().prepare(
    "SELECT last_signature, last_slot FROM market_indexer_state WHERE program_id = ?",
  ).get(programId) as { last_signature: string | null; last_slot: number } | undefined;
  return {
    lastSignature: row?.last_signature ?? null,
    lastSlot: row?.last_slot ?? 0,
  };
}

export function setIndexerCursor(programId: string, lastSignature: string | null, lastSlot: number): void {
  lootDb().prepare(`
    INSERT INTO market_indexer_state (program_id, last_signature, last_slot, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(program_id) DO UPDATE SET
      last_signature = excluded.last_signature,
      last_slot = MAX(market_indexer_state.last_slot, excluded.last_slot),
      updated_at = excluded.updated_at
  `).run(programId, lastSignature, Math.max(0, Math.floor(lastSlot)), Date.now());
}

function getItemByMint(d: DatabaseSync, mintAddress: string) {
  return d.prepare(
    "SELECT instance_id, player_id, item_id, rarity, serial_no, max_supply, season_id, acquired_via, acquired_at FROM player_nft_items WHERE mint_address = ? LIMIT 1",
  ).get(mintAddress) as {
    instance_id: string;
    player_id: string;
    item_id: string;
    rarity: LootRarity;
    serial_no: number | null;
    max_supply: number | null;
    season_id: string;
    acquired_via: string;
    acquired_at: number;
  } | undefined;
}

export function indexMarketEvents(input: {
  programId?: string;
  txSig: string;
  slot: number;
  blockTimeSec?: number | null;
  events: readonly MarketEvent[];
  updateCursor?: boolean;
  sellerNameHint?: string;
  bidderNameHint?: string;
  buyerNameHint?: string;
}): { indexed: number; settledTrades: MarketTradeView[]; touchedWallets: string[] } {
  const d = lootDb();
  const programId = input.programId ?? DEFAULT_PROGRAM_ID;
  const txSig = (input.txSig || "").trim();
  const fallbackTsSec = input.blockTimeSec ?? Math.floor(Date.now() / 1000);
  const pending: PendingAffiliate[] = [];
  const settledTrades: MarketTradeView[] = [];
  const touched = new Set<string>();
  let indexed = 0;

  const alreadyIndexed = tx(d, () => {
    if (txSig) {
      const seenTx = d.prepare("SELECT tx_sig FROM market_indexed_txs WHERE tx_sig = ? LIMIT 1").get(txSig);
      if (seenTx) return true;
    }

    for (const ev of input.events) {
      switch (ev.name) {
        case "AssetRegistered": {
          const asset = ev.data.asset.toBase58();
          const upd = d.prepare(
            "UPDATE player_nft_items SET mint_address = COALESCE(mint_address, ?) WHERE instance_id = ?",
          ).run(asset, ev.data.instanceId);
          if (upd.changes > 0) indexed++;
          break;
        }
        case "ListingChanged": {
          const listingPda = ev.data.listing.toBase58();
          const asset = ev.data.asset.toBase58();
          const sellerWallet = ev.data.seller.toBase58();
          const sellerId = `w:${sellerWallet}`;
          const tsMs = (ev.data.timestamp > 0 ? ev.data.timestamp : fallbackTsSec) * 1000;
          const endsAtMs = ev.data.endsAt > 0 ? ev.data.endsAt * 1000 : null;
          const kind = ev.data.kind === 1 ? "auction" : "fixed";
          const price = Number(ev.data.price);
          const item = getItemByMint(d, asset);
          touched.add(sellerWallet);

          if (ev.data.status === 0) {
            const dupTx = txSig
              ? d.prepare("SELECT listing_id FROM market_listings WHERE tx_sig = ? LIMIT 1").get(txSig)
              : undefined;
            if (!dupTx) {
              const existingActive = d.prepare(
                "SELECT listing_id FROM market_listings WHERE (listing_pda = ? OR mint_address = ?) AND status = 'active' LIMIT 1",
              ).get(listingPda, asset);
              const latestListing = d.prepare(
                "SELECT created_at, settled_at FROM market_listings WHERE (listing_pda = ? OR mint_address = ?) ORDER BY created_at DESC, rowid DESC LIMIT 1",
              ).get(listingPda, asset) as { created_at: number; settled_at: number | null } | undefined;
              const latestTrade = item
                ? (d.prepare(
                    "SELECT settled_at FROM market_trades WHERE instance_id = ? ORDER BY settled_at DESC, rowid DESC LIMIT 1",
                  ).get(item.instance_id) as { settled_at: number } | undefined)
                : undefined;
              const isStaleHistory =
                (latestListing !== undefined && (latestListing.settled_at ?? latestListing.created_at) > tsMs) ||
                (latestTrade !== undefined && latestTrade.settled_at > tsMs) ||
                (item !== undefined && RESELL_COOLDOWN_SOURCES.has(item.acquired_via) && item.acquired_at > tsMs);
              if (!existingActive && !isStaleHistory && item) {
                const floor = RARITY_META[item.rarity]?.floorLamports ?? ITEM_BY_ID[item.item_id]?.floorLamports ?? price;
                const listingId = randomUUID();
                d.prepare(
                  "UPDATE market_listings SET status = 'cancelled', settled_at = ? WHERE instance_id = ? AND status = 'active'",
                ).run(tsMs, item.instance_id);
                d.prepare(`
                  INSERT INTO market_listings (
                    listing_id, instance_id, seller_id, seller_wallet, seller_name, item_id, rarity, mint_address,
                    kind, price_lamports, min_floor_lamports, status, ends_at, original_ends_at, tx_sig, listing_pda, created_at
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)
                `).run(
                  listingId,
                  item.instance_id,
                  sellerId,
                  sellerWallet,
                  (input.sellerNameHint || shortWallet(sellerWallet)).slice(0, 18),
                  item.item_id,
                  item.rarity,
                  asset,
                  kind,
                  price,
                  floor,
                  endsAtMs,
                  endsAtMs,
                  txSig || null,
                  listingPda,
                  tsMs,
                );
                d.prepare("UPDATE player_nft_items SET listed_id = ?, equipped = 0 WHERE instance_id = ?").run(listingId, item.instance_id);
                indexed++;
              }
            }
          } else {
            const nextStatus = ev.data.status === 1 ? "cancelled" : "expired";
            const dupSettled = txSig
              ? d.prepare("SELECT listing_id FROM market_listings WHERE settled_tx_sig = ? LIMIT 1").get(txSig)
              : undefined;
            if (!dupSettled) {
              const activeListing = d.prepare(
                "SELECT listing_id FROM market_listings WHERE (listing_pda = ? OR listing_id = ? OR mint_address = ?) AND status = 'active' AND created_at <= ? ORDER BY created_at DESC LIMIT 1",
              ).get(listingPda, listingPda, asset, tsMs) as { listing_id: string } | undefined;
              if (activeListing) {
                const upd = d.prepare(
                  "UPDATE market_listings SET status = ?, settled_at = COALESCE(settled_at, ?), settled_tx_sig = COALESCE(settled_tx_sig, ?) WHERE listing_id = ? AND status = 'active'",
                ).run(nextStatus, tsMs, txSig || null, activeListing.listing_id);
                if (item && upd.changes > 0) {
                  d.prepare("UPDATE player_nft_items SET listed_id = NULL WHERE instance_id = ?").run(item.instance_id);
                }
                if (upd.changes > 0) indexed++;
              }
            }
          }
          break;
        }
        case "BidPlaced": {
          const listingPda = ev.data.listing.toBase58();
          const asset = ev.data.asset.toBase58();
          const bidderWallet = ev.data.bidder.toBase58();
          const bidderId = `w:${bidderWallet}`;
          const amount = Number(ev.data.amount);
          const endsAtMs = ev.data.endsAt > 0 ? ev.data.endsAt * 1000 : null;
          const tsMs = (ev.data.timestamp > 0 ? ev.data.timestamp : fallbackTsSec) * 1000;
          touched.add(bidderWallet);

          const row = d.prepare(
            "SELECT listing_id FROM market_listings WHERE (listing_pda = ? OR listing_id = ? OR mint_address = ?) AND status = 'active' AND created_at <= ? ORDER BY created_at DESC LIMIT 1",
          ).get(listingPda, listingPda, asset, tsMs) as { listing_id: string } | undefined;
          if (row) {
            const dupBid = txSig
              ? d.prepare("SELECT bid_id FROM market_bids WHERE tx_sig = ? LIMIT 1").get(txSig)
              : undefined;
            if (!dupBid) {
              const bidderName = (input.bidderNameHint || shortWallet(bidderWallet)).slice(0, 18);
              d.prepare(`
                UPDATE market_listings
                SET highest_bid_lamports = MAX(highest_bid_lamports, ?),
                    highest_bidder_id = ?,
                    highest_bidder_wallet = ?,
                    highest_bidder_name = ?,
                    bid_count = bid_count + 1,
                    ends_at = COALESCE(?, ends_at)
                WHERE listing_id = ?
              `).run(amount, bidderId, bidderWallet, bidderName, endsAtMs, row.listing_id);
              d.prepare(`
                INSERT INTO market_bids (listing_id, bidder_id, bidder_wallet, bidder_name, bid_lamports, tx_sig, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
              `).run(row.listing_id, bidderId, bidderWallet, bidderName, amount, txSig || null, tsMs);
              indexed++;
            }
          }
          break;
        }
        case "OfferChanged": {
          const offerPda = ev.data.offer.toBase58();
          const asset = ev.data.asset.toBase58();
          const buyerWallet = ev.data.buyer.toBase58();
          const buyerId = `w:${buyerWallet}`;
          const price = Number(ev.data.price);
          const expiresAtMs = ev.data.expiresAt > 0 ? ev.data.expiresAt * 1000 : 0;
          const tsMs = (ev.data.timestamp > 0 ? ev.data.timestamp : fallbackTsSec) * 1000;
          const affPk = ev.data.affiliate.toBase58();
          const affiliateWallet = affPk !== ZERO_PUBKEY && affPk !== buyerWallet ? affPk : null;
          const item = getItemByMint(d, asset);
          const sellerWallet = item ? walletFromOwner(item.player_id) : null;
          touched.add(buyerWallet);
          if (sellerWallet) touched.add(sellerWallet);

          if (ev.data.status === 0) {
            const dupTx = txSig
              ? d.prepare("SELECT offer_id FROM market_offers WHERE tx_sig = ? LIMIT 1").get(txSig)
              : undefined;
            if (!dupTx && item) {
              const activeOffer = d.prepare(
                "SELECT offer_id, created_at FROM market_offers WHERE offer_pda = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1",
              ).get(offerPda) as { offer_id: string; created_at: number } | undefined;
              const buyerName = (input.buyerNameHint || shortWallet(buyerWallet)).slice(0, 18);
              if (activeOffer) {
                if (tsMs >= activeOffer.created_at) {
                  d.prepare(`
                    UPDATE market_offers
                    SET seller_wallet = ?, price_lamports = ?, affiliate_wallet = ?, tx_sig = ?, expires_at = ?, created_at = MAX(created_at, ?)
                    WHERE offer_id = ? AND status = 'active'
                  `).run(sellerWallet, price, affiliateWallet, txSig || null, expiresAtMs, tsMs, activeOffer.offer_id);
                  indexed++;
                }
              } else {
                const latestOffer = d.prepare(
                  "SELECT created_at, settled_at FROM market_offers WHERE offer_pda = ? ORDER BY created_at DESC, rowid DESC LIMIT 1",
                ).get(offerPda) as { created_at: number; settled_at: number | null } | undefined;
                const isStaleHistory =
                  latestOffer !== undefined && (latestOffer.settled_at ?? latestOffer.created_at) > tsMs;
                if (!isStaleHistory) {
                  const offerId = randomUUID();
                  d.prepare(`
                    INSERT INTO market_offers (
                      offer_id, instance_id, item_id, mint_address, buyer_id, buyer_wallet, buyer_name,
                      seller_wallet, price_lamports, affiliate_wallet, status, tx_sig, offer_pda, expires_at, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)
                  `).run(
                    offerId,
                    item.instance_id,
                    item.item_id,
                    asset,
                    buyerId,
                    buyerWallet,
                    buyerName,
                    sellerWallet,
                    price,
                    affiliateWallet,
                    txSig || null,
                    offerPda,
                    expiresAtMs,
                    tsMs,
                  );
                  indexed++;
                }
              }
            }
          } else {
            const nextStatus = ev.data.status === 1 ? "accepted" : ev.data.status === 2 ? "cancelled" : "expired";
            const dupSettled = txSig
              ? d.prepare("SELECT offer_id FROM market_offers WHERE settled_tx_sig = ? LIMIT 1").get(txSig)
              : undefined;
            if (!dupSettled) {
              const activeOffer = d.prepare(
                "SELECT offer_id FROM market_offers WHERE (offer_pda = ? OR offer_id = ?) AND status = 'active' AND created_at <= ? ORDER BY created_at DESC LIMIT 1",
              ).get(offerPda, offerPda, tsMs) as { offer_id: string } | undefined;
              if (activeOffer) {
                const upd = d.prepare(
                  "UPDATE market_offers SET status = ?, settled_at = COALESCE(settled_at, ?), settled_tx_sig = COALESCE(settled_tx_sig, ?) WHERE offer_id = ? AND status = 'active'",
                ).run(nextStatus, tsMs, txSig || null, activeOffer.offer_id);
                if (upd.changes > 0) indexed++;
              }
            }
          }
          break;
        }
        case "TradeSettled": {
          if (txSig) {
            const dupTrade = d.prepare("SELECT trade_id FROM market_trades WHERE tx_sig = ? LIMIT 1").get(txSig);
            if (dupTrade) break;
          }
          const asset = ev.data.asset.toBase58();
          const sellerWallet = ev.data.seller.toBase58();
          const buyerWallet = ev.data.buyer.toBase58();
          const buyerId = `w:${buyerWallet}`;
          const gross = Number(ev.data.gross);
          const sellerNet = Number(ev.data.sellerNet);
          const platformFee = Number(ev.data.platformFee);
          const rawAffFee = Number(ev.data.affiliateFee);
          const affPk = ev.data.affiliate.toBase58();
          const kind = ev.data.kind === 1 ? "auction" : ev.data.kind === 2 ? "offer" : "fixed";
          const tsMs = (ev.data.timestamp > 0 ? ev.data.timestamp : fallbackTsSec) * 1000;

          const item = getItemByMint(d, asset);
          const listingRow = item
            ? undefined
            : (d.prepare(
                "SELECT instance_id, item_id FROM market_listings WHERE mint_address = ? ORDER BY (status = 'active') DESC, created_at DESC LIMIT 1",
              ).get(asset) as { instance_id: string; item_id: string } | undefined);

          const instanceId = item?.instance_id ?? listingRow?.instance_id ?? asset;
          const itemId = item?.item_id ?? listingRow?.item_id ?? "unknown";
          const serialNo = item?.serial_no ?? null;

          const newerActiveListing = d.prepare(
            "SELECT 1 FROM market_listings WHERE (instance_id = ? OR mint_address = ?) AND status = 'active' AND created_at > ? LIMIT 1",
          ).get(instanceId, asset, tsMs);
          const newerListingHistory = d.prepare(
            "SELECT 1 FROM market_listings WHERE (instance_id = ? OR mint_address = ?) AND COALESCE(settled_at, created_at) > ? LIMIT 1",
          ).get(instanceId, asset, tsMs);
          const newerActiveOffer = d.prepare(
            "SELECT 1 FROM market_offers WHERE (instance_id = ? OR mint_address = ?) AND status = 'active' AND created_at > ? LIMIT 1",
          ).get(instanceId, asset, tsMs);
          const newerTrade = d.prepare(
            "SELECT 1 FROM market_trades WHERE instance_id = ? AND settled_at > ? LIMIT 1",
          ).get(instanceId, tsMs);
          const isStaleTrade =
            (item !== undefined && RESELL_COOLDOWN_SOURCES.has(item.acquired_via) && item.acquired_at > tsMs) ||
            newerActiveListing !== undefined ||
            newerListingHistory !== undefined ||
            newerActiveOffer !== undefined ||
            newerTrade !== undefined;
          if (isStaleTrade) break;

          touched.add(sellerWallet);
          touched.add(buyerWallet);

          if (item) {
            d.prepare(`
              UPDATE player_nft_items
              SET player_id = ?, equipped = 0, listed_id = NULL, acquired_via = ?, acquired_at = ?
              WHERE instance_id = ?
                AND (acquired_via NOT IN ('market', 'auction', 'offer') OR acquired_at <= ?)
                AND NOT EXISTS (
                  SELECT 1 FROM market_listings
                  WHERE instance_id = player_nft_items.instance_id AND status = 'active' AND created_at > ?
                )
            `).run(buyerId, kind === "fixed" ? "market" : kind, tsMs, item.instance_id, tsMs, tsMs);
          }
          d.prepare(
            "UPDATE market_listings SET status = 'sold', settled_at = COALESCE(settled_at, ?), settled_tx_sig = COALESCE(settled_tx_sig, ?) WHERE (mint_address = ? OR instance_id = ?) AND status = 'active' AND created_at <= ?",
          ).run(tsMs, txSig || null, asset, instanceId, tsMs);
          if (kind === "offer") {
            d.prepare(
              "UPDATE market_offers SET status = 'accepted', seller_wallet = ?, settled_at = COALESCE(settled_at, ?), settled_tx_sig = COALESCE(settled_tx_sig, ?) WHERE instance_id = ? AND buyer_wallet = ? AND status = 'active' AND created_at <= ?",
            ).run(sellerWallet, tsMs, txSig || null, instanceId, buyerWallet, tsMs);
          }

          const isSelfAff = affPk === buyerWallet || affPk === ZERO_PUBKEY;
          const affWallet = !isSelfAff && rawAffFee > 0 ? affPk : null;
          const affFee = affWallet ? rawAffFee : 0;

          const trade = recordSettledTradeInTx(d, pending, {
            itemId,
            instanceId,
            serialNo,
            sellerWallet,
            buyerWallet,
            priceLamports: gross,
            sellerNet,
            platformFee: !affWallet && rawAffFee > 0 ? platformFee + rawAffFee : platformFee,
            affiliateFee: affFee,
            affiliateWallet: affWallet,
            kind,
            txSig: txSig || null,
            settledAt: tsMs,
          });
          if (trade) {
            settledTrades.push(trade);
            indexed++;
          }
          break;
        }
      }
    }

    if (txSig && indexed > 0) {
      d.prepare("INSERT OR IGNORE INTO market_indexed_txs (tx_sig, indexed_at) VALUES (?, ?)").run(txSig, Date.now());
    }

    if (input.updateCursor !== false) {
      d.prepare(`
        INSERT INTO market_indexer_state (program_id, last_signature, last_slot, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(program_id) DO UPDATE SET
          last_signature = excluded.last_signature,
          last_slot = MAX(market_indexer_state.last_slot, excluded.last_slot),
          updated_at = excluded.updated_at
      `).run(programId, input.txSig, Math.max(0, Math.floor(input.slot)), Date.now());
    }
    return false;
  });

  if (alreadyIndexed) return { indexed: 0, settledTrades: [], touchedWallets: [] };

  flushPendingAffiliates(pending);
  return { indexed, settledTrades, touchedWallets: [...touched] };
}

export function applyMarketEventsFromTx(opts: {
  programId?: string;
  txSig: string;
  slot: number;
  blockTimeSec?: number | null;
  logs: readonly string[];
  updateCursor?: boolean;
}): { indexed: number; settledTrades: MarketTradeView[]; touchedWallets: string[] } {
  const pid = opts.programId ?? DEFAULT_PROGRAM_ID;
  const events = decodeMarketEventsFromLogs(opts.logs, pid);
  return indexMarketEvents({
    programId: pid,
    txSig: opts.txSig,
    slot: opts.slot,
    blockTimeSec: opts.blockTimeSec,
    events,
    updateCursor: opts.updateCursor,
  });
}

export function findOfferById(offerId: string): MarketOfferView | null {
  const d = lootDb();
  const exact = d.prepare("SELECT * FROM market_offers WHERE offer_id = ? LIMIT 1").get(offerId) as OfferRow | undefined;
  if (exact) return mapOfferRow(exact);
  const byPda = d.prepare(
    "SELECT * FROM market_offers WHERE offer_pda = ? ORDER BY (status = 'active') DESC, created_at DESC, rowid DESC LIMIT 1",
  ).get(offerId) as OfferRow | undefined;
  return byPda ? mapOfferRow(byPda) : null;
}
