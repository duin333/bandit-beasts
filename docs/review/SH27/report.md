# SH27 — Phòng chờ và nút Studio

Ước tính đạt 96/100 theo checklist SH27, Chrome 1280 × 720, Last Stand Cam Ranh.

- [x] 25/25 · Phòng chờ dùng ảnh menu có sẵn. Chỉ nút Studio trong bảng phòng hiển thị.
- [x] 25/25 · Đếm từ khi tạo phòng qua cập nhật người chơi và bỏ phiếu. Không gọi buildMap hoặc renderFrame của map. Trong phòng chờ animateMap cũng bằng 0. Đội hình dùng cảnh riêng.
- [x] 25/25 · Chọn đội hình, bỏ phiếu và vào trận với người chơi thứ hai thành công. Nút trong trận giữ biểu tượng, đúng một nhãn Studio streamer.
- [x] 21/25 · [Số đo](browser.json) trong trận có 67 draw calls, 462.613 tam giác, p50/p95 16,7/16,8 ms. Không có lỗi console, mạng hoặc shader. Hai cảnh báo có từ trước về powerPreference và normal. Chưa đo thiết bị di động hay luồng LIVE thực.

npm run typecheck, npm run build và các test tsx lobby-skin, creator-ws, b-ui-i18n đều đạt. Chạy node --import tsx scripts/sh-capture.mts --hardware --maps=cam_ranh_sub --modes=last_stand --lobby --out-dir=docs/review/SH27 thành công.

![Phòng chờ](lobby.png)
![Đội hình](lineup.png)
![Bỏ phiếu](vote.png)
![Studio trong trận](cam_ranh_sub-last_stand-play.png)
