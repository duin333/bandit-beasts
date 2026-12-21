# SH18 · Menu đêm kho báu

Ước tính 95%. Kiểm tra Chrome trên Windows bằng giả lập kích thước và thao tác cảm ứng. Chưa thử trên máy di động thật hoặc đủ mọi ngôn ngữ.

- [x] Dùng nền 1920 × 1080 ở trang chính. Bản JPEG 316.596 byte tải trước, giữ ảnh gốc PNG. Giữ nền cũ cho các màn phụ.
- [x] Logo ZoozDays và 7 thao tác nằm bên trái khi ngang. Khi dọc, tranh nằm trên cụm thao tác. Cửa hàng vẫn mở từ thanh dưới. Đã bỏ thẻ quảng bá trùng nút.
- [x] Kiểm tra vùng bấm qua elementFromPoint, độ rộng nhãn và khoảng cách tới thanh dưới. Đã chỉnh khoảng cách ở 568 × 320 sau khi phát hiện nút cuối sát thanh dưới, thu gọn Ví và Bạn bè trên màn hình ngang nhỏ.
- [x] npm run typecheck, npm run build và b-ui-i18n đạt. Đã đi từ Chơi ngay qua chọn chế độ, chọn map đến trận Last Stand trên Cam Ranh.

Đo bằng node --import tsx scripts/sh-capture.mts --hardware --maps=cam_ranh_sub --modes=last_stand --menu --out-dir=docs/review/SH18. [Số đo gốc](browser.json). 30 khoảng requestAnimationFrame mỗi kích thước menu, 60 khoảng trong trận. Số liệu renderer gồm cả cảnh 3D phía sau nền. Không có lỗi console, shader hoặc mạng. Cảnh báo WebGPU ghi trong JSON.

| Ảnh | Draw calls | Tam giác | p50 / p95 (ms) | Nút chính bấm được |
|---|---:|---:|---:|---:|
| [1920 × 1080](menu-1920.png) | 45 | 219735 | 16.7 / 16.9 | 7/7 |
| [1680 × 720](menu-1680.png) | 55 | 220995 | 16.7 / 16.8 | 7/7 |
| [1024 × 768](menu-1024.png) | 48 | 220763 | 16.7 / 16.8 | 7/7 |
| [844 × 390](menu-844.png) | 59 | 221919 | 16.7 / 16.8 | 7/7 |
| [667 × 375](menu-667.png) | 52 | 218720 | 16.6 / 16.8 | 7/7 |
| [568 × 320](menu-568.png) | 52 | 217740 | 16.7 / 16.8 | 7/7 |
| [390 × 844](menu-390.png) | 26 | 211297 | 16.7 / 17.2 | 7/7 |
| [360 × 640](menu-360.png) | 27 | 214296 | 16.7 / 17.1 | 7/7 |
| [1280 × 720](menu-1280.png) | 53 | 220739 | 16.7 / 16.9 | 7/7 |
| [Cam Ranh](cam_ranh_sub-last_stand-play.png) | 53 | 456643 | 16.6 / 16.9 | — |

![Desktop](menu-1280.png)

![Điện thoại ngang](menu-667.png)

![Điện thoại dọc](menu-390.png)

![Trong trận](cam_ranh_sub-last_stand-play.png)
