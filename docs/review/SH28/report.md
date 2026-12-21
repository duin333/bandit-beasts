# SH28 — Cài đặt trong trận và Studio streamer

Nghiệm thu ước tính 96/100.

- [x] 40/40 · 4 tab nằm trọn trong hàng riêng ở 873 × 813 và 844 × 390 cảm ứng, không tràn chữ hoặc bị che tại tâm. Chuyển từ Âm thanh sang Hiển thị.
- [x] 36/40 · Chủ phòng mở và đóng hộp thoại Studio từ chọn thú, HUD và Cài đặt. Chỉ kiểm tra giao diện chủ phòng, chưa phát trực tiếp và chưa kiểm tra màn khách.
- [x] 20/20 · Phòng chờ giữ nền tĩnh, vào trận Cam Ranh thành công. [Số đo](browser.json) 64 draw calls, 454.283 tam giác, p50/p95 16,7/16,9 ms trong trận. Không lỗi console, mạng hoặc shader. Còn cảnh báo TSL.NormalNode thiếu normal đã có trước.

Đạt npm run typecheck, npm run build, các bài tsx creator-ws, lobby-skin, b-ui-i18n và node --import tsx scripts/sh-capture.mts --hardware --maps=cam_ranh_sub --modes=last_stand --lobby --out-dir=docs/review/SH28.

![Kích thước báo lỗi](settings-873.png)
![Ngang cảm ứng](settings-844.png)
![Chọn thú](lineup.png)
![Studio mở từ chọn thú](studio-lineupStudio.png)
![Studio mở từ cài đặt](studio-msetStudio.png)
