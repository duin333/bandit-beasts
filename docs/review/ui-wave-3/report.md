# Wave 3 · Từ chọn chế độ đến bình chọn bản đồ

Đối chiếu [16 frame Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=39-92) và [hướng dẫn bàn giao](../../../FIGMA_HANDOFF.md) mục 4, 5.4 và 6. Nhánh `bb/nhat-ui-latest`, nền `0ac7c0c` cùng các thay đổi local của Wave 1 và 2. Giữ nguyên server, giao thức WebSocket và asset gốc.

## Nghiệm thu

Ước tính **94/100** theo các yêu cầu Wave 3. Chưa đo độ khớp từng pixel hoặc thử trên thiết bị thật. Một số nút phụ trên mobile có chiều cao 21–28 px theo bản thiết kế, cần thử độ dễ bấm trên điện thoại.

- [x] 03 có đủ 5 chế độ, ảnh xem trước và đội hình theo cấu hình game. Đã bấm chuyển từng chế độ, đi tiếp và quay lại.
- [x] 09–11 dùng cùng khung. Có phòng công khai, LAN, làm mới, tạo phòng với mật khẩu tùy chọn, nhập mã 6 ký tự và xem trận. Đã vào được bằng mã viết thường.
- [x] 05, 13, 19 có đội, chat, thông tin phòng và điều khiển theo vai trò. Đã thử chủ phòng, người chơi thứ hai, khán giả và phòng Chaos Lab 4 đội.
- [x] 08 giữ bộ đếm 40 giây, ảnh gốc, phiếu và lựa chọn. Danh sách cuộn độc lập khi nhiều hơn 6 bản đồ.
- [x] Đo kích thước thực tế ở desktop 1280×720 và mobile ngang 844×390. Các khung lần lượt rộng × cao 960×500 và 772×304. Khi có thanh dưới, góc trái ở (160, 82) và (36, 22). Màn 08 không có thanh dưới nên căn giữa tại (160, 110) và (36, 43).

## Bảng phản biện logic cho Nhật

| Màn | Chênh lệch khi đối chiếu | Cách xử lý hoặc đề xuất |
|---|---|---|
| 03, 08, 13 | Kích thước riêng trong một số frame khác khung bắt buộc ở mục 6. | Ưu tiên khung chung. Giữ hai cột, thu gọn nội dung và khoảng cách. |
| 03 | Thumbnail Team Score ghi 4v4. Cấu hình `GAME_MODES` chỉ cho 2v2 và 3v3. Chưa có số liệu “Phổ biến”. | Giữ nguyên ảnh. Nhãn vàng ghi đội hình đang chọn. Đề xuất Nhật cập nhật chữ trong ảnh gốc. Last Stand dùng nhãn 1v3 cho `1x4`, thực tế là bốn đội đơn. |
| 09, 11 | `RoomInfo` không cung cấp ping từng phòng. Mã riêng có thể vắng trong danh sách công khai. | Dùng trạng thái phòng thật. Giữ làm mới mỗi 3 giây và thêm nút làm mới. Mã đã biết công khai được vào thẳng, mã khóa hoặc chưa biết vẫn hỏi mật khẩu. |
| 10 | Trước đây có bộ chuyển chế độ `createGameMode`. Nhật đã chốt chỉ chỉnh cài đặt ở bước này. | Chọn chế độ ở Chơi ngay. Tab Tạo phòng dùng lựa chọn gần nhất, mặc định Heist Rush nếu chưa chọn. Giữ Tìm phòng và Tạo phòng ngay trong luồng hai bước. Chỉ Cổ điển cho đổi thời lượng. Các chế độ khác đọc thời gian vòng từ cấu hình chung. |
| 05, 13, 19 | Khách chơi và khán giả có quyền khác nhau. | Người chơi có Sẵn sàng, khán giả chỉ xem. Số khán giả cập nhật theo phòng. Giữ Bản đồ tự tạo cho mọi người xem, chỉ chủ phòng được áp dụng. Giữ điều kiện đủ người và sẵn sàng của game. |
| 08 | Figma minh họa 6 thẻ. Danh sách thật do server gửi, Cổ điển có 11 bản đồ. | Hiện 3×2 rồi cuộn. Người chơi được đổi phiếu trước khi đủ người bầu hoặc hết 40 giây. Không tính bot và khán giả. Giai đoạn chọn thú tối đa 90 giây giữ nguyên. Nếu chỉ có một bản đồ, server vào trận thẳng. |

## Kiểm tra

- `npm run typecheck` đạt trên server và web. `npm run build` đạt, Vite cảnh báo kích thước Rapier và cách import tĩnh/động của `ui.ts`.
- Chạy tuần tự trong `apps/server`, 246/246 đạt. Đây là nhóm kiểm thử liên quan, chưa chạy toàn bộ repo.

```sh
node --import tsx --test --test-concurrency=1 --test-reporter=spec test/rooms.test.ts test/mode-options.test.ts test/lobby-skin.test.ts test/mode-contract-matrix.test.ts test/matchmaking.test.ts test/b-ui-i18n.test.ts test/i18n-coverage.test.ts
```

- Playwright Chromium, giao diện tiếng Việt, 3 phiên trình duyệt riêng và 3 phòng phụ qua WebSocket local. Đã thử đổi chế độ, đổi thời lượng, phòng công khai và LAN, nhập mã, chat, mở và đóng cài đặt phòng, nạp mẫu trong trình chỉnh sửa bản đồ, sẵn sàng, chọn thú và vào bình chọn. Đổi phiếu sang bản đồ cuối danh sách cập nhật đúng trên máy khách và chỉ còn một phiếu. Phiên xem có các thẻ bị vô hiệu hóa. Đã rời phòng và mở phòng khác, số khán giả cũ không còn. Không thử giao dịch Donate hay phát stream.
- 24 ảnh dưới đây qua kiểm tra kích thước khung, ảnh tải thành công và nội dung nút không tràn quá 2 px. Đã kiểm tra thêm khoảng cách giữa thông tin chế độ và nút tiếp tục ở 667×375, 1024×540. Không thấy lỗi JS, console, shader hay HTTP từ 400 trong lượt chạy cuối.
- Trong các màn 2D, bộ đếm `renderer.info.render` từ canvas chính ghi 0 lần vẽ và 0 tam giác trước bước chọn thú, 30 lần vẽ và 0 tam giác khi chụp 08 và 19 sau bước này. Đây là số liệu của khung WebGL gần nhất, không đo chi phí giao diện HTML hay FPS trong trận.

## Ảnh chụp trực tiếp từ localhost

| Màn | Desktop 1280×720 | Ngang 844×390 |
|---|---|---|
| 03 · Chọn chế độ | [![Chọn chế độ desktop](03-mode-1280.png)](03-mode-1280.png) | [![Chọn chế độ ngang](03-mode-844.png)](03-mode-844.png) |
| 03 · Cấu hình sau khi chọn chế độ | [![Cấu hình sau khi chọn chế độ desktop](03-setup-1280.png)](03-setup-1280.png) | [![Cấu hình sau khi chọn chế độ ngang](03-setup-844.png)](03-setup-844.png) |
| 09 · Phòng đang mở | [![Phòng đang mở desktop](09-open-1280.png)](09-open-1280.png) | [![Phòng đang mở ngang](09-open-844.png)](09-open-844.png) |
| 10 · Tạo phòng | [![Tạo phòng desktop](10-create-1280.png)](10-create-1280.png) | [![Tạo phòng ngang](10-create-844.png)](10-create-844.png) |
| 10 · Tạo phòng riêng | [![Tạo phòng riêng desktop](10-private-1280.png)](10-private-1280.png) | [![Tạo phòng riêng ngang](10-private-844.png)](10-private-844.png) |
| 11 · Nhập mã | [![Nhập mã desktop](11-code-1280.png)](11-code-1280.png) | [![Nhập mã ngang](11-code-844.png)](11-code-844.png) |
| 05 · Chủ phòng 4v4 | [![Chủ phòng 4v4 desktop](05-host-1280.png)](05-host-1280.png) | [![Chủ phòng 4v4 ngang](05-host-844.png)](05-host-844.png) |
| 05 · Bản đồ tự tạo | [![Bản đồ tự tạo desktop](05-editor-1280.png)](05-editor-1280.png) | [![Bản đồ tự tạo ngang](05-editor-844.png)](05-editor-844.png) |
| 13 · Khách chơi | [![Khách chơi desktop](13-guest-1280.png)](13-guest-1280.png) | [![Khách chơi ngang](13-guest-844.png)](13-guest-844.png) |
| 13 · Khán giả | [![Khán giả desktop](13-spectator-1280.png)](13-spectator-1280.png) | [![Khán giả ngang](13-spectator-844.png)](13-spectator-844.png) |
| 19 · Bốn đội Chaos Lab | [![Bốn đội Chaos Lab desktop](19-chaos-1280.png)](19-chaos-1280.png) | [![Bốn đội Chaos Lab ngang](19-chaos-844.png)](19-chaos-844.png) |
| 08 · Bình chọn bản đồ | [![Bình chọn bản đồ desktop](08-vote-1280.png)](08-vote-1280.png) | [![Bình chọn bản đồ ngang](08-vote-844.png)](08-vote-844.png) |
