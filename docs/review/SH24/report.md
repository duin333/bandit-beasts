# SH24 — Model thú và súng xốp

Ước tính 97%.

- [x] Xác minh trước sửa 4/4 bot có cả GLB và khăn hình xuyến của model dự phòng. Sau sửa 0/4 còn khăn chồng lên mặt, tên đội vẫn hiển thị.
- [x] Kiểm tra súng xốp trên bục, chuyển từ kẹo sang súng và gắn vào xương tay. Đặt lại sân đã xóa súng lẫn HUD đạn. Kiểm tra bắn và hết đạn ở máy chủ.
- [x] npm run typecheck, npm run build, tsx test/practice.test.ts, tsx test/foam.test.ts và scripts/sh-capture.mts --hardware --practice --faces đạt.

[Chrome](after/browser.json) có 53 draw calls, 58627 tam giác, p50/p95 16.7/16.8 ms. Không có lỗi console hoặc shader. Chụp cận cảnh Hổ và Cáo, chưa kiểm tra mọi skin.

![Trước](before/face.png)
![Sau](after/face.png)
![Trước](before/foam.png)
![Sau](after/foam.png)
