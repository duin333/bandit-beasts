# H3 bổ sung — Địa hình, kích thước và mục tiêu Wave 1

## Phạm vi và số đo

Diện tích là vùng sàn tĩnh nối liền lớn nhất theo lưới XZ 0,5 m. Lưới loại khối đặc chắn người, loại mặt sàn chìm ở pha lũ và dùng bước cao tối đa 0,42 m giữa hai ô. Chỉ số này đo footprint, còn thời gian thoát được kiểm tra bằng Rapier. Số trước/sau nằm ở [baseline](wave1-layout-before.json) và [bản mở rộng](wave1-layout-after.json). Khoảng cách thẳng từ spawn xa nhất tới tâm là 11,4–15,1 m. Tuyến xa nhất đến tâm theo lưới bốn hướng là 14,5–21 m.

| Map | Sàn nối liền trước → sau | Tăng | Tình huống riêng |
|---|---:|---:|---|
| Cam Ranh | 496 → 610 m² | 23,0% | Sàn chính 39 × 14 m, tháp tránh lũ rộng hơn, lớp núi tạo hình vịnh. Vùng khô lớn nhất ở đỉnh lũ 59 → 66 m² |
| Hạ Long | 834 → 978 m² | 17,3% | Bờ đá nhiều cao độ, talus và karst nhiều lớp. Lối qua đảo khi cầu gãy 804 → 948 m² |
| Cầu Vàng | 489 → 615,5 m² | 25,9% | Hai vai cầu rộng hơn, cung cầu và đôi tay đá Blender thấy từ phía mép cầu |
| Fansipan | 1.045 → 1.280 m² | 22,5% | Ga 41 × 32 m, trần 16 m, đường cabin dài hơn và cụm đá sống núi bao quanh |
| Cái Răng | 531 → 654 m² | 23,2% | Sào treo hàng, nhánh bến rộng hơn. Khi tính cả ghe, vùng liên thông trên lưới là 911,5 m² ở 5,5 s và 953 m² ở 89,5 s |
| Hội An | 1.194 → 1.392,5 m² | 16,6% | Sân phố 40 × 26 m, hai bến rộng hơn, dốc nối bờ sông. Vùng khô lúc đỉnh lũ 1.158 → 1.352,5 m² |

## Blender và dữ liệu dùng chung

[File Blender](wave1-terrain.blend) chứa bãi đá, dốc bến, tay Cầu Vàng và cảnh quan Wave 1. Mesh xuất GLB theo hệ mét, Y-up. [Mã xuất Blender](../../../scripts/build-wave1-terrain.py) tạo GLB, checksum, marker kiểm tra và dữ liệu collider từ cùng mẫu mặt sàn. Chạy lại qua `blender --background --factory-startup --python-exit-code 1 --python scripts/build-wave1-terrain.py`.

Thử cả heightfield và triangle mesh Rapier bằng ray trên các điểm mẫu. Bản chơi dùng các dải cuboid ẩn sinh cùng lúc với GLB để server, prediction, camera, ray đạn, bot và rương dùng cùng mặt đỡ. Sai lệch cao độ tối đa tại các đỉnh ô là **10,15 cm ở Hạ Long** và **2,8 cm ở Hội An**. Với địa hình có tầng chồng, Wave 2 cần chốt collider theo từng vùng trước khi mở rộng cách xuất này.

## Theo mode

- Last Stand và Chaos Lab dùng bảng điểm mode và hướng dẫn sinh tồn. Scene, minimap và kết quả bỏ marker két/vòng bán.
- Heist Rush dùng hướng dẫn nhặt rương và mũi tên/vòng bến đang mở từ snapshot server. Khi bến đóng, HUD hiển thị trạng thái chờ.
- Team Score có nền hiển thị goal theo team từ dữ liệu score ball. Wave 1 chỉ dùng các mode trong pool phát triển hiện có.
- Các map legacy/custom theo luật bán rương dùng két. Replay đọc mode từ snapshot đầu để chọn đúng marker.

## Bằng chứng H3 bổ sung

- [Ảnh High](wave1-expanded/high/) và [ảnh Low](wave1-expanded/low/) từ Chrome WebGL. Ảnh hazard dùng [snapshot server](wave1-expanded-states.json).
- Test Rapier chạy 13 tổ hợp map–mode với tám slot. Cam Ranh có chạy thử từ góc spawn với mèo và voi trong warning 3 giây. Hội An chạy lên dốc khi mang rương nặng, đồng thời so mặt đỡ của rương với tia đạn. Kiểm tra thêm nhịp sập cầu, gió có vật chắn, cabin, ghe có bot/rương và kết nối lại.
- Test WebSocket Hội An khởi động và giải mã snapshot ở Last Stand, Chaos Lab và Heist Rush. Bài mô phỏng có điều khiển kiểm tra kết quả cuối vòng và bến quay đúng pha.
- Hạng mục review của người chơi gồm nhận diện ẩn tên và playtest thủ công. Kết quả tự động và ảnh trong hồ sơ này dùng để bàn giao cho lượt review.

- [Clip đường lên tháp Cam Ranh](wave1-expanded/cam-ranh-routes.gif) vẽ lại hai lượt chạy từ [tọa độ Rapier 60 Hz](wave1-cam-ranh-routes.json). Mèo tới tháp sau **1,18 s**, voi sau **1,60 s**. Hai lượt bắt đầu từ cùng góc spawn. Clip hiển thị đường chạy dưới dạng điểm và vệt trên ảnh map Low.
- Đã cập nhật sáu thumbnail của game. Bộ review có 42 PNG 768 × 432 gồm overview, hazard ở Low/High và collider ở High. Chromium cũng kiểm tra không có marker két trên arena tagged và bến Hội An khớp snapshot đang mở.
- Draw call vẽ riêng map là 8–21 ở Low và 9–22 ở High. Số đo của cảnh review không gồm trận với tám thú/VFX.
- `npm run typecheck`, `npm run build` và `npm test` thành công. Wave 1 có 21 bài kiểm tra. Trong full suite, `stream-room` báo EPIPE ở IPC teardown lần đầu và qua ở lần retry của runner.
