# Wave 4 · Zooz Days

Đối chiếu [Figma V2](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=39-92) với FIGMA_HANDOFF.md. Nhánh local `bb/nhat-ui-latest`. Không thay đổi giao thức, dữ liệu tài khoản hay luật trận.

## Nghiệm thu

Ước lượng **90%** theo phạm vi giao diện và tương tác client. Đây là đánh giá thủ công. Còn thiếu đồng bộ vận động giữa các máy trong sân khởi động và kiểm tra trên phần cứng di động thật.

- [x] 02A/B · Két đỏ vàng, sáu thú GLB chạy, hai nhãn trạng thái, logo, mẹo và tiến độ. Dùng chung renderer. Kiểm tra tải thật ở cấu hình thường, thấp và giảm chuyển động. Hai cấu hình nhẹ bỏ qua sân 3D.
- [x] 04A/B · Phòng be, vũ khí gốc, nhãn trên đầu, đồng hồ theo máy chủ, nút rời phòng và Studio của chủ phòng, danh sách thú, phím đổi skin, sẵn sàng, chuyển sang vote. Không còn nền trắng sau dãy thú.
- [x] 04B · Thao tác joystick bằng con trỏ và thử vuốt bằng sự kiện cảm ứng Chromium. Dãy thú cuộn 221 px. Đã thử nhặt búa, nhảy, đánh và chọn Mèo trên cả hai kích thước.
- [x] 17A/B · Bảng điều khiển, 12 bục vũ khí, bốn mục tiêu, camera, kỹ năng theo thú và minimap. Đã đổi sang Mèo, skin Hoa Anh Đào, đặt lại, mở và đóng cài đặt, thoát.
- [ ] Cần Nhật thống nhất giao thức nếu muốn các máy thấy cùng vị trí, vũ khí và cú đánh trước trận.
- [ ] Chưa đo trực tiếp trên iPhone hoặc Android. Cần kiểm tra tên dài, phòng đầy và thiết bị tai thỏ.

## Phản biện logic gửi Nhật

| Màn | Đối chiếu | Quyết định và đề xuất |
| --- | --- | --- |
| 02 · Máy chủ | Khi mở web, net.connect chạy sau khi tải xong. Chưa có vùng máy chủ đã xác minh. | Hiện trạng thái khởi động và chế độ, bản đồ từ cấu hình phòng. Khi vào trận dùng thông tin trận thật. Không gán cứng Châu Á hoặc mục tiêu 3 rương. |
| 02 · Tiến độ | Có số tác vụ tải ban đầu. Đợt chuyển trận chỉ có tín hiệu sẵn sàng. | Tải đầu dành 90% cho tác vụ tài nguyên và phần cuối cho việc dựng sân khi bật 3D. Đoạn mở đầu chạy song song, chờ tối đa 1,8 giây cho phần phụ. Khi vào trận, chỉ hiện sau 120 ms chờ, đóng lúc map sẵn sàng, có snapshot hoặc đến 1,5 giây. Không bịa phần trăm trong trận. |
| 04 · Phím | A/D và W/S vốn đổi thú và skin trong lobby. WASD dùng để chạy, E nhặt hoặc thả. | Trong sân dùng ←/→ cho thú, Z/X cho skin, Space nhảy, click hoặc J đánh. Giữ phím cũ bên ngoài sân. Mobile vẫn có cặp nút skin. |
| 04 · Tương tác | LobbyPlayer không có toạ độ, vận tốc hay quyền giữ vũ khí. | Mỗi máy mô phỏng đánh thử cục bộ. Khi chỉ có một người và bật bot, thêm một mục tiêu Bot cục bộ. Không tính vào số sẵn sàng. Nếu cần đấu đồng bộ, đề xuất server quản lý riêng vị trí, nhặt/thả và lực đẩy theo thời hạn lineupEndsAt. |
| 04 · Danh sách | Chưa có sự kiện xác nhận người đang vào từng slot. Con số trong ảnh là ví dụ. | Hiện người thật theo room, không thêm tên giả hoặc slot đang vào giả. Thú người khác chọn mờ 36%, thú chưa mở có khoá. Máy chủ vẫn xử lý pickAnimal, pickSkin, ready. |
| 17 · Mobile | Figma đặt minimap dưới phải, prompt Wave 4 đặt trên phải và giữ #touch. | Theo prompt, đặt minimap trên phải dưới Studio và cài đặt. Giữ cụm phím thao tác và xã hội. Camera dùng chạm trên mobile, gợi ý click trên desktop. |
| 17 · Sân | Ảnh minh họa Mèo và Vồ Nhanh. Game có 12 vũ khí, tên chiêu theo thú. | Giữ nội dung động, góc nhìn riêng cho sân tập. Đổi góc máy để nhãn vũ khí không nằm sau bảng ở điểm xuất phát. |

## Kiểm tra

- `npm run typecheck` và `npm run build` đạt. Vite cảnh báo ui.ts được import tĩnh lẫn động và một số chunk lớn, gồm Rapier.
- `node --import tsx --test --test-concurrency=1 --test-reporter=spec` tại apps/server với các tệp practice, practice-range, rooms, mode-options, lobby-skin, mode-contract-matrix, matchmaking, b-ui-i18n và i18n-coverage trong test. **248/248 đạt**.
- Chromium headless, WebGL2, một trình duyệt và bốn kết nối WebSocket local. Không ghi nhận lỗi console, shader hay yêu cầu tài nguyên thất bại trong lượt chụp cuối. Giữ yêu cầu crate.glb trong kiểm thử để chụp tiến độ trước lúc tải xong, sau đó thả yêu cầu. Kiểm tra khởi động bình thường riêng không giữ yêu cầu.
- Số gần đúng từ 9 khoảng requestAnimationFrame mỗi mẫu và renderer.info.render.drawCalls, triangles. Máy kiểm thử chạy Chromium ẩn với SwiftShader được cho phép, có lúc bật chế độ chống nóng. FPS thấp, đặc biệt ở desktop. Cần đo lại trên GPU thật trước khi kết luận hiệu năng.

| Màn | Kích thước | FPS mẫu | Draw calls | Tam giác |
| --- | --- | ---: | ---: | ---: |
| 02 | 1280×720 | 6 | 16 | 50 721 |
| 02 | 844×390 | 14 | 16 | 50 721 |
| 04 | 1280×720 | 4 | 42 | 167 751 |
| 04 | 844×390 | 21 | 27 | 43 113 |
| 17 | 1280×720 | 5 | 75 | 234 648 |
| 17 | 844×390 | 12 | 54 | 58 788 |

## Ảnh kiểm tra

### Tải Vault Rush

![Desktop 1280×720](./02-vault-1280.png)

![Mobile 844×390](./02-vault-844.png)

### Sân khởi động

![Desktop 1280×720](./04-warmup-1280.png)

![Mobile 844×390](./04-warmup-844.png)

### Sân luyện tập

![Desktop 1280×720](./17-training-1280.png)

![Mobile 844×390](./17-training-844.png)
