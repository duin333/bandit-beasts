# Rà soát giao diện Zooz Days · Wave 1–6

Nhánh `bb/nhat-ui-latest` · Bản local. Xem ảnh theo từng dòng bên dưới. Ảnh thử ở kích thước khác và số đo thô nằm trong các thư mục cạnh báo cáo.

## Kết quả

- [x] Kiểm tra 26 màn ở 1280×720 và 844×390 trong Chromium. Các màn dùng khung chung giữ kích thước 960×500 và 772×304.
- [x] Kiểm tra thêm một số luồng ở 1920×1080, 736×414 và 667×375. Vùng cuộn được đánh giá theo phần nhìn thấy sau khi cắt bởi khung cha.
- [x] Kiểm tra chuyển tab, chọn thú, bộ lọc, tạo và vào phòng, chọn bản đồ, sân tập, HUD, lõi, kết quả trận và khán giả. Giữ asset, ID và logic game hiện tại.
- [x] Typecheck bằng `npm run typecheck` và build bằng `npm run build` thành công. Vite còn cảnh báo về tách gói và kích thước gói.
- [x] 28 bài kiểm thử liên quan qua sau khi chạy lại. Lần đầu 25/28 qua. Test augments-v2 cần bỏ cờ NO_START_AUG để bật lõi đầu trận. Hai test stream và stream-room chạy riêng sau khi server kiểm thử quá thời gian khởi động. Dùng `node --import tsx --test --test-concurrency=1` trong apps/server. Chưa chạy toàn bộ suite.

Ước tính hoàn thành 90% phạm vi kiểm tra bố cục. Đây là đánh giá thủ công, chưa đo độ khớp từng pixel. Còn cần xác nhận trên điện thoại thật, trình duyệt Safari và tên dài ở các ngôn ngữ khác. Một số trạng thái trận và khán giả dùng dữ liệu mô phỏng trong trình duyệt. Không gửi giao dịch SOL.

## Ghi chú cho Nhật

| Phần | Quan sát | Cách xử lý |
|---|---|---|
| Cửa hàng | Ảnh thú bị cắt ở mép danh sách sau khi cuộn. Vùng bấm hai mũi tên thực tế tách riêng. | Chia đều ô theo bề rộng, cuộn dừng ở đầu ô, giảm chiều cao nút trên mobile. |
| Khung chung | Trừ cố định 320 px chiều ngang khiến cửa sổ desktop hẹp mất nhiều diện tích. | Giảm lề ở cỡ trung gian, giữ kích thước tối đa và giới hạn theo vùng an toàn. |
| Khán giả | Bảng dự đoán chiếm chiều ngang của cả thanh bên dưới. Nút Donate bị cắt khi xem 4 đội. | Chỉ chừa cột bên phải cho bảng nổi. Rút gọn tên và biểu tượng phụ ở màn nhỏ. |
| Thông báo | Thông báo nhiệt độ che lựa chọn dự đoán ở 667 px. | Giới hạn phần chữ giữa bảng điểm và dự đoán. Tăng chỗ cho nhãn vòng đấu trên hàng trên cùng. |
| Lớp phủ | Công cụ tạo bản đồ che lobby khi mở, tên kỹ năng nằm ngoài vòng tròn. | Đây là các lớp có chủ đích. Giữ nguyên thao tác và nút đóng. |

## Ảnh đối chiếu

Wave | Màn | Desktop 1280×720 | Ngang 844×390
---|---|---|---
1 | 01 Cửa hàng | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=61-60) · [Ảnh](final/shop-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=62-208) · [Ảnh](final/shop-844.png)
1 | 12 Thành tựu | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=124-967) · [Ảnh](final/profile-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=124-1303) · [Ảnh](final/profile-844.png)
2 | 20 Rương | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=147-1747) · [Ảnh](final/20-crates-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=147-2001) · [Ảnh](final/20-crates-844.png)
2 | 21 Chìa khóa | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=147-2181) · [Ảnh](final/21-keys-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=147-2375) · [Ảnh](final/21-keys-844.png)
2 | 22 Vật phẩm | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=147-2569) · [Ảnh](final/22-items-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=147-2702) · [Ảnh](final/22-items-844.png)
2 | 23 Vòng quay | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=147-2835) · [Ảnh](final/23-wheel-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=147-3001) · [Ảnh](final/23-wheel-844.png)
3 | 03 Chế độ | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=82-365) · [Ảnh](final/03-mode-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=82-516) · [Ảnh](final/03-mode-844.png)
3 | 09 Phòng mở | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=111-726) · [Ảnh](final/09-open-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=111-940) · [Ảnh](final/09-open-844.png)
3 | 10 Tạo phòng | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=111-1123) · [Ảnh](final/10-create-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=111-1286) · [Ảnh](final/10-create-844.png)
3 | 11 Nhập mã | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=112-901) · [Ảnh](final/11-code-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=112-1008) · [Ảnh](final/11-code-844.png)
3 | 05 Chủ phòng | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=142-1959) · [Ảnh](final/05-host-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=142-2131) · [Ảnh](final/05-host-844.png)
3 | 13 Khách | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=124-1617) · [Ảnh](final/13-guest-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=124-1774) · [Ảnh](final/13-guest-844.png)
3 | 19 Bốn đội | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=142-1587) · [Ảnh](final/19-chaos-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=142-1775) · [Ảnh](final/19-chaos-844.png)
3 | 08 Chọn bản đồ | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=100-789) · [Ảnh](final/08-vote-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=100-851) · [Ảnh](final/08-vote-844.png)
4 | 02 Loading | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=72-344) · [Ảnh](final/02-vault-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=73-344) · [Ảnh](final/02-vault-844.png)
4 | 04 Khởi động | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=92-503) · [Ảnh](final/04-warmup-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=92-683) · [Ảnh](final/04-warmup-844.png)
4 | 17 Tập luyện | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=140-1483) · [Ảnh](final/17-training-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=140-1577) · [Ảnh](final/17-training-844.png)
5 | 24 HUD sống | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=152-2177) · [Ảnh](main/24-alive-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=152-2261) · [Ảnh](main/24-alive-844.png)
5 | 25 Đã loại | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=152-2375) · [Ảnh](main/25-out-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=152-2459) · [Ảnh](main/25-out-844.png)
5 | 07 Lõi | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=100-629) · [Ảnh](main/07-core-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=100-709) · [Ảnh](main/07-core-844.png)
5 | 06 Hai đội | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=108-675) · [Ảnh](main/06-teams-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=108-862) · [Ảnh](main/06-teams-844.png)
5 | 18 Chuỗi trận | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=146-1749) · [Ảnh](main/18-series-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=146-1934) · [Ảnh](main/18-series-844.png)
6 | 14 Trực tiếp | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=125-1287) · [Ảnh](main/14-live-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=125-1472) · [Ảnh](main/14-live-844.png)
6 | 15 Khán giả | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=125-1657) · [Ảnh](main/15-watch-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=125-1792) · [Ảnh](main/15-watch-844.png)
6 | 16 Phá sân | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=125-1927) · [Ảnh](main/16-chaos-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=125-2121) · [Ảnh](main/16-chaos-844.png)
6 | 26 Donate | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=153-2241) · [Ảnh](main/26-donate-1280.png) | [Figma](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=153-2461) · [Ảnh](main/26-donate-844.png)

### Cửa hàng và khán giả

![Skin desktop](final/skin-1280.png)
![Skin mobile](narrow/skin-667.png)
![Khán giả 667×375](dock/26-donate-667.png)
![Khán giả 736×414](dock/26-donate-736.png)

## Mẫu đo WebGL2

Chromium headless dùng SwiftShader. Máy chạy đồng thời nhiều bài thử, FPS chỉ phản ánh lần đo này. Không thấy lỗi biên dịch shader hoặc ngoại lệ JS trong các luồng đã chạy thành công.

| Màn | Kích thước | FPS mẫu | Draw calls | Tam giác |
|---|---|---:|---:|---:|
| Loading | 844×390 | 13 | 16 | 50.721 |
| Khởi động | 844×390 | 12 | 27 | 43.113 |
| HUD sống | 1280×720 | 2 | 182 | 230.874 |
| Donate | 844×390 | 5 | 54 | 121.089 |
