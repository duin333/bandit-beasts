# Kế hoạch sửa lỗi UI và điều khiển mobile

Checklist triển khai ở [todo-mobile-feedback.md](./todo-mobile-feedback.md).

Phạm vi gồm luồng vào trận, HUD và các panel mở trong trận, kết quả và thoát trận trên Android và iOS. Khi rà soát luồng này, đưa mọi màn hình có lỗi chồng lấn hoặc khuất nút vào danh sách sửa và chụp lại. Kiểm tra thêm Safari/Chrome mobile và một lượt desktop vì các bản dùng chung UI.

## Quy tắc bắt buộc về asset

Mọi chỉnh sửa UI mobile phải dùng **pack GUI + HUD + Icons có sẵn của dự án**, kể cả khung kết quả, nút thoát, điều khiển, thông báo và trạng thái mạng. Tái sử dụng component, class và asset của pack. Repo quy ước nguồn tại `apps/web/assets-src/`. Checkout hiện có bản xuất tại `apps/web/public/assets/ui/` và `apps/web/public/assets/icons/`. Có thể chỉnh bố cục, khoảng cách và kích thước bằng CSS. Khung, nút và icon phải lấy từ pack.

## Phát hiện từ mã nguồn

| Phản hồi | Dấu hiệu cần tái hiện |
| --- | --- |
| iOS bị khuất nút thoát ở màn thắng | Nút `btnAgain` đã gọi luồng rời phòng. Nó nằm sau bảng điểm, phần thưởng, danh hiệu và nội dung phụ trong `.flow` có chiều cao giới hạn và `overflow: hidden`. Kiểm tra với dữ liệu kết quả dài nhất và vùng hiển thị ngang thấp. [Markup](../apps/web/index.html#L379) · [CSS](../apps/web/src/styles/screens.css#L10) |
| Không xoay được khi di chuyển, hoặc không vừa đánh vừa di chuyển | Camera xét `e.touches` toàn trang nên một ngón trên joystick và một ngón kéo camera có thể bị hiểu là pinch. Joystick và nút hành động cũng cần kiểm tra việc giữ/thả đúng `identifier`, hủy cử chỉ và các listener chặn chạm ở mép màn hình. CSS mobile đặt `touch-action: none` cho `#c`, trong khi canvas chơi có ID `#game`. [Input](../apps/web/src/state/input.ts#L83) · [CSS mobile](../apps/web/src/styles/mobile.css#L39) · [Lifecycle](../apps/web/src/services/mobile.ts#L90) |
| Mất kết nối liên tục và xuất hiện nhiều thông báo | Hook foreground và mạng trở lại gọi thẳng `net.connect()`, hàm này luôn tạo socket mới. Callback đóng socket cũng có timer thử lại, vì vậy cần tái hiện thứ tự sự kiện và kiểm tra socket cũ có ghi đè trạng thái mới hay không. `welcome`, `resumed` và lỗi ngắt kết nối hiện đi qua toast chung. Server chỉ cho resume bằng token khi chỗ đang được bot giữ trong trận. [WebSocket client](../apps/web/src/net/net.ts) · [Handler UI](../apps/web/src/main.ts#L780) · [Resume server](../apps/server/src/game/match.ts#L530) |

## Hướng triển khai

1. Thu bằng chứng trên cùng một bản build, đo vùng hiển thị thực tế và chụp ảnh trước sửa. Với mạng, ghi thứ tự foreground/network/retry, số socket, mã đóng, handshake và kết quả resume. Dùng dữ liệu này để phân biệt lỗi ứng dụng, heartbeat, mạng và proxy.
2. Cố định vùng thao tác của màn kết quả trong safe area. Cho điểm, phần thưởng và danh hiệu cuộn trong phần nội dung. Dùng chung hành động rời phòng hiện có để nút **Về màn hình chính** luôn bấm được khi kết quả đang hiển thị.
3. Theo dõi từng điểm chạm riêng cho joystick, camera và nút hành động. Pinch chỉ dùng các ngón bắt đầu trong vùng camera. Dọn trạng thái input khi hủy chạm, rời trận hoặc đưa app xuống nền. Giữ thao tác nhấn nhanh, giữ nút và chế độ chộp bật/tắt.
4. Dùng một socket đang mở hoặc đang kết nối và một lịch retry. Hợp nhất các tín hiệu foreground, online và đóng socket qua cùng một luồng. Bỏ qua callback của socket cũ. Khi cần resume, xác nhận đã vào lại trận trước khi báo phục hồi. Thay đổi heartbeat hoặc quy tắc giữ chỗ chỉ khi có trace tái hiện nguyên nhân ở server.
5. Dành một vị trí nhỏ trong HUD cho trạng thái mạng. Một lần rớt mạng cập nhật cùng một dòng, lỗi thoáng qua không đẩy toast, khôi phục xong thì dòng tự ẩn. Giới hạn một toast ngắn tại một thời điểm trong trận, gộp thông báo trùng, ưu tiên thông tin cần hành động. Tận dụng khu vực HUD sẵn có cho vote, sự kiện và hướng dẫn. Rà soát vị trí chồng nhau khi điểm, minimap, chat, thông báo và nút xuất hiện cùng lúc.

## Bằng chứng bắt buộc cho từng layout thay đổi

- Chụp ảnh trước và sau từ bản chạy thực tế, cùng cảnh và kích thước. Mở từng ảnh sau sửa để kiểm tra độ rõ, vùng bấm, khu vực chơi, safe area và mức độ chồng lấn. Ghi kết quả dưới `docs/reviews/mobile-feedback/` cùng thiết bị, OS hoặc engine, bản build, viewport, hướng xoay, ngôn ngữ và trạng thái màn hình. Layout có lỗi chỉ đạt sau khi sửa và chụp lại.
- Ghi asset hoặc component của pack được dùng cho các thành phần đã sửa. Đối chiếu ảnh sau sửa với asset thực tế được tải, kiểm tra khung, nút và icon hiển thị đầy đủ.
- Dùng các mốc mobile ngang 568×320, 844×390 và 932×430 CSS px làm ma trận đề xuất. Thử tiếng Việt và tiếng Anh, nội dung dài, cỡ HUD lớn nhất trong cài đặt, hai chiều ngang trên máy có vùng khuyết và chuyển dọc → ngang. Dùng viewport thực tế của thiết bị để ghi kết quả cuối.
- Chụp từng màn được sửa trong luồng trang chủ → chọn chế độ/phòng → lobby → trận → kết quả. Với HUD, chụp thêm các trạng thái xuất hiện đồng thời có thể xảy ra, gồm chat/quick chat, hướng dẫn/vote, thông báo dồn và đang kết nối lại. Với kết quả, kiểm tra tối thiểu thắng, thua hoặc hòa, nhiều đội/nhiều danh hiệu, và replay/vote map khi có. Chụp cả vị trí đầu và cuối vùng cuộn khi có nội dung tràn.
- Dùng `getBoundingClientRect()` và hit-test để kiểm tra nút chính nằm hoàn toàn trong vùng an toàn và thực sự nhận chạm. Kiểm tra các cặp HUD cần tách riêng, cuộn độc lập và tràn ngang. Ảnh Android native và iOS native xác nhận vùng an toàn và nút thao tác. Ghi rõ phần nào đã chạy trên thiết bị thật và phần nào chỉ có kết quả từ giả lập.

Hai file kế hoạch/chấm việc riêng theo quy ước đặt tên trong `tasks/` vì kế hoạch chính đang có đầu việc mở. Các phát hiện trên đến từ mã nguồn. Kết quả tái hiện, ảnh trước/sau và xác nhận trên máy thật thuộc đợt triển khai.
