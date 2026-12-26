# Wave 6 · Khán giả và livestream

Đối chiếu [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=125-1287) và [FIGMA_HANDOFF.md](../../../FIGMA_HANDOFF.md), mục 4, 5.8 và 6. Chấm theo mức hoàn thành chức năng và bố cục ở hai kích thước yêu cầu. Ước tính **93/100**. Chưa đo sai khác từng pixel, chưa thử trên điện thoại thật hoặc ký giao dịch SOL.

## Nghiệm thu

- [x] 14A/B · Khung 960×500 và 772×304, ba bộ lọc, tổng số người xem, ba cột cùng hàng, hình bản đồ gốc và nút Xem.
- [x] 15A/B · Điểm số, đồng hồ, Fan, Hype, mục tiêu, dự đoán và camera trên hai cỡ màn hình.
- [x] 16A/B · Bốn thao tác từ FREE_CHAOS và mười sự kiện từ DONATE_EVENTS xếp 5×2. Chọn sự kiện rồi gửi lệnh specChaos.
- [x] 26A/B · Bốn đội và trạng thái bị loại, thông tin vòng và hiệu ứng, dự đoán 2×2 và bốn nút cổ vũ rút gọn trên điện thoại ngang.
- [x] Banner dùng mô hình GLB của rương. Số lượt và thời hạn do server cung cấp. Bốn mức SOL lấy từ DONATE.packs, tin nhắn được giữ khi đổi gói.
- [x] Vào trận từ màn Xem trận bằng WebSocket local. Thử 2 đội trên Bến Tre và 4 đội trên Cầu Vàng với bot. Máy chủ phản hồi số lần cổ vũ.

## Ghi chú logic cho Nhật

| Vấn đề | Cách xử lý | Cần lưu ý |
|---|---|---|
| Bốn tên đội và dự đoán dọc chiếm vùng donate | Ở 844×390 chỉ hiện cờ và số đếm, giữ tên đội trong tiêu đề nút. Đáp án bốn đội chia hai hàng | Phòng hai đội vẫn giữ chữ. Câu hỏi dài hoặc nhiều câu dùng cuộn trong thẻ |
| Đồng hồ cập nhật đúng lúc nhấn nút | Giữ nút dự đoán và nhận rương trong DOM khi đếm ngược | Kết quả và quyền nhận vẫn do server xử lý |
| Figma hỏi đội thắng vòng | Hiển thị nguyên câu hỏi từ server, có thể là đội thắng trận | Không đổi điều kiện chốt hay tính điểm |
| Figma ghi 70/30 và Gửi | Đọc hostPct, hasHost, trạng thái ví, thời gian hồi và cờ mở donate | Nếu host chưa liên kết ví thì hiển thị 100% cho dự án. Kiểm tra cấu hình ví quỹ trước khi thử giao dịch |
| Nút Gọi Hỗn Loạn có thêm mười lựa chọn | Giới hạn chiều cao và cho cuộn bên trong bảng, giữ tin nhắn khi đổi gói | Khoảng hồi từ donateCfg được đếm xuống trên client. Máy chủ quyết định khi nào nhận lệnh |
| Bảng điểm danh sách và HUD | Giữ banks từ liveList và scores từ modeState | Hai nguồn này có thể khác nhau ở chế độ tính điểm theo vòng. Nếu cần đồng nhất, bổ sung điểm chế độ vào LiveInfo |
| Dữ liệu mẫu trong Figma | Giữ nguyên cảnh 3D, nhân vật và sprite của game | Góc máy, tên, tỉ số và số khán giả thay đổi theo trận |

## Kiểm tra

- npm run typecheck và npm run build thành công. Vite cảnh báo import hỗn hợp của ui.ts và kích thước chunk lớn.
- Tại apps/server dùng Node test với tsx, test-concurrency=1 và NO_START_AUG=1 theo run-all.mjs. 15/15 qua trong các nhóm crowd, live, donate, b1-loot-drops, stream, stream-room, stream-policy, predict, predict-reset, b-ui-i18n và i18n-coverage. Lần đầu thiếu biến môi trường nên crowd và predict chờ pha chọn lõi.
- Kiểm tra bổ sung drops.test.ts báo 14 sai lệch khi xoay lưới thả kho báu 90° của map factory. Hạng mục này thuộc cân bằng bản đồ. Không sửa map hay giảm điều kiện test. Stream Drop được kiểm tra trong b1-loot-drops và stream.
- Chromium headless dùng WebGL2 qua SwiftShader, chất lượng low và renderScale 0.65. Đo vài khung hình khi chụp, không suy ra FPS của thiết bị thật. Không thấy lỗi shader hoặc exception trong lượt chụp hoàn chỉnh.
- Tám ảnh đối chiếu dùng dữ liệu kiểm thử đưa qua handler của client để tái hiện cùng trạng thái. Các lệnh ví được cô lập. Không mở ví, ký hay chuyển SOL. Ảnh WebSocket riêng dùng trận thật trên local.

| Màn | 1280×720 · FPS / drawCalls / tam giác | 844×390 · FPS / drawCalls / tam giác |
|---|---|---|
| Danh sách | 26 / 0 / 0 | 72 / chưa khởi tạo renderer |
| Khán giả | 1 / 102 / 870406 | 3 / 171 / 572067 |
| Phá Sân | 1 / 77 / 881128 | 3 / 59 / 530981 |
| Donate | 3 / 61 / 202745 | 9 / 54 / 121089 |

Số đo lấy từ renderer.info.render.drawCalls và triangles. Bản chạy phần mềm có tốc độ thấp, đặc biệt với cảnh Bến Tre. Cần đo thêm trên GPU thật. Kiểm tra bounding box ở tám trạng thái không phát hiện dock, bản đồ, bảng điểm, thông tin vòng, đồng hồ, dự đoán và bảng hành động chồng nhau. Các tên dài được rút gọn và giữ tên đầy đủ ở thuộc tính title.

## Cách thử

1. Khi web và backend chạy local, mở [Xem trận với bot](http://localhost:5173/spectator-review.html) và chọn số đội. Trang dev mở một kết nối host, sau đó tải game qua URL watch trong iframe. Tải lại trang để đổi trận.
2. Để thử danh sách, giữ phòng đang chơi và mở [trang chính](http://localhost:5173/) ở tab khác, sau đó bấm Xem trận.
3. Chọn Đạo diễn, thử cổ vũ, đặt điểm Fan và bấm Phá Sân. Kiểm tra Donate khi chưa kết nối ví. Không cần gửi SOL để thử giao diện. Banner nhận rương chỉ hiện khi server phát Stream Drop.

## Ảnh đối chiếu

### Danh sách trận

![Danh sách trận desktop](14-live-1280.png)

![Danh sách trận mobile ngang](14-live-844.png)

### Khán giả

![Khán giả desktop](15-watch-1280.png)

![Khán giả mobile ngang](15-watch-844.png)

### Phá Sân

![Phá Sân desktop](16-chaos-1280.png)

![Phá Sân mobile ngang](16-chaos-844.png)

### Donate và Stream Drop

![Donate và Stream Drop desktop](26-donate-1280.png)

![Donate và Stream Drop mobile ngang](26-donate-844.png)

## Trận trên server local

![Hai đội desktop](live-desktop-2.png)

![Bốn đội desktop](live-desktop-4.png)

![Hai đội ngang](live-ws-2.png)

![Bốn đội ngang](live-ws-4.png)
