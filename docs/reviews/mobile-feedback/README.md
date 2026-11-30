# Nghiệm thu Mobile Feedback

Các ảnh trước/sau dùng Chrome trên Windows với server game local và bản web production. Ma trận ngang gồm 568×320 VI, 844×390 EN với cỡ HUD 1,4× và nút 1,5×, 932×430 VI, cùng một lượt desktop 1440×900 EN. Cấu hình 844×390 còn thử thanh dưới 20 px, vùng khuyết 44 px ở từng bên và xoay dọc rồi trở lại ngang. Các vùng khuyết được mô phỏng. Tên người chơi, nội dung chat và gói kết quả dài là dữ liệu thử.

Đã mở và đối chiếu 27 ảnh trước sửa và 44 ảnh sau sửa. Kiểm tra hình học và hit-test đã qua ở bốn cấu hình. Nút thoát nhận chạm khi mở kết quả, ở cuối vùng cuộn, khi quay lại từ replay và ở màn hòa. Cụm điều khiển vừa trong viewport sau khi tăng kích cỡ và đổi bên vùng an toàn. Trong lúc gửi dồn tin, HUD hiển thị một toast. [Log kiểm tra bố cục](layout-tests.log)

| Cảnh | Trước | Sau |
| --- | --- | --- |
| Lobby ở cỡ giao diện lớn nhất | [844×390](before/landscape-en-lobby.jpg) | [844×390](after/landscape-en-lobby.jpg) |
| HUD với chat và thông báo dồn | [568×320](before/compact-vi-hud.jpg) | [568×320](after/compact-vi-hud.jpg) |
| Chat nhanh | [568×320](before/compact-vi-quick-chat.jpg) | [568×320](after/compact-vi-quick-chat.jpg) |
| Bình chọn sự kiện | [568×320](before/compact-vi-vote.jpg) | [568×320](after/compact-vi-vote.jpg) |
| Mất kết nối | [568×320](before/compact-vi-disconnect.jpg) | [568×320](after/compact-vi-disconnect.jpg) |
| Kết quả với 4 đội và danh hiệu dài | [568×320](before/compact-vi-result.jpg) | [568×320](after/compact-vi-result.jpg) |
| Cuối vùng cuộn của kết quả | [568×320](before/compact-vi-result-scrolled.jpg) | [568×320](after/compact-vi-result-scrolled.jpg) |

Ảnh kết quả sau sửa gồm [trận hòa](after/compact-vi-result-draw.jpg), [quay về từ replay](after/compact-vi-result-replay-return.jpg), [vùng khuyết trái](after/landscape-en-result-safe-left.jpg) và [vùng khuyết phải](after/landscape-en-result-safe-right.jpg). Replay trong kiểm tra bố cục dùng header BBR1 mẫu để thử luồng mở và quay về. Codec replay được kiểm riêng trong suite server.

Các ảnh bổ sung gồm [hướng dẫn luyện tập](after/compact-vi-tutorial.jpg), [chọn lõi](after/compact-vi-core-vote.jpg) và [trạng thái xoay dọc](after/landscape-en-portrait.jpg).

[Số đo và trace trước sửa](before/report.json) ghi lại các tọa độ và kết quả reconnect. [Số đo lobby trước sửa](before/lobby-report.json) lấy từ bản giữa kỳ trước khi sửa riêng lobby. [Số đo và trace sau sửa](after/report.json) ghi hình học, đích nhận chạm, số toast, trạng thái socket và đường dẫn asset. Chuỗi kiểm tra ảnh dùng [verify-mobile-layout.mts](../../../scripts/verify-mobile-layout.mts). WebGL ở các lượt có thể dùng chất lượng đồ họa khác nhau.

## Asset và điều khiển

- Nút hành động và nút thoát lấy từ bộ Kenney đã dùng trong game. Cần gạt dùng `frame-grey.png` và `btn-blue.png`. Thông báo và trạng thái mạng dùng `k-panel` cùng `btn-grey.png`, `btn-yellow.png` và icon cảnh báo. Nút Studio dùng `ed-film.png`. Tất cả đường dẫn asset pack ghi nhận ở các cảnh sau sửa trả HTTP thành công.
- Tám ca hồi quy Chrome kiểm tra joystick, xoay camera, nhấn nhanh và giữ đấm, nâng từng ngón, zoom hai ngón, thao tác ba ngón, xóa trạng thái khi mất focus và vòng đời WebSocket. [verify-mobile-regressions.mts](../../../scripts/verify-mobile-regressions.mts)
- Trên server local, disconnect người chơi duy nhất trước đây phá hủy phòng và phát `RESUME_FAILED`. Bản sửa giữ phòng trong cửa sổ resume 30 giây. Trace sau sửa đối chiếu ID trước và sau reconnect. Test server kiểm tra thêm token sai, hết hạn và thao tác rời phòng chủ động.

## Kiểm thử và trạng thái còn mở

- `npm run typecheck`, `npm run build`, `resume`, `badnet`, `i18n-coverage` và kiểm thử Chrome đa chạm/WebSocket đã qua. `badnet` chạy với `NO_START_AUG=1` như runner của repo. [Log build](build.log)
- Lượt đầu `npm test` đạt 45/49 nhóm. Lượt bổ sung bên dưới đã xử lý các mục này. [Log lượt đầu](server-tests.log)
- Nghiệm thu thiết bị thật còn mở. Chưa có lượt chạy Capacitor trên iPhone hoặc Android thật để xác minh thao tác cạnh màn hình, vùng khuyết thật, phục hồi app từ nền và chuyển Wi-Fi ↔ dữ liệu di động.

## Thu gọn chữ và chọn lõi trên điện thoại

Khung chọn lõi tối đa 492 px trên màn 844 px. Ở 568×320 với HUD 1,4× và nút 1,5×, khung rộng 464 px. Tên và mô tả xuống dòng trong thẻ dọc. Dấu đã chọn nằm trên hàng tiêu đề nên không đè vào nội dung thẻ. Mỗi ngôn ngữ được thử đổi khi khung đang mở.

| Ngôn ngữ | Chọn lõi trước | Chọn lõi sau | Kết quả sau |
| --- | --- | --- | --- |
| Việt | [Ảnh](copy-before/copy-vi-core-picked.jpg) | [Ảnh](copy-after/copy-vi-core-picked.jpg) | [Ảnh](copy-after/copy-vi-result.jpg) |
| Anh | [Ảnh](copy-before/copy-en-core-picked.jpg) | [Ảnh](copy-after/copy-en-core-picked.jpg) | [Ảnh](copy-after/copy-en-result.jpg) |
| Trung | [Ảnh](copy-before/copy-zh-core-picked.jpg) | [Ảnh](copy-after/copy-zh-core-picked.jpg) | [Ảnh](copy-after/copy-zh-result.jpg) |
| Nhật | [Ảnh](copy-before/copy-ja-core-picked.jpg) | [Ảnh](copy-after/copy-ja-core-picked.jpg) | [Ảnh](copy-after/copy-ja-result.jpg) |
| Hàn | [Ảnh](copy-before/copy-ko-core-picked.jpg) | [Ảnh](copy-after/copy-ko-core-picked.jpg) | [Ảnh](copy-after/copy-ko-result.jpg) |

- Nội dung bình chọn sự kiện được rút gọn bằng câu riêng có đủ năm bản dịch. Lobby rút gọn tên phòng trên một dòng, đồng thời giữ tên đầy đủ trong DOM. Bốn bảng điểm vừa một hàng trên màn 568 px. Nút **Về trang chủ** và mục xác minh kết quả đều có bản dịch. [Bình chọn](copy-after/copy-vi-vote.jpg) · [Lobby tên dài](copy-after/copy-vi-lobby.jpg) · [Xác minh kết quả](copy-after/copy-zh-result-verification.jpg)
- Banner cài app nằm trong trang chủ và không phủ nhóm nút. Tám câu chat nhanh đều nhận chạm trên cả năm cấu hình. [Banner trước](copy-before/copy-vi-home-install.jpg) · [Banner sau](copy-after/copy-vi-home-install.jpg) · [Chat nhanh](copy-after/copy-vi-quick-chat.jpg)
- Danh mục 50 lõi và 11 sự kiện, các gợi ý ngắn và chuỗi UI đã sửa đều vượt kiểm tra đủ năm cột không rỗng. 20 lượt thử thẻ dài nhất ở bốn bậc và năm ngôn ngữ trên 568×320 đã qua phép đo tràn chữ và hit-test. [Số đo trước](copy-before/report.json) · [Số đo sau](copy-after/report.json) · [Số đo thẻ dài](copy-after/core-stress-report.json)
- Chín ca hồi quy Chrome qua, gồm nhấc ngón ngoài nút và dọn input khi rời trận. Chrome kết nối lại đúng nhân vật sau một lần ngắt ngắn. Khi ngoại tuyến 31 giây, client chờ đến lúc online, báo lỗi resume một lần và trở về trang chủ. [Log đa chạm và vòng đời socket](input-followup.log) · [Trace hết hạn](final/resume-expired-report.json)
- `npm test` đạt 49/49 nhóm. Điều chỉnh chướng ngại cạnh đường ray oval để tàu có khoảng hở theo bộ hồi quy hiện có. Cập nhật các phép kiểm tra Chaos theo số hiệu ứng, lượng đạn, ngòi bom và quá trình rơi dù thực tế. [Log toàn bộ suite](server-tests-followup.log) · [Log xác minh bố cục và năm ngôn ngữ](copy-layout-tests.log)

## Bản Capacitor để nghiệm thu

- Đã build web với địa chỉ WebSocket từ workflow mobile và chạy `cap sync`. `assembleDebug` thành công và `apksigner` xác minh chữ ký v2. APK chứa `main-C4ikbrHh.js` và `main-CYFFx9_r.css`. SHA-256 của APK là `9525e7d9a28a759233ca39fd4caecfa0d1627dc1ec165ad0e9ff63511a783c4f`. [Log build web](native-web-build.log) · [Log đồng bộ và đóng gói Android](native-android-build.log) · [APK debug cục bộ](../../../apps/web/android/app/build/outputs/apk/debug/app-debug.apk)
- APK chạy trong WebView Android 153 trên AVD 914×411 CSS px. Client vào trận với server cô lập và gửi input qua WebSocket. Sau nút Home của Android và mở lại app, ghi nhận `hidden` → `visible` và một WebSocket. Khung chọn lõi dùng dữ liệu kiểm thử, đo được khoảng 472 px. Nút **Home** trên màn kết quả kiểm thử nhận chạm và đưa người chơi về trang chủ. Lượt thử lại khởi động được WebView nhưng hết thời gian chờ `welcome` từ server cô lập. [HUD](native-android/hud.png) · [Chọn lõi](native-android/core-vote-fixture.png) · [Kết quả](native-android/result-fixture.png) · [Số đo và trace](native-android/report.json)
- Ảnh Android phát hiện nhãn kết nối lại chạm logo trang chủ. Đã chuyển nhãn xuống dưới nhóm tiện ích bên phải. Kiểm tra bằng chế độ máy bay trong AVD và đo trên Chrome bằng cả năm ngôn ngữ. Nhãn nằm trong viewport và tách khỏi logo, header và footer. [Android trước](native-android/home-reconnect-before.png) · [Android sau](native-android/home-reconnect-after.png) · [Số đo Android](native-android/home-reconnect-report.json) · [Chrome trước](home-reconnect-before/landscape-en-home-reconnect.jpg) · [Chrome sau](home-reconnect-after/copy-en-home-reconnect.jpg) · [Số đo năm ngôn ngữ](home-reconnect-after/home-reconnect-report.json)
- ADB chỉ phát hiện AVD `Medium_Phone`. Máy Windows hiện chưa có iPhone kết nối và chưa có Xcode để đóng gói hoặc cài app iOS. Checklist nghiệm thu trên thiết bị thật vẫn mở.
