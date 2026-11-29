# Implementation Plan: UI Asset Compliance, i18n Sync & WCAG Contrast Audit

**Task List Target:** [tasks/todo-ui-audit.md](./todo-ui-audit.md)  
*(Giữ nguyên các file `tasks/plan*.md` và `tasks/todo*.md` khác.)*

---

## Overview
Rà soát và khắc phục triệt để **5 nhóm vấn đề giao diện** trên toàn bộ client **Bandit Beasts** (`apps/web`):
1. **Không tuân thủ Pack Asset GUI + HUD + Icons sẵn có:** Phát hiện và thay thế toàn bộ nút, panel, dialog, bảng, icon tự vẽ tay (inline SVG icon, emoji thay icon, CSS nền/viền trần) sang hệ thống chuẩn `kenney.css` + `icon(...)` từ `apps/web/assets-src/`.
2. **Đè nút, cắt nút & kích thước nút/input không đồng đều (Layout Alignment & Overlap Check):** Kiểm tra toàn bộ hàng nút/input và mọi nút `position: fixed` (như nút `Streamer Studio` đang đè thẳng lên nút `← Leave room` ở góc trái Lobby, ô `Search` trong Chợ bị ngắn bề ngang nhưng chiều cao lại to hơn các nút cùng hàng, thẻ sản phẩm bị cắt mất nút `Offer`, hay chữ dính liền `BearTank`). Đưa nút `Streamer Studio` vào đúng thanh/cột hành động trong Lobby & HUD (không thả nổi đè lên header), chuẩn hóa cùng 1 chiều cao hàng (`--ctrl-h`), kiểm tra tự động bounding-box overlap = 0 trên mọi màn hình.
3. **Layout thoáng & sạch — KHÔNG dropdown, KHÔNG scrollbar chật chội:** Khi một vùng bị chật (như thanh công cụ Chợ, bảng lịch sử đẩy card tràn xuống đáy, hoặc các panel nhiều mục), sắp xếp lại bố cục **trên/dưới hợp lý** (tách hàng gọn gàng, hoặc mở popup/modal sạch), tuyệt đối không nhét dropdown hay scrollbar lồng nhau.
4. **Chữ UI ngắn gọn + Tooltip cho mô tả dài (Clean Copywriting):** Rà soát bỏ toàn bộ chú thích mở ngoặc dài dòng / văn bản lan man trên nhãn nút, tiêu đề, badge (như `"Fee 3.5%"` nằm lệch chỗ trên toolbar, `"Đề nghị (Offers)"`, `"Link OBS riêng tư · giữ kín khóa"`...). Nhãn UI chỉ để **1–3 từ gọn sạch**; mọi giải thích chi tiết (phí `3.5%`, quy tắc mã, Anti-Snipe, cảnh báo bảo mật, mô tả mode) chuyển vào **Tooltip** (`[data-tip]` / nút info Kenney).
5. **Đồng bộ đầy đủ cả 5 ngôn ngữ (`vi - en - ja/jp - ko - zh/cn`) & Lỗi tương phản (WCAG AA):** Rà soát thật kỹ 100% chuỗi hiển thị (không bỏ sót bất kỳ chữ nào) để đồng bộ chuẩn xác trên **toàn bộ 5 ngôn ngữ (`vi`, `en`, `ja`, `ko`, `zh`)** qua `tr(...)` + `i18n-dict.ts`, đồng thời sửa sạch lỗi nền đen chữ tối / chữ mờ (đạt tương phản WCAG AA `>= 4.5:1`).

---

## Audit Scope (Toàn bộ màn hình & stylesheet)
- **Screens & Modals:** `HomeHub.ts`, `PlayWizard.ts`, `RoomsHub.ts`, `LobbyScreen.ts`, `InventoryScreen.ts`, `MarketScreen.ts`, `CreatorPanel.ts`, `StreamPanel.ts`, `SettingsScreen.ts`, `ProfileScreen.ts`, `challenges.ts`, `Modal.ts`, `BeastCard.ts`, `Stepper.ts`.
- **In-Match HUD & Companion Pages:** `hud/layout.ts`, `hud/chat.ts`, `hud/ping.ts`, `hud/spectator.ts`, `hud/tutorial.ts`, `hud/custommap-ui.ts`, `overlay.html` / `overlay.ts`, `remote.html` / `remote.ts`.
- **Stylesheets:** `kenney.css`, `screens.css`, `hud.css`, `creator.css`, `stream-panel.css`, `remote.css`, `desktop.css`, `mobile.css`, `index.css`.
- **i18n:** `apps/web/src/i18n/i18n.ts`, `apps/web/src/i18n/i18n-dict.ts`.

---

## Architecture & Standards
1. **Strict Asset Rule (100% Pack `apps/web/assets-src`):**
   - Mọi button, panel, modal, tab, card, badge phải dùng class/9-slice từ `kenney.css`.
   - Mọi icon UI phải gọi `icon("<name>", size)` từ `apps/web/src/ui/icons.ts` (xuất từ `apps/web/assets-src/`). Không dùng inline `<svg>` tự vẽ icon hoặc emoji thay thế icon (ngoại lệ duy nhất: biểu đồ dữ liệu sparkline SVG trong lịch sử giá Chợ).
2. **WCAG 2.2 AA Contrast Tokens:**
   - Quy chuẩn biến màu chữ rõ ràng theo bề mặt trong `index.css` / `kenney.css`:
     - Trên nền tối (`#0f1020`, `#171a30`, panel dark): chữ chính `#f5f7ff` (contrast > 15:1), chữ phụ `#c5cde8` (contrast > 9:1), link/highlight `#ffd54f` hoặc `#7dd3fc` (contrast > 10:1).
     - Trên nền sáng / giấy / gỗ Kenney: chữ chính `#1a1d36` (contrast > 11:1), chữ phụ `#3d4466` (contrast > 6:1).
   - Xử lý triệt để `<dialog>`, `<input>`, `<select>`, `<table>`, `a` để không bao giờ rơi vào mặc định trình duyệt (nền đen chữ đen hoặc nền trắng chữ trắng).
3. **Layout Alignment, No Dropdown / No Cramped Scrollbar & Clean Copy + Tooltips:**
   - **Đồng bộ chiều cao control:** Mọi `<button>` và `<input>` đứng cùng hàng phải có cùng `height` & `align-items: center`, ô Search đủ rộng không bị cắt placeholder.
   - **Bố cục trên/dưới thoáng sạch:** Không thêm `<select>`/dropdown, không lồng scrollbar bên trong vùng chật — tách hàng trên/dưới hợp lý (ví dụ: thanh lọc độ hiếm ở hàng trên, thanh tìm kiếm + hành động ở hàng dưới; lịch sử giá mở dạng modal/panel sạch thay vì ép card bên dưới bị cắt nửa nút).
   - **Clean Copy + Tooltip:** Bỏ toàn bộ dấu ngoặc chú thích `(...)` và mô tả dài khỏi nhãn UI; chuyển thông tin phụ (`Fee 3.5%`, hướng dẫn, cảnh báo, quy tắc) sang **Tooltip** hover/tap gọn gàng dùng icon `info` của Kenney.
4. **100% i18n Sync cho cả 5 ngôn ngữ (`vi - en - ja/jp - ko - zh/cn`) — Zero Missing Strings:**
   - Quét và rà soát thủ công + tự động toàn bộ chuỗi hiển thị (label, placeholder, tooltip, button, toast, prompt, alert, status, table header, error) qua `tr(...)` và đối chiếu đủ 5 ngôn ngữ (`vi`, `en`, `ja`, `ko`, `zh`) trong `i18n-dict.ts` để đảm bảo chính xác tuyệt đối, không thiếu bất kỳ chuỗi nào ở bất kỳ ngôn ngữ nào.

---

## Dependency Graph

```
Phase U1: Automated Static Audit Script (Asset + i18n + CSS Contrast)
    │
    ├──► Phase U2: Real-Browser Contrast & Visual Capture (vi/en × Desktop/Mobile)
    │
    ├──► Phase U3: UI Remediation — Kenney Pack Unification & Contrast Fixes
    │
    └──► Phase U4: Full i18n Sync (vi ↔ en) + Final Audit Pass (0 violations)
```

---

## Open Questions
1. Bạn có muốn mình gộp luôn việc **kiểm tra & chụp ảnh trình duyệt thật (Phase U2)** cho cả 2 ngôn ngữ `vi`/`en` trước khi sửa, hay chạy **script kiểm toán tự động (U1) → sửa ngay U3 & U4 → rồi mới chụp xác nhận 1 lần** cho nhanh gọn?
2. Với 2 màn hình phụ là **OBS Overlay (`overlay.html`)** và **Phone Remote (`remote.html`)**, bạn có muốn chuẩn hóa ngôn ngữ & contrast chung trong đợt này luôn không?
