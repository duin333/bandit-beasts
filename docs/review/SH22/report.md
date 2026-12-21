# SH22 — Đồng bộ giao diện và asset sân tập

Ước tính 97% theo kiểm tra trên Chrome.

- [x] Dùng k-panel, Stepper, nút primary/back và biểu tượng bb-ui. Chỉ điều chỉnh khoảng cách và kích thước theo màn hình.
- [x] Dùng power-pad.glb và 11 GLB vũ khí từ polyfork/chaos-gameplay, súng xốp từ props/blaster/blaster-a.glb. 12/12 bục có đủ mẫu. Đã bỏ sọc sân, vòng đánh dấu và các khối thay thế.
- [x] Bấm các nút chuyển Gấu → Koala → skin Hoàng Kim → Cáo, đi tới bục kẹo, nhận vũ khí, đặt lại, thoát. Kiểm tra nút ở 844 × 390 bằng giả lập cảm ứng.
- [x] npm run typecheck, npm run build, tsx test/practice.test.ts và tsx test/b-ui-i18n.test.ts trong @bb/server đều đạt. Chạy node --import tsx scripts/sh-capture.mts --hardware --maps=cam_ranh_sub --modes=last_stand --practice --out-dir=docs/review/SH22/checked.

[60 khung trên desktop](checked/browser.json) sau đặt lại. 53 draw calls, 58627 tam giác, p50 16.7 ms và p95 16.9 ms. Không có lỗi console, shader hoặc tải mạng. Còn cảnh báo powerPreference và normal. Ở 844 × 390, bảng chọn che nhãn bục ngoài cùng bên trái từ góc xuất phát. Cần di chuyển vẫn trống. Chưa kiểm tra trên điện thoại thật.

![Sân tập](checked/field.png)
![Đổi skin](checked/gold.png)
![Nhặt kẹo](checked/rack.png)
![Màn hình ngang](checked/mobile.png)
