# Bandit Beasts (ZoozDays) — Figma UI/UX Handoff & Codex Implementation Guide

> **Mục đích:** Tài liệu đặc tả kỹ thuật đầy đủ 1:1 giữa **26 màn hình (52 frame Desktop `1280×720` + Mobile ngang `844×390`)** đã chốt trên Figma và mã nguồn game `bandit-nhat-latest`, chia sẵn thành **6 Luồng (Wave 1 → Wave 6)** kèm prompt copy-paste trực tiếp cho Codex.
>
> **File Figma nguồn (Single Source of Truth):**
> - **File:** [`Bandit Beasts — Shop UX/UI Redesign (Desktop + Mobile)`](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=39-92)
> - **Page chuẩn:** `V2 — Cửa hàng (Desktop + Mobile)` (`pageId = 39:92`) — **KHÔNG** tham khảo các page cũ.
> - **Component Board:** [`41:116`](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=41-116) (Frosted Crystal Glass + 81 icon từ `bb-icons.svg`)
> - **Asset Vault (toàn bộ ảnh/3D gốc):** [`58:147`](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=58-147)
> - **Variable Collection:** `Bandit Beasts — Frosted Crystal Glass` (`VariableCollectionId:41:92`, 23 biến)

---

## 1. Quy Tắc Bắt Buộc Khi Codex Triển Khai

1. **Ưu tiên khớp 1:1 với Figma trước, nhưng BẮT BUỘC phản biện logic nút/dữ liệu:**
   - Dựng giao diện, tỷ lệ khung, khoảng cách, typography và tương tác client khớp 100% các frame trên Page `39:92`.
   - **Quy tắc phản biện (Logic & Button Audit):** Trước và sau mỗi Wave, Codex PHẢI đối chiếu với code hiện có của Nhật (`apps/web/src/`, `packages/shared/src/`, `apps/server/`) và xuất bảng phản biện rõ ràng nếu phát hiện nút bấm, số vòng, sự kiện socket hoặc hành vi khác với code gốc (ví dụ: nút mới chỉ chạy client-side, thiếu handler server, hoặc mâu thuẫn hằng số) để Nhật review. **Tuyệt đối không âm thầm xóa nút logic sẵn có của Nhật.**
2. **Giữ nguyên 100% Asset gốc trong dự án (KHÔNG vẽ lại AI / KHÔNG đổi icon hoặc màu gốc):**
   - Chỉ được thay đổi **kích thước (đúng tỷ lệ)**, **vị trí**, **khoảng cách**, **khung chứa** và **bố cục**.
   - Typography duy nhất toàn game: **`Be Vietnam Pro`** (`/assets/fonts/BeVietnamPro-Regular.woff2`, `BeVietnamPro-Bold.woff2`, weights `400 / 500 / 600 / 700 / 800`).
3. **2 Viewport chuẩn bắt buộc kiểm tra bằng screenshot sau mỗi Wave:**
   - **Desktop:** `1280 × 720` (`min-width: 960px`)
   - **Mobile Landscape (điện thoại nằm ngang):** `844 × 390` (`max-width: 959px` hoặc `max-height: 480px`)
4. **Hệ thống Khung Modal Thống Nhất (Unified Modal Shell — Áp dụng cho TẤT CẢ màn `.flow`):**
   - Áp dụng cho cả các màn đã vẽ trên Figma (`05, 08, 09, 10, 11, 13, 14, 19, 20, 21, 22, 23`) **LẪN** các màn `.flow` chưa vẽ riêng (`HomeHub` phụ, `MarketScreen`, `SettingsScreen`, `#mset`, `challenges`, `CreatorPanel`, `Friends`) để toàn game đồng bộ — **không đổi cấu trúc nội dung bên trong các màn chưa vẽ**.
   - **Desktop (`1280×720`):**
     - Kích thước chuẩn: **`960 × 500 px`** (`width: min(960px, calc(100vw - 320px))`, `max-height: calc(100dvh - 164px)`, không dính mép trên/dưới!).
     - Vị trí: căn giữa ngang (`x = 160`, `y = 82`), chừa **`82px` lề trên** và **`82px` lề dưới** phía trên thanh `GlobalBottomBar` (`height: 56px`).
     - Bo góc: `20px` · Nền: `rgba(255, 255, 255, 0.88)` + `backdrop-filter: blur(22px) saturate(1.4)` · Viền: `1.5px solid rgba(255, 255, 255, 0.9)`.
   - **Mobile Landscape (`844×390`):**
     - Kích thước chuẩn: **`772 × 304 px`** (`width: min(772px, calc(100vw - 72px))`, `height: min(304px, calc(100dvh - 86px))`).
     - Vị trí: căn giữa ngang (`x = 36`, `y = 22`), chừa **`22px` lề trên** và **`22px` lề dưới** phía trên `GlobalBottomBar` (`height: 42px`).
     - Bo góc: `16px`.
5. **Quy định Verification (theo `AGENTS.md`):**
   - Chạy `typecheck`, `build`, test liên quan sau mỗi Wave.
   - Chụp screenshot thực tế cả **Desktop `1280×720`** và **Mobile Landscape `844×390`**, kiểm tra không tràn chữ, không che mất nút, không dính mép, đạt nghiệm thu `> 80%` (mục tiêu `95–100%`) rồi lưu báo cáo vào `docs/review/ui-wave-<N>/`.

---

## 2. Design Tokens & Bản Đồ Asset Gốc Trong Dự Án

### 2.1. Design Tokens (`Figma Collection 41:92` ↔ `apps/web/src/styles/bb-tokens.css`)

| Figma Variable | Giá trị | CSS Variable tương ứng (`bb-tokens.css`) | Mục đích dùng |
|---|---|---|---|
| `ink/primary` | `#0F172A` | `--bb-ink` / `--paper-ink` | Chữ chính trên nền sáng/kính mờ |
| `ink/muted` | `#475569` | `--bb-ink-muted` / `--paper-muted` | Chữ phụ, mô tả, metadata |
| `ink/inverse` | `#F8FAFC` | `--bb-ink-inv` / `--night-ink` | Chữ trắng trên HUD nền tối |
| `ink/gold` | `#451A03` | `--bb-gold-ink` | Chữ đậm trên nút Vàng |
| `ink/mint-dark` | `#065F46` | *(bổ sung token)* | Chữ trên pill `Đã trang bị` / `Vé quay` |
| `surface/crystal-light` | `#FFFFFF (78%)` | `--bb-crystal-light` | Thẻ phụ, vùng kính mờ nhẹ |
| `surface/crystal-light-strong` | `#FFFFFF (88%)` | `--bb-crystal-light-strong` | Khung modal `.flow`, panel chính |
| `surface/crystal-light-rim` | `#FFFFFF (88%)` | `--bb-crystal-light-rim` | Viền sáng 1–1.5px trên modal |
| `surface/crystal-dark` | `#0F172A (82%)` | `--bb-crystal-dark-strong` | HUD trong trận, đồng hồ, dock khán giả |
| `surface/crystal-dark-rim` | `#FFFFFF (28%)` | `--bb-crystal-dark-rim` | Viền mảnh trên HUD tối |
| `surface/mint-soft` | `#DCFCE7 (96%)` | *(bổ sung token)* | Pill trạng thái `Vé quay`, tip xanh |
| `accent/sky` | `#0284C7` / `#1E9BD7` | `--bb-sky-bg` | CTA chính (`Tạo phòng`, `Bắt đầu`, `Vào`, tab active) |
| `accent/gold` | `#FFD23F` / `#F59E0B` | `--bb-gold-bg` | CTA đặc biệt (`Cửa hàng`, `Sẵn sàng`, `Donate`, `Vồ Nhanh`) |
| `accent/mint` | `#10B981` / `#1BB976` | `--bb-mint-bg` | Trạng thái tích cực (`Công khai`, `Theo dõi`, `Phá Sân`, `Nhận ngay`) |
| `accent/coral` | `#E11D48` / `#EF4444` | `--bb-coral-bg` | Đội Đỏ, cảnh báo `Đang xem`, `LIVE`, `Đập tay` |
| `accent/berry` | `#7C3AED` | `--bb-berry-bg` | `Chợ Solana`, bậc `Sử Thi` |
| `rarity/legendary` | `#FFB020` / `#EF4444` | `RARITY_META` (`loot.ts`) | Viền & tag độ hiếm rương/chìa |
| `radius/btn` / `panel` / `pill` | `10px` / `16–20px` / `999px` | `--bb-r-btn`, `--bb-r-lg`, `--bb-r-pill` | Bo góc thống nhất |

### 2.2. Bản Đồ Asset Gốc (`apps/web/public/`)

| Loại Asset | Đường dẫn chính xác trong repo | Màn hình sử dụng |
|---|---|---|
| Font chữ | `assets/fonts/BeVietnamPro-Regular.woff2`, `BeVietnamPro-Bold.woff2` | Toàn bộ 26 màn |
| Sprite Icon SVG | `assets/bb-ui/icons/bb-icons.svg` (qua helper `icon()` trong `apps/web/src/ui/icons.ts`) | Toàn bộ nút, tab, HUD |
| Huy chương thắng | `assets/bb-ui/medals/medal1.svg` … `medal9.svg` | `06`, `18`, `12` |
| Nền Cửa hàng | `assets/ui/shop-locker-bg.jpg` | `01` (Cửa hàng) |
| Nền Menu / Hub đêm | `assets/menu/treasure-night-1920x1080.jpg` | `03, 05, 09, 10, 11, 13, 14, 19, 20, 21, 22, 23` |
| Nền Phòng Đồ Chơi | `assets/ui/menu-toyroom-bg.jpg` + 3D stage (`scene.ts`) | `12` (Hồ sơ · Thành tựu) |
| Model 28 thú 3D | `models/{cat,bear,rabbit,fox,pig,panda,koala,dog,tiger,...}.glb` | `01, 02, 04, 06, 12, 17, 18, 24, 25, 26` |
| Avatar tròn thú | `assets/avatars/beasts/{id}.png` & `assets/avatars/beasts-locked/{id}.png` | `01, 04, 05, 13, 19`, `GlobalBottomBar` |
| Ảnh chế độ chơi | `assets/mode-thumbs/{classic,last_stand,team_score,heist_rush,chaos_lab}.jpg` | `03` (Chọn chế độ) |
| Ảnh bản đồ | `assets/map-thumbs/{ben_tre_factory,ha_long_bay,golden_bridge,...}.jpg` | `08` (Vote map), `14` (Xem trận) |
| Model Rương 3D | `assets/loot/crates/{classic,jungle,pirate,ice,lava,ancient,crystal,magic,royal,void}.glb` | `20, 22, 23, 26` (render bằng `RoomEnvironment` trong `loot-thumbs.ts`) |
| Model Chìa khóa 3D | `assets/loot/lootkeys/{common,uncommon,rare,epic,legendary}.glb` | `21, 23` (bắt buộc `RoomEnvironment` IBL để kim loại sáng bóng) |
| Model Vật phẩm & NFT | `assets/loot/items/*.glb` (`chakram.glb`…), `assets/nfts/{nft_crystal_1,nft_void_2,...}.svg` | `22, 23` |
| Vũ khí 3D sân tập/chờ | `assets/polyfork/chaos-gameplay/{hammer,pan,lollipop,bat,shovel,fish,plunger,balloon,rocket}.glb` | `04` (Warmup 3D), `17` (Luyện tập), `24–26` |

---

## 3. Sơ Đồ Tổng Thể 6 Luồng Người Dùng (26 Màn Hình = 52 Frame)

```mermaid
flowchart LR
  subgraph W1["Wave 1: Nền tảng, Shop & Hồ sơ"]
    S01["01 Cửa hàng"]
    S12["12 Hồ sơ · Thành tựu"]
  end
  subgraph W2["Wave 2: Kho đồ Solana (4 tab)"]
    S20["20 Rương"] --> S21["21 Chìa khóa"] --> S22["22 Vật phẩm"] --> S23["23 Vòng quay"]
  end
  subgraph W3["Wave 3: Chế độ, Phòng chơi & Lobby"]
    S03["03 Chọn chế độ"] --> S09["09 Phòng mở"]
    S09 --> S10["10 Tạo phòng"]
    S09 --> S11["11 Nhập mã"]
    S10 --> S05["05 Lobby 4v4 Host"]
    S10 --> S19["19 Lobby 4 Đội 2v2"]
    S09 --> S13["13 Lobby Khách/Khán giả"]
    S05 --> S08["08 Bình chọn bản đồ"]
    S19 --> S08
  end
  subgraph W4["Wave 4: Loading, Khởi động 3D & Luyện tập"]
    S08 --> S02["02 Loading Vault Rush"]
    S02 --> S04["04 Sân Khởi Động 3D"]
    S17["17 Sân Luyện Tập"]
  end
  subgraph W5["Wave 5: Trong trận & Kết quả"]
    S04 --> S24["24 Player HUD Đang sống"]
    S24 --> S25["25 Player HUD Đã bị loại"]
    S24 --> S07["07 Chọn Lõi"]
    S24 --> S06["06 Chiến Thắng 2 Đội (Podium)"]
    S25 --> S18["18 Kết Quả 4 Đội · 5 Trận (Podium)"]
  end
  subgraph W6["Wave 6: Khán giả & Người xem Live"]
    S14["14 Xem Trận Trực Tiếp"] --> S15["15 Khán Giả 2 Đội"]
    S15 --> S16["16 Bảng Phá Sân"]
    S14 --> S26["26 Người Xem Live 4 Đội + Donate/Drop"]
  end
```

---

## 4. Đặc Tả Chi Tiết Từng Luồng & Từng Màn Hình (Link Figma + File Code + Quy Cách)

### LUỒNG 1 (Wave 1) — Hệ Thống Khung Chuẩn, Cửa Hàng (`01`) & Hồ Sơ (`12`)

**File code & CSS liên quan:** `apps/web/src/styles/bb-tokens.css`, `bb-surfaces.css`, `screens.css`, `bottom-bar.css`, `desktop.css`, `mobile.css`, `shop-showcase.css`, `profile-presentation.css`, `apps/web/src/main.ts`, `apps/web/src/engine/scene.ts`, `apps/web/src/ui/screens/ProfileScreen.ts`, `ProfileAchievements.ts`, `apps/web/src/ui/components/GlobalBottomBar.ts`.

| Màn | Frame Desktop (`1280×720`) | Frame Mobile (`844×390`) | Quy cách Layout & Yêu cầu Bắt buộc |
|---|---|---|---|
| **01 — Cửa hàng (Shop Skin)** | [`01A` (`61:60`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=61-60) | [`01B` (`62:208`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=62-208) | • Nền **`assets/ui/shop-locker-bg.jpg`**; căn camera 3D sao cho **con Mèo đứng giữa sàn nhà** (không bị sát tường).<br>• **Desktop:** Hộp tủ skin bên trái (`width ~468px`) có lề thoáng trên/dưới (KHÔNG tràn dính mép viewport), phía trên `GlobalBottomBar` (`56px`).<br>• **Mobile `844×390`:** Hộp tủ skin **KHÔNG ĐƯỢC QUÁ 1/2 chiều ngang (`≤ 396px`)** để nhân vật 3D đứng gần giữa sân khấu và to rõ hơn.<br>• **Ô tròn skin/thú:** Luôn thấy rõ mặt nhân vật; chưa mở khóa chỉ làm mờ (`opacity` + nhẹ desaturate), **giá tiền đặt phía trên ô tròn** rộng rãi không đè mặt thú.<br>• **Bảng chỉ số thú (`#shopBeastInfo`):** Thu gọn vào 1 góc phải trên/dưới thật nhỏ gọn, không bung to che nhân vật.<br>• Giữ đủ toàn bộ nút: `Quay lại`, `Xu`, `Kết nối ví`, 5 tab (`Nổi bật / Skin / Hiệu ứng / Emote / Khung`), mũi tên `<` `>` chọn thú, nút `Đang dùng / Dùng / Mua`. |
| **12 — Hồ Sơ · Thành Tựu** | [`12A` (`124:967`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=124-967) | [`12B` (`124:1303`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=124-1303) | • **Cột trái (Sân khấu 3D Toy Room):** Dùng nền/scene phòng đồ chơi với **camera/offset tách riêng tỷ lệ 16:9 (Desktop) và 2.16:1 (Mobile)** sao cho chân con Mèo đứng **chính giữa tấm thảm hồng-kem**, ngay phía trên thẻ Passport (`#profPassport`), KHÔNG lệch ra ngoài thảm.<br>• **Cột phải (`#profileBody`):** Panel kính mờ gọn gàng hiển thị tiến độ Thành tựu + lưới huy hiệu.<br>• **Topbar (`#profileTabs`):** Giữ đủ `Quay lại` + 5 tab (`Hồ sơ`, `Tủ thú`, `Thành tựu`, `Lịch sử`, `Tài khoản`) + meta phải trên. |

---

### LUỒNG 2 (Wave 2) — Kho Đồ Solana 4 Tab (`20`, `21`, `22`, `23`)

**File code & CSS liên quan:** `apps/web/src/ui/screens/InventoryScreen.ts`, `apps/web/src/engine/loot-thumbs.ts`, `packages/shared/src/loot.ts`, `apps/web/src/styles/screens.css`, `apps/web/index.html` (`#invScr`).

**Khung chung:** Unified Modal Shell **`960×500`** (Desktop) / **`772×304`** (Mobile), header `< Quay lại` | 4 tab (`Rương`, `Chìa khóa`, `Vật phẩm`, `Vòng quay`) | tiêu đề `Kho đồ`; thanh tóm tắt 4 pill (`0 Rương`, `0 Chìa`, `0 Vật phẩm`, `0 Vé quay`); bottom bar hiển thị số dư thật (`55 Xu`, `6,4444 SOL`).

| Màn | Frame Desktop (`1280×720`) | Frame Mobile (`844×390`) | Quy cách Layout & Yêu cầu Bắt buộc |
|---|---|---|---|
| **20 — Kho Đồ · Rương** | [`20A` (`147:1747`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=147-1747) | [`20B` (`147:2001`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=147-2001) | • Lưới 4 cột (`Desktop`: 4×2 + cuộn xem 2 Rương Huyền Thoại; `Mobile`: 4 cột cuộn dọc, thẻ `justify-content: space-between` + bệ 3D to cân đối, không để trống trắng phía dưới thẻ).<br>• Viền & bệ pastel theo đúng 5 độ hiếm (`Thường`, `Ít gặp`, `Hiếm`, `Sử thi`, `Huyền thoại`).<br>• Render 3D thật từ `assets/loot/crates/*.glb` với `RoomEnvironment` IBL.<br>• Giữ đủ 2 nút mỗi thẻ: `👁 15 món` và `×0` (mở rương). |
| **21 — Kho Đồ · Chìa Khóa** | [`21A` (`147:2181`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=147-2181) | [`21B` (`147:2375`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=147-2375) | • 5 thẻ cột bằng nhau **phủ đều chiều cao khung modal** (xóa hoàn toàn khoảng sương mù trống 50% bên dưới như bản cũ).<br>• Bắt buộc giữ `RoomEnvironment` + metallic boost (`loot-thumbs.ts`) để 5 chìa (`Chìa Sắt`, `Chìa Đồng`, `Chìa Cổ Ngữ`, `Chìa Bạc Thánh`, `Chìa Hoàng Kim`) phản xạ sáng bóng trên bệ pastel + đổ bóng nhẹ.<br>• Giữ đủ 5 nút mua SOL (`0.005`, `0.012`, `0.025`, `0.05`, `0.1 SOL`) + thanh mẹo chỉ đọc ở đáy (`Hoàn thành Thử thách Ngày & Tuần... · 5 bậc độ hiếm`). |
| **22 — Kho Đồ · Vật Phẩm** | [`22A` (`147:2569`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=147-2569) | [`22B` (`147:2702`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=147-2702) | • Giữ nguyên 2 sub-tab (`Đồ của tôi (0)` và `Danh mục (150)`).<br>• Trạng thái trống đặt vào **thẻ trưng bày trắng bo góc căn giữa toàn khung** kèm cụm 3 rương 3D + tiêu đề `Bạn chưa sở hữu vật phẩm nào.` + mô tả ngắn + nút chính **`Mở rương ngay`** (không bị đẩy lệch lên góc trái trên nữa). |
| **23 — Kho Đồ · Vòng Quay** | [`23A` (`147:2835`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=147-2835) | [`23B` (`147:3001`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=147-3001) | • Bố cục **2 cột cân đối** (xóa mảng trống hai bên vòng quay):<br>  - **Trái:** Vòng quay 10 ô thật theo `LUCKY_WHEEL_SLOTS` (vành vàng đèn LED, kim đỏ viền trắng, icon thật từ `.glb` & `assets/nfts/*.svg`) + nút **`▶ Quay ngay (1)`**.<br>  - **Phải (chỉ đọc):** Thẻ **`Phần thưởng nổi bật` (`10 ô thưởng`)** liệt kê đủ 5 bậc độ hiếm đúng trọng số **= 100%** từ `loot.ts`: Huyền thoại `2%` (`Rương Hư Không · Solvoid #X`), Sử thi `5%` (`Chìa Bạc Thánh · Solprism #07`), Hiếm `11%` (`Chìa Cổ Ngữ · Pyroxa`), Ít gặp `34%` (`Chìa Đồng · +500 Xu`), Thường `48%` (`Chìa Sắt · +250 Xu`) + dải chú thích xanh `Dùng 1 Vé quay / lượt · Nhận Vé khi mở Rương kho báu`. |

---

### LUỒNG 3 (Wave 3) — Chọn Chế Độ, Phòng Chơi, Phòng Chờ Đội & Bình Chọn Bản Đồ (`03`, `09`, `10`, `11`, `05`, `13`, `19`, `08`)

**File code & CSS liên quan:** `apps/web/src/ui/screens/ModeWizard.ts`, `PlayWizard.ts`, `RoomsHub.ts`, `LobbyScreen.ts`, `apps/web/src/styles/mode-wizard.css`, `screens.css`, `apps/web/index.html` (`#play`, `#find`, `#lobby`, `#mapVoteScr`).

| Màn | Frame Desktop (`1280×720`) | Frame Mobile (`844×390`) | Quy cách Layout & Yêu cầu Bắt buộc |
|---|---|---|---|
| **03 — Chọn Chế Độ** | [`03A` (`82:365`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=82-365) | [`03B` (`82:516`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=82-516) | • Hiển thị đẹp sắc nét các chế độ chơi thật (`classic`, `last_stand`, `team_score`, `heist_rush`, `chaos_lab`) bằng ảnh gốc `assets/mode-thumbs/*.jpg`, thẻ chọn nổi bật, nút `Quay lại` / `Tiếp tục` rõ ràng, không vỡ trên `844×390`. |
| **09 — Phòng Đang Mở** | [`09A` (`111:726`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=111-726) | [`09B` (`111:940`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=111-940) | • Unified Modal Shell **`960×500`** / **`772×304`**. Header: `< Quay lại`, 3 tab (`Phòng đang mở` / `+ Tạo phòng` / `Nhập mã`), `Phòng chơi`. Bộ lọc + danh sách phòng mở gọn, đồng bộ kích thước với `10` và `11`. |
| **10 — Tạo Phòng** | [`10A` (`111:1123`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=111-1123) | [`10B` (`111:1286`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=111-1286) | • Unified Modal Shell **`960×500`** / **`772×304`**, bố cục 2 cột `Thông tin phòng` + `Cài đặt trận đấu`.<br>• **BẮT BUỘC (theo yêu cầu Thanh Nhật):** **KHÔNG có mục `Chọn chế độ`** và **KHÔNG có banner chọn mode** trong màn Tạo Phòng (vào đây chỉ chỉnh setting trận: `Tên phòng`, `Đội hình`, `Quyền riêng tư`, `Thời gian trận`, `Tự động thêm Bot`, `Chế độ Ban đêm`, tóm tắt & nút `Tạo phòng ngay`). |
| **11 — Nhập Mã Phòng** | [`11A` (`112:901`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=112-901) | [`11B` (`112:1008`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=112-1008) | • **Kích thước khung BẮT BUỘC bằng đúng `09` và `10` (`960×500` / `772×304`)**, không bị co nhỏ lệch hộp. Ô nhập 6 ký tự mã phòng rõ ràng căn giữa + nút `Vào phòng`. |
| **05 — Phòng Chờ Đội · 4v4 Host** | [`05A` (`142:1959`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=142-1959) | [`05B` (`142:2131`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=142-2131) | • Unified Modal Shell **`960×500`** / **`772×304`**, 100% tiếng Việt (`< Rời phòng`, mã phòng `5QQVWY · Sân luyện tập`, `Phòng chờ`).<br>• Trái: 2 thẻ đội `Đỏ 1/4` + `Xanh 0/4` + khung Chat.<br>• Phải: 5 pill cấu hình + đủ 3 nút chủ phòng (`Cài đặt phòng & Donate`, `Studio streamer`, `Bản đồ tự tạo`) + nút đáy `Bắt đầu`. |
| **13 — Phòng Chờ · Khách & Khán Giả** | [`13A` (`124:1617`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=124-1617) | [`13B` (`124:1774`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=124-1774) | • Cùng Unified Modal Shell với `05`: hiển thị pill `Khán giả 1`, nút `Bản đồ tự tạo`, nút `Sẵn sàng` ở đáy (không hiện nút host khi là khách). |
| **19 — Phòng Chờ · 4 Đội 2v2 Chaos Lab** | [`19A` (`142:1587`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=142-1587) | [`19B` (`142:1775`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=142-1775) | • Cùng Unified Modal Shell **`960×500`** / **`772×304`**: cột trái lưới 2×2 cho **4 đội (`Đỏ`, `Xanh`, `Vàng`, `Lục` mỗi đội 2 slot)** + Chat; cột phải 5 pill (`Chaos Lab`, `Cặp đôi (2v2)`, `Công khai`, `Bot`, `Đêm`), 3 nút chủ phòng, nút `Bắt đầu`. |
| **08 — Bình Chọn Bản Đồ** | [`08A` (`100:789`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=100-789) | [`08B` (`100:851`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=100-851) | • Header `< Rời phòng`, `Vote Bản Đồ`, đồng hồ đếm ngược `40s` + thanh progress; lưới thẻ bản đồ dùng `assets/map-thumbs/*.jpg` hiển thị số phiếu bầu rõ ràng. |

---

### LUỒNG 4 (Wave 4) — Loading Vault Rush (`02`), Sân Khởi Động 3D (`04`) & Sân Luyện Tập (`17`)

**File code & CSS liên quan:** `apps/web/index.html` (`#loadbar`, `#practicePanel`), `apps/web/src/engine/scene.ts`, `apps/web/src/styles/lineup.css`, `hud.css`, `apps/web/src/main.ts`.

| Màn | Frame Desktop (`1280×720`) | Frame Mobile (`844×390`) | Quy cách Layout & Yêu cầu Bắt buộc |
|---|---|---|---|
| **02 — Loading · Vault Rush** *(bản user đã tinh chỉnh trên Figma)* | [`02A` (`72:344`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=72-344) | [`02B` (`73:344`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=73-344) | • **BẮT BUỘC mở Figma đọc trực tiếp `72:344` & `73:344`** vì chủ dự án đã tự tinh chỉnh bố cục này.<br>• Két Kho Báu đỏ-vàng đặt **chính giữa màn hình** trên nền sàn vòng tròn đêm sâu; 6 nhân vật thú 3D chạy hội tụ từ phía sau về phía két ở các khoảng cách khác nhau (Mèo gần nhất bên trái, Gấu/Gấu trúc/Cáo/Thỏ/Heo chạy phía sau).<br>• Góc trái trên: pill trạng thái máy chủ; góc phải trên: chế độ & bản đồ; giữa trên: logo `ZOOZ DAYS` + mô tả ngắn; đáy: pill `MẸO` + tiến độ `%` + thanh progress chuyển sắc xanh → vàng phát sáng. |
| **04 — Phòng Chờ · Sân Khởi Động 3D** | [`04A` (`92:503`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=92-503) | [`04B` (`92:683`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=92-683) | • **Cảnh 3D:** Căn phòng 3D nền **trắng-be tối giản, KHÔNG đặt đồ vật trang trí xung quanh**; rải vũ khí thật (`assets/polyfork/chaos-gameplay/*.glb`) quanh sàn để người chơi **chạy nhảy, nhặt vũ khí, đánh nhau tự do** trong lúc đếm ngược vào trận.<br>• **Dãy chọn thú phía dưới (Format Party Animals):** Nền vignette tối nhẹ trên sàn (**KHÔNG** đóng khung pill trắng!); 12–13 ô tròn avatar thú thật (`assets/avatars/beasts/*.png`) nổi thẳng trên sàn; thú đang chọn phóng to + viền Vàng; thú người khác đã chọn làm mờ `36%`.<br>• **Desktop (`04A`):** Mũi tên `←`/`→`, phím gợi ý `[←][→] ĐỔI THÚ` · `[W][S] ĐỔI SKIN` + nút vàng `SẴN SÀNG · 3/5`.<br>• **Mobile (`04B`):** Dãy vuốt ngang có ảnh hé cạnh phải (không dải che tối) + `MobileJoystick` trái + nút cảm ứng đánh/nhảy/tóm phải. |
| **17 — Sân Luyện Tập** | [`17A` (`140:1483`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=140-1483) | [`17B` (`140:1577`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=140-1577) | • Panel góc trái trên gọn gàng: `Sân luyện tập`, `Thú ← Mèo →`, `Skin ← Mặc định →`, 2 nút `Đặt lại` & `< Thoát`, dòng hướng dẫn.<br>• Góc phải trên căn thẳng hàng ngang `Studio streamer` + Cài đặt; đáy giữa `Bấm để điều khiển camera` (Desktop); phải dưới `Vồ Nhanh [F]` (icon tỷ lệ `SCALE` sắc nét) + Minimap (Mobile dùng `#touch` + Minimap phải trên). |

---

### LUỒNG 5 (Wave 5) — HUD Trong Trận, Chọn Lõi & Kết Quả Podium 3D (`24`, `25`, `07`, `06`, `18`)

**File code & CSS liên quan:** `apps/web/index.html` (`#hud`, `#touch`, `#vote`, `#end`), `apps/web/src/main.ts`, `apps/web/src/ui/hud/mode-hud.ts`, `apps/web/src/ui/screens/FunAwards.ts`, `apps/web/src/ui/end-result.ts`, `apps/web/src/styles/hud.css`, `mode-hud.css`.

| Màn | Frame Desktop (`1280×720`) | Frame Mobile (`844×390`) | Quy cách Layout & Yêu cầu Bắt buộc |
|---|---|---|---|
| **24 — Người Chơi · Đang Trong Trận (Alive)** | [`24A` (`152:2177`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=152-2177) | [`24B` (`152:2261`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=152-2261) | • **Bảng điểm 4 đội góc trái trên (`#scores`):** Nền kính tối `rgba(15,23,42,0.78)` có vạch màu đội + chip số điểm tương phản cao (fix dứt điểm lỗi màu `Vàng 0` chói chữ) + tag `BẠN` + viền vàng trên đội người chơi.<br>• **Giữa trên (`#timer` + `#modeStatus`):** Đồng hồ `1:28`, hàng pill `Vòng 1/3`, `Trọng lực thấp`, `Đầu lớn`, cảnh báo vàng nổi bật `⚡ Gió giật · 2s`.<br>• **Phải trên:** Hàng ngang `Studio streamer` + nút Cài đặt.<br>• **Desktop (`24A`):** Cụm giữa dưới `Bấm để điều khiển camera` + `Sống sót để thắng vòng`; phải dưới `Vồ Nhanh [F]` + Minimap đóng khung.<br>• **Mobile (`24B`):** `#touch` Joystick + 3 nút nhanh `Emote/Ping/Chat` trái dưới; cụm `Đấm/Nhảy/Tóm/Lộn` + `Vồ Nhanh` phải dưới; **Minimap đặt gọn ngay dưới góc phải trên** để tránh cấn ngón tay cái. |
| **25 — Người Chơi · Đã Bị Loại / Đang Xem** | [`25A` (`152:2375`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=152-2375) | [`25B` (`152:2459`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=152-2459) | • Đội bị loại (`Vàng 1`) hiển thị nền kính tối hạ sáng (`opacity 0.68`) + chip **`LOẠI`** rõ ràng (thay vì ô nâu đục cũ).<br>• **Đáy giữa (`#carry[data-state="warn"]`):** Capsule kính tối viền đỏ có badge đỏ **`⚠ Đang xem`** + chữ phụ `Đang theo dõi: Bot 6 · Chờ vòng tiếp theo`.<br>• Nút kỹ năng `Vồ Nhanh` góc phải dưới hạ sáng `38%` + nhãn `Đã loại`, giữ Minimap sắc nét. |
| **07 — Chọn Lõi (Pick Core)** | [`07A` (`100:629`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=100-629) | [`07B` (`100:709`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=100-709) | • 3 thẻ Lõi cân đối trên nền mờ tối giữa trận, viền theo bậc độ hiếm, đồng hồ đếm ngược rõ trên cùng, khoảng cách đều trên cả Desktop & Mobile. |
| **06 — Chiến Thắng · Podium & Ranking (2 Đội)** | [`06A` (`108:675`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=108-675) | [`06B` (`108:862`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=108-862) | • **Art style chuẩn Party Animals:** Trái là sân khấu bục vinh quang 3D có các nhân vật trong đội đứng tương tác + thanh 4 nút emote (`Nhảy`, `Ăn mừng`, `Đập tay`, `Chụp kỷ niệm`).<br>• Phải là bảng kính mờ xếp hạng cá nhân/đội, điểm thưởng (`EXP`, `Xu`, `Rank`), giữ đủ nút footer gốc (`Bản đồ hay`, `Xem lại trận`, `Về trang chủ`). |
| **18 — Kết Quả Trận Đấu · 4 Đội 2v2 · Chuỗi 5 Trận** | [`18A` (`146:1749`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=146-1749) | [`18B` (`146:1934`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=146-1934) | • **Cùng art style với `06A/06B`** nhưng logic chuẩn cho **4 đội & chuỗi 5 trận**:<br>  - Trái: Bục 3D cho 4 đội (`#2 Đỏ`, `#1 Xanh · 2đ` nổi bật + bong bóng `GG!`, `#3 Vàng`, `#4 Lục`), thanh tiến độ **`TRẬN 3 / 5`** (5 chấm kết quả từng trận) + thanh 4 emote.<br>  - Phải: Bảng xếp hạng 4 đội (`2 đ / 1 đ / 0 đ / 0 đ`), đủ 3 thẻ **`Danh Hiệu Tấu Hài`** (`Vua Bay Khỏi Map`, `Chuyên Gia Chuyển Bom`, `Hủy Diệt Đồng Đội`), hộp thưởng vàng (`+40 EXP`, `+35 Xu`, `Cấp 1 · 40/100 EXP`, `✓ Kiểm tra kết quả · Khớp 56eba52c… · 0 thả rương · 0 cướp két`), footer (`Trận kế tiếp: 2s`, `Xem lại trận`, `Về trang chủ`) + góc phải trên `Studio streamer`. |

---

### LUỒNG 6 (Wave 6) — Khán Giả & Người Xem Live (`14`, `15`, `16`, `26`)

**File code & CSS liên quan:** `apps/web/src/ui/hud/spectator.ts`, `apps/web/src/ui/screens/RoomsHub.ts` (`#live`), `packages/shared/src/constants.ts` (`CROWD`, `FREE_CHAOS`, `DONATE`), `apps/web/src/styles/hud.css`, `screens.css`.

| Màn | Frame Desktop (`1280×720`) | Frame Mobile (`844×390`) | Quy cách Layout & Yêu cầu Bắt buộc |
|---|---|---|---|
| **14 — Xem Trận Trực Tiếp** | [`14A` (`125:1287`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=125-1287) | [`14B` (`125:1472`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=125-1472) | • Unified Modal Shell **`960×500`** / **`772×304`**, 3 tab (`Tất cả`, `Có donate`, `Sắp kết thúc`), đếm số trận & khán giả, lưới 3 cột thẻ trận trực tiếp (ảnh `map-thumbs`, tỷ số 2/4 đội, badge `Có donate`, nút `Xem`). |
| **15 — Khán Giả · Đang Xem Trận (2 Đội)** | [`15A` (`125:1657`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=125-1657) | [`15B` (`125:1792`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=125-1792) | • Trạng thái mặc định xem live 2 đội: top bar gọn (`Điểm Fan 120`, `Hype 3% · 100% → Sự kiện`, mục tiêu), thẻ `Dự đoán` góc phải trên, dock đáy nhóm rõ 4 cụm (`Theo dõi/Tự do/Đạo diễn` · `< 1/4 · hân >` · `Cổ vũ Đỏ/Xanh` · `Phá Sân / Donate`), Minimap phải dưới. |
| **16 — Khán Giả · Bảng Phá Sân** | [`16A` (`125:1927`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=125-1927) | [`16B` (`125:2121`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=125-2121) | • Ngăn `Phá Sân` mở phía trên dock đáy: 4 nút hành động chuẩn (`Bơm Hype Miễn phí`, `Thả Vũ Khí 35 Fan`, `Gọi Sự Kiện 60 Fan`, `Combo x2 100 Fan`) + lưới đều **5×2** đủ 10 sự kiện `DONATE_EVENTS`. |
| **26 — Người Xem Live · 4 Đội + Stream Drop & Donate** | [`26A` (`153:2241`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=153-2241) | [`26B` (`153:2461`)](https://www.figma.com/design/XHwXsrwbYoApHZHUu1SKQ6/Bandit-Beasts-%E2%80%94-Shop-UX-UI-Redesign--Desktop---Mobile-?node-id=153-2461) | • Đồng bộ 100% bảng điểm 4 đội (`Đỏ 4 / Xanh 2 / Vàng LOẠI 1 / Lục 3`) + đồng hồ `1:05` + `Vòng 2/3 · Mưa vũ khí · Sàn trơn` + `Điểm Fan | Hype 82%`.<br>• Góc phải trên: chip **`● LIVE · 24 khán giả`** + Cài đặt + thẻ `Dự đoán` 4 đội (**chuyển thành lưới 2×2 trên Mobile `844×390`** để không chạm dock đáy).<br>• Phía trên dock đáy: **Banner `Stream Drop: Rương Hư Không`** (`24s` + `Nhận ngay (6)`) và **Ngăn `Donate`** đủ 4 gói từ `constants.ts` (`Pháo Hoa 0.001 SOL`, `Gọi Hỗn Loạn 0.005 SOL`, `Treo Thưởng 0.01 SOL`, `Vòng Quay Combo 0.02 SOL` + dòng chia `70% cho chủ phòng · 30% dự án` + ô nhập tin nhắn + nút `Gửi`).<br>• Dock đáy: đủ **4 nút cổ vũ đội (`Đỏ / Xanh / Vàng / Lục`)** — trên Mobile thu gọn thành chip màu + cờ + số đếm để vừa khít `844px` không tràn, chừa góc phải cho Minimap. |

---

## 5. Bảng Phản Biện Logic Nút & Chênh Lệch So Với Code Hiện Tại Của Nhật (Codex Bắt Buộc Kiểm Tra)

> Chủ dự án yêu cầu: **Ưu tiên làm đúng 1:1 theo Figma trước, cập nhật client khớp thiết kế, đồng thời Codex PHẢI phản biện/đối chiếu lại mọi điểm khác biệt về logic nút hoặc dữ liệu với code gốc của Nhật để Nhật duyệt.**

| STT | Màn hình | Điểm khác biệt giữa Figma & Code hiện tại của Nhật | Hướng dẫn cho Codex + Điểm cần phản biện gửi Nhật |
|---|---|---|---|
| 1 | **`02` Loading Vault Rush** | Code hiện tại (`index.html:35`) chỉ là thanh `#loadbar` 2D đơn giản; Figma có sân khấu 3D Vault Rush (6 thú chạy về két giữa màn hình). | Dựng cảnh Loading 3D từ `models/*.glb` + két có sẵn (hoặc fallback nhẹ khi `quality === 'low'`), báo lại thời gian khởi tạo WebGL để Nhật cân nhắc ảnh hưởng tốc độ tải đầu trang. |
| 2 | **`04` Sân Khởi Động 3D** | Code hiện tại chọn thú theo bước 2D (`PlayWizard.ts` / `ModeWizard.ts`); Figma là phòng 3D trắng-be chạy nhảy nhặt vũ khí đánh nhau + thanh chọn thú Party Animals dưới đáy (`[←][→] ĐỔI THÚ`, `[W][S] ĐỔI SKIN`, `SẴN SÀNG · 3/5`). | Triển khai sân khởi động 3D client-side + đồng bộ nút `Sẵn sàng` / chọn thú vào socket `lobby` hiện có; **phản biện rõ cho Nhật** phần phím `[W][S]` (vì `W/S` trùng phím di chuyển WASD khi đang chạy trong phòng — nên đề xuất đổi sang `[Q][E]` hoặc giữ nút click/mũi tên để không xung đột di chuyển!). |
| 3 | **`06` & `18` Podium 3D + 4 nút Emote + Chuỗi 5 trận** | `#end` hiện là modal phẳng; `PARTY.rounds = 3` (`constants.ts:114`) và `modeState.maxRounds` do server gửi; 4 nút `Nhảy / Ăn mừng / Đập tay / Chụp kỷ niệm` chưa có trong `#end`. | Dựng bục 3D + 4 nút emote chạy animation cục bộ & chụp canvas (`toDataURL`) ở client; **thanh chấm chuỗi trận phải render ĐỘNG theo `modeState.maxRounds`** (3 chấm nếu 3 trận, 5 chấm nếu 5 trận) chứ KHÔNG hardcode 5; ghi rõ phản biện trong báo cáo gửi Nhật. |
| 4 | **`10` Tạo Phòng** | Trước đây từng có chọn chế độ; Thanh Nhật đã chốt **"vô đây rồi thì không đổi chế độ, chỉ có setting trận"**. | Kiểm tra `RoomsHub.ts` đảm bảo không còn dropdown đổi chế độ bên trong tab Tạo phòng (nếu code Nhật vẫn còn, ẩn/tách ra đúng theo xác nhận của Nhật và ghi chú lại). |
| 5 | **`12` Hồ Sơ · Thành Tựu** | 16:9 Desktop và 2.16:1 Mobile từng bị lệch chân Mèo khỏi thảm hồng. | Tách tham số camera/offset theo tỷ lệ khung nhìn (`aspect`) trong `scene.ts` để Mèo luôn đứng chính giữa thảm trên cả `1280×720` và `844×390`. |
| 6 | **`20–23` Kho Đồ (4 tab)** | Figma bổ sung dải mẹo chỉ đọc ở đáy `21`, thẻ empty-state 3D ở `22`, và bảng `Phần thưởng nổi bật (5 bậc = 100%)` chỉ đọc ở `23`. | **Không thêm nút logic mới**; bảng tỷ lệ ở `23` phải tính động trực tiếp từ `LUCKY_WHEEL_SLOTS` (`packages/shared/src/loot.ts`) để luôn khớp `100%` khi Nhật đổi trọng số. |
| 7 | **`24–25` Player HUD** | Bản cũ `#skillBtn` vẫn sáng khi đã chết (`me.dead`), ô `Vàng` bị chói chữ, Mobile dễ cấn Minimap với nút cảm ứng. | Tự động thêm class `.dead` làm mờ `#skillBtn` (`opacity: 0.38`) + đổi nhãn `Đã loại`; di chuyển Minimap lên góc phải trên khi `isTouch && !dead`; giữ nguyên `layout.ts` kéo-thả tùy chỉnh vị trí HUD của người chơi. |
| 8 | **`26` Live Viewer HUD (4 đội)** | `spectator.ts` mặc định hiện tên đủ 4 đội ở dock đáy và danh sách 4 hàng dọc ở `Dự đoán` — sẽ tràn ngang/dọc trên `844×390`. | Trên Mobile Landscape (`≤ 959px` / `≤ 480px height`), tự thu gọn nút cổ vũ thành `[cờ + số]` và chuyển `Dự đoán` 4 đội sang lưới 2×2; giữ nguyên 100% `data-cheer`, `data-dpack`, `data-drop-claim`, `data-dsend` của `spectator.ts`. |

---

## 6. Bộ 6 Prompt Chi Tiết Gửi Codex (Chạy Tuần Tự Wave 1 → Wave 6)

> **Cách dùng:** Copy từng khối prompt bên dưới gửi lần lượt cho Codex. Sau mỗi Wave, chạy `npm run dev` (hoặc build) kiểm tra thực tế trên `1280×720` và `844×390`, duyệt xong mới gửi Wave tiếp theo.

### Wave 1 — Foundation Tokens, Unified Modal Shell, Cửa Hàng (`01`) & Hồ Sơ (`12`)

```text
Đọc kỹ file `FIGMA_HANDOFF.md` (mục 1, 2, 4 - Luồng 1, và mục 5) và `AGENTS.md` trước khi sửa bất kỳ file nào.

MỤC TIÊU WAVE 1:
1. Đồng bộ hệ thống token Frosted Crystal Glass (`apps/web/src/styles/bb-tokens.css`, `bb-surfaces.css`, `screens.css`, `bottom-bar.css`, `desktop.css`, `mobile.css`):
   - Áp dụng Unified Modal Shell cho TẤT CẢ modal `.flow` trên toàn game (bao gồm cả các màn chưa vẽ riêng như Chợ Solana, Cài đặt, Thử thách, Studio Streamer — chỉ áp vỏ khung và token, không đổi cấu trúc bên trong các màn chưa vẽ):
     * Desktop (1280×720): khung 960×500px căn giữa, cách mép trên và phía trên GlobalBottomBar (56px) mỗi bên ~82px, tuyệt đối không chạm mép màn hình.
     * Mobile Landscape (844×390): khung 772×304px căn giữa, lề trên/dưới ~22px phía trên GlobalBottomBar (42px).
   - Font duy nhất: `Be Vietnam Pro`, giữ nguyên 100% SVG icon trong `assets/bb-ui/icons/bb-icons.svg`.
2. Cải tạo màn 01 — Cửa hàng (`01A` node 61:60, `01B` node 62:208):
   - Dùng nền gốc `assets/ui/shop-locker-bg.jpg`; căn lại vị trí/camera 3D để nhân vật Mèo đứng chính giữa sàn nhà (không dính sát tường).
   - Trên Desktop: hộp tủ skin thoáng trên dưới, không chạm mép.
   - Trên Mobile Landscape (844×390): hộp tủ skin KHÔNG ĐƯỢC LỚN HƠN 1/2 chiều ngang màn hình (≤ 396px), nhân vật 3D đứng gần giữa và to rõ hơn.
   - Ô tròn nhân vật/skin luôn hiển thị rõ thú (chưa mở khóa chỉ làm mờ, không ẩn đen), giá tiền đặt phía trên ô tròn rộng rãi.
   - Thu gọn bảng chỉ số thú (`#shopBeastInfo`) vào 1 góc gọn gàng.
   - Giữ đủ 100% nút logic gốc (`Quay lại`, `Xu`, `Kết nối ví`, 5 tab, `<`/`>`, `Đang dùng/Dùng/Mua`).
3. Cải tạo màn 12 — Hồ Sơ · Thành Tựu (`12A` node 124:967, `12B` node 124:1303):
   - Chỉnh camera/offset sân khấu 3D Toy Room tách theo tỷ lệ khung hình 16:9 (Desktop) và 2.16:1 (Mobile) để chân Mèo đứng chính giữa tấm thảm hồng-kem ngay trên thẻ Passport `#profPassport`.
   - Khớp bố cục topbar 5 tab + panel thành tựu kính mờ bên phải.

YÊU CẦU NGHIỆM THU & PHẢN BIỆN:
- Chạy typecheck + build.
- Chụp screenshot thực tế trên cả 1280×720 và 844×390, lưu báo cáo vào `docs/review/ui-wave-1/`.
- Xuất bảng **Phản biện Logic & Nút** nêu rõ mọi khác biệt (nếu có) giữa Figma và code gốc của Nhật.
```

---

### Wave 2 — Kho Đồ Solana 4 Tab (`20`, `21`, `22`, `23`)

```text
Đọc kỹ `FIGMA_HANDOFF.md` (mục 2 và mục 4 - Luồng 2) và kiểm tra `apps/web/src/ui/screens/InventoryScreen.ts`, `apps/web/src/engine/loot-thumbs.ts`, `packages/shared/src/loot.ts`.

MỤC TIÊU WAVE 2 — Dựng 1:1 4 tab Kho Đồ bên trong Unified Modal Shell (`960×500` Desktop / `772×304` Mobile):
1. Màn 20 — Tab Rương (`20A` 147:1747, `20B` 147:2001):
   - Header chuẩn `< Quay lại` | 4 tab (`Rương`, `Chìa khóa`, `Vật phẩm`, `Vòng quay`) | `Kho đồ`; thanh 4 pill tóm tắt (`Rương`, `Chìa`, `Vật phẩm`, `Vé quay`).
   - Lưới 4 cột rương dùng model `.glb` thật (`assets/loot/crates/*.glb`), viền & bệ màu pastel theo đúng `RARITY_META`.
   - Trên Mobile `844×390`: thẻ rương căn `space-between` với bệ 3D lớn cân đối, không để trống trắng ở đáy thẻ. Giữ nguyên 2 nút `15 món` và `×0`.
2. Màn 21 — Tab Chìa Khóa (`21A` 147:2181, `21B` 147:2375):
   - 5 thẻ cột phủ đều chiều cao panel (xóa hoàn toàn khoảng trống 50% bên dưới).
   - Bắt buộc dùng `RoomEnvironment` IBL trong `loot-thumbs.ts` để 5 chìa kim loại (`assets/loot/lootkeys/*.glb`) sáng bóng + bóng đổ nhẹ trên bệ pastel.
   - Giữ nguyên 5 nút mua SOL (`0.005`, `0.012`, `0.025`, `0.05`, `0.1 SOL`) + thanh mẹo chỉ đọc dưới đáy.
3. Màn 22 — Tab Vật Phẩm (`22A` 147:2569, `22B` 147:2702):
   - Giữ đủ 2 sub-tab `Đồ của tôi (0)` và `Danh mục (150)`.
   - Khi chưa có vật phẩm: căn giữa toàn khung trên thẻ trắng trưng bày kèm 3 rương 3D + nút `Mở rương ngay`.
4. Màn 23 — Tab Vòng Quay (`23A` 147:2835, `23B` 147:3001):
   - Bố cục 2 cột: Trái là Vòng quay 10 ô sắc nét (vành vàng đèn LED, kim đỏ, asset thật theo `LUCKY_WHEEL_SLOTS` gồm `.glb` và `assets/nfts/*.svg`) + nút `Quay ngay (1)`; Phải là thẻ chỉ đọc `Phần thưởng nổi bật` tính tỷ lệ **động từ `LUCKY_WHEEL_SLOTS` (tổng 100%)** hiển thị đủ 5 bậc độ hiếm trên cả Desktop và Mobile + dải chú thích xanh.

YÊU CẦU NGHIỆM THU & PHẢN BIỆN:
- Không thêm/bớt bất kỳ hành động mua/mở/quay nào so với `InventoryScreen.ts`.
- Chạy typecheck + build, chụp ảnh cả 4 tab ở 1280×720 và 844×390, lưu vào `docs/review/ui-wave-2/` + xuất bảng Phản biện Logic.
```

---

### Wave 3 — Chọn Chế Độ, Phòng Chơi, Phòng Chờ Đội & Vote Bản Đồ (`03`, `09`, `10`, `11`, `05`, `13`, `19`, `08`)

```text
Đọc kỹ `FIGMA_HANDOFF.md` (mục 4 - Luồng 3 & mục 5 mục số 4) và kiểm tra `ModeWizard.ts`, `RoomsHub.ts`, `LobbyScreen.ts`, `mode-wizard.css`, `screens.css`.

MỤC TIÊU WAVE 3 — Dựng 1:1 toàn bộ luồng trước trận trên cùng Unified Modal Shell (`960×500` Desktop / `772×304` Mobile):
1. Màn 03 — Chọn Chế Độ (`03A` 82:365, `03B` 82:516): Dùng ảnh gốc `assets/mode-thumbs/*.jpg`, thẻ chế độ hiện đại cân đối, nút `Quay lại` / `Tiếp tục` không tràn trên `844×390`.
2. Màn 09 — Phòng Đang Mở (`09A` 111:726, `09B` 111:940), Màn 10 — Tạo Phòng (`10A` 111:1123, `10B` 111:1286), Màn 11 — Nhập Mã (`11A` 112:901, `11B` 112:1008):
   - **BẮT BUỘC:** Cả 3 tab (`09`, `10`, `11`) dùng chung chính xác 1 kích thước khung `960×500` / `772×304` — không để box `11` bị co nhỏ khác `09`/`10`.
   - **BẮT BUỘC (theo chốt của Nhật):** Màn 10 (Tạo phòng) **KHÔNG có dropdown/banner đổi chế độ** — chỉ gồm Thông tin phòng (Tên phòng, Đội hình, Quyền riêng tư) và Cài đặt trận đấu (Thời gian trận, Tự động thêm Bot, Chế độ Ban đêm) + nút `Tạo phòng ngay`.
3. Màn 05 — Phòng Chờ 4v4 Host (`05A` 142:1959, `05B` 142:2131), Màn 13 — Phòng Chờ Khách & Khán Giả (`13A` 124:1617, `13B` 124:1774), Màn 19 — Phòng Chờ 4 Đội 2v2 Chaos Lab (`19A` 142:1587, `19B` 142:1775):
   - Dùng chung khung `960×500` / `772×304`, 100% tiếng Việt, căn đều cột trái (2 đội cho 4v4 hoặc lưới 2×2 4 đội `Đỏ/Xanh/Vàng/Lục` cho 2v2 + khung Chat) và cột phải (5 pill cấu hình + 3 nút chủ phòng `Cài đặt phòng & Donate`, `Studio streamer`, `Bản đồ tự tạo`, hoặc pill `Khán giả` + `Sẵn sàng` cho khách).
4. Màn 08 — Bình Chọn Bản Đồ (`08A` 100:789, `08B` 100:851): Thanh đếm ngược 40s + lưới thẻ bản đồ `assets/map-thumbs/*.jpg` sắc nét.

YÊU CẦU NGHIỆM THU & PHẢN BIỆN:
- Chạy typecheck + build + kiểm tra toàn bộ socket/event phòng chờ không gãy.
- Chụp ảnh Desktop 1280×720 & Mobile 844×390 lưu vào `docs/review/ui-wave-3/` + bảng Phản biện Logic gửi Nhật.
```

---

### Wave 4 — Loading Vault Rush (`02`), Sân Khởi Động 3D (`04`) & Sân Luyện Tập (`17`)

```text
Đọc kỹ `FIGMA_HANDOFF.md` (mục 4 - Luồng 4 & mục 5 mục số 1, 2) và kiểm tra `scene.ts`, `main.ts`, `lineup.css`, `hud.css`.

MỤC TIÊU WAVE 4:
1. Màn 02 — Loading Vault Rush (`02A` 72:344, `02B` 73:344 — bản chủ dự án đã tự chỉnh):
   - Dựng màn tải có Két Kho Báu đỏ-vàng đặt chính giữa sân khấu tối, 6 nhân vật thú 3D (`models/*.glb`) chạy hội tụ từ phía sau về phía két ở các khoảng cách khác nhau; góc trên trái/phải hiện pill máy chủ & chế độ/bản đồ; giữa trên logo `ZOOZ DAYS`; dưới đáy pill `MẸO` + `%` + thanh progress chuyển sắc xanh→vàng. (Có fallback nhẹ khi bật `reduce-motion` / chất lượng đồ họa thấp).
2. Màn 04 — Phòng Chờ · Sân Khởi Động 3D (`04A` 92:503, `04B` 92:683):
   - Nền 3D là căn phòng **trắng-be tối giản, không có đồ vật trang trí xung quanh**; rải vũ khí thật (`assets/polyfork/chaos-gameplay/*.glb`) quanh sàn để người chơi điều khiển chạy nhảy, nhặt vũ khí, đánh nhau tự do trong thời gian đếm ngược.
   - Thanh chọn thú phía dưới làm chuẩn **format Party Animals**: chỉ có nền tối chuyển sắc nhẹ (KHÔNG khung pill trắng), dãy ô tròn thú thật (`assets/avatars/beasts/*.png`), ô đang chọn phóng to + viền Vàng, thú người khác đã chọn làm mờ 36%.
   - Desktop: mũi tên `←`/`→`, gợi ý đổi thú/đổi skin + nút vàng `SẴN SÀNG · X/Y`.
   - Mobile `844×390`: dãy vuốt ngang có ảnh hé cạnh phải + `MobileJoystick` trái + cụm cảm ứng đánh/nhảy/tóm phải.
   - **Phản biện bắt buộc:** Kiểm tra xem phím `[W][S] ĐỔI SKIN` có xung đột với WASD di chuyển trong phòng 3D không; nếu xung đột, giữ đúng hiển thị/trải nghiệm mượt và đề xuất phím thay thế (VD `[Q][E]` hoặc nút bấm) trong bảng phản biện cho Nhật.
3. Màn 17 — Sân Luyện Tập (`17A` 140:1483, `17B` 140:1577):
   - Chỉnh đẹp panel trái trên (`Thú ← →`, `Skin ← →`, `Đặt lại`, `< Thoát`, hướng dẫn), căn hàng ngang góc phải trên (`Studio streamer` + Cài đặt), `Bấm để điều khiển camera`, `Vồ Nhanh [F]` + Minimap (Mobile dùng `#touch` + Minimap phải trên).

YÊU CẦU NGHIỆM THU & PHẢN BIỆN:
- Chạy typecheck + build + kiểm tra FPS/draw call của scene 3D Loading & Warmup.
- Chụp ảnh 1280×720 & 844×390 lưu vào `docs/review/ui-wave-4/` + bảng Phản biện Logic gửi Nhật.
```

---

### Wave 5 — HUD Trong Trận, Chọn Lõi & Bục Vinh Quang Kết Quả (`24`, `25`, `07`, `06`, `18`)

```text
Đọc kỹ `FIGMA_HANDOFF.md` (mục 4 - Luồng 5 & mục 5 mục số 3, 7) và kiểm tra `main.ts`, `mode-hud.ts`, `FunAwards.ts`, `end-result.ts`, `hud.css`, `mode-hud.css`, `layout.ts`.

MỤC TIÊU WAVE 5:
1. Màn 24 — Người Chơi · Đang Trong Trận (`24A` 152:2177, `24B` 152:2261):
   - Bảng điểm 4 đội góc trái trên nền kính tối tương phản cao (fix chữ `Vàng 0` rõ nét), viền sáng + tag `BẠN` cho đội người chơi.
   - Giữa trên: đồng hồ `1:28` + hàng pill `Vòng X/Y`, mutator (`Trọng lực thấp`, `Đầu lớn`) và pill cảnh báo vàng rực (`⚡ Gió giật · 2s`).
   - Phải trên: `Studio streamer` + Cài đặt căn hàng ngang.
   - Desktop: ghép gọn `Bấm để điều khiển camera` ngay trên `Sống sót để thắng vòng`, phải dưới là `Vồ Nhanh [F]` + Minimap đóng khung.
   - Mobile `844×390`: `#touch` Joystick + 3 nút nhanh trái dưới, cụm `Đấm/Nhảy/Tóm/Lộn` + `Vồ Nhanh` phải dưới, chuyển Minimap lên ngay dưới góc phải trên để không cấn tay (vẫn tôn trọng tọa độ tùy chỉnh từ `layout.ts`).
2. Màn 25 — Người Chơi · Đã Bị Loại / Đang Xem (`25A` 152:2375, `25B` 152:2459):
   - Đội bị loại (`.bb-eliminated`) hiển thị nền kính tối hạ sáng + chip `LOẠI` sắc nét.
   - Thanh trạng thái đáy giữa (`#carry[data-state="warn"]`) nâng cấp thành capsule kính tối viền đỏ có badge `⚠ Đang xem` + tên người đang theo dõi (`Đang theo dõi: Bot 6 · Chờ vòng tiếp theo`).
   - Nút kỹ năng `Vồ Nhanh` tự hạ mờ `38%` + nhãn `Đã loại` khi `me.dead`.
3. Màn 07 — Chọn Lõi (`07A` 100:629, `07B` 100:709): 3 thẻ Lõi rõ độ hiếm, thanh đếm ngược trên cùng, không tràn trên Mobile.
4. Màn 06 (Chiến Thắng 2 Đội: `06A` 108:675, `06B` 108:862) & Màn 18 (Kết Quả 4 Đội · Chuỗi trận: `18A` 146:1749, `18B` 146:1934):
   - Cùng art style **Party Animals Victory Podium**: Trái là bục 3D với các thú tương tác + thanh 4 nút emote (`Nhảy`, `Ăn mừng`, `Đập tay`, `Chụp kỷ niệm` xuất ảnh PNG từ canvas); riêng màn 4 đội/nhiều vòng thêm thanh chấm tiến độ chuỗi trận **render động theo `modeState.maxRounds`** (`TRẬN round/maxRounds`).
   - Phải là bảng kính mờ xếp hạng đội/cá nhân, đủ 3 thẻ `Danh Hiệu Tấu Hài` (`FunAwards.ts`), hộp thưởng (`+EXP`, `+Xu`, `Cấp`, `Kiểm tra kết quả · Khớp hash`), giữ đủ nút footer gốc (`Trận kế tiếp`, `Bản đồ hay`, `Xem lại trận`, `Về trang chủ`) + `Studio streamer`.

YÊU CẦU NGHIỆM THU & PHẢN BIỆN:
- Chạy typecheck + build + kiểm tra chuyển trạng thái sống ↔ chết ↔ hết trận.
- Chụp ảnh 1280×720 & 844×390 lưu vào `docs/review/ui-wave-5/` + bảng Phản biện Logic (đặc biệt số vòng `maxRounds` và 4 nút emote Podium).
```

---

### Wave 6 — Khán Giả & Người Xem Live (`14`, `15`, `16`, `26`)

```text
Đọc kỹ `FIGMA_HANDOFF.md` (mục 4 - Luồng 6 & mục 5 mục số 8) và kiểm tra `apps/web/src/ui/hud/spectator.ts`, `RoomsHub.ts` (`#live`), `packages/shared/src/constants.ts`.

MỤC TIÊU WAVE 6:
1. Màn 14 — Xem Trận Trực Tiếp (`14A` 125:1287, `14B` 125:1472):
   - Dựng trong Unified Modal Shell `960×500` / `772×304`, đủ 3 tab (`Tất cả`, `Có donate`, `Sắp kết thúc`), thanh đếm trận/khán giả, lưới thẻ trận 3 cột kèm `map-thumbs`, badge `Có donate`, nút `Xem`.
2. Màn 15 — Khán Giả Đang Xem 2 Đội (`15A` 125:1657, `15B` 125:1792) & Màn 16 — Bảng Phá Sân (`16A` 125:1927, `16B` 125:2121):
   - Đồng bộ thanh `Điểm Fan | Hype | Mục tiêu`, thẻ `Dự đoán` góc phải trên, dock đáy nhóm rõ 4 cụm chức năng.
   - Ngăn `Phá Sân` hiển thị đủ 4 nút (`Bơm Hype Miễn phí`, `Thả Vũ Khí 35 Fan`, `Gọi Sự Kiện 60 Fan`, `Combo x2 100 Fan`) + lưới 5×2 đủ 10 sự kiện `DONATE_EVENTS`.
3. Màn 26 — Người Xem Live · 4 Đội Chaos Lab + Stream Drop & Donate (`26A` 153:2241, `26B` 153:2461):
   - Dùng chung bảng điểm 4 đội kính tối với Wave 5 (`Đỏ / Xanh / Vàng LOẠI / Lục`), đồng hồ + mutator + thanh `Điểm Fan | Hype`, góc phải trên chip `● LIVE · N khán giả` + Cài đặt.
   - Thẻ `Dự đoán` 4 đội tự động chuyển thành **lưới 2×2 trên Mobile Landscape (`844×390`)** để không chồng lên ngăn Donate/dock đáy.
   - Nâng cấp thẩm mỹ Banner `Stream Drop` (`[data-drop]` kèm icon rương 3D, đếm ngược, nút `Nhận ngay`) và Ngăn `Donate` (`[data-don]` đủ 4 gói từ `DONATE.packs`: `Pháo Hoa 0.001 SOL`, `Gọi Hỗn Loạn 0.005 SOL`, `Treo Thưởng 0.01 SOL`, `Vòng Quay Combo 0.02 SOL` + tỷ lệ chia host/dự án + ô tin nhắn + nút `Gửi`).
   - Dock đáy hỗ trợ sạch đẹp cả 2 đội lẫn 4 đội: trên Mobile `844×390` tự thu gọn 4 nút cổ vũ thành chip `[cờ + số đếm]` theo màu đội để không tràn ngang và không chạm Minimap.

YÊU CẦU NGHIỆM THU & PHẢN BIỆN:
- Giữ nguyên 100% attribute/hook sự kiện của `spectator.ts` (`data-cam`, `data-fprev/next`, `data-cheer`, `data-chaostoggle`, `data-dontoggle`, `data-dpack`, `data-dsend`, `data-drop-claim`).
- Chạy typecheck + build + kiểm tra thực tế ở chế độ xem trận 2 đội và 4 đội trên 1280×720 và 844×390, lưu vào `docs/review/ui-wave-6/` + xuất bảng Phản biện Logic cuối đợt.
```
