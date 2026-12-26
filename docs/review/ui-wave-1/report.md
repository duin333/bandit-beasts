# Wave 1 · Cửa hàng và Hồ sơ

Bản local trên `bb/nhat-ui-latest`, nền `0ac7c0c`. Đối chiếu [Figma V2](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=39-92), các frame `61:60`, `62:208`, `124:967`, `124:1303`. Giữ file ảnh, model, font và sprite SVG trong repo. Chưa triển khai nội dung Wave 2–6.

## Đo trực tiếp trong Chromium

Tọa độ tính từ góc trái trên, đơn vị px CSS. Mỗi ô ghi vị trí (x, y) rồi đến rộng × cao.

| Thành phần | Desktop 1280×720 | Mobile ngang 844×390 |
|---|---|---|
| Khung chung | (160, 82) 960×500 | (36, 22) 772×304 |
| Thanh đáy | (0, 664) 1280×56 | (0, 348) 844×42 |
| Tủ thú | (24, 24) 552×616 | (12, 10) 382×328 |
| Chỉ số Mèo | (980, 404) 276×236 | (664, 183) 168×155 |
| Thành tựu | (512, 74) 748×572 | (336, 46) 494×292 |
| Thẻ người chơi | (20, 479) 472×167 | (14, 220) 310×118 |
| Tâm thảm tại mặt sàn 3D chiếu lên màn hình | (274, 401) | (206, 187) |

Khung chung đo đúng ở cả 5 màn dưới đây. Chỉ vùng nội dung cuộn nếu dài. Màn chơi toàn cảnh và Cửa hàng có bố cục riêng. Khung không có thanh đáy căn giữa toàn vùng khả dụng.

| Kiểm tra khung | Desktop | Mobile ngang |
|---|---|---|
| Cài đặt | [Ảnh](settings-1280.png) | [Ảnh](settings-844.png) |
| Chợ Solana | [Ảnh](marketScr-1280.png) | [Ảnh](marketScr-844.png) |
| Kho đồ | [Ảnh](invScr-1280.png) | [Ảnh](invScr-844.png) |
| Phòng mở | [Ảnh](find-1280.png) | [Ảnh](find-844.png) |
| Xem trận | [Ảnh](live-1280.png) | [Ảnh](live-844.png) |

## Phản biện logic và nút cho Nhật

| Điểm đối chiếu | Code gốc và quyết định Wave 1 | Nhật cần lưu ý |
|---|---|---|
| 01 · Hình thẻ và giá | Mục 6 mô tả ô tròn, giá phía trên. Frame 01A/B lại dùng chân dung bo góc, ba cột, giá dưới ảnh. Ưu tiên hai frame. | Giữ giá và trạng thái lấy từ game. Thú khóa hiện chân dung tối nhẹ thay cho ảnh dấu hỏi. |
| 01 · Xem thử và sở hữu | Trong `main.ts`, chạm thẻ `data-pbeast` xem trước. Nút `data-pickbeast` mới đổi thú. `data-buybeast` gọi kiểm tra Xu trong `state/progression.ts`. | Hiện ảnh thú khóa không cấp quyền sở hữu. Không đổi giá hoặc tự trang bị. |
| 01 · Ví và mua skin | Giữ `walletInfo2`, `btnWallet2`, `data-conn`, `data-buy`, `data-equip`. Máy chủ vẫn chặn `buySkin` khi cấu hình vùng tắt shop trả phí hoặc Solana theo `apps/server/src/index.ts`. | Bấm giá SOL khi chưa có ví mở kết nối. Khi có ví, nút phụ thuộc trạng thái thực của ví và mạng. Không gửi giao dịch trong kiểm tra này. |
| 01 · Điều hướng | Giữ Quay lại, số Xu và năm tab. Hai mũi tên `saPrev` và `saNext` cuộn dải thú của tab Skin. | Mũi tên không tự chọn hay mua thú. [Skin desktop](skin-1280.png) · [Skin mobile](skin-844.png). |
| 01 · Nội tại và kỹ năng | Mobile hiển thị 5 chỉ số, tên kỹ năng, hồi chiêu và nội tại. Chạm phần tóm tắt để mở mô tả gốc bằng `details`. | [Khi mở](details-844.png) bảng cao 246 px với Mèo. Thay đổi chỉ ở client, không gửi sự kiện. |
| 12 · Nhân vật | `scene.ts` chiếu điểm giữa thảm vào vùng trống theo tỷ lệ khung hình. Dùng phòng 3D, model thật và giữ kéo xoay. | Cảnh, màu ánh sáng và lông có thể khác bản vẽ theo chất lượng máy. Không thay màu file gốc. |
| 12 · Hồ sơ | Giữ 5 tab, tên, ảnh, ID, cấp, EXP, Tủ thú và Đổi Skin. Dùng dữ liệu của người chơi thử. | Tên, xu và tiến độ trong Figma chỉ là ví dụ. |
| 12 · Thành tựu | `packages/shared/src/challenges.ts` chọn thử thách theo kỳ. Giữ lọc, sắp xếp, `data-claim`, thưởng Xu, EXP và sự kiện `bb:questKey` trong `ui/screens/challenges.ts`. | Dùng chân dung thú tương ứng với manifest. Mobile cuộn riêng danh sách để đọc [nhiệm vụ cuối](scroll-844.png). Dòng hướng dẫn lấy từ game, tránh ghi cố định số nhiệm vụ còn lại. |

Các điểm ngoài Wave 1 trong mục 5 cần xem lại đúng lượt. Wave 2 lấy tỷ lệ từ `LUCKY_WHEEL_SLOTS`. Wave 3 kiểm tra Tạo phòng chỉ chỉnh thiết lập sau khi chọn chế độ. Wave 4 đo chi phí tải 3D và tránh dùng W/S đổi skin khi di chuyển. Wave 5 lấy `maxRounds` từ server, kiểm tra emote, trạng thái bị loại và HUD tùy chỉnh. Wave 6 kiểm tra cổ vũ, dự đoán 2×2 và giữ các handler của người xem.

## Nghiệm thu

- Đạt `npm run typecheck`, `npm run build` và `git diff --check`. Vite cảnh báo import tĩnh và động cùng module UI và chunk Rapier lớn. Build chạy ngoài sandbox do Windows chặn esbuild đọc cấu hình trong sandbox.
- Đạt 11/11 kiểm tra bằng `node --import tsx --test` trong `apps/server` với các tệp `challenges`, `profstore`, `cosstore`, `b-ui-i18n`, `i18n-coverage`, `preview-b0`, `preview-queue` trong `test/*.test.ts`. Chưa chạy bộ test toàn game.
- Playwright mở game local với hồ sơ trình duyệt mới, đi qua năm tab shop, bấm hai mũi tên, xem thử Gấu từ Mèo, quay lại, lọc và sắp xếp thành tựu, thử mở/đóng kỹ năng và cuộn danh sách trên mobile. Không thấy lỗi JavaScript hay shader trong console trang. Chromium báo cảnh báo GPU ở mức driver và có lần bật chế độ chống nóng. Chờ thông báo tự biến mất trước khi chụp.
- Mẫu `renderer.info.render` tại lúc chụp, theo thứ tự draw calls / tam giác. Cửa hàng desktop 11 / 39.195, mobile 7 / 11.307. Hồ sơ desktop 61 / 47.461, mobile 33 / 10.001. Chromium dựng bằng phần mềm, không dùng số này để kết luận FPS trên điện thoại thật.
- Tự đánh giá 9/10 tiêu chí chức năng và bố cục. Đạt token dùng chung, khung desktop, khung mobile, thanh đáy, tủ thú, vùng 3D shop, bảng kỹ năng, vị trí hồ sơ, thao tác thành tựu. Còn khác biệt thị giác ở ánh sáng 3D, cỡ chữ và chiều cao bảng chỉ số Mèo lớn hơn mẫu 2 px desktop và 1 px mobile. Đây là ước lượng theo checklist. Chưa đo sai số từng điểm ảnh, thử ví thật, nhận thưởng, kiểm tra tất cả hộp thoại trong trận hay thử trực tiếp trên iPhone.

## Ảnh game local

![Cửa hàng desktop](shop-1280.png)

![Cửa hàng ngang](shop-844.png)

![Hồ sơ desktop](profile-1280.png)

![Hồ sơ ngang](profile-844.png)
