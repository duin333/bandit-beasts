# Wave 2 · Kho đồ Solana

Đối chiếu [Figma V2](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/?node-id=39-92) và [FIGMA_HANDOFF.md](../../../FIGMA_HANDOFF.md), mục 4 và 6. Nhánh local `bb/nhat-ui-latest`, nền `0ac7c0c` cùng thay đổi Wave 1. Không đổi logic server, ví hoặc dữ liệu thưởng.

## Nghiệm thu

Ước tính **95/100** theo mức hoàn thành yêu cầu. Cả 8 khung đạt kích thước và bố cục kiểm tra. Điểm trừ dành cho sai khác nhỏ ở ánh sáng 3D, icon, màu độ hiếm và vùng bấm nhỏ trên mobile. Chưa đo độ khớp từng pixel hay thử trên điện thoại thật.

- [x] Desktop 1280×720 có khung 960×500 tại (160, 82). Mobile ngang 844×390 có khung 772×304 tại (36, 22). Giữ Quay lại, 4 tab, 4 số đếm và thanh dưới.
- [x] Rương có 4 cột, hiện 8 thẻ desktop hoặc 4 thẻ mobile trước khi cuộn. Xem được cả 10 rương, mỗi rương có nút xem 15 món. Giữ thứ tự ưu tiên rương sở hữu.
- [x] Chìa khóa có 5 thẻ cao đều, 5 giá theo cấu hình và thanh mẹo. Giữ GLB gốc, RoomEnvironment và phản xạ kim loại. Căn lại khung và ánh sáng riêng cho thumbnail rương.
- [x] Vật phẩm có Đồ của tôi, trạng thái trống với 3 rương, Danh mục đủ 150 món và bộ lọc theo rương.
- [x] Vòng quay có 10 ô theo đúng thứ tự, 5 nhóm thưởng và tổng tỷ lệ gốc 100%. Kiểm tra được dòng kết quả sau khi đóng hộp nhận quà.

## Bảng phản biện logic cho Nhật

| Màn | Đối chiếu trước khi sửa | Cách xử lý và việc cần xác nhận |
|---|---|---|
| Chung | Figma dùng tài khoản có sẵn Xu và SOL. | Giữ số dư của phiên hiện tại. Ảnh chụp dùng tài khoản khách chưa nối ví. |
| 20 | Hai rương cuối thay đổi khi người chơi có rương được ưu tiên. | Gợi ý cuộn dùng số thẻ và nội dung còn khuất. Với kho trống, ×0 vô hiệu hóa và vẫn xem được 15 món. Có rương mà thiếu chìa sẽ hiện giá mua chìa. Đủ cả hai mới hiện Mở. |
| 20 | Phần trăm sau số chìa là `spinChance`. | Đó là cơ hội nhận vé khi mở rương. Đề xuất thêm nhãn “Vé” để tránh hiểu thành xác suất ra vật phẩm. |
| 21 | `SOLANA_KEYS.questHint` ghi 2 thử thách Ngày cho Chìa Đồng và 2 Tuần cho Chìa Bạc Thánh. | Giữ mô tả từ cấu hình. Nhật cần đối chiếu với nhánh cấp chìa trong `challenges.ts` trước khi hứa thưởng sau 2 nhiệm vụ. Giữ các mức 0.005, 0.012, 0.025, 0.05 và 0.1 SOL. |
| 22 | Nút Mở rương ngay trên màn trống có thể bị hiểu là tiêu rương. | Chỉ chuyển sang tab Rương. Các thao tác trang bị, mint và bán tiếp tục dùng handler cũ. |
| 23 | Các ô bằng nhau về góc nhưng có trọng số khác nhau. `spinLuckyWheelAtomic` lọc món đã hết rồi tính lại tổng trọng số. | Ghi **Tỷ lệ gốc**. Nhóm theo `LUCKY_WHEEL_SLOTS` được 2%, 5%, 11%, 34%, 48% từ Huyền thoại đến Thường. Nếu muốn tỷ lệ tại thời điểm quay, server cần gửi danh sách còn khả dụng. Giữ nguyên kết quả theo chỉ số ô server trả về. |

## Kiểm thử

| Phép thử | Kết quả |
|---|---|
| `npm run typecheck` | Đạt cả web và server. |
| `npm run build` | Đạt. Vite cảnh báo Rapier lớn hơn 1.500 kB và `ui.ts` có cả import tĩnh và động. |
| `node --import tsx --test test/wheel-rewards.test.ts test/draw-and-crates.test.ts test/b1-loot-drops.test.ts test/b-ui-i18n.test.ts test/i18n-coverage.test.ts` trong `apps/server` | 6/6 đạt. Có kiểm tra thứ tự và làm tròn khi tổng trọng số thay đổi. Chưa chạy toàn bộ bộ test. |
| Playwright Chromium trên localhost, tiếng Việt, 2 kích thước | 16 ảnh. Không có lỗi console, shader hay request HTTP ≥400 trong lượt đo. Không tràn khung `#invBody` ở cả 16 trạng thái. Cuộn nội bộ ở lưới rương và danh mục. |
| Thử nút bằng dữ liệu tạm trong trình duyệt | Mở rương classic, chọn mua chìa legendary và quay gọi đúng callback một lần. Nút quay khóa khi chờ và khi hết vé. Mô phỏng kết quả ô 9 dừng tại 18° sau 9 vòng. Không ký giao dịch, không gửi SOL hay ghi thưởng thật. |

**Chi phí dựng ảnh 3D.** Đếm lũy kế draw calls và tam giác trên framebuffer chính của canvas thumbnail 192×192 từ lúc tải trang, cùng kết quả trên hai viewport. Đây là chi phí dựng thumbnail theo luồng kiểm tra, không đại diện cho mỗi khung hình trong trận.

| Mốc đo | Draw calls | Tam giác |
|---|---:|---:|
| 10 rương | 296 | 265.606 |
| Sau khi xem 15 món trong rương Hư Không và mở Chìa khóa | 314 | 272.160 |
| Đồ của tôi trống | 314 | 272.160 |
| Vòng quay | 315 | 272.564 |
| Sau khi mở và lọc danh mục | 431 | 320.642 |

## Ảnh thực tế

| Màn và node Figma | Desktop 1280×720 | Mobile ngang 844×390 |
|---|---|---|
| 20 · 147:1747 / 147:2001 | ![Rương desktop](20-crates-1280.png) | ![Rương mobile](20-crates-844.png) |
| 21 · 147:2181 / 147:2375 | ![Chìa desktop](21-keys-1280.png) | ![Chìa mobile](21-keys-844.png) |
| 22 · 147:2569 / 147:2702 | ![Vật phẩm desktop](22-items-1280.png) | ![Vật phẩm mobile](22-items-844.png) |
| 23 · 147:2835 / 147:3001 | ![Vòng quay desktop](23-wheel-1280.png) | ![Vòng quay mobile](23-wheel-844.png) |

| Trạng thái bổ sung | Desktop | Mobile ngang |
|---|---|---|
| Cuối danh sách rương | [Ảnh](20-last-1280.png) | [Ảnh](20-last-844.png) |
| Lọc theo rương | [Ảnh](22-catalog-1280.png) | [Ảnh](22-catalog-844.png) |
| Có rương, có hoặc thiếu chìa (mô phỏng) | [Ảnh](20-actions-1280.png) | [Ảnh](20-actions-844.png) |
| Sau khi nhận thưởng (mô phỏng) | [Ảnh](23-result-1280.png) | [Ảnh](23-result-844.png) |
