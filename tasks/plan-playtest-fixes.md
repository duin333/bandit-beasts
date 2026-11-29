# Implementation Plan: Playtest Visual, Gameplay, Physics & Map Fixes

**Task List Target:** [tasks/todo-playtest-fixes.md](./todo-playtest-fixes.md)  
*(Tổng hợp & giải quyết dứt điểm 9 nhóm vấn đề phát hiện qua playtest thực tế + 4 ảnh chụp màn hình.)*

---

## Overview
Khắc phục toàn diện các lỗi hình ảnh, UX, gameplay, vật lý và bản đồ từ phản hồi playtest thực tế theo đúng kỹ thuật chuẩn của game dev & 3D artist (không chế giải pháp chắp vá):

1. **Phase P1 — Sửa Model Thú (Gỡ Bóng Tròn Dị Hợm), Skin Dịu Mắt & Fix Lỗi Mất Skin Trong Trận**
2. **Phase P2 — Sửa Shop vs Inventory (Đưa 3 Effect Về Store, Bỏ Đung Đưa, Làm Rõ Effect) & Fix Nút Streamer Studio Đè Minimap**
3. **Phase P3 — Sửa Vũ Khí & Chaos Spawn (Tâm Ruồi Rocket, Bom Nổ Nhanh, Thả Dù Rương Mimic/Vũ Khí, Đồng Bộ Tay Cầm & Tay Đánh)**
4. **Phase P4 — Chẩn Đoán & Fix Giật Movement (Prediction + Map Colliders) & Thiết Kế Lại Map Tàu Hỏa (2 Tàu + Đường Ray Oval Cong Quay Đầu)**

---

## Technical Decisions (Grounded in Proven Game-Dev Practices)

### 1. Sửa Hở Lỗ Model Thú Rời Rạc (Không Thêm Bóng Tròn)
*Tham khảo: Blender BMesh `fill_holes` + Three.js / Unity Segmented Character Best Practices:*
- **Gỡ bỏ hoàn toàn** các khối cầu khớp nối (joint spheres) làm biến dạng 27 thú.
- **Giải pháp chuẩn:**
  1. **Cap Boundary Edges (Bịt cạnh hở trực tiếp trên mesh):** Kiểm tra/bịt các vòng cạnh hở ở cổ/vai/hông bằng mặt phẳng/cap đồng màu UV của chính bộ phận đó (bằng script Blender BMesh hoặc Three.js boundary capper), giữ nguyên **100% dáng thú nguyên bản**.
  2. **Inset & Align Pivot (Thu gọn tâm xoay vào bên trong thân `4–8%`):** Đặt pivot ngay tâm khớp tự nhiên của vai/hông và giới hạn góc xoay hợp lý để khi đánh/chạy khớp quay mượt bên trong viền thân mà không hở lỗ.

### 2. Art Direction cho Skin (Dịu Mắt + Subtle Glow/Shimmer) & Fix Lỗi Mất Skin Trong Trận
- **Skin dịu mắt có chiều sâu (*Fall Guys / Party Animals* style):** Loại bỏ các hoa văn caro/sọc tần số cao gây chói mắt (`lava`, `ruby`, `emerald`, `cyber`, `sunset`, `ocean`, `platinum`...). Thay bằng **gradient chuyển màu mượt + hiệu ứng tinh tế kèm theo** như **soft glow (phát sáng viền dịu), Fresnel rim light, ánh ngọc trai/kim loại mịn, nhũ lấp lánh nhẹ (shimmer) và nhịp thở phát sáng dịu** (giữ rõ mắt/mũi/mặt thú, đẹp mắt mà không đau mắt!).
- **Fix lỗi mất Skin trong trận:** Kiểm tra đồng bộ `draft.skin` → `pickSkin` → `roster` → `applySkin` trong `apps/web/src/engine/scene.ts` và đảm bảo khi GLB thú load xong (on-demand) hoặc rebuild `AnimalView`, vật liệu Skin được áp lại đầy đủ trên toàn bộ mesh thân/đầu.

### 3. Đưa 3 Effect về Store, Bỏ Đung Đưa Preview & Fix Nút Stream Đè Minimap
- **Effect thuộc Store (Shop):** Bỏ tab `Effects` khỏi `InventoryScreen.ts`, đưa 3 slot Effect (`Thân & Tay`, `Dấu chân`, `Đầu` — dịch đủ 5 ngôn ngữ, sửa lỗi sót chữ `"Đầu"`) vào đúng **Shop (`ShopScreen`)** để mua & trang bị.
- **Shop Preview mượt:** Tắt chuyển động đung đưa/lắc qua lại khó chịu của thú trong Shop; để thú đứng idle gọn gàng và tăng độ rõ nét (kích thước, màu, mật độ) cho cả 3 loại Effect để xem trước cực dễ phân biệt.
- **Fix nút `Streamer Studio` đè Minimap:** Đưa nút mở `Streamer Studio` trong trận lên thanh top-right gọn cạnh nút Cài đặt `⚙️` (hoặc góc trên-trái dưới thanh điểm), **tuyệt đối không đè lên Minimap hay nút Skill F**.

### 4. Gameplay Polish: Rocket 3D Aim Pitch + Crosshair, Nade Parabol kiểu PUBG Mobile, Thả Dù Ngẫu Nhiên & Đồng Bộ Tay Đánh
- **Rocket 3D Aim Pitch & Crosshair:** Truyền cả góc ngẩng/cúi `pitch` lên server để Rocket bắn **đúng theo hướng tâm ngắm 3D** (chĩa xuống đất là bắn thẳng xuống chân để Rocket Jump hoặc bắn từ trên cao xuống, không còn bay ngang 1 đường thẳng cố định!); hiển thị **tâm ruồi 3D + tia ngắm mờ** khi cầm Rocket.
- **Nade / Bom Parabol Toán Học & Đường Ném kiểu PUBG Mobile:**
  - Mô phỏng quỹ đạo ném xiên chuẩn toán học $p(t) = p_0 + v_0 t + \frac{1}{2} g t^2$ (`g = -22 m/s²`, có nảy nhẹ `restitution = 0.45` khi chạm sàn/tường) và rút ngắn thời gian nổ cho kịch tính (`2.5s–3.0s`).
  - Vẽ sẵn **đường cong parabol 3D (dotted arc)** + **vòng tròn điểm tiếp đất (landing reticle)** kiểu *PUBG Mobile* theo đúng công thức của server khi đang cầm Bom/Nade để người chơi căn ném cực đã!
- **Thả Dù Ngẫu Nhiên (Không Spam):** Rương Mimic & Hộp Vũ Khí/Power Crate rơi bằng dù ngẫu nhiên giống Rương Kho Báu thật với giới hạn tối đa trên sân (`max 1 Mimic`, `max 2 hộp vũ khí` cùng lúc).
- **Đồng bộ Tay Cầm & Tay Đánh:** Gắn vũ khí chuẩn vào tay phải (`armR`) khớp 100% với animation vung tay phải khi bấm đánh (không còn cảnh cầm tay trái nhưng vung tay phải).

### 5. Fix Giật Movement & Thiết Kế Lại Map Tàu Hỏa Oval (2 Tàu Quay Đầu)
- **Movement Audit:** Kiểm tra cả 2 phía:
  - Phía thuật toán (`predict.ts` + `scene.ts`): Rà soát ngưỡng reconcile (`err`), làm mượt sai số nhỏ thay vì giật snap, và kiểm tra `stepHeight` khi đi qua mép sàn.
  - Phía map (`packages/shared/src/maps/*.ts`): Quét các hộp sàn/prop ghép bị lệch cao độ `0.02–0.15m` gây vấp chân.
- **Map Tàu Hỏa (`countryside_rail`):** Giảm xuống **2 đoàn tàu ở 2 phía đối xứng**, chạy theo **quỹ đạo đường ray khép kín hình tròn dẹt (stadium/oval loop)** với 2 đầu ray cong bán nguyệt để tàu quay đầu mượt liên tục thay vì chạy thẳng rồi biến mất.

---

## Dependency Graph

```
Phase P1: Gỡ bóng tròn thú (Cap/Pivot) + Skin dịu mắt + Fix mất Skin trong trận
    │
    ├──► Phase P2: Effect về Store + Tắt đung đưa Shop + Fix nút Stream đè Minimap
    │
    ├──► Phase P3: Tâm ruồi Rocket + Bom nhanh + Thả dù Mimic/Vũ khí + Đồng bộ tay đánh
    │
    └──► Phase P4: Audit & Fix giật Movement + Map Tàu Hỏa 2 tàu ray Oval quay đầu
```
