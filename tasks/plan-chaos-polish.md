# Implementation Plan: Pure Chaos Gameplay, Polyfork Asset Rebuild, Realistic Physics & Cleanup

**Task List Target:** [tasks/todo-chaos-polish.md](./todo-chaos-polish.md)  
*(Giữ nguyên `tasks/plan.md`, `tasks/todo.md`, `tasks/plan-mobile-native.md`.)*

---

## Overview
Nâng cấp toàn diện trải nghiệm **thuần gameplay, vật lý, hình ảnh, animation, effect & skin** cho **Bandit Beasts** qua 5 giai đoạn nối tiếp:
1. **Phase C1 — Realistic Physics & Game-Feel Engine:** Nâng cấp vật lý va chạm, quán tính, lực đẩy và phản hồi đòn đánh để cảm giác di chuyển/đấm/ném/nổ **chân thực, có trọng lượng và sướng tay** (kiểu *Party Animals / Gang Beasts*) thay vì trượt thô kệch.
2. **Phase C2 — Polyfork 3D Asset Rebuild & Cleanup:** Thay thế toàn bộ model tự dựng khối thô (máy bay thả rương, dù, rương kho báu, vũ khí cận chiến, tên lửa, bom, máy thổi gió, bệ vũ khí) bằng model **Polyfork** đồng bộ, đồng thời quét & xóa các file asset/code thừa không còn sử dụng.
3. **Phase C3 — Pure Chaos Gameplay Modules 1 & 2:** Triển khai **Bệ Vũ Khí Lầy** (`Rocket Launcher` + Rocket Jump, `Hot Potato Bomb` chuyền tay 5s, `Super Blower` thổi người & rương), **Ném Người như Bowling (`Human Cannonball`)**, và **Rương Giả (`Mimic Chests`)**.
4. **Phase C4 — Module 3 (Slow-Motion & Fun Awards), Verification & Polish:** Triển khai **Slow-Motion 0.4s** cho pha Multi-KO/Photo Finish, **Danh Hiệu Tấu Hài cuối trận (`Fun Awards`)** dùng pack Kenney GUI/HUD/Icons sẵn có.
5. **Phase C5 — Seamless Animal Joints, Species Animations, 3-Tier VFX & Shader Skins Rebuild:** Giải quyết triệt để lỗi hở khớp/xuyên lỗ trên model thú rời rạc (giữ nguyên asset thú hiện tại, đạt độ liền mạch mềm mại gần chuẩn *Party Animals*), thiết kế lại toàn bộ Animation đánh theo từng loài (đầu/chân/tay/cánh rõ nét), phân 3 loại Effect (Tay-Thân / Dấu chân / Đầu) và làm lại toàn bộ hệ thống Skin bằng shader đặc sắc.

---

## Architecture & Algorithm Decisions

### 1. Thuật toán Vật lý Chuẩn Công Nghiệp (Industry-Standard, Có Nguồn Tham Chiếu — Không Tự Chế)
Áp dụng đúng các thuật toán chuẩn đã được kiểm chứng rộng rãi bởi các kỹ sư game giàu kinh nghiệm:
- **Impulse-Based Collision + Baumgarte Positional Correction + Coulomb Friction** *(Nguồn: Erin Catto — Box2D / GDC; Chris Hecker — Rigid Body Dynamics)*:
  - Xung lực va chạm chuẩn $j = -\frac{(1 + e)(v_{rel} \cdot n)}{m_a^{-1} + m_b^{-1}}$ (khối lượng `mass` theo loài thú & người ôm rương nặng `1.35x`, hệ số đàn hồi `restitution`).
  - **Baumgarte positional correction** (có `slop` + `percent`) tách 2 thân lồng nhau mượt không bị rung giật (jitter).
  - **Coulomb friction** ($|j_t| \le \mu |j_n|$) phân tách ma sát sàn thường vs sàn băng, kết hợp `airControl = 0.45` khi trên không.
- **Swept-Sphere vs AABB Continuous Collision Detection** *(Nguồn: Christer Ericson — Real-Time Collision Detection, Ch. 5.5 — Minkowski-expanded AABB Slab Raycast)*:
  - Dùng `rayVsExpandedAABB` cho đạn Rocket (`22 m/s`), Bom ném (`18 m/s`) và người bị ném Bowling (`15 m/s`) để không bao giờ xuyên tường/sàn mỏng ở tốc độ cao.
- **Analytic Critically-Damped Spring-Damper (`smoothDamp`)** *(Nguồn: Thomas Lowe — Game Programming Gems 4; Glenn Fiedler — Fix Your Timestep!)*:
  - Dùng phương trình lò xo giảm chấn tới hạn độc lập FPS cho nghiêng người khi cua gấp, Squash & Stretch khi nhảy/tiếp đất và camera follow — mượt tuyệt đối ở cả 30/60/120 FPS, không bị dao động thừa.
- **Hit-Stop & Trauma-Squared Directional Shake** *(Nguồn: Masahiro Sakurai — Smash Bros. Hitlag; Squirrel Eiserloh — GDC Math for Game Programmers; Jan Willem Nijman — The Art of Screenshake)*:
  - Hit-Stop `45ms` khi dính đòn nặng/nổ Rocket, kết hợp rung camera theo hàm `trauma^2` có hướng lực nổ.

### 2. Đồng bộ 100% Asset Polyfork & Dọn Asset/Code Thừa (Phase C2)
- Dùng Polyfork MCP (`search_assets` / `get_asset`) tìm & tải các model 3D đồng bộ phong cách cho:
  - **Máy bay thả rương** (thay `makePlane` tự dựng khối trong `scene-kit.ts`).
  - **Dù nhảy thả rương** (thay `CHUTE_RED`/`CHUTE_WHITE` tự dựng).
  - **Vũ khí & Power Weapons** (Rocket Launcher, Bom tròn, Máy thổi gió, Bệ vũ khí, Rương Kho Báu & Rương Mimic).
- **Phạm vi dọn rác đã chốt:** Chỉ xóa các **asset (`.glb`/texture) và code thừa** chắc chắn không còn tham chiếu (kiểm chứng bằng script audit tham chiếu), **giữ nguyên** `docs/reviews/`, các file Checkpoint 3 và `skills/`.

### 3. Giải pháp Model Thú Rời Rạc, Animation Theo Loài, 3 Loại Effect & Skin Shader (Phase C5)
- **Khắc phục tách khớp & nhìn xuyên lỗ (giữ nguyên 100% asset thú hiện tại — gần chuẩn *Party Animals*):**
  1. **Joint-Socket Sphere Bridging** *(kỹ thuật khớp cầu cổ điển trong Rayman / Gang Beasts / Fall Guys)*: Tự động đặt các **khớp cầu đệm** (màu lấy trực tiếp từ albedo chủ đạo của từng loài thú) tại đúng tâm cổ, vai trái/phải và hông trái/phải → xoay tay/chân/đầu góc lớn không bao giờ lộ khe hở.
  2. **Pivot-Inset + Anatomical Joint Limits + Interior Cap Sealing:** Đẩy tâm xoay vào sâu `15–20%` bên trong thân, khóa biên độ góc xoay vật lý hợp lý và bịt kín/đổ màu nền mặt trong để triệt tiêu hoàn toàn hiện tượng nhìn xuyên qua lỗ backface.
  3. **PD-Controller Secondary Motion** *(Active Ragdoll nhẹ kiểu Party Animals)*: Đầu, thân trên và chi lắc đàn hồi mượt theo gia tốc và cú đánh.
- **Rebuild Animation Tấn Công theo từng loài thú** *(Nguồn: Richard Williams — The Animator's Survival Kit; Masahiro Sakurai — Smash Bros. 3-Phase Attack Curve: Anticipation 20% → Active Snap + Limb Smear Stretch 1.35x 25% → Recovery Overshoot 55%)*:
  - **Nhóm Húc Đầu (`headbutt`):** Voi, Tê giác, Bò, Hươu, Heo, Cừu — rụt đầu lấy đà rồi húc lao về trước kèm vòng xung kích rõ rệt.
  - **Nhóm Cắn / Bổ Thân (`bite_lunge`):** Cá sấu, Sói, Sư tử, Hổ, Gấu, Cá mập — ngả sau rồi bổ thân/đầu tới kèm vệt cào/đớp.
  - **Nhóm Vả 2 Tay / Đập Bụng (`paw_swipe`):** Mèo, Chó, Cáo, Gấu trúc, Khỉ, Gorilla, Thỏ — vung tay có smear-stretch rõ nét hoặc đập 2 tay xuống đất.
  - **Nhóm Vỗ Cánh / Mổ / Đá Hậu (`wing_kick`):** Vịt, Gà, Chim cánh cụt, Cú, Ngựa, Kangaroo — vỗ cánh mở rộng hoặc tung cú đá chân sau dứt khoát.
- **Rebuild 3 Loại Effect Rõ Ràng (3-Slot Modular VFX):**
  1. **Effect Tay / Thân (`body_hand`):** Vệt sáng ra đòn theo tay/đầu (Attack Smear) + hào quang thân (lửa, sét, băng, galaxy, cánh năng lượng).
  2. **Effect Dấu Chân (`footprint`):** Dấu chân/vệt hạt bám sàn theo đúng nhịp bước trái/phải (`stepPhase` — dấu chân lửa, băng, hoa, xu, cầu vồng).
  3. **Effect Đầu (`head`):** Hào quang, vương miện nổi, mây sét mini, vòng sao quay, ngọn lửa đỉnh đầu (neo vào `head` socket để lắc theo đầu).
- **Rebuild Toàn Bộ Hệ Thống Skin (Custom Toon Shaders — 60 FPS Mobile Safe):**
  - Nâng cấp từ đổi màu phẳng sang các shader đặc trưng sử dụng `skinTimeU`: **Holographic Iridescent (Fresnel cầu vồng)**, **Magma/Plasma Cracks (vân nứt phát sáng động)**, **Frosted Crystal Ice (băng tinh thể lấp lánh)**, **Royal Gold / Liquid Chrome (ánh kim sắc nét)** và **Comic Halftone / Cyber Glitch**.

### 4. Strict UI Asset Rule
- Mọi icon HUD (đạn Rocket/Bom/Blower, huy hiệu Danh Hiệu Tấu Hài cuối trận, thẻ 3 loại Effect & Skin trong Kho đồ/Cửa hàng) đều dùng pack Kenney GUI + HUD + Icons có sẵn trong `apps/web/assets-src/` (không tự vẽ tay).

---

## Dependency Graph

```
Phase C1: Realistic Physics & Game-Feel (Impulse + Swept CCD + Spring/Hit-Stop)
    │
    ├──► Phase C2: Polyfork Asset Rebuild (Plane, Parachute, Weapons, Chests) & Dead-File Cleanup
    │
    ├──► Phase C3: Pure Chaos Gameplay (Power Pads: Rocket/HotPotato/Blower + Bowling + Mimic)
    │
    ├──► Phase C4: Slow-Motion 0.4s + Fun Awards
    │
    └──► Phase C5: Seamless Animal Joints + Species Animations + 3-Tier VFX + Shader Skins Rebuild
```

---

## Open Questions
1. Về **dọn file thừa (Phase C2)**: Bạn muốn mình chỉ xóa các file asset/code thừa chắc chắn không còn tham chiếu (an toàn 100%, giữ nguyên log/report review trong `docs/reviews/`), hay dọn luôn cả các file log cũ?
2. Bạn duyệt plan này và muốn mình bắt đầu chạy đơn lẻ từ **Phase C1 (Vật lý chuẩn xác)** → **C2 (Rebuild Polyfork & dọn rác)** → **C3–C4 (Chaos Gameplay)** ngay không?
