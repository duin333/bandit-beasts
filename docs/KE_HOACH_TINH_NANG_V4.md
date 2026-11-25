# Bandit Beasts — Kế hoạch tính năng V4 (mục 4 của V3)

> Ngày lập: 23/11/2026 · Đây là **kế hoạch**, chưa sửa code.
> Nguồn: mục 4 "Tính năng hay từ game khác" trong `KE_HOACH_TOI_UU_V3.md`.
> Trọng tâm: **Khán giả tương tác** (xem, dự đoán, donate kích hoạt sự kiện trong trận). Các tính năng còn lại ở §3.
> Công sức: S ≈ 1–3 ngày · M ≈ 1 tuần · L ≈ 2–3 tuần (1 người).

---

## Mục lục
1. [Nguyên tắc chung](#1-nguyên-tắc-chung)
2. [Khán giả tương tác: xem, dự đoán, donate, sự kiện](#2-khán-giả-tương-tác)
3. [Các tính năng còn lại của mục 4](#3-các-tính-năng-còn-lại)
4. [Thứ tự làm & mốc](#4-thứ-tự-làm--mốc)
5. [Rủi ro & pháp lý](#5-rủi-ro--pháp-lý)
6. [Cách kiểm chứng](#6-cách-kiểm-chứng)
7. [Rà soát lỗi các tính năng đã làm & kế hoạch sửa](#7-rà-soát-lỗi-các-tính-năng-đã-làm--kế-hoạch-sửa)
8. [Rà soát tối ưu đa góc & kế hoạch thiết kế game](#8-rà-soát-tối-ưu-đa-góc--kế-hoạch-thiết-kế-game)

---

## 1. Nguyên tắc chung

Giữ nguyên các luật đã có trong V3, cộng thêm luật riêng cho khán giả:

1. **Không pay-to-win.** Tiền chỉ được mua *hỗn loạn đối xứng* (tác động như nhau lên mọi đội) hoặc *trang trí*. Tiền không bao giờ mua được xu, kho báu, chỉ số, hay bất lợi nhắm riêng một đội trong trận thường.
2. **Không cá cược.** Dự đoán chỉ dùng **điểm miễn phí** (kiếm bằng cách xem). Điểm không mua được bằng tiền, không rút ra tiền, không chuyển nhượng.
3. **Người đang chơi không trả tiền tác động lên trận của chính mình** (đã có ở `paidVote`, mở rộng cho donate).
4. **Mọi thứ có tiền tắt được theo profile.** `vn_demo`: chỉ điểm miễn phí + cổ vũ. `hackathon_full`: thêm donate SOL (devnet).
5. **Trận không bao giờ chờ chain.** Xác minh giao dịch chạy nền; sự kiện chỉ kích hoạt khi đã xác minh xong.
6. **Chống ghost.** Khán giả xem trễ vài giây để không mật báo vị trí cho người chơi.

---

## 2. Khán giả tương tác

### 2.1 Hiện có (điểm xuất phát)
- `spectate`: vào xem phòng bằng mã, nhận snapshot như người chơi, Tab đổi người theo dõi.
- **Vote Sự kiện Hỗn loạn** 3 lần/trận (giây 120/300/480, mỗi lần 20s, 3 lựa chọn): phiếu miễn phí (mọi người) + phiếu trả phí quadratic (chỉ khán giả, chương trình `bb_vote` hoặc chuyển SOL + memo).
- 7 sự kiện đối xứng: Sương Mù, Máy Bay Đến Sớm, Gió Lốc, Động Đất, Đầu To, Trọng Lực Thấp, Thả Súng Xốp.

**Thiếu:** khán giả ngồi xem thụ động giữa 3 lần vote; không có lý do ở lại; người chơi không cảm nhận được có khán giả; streamer không có công cụ.

### 2.2 Vòng tương tác mục tiêu

```
Xem trận ──► kiếm Điểm Fan (mỗi phút xem, mỗi lần cổ vũ)
   │                    │
   │                    ▼
   │           Dự đoán (miễn phí) ──► thắng ⇒ thêm điểm ⇒ đổi trang trí khán giả
   │
   ├─► Cổ vũ (miễn phí, giới hạn) ──► nạp Thanh Hype
   │
   └─► Donate (SOL, chỉ khán giả) ──► nạp Thanh Hype mạnh + chọn/đẩy Sự kiện
                                         │
                       Thanh Hype đầy ⇒ SỰ KIỆN KHÁN GIẢ trong trận (đối xứng)
                                         │
                Người chơi thấy rõ: banner "Khán giả gọi Gió Lốc!", tên người donate,
                pháo hoa trên khán đài, âm thanh đám đông.
```

### 2.3 Các thành phần

#### A. Chế độ xem nâng cấp (S → M)
| Việc | Chi tiết |
|---|---|
| Camera khán giả | Theo người chơi (đã có) + **camera tự do** (WASD bay, giới hạn trong map) + **camera đạo diễn tự động**: tự chuyển sang nơi có hành động (người ôm rương, đang cướp két, đang bán). Điểm "hấp dẫn" = có rương + gần két địch + số người trong 8m. |
| Bảng thông tin | Thanh dưới: két từng đội, ai đang ôm rương, tiến độ bán, sự kiện sắp tới, thời điểm vote kế tiếp. |
| Độ trễ khán giả | Server giữ hàng đợi snapshot, gửi cho khán giả trễ **3s** (tuỳ host 0/3/10s; phòng private cùng LAN mặc định 0). Vote/donate vẫn tính theo thời gian thật. |
| Khán đài | Mỗi map có khu khán đài (prop có sẵn); khán giả hiện thành hình nhân nhỏ màu đội đang cổ vũ (tối đa 40 hình, InstancedMesh). Người chơi **nhìn thấy** đám đông. |
| Danh sách khán giả | Số người xem trên HUD người chơi ("👀 37"), top fan của trận. |

**Code:** `apps/server/src/spectate.ts` (mới: hàng đợi trễ, đạo diễn tự động), `match.ts` (`spectatorBin` gửi qua hàng đợi), `apps/web/src/spectator.ts` (mới: camera tự do/đạo diễn, HUD khán giả), `scene.ts` (khán đài instanced).

#### B. Điểm Fan (S)
- Kiếm: **+10/phút xem** (chỉ khi tab đang mở và có tương tác trong 5 phút gần nhất, chống treo máy), +2 mỗi lần cổ vũ (tối đa 20/trận), thưởng dự đoán đúng.
- Lưu: theo ví nếu đã SIWS (`profstore` mở rộng thành `fanPoints`), không ví thì `localStorage` (không dùng cho bảng xếp hạng).
- Tiêu: **chỉ đồ trang trí khán giả** (khung tên khán giả, hiệu ứng cổ vũ, hình nhân khán đài), quyền "chọn sự kiện miễn phí" 1 lần/trận (xem D).
- Không mua được bằng SOL, không rút, không chuyển.

#### C. Dự đoán (M) — kiểu Twitch Predictions, chỉ dùng Điểm Fan
| Loại câu hỏi | Mở khi | Khoá khi | Chốt khi |
|---|---|---|---|
| Đội nào thắng? (4 lựa chọn) | Đầu trận | Phút 3 | Hết trận |
| Đội nào bán Kho Báu kế tiếp? | Máy bay thả rương | Rương chạm đất + 10s | Có đội bán xong |
| Két đội X có bị cướp trong 60s tới? (Có/Không) | Một đội dẫn ≥ 2 kho | Sau 15s | Hết 60s |
| Sự kiện nào sẽ được chọn? | Mở vote sự kiện | Vote đóng − 5s | Kết quả vote |

- Cơ chế chia **pari-mutuel** bằng điểm: tổng điểm cược chia cho phía đúng theo tỉ lệ; nhà cái giữ 0%. Mỗi câu tối đa 500 điểm/người để người mới không bị lép vế.
- Câu hỏi tự sinh từ trạng thái trận (`spectate.ts` theo dõi sự kiện `treasure`/`steal`/`end`), không cần host bấm.
- Server là nguồn sự thật; client chỉ hiển thị. Kết quả gửi kèm `seedReveal` sẵn có để minh bạch.
- **Người chơi trong trận không được dự đoán trận của mình** (tránh cố tình thua).

#### D. Cổ vũ & Thanh Hype (S)
- Nút **Cổ vũ** cho từng đội (miễn phí, 1 lần/3s, tối đa 20/trận): nổ pháo hoa màu đội trên khán đài + tiếng hò, nạp Thanh Hype +1.
- **Thanh Hype** chung cho trận (không theo đội): đầy 100 ⇒ kích hoạt **Sự kiện Khán giả** ngoài lịch (tối đa 2 lần/trận, cách nhau ≥ 90s, không trong 60s cuối).
- Khi Thanh Hype đầy: mở vote nhanh 10s giữa 3 sự kiện; người có nhiều điểm đóng góp nhất được **gợi ý mặc định** (không quyết định).
- Nạp Hype: cổ vũ +1 · dự đoán +2 · donate +N (xem E) · 1 khán giả mới vào +3.
- Hype tự giảm 1/5s khi không ai tương tác → không bị "để dành" cả trận.

#### E. Donate (M → L, chỉ profile `hackathon_full`, devnet)
Mục tiêu: người xem trả SOL để **làm trận vui hơn**, không phải để giúp đội mình.

| Gói | Giá (devnet) | Tác dụng |
|---|---|---|
| 🎉 Pháo hoa | 0.001 SOL | Hiệu ứng + tên người donate hiện trên bầu trời map, Hype +5 |
| 📣 Gọi sự kiện | 0.005 SOL | Hype +25, phiếu x3 cho sự kiện đang vote (vẫn quadratic) |
| 🌪️ Sự kiện ngay | 0.02 SOL | Hype +60; nếu đầy thì sự kiện do người donate chọn (trong danh sách đối xứng của map) chạy ngay |
| 💰 Treo thưởng | 0.01 SOL | Đặt **bounty trang trí** lên người đang dẫn: ai hạ gục nhận vương miện hiệu ứng + tên người treo; **không** có xu thưởng |

Luật chống lạm dụng:
- Người đang chơi trong phòng **không** donate được (kiểm theo ví *và* theo kết nối).
- Trần mỗi trận: tối đa 4 sự kiện khán giả, mỗi ví tối đa 3 "Sự kiện ngay".
- Sự kiện khán giả có **thời gian hồi chung 45s**; donate trong lúc hồi chỉ nạp Hype.
- Tin nhắn kèm donate: tối đa 40 ký tự, lọc từ cấm, có thể tắt hiển thị (host).

**Tiền đi đâu?** Chia theo cấu hình phòng, mặc định: 70% ví host/streamer (nếu host đã SIWS và bật "nhận donate"), 30% treasury dự án. Phòng không có host nhận ⇒ 100% treasury.

**Kỹ thuật on-chain:**
- Giai đoạn 1 (nhanh): chuyển SOL + memo `bb:don:<matchId>:<gói>:<nonce>`, dùng lại `paystore` (nonce server cấp gắn ví, chữ ký 1 lần, tuổi giao dịch ≤ 15 phút). Chia tiền: client tạo **2 lệnh chuyển trong cùng 1 giao dịch** (host + treasury); server kiểm cả hai.
- Giai đoạn 2: thêm lệnh `donate(match_id, pack, nonce)` vào chương trình (`bb_vote` mở rộng hoặc `bb_crowd` mới) để chia tiền trên chain, phát sự kiện `Donated` → server nghe qua `logsSubscribe`/webhook thay vì thăm dò RPC (gộp với X3 của V3).
- **Solana Blinks**: link "Gọi Gió Lốc ở trận #ABC" để streamer dán lên X/Discord; ký ngay trong feed.

#### F. Công cụ streamer (M)
- **Trang overlay** `/overlay?code=ABC&key=…` (nền trong suốt, dùng trong OBS): Thanh Hype, dự đoán đang mở, thông báo donate, top fan. Khoá `key` do server cấp cho host để người khác không mở được.
- Cài đặt phòng thêm: bật/tắt donate, tỉ lệ chia, độ trễ khán giả, lọc tin nhắn, tắt hiển thị tên donate.
- Lệnh nhanh cho host: tạm dừng nhận donate, huỷ dự đoán (hoàn điểm).

### 2.4 Giao thức (dự kiến)

```ts
// C2S
| { t: "cheer"; team: number }
| { t: "predict"; qid: string; option: number; points: number }
| { t: "donateNonce" }                                   // giống payNonce
| { t: "donate"; pack: DonatePack; nonce: string; signature: string; msg?: string; event?: EventId }
| { t: "specCam"; mode: "follow" | "free" | "director"; target?: string }
// S2C
| { t: "hype"; v: number; max: number; cd: number }       // gửi khi đổi, ≤ 5Hz
| { t: "prediction"; q: PredictionQ }                     // mở/khoá/chốt
| { t: "predResult"; qid: string; correct: number; payout: number }
| { t: "donated"; name: string; pack: DonatePack; msg?: string }
| { t: "crowdEvent"; option: EventId; by: "hype" | "donor"; donor?: string }
| { t: "fan"; points: number }
| { t: "crowd"; n: number; cheers: number[] }             // số khán giả, cổ vũ theo đội (cho HUD người chơi + khán đài)
```

### 2.5 Phía server — module mới `apps/server/src/crowd.ts`
- `Crowd` gắn với `Match`: giữ Hype, hàng đợi sự kiện khán giả, danh sách dự đoán, điểm fan đóng góp trong trận.
- Móc vào: `Match.tick` (giảm Hype, mở/khoá/chốt dự đoán), `Treasure` (sự kiện rương/bán/cướp), `end()` (chốt dự đoán thắng, ghi `fanPoints`), `activateEvent` (dùng chung với vote sự kiện).
- Dùng lại: `paystore` (nonce/chữ ký), `verifyPayment` (thêm kiểm nhiều người nhận), `jsonOnce`, `i18n-coverage` test cho chuỗi mới.
- Giới hạn: `allow(id, n, ms)` có sẵn cho cheer/predict; giới hạn theo IP cho khán giả (gộp X5).

### 2.6 Phía client
- `spectator.ts` (mới): HUD khán giả, nút Cổ vũ 4 màu, bảng dự đoán (trượt từ phải), Thanh Hype, gói donate (dùng `wallet.ts` sẵn có), camera tự do/đạo diễn.
- Người chơi: banner sự kiện khán giả, "👀 N" trên HUD, khán đài + pháo hoa, âm thanh đám đông theo Hype (`audio.ts`).
- Giao diện dùng icon Kenney, mobile xoay ngang; dịch đủ 5 ngôn ngữ (test `i18n-coverage` sẽ bắt chuỗi thiếu).

### 2.7 Các bước làm (khán giả)
| # | Việc | Công sức | Phụ thuộc |
|---|---|---|---|
| K1 | Độ trễ khán giả + HUD khán giả + "👀 N" cho người chơi | S | — |
| K2 | Cổ vũ + Thanh Hype + sự kiện khán giả miễn phí (dùng lại `activateEvent`) | S | K1 |
| K3 | Điểm Fan (lưu theo ví/localStorage) + chống treo máy | S | K1 |
| K4 | Dự đoán 4 loại câu hỏi, pari-mutuel bằng điểm | M | K3 |
| K5 | Khán đài instanced + pháo hoa + âm thanh đám đông | M | K2 |
| K6 | Camera tự do + đạo diễn tự động | M | K1 |
| K7 | Donate giai đoạn 1 (chuyển SOL + memo, chia 2 người nhận) | M | K2, X1 đã có |
| K8 | Trang overlay OBS + cài đặt phòng cho streamer | M | K4, K7 |
| K9 | Donate giai đoạn 2 on-chain (`donate` instruction + nghe log) + Blinks | L | K7, X3 |

**Mốc 1 (≈ 1.5 tuần):** K1–K3 → khán giả miễn phí đã tác động được trận.
**Mốc 2 (≈ +2 tuần):** K4–K6 → dự đoán + không khí khán đài.
**Mốc 3 (≈ +2 tuần):** K7–K8 → donate + công cụ streamer (devnet).
**Mốc 4 (tuỳ):** K9.

---

## 3. Các tính năng còn lại

### 3.1 Hệ thống ping (S) — Apex Legends
- Chuột giữa / nút ping trên mobile / tay cầm D-pad lên. Bắn tia từ camera → loại ping tự đoán theo vật trúng: rương, két, người địch, vị trí. Giữ để mở vòng 4 loại ("Tới đây", "Cẩn thận", "Cần giúp", "Rương!").
- Chỉ đồng đội thấy; icon Kenney trên đầu + minimap; tồn tại 6s; tối đa 1 ping/0.7s.
- Server: `C2S { t:"ping"; k; p; target? }` → chuyển cho đồng đội (kiểm khoảng cách hợp lý, rate limit). Khán giả thấy ping cả 4 đội (sau độ trễ).

### 3.2 Quick chat / vòng emote (S) — Rocket League
- Giữ nút emote (hoặc phím T) → vòng 8 ô: 4 câu chiến thuật ("Tôi giữ két!", "Đi cướp!", "Rương bên trái!", "Cảm ơn!") + 4 emote yêu thích.
- Câu gửi dạng **mã** (`qc:defend`), mỗi client tự dịch theo ngôn ngữ của mình → không lệ thuộc dịch chuỗi tự do.
- Thay ô gõ chat trên mobile (vẫn giữ chat gõ trên desktop).

### 3.3 Treo thưởng người dẫn đầu (S) — Brawl Stars
- Đội dẫn ≥ 2 kho so với đội thứ hai ⇒ người ôm rương của đội đó có **vương miện bounty** (hiện xa 40m, trên minimap).
- Hạ gục người có bounty: đội hạ gục nhận **+15 xu vào két** (đã cân với ECON hiện tại; tinh chỉnh bằng `test/balance.ts`).
- Đây là cơ chế bắt kịp *trong game*, không liên quan tiền. Bounty của khán giả (§2.3 E) chỉ là trang trí, hai thứ tách biệt.

### 3.4 Rương mồi / rương nặng (M) — Sea of Thieves
- **Rương nguyền** (10% lượt thả, từ phút 4): trông giống rương thường nhưng có ánh tím mờ khi lại gần 3m; bán xong nổ choáng 1.5s quanh két và **không** tính điểm. Đội tinh ý có thể đẩy cho đội khác.
- **Rương nặng** (thẻ Lõi map): chậm 40% khi một người ôm, 2 người cùng giữ E ⇒ tốc độ bình thường, bán ×1.5 nhanh.
- Server: thêm `kind` vào `TreasureSnap`; `treasure.ts` xử lý; test mới `treasure-kinds.test.ts`.

### 3.5 Leo bám mép / kéo khỏi bục (M) — Gang Beasts
- Khi rơi và mép hộp nằm trong 0.6m trước mặt, giữ Chộp ⇒ bám mép (treo, tối đa 3s, thanh sức bám). Nhảy ⇒ leo lên.
- Người khác có thể Chộp người đang bám để kéo rơi.
- Phải làm **cả server (Rapier) và `sim.ts`** để dự đoán khớp; test xác định trong `ledge.test.ts`. Animation dùng ragdoll/rig sẵn có.

### 3.6 Vũ khí vui nhặt trên map (M) — Party Animals
| Vũ khí | Lượt | Tác dụng |
|---|---|---|
| Cá khô (đã có) | 3 cú | Đấm cực mạnh |
| Gậy bóng chày | 3 cú | Hất xa ×2, chậm 0.3s trước khi vung |
| Chảo | 15s | Đỡ 1 cú đấm từ phía trước, phản choáng 0.6s |
| Bóng nước | 2 quả | Ném vòng cung, choáng vùng 2m 0.8s |
- Dùng chung khung "crate/hazard" hiện có (`h.born`, `weaponHits`); model Kenney/Quaternius sẵn trong assets (không thêm asset mới nếu không có).

### 3.7 Chế độ "Đại tiệc" nhiều hiệp (L) — Fall Guys
- 3 hiệp × 3 phút trên 3 map khác nhau (chọn từ pool phòng); điểm hiệp = két cuối hiệp.
- Sau hiệp 1 và 2: đội thấp nhất bị loại (đội bị loại thành khán giả, nhận Điểm Fan bonus → nối với §2).
- Hiệp cuối: 2 đội, vương miện cho đội thắng (huy hiệu Core/cNFT nếu bật Solana).
- Dùng `rematch()` sẵn có để chuyển map, giữ người/đội; thêm `PartyState` ngoài `Match`.

### 3.8 Thử thách ngày / tuần (M) — Fortnite
- 3 thử thách ngày + 3 thử thách tuần xoay vòng theo seed ngày (UTC+7), ví dụ "Bán 3 rương", "Chuyền rương 5 lần", "Cổ vũ 10 lần khi xem".
- Server ghi tiến độ theo ví (`profstore` đã có). Chưa có ví thì lưu cục bộ, chỉ thưởng trang trí cục bộ.
- Thưởng: Điểm Fan, khung/hiệu ứng nhiệm vụ. Cần thêm thống kê server (`passes`, `cheers`…).

### 3.9 Replay & khoảnh khắc nổi bật (L) — Rocket League
- Server ghi luồng snapshot nhị phân (≈ 50 kbps × 10 phút ≈ 3.7 MB/trận, nén gzip ~1 MB) vào `data/replays/<matchId>.bin` (giữ 48h).
- Đánh dấu khoảnh khắc: cướp két, bán rương, hạ gục người có bounty, sự kiện khán giả.
- Client: trình phát dùng chính `scene.ts` + nội suy sẵn có (nguồn snapshot đổi từ WebSocket sang file), tua/tốc độ/camera tự do.
- Clip 10s: xuất bằng `MediaRecorder` trên canvas (webm) phía client.
- Killcam: khi bị cướp/bị hạ gục, phát lại 4s cuối từ góc kẻ tấn công (dùng bộ đệm snapshot client, không cần server).

### 3.10 Bản đồ do người chơi tạo (L) — Fall Guys Creative
- `editor.ts` xuất/nhập JSON theo kiểu `MapDef`; server **kiểm hợp lệ** (giới hạn số hộp, kích thước, phải có 4 két đối xứng, điểm hồi sinh, không lỗ rơi dưới két) bằng các test `fence`/`stress` chạy trên map mới.
- Phòng custom chọn map tự tạo; map hay được bình chọn vào pool công khai.
- Không cho tải model ngoài (chỉ kit có sẵn) để tránh tài sản lạ và lỗ hổng.

### 3.11 Đồng đội AI lấp chỗ khi rớt mạng — **đã xong** (N5 trong V3).

### 3.12 Bộ sưu tập / album thú (S) — Pokémon
- Trang "Album": 27 thú, skin đã có, thống kê theo thú (trận/thắng/rương bán — server ghi theo ví), huy hiệu theo thú (10/50/100 trận).
- Dùng thumbnail có sẵn (`thumbs.ts`), không cần asset mới.

---

## 4. Thứ tự làm & mốc

| Đợt | Nội dung | Thời gian ước | Lý do |
|---|---|---|---|
| 1 | K1–K3 (khán giả miễn phí), ping, quick chat | ≈ 2 tuần | Tăng tương tác ngay, rẻ, không đụng tiền |
| 2 | K4–K6 (dự đoán, khán đài, camera), bounty | ≈ 2 tuần | Làm khán giả muốn ở lại; bounty cân bằng trận |
| 3 | K7–K8 (donate devnet, overlay streamer), rương mồi/nặng | ≈ 2 tuần | Donate cần đợt 1–2 có sẵn mới có ý nghĩa |
| 4 | Leo bám mép, vũ khí vui, album, thử thách ngày | ≈ 3 tuần | Cần đồng bộ `sim.ts` ↔ server cẩn thận |
| 5 | Đại tiệc, replay/killcam, map người chơi tạo, K9 | ≈ 5–6 tuần | Lớn, nên làm khi nền đã ổn |

---

## 5. Rủi ro & pháp lý

| Rủi ro | Giảm thiểu |
|---|---|
| Dự đoán bị coi là cờ bạc | Chỉ Điểm Fan miễn phí, không mua/rút/chuyển; không có tỉ lệ cược bằng tiền ở bất kỳ profile nào. |
| Donate bị coi là mua lợi thế | Chỉ sự kiện đối xứng + trang trí; người chơi trong trận không donate; trần số sự kiện. |
| Donate tại khu vực bị hạn chế | Profile `vn_demo` tắt hoàn toàn; server quyết định, client chỉ ẩn/hiện. |
| Khán giả mật báo (ghosting) | Trễ 3s mặc định; phòng thi đấu có thể đặt 10s. |
| Spam sự kiện làm trận hỗn loạn quá mức | Hồi chung 45s, tối đa 4 sự kiện khán giả/trận, không trong 60s cuối, host có thể tắt. |
| Tin nhắn donate xấu | 40 ký tự, lọc từ cấm, host tắt hiển thị; báo cáo → khoá ví khỏi donate phòng đó. |
| Tải server khi nhiều khán giả | Khán giả nhận snapshot đã mã hoá sẵn (1 lần mã hoá, nhiều người nhận); > 200 khán giả/phòng ⇒ relay riêng (để sau). |
| Mainnet | Kế hoạch này chỉ cho devnet. Lên mainnet cần audit + tư vấn pháp lý trước (giữ nguyên chặn mainnet trong `profiles.ts`/`solana.ts`). |

---

## 6. Cách kiểm chứng

| Hạng mục | Cách đo | Đạt khi |
|---|---|---|
| Hype & sự kiện khán giả | Test server: 50 khán giả giả lập cổ vũ ngẫu nhiên 10 phút | Đúng trần 2 sự kiện miễn phí/4 tổng, đúng hồi chiêu, không trong 60s cuối |
| Dự đoán | Test: 100 khán giả giả cược ngẫu nhiên, chốt | Tổng điểm vào = tổng điểm trả (pari-mutuel, 0% phí); người chơi trong trận bị từ chối |
| Donate | Test với `paystore`: phát lại chữ ký, sai người nhận, sai số tiền, người chơi donate | Đều bị từ chối; hợp lệ ⇒ đúng 1 sự kiện |
| Trễ khán giả | Đo thời điểm snapshot khán giả nhận so với người chơi | Lệch 3s ± 50ms |
| Ping / quick chat | Test: ping chỉ tới đồng đội, rate limit | Đội khác không nhận được |
| Bounty, rương mồi/nặng, leo mép | Test xác định riêng + `stress` + `balance.ts` ≥ 300 trận | Không lỗi vật lý; thị phần két các thú không lệch quá ±5% so với trước |
| Dịch | `i18n-coverage` | Mọi chuỗi mới có đủ 5 ngôn ngữ |
| Băng thông | Đo như V3 §7 | Thêm ≤ 5 kbps/người cho tin khán giả |

---

## 7. Rà soát lỗi các tính năng đã làm & kế hoạch sửa

> Rà ngày 23/11/2026 trên bản `4f91630` (máy của chủ dự án). Đây là **kế hoạch**, chưa sửa code.
> Mức độ: **P0** hỏng tính năng hoặc sai luật chơi · **P1** sai lệch, khai thác được hoặc ảnh hưởng hiệu năng · **P2** trải nghiệm, nội dung, dọn dẹp.

### 7.1 Bảng tổng hợp

| # | Mức | Tính năng | Lỗi | Vị trí |
|---|---|---|---|---|
| 1 | P0 | Replay | Repo trên máy chủ dự án thiếu proxy `/replay` (và `/meta`) trong cấu hình dev, nên nút Xem lại trận không tới được máy chủ game | `apps/web/vite.config.ts` |
| 2 | P0 | Replay, Đại tiệc | Đang xem replay hoặc killcam mà hiệp mới bắt đầu thì trình phát không đóng: thanh replay vẫn hiện, `myId` đang bị đặt rỗng, snapshot cũ và mới trộn vào cùng cảnh | `apps/web/src/main.ts` nhánh `start`, `nextMatch`, `snap` |
| 3 | P0 | Treo thưởng | Phần thưởng 0.25 là số lẻ cộng thẳng vào két; két hiển thị làm tròn xuống nên người chơi không thấy, và bốn lần thưởng tự thành một Kho Báu, có thể thắng trận mà không bán đủ năm rương | `match.ts` `daze()`, `checkWin()` |
| 4 | P0 | Leo bám mép | Điểm đứng sau khi leo lên lệch giữa client và server khoảng 0.6 m theo chiều cao; test đã bị nới lỏng thay vì sửa nguyên nhân | `sim.ts` `ledgeClimbPos`, `match.ts` nhánh leo, `test/ledge.test.ts` |
| 5 | P1 | Leo bám mép | Client không mô phỏng thể lực khi treo, cũng không biết `grabTarget`, nên khi server thả tay sớm thì client bị kéo giật | `sim.ts` `predictStep`, `predict.ts` |
| 6 | P1 | Treo thưởng | Chỉ được thưởng khi làm choáng, đẩy người bị treo thưởng rơi khỏi map thì không được, trong khi đó là cách hạ gục phổ biến nhất sau khi gỡ hàng rào | `match.ts` `daze()` và nhánh ring-out |
| 7 | P1 | Vũ khí | Vũ khí không bị thu lại khi chết hoặc rơi khỏi map, mang sang mạng sau | `match.ts` nhánh ring-out, hồi sinh |
| 8 | P1 | Vũ khí | Gậy "vung chậm" thực chất đánh ngay rồi cộng thời gian chờ cho cú sau, không có độ trễ trước cú đánh | `match.ts` nhánh đấm |
| 9 | P1 | Vũ khí | Đấm hụt vẫn trừ lượt của cá khô và gậy | `match.ts` nhánh đấm |
| 10 | P1 | Rương nguyền | Bán rương nguyền phát sự kiện `sold` giống rương thường (âm thanh, thông báo phía client), và vẫn kích hoạt thêm giờ khi hết giờ dù không cho điểm | `treasure.ts` `sold()`, `selling()` |
| 11 | P1 | Đại tiệc | Mỗi hiệp được tính là một trận cho thống kê, thử thách và album (ba hiệp thành ba trận, ba lần thắng) | `match.ts` `end()` |
| 12 | P1 | Đại tiệc | Phòng một người với bot: người chơi bị loại sau hiệp 1 phải ngồi xem bot đánh tiếp sáu phút, không có lựa chọn rời hay kết thúc sớm | `match.ts` `endParty()`, `rematch()` |
| 13 | P1 | Đại tiệc | Chủ phòng bị loại thì quyền chủ phòng chuyển sang người khác và không được trả lại khi Đại tiệc kết thúc | `match.ts` `rematch()` |
| 14 | P1 | Replay | Nén gzip đồng bộ tối đa 48 MB ngay trong vòng lặp game, làm khựng mọi phòng trên cùng máy chủ khi một trận kết thúc | `apps/server/src/replay.ts` `save()` |
| 15 | P1 | Replay | Vượt trần 48 MB thì các khung sau bị bỏ im lặng, replay cụt mà không báo | `replay.ts` `frame()` |
| 16 | P1 | Killcam | Kẻ tấn công được đoán là "kẻ địch đứng gần nhất", không phải người thật sự đánh; server đã biết người đánh cuối | `main.ts` `beginKillcam()` |
| 17 | P1 | Bản đồ tự tạo | Mỗi lần kéo chuột, trình sửa dựng lại map và chạy kiểm tra liên thông BFS trên lưới 100×100, gây giật khi kéo | `custommap-ui.ts` `commit()` |
| 18 | P1 | Bản đồ tự tạo | Bấm vào bản sao đối xứng (ba góc còn lại) không chọn được hộp gốc mà lại đặt thêm hộp mới | `custommap-ui.ts` `onpointerdown` |
| 19 | P1 | Gỡ hàng rào | Bot chưa được kiểm tra có tự đi ra mép rơi xuống hay không; két, điểm hồi sinh và điểm thả rương gần mép giờ dễ bị đẩy rơi; số liệu cân bằng cũ không còn đúng | bot AI trong `match.ts`, các file map, `balance-v4.ts` |
| 20 | P1 | Gỡ hàng rào | `fence.test.ts` chỉ đòi rơi được ở một hướng; một số map bị vật cản trang trí chắn ba hướng nên hành vi mép map không đồng đều | `test/fence.test.ts`, các file map |
| 21 | P2 | Sách hướng dẫn | Nội dung sai so với code: bán rương là tự động, không cần giữ phím; có địch trong vòng bán thì dừng bán; chuyền rương là người ôm bấm Tóm hướng về đồng đội phía trước, không phải đồng đội tự lấy; rương nặng không chuyền được; thời gian hồi sinh khi rơi khỏi map cố định khoảng năm giây, không tăng dần | `guide.ts`, `guide-zh/ja/ko.ts` |
| 22 | P2 | Sách hướng dẫn | Tên bản đồ tiếng Anh trong sách khác với từ điển giao diện (ví dụ Sunset Fish Harbor và Sunset Harbor, Moon Station và Moon Base) | `guide.ts` |
| 23 | P2 | Cài đặt | Tắt "Hiện ping của đồng đội" chỉ ẩn hình, vẫn phát âm thanh | `ping.ts` `addPing()` |
| 24 | P2 | Giao diện | Nút sách và nút ngôn ngữ dò vị trí bằng `setInterval` 250 ms chạy suốt, kể cả trong trận | `guide.ts`, `i18n.ts` |
| 25 | P2 | Replay | Camera tự do lấy danh sách thú qua `(gs as any).animals`, phá kiểu dữ liệu | `replay.ts` |
| 26 | P2 | Test | `treasure.test.ts` thỉnh thoảng lỗi khi chạy cả bộ lúc máy tải nặng, chạy riêng thì qua | `test/treasure.test.ts`, `run-all.mjs` |
| 27 | P2 | Đồng bộ repo | Ngoài `vite.config.ts`, các file `tsconfig.json`, `manifest.webmanifest`, `icon.svg`, `programs/*` khác nhau giữa bản làm việc và máy chủ dự án (có thể chỉ là xuống dòng CRLF) | toàn repo |
| 28 | P2 | Chưa kiểm chứng | Quay clip MediaRecorder, kéo thả trình sửa bản đồ trên cảm ứng, Đại tiệc với nhiều người thật, bản dịch Trung, Nhật, Hàn chưa có người bản ngữ đọc | — |

### 7.2 Cách sửa theo từng lỗi

**P0**

1. **Proxy replay.** Thêm `"/replay"` và `"/meta"` vào `server.proxy` của `apps/web/vite.config.ts` trên máy chủ dự án, giống bản làm việc. Kiểm: chạy `npm run dev`, kết thúc một trận, bấm Xem lại trận, tab Network thấy `/replay/<id>` trả 200 kiểu `application/octet-stream`.
2. **Đóng trình phát khi trận mới bắt đầu.** Ở nhánh `start` và `nextMatch` gọi `replayExit?.()` và `kcStop?.()` trước khi dựng trận. Ở nhánh `snap` bỏ qua `gs.pushSnapshot` khi `replayExit` đang mở. Ở màn kết thúc của hiệp giữa Đại tiệc, ẩn nút Xem lại trận hoặc ghi rõ "Hiệp sau bắt đầu sau 10 giây". Kiểm: Đại tiệc với `MATCH_SECONDS=12`, mở replay trong lúc nghỉ, hiệp 2 vào thì thanh replay biến mất và camera bám đúng thú của mình.
3. **Treo thưởng thưởng vũ khí (chủ dự án đã chọn).** Bỏ `BOUNTY.rewardBank` và dòng cộng vào két. Khi hạ gục người bị treo thưởng, rơi một thùng vũ khí ngay tại chỗ người đó gục, trong 5 giây đầu chỉ đội hạ gục nhặt được, sau đó ai cũng nhặt được. `checkWin()` chỉ còn tính điểm từ bán rương. Cập nhật thông báo, sách hướng dẫn (5 ngôn ngữ) và §3.3. Kiểm: test `treasure-kinds` thêm ca hạ gục người treo thưởng thì xuất hiện thùng, két không đổi, đội khác không nhặt được trong 5 giây.
4. **Điểm leo lên khớp nhau.** Ghi vị trí server ngay sau `setTranslation` và sau một tick để thấy chênh 0.6 m đến từ đâu (thường là bộ điều khiển nhân vật đẩy lên vì chạm mép hộp, hoặc `HALF_H` khác với collider server). Sửa `ledgeClimbPos` hoặc collider để hai bên dùng cùng chiều cao, rồi trả lại ngưỡng chặt 0.1 m trong `ledge.test.ts`.

**P1**

5. **Dự đoán treo đủ điều kiện.** Đưa thể lực vào `PredState` (client đã có thể lực trong snapshot), trừ `LEDGE.staminaPerSec` khi treo và thả tay khi hết. Không cho bám khi đang tóm người (client biết từ snapshot `grabbing`). Kiểm: test đối chiếu treo với thể lực thấp.
6. **Treo thưởng tính cả rơi khỏi map.** Lưu người đánh cuối và thời điểm (đã có `dmgLog`) trên người bị treo thưởng; khi người đó rơi khỏi map trong vòng ba giây sau cú đánh thì tính như hạ gục. Kiểm: test đẩy người treo thưởng ra mép.
7. **Thu vũ khí khi chết.** Ở nhánh ring-out và khi hồi sinh đặt `weaponHits = 0`, `panUntil = 0`.
8. **Gậy vung chậm thật.** Khi bấm đấm lúc cầm gậy, lưu lệnh đánh chờ 0.3 giây rồi mới tìm mục tiêu; hiện hoạt ảnh lấy đà. Đồng bộ với client qua cờ trong snapshot.
9. **Đấm hụt vẫn mất lượt (chủ dự án đã chọn).** Giữ nguyên code. Ghi rõ trong sách hướng dẫn ở mục Vũ khí vui, cả 5 ngôn ngữ: mỗi lần vung đều tính một lượt, kể cả khi hụt.
10. **Rương nguyền.** Phát sự kiện riêng `cursed` thay vì `sold`, client có âm thanh và thông báo riêng; loại rương nguyền khỏi điều kiện thêm giờ trong `timeUp()`.
11. **Đại tiệc tính một trận.** Chỉ gọi `addStat` và `recordMatch` khi `endParty()` trả false (hiệp cuối hoặc không phải Đại tiệc); cộng dồn `mst` của các hiệp vào người chơi qua `rematch()`.
12. **Người bị loại có lựa chọn.** Khi không còn người thật nào trong các đội còn lại, kết thúc Đại tiệc sớm và xếp hạng theo thứ tự bị loại. Màn khán giả có nút Rời phòng.
13. **Trả quyền chủ phòng.** Lưu `partyHostId` khi bắt đầu Đại tiệc, khi kết thúc trả lại nếu người đó còn trong phòng.
14. **Nén replay không chặn vòng lặp.** Dùng `zlib.gzip` bất đồng bộ (chạy trên luồng của libuv) và ghi file bằng `fs.promises`; gửi `replayId` sau khi ghi xong hoặc cho client thử lại khi nhận 404 trong vài giây đầu.
15. **Báo replay cụt.** Khi chạm trần, ghi một điểm nhấn "replay bị cắt" và giảm tần số ghi xuống 10 Hz thay vì bỏ hẳn.
16. **Killcam đúng người.** Server gửi `killer` (id người đánh cuối trong ba giây) cùng sự kiện rơi khỏi map; client dùng id đó, chỉ đoán khi không có.
17. **Trình sửa bản đồ mượt.** Khi kéo chỉ dựng lại hình xem trước; chạy `validateCustomSpec` đầy đủ (gồm liên thông) khi thả chuột, có hoãn 200 ms.
18. **Chọn hộp ở góc đối xứng.** Khi bấm, xoay điểm bấm về góc phần tư gốc (theo `sym4`) trước khi dò hộp, nên bấm góc nào cũng chọn được hộp gốc.
19. **Hậu quả gỡ hàng rào.** Kiểm bot: chạy `balance-v4.ts` và đếm số lần bot tự rơi không do bị đánh; nếu nhiều, thêm vùng cấm mép cho bot. Rà các map xem két, điểm hồi sinh, điểm thả rương có nằm sát mép không. Chạy lại cân bằng và cập nhật §8.1 của V3.
20. **Mép map giữ như hiện tại (chủ dự án chọn hướng B).** Không dời vật trang trí, không thêm hàng rào: mép trống thì rơi, mép có vật thì chắn, mỗi map một kiểu. Việc còn lại: đổi `fence.test.ts` thành kiểm "không còn hàng rào bao quanh do code dựng" và ghi lại số hướng rơi được của từng map làm mốc, để lần sau có map đổi mà không ai biết thì test báo. Ghi một dòng trong sách hướng dẫn: có mép rơi được, có mép bị vật cản chắn.

**P2**

21. **Sửa nội dung sách.** Sửa các mục Kho Báu và két, Chiến đấu, Mẹo ở cả năm ngôn ngữ theo đúng code. Nên sinh các con số từ hằng số trong `constants.ts` thay vì viết tay để không lệch về sau.
22. **Thống nhất tên bản đồ.** Lấy tên từ `MAPS[id].name` rồi dịch qua từ điển, không viết riêng trong sách.
23. **Tắt ping thì tắt cả tiếng.** Kiểm `settings.showPings` trước khi gọi `sfx`.
24. **Bỏ vòng dò vị trí.** Đặt hai nút vào cùng hàng với nút menu bằng CSS, hoặc chỉ dò khi nhận sự kiện `bb:screen` và `resize`.
25. **Kiểu dữ liệu replay.** Thêm hàm công khai `GameScene.animalPos(id)`.
26. **Test treasure ổn định.** Tìm chỗ dựa vào thời gian thực, chuyển sang đếm tick; trong `run-all.mjs` cho chạy lại một lần trước khi báo lỗi và ghi rõ là đã chạy lại.
27. **Đồng bộ repo.** So từng file lệch; nếu chỉ là xuống dòng thì thêm `.gitattributes`; nếu khác nội dung thì chọn bản đúng. Từ nay đồng bộ bằng `git diff --name-only` giữa hai mốc commit, kèm so checksum toàn repo sau mỗi lần.
28. **Kiểm chứng thực tế.** Thử MediaRecorder trên Chrome và Firefox; thử trình sửa bản đồ trên điện thoại; chơi Đại tiệc với ít nhất ba người thật; nhờ người bản ngữ đọc sách hướng dẫn.

### 7.3 Thứ tự làm

| Đợt | Nội dung | Ước lượng |
|---|---|---|
| 1 | P0: 1, 2, 3, 4 | 1–2 ngày |
| 2 | P1 ảnh hưởng luật chơi: 6, 7, 10, 11, 19, 20 | 2–3 ngày |
| 3 | P1 còn lại: 5, 8, 9, 12–18 | 3–4 ngày |
| 4 | P2: 21–28 | 2 ngày |

Quyết định của chủ dự án (23/11/2026): mục 3 là thưởng thùng vũ khí cho đội hạ gục; mục 9 là đấm hụt vẫn mất lượt. mục 20 là hướng B, giữ mép map như hiện tại.

---

## 8. Rà soát tối ưu đa góc & kế hoạch thiết kế game

> Rà ngày 24/11/2026 trên bản `1a65cf2`. Đây là **kế hoạch**, chưa sửa code.
> Khung rà soát lấy từ bốn bộ nguyên tắc: phát triển game trên trình duyệt (tải, PWA, âm thanh, tab ẩn), game nhiều người chơi (server quyết định, đồng bộ, băng thông, chống gian lận), engine game web (vòng lặp, va chạm, điều khiển, xử lý mất ngữ cảnh WebGL) và game 3D (draw call, bóng đổ, LOD, va chạm đơn giản, camera).
> Ưu tiên: **P0** ảnh hưởng nhiều người chơi hoặc rủi ro vận hành · **P1** lợi rõ, đo được · **P2** dọn dẹp, chuẩn bị mở rộng.

### 8.1 Số liệu đo được

| Hạng mục | Số đo | Cách đo |
|---|---|---|
| JS ban đầu | `main` 293 KB (119 KB gzip), Three.js 677 KB, `scene` 121 KB | `vite build`, đọc `dist/assets` |
| Rapier phía client | 4.3 MB (1.65 MB gzip), tải ngầm cho **mọi người chơi** chỉ để làm ragdoll hình ảnh | `main.ts` gọi `initRagdoll()` lúc rảnh |
| Ví Solana | 288 KB, đã tách tải khi cần | `wallet.ts` dùng `import()` |
| Mô hình thú | 7.4 MB file JSON chứa toạ độ đỉnh dạng chữ, cộng 1.8 MB ảnh JPG | `public/assets/animals` |
| Đạo cụ map | 196 file GLB, 7 MB, **không nén** Draco hay Meshopt, ảnh trong GLB không dùng KTX2 | đọc `extensionsUsed` của từng GLB |
| Âm thanh | 27 file, chỉ có định dạng Ogg; nhạc menu 448 KB | `public/assets/audio` |
| Tổng thư mục asset | 20 MB | `du` |
| Server, một trận | trung bình 0.38 ms mỗi tick 60 Hz với 4 người, 0.34 ms với 8 người; tick chậm nhất 126 ms (lần đầu chạy) | chạy `Match.tick` 3 600 lần trên máy làm việc 2 nhân |
| Snapshot | khoảng 217 byte với 4 người, 425 byte với 8 người, gửi 20 lần mỗi giây | cùng phép đo trên |
| Client trên máy chủ dự án | FPS 39, 64 draw call, 83 nghìn tam giác, tỷ lệ điểm ảnh 1.25 (ảnh chụp màn kết thúc, chưa rõ cấu hình máy) | dòng thông số F3 |

Chưa đo: thời gian tải lần đầu trên mạng 4G, FPS trên điện thoại tầm trung, bộ nhớ GPU, thời gian khung hình theo từng phần (cảnh, bóng đổ, hậu kỳ, giao diện).

### 8.2 Rà soát theo từng góc

#### A. Tải trang và asset

| # | Mức | Vấn đề | Việc cần làm | Đo khi xong |
|---|---|---|---|---|
| A1 | P0 | Rapier 1.65 MB gzip tải về cho mọi người chỉ để ragdoll hình ảnh, tốn dữ liệu di động | Chỉ tải khi cài đặt đồ hoạ Cao và không phải mạng tiết kiệm (`navigator.connection.saveData`); mặc định trên điện thoại dùng ragdoll lò xo sẵn có | Dung lượng tải lần đầu trên điện thoại giảm khoảng 1.6 MB |
| A2 | P0 | Mô hình thú là JSON chữ 7.4 MB | Chuyển sang nhị phân: Float32 rồi lượng tử hoá Int16, gói thành GLB có Meshopt hoặc một file `.bin`; chỉ tải thú có trong trận, thú còn lại tải khi mở màn chọn thú | Tổng mô hình thú dưới 1.5 MB, tải trận đầu dưới 2 MB |
| A3 | P1 | 196 GLB đạo cụ không nén | Chạy `gltf-transform` với Meshopt và lượng tử hoá, thêm `MeshoptDecoder` vào bộ tải; giữ bản gốc trong `assets-src` | Thư mục `props` từ 7 MB xuống còn khoảng 2 MB |
| A4 | P1 | Ảnh JPG, PNG chưa nén GPU | Ảnh lớn (bầu trời, da thú) chuyển KTX2 Basis; icon giao diện giữ PNG, gộp thành sprite sheet | Bộ nhớ GPU giảm, đo bằng `renderer.info.memory` |
| A5 | P1 | Chỉ có Ogg; cần kiểm trên Safari iOS cũ | Xuất thêm bản AAC `.m4a`, chọn bằng `canPlayType`; nhạc menu tải sau cùng, không chặn vào game | Có tiếng trên Safari iOS 15 trở lên |
| A6 | P1 | Không có chỉ báo tải theo phần trăm thật | Màn hình tải hiện tiến độ theo byte của gói cần cho trận | Người chơi thấy tiến độ |
| A7 | P2 | Bộ chia gói đặt tên chunk Three.js là `animtune`, khó theo dõi | Đặt `manualChunks` rõ ràng: `three`, `rapier`, `solana`, `game` | Tên chunk dễ đọc trong báo cáo build |

#### B. Render 3D

| # | Mức | Vấn đề | Việc cần làm | Đo khi xong |
|---|---|---|---|---|
| B1 | P0 | Chưa có số đo khung hình theo phần, khó biết chậm do đâu | Thêm chế độ đo F3 mở rộng: thời gian cảnh, bóng đổ, hậu kỳ, giao diện, dùng `EXT_disjoint_timer_query` khi có | Có bảng ngân sách §8.4 cho từng máy mẫu |
| B2 | P1 | Viền nhân vật dùng lưới phụ cho từng bộ phận (31 chỗ gọi `withOutline`), mỗi bộ phận thành hai draw call | Gộp lưới các bộ phận tĩnh của một thú thành một lưới trước khi tạo viền, hoặc chuyển viền sang hậu kỳ dựa trên độ sâu | Draw call mỗi thú giảm khoảng một nửa |
| B3 | P1 | Hậu kỳ có Bloom, mờ chuyển động, chỉnh màu, OutputPass; trên điện thoại vẫn chạy nhiều lượt toàn màn hình | Mức Thấp và Vừa tắt Bloom, gộp chỉnh màu vào OutputPass bằng một shader | FPS điện thoại tăng, đo ở 844×390 |
| B4 | P1 | Bóng đổ 2048 trên máy tính, 1024 trên điện thoại, mọi bộ phận thú và đạo cụ đều đổ bóng | Đạo cụ tĩnh nướng sẵn bóng vào ảnh sàn hoặc dùng bóng tròn giả; chỉ thú và rương đổ bóng thật; cập nhật bản đồ bóng 30 lần mỗi giây trên điện thoại | Thời gian bóng đổ giảm, đo bằng B1 |
| B5 | P1 | Đạo cụ lặp lại (thùng, cây, đèn) dựng thành từng lưới riêng | Dùng `InstancedMesh` theo loại đạo cụ khi dựng map (xu và hạt hiệu ứng đã làm cách này) | Draw call map giảm, đo bằng `renderer.info` |
| B6 | P1 | Chưa có LOD | Đạo cụ ở xa và thú ở xa dùng lưới thấp; tên trên đầu ẩn khi quá xa | Tam giác hiển thị giảm khi nhìn toàn map |
| B7 | P0 | Không xử lý mất ngữ cảnh WebGL; trên điện thoại khi chuyển app rồi quay lại có thể màn đen | Lắng nghe `webglcontextlost` và `webglcontextrestored`, dừng vòng lặp, dựng lại vật liệu và bản đồ bóng, báo người chơi | Thử bằng `WEBGL_lose_context`, game tự hồi phục |
| B8 | P2 | Tỷ lệ điểm ảnh tự điều chỉnh đã có nhưng ngưỡng chỉnh tay | Gắn vào số đo B1: giữ thời gian khung dưới ngân sách thay vì dựa vào FPS | Khung hình ổn định hơn |

#### C. Code và kiến trúc client

| # | Mức | Vấn đề | Việc cần làm | Đo khi xong |
|---|---|---|---|---|
| C1 | P1 | Dịch tự động bằng `MutationObserver` duyệt mọi nút chữ mới, chạy tới khoảng 50 biểu thức chính quy cho mỗi nút; HUD cập nhật 20 lần mỗi giây nên có thể tốn đáng kể | Gắn `data-no-i18n` cho HUD, chuỗi HUD dịch thẳng bằng hàm `t()`; đo trước và sau bằng Performance panel | Thời gian xử lý giao diện mỗi khung giảm |
| C2 | P1 | HUD dựng lại bằng `innerHTML` mỗi snapshot | Chỉ cập nhật phần tử có giá trị đổi (`textContent`, thuộc tính style) | Ít tạo nút DOM mới, ít GC |
| C3 | P1 | Không tạm dừng khi tab ẩn: âm thanh vẫn chạy, snapshot vẫn dồn vào bộ đệm | Bắt `visibilitychange`: tạm dừng AudioContext, xoá bộ đệm nội suy khi quay lại, báo server người chơi đang vắng để bot đỡ | Quay lại tab không giật |
| C4 | P2 | `scene.ts` 1 812 dòng, `match.ts` 1 785 dòng, khó sửa an toàn | Tách theo hệ thống: `scene/` (thú, map, hiệu ứng, camera), `match/` (vật lý, rương, chiến đấu, lõi, Đại tiệc) | Mỗi file dưới 600 dòng, test vẫn qua |
| C5 | P2 | Các vòng `setInterval` dò vị trí nút sách và nút ngôn ngữ chạy suốt | Đặt bằng CSS hoặc chỉ tính lại khi đổi màn hình và đổi kích thước | Không còn hẹn giờ chạy nền |
| C6 | P2 | Pool đối tượng mới có cho xu và hạt hiệu ứng | Dùng pool cho số bay, ping, vệt, biểu tượng trên đầu | Ít GC khi đánh nhau đông |

#### D. Mạng và đồng bộ

| # | Mức | Vấn đề | Việc cần làm | Đo khi xong |
|---|---|---|---|---|
| D1 | P1 | Snapshot gửi đầy đủ mỗi lần (217 đến 425 byte, 20 lần mỗi giây) | Nén delta theo snapshot đã được xác nhận: chỉ gửi người chơi đổi trạng thái, vị trí gửi chênh lệch Int16 | Băng thông xuống giảm 40–60% khi đứng yên nhiều |
| D2 | P1 | Hướng nhìn (`by`) và thời điểm nhìn (`viewTime`) do client gửi được server dùng cho chảo và tua ngược va chạm | Giới hạn `viewTime` trong cửa sổ tua tối đa đã định, kiểm `by` không lệch quá xa hướng di chuyển thật | Test gửi giá trị sai bị kẹp lại |
| D3 | P1 | Chưa có test mạng xấu: mất gói, đảo thứ tự, ngắt kết nối giữa chừng | Thêm proxy giả lập trễ 150 ms, mất 5% gói, rung 30 ms vào bộ test e2e | Không lệch vị trí quá 0.3 m khi mất gói 5% |
| D4 | P2 | Tin JSON cho sự kiện, chat, thẻ lõi | Giữ JSON (ít, không gấp); chỉ chuyển nhị phân nếu D1 đo thấy đáng | — |
| D5 | P2 | Dự đoán leo mép và rương nặng đã có; thể lực và tóm người chưa dự đoán | Xem mục 7, lỗi 5 | — |

#### E. Server và vận hành

| # | Mức | Vấn đề | Việc cần làm | Đo khi xong |
|---|---|---|---|---|
| E1 | P0 | `WebSocketServer` không đặt `maxPayload`, mặc định cho phép tin tới 100 MB | Đặt `maxPayload` khoảng 16 KB, ngắt kết nối khi vượt; giới hạn số kết nối mỗi IP | Test gửi tin 1 MB bị ngắt |
| E2 | P0 | Mọi phòng chạy chung một luồng Node; nén replay đồng bộ và ghi file đồng bộ chặn mọi phòng | Nén và ghi bất đồng bộ (mục 7, lỗi 14); về sau chạy mỗi nhóm phòng trong `worker_threads` | Tick chậm nhất khi kết thúc trận dưới 5 ms |
| E3 | P1 | Không có trần số phòng; 0.35 ms mỗi tick cho thấy một nhân chịu được khoảng 30–40 phòng nhưng chưa thử | Bài thử tải 40 phòng bot; đặt trần phòng theo kết quả; xuất số đo tick trung bình, tick chậm nhất, số phòng ra `/api/health` | Biết sức chứa thật mỗi nhân |
| E4 | P1 | Hồ sơ người chơi, thử thách, mỹ phẩm, thanh toán lưu bằng cách ghi đè cả file JSON | Chuyển sang SQLite (một file, ghi theo giao dịch); thanh toán ghi theo chữ ký giao dịch là khoá duy nhất để không cấp trùng | Không mất dữ liệu khi tắt máy chủ đột ngột |
| E5 | P1 | Khởi động lại máy chủ làm mất mọi trận đang chơi | Khi tắt: ngừng nhận phòng mới, đợi trận đang chơi kết thúc tối đa 5 phút, báo người chơi | Triển khai không cắt trận |
| E6 | P2 | Tick chậm nhất lần đầu 126 ms | Chạy khởi động nóng một trận giả lúc server mở | Trận đầu tiên không khựng |

#### F. Điều khiển, âm thanh và điện thoại

| # | Mức | Vấn đề | Việc cần làm | Đo khi xong |
|---|---|---|---|---|
| F1 | P1 | Mở khoá âm thanh đã có; chưa tạm dừng khi ẩn tab | Xem C3 | — |
| F2 | P1 | Tay cầm có hỗ trợ nhưng chưa có bảng gán nút và chưa hiện gợi ý nút tay cầm | Bảng gán nút trong Cài đặt; khi phát hiện tay cầm thì đổi biểu tượng gợi ý | Chơi hết trận chỉ bằng tay cầm |
| F3 | P1 | Chưa thử trên điện thoại thật (đã ghi từ V3) | Thử trên một máy Android tầm trung và một iPhone đời cũ: FPS, nhiệt, pin sau 10 phút | Có số đo §8.4 |
| F4 | P2 | Service worker lưu đệm kiểu có gì lưu nấy, không giới hạn, không tải trước | Tải trước gói tối thiểu khi cài; giới hạn bộ đệm asset; đổi phiên bản bằng mã băm build thay vì tăng số tay | Chơi lại khi mất mạng ngắn, cập nhật không cần tải lại cứng |

#### G. Kiểm thử và đo lường

| # | Mức | Việc cần làm |
|---|---|---|
| G1 | P1 | Bài đo hiệu năng tự động bằng trình duyệt headless: tải map, chạy 60 giây camera bay, ghi thời gian khung trung bình và phần trăm 95; chạy trong CI để báo khi chậm đi |
| G2 | P1 | Báo cáo dung lượng build trong CI, báo khi gói ban đầu vượt ngân sách |
| G3 | P1 | Thu số liệu từ người chơi thật (có đồng ý): FPS trung bình, thiết bị, thời gian tải, ping; gửi về `/api/telemetry` lúc hết trận |
| G4 | P2 | Bài thử tải server (E3) và bài thử mạng xấu (D3) |

### 8.3 Kế hoạch thiết kế game

#### Trụ cột thiết kế
1. **Hỗn loạn vui nhộn, dễ đọc**: vật lý gây cười nhưng người chơi luôn hiểu chuyện gì vừa xảy ra và vì sao.
2. **Trận ngắn, nhiều khoảnh khắc**: trận 5 đến 8 phút, mỗi phút có một tình huống đáng nhớ (thả rương, cướp két, treo thưởng, sự kiện).
3. **Phối hợp không cần nói chung ngôn ngữ**: ping, chat nhanh, chuyền rương là công cụ chính.
4. **Công bằng**: server quyết định, vật phẩm trả tiền chỉ để trang trí.

#### Vòng chơi
- **Vòng 30 giây**: tìm rương, giành rương, chạy về két hoặc chặn kẻ đang chạy.
- **Vòng một trận**: ba đợt thẻ lõi chia trận thành đầu, giữa, cuối; sự kiện hỗn loạn chen giữa; cao trào ở thêm giờ hoặc đá luân lưu.
- **Vòng dài**: thử thách ngày và tuần, album thú, mở khoá trang phục, bản đồ cộng đồng.

#### Việc thiết kế cần làm

| # | Mức | Hạng mục | Kế hoạch |
|---|---|---|---|
| T1 | P0 | Hướng dẫn chơi lần đầu | Trận tập 2 phút với bot, từng bước: di chuyển, nhặt rương, bán, đấm, tóm, bám mép; xong thì mở chơi thường. Sách hướng dẫn hiện có giữ làm tra cứu |
| T2 | P0 | Vào trận nhanh | Nút Chơi ngay: ghép vào phòng công khai đang chờ hoặc tạo phòng có bot, dưới 10 giây vào trận. Luồng 4 bước hiện tại giữ cho người muốn tuỳ chỉnh |
| T3 | P1 | Đọc trận | Quy ước màu thống nhất: đội dùng 4 màu chính, nguy hiểm màu đỏ cam, phần thưởng màu vàng, rương nguyền màu tím. Mũi tên chỉ hướng rương ngoài màn hình; thanh bán hiện trên đầu người bán cho mọi người thấy |
| T4 | P1 | Cảm giác đòn đánh | Dừng khung hình ngắn 40–60 ms khi trúng đòn mạnh, rung camera theo lực, âm thanh theo vật liệu, số trên đầu khi choáng |
| T5 | P1 | Nhịp trận | Dùng `balance-v4` và số liệu thật (G3) để chỉnh: thời điểm thả rương, tần suất thùng vũ khí, sức mạnh thẻ lõi; mục tiêu đội dẫn ở phút 2 thắng dưới 70% |
| T6 | P1 | Ghép trận | Ghép theo vùng ping trước, sau đó theo trình độ (điểm Elo ẩn) khi đủ người; bot lấp chỗ nhưng ghi rõ "bot" |
| T7 | P1 | Điện thoại | Nút cảm ứng tuỳ chỉnh vị trí và kích thước; chế độ một tay cho màn dọc; tự hạ đồ hoạ khi máy nóng |
| T8 | P1 | Trợ năng | Chế độ cho người mù màu (thêm biểu tượng cho từng đội ngoài màu), cỡ chữ giao diện, tắt rung camera và nháy sáng |
| T9 | P2 | Bản sắc hình ảnh | Bảng quy cách nghệ thuật: tỷ lệ thú, độ dày viền, bảng màu theo từng map, phong cách icon Kenney cho mọi giao diện mới |
| T10 | P2 | Âm thanh | Nhạc nền đổi theo nhịp trận (bình thường, cao trào, thêm giờ); mỗi hành động chính có âm thanh riêng dễ nhận |
| T11 | P2 | Giữ chân | Mùa 6 tuần với chủ đề riêng, bản đồ mới và bộ trang phục; bảng xếp hạng bạn bè |
| T12 | P2 | Khán giả | Giữ theo kế hoạch §2 (xem, dự đoán, donate) |

### 8.4 Ngân sách hiệu năng

| Chỉ số | Máy tính | Điện thoại tầm trung |
|---|---|---|
| Tải lần đầu tới khi vào trận | dưới 5 giây trên cáp quang | dưới 10 giây trên 4G |
| Dung lượng tải lần đầu | dưới 4 MB | dưới 3 MB |
| Khung hình | 60 FPS, phần trăm 95 dưới 20 ms | 45 FPS trở lên, phần trăm 95 dưới 28 ms |
| Draw call trong trận | dưới 150 | dưới 100 |
| Tam giác hiển thị | dưới 300 nghìn | dưới 120 nghìn |
| Bộ nhớ GPU | dưới 300 MB | dưới 150 MB |
| Băng thông xuống mỗi người | dưới 10 KB/s | dưới 10 KB/s |
| Tick server mỗi phòng | trung bình dưới 1 ms, chậm nhất dưới 5 ms | — |

### 8.5 Thứ tự làm

| Đợt | Nội dung | Ước lượng |
|---|---|---|
| 1 | Đo trước khi tối ưu: B1, G1, G2, F3; vá rủi ro vận hành E1, E2, B7 | 3–4 ngày |
| 2 | Giảm tải: A1, A2, A3, A5, A7 | 4–5 ngày |
| 3 | Render: B2–B6, B8, C1, C2, C3 | 5–7 ngày |
| 4 | Mạng và server: D1–D3, E3–E6, E4 | 5–7 ngày |
| 5 | Thiết kế: T1, T2 rồi T3–T8 | 2–3 tuần |
| 6 | Dọn dẹp và mở rộng: C4–C6, F4, T9–T11, A4 | theo lịch mùa |

Nguyên tắc: mỗi mục tối ưu phải có số đo trước và sau theo bảng §8.4; mục nào không cải thiện thì hoàn lại.

---

## 11. Kết quả triển khai (cập nhật cuối đợt 2)

Kiểm thử: bộ `apps/server/test/run-all.mjs` (28 bộ, gồm `server-proc`, `quick`, `badnet` mới), `tsc` sạch web + server, `npm run build` thành công, gói tải ngay 453 KB gzip (ngân sách 480 KB). Kiểm trên trình duyệt thật (Playwright/Chrome, SwiftShader): khán giả, luyện tập, vào nhanh, giao diện điện thoại ngang, mất/khôi phục context WebGL.

**Đã làm và đã test**
- §7: sửa các lỗi #1–#26. §2 K1–K6: chế độ khán giả và dự đoán.
- Giao diện gọn: menu chính giữ nguyên theo yêu cầu; luồng "Vào chơi" từ 4 bước còn 2 bước (Bạn → Phòng, bản đồ chọn trong phòng chờ); nút **Chơi ngay** và **Luyện tập** ở bước 1; phòng chờ chia 3 tab (Trận đấu / Phòng / Thú); dùng bộ GUI, HUD, icon Kenney sẵn có.
- T1 hướng dẫn bằng bot (`practice`, 6 bước tự nhận biết, có bản cảm ứng); T2 vào nhanh (`quick`: ghép phòng công khai đang chờ nhiều người nhất, không có thì dựng phòng bot và tự bắt đầu sau 4 giây; test đo 5 giây); T6 một phần: ưu tiên phòng đông, bot luôn ghi rõ "Bot".
- T3: mũi tên rương nguyền màu tím, quy ước màu nguy hiểm/phần thưởng; T4: dừng khung hình 45–60 ms khi trúng đòn gần mình, rung camera; T7: cỡ nút cảm ứng, thẻ chọn lõi không đè nút trên điện thoại ngang; T8: giảm rung/nháy (theo cả `prefers-reduced-motion`), ký hiệu hình cho từng đội (HUD và tên trên đầu), cỡ giao diện.
- §8: A1, A2 (7,5 → 2,5 MB), A6 (thanh tiến độ tải thật), A7, B1, B3, B4 (bóng 30 Hz trên điện thoại), B5 (gộp lưới đạo cụ và thùng tĩnh theo ô 20 m: draw call 267 → 205, tam giác 105k → 76k trên Harbor, mức Vừa), B6 (ẩn tên xa), B7 (đã thử bằng `WEBGL_lose_context`: mất rồi tự hồi phục), C2, C3, C5, D2, D3 (proxy trễ 150±30 ms, mất 5% snapshot: nhận 18,6 snapshot/s, vẫn di chuyển được), E1, E3 (40 phòng × 8 thú: 12,8 ms/16,7 ms mỗi tick, trần phòng đặt 40, `/health` có số liệu), E5 (tắt êm, ghi nốt hồ sơ), E6 (warm-up 0,4 s), F2 (bảng tay cầm), F4 (bộ đệm service worker theo mã băm build, giới hạn 600 mục), G1 (`scripts/perf-headless.py`), G2 (`scripts/size-report.mjs`), G3 (telemetry ẩn danh, mặc định tắt, người chơi tự bật).
- Lỗi tìm ra khi test: gửi tin quá lớn làm sập server (đã sửa).

**Không làm / chưa đo được — báo thẳng**
- #28 (thiết bị thật), đo FPS điện thoại, 4G thật; donate SOL (K7–K9).
- Âm thanh và hình ảnh mới (T9, T10, A3 nén GLB, A4 KTX2, A5 m4a), mùa 6 tuần (T11): không làm theo yêu cầu.
- Đã làm thêm (đợt cuối): K7 donate (SOL + memo, pari-mutuel không liên quan, người chơi không donate được), K8 trang overlay OBS (`overlay.html`, khoá overlay), K9 lệnh `donate` Anchor + sự kiện `Donated` + Blinks, B8 phát hiện máy nóng → hạ độ phân giải theo p95, C1 memo dịch (nhanh gấp 16 lần), C6 dùng lại canvas bong bóng chat/emote (đã chụp kiểm tra emote), D1 snapshot delta XOR + RLE (−66% băng thông mẫu bot), E4 SQLite (`node:sqlite`, WAL), T5 quét cân bằng bằng bot (đội dẫn ở phút 2 thắng 33–67% tùy cấu hình, giữ hằng số hiện tại), T6 ghép trận theo vùng + Elo, T7 chế độ một tay + trang chỉnh vị trí/kích thước nút, giao diện khán giả/donate dùng bộ GUI + HUD + icon của pack, nút vuông.
- Làm một phần: B2 (gộp viền các khối bản đồ tĩnh thành một lưới: draw call Harbor 205 → ~197, vẫn cao hơn ngân sách 150; viền từng bộ phận nhân vật chưa gộp), C4 (tách `scene-kit.ts` ~440 dòng khỏi `scene.ts` và `match-types.ts` khỏi `match.ts`; lớp `GameScene`/`Match` vẫn lớn), C6 (mới dùng lại bong bóng; chưa gom pool cho ping/toast).
- Chưa kiểm chứng: đường donate on-chain K9 và POST Blinks (không có RPC/validator), luồng ví thật, dữ liệu cân bằng chỉ từ bot, hiệu năng chỉ đo trên SwiftShader, `node:sqlite` còn ExperimentalWarning.
- Bỏ qua theo yêu cầu: A3, A4, A5, T9–T11, #28.
- `balance-v4` (bot): bounty chưa giảm cầu tuyết (đội dẫn phút 2 thắng 72% → 94%, mẫu 16–19 trận); cần thử với người thật.
- Hiệu năng đo bằng SwiftShader (CPU) nên FPS/ms không đại diện GPU thật; chỉ draw call và tam giác là so sánh được. Script đo hiện luôn dùng map mặc định (Harbor).
- `editor.html` (nội bộ) vẫn đọc JSON thú, bản `dist` đã bỏ JSON nên editor chỉ chạy ở chế độ dev.

### 11.x Bổ sung: thu nhỏ HUD điện thoại + trang "Bố cục giao diện"
- Điện thoại: nút xã hội `.tb.sm` 26px, nút hành động 40px, nút cài đặt 26px, tất cả vuông (`aspect-ratio:1`); nút ngôn ngữ/sách ẩn trong trận.
- Trang Bố cục (Cài đặt → Bố cục): kéo thả + thanh cỡ 50–200% cho từng phần tử HUD và nút cảm ứng, lưu riêng "Máy tính"/"Điện thoại" (`localStorage bb.layout`), đặt lại từng mục/tất cả, Esc/Xong để thoát. Kiểm thử bằng Playwright 1280x720 và 844x390 cảm ứng (kéo minimap, lưu, áp lại). Chưa thử trên máy thật.

## 12. Nút thứ 7 "Xem trận" + chuẩn bị deploy thử (25/11)
- Menu có thêm "Xem trận" (icon `eye`). Màn mới liệt kê trận public đang chơi (trận private chỉ hiện cho cùng mạng): thẻ nổi bật (Hype cao nhất) + lưới thẻ, mỗi thẻ có thumbnail map, thời gian còn lại, két 4 đội, thanh Hype, số khán giả, nhãn có/không donate, nút Xem. Tab: Tất cả / Có donate / Sắp kết thúc. Thoát khi đang xem → quay lại danh sách.
- Server: `listLive` → `live` (`apps/server/src/live.ts`), `GET /api/live`; test `live.test.ts`.
- Dùng khung/nút/icon của pack GUI; menu 7 nút thu gọn trên màn ngang điện thoại (đã chụp 844×390 và 667×375).
- Deploy thử: `deploy/docker-compose.yml` (game + Caddy HTTPS), `deploy/Caddyfile`, `deploy/.env.example`. Tên miền để trống (`DOMAIN=localhost`) cho tới khi có.
- Chưa kiểm chứng: thẻ trận trên màn điện thoại khi có trận thật, thoát-về-danh-sách bằng thao tác thật, docker compose chưa chạy (máy này không có Docker).
