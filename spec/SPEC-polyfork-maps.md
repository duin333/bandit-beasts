# Spec: `polyfork-maps` — Rebuild 11 Maps with Polyfork 3D Kits & Exact Colliders — V1

## Objective
Thay thế toàn bộ hệ thống props/model rời rạc hiện tại (Kenney kits chắp vá khiến tỉ lệ không đồng đều, phải đoán collider bằng regex gây ra tường vô hình như `space/crater` hoặc đi xuyên vật thể) bằng **bộ Polyfork 3D Kits** đồng nhất về bảng màu, tỉ lệ mét thật, gốc tọa độ `y = 0`, hỗ trợ đèn đêm (`has_night`) và **collider khớp 1:1 theo bounding box đo thật** của từng asset.

### User Stories
- **Người chơi:** "Mọi bản đồ đều có thẩm mỹ đẹp mắt, thống nhất, chạy mượt 60 FPS; vật nào nhìn thấy đặc thì cản đúng sát mép, vật nào rỗng/dẹt/trang trí thì đi qua tự nhiên — không còn tường vô hình hay đi xuyên đồ."
- **Dev / Designer:** "Chỉ cần đặt asset Polyfork theo tọa độ thực (mét), script tự sinh `polyfork-bounds.json` đo sẵn kích thước `[w, h, d]` chuẩn xác từ file `.glb` để cả Server (Rapier) và Client (Three.js + dự đoán) dùng chung một nguồn collider duy nhất."

## Mapping 11 Bản đồ → Polyfork Kits

| # | Map ID | Tên hiển thị | Polyfork Kit(s) chính |
|---|---|---|---|
| 1 | `harbor_sunset` | Cảng Cá Hoàng Hôn | `coast-and-boardwalk-d883fd` + `warehouse-and-logistics-activity-f7e79d` |
| 2 | `sky_bank` | Ngân Hàng Trên Mây | `chrome-arcology-transit-kit-87a0e1` + `spaceship-wars-kit-234642` |
| 3 | `pirate_isle` | Đảo Hải Tặc | `pirate-cove-2ebea4` |
| 4 | `factory` | Nhà Máy Băng Chuyền | `warehouse-and-logistics-activity-f7e79d` + `construction-site-9e40b0` |
| 5 | `fairy_town` | Thị Trấn Cổ Tích | `medieval-village-kit-ca0b43` + `this-is-a-whimsical-dd1bde` |
| 6 | `suburb` | Khu Phố Ngoại Ô | `japanese-suburban-city-street-baa482` + `neighborhood-pathways-kit-a992cf` + `racing-cars-kit-660d53` |
| 7 | `rail_yard` | Ga Tàu Hàng | `countryside-railway-9b4c57` |
| 8 | `moon_base` | Trạm Mặt Trăng | `space-base-kit-cf65de` |
| 9 | `wild_forest` | Rừng Nguyên Sinh | `nature-forest-kit-f29d6a` + `campground-lake-ad32b0` |
| 10 | `toy_room` | Phòng Đồ Chơi | `this-is-a-whimsical-dd1bde` + `skatepark-0922a9` |
| 11 | `foam_range` | Đấu Trường Súng Xốp | `stadium-5db167` + `skatepark-0922a9` |

## Tech Stack
- **Asset Source:** Polyfork MCP (`get_kit`, `search_assets`, `get_asset`, `preview_scene`) tải tĩnh `.glb` về `apps/web/public/assets/polyfork/<kit>/` (không phụ thuộc CDN ngoài lúc người chơi chạy trận).
- **Collider Source of Truth:** Script đo AABB thật từ `.glb` xuất ra `packages/shared/src/polyfork-bounds.ts` (dùng chung cho Rapier Server + Client Prediction + Bot NavGrid + A* Winding Sweepers).
- **Renderer:** Three.js `^0.170.0` (`mergeStatic`, hỗ trợ `has_night` bật đèn emissive khi `night: true`, không dùng ACES exposure 1 làm xỉn màu Polyfork).

## Commands
```powershell
# Đo lại kích thước thật toàn bộ asset Polyfork -> packages/shared/src/polyfork-bounds.ts
node scripts/measure-polyfork.mjs

# Typecheck & build web
npm run typecheck
npm --workspace=@bb/web run build
```

## Project Structure
```
apps/web/public/assets/polyfork/<kit>/  → File .glb tải từ Polyfork (không scale méo, kích thước mét thật)
scripts/measure-polyfork.mjs            → Script đọc .glb sinh bounding box thật + kiểm tra missing asset
packages/shared/src/
  polyfork-bounds.ts                    → Bảng kích thước thật [w, h, d] + cờ solid/passable của từng asset Polyfork
  mapkit.ts                             → Hàm pfProp() / pfBlock() tự sinh collider chính xác từ polyfork-bounds.ts (thay thế regex WIDE_PROP/NARROW_PROP)
  maps/*.ts                             → 11 file map được thiết kế lại bố cục bằng Polyfork kits
apps/web/src/engine/
  assets.ts                             → Loader hỗ trợ tiền tố "pf/<kit>/<asset>" từ /assets/polyfork/
  scene.ts                              → Hỗ trợ đèn đêm (has_night emissive) và ánh sáng chuẩn cho Polyfork
```

## Boundaries
- **Always do:** Giữ nguyên đối xứng công bằng 4 góc (4v4 & Duo 4×2), giữ nguyên cơ chế riêng từng map (băng chuyền `factory`, cầu cần gạt + ống gió `sky_bank`, trọng lực `0.55g` `moon_base`, sân súng xốp `foam_range`, A* winding sweepers); không scale méo asset Polyfork (chọn đúng asset kích thước mét thật).
- **Ask first:** Thay đổi kích thước tổng (`half`) của map hoặc xóa cơ chế đặc trưng (lever, mover, jump pad, conveyor) của bất kỳ map nào.
- **Never do:** Phụ thuộc tải trực tiếp từ URL ngoài lúc runtime khi chơi (phải lưu cục bộ trong `apps/web/public/assets/polyfork/`); sinh collider bằng đoán mò mà không có số đo từ `polyfork-bounds.ts`.

## Success Criteria
1. Cả 11/11 map sử dụng asset Polyfork đồng nhất, 0 model thiếu (0 hộp đỏ fallback), 0 model bay lơ lửng.
2. 100% vật cản đặc có collider khớp sai số `< 0.15m` theo hình ảnh 3D; 0 tường vô hình, 0 đi xuyên vật thể.
3. A* Winding Sweepers & Bot di chuyển mượt quanh toàn bộ 11 map không kẹt góc.
4. Draw calls mỗi map giữ `<= 180` nhờ `mergeStatic`, chạy ổn định 60 FPS, và `npm run typecheck` + `npm --workspace=@bb/web run build` pass.

**Status:** Approved — Included in Master Plan (`tasks/plan.md`)
