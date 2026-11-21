# TESTING — những gì cần bạn kiểm tra trên máy thật

Mình (Claude) đã chạy được: test headless, test on-chain trên **validator local**, và E2E trình duyệt headless (có ví giả lập). Những mục dưới đây cần **máy thật, ví thật, mạng devnet, điện thoại, người chơi thật**, nên mình không tự làm được. Làm theo thứ tự, mục nào lỗi thì chụp màn hình + copy log terminal server gửi lại.

Đánh dấu `[x]` khi xong.

## A. Chạy game trên máy (10 phút)

- [ ] `npm install` chạy không lỗi (Node 20+: kiểm tra bằng `node -v`)
- [ ] `npm test` → thấy 7 dòng ✅
- [ ] `npm run dev:server` + `npm run dev:web` → mở http://localhost:5173, thấy menu
- [ ] Tạo phòng → Bắt đầu → điều khiển được bằng WASD + chuột, đấm (chuột trái) có âm thanh + hạt
- [ ] Nhặt xu, mang về két đội mình (vòng tròn màu ở góc) → điểm tăng
- [ ] Giữ E ở két đội khác 3 giây → cướp được xu, có thông báo
- [ ] Phút đầu có bảng **Chọn Lõi** (phím 1–5), phút 2 có **Sự kiện Hỗn loạn** (phím 7–9)
- [ ] Thử map **Ngân Hàng Trên Mây** (chọn ở menu)
- [ ] Nhấn F3: ping ≈ vài ms, tải xuống ≈ 30–60 kbps

Mẹo: thêm `DEMO_FAST=1` vào lệnh server (`DEMO_FAST=1 npm run dev:server`) để lõi và sự kiện xuất hiện sớm.

## B. Chơi 2 người (15 phút) — quan trọng nhất

- [ ] Bạn tạo phòng, bạn kia vào bằng mã (cùng WiFi: bạn kia mở `http://<IP máy bạn>:5173`)
- [ ] Cả hai thấy nhau di chuyển mượt, đấm/tóm/ném trúng nhau
- [ ] Ghi lại cảm nhận: đấm có "đã" không? Choáng có lâu quá không? Cướp két dễ quá/khó quá? Thú nào mạnh quá?
  → Mấy con số này nằm ở `packages/shared/src/constants.ts` và `animals.ts`, gửi mình nhận xét mình chỉnh.

## C. Điện thoại (10 phút)

- [ ] Mở `http://<IP máy>:5173` trên điện thoại (cùng WiFi), xoay ngang
- [ ] Joystick trái di chuyển được, các nút Đấm/Tóm/Nhảy/Lặn/Két bấm được, vuốt nửa phải xoay camera
- [ ] FPS ổn (F3 không có trên điện thoại → chỉ cần cảm giác có giật không)
- [ ] (Sau khi deploy https) Android: menu trình duyệt → "Cài đặt ứng dụng"; iOS: Chia sẻ → Thêm vào MH chính

## D. Solana devnet (20–30 phút)

Cần cài Solana CLI: https://solana.com/docs/intro/installation (chọn bản 2.x).

1. - [ ] `bash scripts/deploy-devnet.sh`
   - Nếu báo airdrop bị giới hạn: vào https://faucet.solana.com xin SOL cho địa chỉ in ra, rồi chạy lại script.
   - Thành công khi thấy `✅ Xong` và link Explorer của program.
   - [ ] Commit thay đổi `programs/bb_vote/src/lib.rs` + `Anchor.toml` (Program ID mới của bạn).
2. - [ ] (Tùy chọn) `bash scripts/fetch-mpl-core.sh && npm run test:chain` → thấy ✅ bb_vote + ✅ huy hiệu + ✅ skin
3. - [ ] `npm run dev:server` → log có dòng `[env] đã nạp .env`
4. Ví Phantom (trình duyệt máy tính) → Settings → Developer Settings → **Testnet Mode / Devnet**:
   - [ ] Menu game → **Kết nối ví Solana** → ký tin nhắn → hiện ✅ + địa chỉ ví rút gọn
   - [ ] Bấm **Nhận SOL devnet** (hoặc faucet) để ví có ≥ 0.5 SOL
   - [ ] Cửa hàng skin → mua **Neon Đêm** (0.1 SOL) → ký → vài giây sau có thông báo "Đã mint skin" → nút đổi thành "Đang dùng"
   - [ ] Xem NFT trong Phantom (tab Collectibles) hoặc Explorer
   - [ ] Tạo phòng → nhân vật mang màu Neon
5. Vote Sự kiện on-chain (cần 2 trình duyệt / 2 ví):
   - [ ] Trình duyệt 1 tạo phòng và bắt đầu (bật `DEMO_FAST=1` cho nhanh)
   - [ ] Trình duyệt 2 kết nối ví khác → nhập mã → **Xem** → khi hiện Sự kiện Hỗn loạn bấm **+3 phiếu**
   - [ ] Kết quả sự kiện nghiêng về lựa chọn đã mua phiếu; log server có `[chain] init_round` và `[chain] finalize`
6. Huy hiệu vô địch:
   - [ ] Kết nối ví rồi mới tạo phòng, thắng 1 trận (`MATCH_SECONDS=90` + đánh với bot) → thông báo "Đã mint huy hiệu" + link Explorer
7. Chế độ VN:
   - [ ] `PROFILE=vn_demo npm run dev:server` → banner "Bản thử nghiệm – không giao dịch tài sản số", không có nút ví, không có shop
   - [ ] `curl -X POST localhost:2567/api/shop/buy` → `403 FEATURE_RESTRICTED_REGION`

## E. Model thú thật (tùy chọn)

- [ ] Chọn 1 pack thú CC0 (xem `apps/web/public/models/README.md`), gửi mình tên pack/link → mình nối vào.

## Gửi lại cho mình

- Mục nào ❌: ảnh chụp màn hình + 20 dòng cuối log server + log Console trình duyệt (F12)
- Cảm nhận mục B để mình cân bằng lại
- Program ID devnet sau mục D.1
