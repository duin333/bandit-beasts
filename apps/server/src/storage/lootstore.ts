// Kho đồ (Rương, Chìa khóa, Vé quay, 15 Vật phẩm độc quyền Solana), Mở rương CS:GO,
// Vòng quay may mắn & Chợ Reselling / Đấu giá P2P — lưu bền trực tiếp trong SQLite.
import { randomUUID } from "node:crypto";
import {
  AUCTION_DURATIONS_SEC,
  CRATE_BY_ID,
  ITEM_BY_ID,
  RARITY_ORDER,
  SOLANA_CRATES,
  SOLANA_ITEMS,
  rollCrateOpen,
  rollLuckyWheel,
  rollWinCrate,
  type InvItemView,
  type LootRarity,
  type MarketListingView,
} from "@bb/shared";
import { dbPathFor, openDb, tx } from "./kvdb.js";

const db = () => openDb(dbPathFor(process.env.LOOTSTORE_FILE));

export const lootOwnerKey = (wallet: string | null | undefined, fid: string | null | undefined): string | null =>
  wallet ? `w:${wallet}` : fid && /^[\w-]{8,64}$/.test(fid) ? `f:${fid}` : null;

export function getInventory(playerId: string): {
  crates: Record<string, number>;
  keys: Record<LootRarity, number>;
  spinTickets: number;
  items: InvItemView[];
} {
  const d = db();
  settleExpiredAuctions();
  const crates: Record<string, number> = {};
  for (const r of d.prepare("SELECT crate_id, qty FROM player_crates WHERE player_id = ? AND qty > 0").all(playerId) as { crate_id: string; qty: number }[]) {
    crates[r.crate_id] = r.qty;
  }
  const keys: Record<LootRarity, number> = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 };
  for (const r of d.prepare("SELECT rarity, qty FROM player_keys WHERE player_id = ? AND qty > 0").all(playerId) as { rarity: LootRarity; qty: number }[]) {
    if (r.rarity in keys) keys[r.rarity] = r.qty;
  }
  const sp = d.prepare("SELECT qty FROM player_spin_tickets WHERE player_id = ?").get(playerId) as { qty: number } | undefined;
  const rows = d.prepare(`
    SELECT instance_id, item_id, rarity, mint_address, mint_tx_sig, equipped, listed_id, acquired_via, acquired_at
    FROM player_nft_items WHERE player_id = ? ORDER BY acquired_at DESC
  `).all(playerId) as Array<{
    instance_id: string; item_id: string; rarity: LootRarity; mint_address: string | null;
    mint_tx_sig: string | null; equipped: number; listed_id: string | null; acquired_via: string; acquired_at: number;
  }>;
  return {
    crates,
    keys,
    spinTickets: sp?.qty ?? 0,
    items: rows.map((r) => ({
      instanceId: r.instance_id,
      itemId: r.item_id,
      rarity: r.rarity,
      mintAddress: r.mint_address,
      mintTxSig: r.mint_tx_sig,
      equipped: !!r.equipped,
      listedId: r.listed_id,
      acquiredVia: r.acquired_via,
      acquiredAt: r.acquired_at,
    })),
  };
}

export function grantCrate(playerId: string, crateId: string, qty = 1) {
  if (!CRATE_BY_ID[crateId] || qty <= 0) return;
  const d = db(), now = Date.now();
  d.prepare(`
    INSERT INTO player_crates (player_id, crate_id, qty, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(player_id, crate_id) DO UPDATE SET qty = qty + excluded.qty, updated_at = excluded.updated_at
  `).run(playerId, crateId, qty, now);
}

/** Rớt ngẫu nhiên 1 trong 10 loại rương cho thành viên đội thắng sau trận */
export function dropWinCrate(playerId: string) {
  const c = rollWinCrate();
  grantCrate(playerId, c.id, 1);
  return c;
}

export function grantKey(playerId: string, rarity: LootRarity, qty = 1) {
  if (!RARITY_ORDER.includes(rarity) || qty <= 0) return;
  const d = db(), now = Date.now();
  d.prepare(`
    INSERT INTO player_keys (player_id, rarity, qty, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(player_id, rarity) DO UPDATE SET qty = qty + excluded.qty, updated_at = excluded.updated_at
  `).run(playerId, rarity, qty, now);
}

export function grantSpinTickets(playerId: string, qty = 1) {
  if (qty <= 0) return;
  const d = db(), now = Date.now();
  d.prepare(`
    INSERT INTO player_spin_tickets (player_id, qty, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(player_id) DO UPDATE SET qty = qty + excluded.qty, updated_at = excluded.updated_at
  `).run(playerId, qty, now);
}

export function grantLootItem(playerId: string, itemId: string, via = "crate"): InvItemView {
  const def = ITEM_BY_ID[itemId];
  if (!def) throw new Error("Vật phẩm không tồn tại");
  const d = db(), now = Date.now(), instanceId = randomUUID();
  d.prepare(`
    INSERT INTO player_nft_items (instance_id, player_id, item_id, rarity, equipped, acquired_via, acquired_at)
    VALUES (?, ?, ?, ?, 0, ?, ?)
  `).run(instanceId, playerId, def.id, def.rarity, via, now);
  return {
    instanceId, itemId: def.id, rarity: def.rarity, mintAddress: null, mintTxSig: null,
    equipped: false, listedId: null, acquiredVia: via, acquiredAt: now,
  };
}

/** Chế độ ?admin test: cấp full 10 loại rương (≥10 mỗi loại), 5 bậc chìa (≥50), ≥50 vé quay & toàn bộ 150 vật phẩm */
export function grantAdminInventory(playerId: string) {
  const d = db(), now = Date.now();
  tx(d, () => {
    const upCrate = d.prepare(`
      INSERT INTO player_crates (player_id, crate_id, qty, updated_at) VALUES (?, ?, 10, ?)
      ON CONFLICT(player_id, crate_id) DO UPDATE SET qty = MAX(qty, 10), updated_at = excluded.updated_at
    `);
    for (const c of SOLANA_CRATES) upCrate.run(playerId, c.id, now);

    const upKey = d.prepare(`
      INSERT INTO player_keys (player_id, rarity, qty, updated_at) VALUES (?, ?, 50, ?)
      ON CONFLICT(player_id, rarity) DO UPDATE SET qty = MAX(qty, 50), updated_at = excluded.updated_at
    `);
    for (const r of RARITY_ORDER) upKey.run(playerId, r, now);

    d.prepare(`
      INSERT INTO player_spin_tickets (player_id, qty, updated_at) VALUES (?, 50, ?)
      ON CONFLICT(player_id) DO UPDATE SET qty = MAX(qty, 50), updated_at = excluded.updated_at
    `).run(playerId, now);

    const have = new Set(
      (d.prepare("SELECT DISTINCT item_id FROM player_nft_items WHERE player_id = ?").all(playerId) as { item_id: string }[])
        .map((r) => r.item_id),
    );
    const insItem = d.prepare(`
      INSERT INTO player_nft_items (instance_id, player_id, item_id, rarity, equipped, acquired_via, acquired_at)
      VALUES (?, ?, ?, ?, 0, 'admin', ?)
    `);
    for (const it of SOLANA_ITEMS) {
      if (!have.has(it.id)) insItem.run(randomUUID(), playerId, it.id, it.rarity, now);
    }
  });
}

/** Nhận chìa miễn phí từ Thử thách Ngày/Tuần (chống nhận trùng bằng bảng meta) */
export function claimQuestKeyOnce(playerId: string, rarity: LootRarity, questKey: string): boolean {
  const d = db();
  const mk = `qkey:${playerId}:${questKey}`;
  if (d.prepare("SELECT 1 FROM meta WHERE name = ?").get(mk)) return false;
  tx(d, () => {
    d.prepare("INSERT INTO meta(name, v) VALUES (?, ?)").run(mk, String(Date.now()));
    grantKey(playerId, rarity, 1);
  });
  return true;
}

/** Mở 1 rương kiểu CS:GO — trừ nguyên tử 1 rương + 1 chìa cùng bậc → trả 1 trong 15 vật phẩm + vé quay thưởng */
export function openCrateAtomic(playerId: string, crateId: string): { ok: true; instance: InvItemView; bonusSpins: number } | { ok: false; error: string } {
  const crate = CRATE_BY_ID[crateId];
  if (!crate) return { ok: false, error: "Loại rương không hợp lệ" };
  const d = db(), now = Date.now();
  try {
    return tx(d, () => {
      const cr = d.prepare("SELECT qty FROM player_crates WHERE player_id = ? AND crate_id = ?").get(playerId, crateId) as { qty: number } | undefined;
      if (!cr || cr.qty < 1) throw new Error("Bạn không còn rương này trong Kho đồ");
      const ky = d.prepare("SELECT qty FROM player_keys WHERE player_id = ? AND rarity = ?").get(playerId, crate.rarity) as { qty: number } | undefined;
      if (!ky || ky.qty < 1) throw new Error(`Cần 1 chìa bậc ${crate.rarity} để mở ${crate.name}`);
      d.prepare("UPDATE player_crates SET qty = qty - 1, updated_at = ? WHERE player_id = ? AND crate_id = ?").run(now, playerId, crateId);
      d.prepare("UPDATE player_keys SET qty = qty - 1, updated_at = ? WHERE player_id = ? AND rarity = ?").run(now, playerId, crate.rarity);
      const { item, bonusSpins } = rollCrateOpen(crateId);
      const instance = grantLootItem(playerId, item.id, "crate");
      if (bonusSpins > 0) grantSpinTickets(playerId, bonusSpins);
      return { ok: true as const, instance, bonusSpins };
    });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Quay Vòng Quay May Mắn — trừ 1 vé quay nguyên tử → trao thưởng */
export function spinLuckyWheelAtomic(playerId: string): {
  ok: true; slotIndex: number; slotId: string; rewardLabel: string; rarity: LootRarity; instance?: InvItemView; coins?: number;
} | { ok: false; error: string } {
  const d = db(), now = Date.now();
  try {
    return tx(d, () => {
      const sp = d.prepare("SELECT qty FROM player_spin_tickets WHERE player_id = ?").get(playerId) as { qty: number } | undefined;
      if (!sp || sp.qty < 1) throw new Error("Bạn chưa có Vé Quay May Mắn (mở rương để nhận vé!)");
      d.prepare("UPDATE player_spin_tickets SET qty = qty - 1, updated_at = ? WHERE player_id = ?").run(now, playerId);
      const { index, slot } = rollLuckyWheel();
      let instance: InvItemView | undefined;
      let coins: number | undefined;
      if (slot.kind === "item") instance = grantLootItem(playerId, slot.refId, "wheel");
      else if (slot.kind === "key") grantKey(playerId, slot.refId as LootRarity, slot.qty);
      else if (slot.kind === "crate") grantCrate(playerId, slot.refId, slot.qty);
      else if (slot.kind === "coins") coins = slot.qty;
      return { ok: true as const, slotIndex: index, slotId: slot.id, rewardLabel: slot.label, rarity: slot.rarity, instance, coins };
    });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export function equipLootItem(playerId: string, instanceId: string | null) {
  const d = db();
  tx(d, () => {
    d.prepare("UPDATE player_nft_items SET equipped = 0 WHERE player_id = ?").run(playerId);
    if (instanceId) {
      d.prepare("UPDATE player_nft_items SET equipped = 1 WHERE player_id = ? AND instance_id = ? AND listed_id IS NULL").run(playerId, instanceId);
    }
  });
}

export function markLootMinted(playerId: string, instanceId: string, mintAddress: string, mintTxSig: string) {
  db().prepare("UPDATE player_nft_items SET mint_address = ?, mint_tx_sig = ? WHERE player_id = ? AND instance_id = ?")
    .run(mintAddress, mintTxSig, playerId, instanceId);
}

export function getOwnedItem(playerId: string, instanceId: string): InvItemView | null {
  const r = db().prepare(`
    SELECT instance_id, item_id, rarity, mint_address, mint_tx_sig, equipped, listed_id, acquired_via, acquired_at
    FROM player_nft_items WHERE player_id = ? AND instance_id = ?
  `).get(playerId, instanceId) as {
    instance_id: string; item_id: string; rarity: LootRarity; mint_address: string | null;
    mint_tx_sig: string | null; equipped: number; listed_id: string | null; acquired_via: string; acquired_at: number;
  } | undefined;
  return r ? {
    instanceId: r.instance_id, itemId: r.item_id, rarity: r.rarity, mintAddress: r.mint_address,
    mintTxSig: r.mint_tx_sig, equipped: !!r.equipped, listedId: r.listed_id, acquiredVia: r.acquired_via, acquiredAt: r.acquired_at,
  } : null;
}

// ==================== CHỢ RESELLING & ĐẤU GIÁ P2P (SOLANA) ====================

export function settleExpiredAuctions(): number {
  const d = db(), now = Date.now();
  const expired = d.prepare(`
    SELECT listing_id, instance_id, highest_bidder_id, highest_bid_lamports
    FROM market_listings WHERE status = 'active' AND kind = 'auction' AND ends_at IS NOT NULL AND ends_at <= ?
  `).all(now) as Array<{ listing_id: string; instance_id: string; highest_bidder_id: string | null; highest_bid_lamports: number }>;
  if (!expired.length) return 0;
  tx(d, () => {
    for (const a of expired) {
      if (a.highest_bidder_id && a.highest_bid_lamports > 0) {
        d.prepare("UPDATE market_listings SET status = 'sold', settled_at = ? WHERE listing_id = ?").run(now, a.listing_id);
        d.prepare("UPDATE player_nft_items SET player_id = ?, equipped = 0, listed_id = NULL, acquired_via = 'auction', acquired_at = ? WHERE instance_id = ?")
          .run(a.highest_bidder_id, now, a.instance_id);
      } else {
        d.prepare("UPDATE market_listings SET status = 'expired', settled_at = ? WHERE listing_id = ?").run(now, a.listing_id);
        d.prepare("UPDATE player_nft_items SET listed_id = NULL WHERE instance_id = ?").run(a.instance_id);
      }
    }
  });
  return expired.length;
}

export function listActiveMarket(): MarketListingView[] {
  settleExpiredAuctions();
  const rows = db().prepare(`
    SELECT listing_id, instance_id, seller_id, seller_wallet, seller_name, item_id, rarity, mint_address,
           kind, price_lamports, min_floor_lamports, highest_bid_lamports, highest_bidder_wallet, highest_bidder_name,
           bid_count, ends_at, created_at
    FROM market_listings WHERE status = 'active' ORDER BY created_at DESC LIMIT 100
  `).all() as Array<{
    listing_id: string; instance_id: string; seller_id: string; seller_wallet: string; seller_name: string;
    item_id: string; rarity: LootRarity; mint_address: string | null; kind: "fixed" | "auction";
    price_lamports: number; min_floor_lamports: number; highest_bid_lamports: number;
    highest_bidder_wallet: string | null; highest_bidder_name: string | null; bid_count: number;
    ends_at: number | null; created_at: number;
  }>;
  return rows.map((r) => ({
    listingId: r.listing_id, instanceId: r.instance_id, sellerId: r.seller_id, sellerWallet: r.seller_wallet,
    sellerName: r.seller_name, itemId: r.item_id, rarity: r.rarity, mintAddress: r.mint_address, kind: r.kind,
    priceLamports: r.price_lamports, minFloorLamports: r.min_floor_lamports, highestBidLamports: r.highest_bid_lamports,
    highestBidderWallet: r.highest_bidder_wallet, highestBidderName: r.highest_bidder_name, bidCount: r.bid_count,
    endsAt: r.ends_at, createdAt: r.created_at,
  }));
}

export function createMarketListing(input: {
  playerId: string; wallet: string; sellerName: string; instanceId: string;
  kind: "fixed" | "auction"; priceLamports: number; durationSec?: number;
}): { ok: true; listingId: string } | { ok: false; error: string } {
  const d = db(), now = Date.now();
  const item = getOwnedItem(input.playerId, input.instanceId);
  if (!item) return { ok: false, error: "Bạn không sở hữu vật phẩm này" };
  if (item.listedId) return { ok: false, error: "Vật phẩm đang được rao bán trên Chợ" };
  const def = ITEM_BY_ID[item.itemId];
  if (!def) return { ok: false, error: "Vật phẩm không hợp lệ" };
  const price = Math.floor(Number(input.priceLamports) || 0);
  if (price < def.floorLamports) {
    return { ok: false, error: `Giá tối thiểu (giá sàn) cho vật phẩm này là ${+(def.floorLamports / 1e9).toFixed(4)} SOL` };
  }
  const dur = input.kind === "auction"
    ? (AUCTION_DURATIONS_SEC.includes(input.durationSec as (typeof AUCTION_DURATIONS_SEC)[number]) ? input.durationSec! : 1800)
    : null;
  const listingId = randomUUID();
  try {
    tx(d, () => {
      d.prepare(`
        INSERT INTO market_listings
          (listing_id, instance_id, seller_id, seller_wallet, seller_name, item_id, rarity, mint_address, kind, price_lamports, min_floor_lamports, ends_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        listingId, item.instanceId, input.playerId, input.wallet, input.sellerName.slice(0, 18) || "Player",
        item.itemId, item.rarity, item.mintAddress, input.kind, price, def.floorLamports,
        dur ? now + dur * 1000 : null, now,
      );
      d.prepare("UPDATE player_nft_items SET listed_id = ?, equipped = 0 WHERE instance_id = ?").run(listingId, item.instanceId);
    });
    return { ok: true, listingId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export function cancelMarketListing(playerId: string, listingId: string): { ok: boolean; error?: string } {
  const d = db(), now = Date.now();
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

export function getListing(listingId: string): MarketListingView | null {
  settleExpiredAuctions();
  const r = db().prepare(`
    SELECT listing_id, instance_id, seller_id, seller_wallet, seller_name, item_id, rarity, mint_address,
           kind, price_lamports, min_floor_lamports, highest_bid_lamports, highest_bidder_wallet, highest_bidder_name,
           bid_count, ends_at, created_at
    FROM market_listings WHERE listing_id = ? AND status = 'active'
  `).get(listingId) as {
    listing_id: string; instance_id: string; seller_id: string; seller_wallet: string; seller_name: string;
    item_id: string; rarity: LootRarity; mint_address: string | null; kind: "fixed" | "auction";
    price_lamports: number; min_floor_lamports: number; highest_bid_lamports: number;
    highest_bidder_wallet: string | null; highest_bidder_name: string | null; bid_count: number;
    ends_at: number | null; created_at: number;
  } | undefined;
  return r ? {
    listingId: r.listing_id, instanceId: r.instance_id, sellerId: r.seller_id, sellerWallet: r.seller_wallet,
    sellerName: r.seller_name, itemId: r.item_id, rarity: r.rarity, mintAddress: r.mint_address, kind: r.kind,
    priceLamports: r.price_lamports, minFloorLamports: r.min_floor_lamports, highestBidLamports: r.highest_bid_lamports,
    highestBidderWallet: r.highest_bidder_wallet, highestBidderName: r.highest_bidder_name, bidCount: r.bid_count,
    endsAt: r.ends_at, createdAt: r.created_at,
  } : null;
}

export function completeFixedBuy(buyerId: string, listingId: string): { ok: boolean; error?: string } {
  const d = db(), now = Date.now();
  try {
    return tx(d, () => {
      const row = d.prepare("SELECT instance_id, seller_id, kind, status FROM market_listings WHERE listing_id = ?")
        .get(listingId) as { instance_id: string; seller_id: string; kind: string; status: string } | undefined;
      if (!row || row.status !== "active" || row.kind !== "fixed") throw new Error("Món đồ không còn bán ngay");
      if (row.seller_id === buyerId) throw new Error("Không thể tự mua vật phẩm của chính mình");
      d.prepare("UPDATE market_listings SET status = 'sold', settled_at = ? WHERE listing_id = ?").run(now, listingId);
      d.prepare("UPDATE player_nft_items SET player_id = ?, equipped = 0, listed_id = NULL, acquired_via = 'market', acquired_at = ? WHERE instance_id = ?")
        .run(buyerId, now, row.instance_id);
      return { ok: true };
    });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export function placeAuctionBid(input: {
  bidderId: string; bidderWallet: string; bidderName: string; listingId: string; bidLamports: number;
}): { ok: boolean; error?: string } {
  settleExpiredAuctions();
  const d = db(), now = Date.now();
  try {
    return tx(d, () => {
      const row = d.prepare(`
        SELECT seller_id, kind, status, price_lamports, highest_bid_lamports, ends_at
        FROM market_listings WHERE listing_id = ?
      `).get(input.listingId) as {
        seller_id: string; kind: string; status: string; price_lamports: number; highest_bid_lamports: number; ends_at: number | null;
      } | undefined;
      if (!row || row.status !== "active" || row.kind !== "auction") throw new Error("Phiên đấu giá đã kết thúc");
      if (row.ends_at && row.ends_at <= now) throw new Error("Phiên đấu giá đã hết giờ");
      if (row.seller_id === input.bidderId) throw new Error("Không thể tự đặt giá đấu giá của mình");
      const minNext = row.highest_bid_lamports > 0
        ? Math.ceil(row.highest_bid_lamports * 1.05)
        : row.price_lamports;
      const bid = Math.floor(Number(input.bidLamports) || 0);
      if (bid < minNext) throw new Error(`Giá đặt tối thiểu là ${+(minNext / 1e9).toFixed(4)} SOL`);
      d.prepare(`
        UPDATE market_listings
        SET highest_bid_lamports = ?, highest_bidder_id = ?, highest_bidder_wallet = ?, highest_bidder_name = ?, bid_count = bid_count + 1
        WHERE listing_id = ?
      `).run(bid, input.bidderId, input.bidderWallet, input.bidderName.slice(0, 18) || "Player", input.listingId);
      d.prepare(`
        INSERT INTO market_bids (listing_id, bidder_id, bidder_wallet, bidder_name, bid_lamports, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(input.listingId, input.bidderId, input.bidderWallet, input.bidderName.slice(0, 18) || "Player", bid, now);
      return { ok: true };
    });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
