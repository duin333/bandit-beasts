# Implementation Plan: Bandit Beasts — Polyfork 11-Map Rebuild & Stream-to-Economy V1

**Source Specs:**
- [spec/SPEC-polyfork-maps.md](../spec/SPEC-polyfork-maps.md)
- [spec/capability-map.md](../spec/capability-map.md)
- [spec/SPEC-resell-economy.md](../spec/SPEC-resell-economy.md)
- [spec/SPEC-stream-interact.md](../spec/SPEC-stream-interact.md)
- [spec/SPEC-creator-revenue.md](../spec/SPEC-creator-revenue.md)

**Task List Target:** [tasks/todo.md](./todo.md)

## Overview
Kế hoạch chia thành **2 Trục (Tracks)** theo đúng đồ thị phụ thuộc để mỗi giai đoạn đều build sạch, chạy thử được ngay và kiểm soát rủi ro sớm:
1. **Track A — Polyfork 11-Map Rebuild & Exact Collider Pipeline:** Dựng hạ tầng nạp asset Polyfork + script đo AABB thật (`polyfork-bounds.ts`) trước, sau đó rebuild lần lượt 11 map theo 3 nhóm (4 + 4 + 3 map) để vừa sửa dứt điểm lỗi va chạm/tường vô hình, vừa nâng tầm thẩm mỹ 3D đồng nhất.
2. **Track B — Stream-to-Economy Ecosystem (Spec V1):** Triển khai lần lượt 4 module đã duyệt: `item-utility-drops` → song song `resell-economy` (Anchor Smart Contract 3.5% fee + On-chain Escrow/Auction) & `stream-interact` (`tiktok-live-connector` + Twitch + Chaos Director + OBS v2) → `creator-revenue` (Affiliate `?ref=CODE`, VIP Donors, Control Panel, Auto SOL Withdraw).

## Architecture Decisions
- **Điểm dừng mới nhất (29/11/2026):** Người dùng yêu cầu hoàn tất Checkpoint B1 rồi dừng báo cáo. Kiểm tra dứt điểm toàn bộ B1.2/B1 trước; không tiếp tục B2/B3/B4 sau đó. Bài validator B2 đã khởi chạy chỉ thu kết quả/dọn tiến trình, không đồng nghĩa Checkpoint B2 đã đạt.
- **Strict UI Asset Rule (GUI + HUD + Icons):** Mọi thay đổi hoặc màn hình giao diện mới (`InventoryScreen.ts`, `MarketScreen.ts` v2, `CreatorPanel.ts`, `overlay.ts` / OBS Overlay v2, HUD spectator/Stream Drop…) **BẮT BUỘC sử dụng pack GUI + HUD + Icons có sẵn trong `apps/web/assets-src/`** (và asset đã xuất sang `apps/web/public/assets/` / helper `icon()` sẵn có) — **KHÔNG tự thiết kế/vẽ mới icon SVG hay khung/nút GUI tay** để giữ đồng bộ thẩm mỹ toàn game.
- **Polyfork Local-First + Exact AABB:** Tải file `.glb` Polyfork về `apps/web/public/assets/polyfork/` và đo sẵn kích thước thật vào `packages/shared/src/polyfork-bounds.ts`. Cả Server (Rapier), Client Prediction và A* Sweepers đều đọc cùng một nguồn → loại bỏ vĩnh viễn lỗi lệch collider / tường vô hình.
- **No-ACES Polyfork Lighting:** Tuân thủ hướng dẫn Polyfork (không dùng ACES exposure 1 làm xỉn màu), giữ tông sáng tươi kiểu party game và bật vật liệu phát sáng `has_night` khi `night: true`.
- **Serial Scarcity Tiering:** Chỉ áp dụng giới hạn cứng `max_supply` cho `epic` (250), `legendary` (100), `nft` (50); các bậc thấp hơn vẫn đánh số `serial_no` tăng dần để giữ thanh khoản.
- **Anchor Smart Contract Escrow (3.5% Fee):** Viết program `programs/bb-market/` bằng Rust/Anchor với PDA SOL Vault cho `list_item`, `buy_now`, `place_bid` (hoàn tiền tức thì cho bidder cũ + anti-snipe +60s), `settle_auction`, `make_offer` / `accept_offer`. Tổng phí cố định `350 bps` (3.5%): không có Affiliate → 3.5% Treasury; có Affiliate → 1.75% Streamer + 1.75% Treasury; người bán luôn nhận `96.5%`. SQLite đóng vai trò indexer cache để tìm kiếm & vẽ biểu đồ giá tức thì.
- **Isolated Stream Adapters:** `tiktok-live-connector` và Twitch EventSub/IRC chạy tách biệt khỏi vòng lặp vật lý 60Hz, mọi sự kiện đi qua `Chaos Director Queue` (batching quà nhỏ, cooldown 18s, Safe Mode 30s cuối) trước khi chạm vào `Match`.
- **Atomic Auto-Withdraw SOL:** `creatorWithdraw` khóa số dư trong SQLite transaction `IMMEDIATE` với `ref_id` duy nhất trước khi gửi SOL on-chain (nếu gửi RPC lỗi thì rollback/đánh dấu retry an toàn, không bao giờ chuyển trùng).

## Dependency Graph & Build Order

```
[Track A: Polyfork Maps]
  A1: Polyfork Loader + Measure AABB Pipeline
        │
        ├──► A2: Batch 1 (moon_base, harbor_sunset, pirate_isle, sky_bank)
        ├──► A3: Batch 2 (factory, fairy_town, suburb, rail_yard)
        └──► A4: Batch 3 (wild_forest, toy_room, foam_range) + Audit 11/11

[Track B: Spec V1 Ecosystem]
  B1: item-utility-drops (3D Socket + Serial Scarcity + Stream Drops)
        │
        ├──► B2: resell-economy (Anchor Program 3.5% + Indexer + Market UI v2)
        ├──► B3: stream-interact (TikTok + Twitch + Chaos Director + OBS v2)
        │           │
        └───────────┴──► B4: creator-revenue (Affiliate + VIP + Control Panel + Auto SOL Withdraw)
```

## Task List Summary (Chi tiết đầy đủ trong `tasks/todo.md`)

### Phase A1: Polyfork Asset & Exact Collider Foundation
- [x] Task A1.1: Xây dựng loader `pf/` trong `assets.ts` + script `scripts/measure-polyfork.mjs` sinh `packages/shared/src/polyfork-bounds.ts`
- [x] Task A1.2: Nâng cấp `mapkit.ts` (`pfSolid` / `pfDecor` dùng AABB đo thật) + hỗ trợ `has_night` trong `scene.ts`
- **Checkpoint A1:** Pipeline nạp thử 1 kit Polyfork, sinh collider khớp 1:1, typecheck & build xanh.

### Phase A2–A4: Rebuild 11 Bản đồ bằng Polyfork
- **Quy chuẩn mật độ & kích thước (áp dụng cho cả 11 map):**
  - **Không để đường về base trống trơn:** Mỗi hành lang từ tâm `(0,0)` về 4 két base phải có **2–3 lớp vật cản so le (chicane / L-cover / cụm chắn)** ở vùng `18–24m`, `28–34m` và `36–40m`, lối lách rộng `4.5–6.5m` (đủ chạy ôm Kho Báu & cho A* sweeper luồn lách, nhưng luôn có góc phục kích và chỗ nấp).
  - **Cổng phòng thủ trước két:** Quanh vùng `36–42m` có tường/container/hàng rào tạo 2 hướng tiếp cận rõ ràng mà không cản vòng bán 5.2m hay điểm spawn.
  - **Chống model quá nhỏ so với thú (~1.8m):** Mọi vật cản cover (`crate`, `barrel`, `boulder`, `barrier`, `fence`, `pallet`, `tote`) phải đạt chiều cao hiệu dụng `>= 1.5m` (dùng uniform scale `s: 1.4..2.0` trong `pfSolid`/`pfDecor` để giữ đúng tỉ lệ + collider 1:1, hoặc ghép cụm 2–3 khối chồng/liền nhau).
- [x] Task A2.1: Rebuild `moon_base` (`space-base-kit`) & `sky_bank` (`chrome-arcology-transit-kit`)
- [x] Task A2.2: Rebuild `harbor_sunset` (`coast-and-boardwalk`) & `pirate_isle` (`pirate-cove`)
- [x] Task A2.3: Nâng mật độ vật cản hành lang về base & chỉnh uniform scale các model nhỏ trên 4 map đầu (`moon_base`, `sky_bank`, `harbor_sunset`, `pirate_isle`) + render lại 4 thumbnail
- **Checkpoint A2 (đã duyệt 28/11/2026):** Người dùng xác nhận "duyệt A2"; tiếp tục A3–A4.
- [x] Task A3.1: Rebuild `factory` (`warehouse-and-logistics` + `construction-site`) & `rail_yard` (`countryside-railway`)
- [x] Task A3.2: Rebuild `fairy_town` (`medieval-village`) & `suburb` (`japanese-suburban-city-street`)
- **Checkpoint A3:** Kiểm tra băng chuyền `factory`, tàu `rail_yard`, 4 map tiếp theo không lỗi collider.
- [x] Task A4.1: Rebuild `wild_forest` (`nature-forest` + `campground-lake`), `toy_room` (`this-is-a-whimsical`) & `foam_range` (`stadium` + `skatepark`)
- [x] Task A4.2: Chạy audit va chạm & cập nhật ảnh thumbnail cho toàn bộ 11 map + dọn bỏ asset cũ không còn dùng
- **Checkpoint A4 (đã duyệt trực quan 29/11/2026):** 11/11 map Polyfork đã audit collider/A* và ảnh ngày/đêm. Đã đo GPU RTX 3050 thật: 22 lượt trong trận, 1080p medium, dynamic resolution/motion blur off, 8 nhân vật, warmup 10s + đo 30s/lượt; trung bình 74.3–75.0 FPS, p99 tối đa 16ms, draw calls tối đa 162. Còn 16 khung hình >33ms (max 283ms), nên chưa xác nhận FPS ổn định liên tục. [Gallery & báo cáo](../docs/reviews/track-a/index.html), [benchmark](../docs/reviews/track-a/gpu-benchmark.json).

### Phase B1: `item-utility-drops` (V1 Foundation)
- [x] Task B1.1: Schema & logic cấp `serial_no` / `max_supply` (Epic/Legendary/NFT) + nguồn gốc `origin`/`streamer_tag` trong `lootstore.ts`; UI Kho đồ/Chợ đã xác minh bằng Chrome thật.
- [x] Task B1.2: Đồng bộ `equippedItem` và socket 3D; 1.200 tổ hợp (150 món × 4 thú × Cửa hàng/trận thật), 160 NFT GPU readback, duyệt 40 ảnh. Đã sửa phụ kiện chìm vào đầu và NFT texture trống.
- [x] Task B1.3: **Stream Drop Crate** atomic 30s, merge fid→wallet; kiểm tra lại server thật: 5/5 khán giả 22ms, OBS 64ms; claim link/slot/idempotency pass.
- **Điểm dừng mới nhất 29/11/2026:** Hoàn tất Checkpoint B1 rồi dừng báo cáo theo yêu cầu người dùng. Giữ nguyên Byte/bot và `match.ts`, dùng GUI/HUD/Icons hiện có; không tiếp tục B2/B3/B4 hoặc shutdown trong bước chốt B1.
- **Checkpoint B1 — đã kiểm tra hoàn tất:** Serial, vật phẩm 3D và Stream Drop end-to-end đều pass.

### Phase B2: `resell-economy` (Anchor Smart Contract 3.5% & Market v2)
- [ ] Task B2.1: Khởi tạo Anchor Program `programs/bb-market/` (`list_item`, `buy_now` chia phí 3.5%, `cancel_listing`) + unit test Anchor
- [ ] Task B2.2: Bổ sung Đấu giá ký quỹ on-chain (`place_bid` hoàn tiền tự động + Anti-Snipe +60s, `settle_auction`) & `make_offer`/`accept_offer`
- [ ] Task B2.3: Triển khai Devnet + Server Indexer (`marketstore.ts`: `market_trades`, Floor Price, lịch sử 20 giao dịch) + Client ký giao dịch Anchor trên `MarketScreen.ts`
- **Checkpoint B2:** Mua ngay, Đấu giá Anti-Snipe, Offer và tách phí 3.5% chạy thật trên Solana Devnet.

### Phase B3: `stream-interact` (TikTok Live, Twitch & OBS Overlay v2)
- [x] Task B3.1: Xây dựng `Chaos Director Queue` (`director.ts`: chuẩn hóa `StreamTriggerEvent`, gộp combo quà nhỏ, cooldown 18s, Safe Mode 30s cuối) + nút giả lập test. Đã đo trong trận tám nhân vật trên RTX 3050. [Số đo](../docs/reviews/track-b/stream-gpu.json).
- [x] Task B3.2: Tích hợp `tiktok-live-connector` (`tiktok.ts`: Gift, Like burst, Comment `!vote`). Đã nhận Gift, Like và bình luận công khai, đo Gift trong trận và xác minh đóng socket. [Đo trong trận](../docs/reviews/track-b/tiktok-live-room-huyntrang140806.json).
- [ ] Task B3.3: Tích hợp Twitch EventSub/IRC (`twitch.ts`: Bits, Channel Points, Sub, Chat `!vote`)
- [x] Task B3.4: Nâng cấp OBS Overlay v2 (`overlay.ts`: hàng đợi sự kiện, Alert 3D + TTS Web Speech API, QR Web-Remote & Banner Stream Drop). Đã đo giọng đọc và nút tắt tiếng trên OBS 33 Windows. [Kết quả](../docs/reviews/track-b/browser/obs-windows-audio-report.json).
- **Checkpoint B3:** Test thực tế TikTok Live & Twitch kích hoạt hiệu ứng trong trận `< 1.5s`, không drop FPS.

### Phase B4: `creator-revenue` (Affiliate, VIP Donors & Auto SOL Withdraw)
- [ ] Task B4.1: `creatorstore.ts` (`creator_profiles`, `referral_bindings` 30 ngày, `creator_ledger`, chặn self-referral) + gắn `?ref=CODE` trên client
- [ ] Task B4.2: Kết nối chia hoa hồng `1.75%` từ Chợ & `70%` Donate + hàm `creatorWithdraw` tự động chuyển SOL an toàn (idempotency lock)
- [ ] Task B4.3: Giao diện **Streamer Control Panel** (`CreatorPanel.ts`: quản lý TikTok/Twitch, bật/tắt sự kiện, Safe Mode, doanh thu & rút SOL) + Widget Top 3 VIP Donors trên OBS & huy hiệu VIP trong trận
- **Checkpoint B4 (Complete):** Toàn bộ vòng lặp Stream → Drop → Flex → Resell → Auto Payout hoạt động hoàn chỉnh.

## Risks and Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Kích thước gói `.glb` của 11 map Polyfork làm nặng dung lượng web | High | Chỉ tải đúng những model cần dùng của từng map (lazy-load theo `mapId` như hiện tại), kiểm tra polycount trước khi tải, dùng `mergeStatic` gộp draw calls. |
| Môi trường máy local chưa cài sẵn Rust / Solana CLI / Anchor CLI | High | Kiểm tra toolchain ngay đầu Task B2.1; nếu thiếu thì cài Anchor/Solana CLI chuẩn hoặc dùng Devnet pre-built template + test bằng `anchor test`. |
| `tiktok-live-connector` bị TikTok đổi giao thức hoặc rate-limit | Med | Cô lập hoàn toàn adapter khỏi vòng lặp `Match`, thêm exponential backoff reconnect và luôn có nút Test Simulator + fallback Web-Remote/QR. |
| Rút SOL tự động (`creatorWithdraw`) bị kẹt RPC hoặc gửi trùng | High | Khóa số dư trong SQLite `IMMEDIATE` transaction + tạo `withdraw_id` trước khi gửi tx; xác nhận signature rồi mới chốt trạng thái `completed`, giới hạn hạn mức rút/giờ. |
| Vật phẩm 3D đeo lên thú bị lệch trên 27 loài thú có tỷ lệ khác nhau | Med | Định nghĩa offset socket theo nhóm kích thước đầu/lưng (`HEAD_Y`, `body` bounds) và test trên cả thú nhỏ (`cat`, `rabbit`) lẫn thú lớn (`bear`, `elephant`). |

## Open Questions
- Bạn muốn bắt đầu thực thi **Track A (Polyfork 11-Map Rebuild)** trước hay muốn chạy **Track B1 (`item-utility-drops`)** song song?
- Trước khi vào **Task B2.1 (Anchor Smart Contract)**, máy bạn đã cài sẵn **Rust + Solana CLI + Anchor CLI** chưa (mình có thể kiểm tra nhanh khi bắt đầu Task B2.1)?
