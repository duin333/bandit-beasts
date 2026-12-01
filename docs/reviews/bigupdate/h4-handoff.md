# Checkpoint H4 — Bàn Giao Phần A (A0–A5.1) Cho Phần B

**Ngày lập:** 2026-12-01  
**Nhánh:** `bb/bigupdate-a`  
**Trạng thái:** **ĐẠT Checkpoint H4** — Sẵn sàng bàn giao 12 map Việt Nam, 4 mode, 7 mechanic primitive và chính sách migration A5.1 cho Phần B. **Chưa** chạy A5.2 cutover (chờ B5.1 + B5.2 đạt theo gate H5).

---

## 1. Kết Quả Kiểm Chứng Tự Động (TC + BUILD + SUITE)

| Hạng mục | Lệnh | Kết quả |
|---|---|---|
| TypeScript Server & Web | `npm run typecheck` | **PASS** (0 lỗi) |
| Custom Map + A5.1 Migration | `npx tsx apps/server/test/custommap.test.ts` | **PASS** |
| Vietnam Maps Wave 1 + Wave 2 + A5.1 | `npx tsx --test apps/server/test/vietnam-maps.test.ts` | **PASS 29/29** |
| Mode State Machines | `npx tsx --test apps/server/test/modes.test.ts` | **PASS 6/6** |
| Arena Mechanics & Bots | `npx tsx --test apps/server/test/arena-mechanics.test.ts` | **PASS 11/11** |
| Full Server Regression Suite | `npm test` (`apps/server/test/run-all.mjs`) | **PASS 100%** (exit 0) |
| Production Web Build | `npm --workspace=@bb/web run build` | **PASS** (8.62s) |

---

## 2. Số Đo Server Physics, Payload & Bots (H4)

- **Physics Tick (Rapier 60Hz):** trung bình **`0.219 ms/tick`** trên `40,237` tick (`671s` mô phỏng trận 8 người/bot trong `smoke`).
- **Binary Snapshot & Delta Compression:**
  - Trận Duo 8 người: JSON `521.0 kbps` → Binary **`102.9 kbps` (20%)**.
  - Delta compression: `500` gói (`13` keyframe, `487` delta) giảm `314,908 → 133,096 bytes` (**tiết kiệm 58%**).
- **Mechanics Binary Payload (Worst-case Integration Fixture):** **`156 bytes/snapshot`** (đạt ngân sách **`< 200 bytes`**, tương đương `< 3.12 KB/s/client` ở 20Hz).
- **Bots & Prediction:**
  - Client prediction (RTT 150ms): lệch giảm từ avg `1.49m` / p95 `2.14m` → avg **`0.13m`** / p95 **`0.33m`**.
  - 8 bot chạy xuyên round reset trên Chaos Lab, Heist Rush (nhặt rương → cổng thoát, gạt cần gạt mở rào), Team Score và Last Stand (tránh lũ/sàn vỡ/tàu hỏa) không hồi sinh đội đã loại, không NaN/rơi lọt sàn.
- **Lưu ý ranh giới A/B:** Báo cáo H4 chỉ xác nhận server physics, codec, bots, map geometry & asset integrity. **Chưa** tuyên bố FPS desktop/mobile đạt thay Phần B.

---

## 3. Ma Trận 12 Map Việt Nam (24 Mode Memberships — Đúng 6 Map/Mode)

| Wave | Map ID | Tên | Modes | Mechanics / Đặc Trưng |
|---|---|---|---|---|
| Wave 1 | `cam_ranh_sub` | Tàu Ngầm Cam Ranh | LS, CL | `tide_submerge` + dốc thoát lên tháp chỉ huy |
| Wave 1 | `ha_long_bay` | Vịnh Hạ Long | LS, CL | `break_floor` (timer) + karst đá vôi |
| Wave 1 | `golden_bridge` | Cầu Vàng Bà Nà | LS, CL | `wind_gust` + cover shadow + 2 tay đá |
| Wave 1 | `fansipan_peak` | Đỉnh Fansipan | LS, CL | `ice_cycle` + cabin cáp treo (`sweeper`) |
| Wave 1 | `cai_rang_market` | Chợ Nổi Cái Răng | LS, CL | `boat_drift` + sà lan nổi (`movers`) |
| Wave 1 | `hoi_an_lantern` | Phố Cổ Hội An | LS, HR, CL | `tide_submerge` + `escape_gate` (2 bến thoát) |
| Wave 2 | `my_dinh_arena` | Sân Vận Động Mỹ Đình | TS | `score_ball` (football, target 5) + tường cong 360° |
| Wave 2 | `hanoi_station` | Ga Hà Nội | TS, HR | `score_ball` (coal) + 2 đầu máy hơi nước 9m + `escape_gate` |
| Wave 2 | `ben_thanh_hall` | Chợ Bến Thành | HR, TS | `escape_gate` (4 cửa Đ–T–N–B) + `score_ball` |
| Wave 2 | `hue_citadel` | Đại Nội Huế | TS, HR | `score_ball` (fireball) + `escape_gate` + hào Hồ Thái Dịch |
| Wave 2 | `landmark_81` | Sảnh Kính Landmark 81 | HR, TS | `break_floor` (weight ≥2.2s) + 2 thang máy + GLSL Cloud Sea |
| Wave 2 | `ben_tre_factory` | Xưởng Kẹo Dừa Bến Tre | TS, HR | `score_ball` (candy) + 4 băng chuyền 2 tầng + 2 cần gạt |

- **Hàng rào & chống nhảy rào (Wave 2):** Cả 6 map Wave 2 đều có hàng rào Polyfork đồng bộ phong cách từng địa danh ghép khít không khe hở + 24 tường collider tàng hình cao `12.0m` bao 4 cạnh.
- **Asset manifests bàn giao B:**
  - `packages/shared/src/polyfork-bounds.ts` (**241** Polyfork GLB đã đo bounds).
  - `packages/shared/src/maps/wave1-terrain-data.ts` & `wave2-terrain-data.ts` (toàn bộ GLB Blender kèm SHA-256).
  - `docs/reviews/bigupdate/wave2-assets.json` & ảnh Low/High RTX 3050 trong `docs/reviews/bigupdate/wave2-v2/{low,high}/` (`missing=0`).

---

## 4. Chính Sách Migration A5.1 (Legacy ID / Custom / Replay)

Triển khai trong `packages/shared/src/mapkit.ts`, `packages/shared/src/maps/index.ts`, `packages/shared/src/maps/custom.ts`:

- **Không tạo alias map cũ trong catalog chính thức:** `LEGACY_MAP_IDS` (11 ID) và `VIETNAM_IDS` (12 ID) hoàn toàn tách biệt; không xóa file GLB/binary cũ.
- **Settings / Default (`migrateMapSetting`):** giữ nguyên `custom_*` và ID hợp lệ trong catalog; ID cũ hoặc không hợp lệ chuyển xác định về `DEFAULT_VIETNAM_MAP_BY_MODE[mode]` (`cam_ranh_sub`, `my_dinh_arena`, `ben_thanh_hall`, `ha_long_bay`).
- **Vote / Lobby Pool (`migrateMapPool`):** lọc bỏ ID cũ / sai mode; nếu rỗng tự động fallback về đủ 6 map hợp lệ của mode.
- **Replay cũ (`resolveReplayMap` + `LEGACY_MAPS`):** giải mã rõ theo 3 nguồn `vietnam` / `custom` (kèm spec) / `legacy_archive`, báo lỗi tường minh (`missing_custom_spec`, `invalid_custom_spec`, `unknown_map`) thay vì crash.
- **Custom Maps (`custom_*`):** tách hoàn toàn khỏi `HARBOR` (`CUSTOM_ALLOWED_EVENTS` độc lập), giữ non-enumerable trong `MAPS`, editor/validate/match/rematch/community library hoạt động bình thường.
