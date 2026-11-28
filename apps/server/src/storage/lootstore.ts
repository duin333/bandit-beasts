// Kho đồ (Rương, Chìa khóa, Vé quay, 15 Vật phẩm độc quyền Solana), Mở rương CS:GO,
// Vòng quay may mắn & Chợ Reselling / Đấu giá P2P — lưu bền trực tiếp trong SQLite.
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  AUCTION_DURATIONS_SEC,
  CRATE_BY_ID,
  ITEMS_BY_CRATE,
  ITEM_BY_ID,
  LUCKY_WHEEL_SLOTS,
  RARITY_ORDER,
  SEASON_ID,
  SOLANA_CRATES,
  SOLANA_ITEMS,
  STREAM_DROP_DEFAULT_SLOTS,
  STREAM_DROP_DURATION_MS,
  itemMaxSupply,
  itemSocket,
  rollCrateOpenFrom,
  rollWinCrate,
  type EquippedLootVisual,
  type InvItemView,
  type LootRarity,
  type MarketListingView,
  type SolanaItemDef,
  type StreamDropEvent,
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
    SELECT instance_id, item_id, rarity, mint_address, mint_tx_sig, equipped, listed_id, acquired_via, acquired_at,
           serial_no, max_supply, season_id, origin, streamer_tag
    FROM player_nft_items WHERE player_id = ? ORDER BY acquired_at DESC
  `).all(playerId) as Array<{
    instance_id: string; item_id: string; rarity: LootRarity; mint_address: string | null;
    mint_tx_sig: string | null; equipped: number; listed_id: string | null; acquired_via: string; acquired_at: number;
    serial_no: number | null; max_supply: number | null; season_id: string; origin: string; streamer_tag: string | null;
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
      serialNo: r.serial_no,
      maxSupply: r.max_supply,
      seasonId: r.season_id,
      origin: r.origin,
      streamerTag: r.streamer_tag,
    })),
  };
}

function grantCrateInTx(d: DatabaseSync, playerId: string, crateId: string, qty = 1) {
  if (!CRATE_BY_ID[crateId] || qty <= 0) return;
  const now = Date.now();
  d.prepare(`
    INSERT INTO player_crates (player_id, crate_id, qty, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(player_id, crate_id) DO UPDATE SET qty = qty + excluded.qty, updated_at = excluded.updated_at
  `).run(playerId, crateId, qty, now);
}

export function grantCrate(playerId: string, crateId: string, qty = 1) {
  if (!CRATE_BY_ID[crateId] || qty <= 0) return;
  grantCrateInTx(db(), playerId, crateId, qty);
}

/** Rớt ngẫu nhiên 1 trong 10 loại rương cho thành viên đội thắng sau trận */
export function dropWinCrate(playerId: string) {
  const c = rollWinCrate();
  grantCrate(playerId, c.id, 1);
  return c;
}

function grantKeyInTx(d: DatabaseSync, playerId: string, rarity: LootRarity, qty = 1) {
  if (!RARITY_ORDER.includes(rarity) || qty <= 0) return;
  const now = Date.now();
  d.prepare(`
    INSERT INTO player_keys (player_id, rarity, qty, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(player_id, rarity) DO UPDATE SET qty = qty + excluded.qty, updated_at = excluded.updated_at
  `).run(playerId, rarity, qty, now);
}

export function grantKey(playerId: string, rarity: LootRarity, qty = 1) {
  if (!RARITY_ORDER.includes(rarity) || qty <= 0) return;
  grantKeyInTx(db(), playerId, rarity, qty);
}

function grantSpinTicketsInTx(d: DatabaseSync, playerId: string, qty = 1) {
  if (qty <= 0) return;
  const now = Date.now();
  d.prepare(`
    INSERT INTO player_spin_tickets (player_id, qty, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(player_id) DO UPDATE SET qty = qty + excluded.qty, updated_at = excluded.updated_at
  `).run(playerId, qty, now);
}

export function grantSpinTickets(playerId: string, qty = 1) {
  if (qty <= 0) return;
  grantSpinTicketsInTx(db(), playerId, qty);
}

function allocateSerialInTx(
  d: DatabaseSync,
  def: SolanaItemDef,
  seasonId: string,
): { serialNo: number; maxSupply: number | null } {
  const maxSupply = itemMaxSupply(def);
  const row = d.prepare("SELECT last_serial FROM item_serial_counters WHERE item_id = ? AND season_id = ?")
    .get(def.id, seasonId) as { last_serial: number } | undefined;
  const nextSerial = (row?.last_serial ?? 0) + 1;
  if (maxSupply !== null && nextSerial > maxSupply) {
    throw new Error("SUPPLY_EXHAUSTED");
  }
  d.prepare(`
    INSERT INTO item_serial_counters (item_id, season_id, last_serial) VALUES (?, ?, ?)
    ON CONFLICT(item_id, season_id) DO UPDATE SET last_serial = excluded.last_serial
  `).run(def.id, seasonId, nextSerial);
  return { serialNo: nextSerial, maxSupply };
}

function grantLootItemInTx(
  d: DatabaseSync,
  playerId: string,
  itemId: string,
  opts?: { via?: string; origin?: string; seasonId?: string; streamerTag?: string | null },
): InvItemView {
  const def = ITEM_BY_ID[itemId];
  if (!def) throw new Error("Vật phẩm không tồn tại");
  const now = Date.now();
  const instanceId = randomUUID();
  const via = opts?.via ?? "crate";
  const seasonId = opts?.seasonId ?? SEASON_ID;
  const origin = opts?.origin ?? (via === "wheel" ? "wheel" : via === "stream_drop" ? "stream_drop" : via === "admin" ? "admin" : "crate");
  const streamerTag = opts?.streamerTag ?? null;
  const { serialNo, maxSupply } = allocateSerialInTx(d, def, seasonId);
  d.prepare(`
    INSERT INTO player_nft_items (
      instance_id, player_id, item_id, rarity, equipped, acquired_via, acquired_at,
      serial_no, max_supply, season_id, origin, streamer_tag
    )
    VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)
  `).run(instanceId, playerId, def.id, def.rarity, via, now, serialNo, maxSupply, seasonId, origin, streamerTag);
  return {
    instanceId,
    itemId: def.id,
    rarity: def.rarity,
    mintAddress: null,
    mintTxSig: null,
    equipped: false,
    listedId: null,
    acquiredVia: via,
    acquiredAt: now,
    serialNo,
    maxSupply,
    seasonId,
    origin,
    streamerTag,
  };
}

export function grantLootItem(
  playerId: string,
  itemId: string,
  via = "crate",
  opts?: { origin?: string; seasonId?: string; streamerTag?: string | null },
): InvItemView {
  const d = db();
  return tx(d, () => grantLootItemInTx(d, playerId, itemId, { via, ...opts }));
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
    for (const it of SOLANA_ITEMS) {
      if (!have.has(it.id)) {
        try {
          grantLootItemInTx(d, playerId, it.id, { via: "admin", origin: "admin", seasonId: SEASON_ID, streamerTag: null });
        } catch {
          // Bỏ qua nếu vật phẩm đã đạt trần nguồn cung
        }
      }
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
    grantKeyInTx(d, playerId, rarity, 1);
  });
  return true;
}

function getAvailableCrateItemIdsInTx(d: DatabaseSync, crateId: string, seasonId: string): Set<string> {
  const items = ITEMS_BY_CRATE[crateId] ?? [];
  const counters = new Map<string, number>();
  for (const r of d.prepare("SELECT item_id, last_serial FROM item_serial_counters WHERE season_id = ?").all(seasonId) as {
    item_id: string;
    last_serial: number;
  }[]) {
    counters.set(r.item_id, r.last_serial);
  }
  const available = new Set<string>();
  for (const def of items) {
    const cap = itemMaxSupply(def);
    const used = counters.get(def.id) ?? 0;
    if (cap === null || used < cap) available.add(def.id);
  }
  return available;
}

/** Mở 1 rương kiểu CS:GO — trừ nguyên tử 1 rương + 1 chìa cùng bậc → trả 1 trong 15 vật phẩm còn nguồn cung + vé quay thưởng */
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
      const allowed = getAvailableCrateItemIdsInTx(d, crateId, SEASON_ID);
      const { item, bonusSpins } = rollCrateOpenFrom(crateId, allowed);
      const prov = d.prepare(`
        SELECT id, origin, streamer_tag FROM player_crate_provenance
        WHERE player_id = ? AND crate_id = ? ORDER BY id ASC LIMIT 1
      `).get(playerId, crateId) as { id: number; origin: string; streamer_tag: string | null } | undefined;
      if (prov) {
        d.prepare("DELETE FROM player_crate_provenance WHERE id = ?").run(prov.id);
      }
      d.prepare("UPDATE player_crates SET qty = qty - 1, updated_at = ? WHERE player_id = ? AND crate_id = ?").run(now, playerId, crateId);
      d.prepare("UPDATE player_keys SET qty = qty - 1, updated_at = ? WHERE player_id = ? AND rarity = ?").run(now, playerId, crate.rarity);
      const instance = grantLootItemInTx(d, playerId, item.id, {
        via: "crate",
        origin: prov?.origin ?? "crate",
        seasonId: SEASON_ID,
        streamerTag: prov?.streamer_tag ?? null,
      });
      if (bonusSpins > 0) grantSpinTicketsInTx(d, playerId, bonusSpins);
      return { ok: true as const, instance, bonusSpins };
    });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Quay Vòng Quay May Mắn — trừ 1 vé quay nguyên tử → trao thưởng (tự lọc slot item đã cạn nguồn cung) */
export function spinLuckyWheelAtomic(playerId: string): {
  ok: true; slotIndex: number; slotId: string; rewardLabel: string; rarity: LootRarity; instance?: InvItemView; coins?: number;
} | { ok: false; error: string } {
  const d = db(), now = Date.now();
  try {
    return tx(d, () => {
      const sp = d.prepare("SELECT qty FROM player_spin_tickets WHERE player_id = ?").get(playerId) as { qty: number } | undefined;
      if (!sp || sp.qty < 1) throw new Error("Bạn chưa có Vé Quay May Mắn (mở rương để nhận vé!)");
      d.prepare("UPDATE player_spin_tickets SET qty = qty - 1, updated_at = ? WHERE player_id = ?").run(now, playerId);

      const counters = new Map<string, number>();
      for (const r of d.prepare("SELECT item_id, last_serial FROM item_serial_counters WHERE season_id = ?").all(SEASON_ID) as {
        item_id: string;
        last_serial: number;
      }[]) {
        counters.set(r.item_id, r.last_serial);
      }
      const candidates = LUCKY_WHEEL_SLOTS.map((slot, index) => ({ slot, index })).filter(({ slot }) => {
        if (slot.kind !== "item") return true;
        const def = ITEM_BY_ID[slot.refId];
        if (!def) return false;
        const cap = itemMaxSupply(def);
        return cap === null || (counters.get(def.id) ?? 0) < cap;
      });
      const totalWeight = candidates.reduce((s, c) => s + c.slot.weight, 0);
      let x = Math.random() * totalWeight;
      let picked = candidates[0] ?? { index: 0, slot: LUCKY_WHEEL_SLOTS[0] };
      for (const c of candidates) {
        x -= c.slot.weight;
        if (x <= 0) { picked = c; break; }
      }
      const { index, slot } = picked;
      let instance: InvItemView | undefined;
      let coins: number | undefined;
      if (slot.kind === "item") {
        instance = grantLootItemInTx(d, playerId, slot.refId, { via: "wheel", origin: "wheel", seasonId: SEASON_ID, streamerTag: null });
      }
      else if (slot.kind === "key") grantKeyInTx(d, playerId, slot.refId as LootRarity, slot.qty);
      else if (slot.kind === "crate") grantCrateInTx(d, playerId, slot.refId, slot.qty);
      else if (slot.kind === "coins") coins = slot.qty;
      return { ok: true as const, slotIndex: index, slotId: slot.id, rewardLabel: slot.label, rarity: slot.rarity, instance, coins };
    });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

function getEquippedLootVisualInTx(d: DatabaseSync, playerId: string): EquippedLootVisual | undefined {
  const r = d.prepare(`
    SELECT item_id, rarity, serial_no, max_supply, streamer_tag
    FROM player_nft_items
    WHERE player_id = ? AND equipped = 1 AND listed_id IS NULL
    LIMIT 1
  `).get(playerId) as {
    item_id: string;
    rarity: LootRarity;
    serial_no: number | null;
    max_supply: number | null;
    streamer_tag: string | null;
  } | undefined;
  if (!r) return undefined;
  return {
    itemId: r.item_id,
    rarity: r.rarity,
    socket: itemSocket(r.item_id),
    serialNo: r.serial_no,
    maxSupply: r.max_supply,
    streamerTag: r.streamer_tag,
  };
}

export function getEquippedLootVisual(playerId: string): EquippedLootVisual | undefined {
  return getEquippedLootVisualInTx(db(), playerId);
}

export function equipLootItem(
  playerId: string,
  instanceId: string | null,
): { ok: true; equipped?: EquippedLootVisual } | { ok: false; error: string } {
  const d = db();
  return tx(d, () => {
    if (instanceId) {
      const owned = d.prepare(
        "SELECT instance_id FROM player_nft_items WHERE player_id = ? AND instance_id = ? AND listed_id IS NULL",
      ).get(playerId, instanceId) as { instance_id: string } | undefined;
      if (!owned) {
        return { ok: false as const, error: "Bạn không sở hữu vật phẩm này hoặc đang đăng bán" };
      }
    }
    d.prepare("UPDATE player_nft_items SET equipped = 0 WHERE player_id = ?").run(playerId);
    if (instanceId) {
      d.prepare("UPDATE player_nft_items SET equipped = 1 WHERE player_id = ? AND instance_id = ? AND listed_id IS NULL")
        .run(playerId, instanceId);
    }
    return { ok: true as const, equipped: getEquippedLootVisualInTx(d, playerId) };
  });
}

export function markLootMinted(playerId: string, instanceId: string, mintAddress: string, mintTxSig: string) {
  db().prepare("UPDATE player_nft_items SET mint_address = ?, mint_tx_sig = ? WHERE player_id = ? AND instance_id = ?")
    .run(mintAddress, mintTxSig, playerId, instanceId);
}

export function getOwnedItem(playerId: string, instanceId: string): InvItemView | null {
  const r = db().prepare(`
    SELECT instance_id, item_id, rarity, mint_address, mint_tx_sig, equipped, listed_id, acquired_via, acquired_at,
           serial_no, max_supply, season_id, origin, streamer_tag
    FROM player_nft_items WHERE player_id = ? AND instance_id = ?
  `).get(playerId, instanceId) as {
    instance_id: string; item_id: string; rarity: LootRarity; mint_address: string | null;
    mint_tx_sig: string | null; equipped: number; listed_id: string | null; acquired_via: string; acquired_at: number;
    serial_no: number | null; max_supply: number | null; season_id: string; origin: string; streamer_tag: string | null;
  } | undefined;
  return r ? {
    instanceId: r.instance_id, itemId: r.item_id, rarity: r.rarity, mintAddress: r.mint_address,
    mintTxSig: r.mint_tx_sig, equipped: !!r.equipped, listedId: r.listed_id, acquiredVia: r.acquired_via, acquiredAt: r.acquired_at,
    serialNo: r.serial_no, maxSupply: r.max_supply, seasonId: r.season_id, origin: r.origin, streamerTag: r.streamer_tag,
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
    SELECT m.listing_id, m.instance_id, m.seller_id, m.seller_wallet, m.seller_name, m.item_id, m.rarity, m.mint_address,
           m.kind, m.price_lamports, m.min_floor_lamports, m.highest_bid_lamports, m.highest_bidder_wallet, m.highest_bidder_name,
           m.bid_count, m.ends_at, m.created_at,
           i.serial_no, i.max_supply, i.season_id, i.origin, i.streamer_tag
    FROM market_listings m
    LEFT JOIN player_nft_items i ON i.instance_id = m.instance_id
    WHERE m.status = 'active' ORDER BY m.created_at DESC LIMIT 100
  `).all() as Array<{
    listing_id: string; instance_id: string; seller_id: string; seller_wallet: string; seller_name: string;
    item_id: string; rarity: LootRarity; mint_address: string | null; kind: "fixed" | "auction";
    price_lamports: number; min_floor_lamports: number; highest_bid_lamports: number;
    highest_bidder_wallet: string | null; highest_bidder_name: string | null; bid_count: number;
    ends_at: number | null; created_at: number;
    serial_no: number | null; max_supply: number | null; season_id: string | null; origin: string | null; streamer_tag: string | null;
  }>;
  return rows.map((r) => ({
    listingId: r.listing_id, instanceId: r.instance_id, sellerId: r.seller_id, sellerWallet: r.seller_wallet,
    sellerName: r.seller_name, itemId: r.item_id, rarity: r.rarity, mintAddress: r.mint_address, kind: r.kind,
    priceLamports: r.price_lamports, minFloorLamports: r.min_floor_lamports, highestBidLamports: r.highest_bid_lamports,
    highestBidderWallet: r.highest_bidder_wallet, highestBidderName: r.highest_bidder_name, bidCount: r.bid_count,
    endsAt: r.ends_at, createdAt: r.created_at,
    serialNo: r.serial_no, maxSupply: r.max_supply, seasonId: r.season_id ?? undefined, origin: r.origin ?? undefined, streamerTag: r.streamer_tag,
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
    SELECT m.listing_id, m.instance_id, m.seller_id, m.seller_wallet, m.seller_name, m.item_id, m.rarity, m.mint_address,
           m.kind, m.price_lamports, m.min_floor_lamports, m.highest_bid_lamports, m.highest_bidder_wallet, m.highest_bidder_name,
           m.bid_count, m.ends_at, m.created_at,
           i.serial_no, i.max_supply, i.season_id, i.origin, i.streamer_tag
    FROM market_listings m
    LEFT JOIN player_nft_items i ON i.instance_id = m.instance_id
    WHERE m.listing_id = ? AND m.status = 'active'
  `).get(listingId) as {
    listing_id: string; instance_id: string; seller_id: string; seller_wallet: string; seller_name: string;
    item_id: string; rarity: LootRarity; mint_address: string | null; kind: "fixed" | "auction";
    price_lamports: number; min_floor_lamports: number; highest_bid_lamports: number;
    highest_bidder_wallet: string | null; highest_bidder_name: string | null; bid_count: number;
    ends_at: number | null; created_at: number;
    serial_no: number | null; max_supply: number | null; season_id: string | null; origin: string | null; streamer_tag: string | null;
  } | undefined;
  return r ? {
    listingId: r.listing_id, instanceId: r.instance_id, sellerId: r.seller_id, sellerWallet: r.seller_wallet,
    sellerName: r.seller_name, itemId: r.item_id, rarity: r.rarity, mintAddress: r.mint_address, kind: r.kind,
    priceLamports: r.price_lamports, minFloorLamports: r.min_floor_lamports, highestBidLamports: r.highest_bid_lamports,
    highestBidderWallet: r.highest_bidder_wallet, highestBidderName: r.highest_bidder_name, bidCount: r.bid_count,
    endsAt: r.ends_at, createdAt: r.created_at,
    serialNo: r.serial_no, maxSupply: r.max_supply, seasonId: r.season_id ?? undefined, origin: r.origin ?? undefined, streamerTag: r.streamer_tag,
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

// ==================== STREAM DROP 30S & GỘP TÀI KHOẢN FID → VÍ ====================

export function createStreamDrop(input: {
  matchId: string;
  roomCode?: string;
  crateId: string;
  totalSlots?: number;
  triggeredBy: string;
  streamerTag: string;
  durationMs?: number;
  claimBaseUrl?: string;
}): StreamDropEvent {
  const d = db(), now = Date.now();
  const dropId = randomUUID();
  const crate = CRATE_BY_ID[input.crateId] ?? SOLANA_CRATES[0];
  const totalSlots = Math.max(1, Math.floor(input.totalSlots ?? STREAM_DROP_DEFAULT_SLOTS));
  const expiresAt = now + Math.max(1_000, Math.floor(input.durationMs ?? STREAM_DROP_DURATION_MS));
  const roomCode = input.roomCode ?? null;
  const triggeredBy = String(input.triggeredBy || "Hype 100%").slice(0, 48);
  const streamerTag = String(input.streamerTag || "BanditBeasts").replace(/^@/, "").slice(0, 32) || "BanditBeasts";
  const base = input.claimBaseUrl ? input.claimBaseUrl.replace(/\/+$/, "") : "";
  const qs = roomCode ? `room=${encodeURIComponent(roomCode)}&drop=${encodeURIComponent(dropId)}` : `drop=${encodeURIComponent(dropId)}`;
  const claimUrl = `${base}/?${qs}`;
  d.prepare(`
    INSERT INTO stream_drops (
      drop_id, match_id, room_code, crate_id, rarity, total_slots, claimed_count,
      triggered_by, streamer_tag, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
  `).run(dropId, input.matchId, roomCode, crate.id, crate.rarity, totalSlots, triggeredBy, streamerTag, expiresAt, now);
  return {
    dropId,
    crateId: crate.id,
    rarity: crate.rarity,
    totalSlots,
    claimedCount: 0,
    expiresAt,
    triggeredBy,
    streamerTag,
    claimUrl,
  };
}

export function getStreamDrop(dropId: string): (StreamDropEvent & { roomCode: string | null }) | null {
  const r = db().prepare(`
    SELECT drop_id, room_code, crate_id, rarity, total_slots, claimed_count, triggered_by, streamer_tag, expires_at
    FROM stream_drops WHERE drop_id = ?
  `).get(dropId) as {
    drop_id: string; room_code: string | null; crate_id: string; rarity: LootRarity;
    total_slots: number; claimed_count: number; triggered_by: string; streamer_tag: string; expires_at: number;
  } | undefined;
  if (!r) return null;
  const qs = r.room_code ? `room=${encodeURIComponent(r.room_code)}&drop=${encodeURIComponent(r.drop_id)}` : `drop=${encodeURIComponent(r.drop_id)}`;
  return {
    dropId: r.drop_id,
    roomCode: r.room_code,
    crateId: r.crate_id,
    rarity: r.rarity,
    totalSlots: r.total_slots,
    claimedCount: r.claimed_count,
    expiresAt: r.expires_at,
    triggeredBy: r.triggered_by,
    streamerTag: r.streamer_tag,
    claimUrl: `/?${qs}`,
  };
}

export type ClaimStreamDropResult =
  | {
      ok: true;
      dropId: string;
      crateId: string;
      rarity: LootRarity;
      claimedCount: number;
      totalSlots: number;
      streamerTag: string;
      roomCode: string | null;
    }
  | { ok: false; code: "DROP_NOT_FOUND" | "ALREADY_CLAIMED" | "DROP_EXPIRED" | "DROP_EXHAUSTED"; error: string };

export function claimStreamDropAtomic(playerId: string, dropId: string): ClaimStreamDropResult {
  const d = db(), now = Date.now();
  return tx(d, (): ClaimStreamDropResult => {
    const drop = d.prepare(`
      SELECT drop_id, room_code, crate_id, rarity, total_slots, claimed_count, streamer_tag, expires_at
      FROM stream_drops WHERE drop_id = ?
    `).get(dropId) as {
      drop_id: string; room_code: string | null; crate_id: string; rarity: LootRarity;
      total_slots: number; claimed_count: number; streamer_tag: string; expires_at: number;
    } | undefined;
    if (!drop) {
      return { ok: false, code: "DROP_NOT_FOUND", error: "Stream Drop không tồn tại" };
    }
    const already = d.prepare("SELECT 1 FROM stream_drop_claims WHERE drop_id = ? AND player_id = ?").get(dropId, playerId);
    if (already) {
      return { ok: false, code: "ALREADY_CLAIMED", error: "Bạn đã nhận Stream Drop này rồi" };
    }
    if (now > drop.expires_at) {
      return { ok: false, code: "DROP_EXPIRED", error: "Stream Drop đã hết hạn" };
    }
    if (drop.claimed_count >= drop.total_slots) {
      return { ok: false, code: "DROP_EXHAUSTED", error: "Stream Drop đã hết lượt nhận" };
    }
    const upd = d.prepare(
      "UPDATE stream_drops SET claimed_count = claimed_count + 1 WHERE drop_id = ? AND claimed_count < total_slots",
    ).run(dropId);
    if (upd.changes !== 1) {
      return { ok: false, code: "DROP_EXHAUSTED", error: "Stream Drop đã hết lượt nhận" };
    }
    d.prepare("INSERT INTO stream_drop_claims (drop_id, player_id, claimed_at) VALUES (?, ?, ?)").run(dropId, playerId, now);
    grantCrateInTx(d, playerId, drop.crate_id, 1);
    d.prepare(`
      INSERT INTO player_crate_provenance (player_id, crate_id, origin, streamer_tag, created_at)
      VALUES (?, ?, 'stream_drop', ?, ?)
    `).run(playerId, drop.crate_id, drop.streamer_tag, now);
    return {
      ok: true,
      dropId,
      crateId: drop.crate_id,
      rarity: drop.rarity,
      claimedCount: drop.claimed_count + 1,
      totalSlots: drop.total_slots,
      streamerTag: drop.streamer_tag,
      roomCode: drop.room_code,
    };
  });
}

export function mergeFidToWallet(
  fid: string | null | undefined,
  wallet: string | null | undefined,
): { merged: boolean; movedItems: number; movedCrates: number; movedKeys: number; movedTickets: number } {
  if (!fid || !/^[\w-]{8,64}$/.test(fid) || !wallet) {
    return { merged: false, movedItems: 0, movedCrates: 0, movedKeys: 0, movedTickets: 0 };
  }
  const fromId = `f:${fid}`;
  const toId = `w:${wallet}`;
  if (fromId === toId) {
    return { merged: false, movedItems: 0, movedCrates: 0, movedKeys: 0, movedTickets: 0 };
  }
  const d = db(), now = Date.now();
  return tx(d, () => {
    const cratesSum = d.prepare("SELECT COALESCE(SUM(qty), 0) as s FROM player_crates WHERE player_id = ?").get(fromId) as { s: number };
    const movedCrates = cratesSum.s ?? 0;
    if (movedCrates > 0) {
      d.prepare(`
        INSERT INTO player_crates (player_id, crate_id, qty, updated_at)
        SELECT ?, crate_id, qty, ? FROM player_crates WHERE player_id = ?
        ON CONFLICT(player_id, crate_id) DO UPDATE SET qty = qty + excluded.qty, updated_at = excluded.updated_at
      `).run(toId, now, fromId);
    }
    d.prepare("DELETE FROM player_crates WHERE player_id = ?").run(fromId);

    const keysSum = d.prepare("SELECT COALESCE(SUM(qty), 0) as s FROM player_keys WHERE player_id = ?").get(fromId) as { s: number };
    const movedKeys = keysSum.s ?? 0;
    if (movedKeys > 0) {
      d.prepare(`
        INSERT INTO player_keys (player_id, rarity, qty, updated_at)
        SELECT ?, rarity, qty, ? FROM player_keys WHERE player_id = ?
        ON CONFLICT(player_id, rarity) DO UPDATE SET qty = qty + excluded.qty, updated_at = excluded.updated_at
      `).run(toId, now, fromId);
    }
    d.prepare("DELETE FROM player_keys WHERE player_id = ?").run(fromId);

    const tkRow = d.prepare("SELECT qty FROM player_spin_tickets WHERE player_id = ?").get(fromId) as { qty: number } | undefined;
    const movedTickets = tkRow?.qty ?? 0;
    if (movedTickets > 0) {
      d.prepare(`
        INSERT INTO player_spin_tickets (player_id, qty, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(player_id) DO UPDATE SET qty = qty + excluded.qty, updated_at = excluded.updated_at
      `).run(toId, movedTickets, now);
    }
    d.prepare("DELETE FROM player_spin_tickets WHERE player_id = ?").run(fromId);

    const toHasEquipped = !!d.prepare("SELECT 1 FROM player_nft_items WHERE player_id = ? AND equipped = 1 LIMIT 1").get(toId);
    const itemsRes = toHasEquipped
      ? d.prepare("UPDATE player_nft_items SET player_id = ?, equipped = 0 WHERE player_id = ?").run(toId, fromId)
      : d.prepare("UPDATE player_nft_items SET player_id = ? WHERE player_id = ?").run(toId, fromId);
    const movedItems = Number(itemsRes.changes ?? 0);

    const provRes = d.prepare("UPDATE player_crate_provenance SET player_id = ? WHERE player_id = ?").run(toId, fromId);
    const claimsMoved = d.prepare(`
      INSERT OR IGNORE INTO stream_drop_claims (drop_id, player_id, claimed_at)
      SELECT drop_id, ?, claimed_at FROM stream_drop_claims WHERE player_id = ?
    `).run(toId, fromId);
    d.prepare("DELETE FROM stream_drop_claims WHERE player_id = ?").run(fromId);

    const fromPrefix = `qkey:${fromId}:`;
    const toPrefix = `qkey:${toId}:`;
    const qRows = d.prepare("SELECT name, v FROM meta WHERE name LIKE ?").all(`${fromPrefix}%`) as { name: string; v: string }[];
    for (const q of qRows) {
      d.prepare("INSERT OR IGNORE INTO meta (name, v) VALUES (?, ?)").run(toPrefix + q.name.slice(fromPrefix.length), q.v);
    }
    if (qRows.length) d.prepare("DELETE FROM meta WHERE name LIKE ?").run(`${fromPrefix}%`);

    const merged =
      movedItems > 0 ||
      movedCrates > 0 ||
      movedKeys > 0 ||
      movedTickets > 0 ||
      Number(provRes.changes ?? 0) > 0 ||
      Number(claimsMoved.changes ?? 0) > 0 ||
      qRows.length > 0;
    return { merged, movedItems, movedCrates, movedKeys, movedTickets };
  });
}
