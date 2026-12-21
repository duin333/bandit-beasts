# SH21 — Sân luyện tập

Ước tính 97% theo checklist. Kiểm tra Chrome trên Windows.

- [x] Sân phẳng chỉ có một collider mặt đất, không có vòng đấu, sự kiện, rương, xu hoặc bỏ phiếu. Bốn bot đối diện người chơi, đứng yên khi không bị tác động. Vật lý va chạm và kỹ năng vẫn hoạt động.
- [x] Xếp 8 vũ khí thường, súng xốp và 3 vũ khí đặc biệt thành một hàng. Bước vào bục để trang bị. Ra ngoài rồi quay lại để nhận đầy lượt dùng. Mô phỏng lấy hai lần cho cả 12 loại, tiêu hết lượt cá khô bằng đòn đánh thật. Với các loại còn lại, mô phỏng xóa trang bị rồi nhặt lại.
- [x] Đổi Gấu → Koala, chọn Hoàng Kim, chuyển sang Cáo. Kiểm tra lại qua snapshot từ máy chủ. Áp dụng tạm trong phòng tập, không thay đổi kho đồ.
- [x] Dùng W tới bục kẹo, nhận đúng vũ khí. Đặt lại đưa người chơi và bot về vị trí xuất phát. Thoát về màn chính.
- [x] npm run typecheck và npm run build đạt. Trong @bb/server, tsx test/practice.test.ts và tsx test/quick.test.ts đạt. Kịch bản trình duyệt dùng node --import tsx scripts/sh-capture.mts --hardware --maps=cam_ranh_sub --modes=last_stand --practice --out-dir=docs/review/SH21/checked. Cờ --practice vào trực tiếp sân tập qua menu.

[Đo 60 khung hình](checked/browser.json) sau khi đặt lại sân. 78 draw calls, 55885 tam giác, p50 16.7 ms, p95 16.7 ms. Không có lỗi console, shader hoặc mạng. Chrome vẫn cảnh báo về powerPreference và thuộc tính normal. Chưa kiểm tra trên thiết bị cảm ứng thật.

![Toàn sân](checked/field.png)
![Thử skin Hoàng Kim với Koala](checked/gold.png)
![Đổi sang Cáo](checked/fox.png)
![Nhặt vũ khí](checked/rack.png)
