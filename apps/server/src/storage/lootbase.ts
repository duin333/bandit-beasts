// Helper dùng chung giữa lootstore.ts và marketstore.ts (tránh import vòng tròn ES module).
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  ITEM_BY_ID,
  SEASON_ID,
  itemMaxSupply,
  type InvItemView,
  type LootRarity,
  type SolanaItemDef,
} from "@bb/shared";
import { dbPathFor, openDb, tx } from "./kvdb.js";

export const lootDb = () => openDb(dbPathFor(process.env.LOOTSTORE_FILE));

export const lootOwnerKey = (wallet: string | null | undefined, fid: string | null | undefined): string | null =>
  wallet ? `w:${wallet}` : fid && /^[\w-]{8,64}$/.test(fid) ? `f:${fid}` : null;

export function allocateSerialInTx(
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

export function grantLootItemInTx(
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
  const d = lootDb();
  return tx(d, () => grantLootItemInTx(d, playerId, itemId, { via, ...opts }));
}

export function getOwnedItem(playerId: string, instanceId: string): InvItemView | null {
  const r = lootDb().prepare(`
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
