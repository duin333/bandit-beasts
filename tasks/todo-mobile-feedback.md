# Checklist sửa lỗi mobile

[Kế hoạch](./plan-mobile-feedback.md)

**Bắt buộc cho mọi mục có UI:** Dùng pack GUI + HUD + Icons có sẵn cho khung, nút và icon. Kiểm tra asset/component được dùng và mở ảnh trước/sau của từng layout đã sửa trước khi đánh dấu đạt.

**Kết quả triển khai web.** Đã đối chiếu ảnh trước/sau và kiểm tra trên Chrome với server local. Suite server đạt 49/49 nhóm. Các mục thiết bị thật ở cuối checklist vẫn mở. [Báo cáo và ảnh](../docs/reviews/mobile-feedback/README.md)

## 1. Tái hiện và chụp hiện trạng

- [x] Chạy client và server cô lập. Tái sử dụng harness CDP của repo trong `scripts/verify-mobile-layout.mts`. Đã chụp và đo kết quả, HUD đông thông tin và reconnect.
- [x] Tái hiện joystick + đấm, joystick + kéo camera, nút kết quả bị khuất và lỗi mở socket trùng. Có trace khi foreground, online và retry xảy ra gần nhau, cùng trace server local khi kết nối bình thường.

## 2. Giữ nút thoát kết quả trong khung hình

Sau bước 1. Điểm sửa dự kiến gồm `apps/web/index.html`, `styles/screens.css`, `styles/mobile.css` và luồng thoát trong `ui/ui.ts` nếu cần.

- [x] Trên Chrome, xác nhận tiêu đề, nội dung cuộn và nút **Về màn hình chính** trong vùng an toàn mô phỏng. Nút bấm được với bảng điểm và danh hiệu dài, sau khi cuộn và sau khi quay về từ replay.
- [x] Mở và đối chiếu ảnh trước/sau các biến thể kết quả và màn hình thấp. Bấm nút thoát bằng sự kiện chạm của Chrome sau khi cuộn.

## 3. Sửa điều khiển đa chạm

Sau bước 1. Điểm sửa dự kiến gồm `apps/web/src/state/input.ts`, `services/mobile.ts`, `styles/mobile.css` và chỗ reset input trong `main.ts`.

- [x] Hồi quy Chrome kiểm tra giữ joystick trong khi đấm hoặc kéo camera, nhấc ngón độc lập, phối hợp ba ngón và pinch trong vùng camera.
- [x] Bài hồi quy Chrome thử đổi thứ tự đặt/nhấc ngón, nhả ngoài nút, chạm nhanh, chộp bật/tắt, `touchcancel`, mất focus và rời trận. Trạng thái input được dọn và lượt desktop vẫn hoạt động.

## 4. Ổn định WebSocket và resume trận

Sau bước 1. Điểm sửa dự kiến gồm `apps/web/src/net/net.ts`, `services/mobile.ts`, `main.ts`. Đối chiếu `apps/server/src/index.ts` và `game/match.ts` khi trace cần tới server.

- [x] Kiểm thử startup, foreground khi socket còn sống, online cùng retry và close từ socket cũ. Trace server local xác nhận resume đúng trận và nhân vật sau ngắt ngắn. Sau 31 giây ngoại tuyến, client xử lý thất bại một lần và về trang chủ.
- [x] Lưu trace client/server đã lược token. Các test `resume` và `badnet` đạt.

## 5. Gọn HUD và thông báo

Sau bước 1. Kiểm tra trạng thái mạng cuối cùng sau bước 4. Điểm sửa dự kiến gồm `apps/web/src/main.ts`, `styles/hud.css`, `styles/mobile.css` và chuỗi i18n liên quan.

- [x] Rà soát HUD, điều khiển, chat, vote và hướng dẫn. Giới hạn một toast trong trận, gộp trùng và bố trí trạng thái mạng giữa hai cụm điều khiển.
- [x] Chạy mất mạng → retry → resume và bắn dồn tin trong Chrome. Đã mở ảnh và so sánh hình học/hit-test. `i18n-coverage` đạt.

## 6. Thu gọn nội dung và thẻ lõi

- [x] Chụp và đối chiếu trang chủ, lobby tên dài, HUD, bình chọn, chọn lõi và kết quả bằng VI, EN, ZH, JA và KO. Bản dịch cập nhật khi đổi ngôn ngữ trong khung chọn lõi.
- [x] Kiểm tra năm cột dịch của toàn bộ 50 lõi, 11 sự kiện và các câu rút gọn. Kiểm tra thẻ dài nhất từng bậc trên màn 568×320 với cỡ HUD và nút lớn nhất.

## Kiểm tra hoàn tất

- [x] `npm run typecheck`, `npm run build` và `npm test` đạt 49/49 nhóm. Luồng vào trận → điều khiển → kết quả → về trang chủ đã qua trên Chrome mobile và desktop.
- [x] Các khung, nút và icon đã sửa dùng pack hiện có. Báo cáo ghi asset hoặc component đã dùng và kết quả kiểm tra đường dẫn phục vụ ảnh.
- [x] Đã mở và đối chiếu ảnh các layout đã sửa cùng số đo cho kết quả, HUD và trạng thái mạng.

## Nghiệm thu Capacitor trên thiết bị thật

- [ ] iPhone. Chụp hai hướng ngang và thử nút thoát, đa chạm/cử chỉ cạnh màn hình, đưa app xuống nền rồi mở lại, chuyển Wi-Fi ↔ dữ liệu di động và chơi một trận trọn vẹn trên mạng ổn định. Lưu ảnh, video hoặc trace. Môi trường hiện tại chưa có thiết bị iOS và Xcode.
- [ ] Android. Chụp vùng an toàn và thử nút thoát, đa chạm, đưa app xuống nền rồi mở lại, chuyển Wi-Fi ↔ dữ liệu di động và chơi một trận trọn vẹn trên mạng ổn định. Lưu ảnh, video hoặc trace. APK debug đã đóng gói và chạy được trên AVD. ADB chưa thấy điện thoại Android thật. [Bằng chứng Android giả lập](../docs/reviews/mobile-feedback/README.md#bản-capacitor-để-nghiệm-thu)
