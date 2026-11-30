# Nghiệm thu Chaos C5

- **Khớp.** Cả 27 GLB giữ nguyên. Mỗi rig có năm phần lấp kín ở cổ, hai vai và hai hông, dùng chung mesh skinned và texture của thú. Gallery kiểm tra ba tư thế trên mỗi rig và xác nhận mỗi thú vẫn có một skinned mesh. [Chạy](run.jpg) · [Ra đòn](attack.jpg) · [Choáng](daze.jpg)
- **Hoạt ảnh.** Cả 27 thú thuộc một trong bốn nhóm đòn. Test kiểm tra hai bên của mỗi đòn, mốc 20/25/55% và độ kéo giãn 1,35×. Trình duyệt kiểm tra thứ tự clip khi đứng, nhảy lên, rơi xuống, đáp đất và chạy trên cả 27 rig. Một số loài trong ví dụ của plan chưa có trong roster, nên nhóm đá hậu áp dụng cho ngựa, lừa và ngựa vằn.
- **Hiệu ứng.** 18 hiệu ứng chia đều vào ba ô Tay/Thân, Dấu Chân và Đầu. Cửa hàng và Kho đồ đọc cùng cấu hình trang bị. Server kiểm tra quyền từng ô và gửi lựa chọn qua roster nhị phân. Cấu hình cũ một hiệu ứng được đọc vào ô tương ứng. [Cửa hàng](shop-effects.jpg) · [Kho đồ](inventory-effects.jpg)
- **Skin.** 24 skin dùng sáu họ shader. Gallery kiểm tra toàn bộ skin. Trình duyệt cũng thử skin Magma trên model thật trong Cửa hàng và cả sáu họ shader trong trận. [Gallery](skins.jpg) · [Preview Cửa hàng](shop-skin.jpg)

## Đo trong trận

Chrome chạy WebGL2 trên NVIDIA GeForce RTX 3050 qua ANGLE D3D11. Hai bản chạy cùng cấu hình Low, viewport ngang 844 × 390, render scale 0,85, cùng map Foam Range với tám nhân vật. Bản C5 gắn cả ba lớp hiệu ứng cho tám nhân vật và luân phiên sáu họ shader. Kịch bản xác nhận trận phát cả vệt thân, dấu chân bám sàn và hiệu ứng đầu. [Số liệu gốc](report.json) · [Ảnh trong trận](match-mobile.jpg)

| Bản | FPS trung bình | P95 thời gian khung hình | Draw calls cao nhất |
| --- | ---: | ---: | ---: |
| C4 | 75,01 | 13,8 ms | 111 |
| C5 | 75,00 | 13,8 ms | 113 |

Tiêu chí 60 FPS trên điện thoại thật còn mở. Benchmark này dùng GPU thật trên máy Windows và mô phỏng viewport điện thoại.

## Phạm vi kiểm tra

Typecheck, build web và 49 suite server được kiểm tra trên checkout tích hợp dựa trên `89c1d63`, nơi có các phần B3. Trong lượt chạy tổng, 48 suite qua và suite Polyfork báo thiếu dữ liệu kích thước của 17 asset Chaos. Sau khi tạo lại bảng, kiểm tra 163 asset và toàn bộ suite Polyfork đều qua. Thư mục repo chính hiện thiếu module stream của B3 và dependency Anchor cho một số test, nên typecheck trực tiếp tại đó còn lỗi. Bản build tích hợp có cảnh báo Vite về đường dẫn ảnh panel của Market và kích thước bundle Rapier.

Kịch bản browser nằm ở [verify-chaos-c5.mts](../../../scripts/verify-chaos-c5.mts).
