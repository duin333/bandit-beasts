# Báo cáo Phần D — Shader, ánh sáng, nước và thời tiết theo preset (D1–D6)

Ngày: 30/11/2026.
- Baseline D1: [shader-baseline/metrics.json](shader-baseline/metrics.json)
- Nghiệm thu D6 (4 preset × 3 cảnh × 8 thú): [shader-review/metrics.json](shader-review/metrics.json)

## Tổng hợp triển khai (D1–D5)

1. **D1 — Baseline & kiến trúc Three.js r170:** Đã chốt baseline WebGL2 (`ANGLE SwiftShader Vulkan 1.3.0`, `EXT_disjoint_timer_query_webgl2`, `EXT_color_buffer_float`) và 4 preset `low` / `medium` / `high` / `ultra` + `custom` trong [settings.ts](../../../apps/web/src/state/settings.ts).
2. **D2 & D4 — Bầu trời, mây và thời tiết (`apps/web/src/engine/environment.ts`):**
   - Sky scattering theo hướng nắng chung (`uSun`, `uHorizon`, `uZenith`, `uLight`), sao ban đêm (`uNight`), và mây phía dưới cho đỉnh núi (`uCloudBelow`).
   - Mây 2D nhiều tần số ở Low/Medium; raymarch volumetric (8 bước High, 14 bước + self-shadowing Ultra) với fallback mượt.
   - Thời tiết theo bản đồ & trạng thái trận (`environmentWeather`): tuyết ở Fansipan, mưa/ẩm ở Cam Ranh & Hội An khi lũ/bão.
3. **D3 — Nước và bờ (`apps/web/src/engine/water.ts`):**
   - `ArenaWater` 4 cấp: normal nhiều tầng sóng, Fresnel, foam đỉnh sóng & mép bờ theo depth, khúc xạ (`uOpaque`/`uDepth`) với fallback tự động khi thiết bị không hỗ trợ depth texture, và phản xạ SSR 8 bước ở Ultra.
   - Mực nước `waterY` bám trực tiếp theo snapshot server, không gắn displacement shader vào collider gameplay.
4. **D5 — Vật liệu mặt đất, độ ẩm và hậu kỳ (`groundmat.ts`, `fx.ts`, `scene.ts`):**
   - Thêm `groundWetness` (`uWetness`) vào [groundmat.ts](../../../apps/web/src/engine/groundmat.ts) tạo vũng ẩm & độ tối mặt đất khi mưa/lũ ngoài trời.
   - Chuẩn hóa `PostFx.set(bloom, grade, tier)` trong [fx.ts](../../../apps/web/src/engine/fx.ts) điều chỉnh bloom/saturation/contrast/vignette theo 4 tier, tự tắt bloom khi `reduceMotion` bật.

## Kết quả nghiệm thu D6 (Chromium WebGL2, 768×432, 8 thú)

| Bản đồ | Preset | CPU p95 (ms) | Sync p95 (ms) | Draw calls | Lỗi runtime/shader |
|---|---|---:|---:|---:|---:|
| `cam_ranh_sub` | `low` | 0.9 | 1.0 | 11 | 0 |
| `cam_ranh_sub` | `medium` | 1.8 | 1.9 | 20 | 0 |
| `cam_ranh_sub` | `high` | 5.1 | 5.2 | 42 | 0 |
| `cam_ranh_sub` | `ultra` | 1.1 | 1.2 | 42 | 0 |
| `fansipan_peak` | `low` | 0.6 | 0.6 | 17 | 0 |
| `fansipan_peak` | `medium` | 1.3 | 1.4 | 27 | 0 |
| `fansipan_peak` | `high` | 1.1 | 1.1 | 41 | 0 |
| `fansipan_peak` | `ultra` | 1.4 | 1.4 | 41 | 0 |
| `hoi_an_lantern` (đêm) | `low` | 0.6 | 0.6 | 12 | 0 |
| `hoi_an_lantern` (đêm) | `medium` | 1.0 | 1.1 | 21 | 0 |
| `hoi_an_lantern` (đêm) | `high` | 1.2 | 1.2 | 43 | 0 |
| `hoi_an_lantern` (đêm) | `ultra` | 2.3 | 2.4 | 43 | 0 |

- **Kiểm tra tổng thể:**
  - `npm run typecheck` (`@bb/server` + `@bb/web`): **PASS** (exit 0)
  - `npm --workspace=@bb/web run build`: **PASS** (exit 0)
  - `node scripts/review-shader-presets.mjs`: **PASS** (exit 0, 12 ảnh PNG có SHA-256, `faults: []`, tất cả ≤ 43 draw calls).
  - *Ghi chú thiết bị:* Số đo trên chạy bằng SwiftShader phần mềm trên desktop Windows; hiệu năng 60 FPS trên thiết bị di động thật giữ trạng thái chưa đo phần cứng di động.
