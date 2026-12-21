# SH19 — Nền menu và chuyển đồ họa

Ước tính 97%. Chrome trên Windows, Cam Ranh, Last Stand.

- [x] Cài đặt, Kho đồ, Phòng chơi và Xem trận dùng chung ảnh treasure-night với menu chính. Mở từng màn và quay lại thành công.
- [x] Tái hiện Cao → Ultra trên WebGPU. Texture bóng 2048² đã bị hủy vẫn còn trong bộ đệm liên kết. Chỉ đổi kích thước vẫn lỗi, 3,8% mẫu giữa hình còn sáng. Thay nguồn sáng khi cần đổi tài nguyên bóng để Three tạo liên kết mới.
- [x] Chạy Cao → Ultra → Thấp → Trung bình → Cao → Ultra, đổi bóng và nước trong trận trên WebGPU và WebGL2. Kiểm tra ảnh sau từng bước, vùng giữa 60% mỗi chiều, lấy mẫu mỗi 6 px, max RGB > 24.
- [x] npm run typecheck, npm run build, tsx test/{b-ui-i18n,arena-mechanics,mechanic-cues}.test.ts trong @bb/server đạt 16/16. Chạy scripts/sh-capture.mts --hardware --maps=cam_ranh_sub --modes=last_stand --gfx --high và thêm --renderer=webgl2 --submenus cho WebGL2.

Backend | Bước | Draw calls | Tam giác | p50 ms | p95 ms | Mẫu sáng
---|---|---:|---:|---:|---:|---:
webgpu | ultra | 100 | 868667 | 16.7 | 16.8 | 99.8%
webgpu | low | 65 | 460835 | 16.7 | 16.8 | 99.8%
webgpu | medium | 93 | 803249 | 16.7 | 16.8 | 99.7%
webgpu | high | 101 | 871303 | 16.7 | 16.8 | 99.8%
webgpu | ultra-again | 101 | 871303 | 16.6 | 16.9 | 99.8%
webgpu | shadow | 79 | 614704 | 16.7 | 16.8 | 99.8%
webgpu | water | 79 | 565552 | 16.7 | 16.7 | 99.7%
webgl2 | ultra | 100 | 869107 | 16.6 | 16.9 | 99.8%
webgl2 | low | 66 | 463755 | 16.7 | 16.9 | 99.8%
webgl2 | medium | 93 | 803689 | 16.7 | 16.8 | 99.8%
webgl2 | high | 101 | 871743 | 16.7 | 16.9 | 99.8%
webgl2 | ultra-again | 102 | 874742 | 16.7 | 16.8 | 99.8%
webgl2 | shadow | 79 | 614988 | 16.7 | 16.9 | 99.8%
webgl2 | water | 79 | 565836 | 16.6 | 16.9 | 99.8%

Không có lỗi console, shader hay texture bị hủy sau sửa. Vẫn có cảnh báo thuộc tính normal/uv và tùy chọn Chrome. Số liệu 20 khung sau mỗi lần đổi, chưa bao gồm độ trễ biên dịch hay thiết bị di động.

![Cài đặt](gl/settings.png)
![Kho đồ](gl/invScr.png)
![Phòng chơi](gl/find.png)
![Xem trận](gl/live.png)
![Trước sửa](gpu/ultra.png)
![Sau sửa](gpu2/ultra.png)
![WebGL2](gl/ultra.png)
