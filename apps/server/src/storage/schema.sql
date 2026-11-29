-- ============================================================================
-- BANDIT BEASTS — RELATIONAL DATABASE SCHEMA (SQLite / node:sqlite)
-- Version: 1
-- Bao phủ toàn bộ dữ liệu bền cần lưu cho dự án:
--   1. players                 : Hồ sơ, ví Solana / mã ẩn danh, avatar, EXP, cấp, Xu, Elo, điểm Fan, trang bị hiện tại
--   2. player_stats            : Thống kê tích luỹ trọn đời (nhiệm vụ Shop, Hồ sơ, BXH)
--   3. player_animals          : 27 thú (trạng thái mở khoá + Album thú + nhận thưởng thắng đầu tiên)
--   4. player_cosmetics        : Quyền sở hữu khung tên, hiệu ứng, emote, skin (miễn phí / nhiệm vụ / Xu / SOL / NFT)
--   5. player_titles           : Danh hiệu đã mở khoá
--   6. player_settings         : Cài đặt đồ hoạ / âm thanh / HUD / phím tắt / bố cục nút
--   7. player_challenges       : Tiến độ & trạng thái nhận thưởng Thử thách Ngày / Tuần
--   8. player_album_milestones : Mốc thưởng sưu tầm Album thú (5 / 12 / 20 / 27 thú)
--   9. matches                 : Thông tin từng trận đấu (map, đội thắng, điểm số, các Lõi đã chọn)
--  10. match_participants      : Lịch sử đấu & chỉ số chi tiết của từng người chơi trong trận
--  11. coin_transactions       : Sổ cái biến động Xu & EXP (chống gian lận, truy vết giao dịch)
--  12. solana_payments         : Biên lai giao dịch SOL / NFT đã xác minh on-chain
--  13. spectator_predictions   : Dự đoán điểm Fan của khán giả & kết quả trả thưởng
--  14. custom_maps             : Bản đồ cộng đồng do người chơi tạo
--  15. custom_map_likes        : Lượt thích bản đồ cộng đồng (mỗi người 1 lượt / map)
-- ============================================================================

PRAGMA foreign_keys = ON;

-- 1. Người chơi & Hồ sơ chính
CREATE TABLE IF NOT EXISTS players (
  player_id           TEXT PRIMARY KEY,                        -- 'w:<wallet>' hoặc 'f:<anon_fid>'
  wallet_address      TEXT UNIQUE,                             -- Địa chỉ ví Solana (nếu đã liên kết)
  anon_fid            TEXT UNIQUE,                             -- Mã ẩn danh trình duyệt (nếu chưa gắn ví)
  display_name        TEXT NOT NULL DEFAULT 'Player',          -- Tên hiển thị trong sảnh & trận
  avatar_url          TEXT,                                    -- Ảnh đại diện cá nhân (JPEG 96x96 data URL hoặc CDN URL)
  title_id            TEXT NOT NULL DEFAULT 'rookie',          -- Danh hiệu đang đeo
  xp                  INTEGER NOT NULL DEFAULT 0,              -- Tổng EXP tích luỹ
  level               INTEGER NOT NULL DEFAULT 1,              -- Cấp độ hiện tại
  coins               INTEGER NOT NULL DEFAULT 0,              -- Số dư Xu hiện tại
  total_coins_earned  INTEGER NOT NULL DEFAULT 0,              -- Tổng Xu đã kiếm trọn đời (xét danh hiệu Triệu Phú Xu)
  elo                 INTEGER NOT NULL DEFAULT 1000,           -- Elo ẩn dùng để ghép trận cân bằng
  fan_points          INTEGER NOT NULL DEFAULT 100,            -- Điểm Fan khán giả (dự đoán & cổ vũ)
  selected_animal     TEXT NOT NULL DEFAULT 'bear',            -- Thú đang chọn
  selected_skin       TEXT,                                    -- Skin đang đeo (nếu có)
  selected_frame      TEXT,                                    -- Khung tên đang đeo
  selected_fx         TEXT,                                    -- Hiệu ứng chạy / vệt đang đeo
  equipped_emotes_json TEXT NOT NULL DEFAULT '[]',             -- Danh sách tối đa 10 Emote nhanh (JSON array)
  language            TEXT NOT NULL DEFAULT 'vi',              -- Ngôn ngữ: vi | en | zh | ja | ko
  created_at          INTEGER NOT NULL,                        -- Unix ms
  updated_at          INTEGER NOT NULL,                        -- Unix ms
  last_seen_at        INTEGER NOT NULL                         -- Unix ms
);

CREATE INDEX IF NOT EXISTS idx_players_elo   ON players(elo DESC);
CREATE INDEX IF NOT EXISTS idx_players_level ON players(level DESC, xp DESC);

-- 2. Thống kê trọn đời (khớp StatId + chỉ số chi tiết hồ sơ)
CREATE TABLE IF NOT EXISTS player_stats (
  player_id            TEXT PRIMARY KEY REFERENCES players(player_id) ON DELETE CASCADE,
  matches_played       INTEGER NOT NULL DEFAULT 0,
  matches_won          INTEGER NOT NULL DEFAULT 0,
  treasures_sold       INTEGER NOT NULL DEFAULT 0,
  treasures_stolen     INTEGER NOT NULL DEFAULT 0,
  dazes_dealt          INTEGER NOT NULL DEFAULT 0,
  kos_dealt            INTEGER NOT NULL DEFAULT 0,
  bounty_kills         INTEGER NOT NULL DEFAULT 0,
  ledge_climbs         INTEGER NOT NULL DEFAULT 0,
  emotes_used          INTEGER NOT NULL DEFAULT 0,
  skills_used          INTEGER NOT NULL DEFAULT 0,
  weapons_picked       INTEGER NOT NULL DEFAULT 0,
  challenges_completed INTEGER NOT NULL DEFAULT 0,
  animals_unlocked     INTEGER NOT NULL DEFAULT 5,
  playtime_sec         INTEGER NOT NULL DEFAULT 0,
  updated_at           INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stats_wins ON player_stats(matches_won DESC, treasures_sold DESC);

-- 3. Thú đã mở khoá & Album thú (27 thú)
CREATE TABLE IF NOT EXISTS player_animals (
  player_id          TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  animal_id          TEXT NOT NULL,                            -- bear, cat, rabbit, pig, panda, ...
  unlocked           INTEGER NOT NULL DEFAULT 1,               -- 1 = đã sở hữu, 0 = chỉ có dữ liệu chơi thử
  unlock_source      TEXT NOT NULL DEFAULT 'starter',          -- starter | coins | event | admin
  unlocked_at        INTEGER,                                  -- Unix ms
  matches            INTEGER NOT NULL DEFAULT 0,               -- Số trận chơi thú này
  wins               INTEGER NOT NULL DEFAULT 0,               -- Số trận thắng với thú này
  sold               INTEGER NOT NULL DEFAULT 0,               -- Số rương bán được với thú này
  dazes              INTEGER NOT NULL DEFAULT 0,               -- Số lần hạ gục với thú này
  first_win_claimed  INTEGER NOT NULL DEFAULT 0,               -- 1 = đã nhận thưởng thắng đầu (+50 Xu / +40 EXP)
  PRIMARY KEY (player_id, animal_id)
);

-- 4. Mỹ phẩm & vật phẩm sở hữu (Khung tên, Hiệu ứng, Emote, Skin / NFT)
CREATE TABLE IF NOT EXISTS player_cosmetics (
  player_id    TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  cos_kind     TEXT NOT NULL,                                  -- frame | fx | emote | skin
  cos_id       TEXT NOT NULL,                                  -- Mã vật phẩm trong catalog
  source       TEXT NOT NULL DEFAULT 'quest',                  -- free | quest | coins | sol | nft
  tx_sig       TEXT,                                           -- Chữ ký giao dịch Solana (nếu mua bằng SOL/NFT)
  mint_address TEXT,                                           -- Địa chỉ Metaplex Core NFT (nếu là skin NFT)
  acquired_at  INTEGER NOT NULL,
  PRIMARY KEY (player_id, cos_kind, cos_id)
);

CREATE INDEX IF NOT EXISTS idx_cosmetics_kind ON player_cosmetics(player_id, cos_kind);

-- 5. Danh hiệu đã mở khoá
CREATE TABLE IF NOT EXISTS player_titles (
  player_id   TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  title_id    TEXT NOT NULL,                                   -- rookie | thief | hunter | victor | veteran | collector | tycoon | legend
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, title_id)
);

-- 6. Cài đặt cá nhân đồng bộ đám mây (Âm thanh, Đồ hoạ, Điều khiển, Bố cục HUD)
CREATE TABLE IF NOT EXISTS player_settings (
  player_id       TEXT PRIMARY KEY REFERENCES players(player_id) ON DELETE CASCADE,
  settings_json   TEXT NOT NULL DEFAULT '{}',                  -- Âm lượng, đồ hoạ, minimap, trợ năng, độ nhạy
  keybinds_json   TEXT NOT NULL DEFAULT '{}',                  -- Phím tắt PC (bao gồm phím kỹ năng F)
  hud_layout_json TEXT NOT NULL DEFAULT '{}',                  -- Vị trí/kích cỡ nút tuỳ chỉnh PC & Mobile
  updated_at      INTEGER NOT NULL
);

-- 7. Tiến độ Thử thách Ngày / Tuần & trạng thái nhận thưởng
CREATE TABLE IF NOT EXISTS player_challenges (
  player_id      TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  period_type    TEXT NOT NULL,                                -- daily | weekly
  period_key     TEXT NOT NULL,                                -- VD: '2026-11-27' hoặc '2026-W48'
  challenge_id   TEXT NOT NULL,                                -- Mã nhiệm vụ
  progress       INTEGER NOT NULL DEFAULT 0,
  target         INTEGER NOT NULL,
  completed      INTEGER NOT NULL DEFAULT 0,                   -- 0 | 1
  reward_claimed INTEGER NOT NULL DEFAULT 0,                   -- 0 | 1
  reward_coins   INTEGER NOT NULL DEFAULT 0,
  reward_xp      INTEGER NOT NULL DEFAULT 0,
  updated_at     INTEGER NOT NULL,
  PRIMARY KEY (player_id, period_type, period_key, challenge_id)
);

-- 8. Mốc thưởng Album thú (5 / 12 / 20 / 27 thú)
CREATE TABLE IF NOT EXISTS player_album_milestones (
  player_id       TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  milestone_count INTEGER NOT NULL,                            -- 5 | 12 | 20 | 27
  reward_coins    INTEGER NOT NULL,
  reward_xp       INTEGER NOT NULL,
  claimed_at      INTEGER NOT NULL,
  PRIMARY KEY (player_id, milestone_count)
);

-- 9. Bản ghi trận đấu
CREATE TABLE IF NOT EXISTS matches (
  match_id       TEXT PRIMARY KEY,                             -- UUID / room-timestamp ID
  room_code      TEXT,                                         -- Mã phòng (nếu là phòng riêng/công khai)
  mode           TEXT NOT NULL DEFAULT 'quick',                -- quick | room | practice | custom
  map_id         TEXT NOT NULL,                                -- Mã bản đồ (11 map chuẩn hoặc 'custom')
  custom_map_id  TEXT REFERENCES custom_maps(map_id) ON DELETE SET NULL,
  team_count     INTEGER NOT NULL DEFAULT 2,                   -- 2 | 3 | 4 đội
  win_target     INTEGER NOT NULL DEFAULT 3,                   -- Số rương để thắng
  duration_sec   INTEGER NOT NULL DEFAULT 0,                   -- Thời lượng thực tế của trận (giây)
  winner_team    INTEGER,                                      -- 0..3 hoặc NULL nếu hoà
  scores_json    TEXT NOT NULL DEFAULT '[]',                   -- Điểm từng đội [3, 1, ...]
  augments_json  TEXT NOT NULL DEFAULT '[]',                   -- Danh sách mã Lõi đã kích hoạt theo từng đợt
  started_at     INTEGER NOT NULL,
  ended_at       INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_matches_ended ON matches(ended_at DESC);

-- 10. Chi tiết từng người chơi trong trận (Lịch sử đấu 20 trận gần nhất + phân tích)
CREATE TABLE IF NOT EXISTS match_participants (
  match_id      TEXT NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
  player_id     TEXT NOT NULL,                                 -- player_id thật hoặc 'bot:<n>'
  is_bot        INTEGER NOT NULL DEFAULT 0,
  display_name  TEXT NOT NULL,
  team          INTEGER NOT NULL,
  animal_id     TEXT NOT NULL,
  skin_id       TEXT,
  won           INTEGER NOT NULL DEFAULT 0,
  sold          INTEGER NOT NULL DEFAULT 0,
  steals        INTEGER NOT NULL DEFAULT 0,
  dazes         INTEGER NOT NULL DEFAULT 0,
  kos           INTEGER NOT NULL DEFAULT 0,
  xp_earned     INTEGER NOT NULL DEFAULT 0,
  coins_earned  INTEGER NOT NULL DEFAULT 0,
  level_ups     INTEGER NOT NULL DEFAULT 0,
  elo_before    INTEGER,
  elo_after     INTEGER,
  PRIMARY KEY (match_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_mp_player ON match_participants(player_id, match_id);

-- 11. Sổ cái Xu & EXP (truy vết thưởng trận, lên cấp, mua thú, nhận thưởng thử thách)
CREATE TABLE IF NOT EXISTS coin_transactions (
  tx_id         INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id     TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  delta_coins   INTEGER NOT NULL DEFAULT 0,                    -- Dương = cộng Xu, Âm = tiêu Xu
  delta_xp      INTEGER NOT NULL DEFAULT 0,
  reason        TEXT NOT NULL,                                 -- match_reward | level_up | buy_animal | challenge_claim | album_milestone | album_first_win | admin
  ref_id        TEXT,                                          -- match_id / animal_id / challenge_id
  balance_after INTEGER NOT NULL,
  created_at    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cointx_player ON coin_transactions(player_id, created_at DESC);

-- 12. Giao dịch Solana đã xác minh (mua mỹ phẩm SOL, mint Skin NFT, Donate trận)
CREATE TABLE IF NOT EXISTS solana_payments (
  tx_sig         TEXT PRIMARY KEY,
  wallet_address TEXT NOT NULL,
  player_id      TEXT REFERENCES players(player_id) ON DELETE SET NULL,
  nonce          TEXT UNIQUE,
  purpose        TEXT NOT NULL,                                -- cosmetic | nft_mint | donate
  item_kind      TEXT,                                         -- frame | fx | emote | skin
  item_id        TEXT,
  lamports       INTEGER NOT NULL,
  status         TEXT NOT NULL DEFAULT 'confirmed',            -- confirmed | refunded | rejected
  created_at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_solpay_wallet ON solana_payments(wallet_address, created_at DESC);

-- 13. Dự đoán điểm Fan của khán giả (Stream / Spectate)
CREATE TABLE IF NOT EXISTS spectator_predictions (
  pred_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id      TEXT NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
  spectator_key TEXT NOT NULL,                                 -- 'w:<wallet>' hoặc 'f:<fid>'
  market_type   TEXT NOT NULL,                                 -- winner | next_sale
  picked_team   INTEGER NOT NULL,
  stake         INTEGER NOT NULL,
  payout        INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'pending',               -- pending | won | lost | refunded
  created_at    INTEGER NOT NULL,
  settled_at    INTEGER
);

CREATE INDEX IF NOT EXISTS idx_specpred_match ON spectator_predictions(match_id);
CREATE INDEX IF NOT EXISTS idx_specpred_user  ON spectator_predictions(spectator_key, created_at DESC);

-- 14. Bản đồ cộng đồng (Custom Maps)
CREATE TABLE IF NOT EXISTS custom_maps (
  map_id           TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  author_name      TEXT NOT NULL,
  author_player_id TEXT REFERENCES players(player_id) ON DELETE SET NULL,
  spec_json        TEXT NOT NULL,                              -- CustomMapSpec JSON đã kiểm duyệt
  likes_count      INTEGER NOT NULL DEFAULT 0,
  plays_count      INTEGER NOT NULL DEFAULT 0,
  created_at       INTEGER NOT NULL,
  updated_at       INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_custom_maps_top ON custom_maps(likes_count DESC, created_at DESC);

-- 15. Lượt thích bản đồ cộng đồng
CREATE TABLE IF NOT EXISTS custom_map_likes (
  map_id    TEXT NOT NULL REFERENCES custom_maps(map_id) ON DELETE CASCADE,
  voter_key TEXT NOT NULL,                                     -- ví hoặc IP hash
  liked_at  INTEGER NOT NULL,
  PRIMARY KEY (map_id, voter_key)
);

-- ============================================================================
-- PHẦN MỞ RỘNG SOLANA SPOTLIGHT: RƯƠNG CS:GO, CHÌA KHÓA, VÒNG QUAY, KHO ĐỒ & CHỢ P2P
-- ============================================================================

-- 16. Kho Rương của người chơi (10 loại rương theo 5 bậc hiếm)
CREATE TABLE IF NOT EXISTS player_crates (
  player_id  TEXT NOT NULL,
  crate_id   TEXT NOT NULL,
  qty        INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, crate_id)
);

-- 17. Kho Chìa khóa theo bậc hiếm (mua bằng SOL hoặc nhận từ Nhiệm vụ)
CREATE TABLE IF NOT EXISTS player_keys (
  player_id  TEXT NOT NULL,
  rarity     TEXT NOT NULL,                                    -- common | uncommon | rare | epic | legendary
  qty        INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, rarity)
);

-- 18. Vé Vòng Quay May Mắn (rớt phân bổ trong các rương)
CREATE TABLE IF NOT EXISTS player_spin_tickets (
  player_id  TEXT PRIMARY KEY,
  qty        INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

-- 19. Kho 15 Vật phẩm độc quyền Solana (3D items & NFT — mỗi món 1 instance riêng, đều mint được lên Solana)
CREATE TABLE IF NOT EXISTS player_nft_items (
  instance_id  TEXT PRIMARY KEY,
  player_id    TEXT NOT NULL,
  item_id      TEXT NOT NULL,
  rarity       TEXT NOT NULL,
  mint_address TEXT,                                           -- Metaplex Core NFT address (khi đã mint on-chain)
  mint_tx_sig  TEXT,                                           -- Chữ ký giao dịch mint Solana
  equipped     INTEGER NOT NULL DEFAULT 0,
  listed_id    TEXT,                                           -- listing_id nếu đang rao bán / đấu giá trên Chợ
  acquired_via TEXT NOT NULL DEFAULT 'crate',                  -- crate | wheel | market | auction
  acquired_at  INTEGER NOT NULL,
  serial_no    INTEGER,
  max_supply   INTEGER,
  season_id    TEXT NOT NULL DEFAULT 'S1',
  origin       TEXT NOT NULL DEFAULT 'crate',                  -- crate | wheel | stream_drop | admin
  streamer_tag TEXT
);

CREATE INDEX IF NOT EXISTS idx_nft_items_owner ON player_nft_items(player_id, acquired_at DESC);
CREATE INDEX IF NOT EXISTS idx_nft_items_mint ON player_nft_items(mint_address) WHERE mint_address IS NOT NULL;

-- 22. Bộ đếm serial tuần tự theo (item_id, season_id)
CREATE TABLE IF NOT EXISTS item_serial_counters (
  item_id     TEXT NOT NULL,
  season_id   TEXT NOT NULL,
  last_serial INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (item_id, season_id)
);

-- 23. Nguồn gốc FIFO của Rương (phân biệt Stream Drop / streamer_tag khi mở rương)
CREATE TABLE IF NOT EXISTS player_crate_provenance (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id    TEXT NOT NULL,
  crate_id     TEXT NOT NULL,
  origin       TEXT NOT NULL DEFAULT 'crate',
  streamer_tag TEXT,
  created_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crate_prov_owner ON player_crate_provenance(player_id, crate_id, id ASC);

-- 24. Sự kiện Stream Drop 30s giới hạn slot
CREATE TABLE IF NOT EXISTS stream_drops (
  drop_id       TEXT PRIMARY KEY,
  match_id      TEXT NOT NULL,
  room_code     TEXT,
  crate_id      TEXT NOT NULL,
  rarity        TEXT NOT NULL,
  total_slots   INTEGER NOT NULL,
  claimed_count INTEGER NOT NULL DEFAULT 0,
  triggered_by  TEXT NOT NULL,
  streamer_tag  TEXT NOT NULL,
  expires_at    INTEGER NOT NULL,
  created_at    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stream_drops_expires ON stream_drops(expires_at DESC);

-- 25. Lịch sử claim Stream Drop (chống nhận trùng 1 người / 1 drop)
CREATE TABLE IF NOT EXISTS stream_drop_claims (
  drop_id    TEXT NOT NULL REFERENCES stream_drops(drop_id) ON DELETE CASCADE,
  player_id  TEXT NOT NULL,
  claimed_at INTEGER NOT NULL,
  PRIMARY KEY (drop_id, player_id)
);

-- 20. Chợ Giao dịch & Đấu giá P2P (Reselling Store — bắt buộc giá >= min_floor_lamports)
CREATE TABLE IF NOT EXISTS market_listings (
  listing_id            TEXT PRIMARY KEY,
  instance_id           TEXT NOT NULL,
  seller_id             TEXT NOT NULL,
  seller_wallet         TEXT NOT NULL,
  seller_name           TEXT NOT NULL DEFAULT 'Player',
  item_id               TEXT NOT NULL,
  rarity                TEXT NOT NULL,
  mint_address          TEXT,
  kind                  TEXT NOT NULL,                         -- fixed | auction
  price_lamports        INTEGER NOT NULL,                      -- Giá bán ngay hoặc giá khởi điểm
  min_floor_lamports    INTEGER NOT NULL,                      -- Giá sàn bắt buộc theo độ hiếm
  highest_bid_lamports  INTEGER NOT NULL DEFAULT 0,
  highest_bidder_id     TEXT,
  highest_bidder_wallet TEXT,
  highest_bidder_name   TEXT,
  bid_count             INTEGER NOT NULL DEFAULT 0,
  status                TEXT NOT NULL DEFAULT 'active',        -- active | sold | cancelled | expired
  ends_at               INTEGER,                               -- Unix ms (chỉ dùng cho auction)
  original_ends_at      INTEGER,                               -- Unix ms gốc khi mở đấu giá (trần Anti-Snipe +600s)
  tx_sig                TEXT,                                  -- Chữ ký giao dịch Solana on-chain
  settled_tx_sig        TEXT,                                  -- Chữ ký giao dịch đóng/chốt listing
  listing_pda           TEXT,                                  -- PDA Listing trên program bb_market
  created_at            INTEGER NOT NULL,
  settled_at            INTEGER
);

CREATE INDEX IF NOT EXISTS idx_market_active ON market_listings(status, rarity, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_market_active_instance ON market_listings(instance_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_market_listings_mint ON market_listings(mint_address) WHERE mint_address IS NOT NULL;

-- 21. Lịch sử đặt giá đấu giá P2P
CREATE TABLE IF NOT EXISTS market_bids (
  bid_id        INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id    TEXT NOT NULL REFERENCES market_listings(listing_id) ON DELETE CASCADE,
  bidder_id     TEXT NOT NULL,
  bidder_wallet TEXT NOT NULL,
  bidder_name   TEXT NOT NULL DEFAULT 'Player',
  bid_lamports  INTEGER NOT NULL,
  tx_sig        TEXT,
  created_at    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_market_bids_listing ON market_bids(listing_id, bid_lamports DESC);
CREATE INDEX IF NOT EXISTS idx_market_bids_tx ON market_bids(tx_sig) WHERE tx_sig IS NOT NULL;

-- 26. Lịch sử giao dịch Chợ Solana đã chốt (Mua ngay / Đấu giá / Offer)
CREATE TABLE IF NOT EXISTS market_trades (
  trade_id         TEXT PRIMARY KEY,
  item_id          TEXT NOT NULL,
  instance_id      TEXT NOT NULL,
  serial_no        INTEGER,
  seller_wallet    TEXT NOT NULL,
  buyer_wallet     TEXT NOT NULL,
  price_lamports   INTEGER NOT NULL,
  seller_net       INTEGER NOT NULL DEFAULT 0,
  platform_fee     INTEGER NOT NULL,
  affiliate_fee    INTEGER NOT NULL DEFAULT 0,
  affiliate_wallet TEXT,
  kind             TEXT NOT NULL DEFAULT 'fixed' CHECK(kind IN ('fixed','auction','offer')),
  tx_sig           TEXT,
  settled_at       INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_market_trades_item ON market_trades(item_id, settled_at DESC);
CREATE INDEX IF NOT EXISTS idx_market_trades_settled ON market_trades(settled_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_market_trades_tx ON market_trades(tx_sig) WHERE tx_sig IS NOT NULL;

-- 27. Offer trực tiếp cho vật phẩm (đang rao hoặc chưa rao)
CREATE TABLE IF NOT EXISTS market_offers (
  offer_id         TEXT PRIMARY KEY,
  instance_id      TEXT NOT NULL,
  item_id          TEXT NOT NULL,
  mint_address     TEXT,
  buyer_id         TEXT NOT NULL,
  buyer_wallet     TEXT NOT NULL,
  buyer_name       TEXT NOT NULL DEFAULT 'Player',
  seller_wallet    TEXT,
  price_lamports   INTEGER NOT NULL,
  affiliate_wallet TEXT,
  status           TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','accepted','cancelled','expired')),
  tx_sig           TEXT,
  settled_tx_sig   TEXT,
  offer_pda        TEXT,
  expires_at       INTEGER NOT NULL,
  created_at       INTEGER NOT NULL,
  settled_at       INTEGER
);

CREATE INDEX IF NOT EXISTS idx_market_offers_instance ON market_offers(instance_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_market_offers_buyer ON market_offers(buyer_wallet, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_market_offers_expires ON market_offers(status, expires_at);

-- 28. Con trỏ & trạng thái phục hồi Indexer sự kiện bb-market
CREATE TABLE IF NOT EXISTS market_indexer_state (
  program_id     TEXT PRIMARY KEY,
  last_signature TEXT,
  last_slot      INTEGER NOT NULL DEFAULT 0,
  updated_at     INTEGER NOT NULL
);

-- 30. Lịch sử chữ ký giao dịch bb-market đã index (chống phát lại txSig qua các vòng đời PDA)
CREATE TABLE IF NOT EXISTS market_indexed_txs (
  tx_sig     TEXT PRIMARY KEY,
  indexed_at INTEGER NOT NULL
);

-- 29. Lưu bền Top VIP Donors theo Creator qua các phòng chơi
CREATE TABLE IF NOT EXISTS session_donors (
  creator_wallet TEXT NOT NULL,
  donor_key      TEXT NOT NULL,
  donor_name     TEXT NOT NULL,
  platform       TEXT NOT NULL CHECK(platform IN ('tiktok','twitch','solana')),
  donor_wallet   TEXT,
  total_usd      REAL NOT NULL DEFAULT 0,
  updated_at     INTEGER NOT NULL,
  PRIMARY KEY (creator_wallet, donor_key)
);

CREATE INDEX IF NOT EXISTS idx_session_donors_top ON session_donors(creator_wallet, total_usd DESC, updated_at DESC);

-- Creator revenue. A direct on-chain payment is revenue, but never a second withdrawable credit.
CREATE TABLE IF NOT EXISTS creator_profiles (
  wallet TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  policy_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS referral_bindings (
  user_key TEXT PRIMARY KEY,
  creator_code TEXT NOT NULL REFERENCES creator_profiles(code),
  bound_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_referral_creator ON referral_bindings(creator_code, expires_at);
CREATE TABLE IF NOT EXISTS creator_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  creator_wallet TEXT NOT NULL REFERENCES creator_profiles(wallet),
  source TEXT NOT NULL CHECK(source IN ('donate','market_affiliate','key_affiliate','withdraw','withdraw_refund')),
  amount_lamports INTEGER NOT NULL,
  ref_id TEXT UNIQUE NOT NULL,
  settled_onchain INTEGER NOT NULL DEFAULT 0 CHECK(settled_onchain IN (0,1)),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_creator_ledger_wallet ON creator_ledger(creator_wallet, created_at DESC);
CREATE TABLE IF NOT EXISTS creator_withdrawals (
  id TEXT PRIMARY KEY,
  wallet TEXT NOT NULL REFERENCES creator_profiles(wallet),
  amount_lamports INTEGER NOT NULL CHECK(amount_lamports >= 10000000),
  status TEXT NOT NULL CHECK(status IN ('reserved','prepared','submitted','confirmed','failed')),
  signature TEXT UNIQUE,
  signed_tx TEXT,
  last_valid_block_height INTEGER,
  error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_creator_withdrawal_pending ON creator_withdrawals(status, created_at);

