# H3 — Wave 1

## Catalog phát triển

Dùng `BIGUPDATE_WAVE1=1` trên server. Khi tạo phòng, gửi `gameMode` cùng một `map` hoặc `mapPool` Wave 1. Pool Wave 1 gồm sáu map chơi được Last Stand và Chaos Lab. Hội An hỗ trợ thêm Heist Rush. Catalog chọn mặc định tiếp tục dùng 11 map legacy trong giai đoạn A3.

## Thiết kế và kiểm tra

| Map | Phần thiết kế | Bằng chứng tự động |
| --- | --- | --- |
| Cam Ranh | Hai đường leo lên tháp trên thân tàu | Người chơi chạy lên tháp trong khoảng warning. Tide đạt 1,32 m và tháp vẫn an toàn |
| Hạ Long | Hai cụm cầu chia sáu panel và tuyến cố định ở phía nam | Bot loại panel đang cảnh báo khỏi tuyến ngay. Sáu panel vỡ đúng thứ tự, reset khôi phục cầu |
| Cầu Vàng | Bảy đoạn mặt cầu cong, cụm trụ chắn gió | Qua các mối nối trên sàn. Xung gió tác động ngoài vùng che và bằng 0 trong vùng che |
| Fansipan | Ga kính ba mặt, mái cao 16 m, đèn ấm và cabin chạy ngang | Bot tìm đường dưới mái. Cabin gây choáng khi va chạm. Ice đổi ma sát theo chu kỳ |
| Cái Răng | Bốn ghe kinematic và các nhánh bến cố định | Sàn mang cả bot và rương. Tám bot có mặt khi host rời phòng. Host vào lại nhận cùng trạng thái ghe |
| Hội An | Sân và hai bến cao hơn nước, bậc dẫn xuống bến thấp | LS và CL đi đến kết quả qua ba vòng bằng ring-out có điều khiển. HR kiểm tra cổng đóng ở đỉnh lũ, cổng còn lại mở và kết quả tính điểm sau ba vòng |

Các bài kiểm tra chạy Match và Rapier với bot. Heist Rush tua thời hạn vòng và đặt người giữ rương vào vùng bến để kiểm tra chính xác chuyển trạng thái và điểm. Trạng thái dùng để dựng ảnh nằm ở [wave1-states.json](wave1-states.json).

## Asset Polyfork

[Manifest](wave1-assets.json) ghi asset ID, URL trang, GLB tải về, bounds do Polyfork công bố, dung lượng và SHA-256. Registry dùng bounds đo từ GLB. Cam Ranh kéo giãn model tàu một người để phù hợp với thân sàn. Cầu Vàng dùng hai model bàn tay cơ bản kết hợp khối trụ đỡ tự dựng. Các map dùng collider thiết kế riêng cho mặt sàn, bến, mái và đường đi. Xem tham chiếu kiến trúc và ảnh trong [plan-bigupdate.md](../../../tasks/plan-bigupdate.md).

## Dựng ảnh review

```powershell
npm exec -w @bb/web vite -- build --mode map-review
node scripts/render-map-thumbs.mjs --wave1 --maps cam_ranh_sub,ha_long_bay,golden_bridge,fansipan_peak,cai_rang_market,hoi_an_lantern --states docs/reviews/bigupdate/wave1-states.json --out-dir docs/reviews/bigupdate/wave1
```

Trang review dùng GameScene của client và trạng thái do bài kiểm tra server ghi lại. Ảnh collider chụp đường viền các hộp tĩnh. Hồ sơ chuyển động ghe nằm trong snapshot. Cái Răng luôn chạy mechanic bob và drift, nên không có phase warning.

## Kết quả H3

- Typecheck và production build đạt. Bộ 53 nhóm kiểm thử đã chạy hết. Lượt tổng hợp báo một lỗi i18n ở thông báo room mới. Sau khi dùng lại nội dung đã dịch, nhóm i18n đạt khi chạy lại. Bản mới của nhóm rooms và toàn bộ 16 bài Wave 1 cũng đạt.
- Mỗi mode Hội An có hai WebSocket client tự động tạo/vào phòng, chạy lineup 10 giây và giải mã snapshot nhị phân từ trận đủ tám slot. Bài Match/Rapier riêng kiểm tra kết quả cuối trận.
- Sáu thumbnail PNG 768 × 432 đã đặt trong `apps/web/public/assets/maps`. Các ảnh start, warning, active, reset và collider ở [thư mục review](wave1/).

| Map | Draw call chỉ có map | Draw call cả khung review |
| --- | ---: | ---: |
| [Cam Ranh](../../../apps/web/public/assets/maps/cam_ranh_sub.png) | 32 | 59 |
| [Hạ Long](../../../apps/web/public/assets/maps/ha_long_bay.png) | 41 | 70 |
| [Cầu Vàng](../../../apps/web/public/assets/maps/golden_bridge.png) | 30 | 56 |
| [Fansipan](../../../apps/web/public/assets/maps/fansipan_peak.png) | 40 | 64 |
| [Cái Răng](../../../apps/web/public/assets/maps/cai_rang_market.png) | 40 | 65 |
| [Hội An](../../../apps/web/public/assets/maps/hoi_an_lantern.png) | 33 | 60 |

Đo lượt vẽ map với shadow pass tắt. Khung review đo riêng cảnh arena với shadow pass. B phụ trách playtest thủ công và đo FPS với tám nhân vật cùng VFX trên thiết bị.
