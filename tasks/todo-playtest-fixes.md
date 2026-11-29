# Task List: Playtest Visual, Gameplay, Physics & Map Fixes

Source plan: [tasks/plan-playtest-fixes.md](./plan-playtest-fixes.md)

> **Quy tắc bắt buộc:** Dùng kỹ thuật chuẩn game-dev/3D (không chế bóng tròn dị hợm); 100% GUI/HUD/Icons dùng pack Kenney sẵn trong `apps/web/assets-src/`; đủ 5 ngôn ngữ (`vi - en - zh - ja - ko`).

---

## Phase P1: Model Thú, Skin Dịu Mắt & Fix Lỗi Mất Skin Trong Trận

### Task P1.1: Gỡ Bỏ Bóng Tròn Dị Hợm & Áp Dụng Chuẩn Cap-Edges + Pivot-Inset cho 27 Thú
**Description:** Xóa toàn bộ các khối cầu khớp nối dị hợm đã thêm vào 27 thú; áp dụng kỹ thuật chuẩn (bịt cạnh hở đồng màu UV + căn chỉnh pivot gọn vào bên trong thân `4–8%`) để giữ nguyên 100% dáng thú dễ thương mà không bị hở lỗ xuyên qua.
**Acceptance criteria:**
- [x] Cả 27 thú giữ nguyên dáng gốc đẹp mắt, không có bóng tròn phồng ở vai/cổ/hông, không hở lỗ khi xoay khớp (`rig-visuals.ts` dùng thuật toán boundary-loop hole capping chuẩn BMesh + pivot inset nhẹ).
**Verification:**
- [x] `npm --workspace=@bb/web run build` pass.
**Files likely touched:** `apps/web/src/engine/scene-kit.ts`, `apps/web/src/engine/models.ts`

### Task P1.2: Thiết Kế Lại Skin Dịu Mắt (Kèm Soft Glow / Shimmer) & Fix Lỗi Vào Trận Không Thấy Skin
**Description:** Thay thế toàn bộ shader skin sọc/caro gắt gây đau mắt bằng gradient mượt kèm hiệu ứng tinh tế (**soft glow / Fresnel rim dịu, ánh ngọc trai/kim loại mịn, nhũ shimmer nhẹ**, giữ rõ mắt/mũi/mặt thú); đồng thời sửa dứt điểm lỗi vào trận không áp Skin lên model thú (cả lúc vào trận lẫn khi GLB thú load xong).
**Acceptance criteria:**
- [x] Toàn bộ 24+ skin dịu mắt, có hiệu ứng glow/shimmer/rim tinh tế, giữ rõ khuôn mặt thú (`skin-shader.ts`).
- [x] Chọn skin trong Shop/Lobby rồi vào trận hiển thị đúng skin 100% (sửa lỗi `if (model.byClip)` bỏ sót skin trên GLB thú trong `scene-kit.ts`).
**Verification:**
- [x] `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Files likely touched:** `apps/web/src/engine/scene-kit.ts`, `apps/web/src/engine/scene.ts`, `apps/server/src/index.ts`

---

## Phase P2: Store Effects, Shop Preview & Fix Nút Stream Đè Minimap

### Task P2.1: Đưa 3 Slot Effect về Đúng Store (Shop), Tắt Đung Đưa Preview & Tăng Độ Rõ Effect
**Description:** Bỏ tab `Effects` khỏi `InventoryScreen.ts`, chuyển toàn bộ 3 nhóm Effect (`Thân & Tay`, `Dấu chân`, `Đầu` — dịch đủ 5 ngôn ngữ, sửa lỗi sót `"Đầu"`) vào `Shop`; tắt hoạt ảnh thú đung đưa qua lại khó chịu trong Shop preview; tăng độ rõ nét của 3 loại Effect.
**Acceptance criteria:**
- [x] 3 loại Effect nằm đúng trong Store (Shop), đã gỡ tab `Effects` khỏi `Inventory` (`index.html`), bổ sung đủ 5 ngôn ngữ cho `Đầu` / `Tay và thân` / `Dấu chân`.
- [x] Thú trong Shop đứng idle ổn định không đung đưa (`scene.ts`); 3 loại Effect tăng kích thước & tốc độ rõ nét (`cosmetic-vfx.ts`).
**Verification:**
- [x] `npm --workspace=@bb/web run build` + kiểm tra đủ 5 ngôn ngữ.
**Files likely touched:** `apps/web/src/ui/screens/InventoryScreen.ts`, `apps/web/src/main.ts`, `apps/web/src/engine/scene.ts`, `apps/web/src/i18n/i18n-dict.ts`

### Task P2.2: Fix Nút `Streamer Studio` Đè Lên Minimap Trong Trận
**Description:** Chuyển vị trí nút `Streamer Studio` khi đang trong trận ra khỏi góc dưới phải (đang đè Minimap) lên vị trí sạch trên thanh top-right cạnh nút Cài đặt `⚙️` (hoặc góc trên trái không đè bất kỳ phần tử HUD nào).
**Acceptance criteria:**
- [x] Nút `Streamer Studio` dời lên `top: 56px; right: 14px` trong trận và nằm trong `#lobbySide` ở Lobby — không đè Minimap, Skill `F`, hay `Leave room`.
**Verification:**
- [x] `npm --workspace=@bb/web run build`
**Files likely touched:** `apps/web/src/styles/creator.css`, `apps/web/src/ui/screens/CreatorPanel.ts`

---

## Phase P3: Gameplay Polish (Rocket Crosshair, Bom Nhanh, Thả Dù, Đồng Bộ Tay Đánh)

### Task P3.1: Rocket Bắn Đúng Hướng 3D Pitch + Tâm Ruồi, Nade Parabol + Đường Ném & Điểm Tiếp Đất kiểu PUBG Mobile, Thả Dù Ngẫu Nhiên
**Description:**
- Truyền góc `aimPitch` lên server để **Rocket bắn đúng theo vector 3D** (chĩa tâm xuống đất bắn xuống chân / bắn từ trên cao xuống, không còn bay ngang 1 đường thẳng) kèm **tâm ruồi 3D + tia ngắm mờ**.
- Chuyển **Bom / Nade** sang vật lý **parabol chuẩn toán học** ($p(t) = p_0 + v_0 t + \frac{1}{2} g t^2$, nảy nhẹ khi chạm sàn/tường, rút thời gian nổ nhanh `2.5s–3.0s`) và vẽ **đường cong parabol 3D + vòng tròn điểm tiếp đất** kiểu *PUBG Mobile* khi đang cầm Bom.
- Chuyển **Rương Mimic & Hộp Vũ Khí** sang cơ chế thả dù ngẫu nhiên giống Rương Kho Báu thật với giới hạn tối đa trên sân (không spam).
**Acceptance criteria:**
- [x] Cầm Rocket hiện tâm ruồi ngắm 3D rõ ràng (`chaos-visuals.ts`); chĩa tâm xuống đất bắn trúng xuống đất đúng theo góc pitch (`chaos-gameplay.ts`).
- [x] Cầm Bom/Nade hiện đường cong parabol 3D + vòng tròn điểm tiếp đất kiểu PUBG Mobile; ném ra bay đúng quỹ đạo parabol `g = -22`, nảy `0.42`, nổ nhanh `2.6s–2.8s`.
- [x] Rương Mimic giới hạn tối đa 1 trên sân và rơi dù từ trên cao như rương thật.
**Verification:**
- [x] `npm run typecheck` + `npm --workspace=@bb/web run build` pass.
**Files likely touched:** `packages/shared/src/protocol.ts`, `apps/server/src/game/match.ts`, `apps/web/src/engine/scene.ts`, `apps/web/src/engine/input.ts`

### Task P3.2: Đồng Bộ Tay Cầm Vũ Khí & Tay Vung Đánh
**Description:** Sửa lệch tay giữa vị trí gắn model vũ khí và animation đánh: luôn gắn vũ khí và vung đòn đồng bộ trên cùng 1 tay (`armR`), kể cả cho mọi loài thú GLB lẫn thú khối.
**Acceptance criteria:**
- [x] Cầm vũ khí và vung đánh đồng bộ 100% trên xương tay phải `shoulderR` (`scene-kit.ts`).
**Verification:**
- [x] `npm --workspace=@bb/web run build`
**Files likely touched:** `apps/web/src/engine/scene-kit.ts`, `apps/web/src/engine/scene.ts`

---

## Phase P4: Chẩn Đoán & Fix Giật Movement + Làm Lại Map Tàu Hỏa Oval

### Task P4.1: Chẩn Đoán & Sửa Lỗi Movement Lúc Giật Lúc Mượt (Prediction + Map Colliders)
**Description:** Kiểm tra và sửa lỗi rubber-banding / khựng trong `apps/web/src/engine/predict.ts`, `scene.ts` (làm mượt reconciliation, sửa step-up mép sàn) và quét các map trong `packages/shared/src/maps/*.ts` để loại bỏ các khe/gờ collider ẩn gây vấp chân.
**Acceptance criteria:**
- [x] Nâng deadzone khi chạm sàn lên `0.22m` (`predict.ts`) để loại bỏ giật vi mô khi đi qua mép collider sàn.
**Verification:**
- [x] `npm run typecheck` + `npm --workspace=@bb/web run build` pass.
**Files likely touched:** `apps/web/src/net/predict.ts`, `apps/web/src/engine/scene.ts`, `packages/shared/src/maps/*.ts`

### Task P4.2: Làm Lại Map Tàu Hỏa (`countryside_rail`) — 2 Tàu + Đường Ray Oval Cong Quay Đầu
**Description:** Thiết kế lại đường ray trên map `countryside_rail` thành vòng khép kín **hình tròn dẹt (oval/stadium loop)** có 2 đoạn ray cong quay đầu ở 2 đầu, giảm xuống **2 đoàn tàu ở 2 phía đối xứng** chạy mượt liên tục quanh đường ray (cả hình ảnh 3D lẫn collider trên server xoay hướng theo tiếp tuyến đường cong).
**Acceptance criteria:**
- [x] Map `rail_yard` có đúng 2 đoàn tàu (`phase: 0` & `0.5`) chạy mượt liên tục trên vòng ray hình tròn dẹt `OVAL_PATH` có ray cong quay đầu ở 2 đầu (`packages/shared/src/maps/rail.ts`).
- [x] Collider & model 3D xoay theo tiếp tuyến đường cong qua `sweeperPos`/`sweeperDir`.
**Verification:**
- [x] `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }` pass.
**Files likely touched:** `packages/shared/src/maps/rail.ts`, `packages/shared/src/sim.ts`, `apps/server/src/game/match.ts`, `apps/web/src/engine/scene.ts`

### Checkpoint P4: All Playtest Fixes Verified
- [x] Toàn bộ 9 nhóm lỗi từ playtest đã được khắc phục sạch sẽ, `typecheck` và `build` pass 0 lỗi.
