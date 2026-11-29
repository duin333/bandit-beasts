# Checkpoint B1 — hoàn tất

Ngày kiểm tra: 29/11/2026. Đã hoàn tất B1.1, B1.2 và B1.3; dừng tại đây theo
yêu cầu mới nhất của người dùng, không tiếp tục checkpoint khác.

## Kết quả

| Mục | Kết quả và bằng chứng |
| --- | --- |
| B1.1 — Serial và nguồn gốc | Cấp serial atomic, kiểm concurrency/cap/exhaustion, merge fid→wallet; Kho đồ và Chợ hiển thị cùng serial/max/season. NFT dùng trần 50, Epic 250 và Legendary không phải NFT 100. [Unit log](b1-regression.log), [UI report](browser/serial-report.json). |
| B1.2 — Socket 3D | **1.200 tổ hợp pass**: 150 vật phẩm × cat/rabbit/bear/elephant × Cửa hàng/trận thật. Kiểm model thật, đúng parent socket, kích thước hữu hạn, vị trí gần nhân vật, tháo trang bị và không chìm vào đầu. [Dữ liệu đầy đủ](browser/socket-report.json). |
| Thumbnail | **130 GLB + 20 NFT** tải thành công; thêm 150 thẻ catalog cũng tải đủ. Không tính ảnh SVG trắng 1px là thumbnail hợp lệ. |
| Texture NFT | **160 phép đọc pixel GPU** (20 NFT × 4 thú × 2 ngữ cảnh) đều có 426–452 màu phân biệt, xác nhận ảnh được render thật. |
| B1.3 — Stream Drop | Server thật, 5 khán giả và OBS thật: khán giả nhận sau **22ms**, banner OBS **64ms**; 10 suất, cửa sổ 30 giây, claim URL cấp đúng rương, duplicate/exhausted bị chặn. [Báo cáo](drop-e2e-report.json), [log](drop-e2e.log). |

## Hai lỗi hiển thị đã sửa khi duyệt checkpoint

1. **Phụ kiện đầu bị chìm trong model.** Socket cũ dùng offset cố định 0.42m từ
   pivot cổ; pivot của pack nằm ở `HEAD_Y=-0.1`, không phải tâm hình học của đầu.
   Regression thực tế đo được khoảng xuyên khoảng 0.79m. Socket mới đo bounds
   đầu/model thật, có khoảng hở cho animation, và đặt đáy model phụ kiện lên socket.
   Lượt cuối đo 112 trường hợp phụ kiện đầu, khoảng hở dương khoảng 0.10–0.12m.
2. **Thẻ NFT chỉ hiện khung màu.** HTML image đã tải và texture đã upload nhưng
   phép đọc GPU chỉ có một màu; kiểm tra `image.complete` không phát hiện được lỗi.
   Loader nay rasterize SVG có sẵn thành CanvasTexture 256×256 trước khi upload.
   Không tạo/vẽ lại artwork. Toàn bộ 20 NFT đã qua phép đọc pixel GPU thực tế.

## Duyệt trực quan

Đã duyệt **40 ảnh** bao phủ bốn loài, năm category (`accessory`, `armor`, `relic`,
`weapon_skin`, `nft`), trong Cửa hàng và trận có tám nhân vật.

- [Gallery](browser/index.html).
- [Contact sheet 40 ảnh](browser/socket-contact-sheet.png).
- [Kho đồ](browser/inventory-serial.png), [Chợ](browser/market-serial.png).

Camera được chỉnh góc trước/sau để kiểm tra; trạng thái trang bị vẫn đi qua server
thật. Item orbit quay quanh nhân vật nên có thể bị che theo góc nhìn tại từng thời
điểm. Slot hand giữ hành vi nhường chỗ khi nhân vật đang cầm vũ khí gameplay.
Vật phẩm vẫn thuần cosmetic, không thêm chỉ số.

## Kiểm tra và tái lập

```powershell
npm run typecheck
npm --workspace=@bb/web run build
node --import tsx apps/server/test/b1-loot-drops.test.ts
node --import tsx scripts/verify-inventory-serial.mts --sockets
node --import tsx scripts/verify-b1-drop.mts
node scripts/capture-b1-gallery.mjs
```

Typecheck server/web, production build, unit/integration B1 và browser audit đều
pass. [Typecheck log](typecheck.log), [build log](browser/socket-build.log),
[socket audit log](browser/socket-audit.log).

Fixture dùng ví SIWS ephemeral và server cô lập với key ký thật của máy bị bỏ
khỏi môi trường. Admin grant chỉ bật cho fixture. Không gửi SOL hoặc mint trả phí
trong các bài kiểm tra B1 này. Frame/icon của giao diện dùng pack hiện có.

Giữ nguyên Byte/bot và `apps/server/src/game/match.ts`. Báo cáo này đóng Checkpoint
B1; không xác nhận mục FPS ổn định liên tục còn mở ở Track A hoặc các cổng
marketplace Devnet/livestream/payout của B2–B4. Theo yêu cầu bổ sung, commit/push
giới hạn ở Checkpoint B1 trên nhánh `codex/checkpoint-b1`; không shutdown.

Nhánh bàn giao dùng worktree và dependency tree riêng để không lấy nhầm mã đang
dang dở từ thư mục chat khác. Các hook CreatorPanel/referral chưa có module trong
commit nền được bỏ khỏi bản B1; các thay đổi mobile đã commit được giữ nguyên.
