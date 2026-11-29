// Khởi tạo & quản lý Schema quan hệ đầy đủ cho SQLite (node:sqlite) + các helper ghi/đọc chuẩn hoá.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { STARTER_ANIMALS } from "@bb/shared";

export const SCHEMA_VERSION = 5;

const SCHEMA_PATH = resolve(import.meta.dirname, "./schema.sql");
export const SCHEMA_SQL = readFileSync(SCHEMA_PATH, "utf8");

/** Áp dụng toàn bộ bảng quan hệ + index + migration an toàn vào SQLite DB (idempotent) */
export function applySchema(db: DatabaseSync) {
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA_SQL);

  const cols = new Set(
    (db.prepare("PRAGMA table_info(player_nft_items)").all() as { name: string }[]).map((c) => c.name),
  );
  const migrations: [string, string][] = [
    ["serial_no", "ALTER TABLE player_nft_items ADD COLUMN serial_no INTEGER"],
    ["max_supply", "ALTER TABLE player_nft_items ADD COLUMN max_supply INTEGER"],
    ["season_id", "ALTER TABLE player_nft_items ADD COLUMN season_id TEXT NOT NULL DEFAULT 'S1'"],
    ["origin", "ALTER TABLE player_nft_items ADD COLUMN origin TEXT NOT NULL DEFAULT 'crate'"],
    ["streamer_tag", "ALTER TABLE player_nft_items ADD COLUMN streamer_tag TEXT"],
  ];
  for (const [col, sql] of migrations) {
    if (!cols.has(col)) db.exec(sql);
  }

  const mktCols = new Set(
    (db.prepare("PRAGMA table_info(market_listings)").all() as { name: string }[]).map((c) => c.name),
  );
  const mktMigrations: [string, string][] = [
    ["original_ends_at", "ALTER TABLE market_listings ADD COLUMN original_ends_at INTEGER"],
    ["tx_sig", "ALTER TABLE market_listings ADD COLUMN tx_sig TEXT"],
    ["settled_tx_sig", "ALTER TABLE market_listings ADD COLUMN settled_tx_sig TEXT"],
    ["listing_pda", "ALTER TABLE market_listings ADD COLUMN listing_pda TEXT"],
  ];
  for (const [col, sql] of mktMigrations) {
    if (!mktCols.has(col)) db.exec(sql);
  }
  db.exec(
    "UPDATE market_listings SET original_ends_at = ends_at WHERE original_ends_at IS NULL AND ends_at IS NOT NULL;",
  );

  const offerCols = new Set(
    (db.prepare("PRAGMA table_info(market_offers)").all() as { name: string }[]).map((c) => c.name),
  );
  if (!offerCols.has("settled_tx_sig")) {
    db.exec("ALTER TABLE market_offers ADD COLUMN settled_tx_sig TEXT");
  }

  db.exec(
    "CREATE INDEX IF NOT EXISTS idx_market_listings_settled_tx ON market_listings(settled_tx_sig) WHERE settled_tx_sig IS NOT NULL;",
  );
  db.exec(
    "CREATE INDEX IF NOT EXISTS idx_market_offers_settled_tx ON market_offers(settled_tx_sig) WHERE settled_tx_sig IS NOT NULL;",
  );

  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_nft_items_serial ON player_nft_items(item_id, season_id, serial_no) WHERE serial_no IS NOT NULL;",
  );
  db.exec(`
    INSERT OR IGNORE INTO item_serial_counters (item_id, season_id, last_serial)
    SELECT item_id, COALESCE(season_id, 'S1'), COALESCE(MAX(serial_no), 0)
    FROM player_nft_items
    GROUP BY item_id, COALESCE(season_id, 'S1');
  `);

  db.prepare("INSERT OR REPLACE INTO meta(name, v) VALUES ('schema_version', ?)").run(String(SCHEMA_VERSION));
}

export interface UpsertPlayerInput {
  playerId: string;
  walletAddress?: string | null;
  anonFid?: string | null;
  displayName?: string;
  avatarUrl?: string | null;
  language?: string;
}

/** Đảm bảo người chơi có đủ bản ghi gốc ở `players`, `player_stats`, `player_titles` ('rookie') & 5 thú mặc định */
export function ensurePlayer(db: DatabaseSync, input: UpsertPlayerInput) {
  const now = Date.now();
  db.prepare(`
    INSERT INTO players (player_id, wallet_address, anon_fid, display_name, avatar_url, language, created_at, updated_at, last_seen_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(player_id) DO UPDATE SET
      wallet_address = COALESCE(excluded.wallet_address, players.wallet_address),
      anon_fid       = COALESCE(excluded.anon_fid, players.anon_fid),
      display_name   = COALESCE(excluded.display_name, players.display_name),
      avatar_url     = COALESCE(excluded.avatar_url, players.avatar_url),
      language       = COALESCE(excluded.language, players.language),
      updated_at     = excluded.updated_at,
      last_seen_at   = excluded.last_seen_at
  `).run(
    input.playerId,
    input.walletAddress ?? null,
    input.anonFid ?? null,
    input.displayName ?? "Player",
    input.avatarUrl ?? null,
    input.language ?? "vi",
    now, now, now,
  );

  db.prepare(`INSERT OR IGNORE INTO player_stats (player_id, updated_at) VALUES (?, ?)`).run(input.playerId, now);
  db.prepare(`INSERT OR IGNORE INTO player_titles (player_id, title_id, unlocked_at) VALUES (?, 'rookie', ?)`).run(input.playerId, now);

  const insAnimal = db.prepare(`
    INSERT OR IGNORE INTO player_animals (player_id, animal_id, unlocked, unlock_source, unlocked_at)
    VALUES (?, ?, 1, 'starter', ?)
  `);
  for (const a of STARTER_ANIMALS) insAnimal.run(input.playerId, a, now);
}

/** Ghi giao dịch cộng/trừ Xu & EXP có sổ cái kiểm toán (`coin_transactions`) */
export function applyCoinDelta(
  db: DatabaseSync,
  playerId: string,
  deltaCoins: number,
  deltaXp: number,
  reason: string,
  refId?: string,
): { coins: number; xp: number } {
  const now = Date.now();
  const row = db.prepare("SELECT coins, xp, total_coins_earned FROM players WHERE player_id = ?").get(playerId) as
    | { coins: number; xp: number; total_coins_earned: number }
    | undefined;
  if (!row) throw new Error(`Player not found: ${playerId}`);
  const nextCoins = Math.max(0, row.coins + Math.trunc(deltaCoins));
  const nextXp = Math.max(0, row.xp + Math.trunc(deltaXp));
  const nextEarned = row.total_coins_earned + Math.max(0, Math.trunc(deltaCoins));

  db.prepare("UPDATE players SET coins = ?, xp = ?, total_coins_earned = ?, updated_at = ? WHERE player_id = ?")
    .run(nextCoins, nextXp, nextEarned, now, playerId);

  db.prepare(`
    INSERT INTO coin_transactions (player_id, delta_coins, delta_xp, reason, ref_id, balance_after, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(playerId, Math.trunc(deltaCoins), Math.trunc(deltaXp), reason, refId ?? null, nextCoins, now);

  return { coins: nextCoins, xp: nextXp };
}

export interface SaveMatchInput {
  matchId: string;
  roomCode?: string | null;
  mode: string;
  mapId: string;
  customMapId?: string | null;
  teamCount: number;
  winTarget: number;
  durationSec: number;
  winnerTeam: number | null;
  scores: number[];
  augments: string[];
  startedAt: number;
  endedAt: number;
  participants: Array<{
    playerId: string;
    isBot: boolean;
    displayName: string;
    team: number;
    animalId: string;
    skinId?: string | null;
    won: boolean;
    sold: number;
    steals: number;
    dazes: number;
    kos: number;
    xpEarned: number;
    coinsEarned: number;
    levelUps: number;
    eloBefore?: number | null;
    eloAfter?: number | null;
  }>;
}

/** Lưu toàn bộ kết quả 1 trận đấu + danh sách người chơi tham gia */
export function saveMatchRecord(db: DatabaseSync, m: SaveMatchInput) {
  db.prepare(`
    INSERT OR REPLACE INTO matches
      (match_id, room_code, mode, map_id, custom_map_id, team_count, win_target, duration_sec, winner_team, scores_json, augments_json, started_at, ended_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    m.matchId, m.roomCode ?? null, m.mode, m.mapId, m.customMapId ?? null,
    m.teamCount, m.winTarget, m.durationSec, m.winnerTeam,
    JSON.stringify(m.scores), JSON.stringify(m.augments), m.startedAt, m.endedAt,
  );

  const insP = db.prepare(`
    INSERT OR REPLACE INTO match_participants
      (match_id, player_id, is_bot, display_name, team, animal_id, skin_id, won, sold, steals, dazes, kos, xp_earned, coins_earned, level_ups, elo_before, elo_after)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of m.participants) {
    insP.run(
      m.matchId, p.playerId, p.isBot ? 1 : 0, p.displayName, p.team, p.animalId, p.skinId ?? null,
      p.won ? 1 : 0, p.sold, p.steals, p.dazes, p.kos, p.xpEarned, p.coinsEarned, p.levelUps,
      p.eloBefore ?? null, p.eloAfter ?? null,
    );
  }
}

/** Danh sách các bảng quan hệ chuẩn của dự án */
export const RELATIONAL_TABLES = [
  "players",
  "player_stats",
  "player_animals",
  "player_cosmetics",
  "player_titles",
  "player_settings",
  "player_challenges",
  "player_album_milestones",
  "matches",
  "match_participants",
  "coin_transactions",
  "solana_payments",
  "spectator_predictions",
  "custom_maps",
  "custom_map_likes",
  "player_crates",
  "player_keys",
  "player_spin_tickets",
  "player_nft_items",
  "market_listings",
  "market_bids",
  "market_trades",
  "market_offers",
  "market_indexer_state",
  "market_indexed_txs",
  "session_donors",
  "creator_profiles",
  "referral_bindings",
  "creator_ledger",
  "creator_withdrawals",
  "item_serial_counters",
  "player_crate_provenance",
  "stream_drops",
  "stream_drop_claims",
] as const;
