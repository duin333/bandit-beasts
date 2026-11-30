# Task List: Pure Chaos Gameplay, Polyfork Asset Rebuild, Realistic Physics & Cleanup

Source plan: [tasks/plan-chaos-polish.md](./plan-chaos-polish.md)  

> **Quy tắc giao diện bắt buộc:** Mọi icon HUD/đạn/danh hiệu đều dùng pack Kenney GUI + HUD + Icons có sẵn trong `apps/web/assets-src/` (không tự thiết kế/vẽ tay).

---

## Phase C1: Realistic Physics & Game-Feel Upgrade

### Task C1.1: Impulse-Based Collision, Mass & Friction Model (Server 60Hz)
**Description:** Nâng cấp vật lý va chạm player-vs-player và lực đẩy trong `apps/server/src/game/match.ts`: áp dụng xung lực theo khối lượng (`mass`, người ôm rương nặng `1.35x`), hệ số đàn hồi (`restitution`), ma sát sàn chuẩn vs sàn băng, và `airControl` mượt.
**Acceptance criteria:**
- [x] Va chạm giữa 2 người chơi phản hồi có trọng lượng, không còn cảm giác kẹt dính hoặc trượt thô.
- [x] Lực đẩy từ đấm/vũ khí tạo quỹ đạo parabol tự nhiên theo hướng đánh.
**Verification:**
- [x] `npm run typecheck` + unit test vật lý va chạm pass.
**Files likely touched:** `apps/server/src/game/match.ts`
**Estimated scope:** Medium (1–2 files)

### Task C1.2: Swept-Sphere CCD & Client Game-Feel (Tilt, Squash/Stretch, Hit-Stop)
**Description:** Thêm Swept-Sphere / Raycast CCD trên server cho vật thể tốc độ cao (đạn Rocket, người bị ném Bowling) và nâng cấp cảm giác phía client trong `apps/web/src/engine/scene.ts` (nghiêng người khi cua gấp, squash-and-stretch khi nhảy/tiếp đất, Hit-Stop `45ms` + directional camera shake).
**Acceptance criteria:**
- [x] Đạn và người bị ném tốc độ cao không xuyên tường/sàn mỏng.
- [x] Nhân vật di chuyển, nhảy, tiếp đất và trúng đòn có độ nảy & trọng lượng tự nhiên.
**Verification:**
- [x] `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Files likely touched:** `apps/server/src/game/match.ts`, `apps/web/src/engine/scene.ts`
**Estimated scope:** Medium (2 files)

### Checkpoint C1: Physics & Game-Feel Verified
- [x] Typecheck, build web và unit test vật lý pass.

Xác minh trên worktree tích hợp từ `89c1d63` với cùng các thay đổi C1. Test `chaos-physics` kiểm tra va chạm hai capsule, khối lượng khi ôm rương, quỹ đạo, CCD tường/sàn mỏng và spring ở 30/60/120 FPS. Các test `foam`, `predict`, `weapons` và `ledge` đều pass. Chrome chạy trận 8 nhân vật trên RTX 3050 và xác nhận nghiêng, co giãn, hit-stop 45 ms và chế độ giảm chuyển động. Rocket, Hot Potato và hiệu ứng Bowling được nối vào cơ chế này ở C3.

---

## Phase C2: Polyfork 3D Asset Rebuild & Dead-File Cleanup

### Task C2.1: Rebuild Máy Bay, Dù, Rương & Vũ Khí bằng Polyfork
**Description:** Tìm & tải model Polyfork đồng bộ cho máy bay thả rương, dù nhảy, rương kho báu, vũ khí cận chiến và bộ 3 Power Weapons (`rocket`, `hot_potato`, `blower`) vào `apps/web/public/assets/polyfork/`; thay thế `makePlane`, `CHUTE_RED`/`CHUTE_WHITE`, `makeTreasure` thô trong `apps/web/src/engine/scene-kit.ts` & `scene.ts`.
**Acceptance criteria:**
- [x] Máy bay thả rương, dù, rương kho báu và các vũ khí đều dùng model Polyfork 3D đồng bộ (có fallback an toàn nếu chưa tải xong).
- [x] Không làm giảm FPS hoặc tăng draw calls bất thường.
**Verification:**
- [x] `npm --workspace=@bb/web run build`
**Files likely touched:** `apps/web/public/assets/polyfork/**`, `apps/web/src/engine/scene-kit.ts`, `apps/web/src/engine/assets.ts`
**Estimated scope:** Medium (3+ files)

### Task C2.2: Quét & Xóa Các File / Asset Thừa Không Còn Sử Dụng
**Description:** Chạy script kiểm toán tham chiếu toàn bộ `apps/web/public/assets/` và mã nguồn thừa; xóa an toàn các file GLB/texture/script không còn bất kỳ tham chiếu nào (giữ nguyên toàn bộ file Checkpoint 3 và `skills/`).
**Acceptance criteria:**
- [x] Không còn file GLB/asset mồ côi thừa trong bundle.
- [x] `npm run typecheck` và `npm --workspace=@bb/web run build` pass sạch sau khi dọn.
**Verification:**
- [x] `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Estimated scope:** Small

### Checkpoint C2: Polyfork Assets Unified & Repo Clean
- [x] Toàn bộ máy bay, dù, rương, vũ khí đã đồng bộ Polyfork và repo sạch file thừa.

Worktree tích hợp từ `89c1d63` đã pass typecheck và build web với các thay đổi C2. Chrome render đủ 17 GLB, đồng thời kiểm tra thay fallback bằng model thật trong trận. So cùng cảnh 1080p, chất lượng Medium, 8 nhân vật trên RTX 3050, C1 và C2 đều đạt 75 FPS, P95 13,5 ms. Draw calls cao nhất giảm từ 161 xuống 111.

`node scripts/audit-web-assets.mjs --strict --protect-ref=origin/main` kiểm tra 944 file sau khi xóa 20 asset thừa. Hai texture thanh tiến độ Phone Remote được giữ theo tham chiếu ở B3. Bộ model Power Weapons, bệ và Mimic đã sẵn sàng để nối gameplay ở C3.

---

## Phase C3: Pure Chaos Gameplay (Modules 1 & 2)

### Task C3.1: Power Weapon Pads — Rocket Launcher, Hot Potato Bomb & Super Blower
**Description:** Thêm `PowerPadSnap`, `ProjectileSnap`, `pw`, `bombT` vào `packages/shared/src/protocol.ts`; triển khai bệ hồi chiêu `25s` trên cả 11 map + vật lý 60Hz cho Rocket (AoE `4.5m` + Rocket Jump), Hot Potato (đếm `5s` + chuyền bom + nổ `4.5m`), Super Blower (đẩy người + rương `6.5m`) trong `match.ts`; render 3D & VFX/SFX/Haptics/HUD trong `scene.ts`.
**Acceptance criteria:**
- [x] Cả 11 map có 2–4 bệ Power Weapon hoạt động đúng hồi chiêu `25s`.
- [x] Rocket, Hot Potato và Super Blower hoạt động chính xác trên server và có VFX/SFX/Haptics rõ nét.
**Verification:**
- [x] Unit test `apps/server/test/chaos-gameplay.test.ts` + `npm run typecheck` + `@bb/web build`.
**Files likely touched:** `packages/shared/src/protocol.ts`, `apps/server/src/game/match.ts`, `apps/web/src/engine/scene.ts`, `apps/web/src/engine/vfx.ts`
**Estimated scope:** Large (4 files)

### Task C3.2: Human Cannonball (Ném Người như Bowling) & Mimic Chests (Rương Giả)
**Description:** Nâng cấp cơ chế ném người đang bị chộp (đồng đội hoặc đối thủ choáng) tạo hiệu ứng Bowling Strike khi đâm trúng địch trên không; thêm Rương Giả Mimic (mỗi `45s`, chạm vào sẽ nổ `3.5m` hoặc mọc chân chạy trốn `6s`).
**Acceptance criteria:**
- [x] Ném đồng đội/đối thủ trúng địch gây hiệu ứng Bowling hất văng + choáng `0.9s`.
- [x] Rương Giả Mimic kích hoạt nổ hoặc chạy trốn đúng spec.
**Verification:**
- [x] Unit test trong `apps/server/test/chaos-gameplay.test.ts` pass.
**Files likely touched:** `packages/shared/src/protocol.ts`, `apps/server/src/game/match.ts`, `apps/web/src/engine/scene.ts`
**Estimated scope:** Medium (3 files)

### Checkpoint C3: Chaos Gameplay Modules 1 & 2 Verified
- [x] Power Weapons, Bowling Throw và Mimic Chests hoạt động ổn định, pass unit test & build.

Worktree tích hợp từ `89c1d63` giữ các thay đổi B3 và đã pass typecheck, build web, test C3 và 9 bộ hồi quy. Test C3 xác nhận 4 bệ trên từng map trong 11 map, hồi đúng 25 giây, Rocket Jump, CCD, chuyền bom giữ nguyên ngòi, Blower đẩy cả rương, Bowling và hai nhánh Mimic. Chrome trên RTX 3050 xác minh model, HUD và VFX qua snapshot nhị phân. WebAudio phát 7 cue từ tệp OGG trong bản build qua fixture, và bridge mô phỏng nhận lệnh rung nhẹ, vừa và mạnh. Chưa đo rung trên điện thoại thật.

`i18n-coverage` vẫn báo đúng 29 mục của Creator, Market và stream có từ bản nền. Danh sách thiếu trước và sau C3 giống nhau.

---

## Phase C4: Slow-Motion 0.4s, Fun Awards & Final Polish

### Task C4.1: Slow-Motion 0.4s & Danh Hiệu Tấu Hài Cuối Trận (Fun Awards)
**Description:** Thêm cờ `slowmo` cho các pha Multi-KO (2+ người) / Photo Finish (`0.4s` ở `0.35x` phía client) và bộ đếm `Fun Awards` cuối trận (*Kẻ Hủy Diệt Đồng Đội*, *Vua Bay Khỏi Map*, *Chuyên Gia Chuyền Bom*, *Cú Strike Bowling*, *Nạn Nhân Rương Giả*) hiển thị bằng icon Kenney sẵn có.
**Acceptance criteria:**
- [x] Slow-Motion mượt không gây giật mạng.
- [x] Bảng tổng kết cuối trận hiển thị 2–3 Danh Hiệu Tấu Hài chính xác theo số liệu trận.
**Verification:**
- [x] `apps/server/test/chaos-gameplay.test.ts` + `npm run typecheck` + `npm --workspace=@bb/web run build` pass.
**Files likely touched:** `packages/shared/src/protocol.ts`, `apps/server/src/game/match.ts`, `apps/web/src/engine/scene.ts`, `apps/web/src/main.ts`
**Estimated scope:** Medium (4 files)

### Checkpoint C4: Pure Chaos Gameplay Complete
- [x] Toàn bộ 4 phase (Physics, Polyfork Rebuild + Cleanup, Chaos Gameplay, Slow-Mo + Fun Awards) đều pass test, typecheck và production build.

Xác minh trên checkout tích hợp từ `89c1d63`. Test `chaos-gameplay` và `chaos-physics` pass cùng `treasure`, `party`, `delta`, `predict`, `foam` và `i18n-coverage`. Audit asset kiểm tra 944 file. Chrome trên RTX 3050 xác nhận 400 ms thời gian thực tương ứng 140 ms hoạt ảnh, input và snapshot vẫn chạy, thẻ danh hiệu hiển thị ở desktop VI và mobile ngang EN. Khi bật Giảm chuyển động, tổng kết mở ngay. Trận ít hạng mục có số liệu sẽ hiện ít thẻ hơn.

---

## Phase C5: Seamless Animal Joints, Species Animations, 3-Tier VFX & Shader Skins Rebuild

### Task C5.1: Seamless Joint-Filling Algorithm (Xử lý Hở Khớp & Xuyên Lỗ Model Thú Rời)
**Description:** Triển khai thuật toán **Joint-Socket Sphere Bridging + Pivot-Inset + Anatomical Joint Limits + Interior Cap Sealing** trong `apps/web/src/engine/scene-kit.ts` & `models.ts` (giữ nguyên 100% asset thú hiện tại) để lấp kín khe hở cổ/vai/hông và loại bỏ lỗ nhìn xuyên qua khi thực hiện animation biên độ lớn; bổ sung lò xo PD secondary motion nhẹ cho đầu/thân.
**Acceptance criteria:**
- [x] Xoay tay/chân/đầu góc tối đa khi chạy/đấm/choáng không còn lộ khe tách rời hay lỗ xuyên backface trên toàn bộ 27 loài thú.
- [x] Nhân vật có độ mềm mại, đàn hồi tự nhiên gần chuẩn *Party Animals* và không tăng draw calls đáng kể.
**Verification:**
- [x] `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Files likely touched:** `apps/web/src/engine/scene-kit.ts`, `apps/web/src/engine/models.ts`, `apps/web/src/engine/rigconst.ts`
**Estimated scope:** Medium (3 files)

### Task C5.2: Species-Specific Attack & Locomotion Animation Rebuild
**Description:** Rebuild toàn bộ đường cong animation tấn công theo chuẩn **3-Phase Curve (Anticipation 20% → Active Snap + Limb Smear Stretch 1.35x 25% → Recovery 55%)** trong `apps/web/src/engine/clips.ts` & `scene.ts`, phân 27 loài thú vào 4 nhóm tấn công rõ nét dễ nhìn: `headbutt` (húc đầu), `bite_lunge` (cắn/bổ thân), `paw_swipe` (vả 2 tay/đập bụng), `wing_kick` (vỗ cánh/đá hậu).
**Acceptance criteria:**
- [x] Đòn đánh của mọi loài thú đều có dáng ra đòn rõ ràng, dễ nhận biết từ xa (đặc biệt các loài tay ngắn).
- [x] Chuyển đổi trạng thái Idle / Run / Jump / Attack / Daze mượt không giật khung.
**Verification:**
- [x] `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Files likely touched:** `apps/web/src/engine/clips.ts`, `apps/web/src/engine/scene.ts`, `packages/shared/src/animals.ts`
**Estimated scope:** Medium (3 files)

### Task C5.3: 3-Tier Modular VFX System (Tay-Thân / Dấu Chân / Đầu)
**Description:** Tái cấu trúc hệ thống Effect trong `packages/shared/src/cosmetics.ts`, `apps/web/src/engine/scene.ts` và `vfx.ts` thành 3 nhóm riêng biệt: `body_hand` (vệt đấm + hào quang thân), `footprint` (dấu chân/vệt hạt theo đúng nhịp bước trái/phải), và `head` (hào quang/vương miện/mây sét/lửa neo vào socket đầu).
**Acceptance criteria:**
- [ ] Cả 3 loại Effect hiển thị rõ ràng, đúng vị trí socket (tay-thân, mặt đất theo bước chân, đỉnh đầu) và tôn trọng giới hạn hạt mobile 60 FPS.
**Verification:**
- [x] `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Files likely touched:** `packages/shared/src/cosmetics.ts`, `apps/web/src/engine/scene.ts`, `apps/web/src/engine/vfx.ts`
**Estimated scope:** Medium (3 files)

### Task C5.4: Procedural Shader Skin Rebuild
**Description:** Làm lại hệ thống Skin trong `apps/web/src/engine/scene-kit.ts` & `packages/shared/src/cosmetics.ts` bằng các toon shader đặc sắc dùng `skinTimeU`: Holographic Iridescent (Fresnel cầu vồng), Magma/Plasma Cracks (vân nứt phát sáng động), Frosted Crystal Ice, Royal Gold/Chrome, Comic Halftone / Cyber Glitch.
**Acceptance criteria:**
- [x] Toàn bộ Skin có hiệu ứng bề mặt nổi bật, khác biệt rõ ràng trong Cửa hàng và trong trận (không còn chỉ đổi màu phẳng).
- [ ] Shader biên dịch sạch WebGL2 và chạy ổn định 60 FPS trên cả mobile.
**Verification:**
- [x] `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Files likely touched:** `apps/web/src/engine/scene-kit.ts`, `packages/shared/src/cosmetics.ts`
**Estimated scope:** Medium (2 files)

### Checkpoint C5: Full Visual, Animation, VFX & Skin Overhaul Complete
- [x] Toàn bộ Phase C1 → C5 pass unit test, `npm run typecheck` và `npm --workspace=@bb/web run build` trên checkout tích hợp B3.

Gallery lấy mẫu chạy, ra đòn và choáng của 27 rig, kiểm tra năm phần lấp khớp trên từng rig và xác nhận cả 24 skin render qua WebGL2. Ba ô hiệu ứng đi qua roster nhị phân trong trận tám nhân vật. Suite Polyfork qua khi chạy lại sau khi tạo bảng kích thước cho 17 asset Chaos. Checkout chính còn thiếu các phần B3 nên typecheck tại đó còn lỗi. Mục 60 FPS của C5.3 và C5.4 còn mở tới khi đo trên điện thoại thật. [Báo cáo và ảnh C5](../docs/reviews/chaos-c5/README.md)
