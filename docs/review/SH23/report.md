# SH23 — Menu ngang và logo ZOOZDAYS

Ước tính 97%.

- [x] 7 nút dùng bb-btn và biểu tượng từ bb-icons.svg. Cả 49 lần đo đều có icon hiển thị, nội dung vừa nút và tâm nút bấm được. Đã bỏ màu riêng ở thanh dưới.
- [x] Giữ ảnh treasure-night, mở Cài đặt, Kho đồ, Phòng chơi và Xem trận rồi quay lại menu.
- [x] Khôi phục keyframe từ phiên bản trước cho 8 ký tự, ánh sáng, tia lấp lánh và chuyển động toàn logo. Điều chỉnh biên độ theo kích thước chữ, ẩn vạch sáng ở chiều cao ≤ 590 px. Ghi nhận 12/12 mẫu transform khác nhau trong [bản đo logo](fixed/logo.json).
- [x] npm run typecheck, npm run build, tsx test/b-ui-i18n.test.ts và node --import tsx scripts/sh-capture.mts --hardware --maps=cam_ranh_sub --modes=last_stand --menu --submenus --out-dir=docs/review/SH23/fixed đều đạt.

Màn hình | Draw calls | Tam giác | p50 ms | p95 ms
---|---:|---:|---:|---:
1920×1080 | 52 | 217740 | 16.7 | 16.9
1680×720 | 54 | 220835 | 16.7 | 16.8
1024×768 | 48 | 220691 | 16.7 | 16.8
844×390 | 49 | 220787 | 16.7 | 16.8
667×375 | 50 | 220883 | 16.7 | 16.8
568×320 | 50 | 220883 | 16.7 | 16.9
1280×720 | 52 | 221139 | 16.7 | 16.8

[Chrome, 30 khung mỗi kích thước](fixed/browser.json). Menu 2D dùng CSS, bộ đếm của renderer 3D không đo chi phí compositing CSS. Không có lỗi console hoặc shader. Mobile dùng giả lập cảm ứng, chưa đo trên điện thoại thật.

![Desktop](fixed/menu-1280.png)
![Mobile ngang](fixed/menu-844.png)
![Màn hình nhỏ](fixed/menu-568.png)
