# Spec: `vietnam-maps` — Bộ 12 Map Danh Lam & Kiến Trúc Việt Nam (Polyfork) — V1

> Module ID: `vietnam-maps` (from [capability-map.md](capability-map.md))
> Depends On: `arena-mechanics` ([SPEC-arena-mechanics.md](SPEC-arena-mechanics.md))
> Status: Approved (2026-11-30)

## Objective

Completely retire all 11 legacy generic maps (`harbor_sunset`, `sky_bank`, `pirate_isle`, `factory`, `fairy_town`, `suburb`, `rail_yard`, `moon_base`, `wild_forest`, `toy_room`, `foam_range`) and replace them with **12 brand-new, purposefully architected Vietnam Landmark & Enclosed Arena maps** built with **Polyfork** 3D assets.

Every map features:
- **Unmistakable Vietnamese identity** (architectural silhouette, color palette, lighting, Polyfork landmarks).
- **Signature interactive mechanic** powered by `arena-mechanics` (no two maps feel the same).
- **Purposeful, clutter-free level design:** Wide enclosed halls with **real high ceilings (`14m–18m`) & warm hanging lights**, clear center combat zones, symmetrical cover lanes (`>= 2.8m` walkable clearance), and zero random scattered props.
- **Exact 6-map pools per mode** across all 4 modes (`last_stand`, `team_score`, `heist_rush`, `chaos_lab`).

---

## The 12 Vietnam Maps & Mode Pool Matrix

| # | `MapId` | Tên Map (VN / EN) | Kiến trúc | Cơ chế đặc trưng (`arena-mechanics`) | Chế độ hỗ trợ |
|---|---|---|---|---|---|
| 1 | `cam_ranh_sub` | **Tàu Ngầm Cam Ranh** / *Cam Ranh Sub* | Set-piece tàu ngầm nổi giữa biển sóng | `tide_submerge`: Tàu lặn một phần theo chu kỳ + sóng quét ngang; phải bám tháp chỉ huy | `last_stand`, `chaos_lab` |
| 2 | `ha_long_bay` | **Vịnh Hạ Long** / *Ha Long Bay* | Cụm đảo đá vôi & sàn gỗ nối bằng cầu treo | `break_floor`: Cầu treo gỗ đứt dần theo thời gian, thu hẹp đảo an toàn | `last_stand`, `chaos_lab` |
| 3 | `golden_bridge` | **Cầu Vàng Đà Nẵng** / *Golden Bridge* | Mặt cầu cong trên mây & cột đá chắn gió | `wind_gust`: Gió lốc thổi ngang theo đợt; núp sau cột đá (`cover: true`) để không bay | `last_stand`, `chaos_lab` |
| 4 | `fansipan_peak` | **Đỉnh Fansipan** / *Fansipan Peak* | Nhà ga cáp treo kính 3 mặt + 1 mặt vực tuyết | `ice_cycle` + `sweeper`: Sàn đóng băng trơn theo chu kỳ + cabin cáp treo chạy qua | `last_stand`, `chaos_lab` |
| 5 | `cai_rang_market` | **Chợ Nổi Cái Răng** / *Cai Rang Market* | Cụm ghe thuyền gỗ bồng bềnh trên sông Mekong | `floating_boats`: Thuyền nhấp nhô & trôi tách dần khỏi tâm sông | `last_stand`, `chaos_lab` |
| 6 | `hoi_an_lantern` | **Phố Cổ Hội An** / *Hoi An Lanterns* | Sân đèn lồng mái ngói kín 3 mặt + bến sông Hoài | `tide_submerge` + `escape_gate`: Nước lũ sông Hoài dâng dần + bến thuyền thoát hiểm | `last_stand`, `heist_rush`, `chaos_lab` |
| 7 | `ben_thanh_hall` | **Chợ Bến Thành** / *Ben Thanh Market* | Nhà lồng chợ kín mái vòm cao 16m + tháp đồng hồ | `escape_gate`: 4 cổng Đông–Tây–Nam–Bắc mở luân phiên; sạp hàng có tổ chức theo 3 trục | `heist_rush`, `team_score` |
| 8 | `hanoi_station` | **Ga Hà Nội** / *Hanoi Station* | Nhà ga kín mái vòm thép cao 16m + 2 đường ray | `score_ball` (`coal`) + `sweeper` + `escape_gate`: Ném kiện than lên toa tàu đội mình / tẩu thoát | `team_score`, `heist_rush` |
| 9 | `my_dinh_arena` | **Nhà Thi Đấu Mỹ Đình** / *My Dinh Arena* | Nhà thi đấu thể thao kín mái cao 18m + đèn sân khấu | `score_ball` (`ball`, target `5` bàn): Đấm/ôm/ném bóng năng lượng vào khung thành địch | `team_score` |
| 10 | `hue_citadel` | **Cố Đô Huế** / *Hue Imperial Hall* | Sân điện kín mái ngói lưu ly cao 16m + 2 pháo đài | `score_ball` (`fireball`) + `escape_gate`: Nạp cầu lửa vào 2 bệ phóng cổ ghi điểm sang sân địch | `team_score`, `heist_rush` |
| 11 | `ben_tre_factory` | **Xưởng Kẹo Dừa Bến Tre** / *Ben Tre Factory* | Nhà xưởng kín mái cao 15m + băng chuyền 2 tầng | `score_ball` (`candy`) + `zones(push)` + `levers` + `escape_gate`: Kéo kẹo khổng lồ qua băng chuyền đảo chiều | `team_score`, `heist_rush` |
| 12 | `landmark_81` | **Sảnh Kính Landmark 81** / *Landmark 81 Skyhall* | Sảnh kính cao tầng mái cao 16m + thang máy | `break_floor` (`weight`) + `movers` + `escape_gate`: Ô sàn kính nứt vỡ khi đứng đông + thang máy thoát hiểm | `heist_rush`, `team_score` |

### Pool Count Verification (Exactly 6 Maps per Mode!)
- **`last_stand` (6 maps):** `cam_ranh_sub`, `ha_long_bay`, `golden_bridge`, `fansipan_peak`, `cai_rang_market`, `hoi_an_lantern`
- **`team_score` (6 maps):** `my_dinh_arena`, `hanoi_station`, `hue_citadel`, `ben_tre_factory`, `ben_thanh_hall`, `landmark_81`
- **`heist_rush` (6 maps):** `ben_thanh_hall`, `landmark_81`, `hanoi_station`, `ben_tre_factory`, `hue_citadel`, `hoi_an_lantern`
- **`chaos_lab` (6 maps):** `cam_ranh_sub`, `ha_long_bay`, `golden_bridge`, `fansipan_peak`, `cai_rang_market`, `hoi_an_lantern`

---

## Tech Stack & Asset Pipeline

- **3D Assets:** **Polyfork** (`search_assets`, `get_asset`, `list_kits`, `get_kit`, `get_variant`) downloaded into `apps/web/public/assets/polyfork/vietnam-maps/<mapId>/` with exact bounding boxes recorded in `packages/shared/src/polyfork-bounds.ts`.
- **Map Definitions:** Pure data/helper modules in `packages/shared/src/maps/*.ts` (shared between server physics/bots and client renderer).
- **Thumbnails:** Static pre-rendered 16:9 PNG thumbnails in `apps/web/public/assets/maps/<mapId>.png` (used by `mode-map-ui` Party Animals–style map cards).

---

## Commands

```powershell
# Typecheck shared + server + web
npm run typecheck

# Validate all 12 map colliders, spawn clearance, ceiling heights, and 6-map mode pools
node --experimental-strip-types --test apps/server/test/vietnam-maps.test.ts
node --experimental-strip-types --test apps/server/test/run-all.mjs

# Build web client
npm --workspace=@bb/web run build
```

---

## Project Structure

```
packages/shared/src/maps/
  cam_ranh_sub.ts     → NEW: Tàu Ngầm Cam Ranh
  ha_long_bay.ts      → NEW: Vịnh Hạ Long
  golden_bridge.ts    → NEW: Cầu Vàng Đà Nẵng
  fansipan_peak.ts    → NEW: Đỉnh Fansipan
  cai_rang_market.ts  → NEW: Chợ Nổi Cái Răng
  hoi_an_lantern.ts   → NEW: Phố Cổ Hội An
  ben_thanh_hall.ts   → NEW: Chợ Bến Thành
  hanoi_station.ts    → NEW: Ga Hà Nội
  my_dinh_arena.ts    → NEW: Nhà Thi Đấu Mỹ Đình
  hue_citadel.ts      → NEW: Cố Đô Huế
  ben_tre_factory.ts  → NEW: Xưởng Kẹo Dừa Bến Tre
  landmark_81.ts      → NEW: Sảnh Kính Landmark 81
  index.ts            → Update: export ONLY the 12 new Vietnam maps + mapsForGameMode(mode)
  custom.ts           → Keep: user custom maps compatibility

apps/web/public/assets/polyfork/vietnam-maps/ → Polyfork GLBs organized per map/kit
apps/web/public/assets/maps/                  → 12 static 16:9 map preview thumbnails
apps/server/test/vietnam-maps.test.ts         → NEW: automated geometry & pool validator
```

---

## Architectural & Level-Design Rules (Mandatory)

1. **Purposeful Layout (No Random Clutter):**
   - Every enclosed map (`enclosed: true`) has a **clean 3-zone hierarchy**: open Center Objective Zone (`>= 10m × 10m` clear), symmetrical Cover/Flank Lanes (`>= 2.8m` minimum gap between obstacles), and Perimeter Architecture (walls, stalls, balconies, roof trusses).
   - Decorative Polyfork props (lanterns, market signs, trees, benches, lamps) are anchored to walls, roofs, or elevated perimeter ledges — NEVER blocking main walkable lanes.
2. **Real High Ceilings & Warm Lighting (Enclosed Arenas):**
   - All enclosed halls (`ben_thanh_hall`, `hanoi_station`, `my_dinh_arena`, `hue_citadel`, `ben_tre_factory`, `landmark_81`, `fansipan_peak` station) have **real roofs at `y = 14m..18m`** with hanging Polyfork lamps/chandeliers and warm `indoorLight` point lights.
3. **Walkable Stairs & Drop Safety:**
   - Every stair uses step rise `<= 0.40m` (walkable without jumping).
   - Every spawn & drop point lands strictly on walkable floor/dock/bridge (`y <= 2.2m` or explicitly elevated walkable deck), verified by `vietnam-maps.test.ts`.
4. **60 FPS Performance Budget:**
   - Target `<= 45` draw calls per map via static mesh merging (`mergeStatic`) + instanced repeated Polyfork props (pillars, lanterns, crates).

---

## Testing Strategy

- **Automated Map Validator (`apps/server/test/vietnam-maps.test.ts`):**
  - Verifies exactly 12 official maps exist and zero legacy map IDs remain in `MAP_IDS`.
  - Verifies every `GameModeId` (`last_stand`, `team_score`, `heist_rush`, `chaos_lab`) has **exactly 6 compatible maps**.
  - Verifies every enclosed map has `ceilingY >= 14` and valid perimeter bounds.
  - Verifies all `spawns`, `dropPoints`, and `escape_gate` / `score_ball` spawns sit on valid walkable surfaces with zero interpenetration into solid `wall` boxes.
  - Verifies all referenced Polyfork asset paths exist on disk and have `POLYFORK_BOUNDS` entries.
- **Visual & Runtime Verification:** Load each map in web client (`vite build` + browser/dev check) to confirm lighting, ceiling height, Polyfork textures, and zero camera clipping.

---

## Boundaries

- **Always:**
  - Source 3D architectural/prop models from **Polyfork MCP** (`search_assets` / `get_kit` / `get_asset`) and register their bounds in `polyfork-bounds.ts`.
  - Keep all 12 map names and tags translated in all 5 languages (`vi - en - zh - ja - ko`).
- **Ask first:**
  - Removing or deleting old asset files in `apps/web/public/assets/` if any external tool/editor still references them.
- **Never:**
  - Scatter random decorative props onto playable combat corridors.
  - Place ceilings lower than `14m` in enclosed arenas.

---

## Success Criteria

1. All 12 Vietnam maps are implemented in `packages/shared/src/maps/`, replacing the 11 legacy maps completely.
2. Each of the 4 modes (`last_stand`, `team_score`, `heist_rush`, `chaos_lab`) has exactly 6 curated maps.
3. Every enclosed map features a real high ceiling (`>= 14m`) with hanging lights, purposeful clean obstacle layout, and zero camera clipping.
4. Every map uses Polyfork 3D assets with accurate bounds and has a crisp 16:9 preview thumbnail.
5. `vietnam-maps.test.ts`, `run-all.mjs`, `npm run typecheck`, and `npm --workspace=@bb/web run build` all PASS.

---

## Out of Scope (Deferred to V2)

- **Dynamic Day/Night Weather Variants per Map** (e.g., Rainy Hội An vs Sunny Hội An) — deferred to V2.
- **Map Editor Polyfork Vietnam Asset Palette** — existing `custom.ts` remains functional; adding all new Vietnam Polyfork kits to the standalone map editor is deferred to V2.

---

## Resolved Decisions (2026-11-30)

1. **Final 12 Vietnam Maps:** Locked as listed in the matrix above (zero legacy maps retained).
2. **Two-Wave Rollout:** Wave 1 builds the 6 `last_stand` + `chaos_lab` maps for immediate playtesting; Wave 2 builds the 6 `team_score` + `heist_rush` maps.
