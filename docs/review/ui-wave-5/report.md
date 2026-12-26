# Zooz Days · Wave 5

[Thiết kế Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=39-92) · FIGMA_HANDOFF.md, luồng 5, mục 5.3 và 5.7. Nhánh `bb/nhat-ui-latest`.

## Nghiệm thu

Tự đánh giá **90%** theo chức năng và bố cục của 10 frame. Chưa đo độ khớp theo pixel hoặc thử trên điện thoại thật.

- [x] 24A/B (152:2177, 152:2261) · Nền tối, điểm Vàng tương phản, nhận diện đội mình, cảnh báo, đồng hồ, camera, cụm cảm ứng và minimap.
- [x] 25A/B (152:2375, 152:2459) · Phân biệt người chơi bị loại và đội bị loại. Theo dõi mục tiêu do camera chọn, làm mờ kỹ năng còn 38%, phục hồi điều khiển ở vòng sau.
- [x] 07A/B (100:629, 100:709) · Ba thẻ, bậc, thời gian, phiếu cá nhân và thẻ dẫn đầu. Hai thẻ đồng phiếu cao nhất thì không hiển thị nhãn dẫn đầu.
- [x] 06A/B (108:675, 108:862) · Model trận đấu trên bục, thao tác ăn mừng, ảnh PNG, phần thưởng và kết quả xác minh.
- [x] 18A/B (146:1749, 146:1934) · Điểm 4 đội, vòng động, danh hiệu, chi tiết và nút về trang chủ.
- [ ] Chờ dữ liệu cá nhân nếu muốn bảng KO, MVP và RP giống mẫu. Chưa kiểm tra đường dẫn replay và lượt thích bản đồ tự tạo bằng tài khoản thật.

## Phản biện logic gửi Nhật

| Hạng mục | Quyết định và lý do |
| --- | --- |
| 24–25 | Chỉ tắt cụm điều khiển khi bị loại trong Last Stand hoặc Chaos Lab. Chết tạm thời vẫn hiện hồi sinh. Trạng thái đội đọc từ `eliminatedTeams`. Minimap chuyển vị trí trên mobile, giữ `translate` và `scale` của trình chỉnh HUD. |
| Studio | Giữ quyền của chủ phòng. Thiếu nút khi làm khách là chủ đích. Giữ nút chat nhanh và nút két khi chế độ cần. |
| 07 | Bậc, tên, mô tả và số phiếu do game cung cấp. Cập nhật bài kiểm tra 50 icon theo sprite SVG thực tế thay cho đường dẫn PNG cũ. |
| 18 | Lấy `round/maxRounds` từ snapshot. Chaos Lab hiện trả 3. Thử thêm 3/5 bằng dữ liệu kiểm thử. Không tô chấm theo đội đã thắng từng vòng vì thiếu lịch sử. Điểm bằng nhau có thể đồng hạng, ưu tiên đội thắng do server chốt. |
| 06 | Hiện các thành viên đội thắng trên bục có sao và bảng đội. Gói `end` thiếu điểm cá nhân, KO và RP. Chỉ hiển thị EXP, Xu, cấp và tối đa ba danh hiệu có dữ liệu. |
| Bốn nút | Nhảy (Space), Ăn mừng (1), Đập tay (2) là hoạt ảnh cục bộ dùng clip của game. Chụp kỷ niệm ghép nền sân, bục, nhãn và tiêu đề thành PNG. Không gửi ảnh lên mạng. |
| Footer | Trận kế tiếp theo đếm ngược của phòng. Chỉ hiện Xem lại khi có replay và Bản đồ hay khi là bản đồ tự tạo. |

## Kiểm tra

- `npm run typecheck`, `npm run build`, `git diff --check` đạt. Vite cảnh báo kích thước gói và import tĩnh cùng import động của ui.ts.
- `node --import tsx --test --test-concurrency=1` tại apps/server, 272/272 đạt. Các nhóm augment, chaos, end-result, modes, codec, practice, rooms, matchmaking, lobby-skin, mode-options, mode-contract-matrix và i18n.
- Chromium trên localhost, WebGL2 qua SwiftShader. Dùng snapshot kiểm thử qua trình xử lý mạng của client để tái hiện sống → bị loại → vòng mới → chọn lõi → kết quả → trận khác → trang chủ. Không đưa điểm kiểm thử vào client phát hành. Kiểm tra chọn thẻ, hòa phiếu, đếm giờ, mở xác minh, nút bục, tải PNG và dọn sân. Không có lỗi console hoặc biên dịch shader trong lượt chụp cuối.
- FPS ước tính theo chuỗi ngắn requestAnimationFrame. Renderer chạy bằng phần mềm, có lúc chạy song song với bộ test. Không dùng số này để suy ra FPS trên máy chơi thật.

| Màn | 1280×720 · FPS / draw calls / tam giác | 844×390 · FPS / draw calls / tam giác |
| --- | --- | --- |
| 24 | 1 / 155 / 359195 | 12 / 79 / 130589 |
| 25 | 2 / 93 / 262212 | 11 / 50 / 105135 |
| 07 | 2 / 110 / 426581 | 11 / 50 / 105135 |
| 06 | 4 / 30 / 129851 | 27 / 18 / 32633 |
| 18 | 4 / 30 / 132699 | 24 / 18 / 33345 |

## Ảnh kiểm tra

### Trong trận

![Desktop](24-alive-1280.png)

![Mobile ngang](24-alive-844.png)

### Bị loại

![Desktop](25-out-1280.png)

![Mobile ngang](25-out-844.png)

### Chọn lõi

![Desktop](07-core-1280.png)

![Mobile ngang](07-core-844.png)

### Đội thắng

![Desktop](06-teams-1280.png)

![Mobile ngang](06-teams-844.png)

### Kết quả chuỗi

![Desktop](18-series-1280.png)

![Mobile ngang](18-series-844.png)

[PNG kỷ niệm desktop](photo-1280.png) · [PNG kỷ niệm mobile](photo-844.png)

### Kiểm tra qua WebSocket local

Tạo phòng Cổ điển 4v4, chọn thú và bản đồ, nhận ba lõi, bấm chọn lõi thứ hai qua DOM. Server phản hồi `augTally` với MP06 được 1 phiếu, MP01 được 4 phiếu và MP05 được 3 phiếu. Sau đó nhận snapshot 8 người, đồng hồ tiếp tục chạy. Các ảnh sau lấy từ phòng local, hai lượt chọn ngẫu nhiên có bộ lõi khác nhau.

![Thẻ lõi khi mở phiếu](07-live.png)

![Kết quả nhận lõi](07-voted.png)

![HUD 4v4 sau khi nhận lõi](24-live.png)
