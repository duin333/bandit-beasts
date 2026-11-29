# Task List: Bandit Beasts — Polyfork 11-Map Rebuild & Stream-to-Economy V1

Source plan: [tasks/plan.md](./plan.md)

> **Thứ tự checkpoint:** Kiểm tra dứt điểm checkpoint hiện tại trước khi chuyển checkpoint khác. Checkpoint B1 đã kiểm tra hoàn tất; dừng báo cáo theo yêu cầu mới nhất. Các phần B2/B3/B4 đã làm không đồng nghĩa các checkpoint đó đã đạt.

> **Phạm vi hiện tại:** Chốt Checkpoint B3 để chuẩn bị deploy. Người dùng đã duyệt bỏ lượt Twitch live khỏi điều kiện bàn giao ngày 29/11/2026. Checkpoint B4 do agent khác phụ trách.

> **Quy tắc giao diện bắt buộc (áp dụng cho mọi Task có UI/HUD/Overlay):** Khi đụng đến bất kỳ giao diện nào (`InventoryScreen`, `MarketScreen`, `CreatorPanel`, `overlay.html`/`overlay.ts`, HUD spectator/Stream Drop…), **PHẢI dùng pack GUI + HUD + Icons có sẵn trong `apps/web/assets-src/`** (và bản đã xuất tại `apps/web/public/assets/`), **KHÔNG tự design/vẽ mới khung GUI hay icon tay**.

---

## Track A: Polyfork 11-Map Rebuild & Exact Collider Pipeline

### Task A1.1: Polyfork Asset Loader & Exact AABB Measurement Pipeline
**Description:** Thêm hỗ trợ nạp model tĩnh từ `apps/web/public/assets/polyfork/` (tiền tố `pf/<kit>/<asset>`) trong `assets.ts` và viết script `scripts/measure-polyfork.mjs` tự động đọc bounding box thật `[w, h, d]` của mọi file `.glb` Polyfork để sinh `packages/shared/src/polyfork-bounds.ts`.
**Acceptance criteria:**
- [x] `loadMapModels` nạp mượt asset có tiền tố `pf/<kit>/<asset>` từ `/assets/polyfork/<kit>/<asset>.glb`.
- [x] `node scripts/measure-polyfork.mjs` quét toàn bộ `.glb` trong `apps/web/public/assets/polyfork/` và xuất `packages/shared/src/polyfork-bounds.ts` đúng kích thước mét thật.
- [x] Script báo lỗi rõ nếu có map tham chiếu tới asset `pf/...` không tồn tại trên đĩa.
**Verification:**
- [x] Build succeeds: `npm run typecheck`
- [x] Script runs: `node scripts/measure-polyfork.mjs`
**Dependencies:** None
**Files likely touched:**
- `scripts/measure-polyfork.mjs`
- `packages/shared/src/polyfork-bounds.ts`
- `apps/web/src/engine/assets.ts`
**Estimated scope:** Small (3 files)

### Task A1.2: Exact-Collider Map Helpers & Polyfork Night/Lighting Support
**Description:** Nâng cấp `mapkit.ts` với helper `pfSolid` / `pfDecor` tự động gắn collider `hidden: true` chính xác theo `polyfork-bounds.ts` (không đoán bằng regex), đồng thời tinh chỉnh ánh sáng & hỗ trợ đèn đêm (`has_night` emissive) trong `scene.ts` theo chuẩn Polyfork.
**Acceptance criteria:**
- [x] `pfSolid` sinh collider khớp `< 0.15m` với kích thước thật của asset Polyfork (kể cả khi xoay `ry` bội `π/2`).
- [x] `pfDecor` không bao giờ sinh collider vô hình.
- [x] Khi bật chế độ `night: true`, vật liệu cửa sổ/đèn của Polyfork sáng ấm tự nhiên, không bị xỉn màu.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** Task A1.1
**Files likely touched:**
- `packages/shared/src/mapkit.ts`
- `apps/web/src/engine/scene.ts`
**Estimated scope:** Small (2 files)

### Checkpoint A1: Polyfork Foundation
- [x] `npm run typecheck` và `npm --workspace=@bb/web run build` pass.
- [x] Nạp thử ít nhất 1 asset Polyfork vào cảnh, xác nhận kích thước mét thật và collider khớp 1:1.

---

### Task A2.1: Rebuild `moon_base` & `sky_bank` bằng Polyfork
**Description:** Tải các asset cần thiết từ `space-base-kit-cf65de` và `chrome-arcology-transit-kit-87a0e1` (+ `spaceship-wars-kit-234642`), thiết kế lại bố cục đối xứng 4 góc cho `moon_base` (giữ trọng lực `0.55g` & bệ phóng) và `sky_bank` (giữ đảo bay, cầu cần gạt & ống gió).
**Acceptance criteria:**
- [x] 100% vật thể trên `moon_base` và `sky_bank` dùng asset Polyfork, 0 hộp đỏ fallback, 0 model lơ lửng, 0 tường vô hình.
- [x] Các bệ nhảy, cầu cần gạt và ống gió giữ nguyên gameplay ổn định; A* sweepers chạy vòng vèo không đâm vật cản.
**Verification:**
- [x] Script runs: `node scripts/measure-polyfork.mjs`
- [x] Build succeeds: `npm run typecheck`
- [x] Manual review: Người dùng chấp thuận tại Checkpoint A2 ngày 28/11/2026.
**Dependencies:** Task A1.2
**Files likely touched:**
- `apps/web/public/assets/polyfork/space-base-kit-cf65de/*`
- `apps/web/public/assets/polyfork/chrome-arcology-transit-kit-87a0e1/*`
- `packages/shared/src/maps/moon.ts`
- `packages/shared/src/maps/sky.ts`
**Estimated scope:** Medium (4+ asset files, 2 map files)

### Task A2.2: Rebuild `harbor_sunset` & `pirate_isle` bằng Polyfork
**Description:** Tải asset từ `coast-and-boardwalk-d883fd`, `warehouse-and-logistics-activity-f7e79d` và `pirate-cove-2ebea4`, rebuild lại `harbor_sunset` và `pirate_isle` với mặt sàn sạch, lối đi rộng rãi và collider chuẩn xác.
**Acceptance criteria:**
- [x] `harbor_sunset` và `pirate_isle` dùng 100% Polyfork assets, giữ đúng đối xứng 4v4 & Duo 4×2.
- [x] Không có vật thể cản đường spawn/két; mọi vật cản lớn đều chặn đúng mép model.
**Verification:**
- [x] Script runs: `node scripts/measure-polyfork.mjs`
- [x] Build succeeds: `npm run typecheck`
- [x] Manual review: Người dùng chấp thuận tại Checkpoint A2 ngày 28/11/2026.
**Dependencies:** Task A1.2
**Files likely touched:**
- `apps/web/public/assets/polyfork/coast-and-boardwalk-d883fd/*`
- `apps/web/public/assets/polyfork/pirate-cove-2ebea4/*`
- `packages/shared/src/maps/harbor.ts`
- `packages/shared/src/maps/pirate.ts`
**Estimated scope:** Medium

### Task A2.3: Density, Return-Lane Chokepoints & Model Scale Polish (First 4 Maps)
**Description:** Bổ sung mật độ vật cản chiến thuật trên đường ôm Kho Báu từ tâm về 4 két base (chicanes/L-cover so le ở `18–24m`, `28–34m`, `36–40m`, vẫn chừa lối `4.5–6.5m` và thông suốt vòng bán/spawn) và nâng uniform scale (`s: 1.4..2.0`) cho toàn bộ các model bị nhỏ (`barrel`, `cargo-crate`, `boulder`, `palisade-fence`, `ibc-tote`, `pallet`, `barrier`, `crystal-cluster`, `deck-cannon`, `lobster-pot`...) trên cả 4 map đầu (`moon_base`, `sky_bank`, `harbor_sunset`, `pirate_isle`), rồi render lại 4 ảnh thumbnail.
**Acceptance criteria:**
- [x] Trên cả 4 map (`moon_base`, `sky_bank`, `harbor_sunset`, `pirate_isle`), mỗi đường từ tâm về két có tối thiểu 2–3 lớp vật cản so le để phục kích/lách tránh; các hành lang cánh (`±x`/`±z`) có cụm cover tầm trung.
- [x] Không còn vật cản cover nào thấp hơn `1.5m` (mọi model nhỏ được nâng uniform scale `1.4..2.0` hoặc ghép cụm lớn, collider vẫn khớp 1:1 qua `pfSolid`).
- [x] `node scripts/measure-polyfork.mjs`, `npm run typecheck`, `npm --workspace=@bb/web run build`, `polyfork.test.ts` và `stress.test.ts` pass; 4 thumbnail được cập nhật lại.
**Verification:**
- [x] Tests pass: `node --import tsx apps/server/test/polyfork.test.ts; if ($LASTEXITCODE -eq 0) { node --import tsx apps/server/test/stress.test.ts }`
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
- [x] Manual review: Người dùng xác nhận "duyệt A2" ngày 28/11/2026.
**Dependencies:** Task A2.1, Task A2.2
**Files likely touched:**
- `packages/shared/src/maps/moon.ts`
- `packages/shared/src/maps/sky.ts`
- `packages/shared/src/maps/harbor.ts`
- `packages/shared/src/maps/pirate.ts`
- `apps/web/public/assets/map-thumbs/{moon_base,sky_bank,harbor_sunset,pirate_isle}.jpg`
**Estimated scope:** Medium (4 map files + 4 thumbnails)

### Checkpoint A2: First 4 Polyfork Maps
- [x] Task A2.3 hoàn tất, `npm run typecheck`, `npm --workspace=@bb/web run build`, `polyfork.test.ts` & `stress.test.ts` pass.
- [x] Kiểm tra lại 28/11/2026: render 4 map cả ngày/đêm, 0 missing model; sửa ô gộp mesh quanh tâm để Sky đêm giảm từ 181 xuống 127 draw calls. [Ảnh & báo cáo duyệt](../docs/reviews/checkpoint-a2/index.html).
- [x] Bộ `npm test` tổng pass sau khi sửa 6 nhóm test lỗi: 37/37 nhóm, 0 retry, exit 0. Typecheck và build web pass. [Log kiểm tra 28/11](../docs/reviews/checkpoint-a2/test-output.log). A2 đã được người dùng duyệt ngày 28/11/2026.
- [x] Người dùng xác nhận "duyệt A2" ngày 28/11/2026 cho 4 map (`moon_base`, `sky_bank`, `harbor_sunset`, `pirate_isle`); được tiếp tục 7 map còn lại.

---

### Task A3.1: Rebuild `factory` & `rail_yard` bằng Polyfork
**Description:** Tải asset từ `warehouse-and-logistics-activity-f7e79d`, `construction-site-9e40b0` và `countryside-railway-9b4c57`, rebuild `factory` (giữ hệ thống băng chuyền đúng hướng mũi tên) và `rail_yard` (giữ tuyến tàu & lối vượt).
**Acceptance criteria:**
- [x] Băng chuyền trên `factory` thẳng hàng, không cắt vào vật cản; mũi tên khớp đúng chiều đẩy.
- [x] `rail_yard` dùng đoàn tàu & nhà ga Polyfork chuẩn kích thước, collider khớp 1:1.
**Verification:**
- [x] Script runs: `node scripts/measure-polyfork.mjs`
- [x] Build succeeds: `npm run typecheck`
**Dependencies:** Checkpoint A2
**Files likely touched:**
- `packages/shared/src/maps/factory.ts`
- `packages/shared/src/maps/rail.ts`
**Estimated scope:** Medium

### Task A3.2: Rebuild `fairy_town` & `suburb` bằng Polyfork
**Description:** Tải asset từ `medieval-village-kit-ca0b43`, `japanese-suburban-city-street-baa482` và `racing-cars-kit-660d53`, rebuild `fairy_town` và `suburb`.
**Acceptance criteria:**
- [x] Nhà cửa, cối xay gió, xe cộ và hàng rào trên `fairy_town` & `suburb` dùng Polyfork 100%, không bị xuyên qua hay kẹt góc.
**Verification:**
- [x] Script runs: `node scripts/measure-polyfork.mjs`
- [x] Build succeeds: `npm run typecheck`
**Dependencies:** Checkpoint A2
**Files likely touched:**
- `packages/shared/src/maps/fairy.ts`
- `packages/shared/src/maps/suburb.ts`
**Estimated scope:** Medium

### Checkpoint A3: Next 4 Polyfork Maps
- [x] `npm run typecheck` và `npm --workspace=@bb/web run build` pass.
- [x] Kiểm tra 4 map (`factory`, `rail_yard`, `fairy_town`, `suburb`).

---

### Task A4.1: Rebuild `wild_forest`, `toy_room` & `foam_range` bằng Polyfork
**Description:** Tải asset từ `nature-forest-kit-f29d6a`, `campground-lake-ad32b0`, `this-is-a-whimsical-dd1bde`, `stadium-5db167` và `skatepark-0922a9`, rebuild 3 map cuối cùng (giữ nguyên sân súng xốp & chỗ nấp đối xứng của `foam_range`).
**Acceptance criteria:**
- [x] Cả 3 map dùng 100% Polyfork, 0 model thiếu, 0 tường vô hình.
- [x] `foam_range` giữ nguyên trải nghiệm bắn súng xốp với cover tầm thấp/cao rõ ràng.
**Verification:**
- [x] Script runs: `node scripts/measure-polyfork.mjs`
- [x] Build succeeds: `npm run typecheck`
**Dependencies:** Checkpoint A3
**Files likely touched:**
- `packages/shared/src/maps/forest.ts`
- `packages/shared/src/maps/toy.ts`
- `packages/shared/src/maps/foam.ts`
**Estimated scope:** Medium

### Task A4.2: Full 11-Map Collision Audit & Cleanup
**Description:** Chạy kiểm tra tự động toàn bộ 11 map (không còn tham chiếu prop cũ lỗi, mọi collider khớp `polyfork-bounds.ts`, A* sweepers có đường đi hợp lệ trên mọi seed), dọn bỏ `colliders.ts` patch cũ dư thừa.
**Acceptance criteria:**
- [x] 11/11 map vượt qua kiểm tra missing-asset, floating-object, và A* sweeper path.
- [x] Draw calls mỗi map `<= 180`, build web sạch.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** Task A4.1
**Files likely touched:**
- `packages/shared/src/maps/colliders.ts`
- `packages/shared/src/mapkit.ts`
**Estimated scope:** Small (2 files)

### Checkpoint A4: Polyfork 11-Map Rebuild Complete
- [x] Cả 11 map đã dùng Polyfork đồng nhất, không lỗi va chạm.
- [x] Kiểm tra 29/11/2026: `npm test` 40/40 nhóm pass, 0 retry; typecheck và build web pass. Bot nhặt/bán Kho Báu trên cả 7 map mới, không ghi nhận tự rơi trong lượt mô phỏng. [Báo cáo & log](../docs/reviews/track-a/report.json).
- [x] Đã chạy benchmark GPU thật RTX 3050 6GB/D3D11: 22 lượt (11 map ngày/đêm), 1080p, medium, tắt dynamic resolution và motion blur, 8 nhân vật; mỗi lượt warmup 10s + đo 30s. FPS trung bình 74.3–75.0, p99 tối đa 16ms, draw calls tối đa 162. [Dữ liệu & lệnh tái lập](../docs/reviews/track-a/gpu-benchmark.json).
- [ ] Mục tiêu FPS ổn định liên tục: còn 16 khung hình >33ms trên 49,362 khung hình, lớn nhất 283ms; cần kiểm tra nguyên nhân khựng trước khi xác nhận đạt hoàn toàn. Benchmark này dùng camera spectator follow, chưa đại diện toàn bộ trận hay mọi máy.
- [x] Người dùng xác nhận "duyệt A4" ngày 29/11/2026; được tiếp tục Track B. [Gallery 11 map ngày/đêm](../docs/reviews/track-a/index.html).

---

## Track B: Stream-to-Economy Ecosystem (Spec V1)

### Task B1.1: Serial Scarcity (Epic/Legendary/NFT) & Provenance Metadata (`item-utility-drops`)
**Description:** Mở rộng bảng `owned_items` trong SQLite với `serial_no`, `max_supply` (chỉ giới hạn cho `epic = 250`, `legendary = 100`, `nft = 50`), `season_id`, `origin`, `streamer_tag` và cập nhật giao diện thẻ Kho đồ hiển thị `#serial/max` & nguồn gốc.
**Acceptance criteria:**
- [x] Mở rương / quay thưởng tự động cấp `serial_no` tuần tự atomic (không trùng khi gọi đồng thời).
- [x] Đồ `epic`/`legendary`/`nft` tôn trọng `max_supply`; đồ `common`/`uncommon`/`rare` không giới hạn nhưng vẫn có `serial_no`.
- [x] UI Kho đồ & Chợ hiển thị serial/max/season; Chrome thật + server cô lập + SIWS thật đã xác minh `Serial #001/50 · S1` của NFT Huyền thoại (trần NFT 50 ưu tiên trần rarity 100), cùng serial khi niêm yết. Dùng frame GUI pack có sẵn. [Ảnh & báo cáo](../docs/reviews/b1/browser/serial-report.json). Chỉ xác minh UI niêm yết, chưa chứng minh thanh toán marketplace on-chain.
**Verification:**
- [x] Unit test atomic serial allocation + `npm run typecheck`
**Dependencies:** None (có thể chạy song song hoặc sau Track A)
**Files likely touched:**
- `packages/shared/src/loot.ts`
- `apps/server/src/data/lootstore.ts`
- `apps/web/src/ui/screens/InventoryScreen.ts`
**Estimated scope:** Medium (3 files)

### Task B1.2: 3D Equipped Loot Sockets on In-Match Animals (`item-utility-drops`)
**Description:** Thêm `equippedItem` vào `RosterEntry` & `PlayerSnap` (xác minh quyền sở hữu từ `lootstore.ts` phía server), dựng socket 3D (`head`, `back`, `orbit`, `hand`) trên `AnimalView` để mọi người chơi trong trận và Cửa hàng đều thấy món đồ đang trang bị.
**Acceptance criteria:**
- [x] 150 món × cat/rabbit/bear/elephant × Cửa hàng/trận thật = 1.200 tổ hợp pass, đúng socket/model thật; đã sửa head clipping và NFT texture blank. [Bằng chứng](../docs/reviews/b1/browser/socket-report.json).
- [x] Mọi người chơi & khán giả trong phòng đều thấy vật phẩm của nhau (đồng bộ qua `roster`).
- [x] Không cộng chỉ số gameplay (thuần cosmetic).
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
- [x] Duyệt 40 ảnh cho bốn nhóm socket và NFT, bốn loài, Cửa hàng/trận thật; 130 GLB + 20 NFT thumbnail hoàn tất, 160 NFT GPU readback có ảnh nhiều màu. [Gallery](../docs/reviews/b1/browser/index.html).
**Dependencies:** Task B1.1
**Files likely touched:**
- `packages/shared/src/protocol.ts`
- `apps/server/src/index.ts`
- `apps/server/src/game/match.ts`
- `apps/web/src/engine/scene-kit.ts`
- `apps/web/src/engine/scene.ts`
**Estimated scope:** Medium (5 files)

### Task B1.3: Stream Drop Crate (Hype 100% / Big Donate Atomic Claim) (`item-utility-drops`)
**Description:** Thêm bảng `stream_drops` & `stream_drop_claims`, tự động phát `StreamDropEvent` (giới hạn `totalSlots`, hết hạn sau 30s) khi Hype đạt 100% hoặc có donate lớn, cho phép khán giả bấm nhận ngay (lưu theo `fid` và tự gộp vào ví Solana khi kết nối).
**Acceptance criteria:**
- [x] Đạt Hype 100% → toàn bộ khán giả & OBS Overlay nhận thông báo Stream Drop trong `< 500ms`. Kiểm tra lại server cục bộ thật ngày 29/11/2026: 5/5 khán giả 22ms, banner OBS 64ms; [báo cáo](../docs/reviews/b1/drop-e2e-report.json).
- [x] Người chơi claim nhận đúng rương có gắn `origin: "stream_drop"` và `streamer_tag`; vượt slot trả `DROP_EXHAUSTED`, claim lại trả `ALREADY_CLAIMED`.
**Verification:**
- [x] Unit test slot limit & idempotency + `npm run typecheck`
- [x] Browser OBS: số suất, đếm ngược, hết giờ/hết suất, text an toàn; link claim thật cấp rương vào kho, `ALREADY_CLAIMED` và `DROP_EXHAUSTED` qua WS. `node scripts/verify-overlay-drop.mjs`; `node --import tsx scripts/verify-b1-drop.mts`.
**Dependencies:** Task B1.1
**Files likely touched:**
- `packages/shared/src/protocol.ts`
- `apps/server/src/data/lootstore.ts`
- `apps/server/src/game/match.ts`
- `apps/web/src/ui/hud/spectator.ts`
**Estimated scope:** Medium (4 files)

### Checkpoint B1: `item-utility-drops` Complete
- [x] Vật phẩm 3D, Serial Mùa 1 và Stream Drop end-to-end đã kiểm tra hoàn tất: unit B1, typecheck/build và browser audit đều pass. [Báo cáo Checkpoint B1](../docs/reviews/b1/README.md).
- Dừng tại Checkpoint B1 và báo cáo theo yêu cầu mới nhất; không tiếp tục checkpoint khác hoặc shutdown trong bước này.

---

### Task B2.1: Anchor Smart Contract `programs/bb-market` — Fixed Price & 3.5% Fee Split (`resell-economy`)
**Description:** Khởi tạo workspace Anchor (`programs/bb-market/`), viết các instruction `init_config`, `list_item`, `cancel_listing`, `buy_now` sử dụng PDA SOL Vault và tách phí cố định **3.5% (`350 bps`)** (1.75% Streamer Affiliate + 1.75% Treasury nếu có Affiliate; người bán luôn giữ 96.5%).
**Acceptance criteria:**
- [x] `anchor build` và `anchor test` pass cho `list_item`, `buy_now` (có và không có Affiliate), `cancel_listing`.
- [x] Tổng lamport chia ra khớp tuyệt đối `sellerNet + platformFee + affiliateFee === grossLamports`.
**Verification:**
- [x] Tests pass: `anchor test` + `market-fees.test.ts` + `market-codec.test.ts`
**Dependencies:** Task B1.1
**Files likely touched:**
- `programs/bb-market/Cargo.toml`
- `programs/bb-market/src/lib.rs`
- `programs/bb-market/tests/bb-market.ts`
**Estimated scope:** Medium (3 files)

### Task B2.2: Anchor Smart Contract — On-Chain Escrow Auctions (Anti-Snipe) & Direct Offers (`resell-economy`)
**Description:** Bổ sung instruction `place_bid` (ký quỹ SOL vào PDA Vault, tự hoàn 100% SOL cho bidder cũ ngay trong cùng tx, tự gia hạn +60s nếu bid trong 60s cuối tối đa +600s), `settle_auction`, và `make_offer` / `accept_offer` / `cancel_offer`.
**Acceptance criteria:**
- [x] Bidder mới trả cao hơn `>= 5%` tự động hoàn tiền cho bidder cũ trong 1 transaction.
- [x] Anti-Snipe gia hạn đúng `+60s` và không vượt `+600s`.
- [x] Self-bidding bị chặn ở mức smart contract (`ConstraintViolated`).
**Verification:**
- [x] Tests pass: `anchor test` + `market-codec.test.ts` + `marketstore.test.ts`
**Dependencies:** Task B2.1
**Files likely touched:**
- `programs/bb-market/src/lib.rs`
- `programs/bb-market/tests/bb-market.ts`
**Estimated scope:** Small (2 files)

### Task B2.3: Devnet Deploy, Server Indexer (`marketstore.ts`) & Market UI v2 (`resell-economy`)
**Description:** Deploy `bb-market` lên Solana Devnet, xây dựng `apps/server/src/data/marketstore.ts` đồng bộ sự kiện on-chain vào bảng `market_trades` (tính Floor Price, Last Sale, lịch sử 20 giao dịch), và nâng cấp `MarketScreen.ts` (ký trực tiếp Anchor tx qua Phantom/Solflare, lọc Rarity/Crate/Serial, biểu đồ sparkline SVG, tab Offers & đồng hồ Anti-Snipe).
**Acceptance criteria:**
- [x] Người dùng thực hiện Mua ngay, Đặt giá Đấu giá, Gửi/Chấp nhận Offer thật trên Solana Devnet (`wallet.ts` Anchor tx builders + `MarketScreen.ts` v2 + `main.ts` WS wiring).
- [x] Trang Chợ hiển thị đúng Floor Price, Last Sale và lịch sử giao dịch (sparkline SVG + 20 giao dịch gần nhất + lọc `#serial` + đồng hồ Anti-Snipe) cho từng vật phẩm.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
- [x] M1/M2 Devnet deploy & Server Indexer verified: `bb-market` đã deploy lên Solana Devnet (`6bfuqxsYX7Vgg3TAc91PE5TDcAEvnes3kviQiGryqBB6`, slot `527451524`) & init `MarketConfig` (`BPiuMBB4y8XCyepapPSvCBcpi9w5DtJuykrz3nW6D1FH`), `@bb/shared` event decoders/protocol hoàn tất, `apps/server/src/storage/marketstore.ts` + `apps/server/src/chain/market.ts` + WS handlers & `marketstore.test.ts` pass.
- [x] Manual check: `market-fees.test.ts`, `market-codec.test.ts`, `marketstore.test.ts` pass 3/3; `bb-market` đã deploy + `init_config` trên Solana Devnet.
**Dependencies:** Task B2.2
**Files likely touched:**
- `packages/shared/src/loot.ts`
- `apps/server/src/data/marketstore.ts`
- `apps/web/src/services/solana.ts`
- `apps/web/src/ui/screens/MarketScreen.ts`
**Estimated scope:** Medium (4 files)

### Checkpoint B2: `resell-economy` Complete
- [x] Anchor Program chạy ổn định trên Devnet, phí 3.5% chia chính xác, UI Chợ v2 hoàn chỉnh.

---

### Task B3.1: Chaos Director Queue & Dev Simulator (`stream-interact`)
**Description:** Tạo `packages/shared/src/stream.ts` và `apps/server/src/stream/director.ts` chuẩn hóa mọi sự kiện stream về `StreamTriggerEvent`, hỗ trợ gom batch quà nhỏ, cooldown `18s`, giới hạn hàng đợi `12`, Safe Mode `30s` cuối và lệnh `streamTestTrigger` cho Host/Admin test không cần lên sóng.
**Acceptance criteria:**
- [x] Trên nhánh B3, RTX 3050 ở 1080p xử lý 50 quà trong 4,41 giây thành 9 batch. FPS 75,00 so với baseline 74,38, p99 13,6 ms, khung chậm nhất trong lượt quà 14,2 ms. [Số đo](../docs/reviews/track-b/stream-gpu.json).
- [x] Cooldown 18s và Safe Mode 30s cuối hoạt động chính xác. Hype đầy nhường ưu tiên cho sự kiện đang chờ và dùng cùng cooldown với Director. Test SOL đã xác minh Safe Mode và chỉ gửi một thông báo xác nhận cho mỗi giao dịch.
**Verification:**
- [x] Unit test `director.ts` + `npm run typecheck`. Đã kiểm tra batch 50 quà, cooldown, Safe Mode, cap, replay, conflict, lỗi callback; chưa coi đây là benchmark FPS/live thật.
**Dependencies:** Task B1.3
**Files likely touched:**
- `packages/shared/src/stream.ts`
- `apps/server/src/stream/types.ts`
- `apps/server/src/stream/director.ts`
- `apps/server/src/game/match.ts`
**Estimated scope:** Medium (4 files)

### Task B3.2: TikTok Live Adapter (`tiktok-live-connector`) (`stream-interact`)
**Description:** Tích hợp `tiktok-live-connector` trong `apps/server/src/stream/tiktok.ts` cho phép Host nhập `@username` để lắng nghe Gift, Like burst (mỗi 100 tim = +5 Hype), Follow và Comment `!vote 1/2/3`, đẩy thẳng vào `Chaos Director Queue`.
**Acceptance criteria:**
- [x] `@huyntrang140806` kết nối trong 2,41 giây. Gift thật phát hiệu ứng sau 12 ms kể từ khi vào hàng đợi. Hủy phòng đóng socket của SDK. [Đo trong trận](../docs/reviews/track-b/tiktok-live-room-huyntrang140806.json).
- [x] Lỗi mạng TikTok được cô lập: adapter lifecycle/cancellation và server thật vẫn gửi snapshot khi kết nối lỗi; UI hiển thị trạng thái lỗi.
**Verification:**
- [x] Build succeeds: `npm run typecheck`
- [x] Manual check: `@wonrtoys` kết nối trong 3,83 giây. Adapter đọc 2 gói Gift, 46 gói Like và 60 bình luận, chuẩn hóa 1 Gift và 6 đợt tăng Hype. [Log live](../docs/reviews/track-b/tiktok-live-verified.log).
**Dependencies:** Task B3.1
**Files likely touched:**
- `apps/server/package.json`
- `apps/server/src/stream/tiktok.ts`
- `apps/server/src/index.ts`
**Estimated scope:** Small (3 files)

### Task B3.3: Twitch EventSub / IRC Chat Adapter (`stream-interact`)
**Description:** Xây dựng `apps/server/src/stream/twitch.ts` lắng nghe Bits (Cheer), Channel Points Redemption, Sub/Gifted Sub và Chat `!vote`, chuẩn hóa về `StreamTriggerEvent` đưa vào `Chaos Director Queue`.
**Acceptance criteria:**
- [x] EventSub fixture cục bộ đưa Bits, Channel Points, Sub, Gifted Sub và `!vote` vào trận trong `< 1.5s` khi hàng đợi sẵn sàng. Lượt đo Twitch live được hoãn theo quyết định bàn giao.
- [x] Token/secret đọc từ env, không xuất qua S2C; test local HTTP/WebSocket xác minh OAuth, sáu subscription, reconnect, đóng phòng và race connect/connect/disconnect. Cùng host chuyển trận giữ socket/queue; đổi host thu hồi kết nối.
**Verification:**
- [x] Build succeeds: `npm run typecheck`; feature 14: 5/5 pass với provider fixture, chưa chứng minh Bits/Sub live thật. [Báo cáo](../docs/reviews/track-b/twitch-e2e.json).
**Dependencies:** Task B3.1
**Files likely touched:**
- `apps/server/src/stream/twitch.ts`
- `apps/server/src/index.ts`
**Estimated scope:** Small (2 files)

### Task B3.4: OBS Overlay v2 (Queue, TTS, QR Web-Remote & Stream Drop Banner) (`stream-interact`)
**Description:** Nâng cấp `apps/web/overlay.html` và `apps/web/src/overlay.ts` hiển thị thanh Hype, hàng đợi Chaos Queue, Alert 3D + giọng đọc **TTS (Web Speech API)** đã lọc XSS/độ dài, mã **QR Web-Remote**, và Banner đếm ngược 30s khi có **Stream Drop**.
**Acceptance criteria:**
- [x] OBS 33 trên Windows hiển thị nền trong suốt và phát TTS qua âm thanh mặc định của Windows. Đo riêng tiến trình OBS cho đỉnh 0,663 khi đọc và 0 khi tắt tiếng. Cấu hình dùng Desktop Audio cho thiết bị đầu ra, với **Control audio via OBS** bỏ chọn ở Browser Source. [Kết quả](../docs/reviews/track-b/browser/obs-windows-audio-report.json).
- [x] Tin nhắn viewer dùng textContent/escape; browser kiểm tra XSS, link an toàn, cap bốn card, backlog TTS, mute, callback speech cũ và ngưỡng Alert.
**Verification:**
- [x] Build succeeds: `npm --workspace=@bb/web run build`
- [x] OBS 33.0.0 nhận Alert 3D và Drop từ `streamTestTrigger` trong trận local. Web Speech báo bắt đầu và kết thúc câu đọc, công tắc tắt tiếng hoạt động. [Báo cáo](../docs/reviews/track-b/browser/obs-browser-source-report.json).
**Dependencies:** Task B3.1
**Files likely touched:**
- `apps/web/overlay.html`
- `apps/web/src/overlay.ts`
**Estimated scope:** Small (2 files)

### Checkpoint B3: `stream-interact` Complete
- [x] TikTok Live, OBS Overlay v2 và Chaos Director đã kiểm thực tế. Twitch EventSub đã kiểm kết nối thật và kiểm hiệu ứng bằng fixture. [Báo cáo bàn giao](../docs/reviews/track-b/B3-verification.md).

---

### Task B4.1: Creator Profiles, Affiliate `?ref=CODE` & Ledger (`creator-revenue`)
**Description:** Tạo `apps/server/src/data/creatorstore.ts` quản lý `creator_profiles`, `referral_bindings` (30 ngày), `creator_ledger` (idempotency theo `ref_id`, chặn self-referral), và cập nhật `main.ts` tự đọc `?ref=CODE` lưu `localStorage`.
**Acceptance criteria:**
- [x] Người xem mở link `?ref=CODE` → tự gắn mã giới thiệu 30 ngày; mua chìa/giao dịch Chợ tự động ghi nhận hoa hồng `1.75%`.
- [x] Self-referral (`buyer === creator`) luôn có `affiliateFee = 0`.
**Verification:**
- [x] Unit test `creatorstore.ts`, `creator-ws.test.ts`, `marketstore.test.ts` + `npm run typecheck` pass.
**Dependencies:** Task B2.3, Task B3.1
**Files likely touched:**
- `packages/shared/src/protocol.ts`
- `apps/server/src/data/creatorstore.ts`
- `apps/server/src/index.ts`
- `apps/web/src/main.ts`
**Estimated scope:** Medium (4 files)

### Task B4.2: Automated SOL Withdraw & Payout Safety (`creator-revenue`)
**Description:** Triển khai `apps/server/src/chain/payout.ts` và handler `creatorWithdraw` cho phép Streamer (đã SIWS) rút số dư doanh thu tự động về ví Solana, khóa số dư trong SQLite `IMMEDIATE` transaction trước khi gửi tx on-chain.
**Acceptance criteria:**
- [x] Rút `>= 0.01 SOL` chuyển thành công về ví Streamer và trả về link Solana Explorer (`apps/server/src/chain/payout.ts` + `creatorWithdraw` WS handler).
- [x] Gửi 2 request rút song song không bao giờ rút quá `balanceLamports` hoặc gửi trùng tx (đã xác minh concurrency + pre-send refund + RPC timeout reserve).
**Verification:**
- [x] Unit test concurrency (`apps/server/test/payout-concurrency.test.ts`) + `npm run typecheck` pass.
**Dependencies:** Task B4.1
**Files likely touched:**
- `apps/server/src/chain/payout.ts`
- `apps/server/src/index.ts`
**Estimated scope:** Small (2 files)

### Task B4.3: Streamer Control Panel & VIP Donor Badges (`creator-revenue`)
**Description:** Dựng `apps/web/src/ui/screens/CreatorPanel.ts` (kết nối TikTok/Twitch, bật/tắt từng sự kiện, Safe Mode, copy link `?ref=` & link OBS, xem doanh thu & bấm rút SOL), đồng thời hiển thị **Top 3 VIP Donors** trên OBS Overlay và gắn huy hiệu VIP cạnh tên trong trận.
**Acceptance criteria:**
- [x] Streamer thay đổi `StreamerPolicy` (tắt sự kiện / bật Safe Mode / tắt TTS) → áp dụng ngay trong `< 300ms` (xác minh trong `creator-ws.test.ts`).
- [x] Nút **Rút SOL** và link Solana Explorer tích hợp trên `CreatorPanel.ts` (dùng pack Kenney `icon("wallet")`); không chạm `overlay.html`/`overlay.ts`/`match.ts` để giữ nguyên phần Checkpoint 3.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** Task B3.4, Task B4.2
**Files likely touched:**
- `apps/web/src/ui/screens/CreatorPanel.ts`
- `apps/web/src/overlay.ts`
- `apps/web/src/engine/scene-kit.ts`
**Estimated scope:** Medium (3 files)

### Checkpoint B4: Full V1 Release Ready
- [x] Toàn bộ 11 map Polyfork + các module Spec V1 (`item-utility-drops`, `resell-economy`, `creator-revenue`) đều pass test, typecheck và production build.
- [x] Sẵn sàng review tổng thể & chạy thử livestream thực tế.
