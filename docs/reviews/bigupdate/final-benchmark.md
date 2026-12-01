# B5.2 — Kết quả cuối

Đã hoàn thành đo và báo cáo; chưa đạt nghiệm thu 60 FPS Medium/High trên Intel UHD. Không mở H5/A5.2 từ số task.

Windows, i5-13420H, Intel UHD D3D11, Chrome, 1920×1080; warmup 10s + sample 60s/map. Medium giữ tám thú hiển thị, skin/ba slot VFX dày, ba lớp lông. Load fixture kéo dài round/target và respawn trước snapshot; không thay competitive acceptance.

| Map (Medium) | FPS | Median ms | p95 ms | p99 ms |
|---|---:|---:|---:|---:|
| cam_ranh_sub | 46.9 | 21.3 | 24.1 | 26.8 |
| ha_long_bay | 48.3 | 20.7 | 23.3 | 25.7 |
| golden_bridge | 43.4 | 23.1 | 25.3 | 26.6 |
| fansipan_peak | 45.6 | 22.0 | 24.6 | 27.4 |
| cai_rang_market | 45.6 | 22.0 | 24.4 | 26.3 |
| hoi_an_lantern | 44.2 | 22.4 | 24.7 | 27.0 |
| my_dinh_arena | 40.7 | 24.6 | 26.9 | 28.0 |
| hanoi_station | 36.8 | 27.3 | 29.7 | 30.7 |
| ben_thanh_hall | 41.4 | 24.2 | 26.7 | 28.3 |
| hue_citadel | 36.7 | 27.3 | 29.5 | 30.9 |
| landmark_81 | 43.3 | 23.0 | 26.9 | 29.5 |
| ben_tre_factory | 39.7 | 25.3 | 27.9 | 29.1 |

Huế High: 25.9 FPS, năm lớp lông. Huế Low: 60.003 FPS, không shell; chỉ xác nhận cửa sổ 60s này, không suy ra mọi map/mobile. Các preset có render scale/VFX/ambient khác nhau theo cấu hình sẵn có, không dùng Low để chứng nhận Medium. Raw có long frames, tick logs, particles, visible actors và settings: [performance.json](performance.json).

Map + shadow submissions tối đa: medium 37, high 37 (budget ≤45). Full map frame gồm hậu kỳ toàn cục: medium 39, high 52; không gọi full High frame đạt45. Profiles kiểm24 memberships × ba phase. Payload phase fixture tối đa 60 bytes (<200); không thay test worst-case codec của A.

Jitter Landmark full flow: cấu hình75±30ms/mỗi chiều, đo45–118ms, median85/p95=116ms; FIFO giữ thứ tự delta. Lifecycle20map, cache0dispose, owned batch dispose đúng một lần.

Provenance: 12mẫu Medium trước sửa normal rigid dưới nonuniform scale cuối; High/Low và phase profiles sau sửa. Không đổi nội dung geometry/preset/shell để che số đo. Physical mobile, H3 người chơi nhận diện và Internet NAT/TURN chưa xác minh. A5.2 official cutover giữ riêng cho Nhật/H5.
