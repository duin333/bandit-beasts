# Task List: UI Asset Compliance, i18n Sync & WCAG Contrast Audit

Source plan: [tasks/plan-ui-audit.md](./plan-ui-audit.md)

> **Quy tắc bắt buộc:** 100% GUI + HUD + Icons dùng pack sẵn trong `apps/web/assets-src/` (`kenney.css` + `icons.ts`); 100% chuỗi hiển thị đồng bộ `vi`/`en` qua `tr(...)`; mọi bề mặt chữ đạt tương phản WCAG AA `>= 4.5:1`.

---

## Phase U1: Automated Static Audit

### Task U1.1: Tạo Script Kiểm Toán UI Tự Động (`scripts/audit-ui-compliance.mjs`)
**Description:** Viết script quét toàn bộ `apps/web/src/ui/**`, `apps/web/src/editors/**`, `apps/web/src/styles/**` và `apps/web/*.html` để xuất báo cáo chi tiết 3 nhóm lỗi: (1) inline `<svg>` icon / emoji / panel CSS tự chế không dùng `kenney.css`, (2) chuỗi text hardcode chưa qua `tr(...)` hoặc thiếu key `i18n-dict.ts`, (3) cặp màu nền/chữ tối-trên-tối hoặc thiếu màu chữ trên `dialog`/`input`/`table`/`a`.
**Acceptance criteria:**
- [x] Chạy `node scripts/audit-ui-compliance.mjs` xuất danh sách theo file và dòng, tách phát hiện tĩnh và các trường hợp cần xác minh bằng trình duyệt.
**Verification:**
- [x] `node scripts/audit-ui-compliance.mjs` chạy được và liệt kê số phát hiện từng nhóm. Dùng `--strict` cho cổng kiểm tra cuối, `--json` để lưu báo cáo.
**Files likely touched:** `scripts/audit-ui-compliance.mjs`
**Estimated scope:** Small (1 file)

---

## Phase U2: Visual & Contrast Check (Desktop & Mobile, `vi` & `en`)

### Task U2.1: Kiểm Tra Độ Tương Phản & Chụp Màn Hình Trình Duyệt Thật
**Description:** Kiểm tra trực quan & đo tỷ lệ tương phản computed style (WCAG AA `>= 4.5:1`) trên toàn bộ màn hình chính + màn hình mới (`HomeHub`, `PlayWizard`, `RoomsHub`, `Lobby`, `Shop`, `Inventory`, `MarketScreen` + History/Offers, `CreatorPanel`, `StreamPanel`, `Settings`, `Profile`, `HUD`, `remote.html`) ở cả `vi` và `en`.
**Acceptance criteria:**
- [x] Ghi nhận đầy đủ mọi vùng nền đen chữ tối / chữ mờ / lệch ngôn ngữ / lệch style Kenney.
**Verification:**
- [x] Xuất báo cáo vi phạm rõ ràng để sửa dứt điểm ở Phase U3–U4.

Ảnh và báo cáo Chrome trước khi sửa ở [bản trước sửa](../docs/reviews/ui-audit/before/report.json).
**Estimated scope:** Small

---

## Phase U3: Chuẩn Hóa Pack Kenney GUI/HUD/Icons & Sửa Contrast

### Task U3.1: Chuẩn Hóa Khung, Nút, Dialog & Icons theo Pack `apps/web/assets-src/`
**Description:** Thay thế toàn bộ nút, panel, dialog, bảng, icon tự vẽ tay (đặc biệt trong `CreatorPanel.ts`, `StreamPanel.ts`, `MarketScreen.ts` history drawer, `creator.css`, `stream-panel.css`, `remote.css`) sang khung `kenney.css` và `icon(...)` từ `icons.ts`.
**Acceptance criteria:**
- [x] Không còn inline `<svg>` icon tự vẽ hay emoji thay icon UI trên toàn bộ màn hình game.
- [x] Toàn bộ màn hình & modal có phong cách Kenney đồng nhất.
**Verification:**
- [x] `node scripts/audit-ui-compliance.mjs` báo 0 lỗi asset/icon tự chế; `npm --workspace=@bb/web run build` pass.
**Files likely touched:** `apps/web/src/ui/screens/CreatorPanel.ts`, `apps/web/src/ui/screens/StreamPanel.ts`, `apps/web/src/ui/screens/MarketScreen.ts`, `apps/web/src/styles/creator.css`, `apps/web/src/styles/stream-panel.css`, `apps/web/src/styles/remote.css`
**Estimated scope:** Medium (5–6 files)

### Task U3.2: Fix Đè Nút, Đồng Bộ Kích Thước Control & Bố Cục Trên/Dưới (Không Dropdown / Không Scrollbar Chật)
**Description:** Rà soát và sửa toàn bộ lỗi đè nút, cắt nút & căn chỉnh trên mọi màn hình (đặc biệt `LobbyScreen.ts`, `CreatorPanel.ts`, `StreamPanel.ts`, `MarketScreen.ts`, `InventoryScreen.ts`, `screens.css`, `mobile.css`):
- Fix nút `Streamer Studio` (`position: fixed` góc trái) đang đè lên nút `← Leave room` trong Lobby (đưa vào đúng hàng/cột nút trong Lobby & góc sạch trong HUD).
- Đồng bộ chiều cao `<input>` và `<button>` cùng hàng (fix ô `Search` Chợ ngắn ngang nhưng quá cao), fix chữ dính liền `BearTank` → `Bear · Tank`, bỏ badge `Fee 3.5%` nằm lạc trên toolbar (đưa vào tooltip/bước xác nhận).
- Sắp xếp lại bố cục trên/dưới thoáng sạch không cắt nửa thẻ/nút `Offer`, tuyệt đối không dùng dropdown hay scrollbar lồng chật chội.
**Acceptance criteria:**
- [x] Kiểm tra tự động bounding-box overlap = 0 trên toàn bộ màn hình (fix dứt điểm nút `Streamer Studio` đè lên `← Leave room` trong Lobby bằng cách đưa vào `#lobbySide` và đẩy nút nổi trong trận sang góc dưới phải).
- [x] Mọi nút và ô nhập trên cùng 1 hàng đều bằng chiều cao (`36px`), không bị cắt chữ placeholder hay cắt lửng nửa nút `Offer` (History mở bằng `<dialog class="mkt-hist-dlg">`); bố cục trên/dưới sạch, không dropdown, không scrollbar chật.
**Verification:**
- [x] `npm run typecheck` + `npm --workspace=@bb/web run build` pass.
**Files likely touched:** `apps/web/src/ui/screens/MarketScreen.ts`, `apps/web/src/ui/screens/InventoryScreen.ts`, `apps/web/src/ui/screens/CreatorPanel.ts`, `apps/web/src/ui/screens/StreamPanel.ts`, `apps/web/src/styles/screens.css`, `apps/web/src/styles/mobile.css`
**Estimated scope:** Medium (5–6 files)

### Task U3.3: Clean Copywriting + Tooltip Hệ Thống (Bỏ Ngoặc Chú Thích & Chữ Lan Man)
**Description:** Rà soát toàn bộ text trên tất cả màn hình UI: rút gọn nhãn nút/tiêu đề/tab chỉ còn 1–3 từ đơn giản (xóa hết mở ngoặc chú thích `(...)` và câu giải thích dài dòng trên giao diện), chuyển toàn bộ mô tả chi tiết (phí 3.5%, quy tắc mã Creator, Anti-Snipe, cảnh báo link OBS...) vào **Tooltip** sạch đẹp (hover/focus/tap với icon `info` Kenney).
**Acceptance criteria:**
- [x] Không còn nhãn nút/tab/tiêu đề có chú thích mở ngoặc hay câu dài lan man (`MarketScreen.ts`, `CreatorPanel.ts`, `LobbyScreen.ts`).
- [x] Mọi giải thích bổ sung hiển thị gọn qua Tooltip `.bb-tip` (nền `#0f1020`, chữ `#f5f7ff`, đạt contrast > 15:1) với icon `info` Kenney.
**Verification:**
- [x] `npm run typecheck` + `npm --workspace=@bb/web run build` pass.
**Files likely touched:** `apps/web/src/ui/screens/*.ts`, `apps/web/src/styles/kenney.css`, `apps/web/src/styles/screens.css`
**Estimated scope:** Medium (5+ files)

### Task U3.4: Sửa Toàn Bộ Lỗi Tương Phản (Nền Đen Chữ Tối / Chữ Mờ / Link & Input)
**Description:** Áp dụng bộ token màu tương phản WCAG AA (`>= 4.5:1`) cho nền tối & nền sáng trong `index.css`, `kenney.css`, `screens.css`, `creator.css`, `stream-panel.css`, `mobile.css`; sửa màu chữ mặc định của `<dialog>`, `<input>`, `<select>`, `<table>`, `<a>` và các badge/pill.
**Acceptance criteria:**
- [x] Không còn vùng nền đen chữ tối / chữ xám khó đọc trong các cảnh Desktop và Mobile đã kiểm tra.
- [x] Văn bản chính & phụ trong các cảnh đã kiểm tra đạt ngưỡng tương phản WCAG AA của plan.
**Verification:**
- [x] Kiểm tra lại 2.244 mẫu chữ và placeholder trong Chrome. Không có mẫu dưới ngưỡng AA hoặc cảnh chụp lỗi. Build web pass ở checkout tích hợp.
**Files likely touched:** `apps/web/src/styles/index.css`, `apps/web/src/styles/kenney.css`, `apps/web/src/styles/screens.css`, `apps/web/src/styles/creator.css`, `apps/web/src/styles/stream-panel.css`
**Estimated scope:** Medium (4–5 files)

---

## Phase U4: Đồng Bộ 100% Ngôn Ngữ (`vi` ↔ `en`) & Verification

### Task U4.1: Đồng Bộ Toàn Bộ Chuỗi UI qua `tr(...)` & `i18n-dict.ts`
**Description:** Bọc toàn bộ chuỗi hardcode trong `MarketScreen.ts`, `CreatorPanel.ts`, `StreamPanel.ts`, `InventoryScreen.ts`, `main.ts`, `remote.ts`, `overlay.ts` bằng `tr(...)` và bổ sung đầy đủ cặp dịch `vi` ↔ `en` trong `apps/web/src/i18n/i18n-dict.ts`.
**Acceptance criteria:**
- [x] Đổi ngôn ngữ giữa Tiếng Việt và Tiếng Anh đã được xác minh trên các cảnh nghiệm thu.
- [x] `apps/server/test/i18n-coverage.test.ts` pass với 162 thông báo server.
**Verification:**
- [x] Audit strict báo 0 lỗi ở hai checkout. `npm run typecheck` và build web pass ở checkout tích hợp.
**Files likely touched:** `apps/web/src/i18n/i18n-dict.ts`, `apps/web/src/ui/screens/MarketScreen.ts`, `apps/web/src/ui/screens/CreatorPanel.ts`, `apps/web/src/ui/screens/StreamPanel.ts`, `apps/web/src/main.ts`
**Estimated scope:** Medium (5 files)

### Checkpoint U4: UI Compliance, Contrast & i18n Complete
- [x] Xác minh các màn hình trong plan bằng 100 ảnh Chrome, chia đều cho desktop và mobile ngang ở hai ngôn ngữ.
- [x] `npm run typecheck`, `npm --workspace=@bb/web run build`, và audit script pass ở checkout tích hợp B3.

Build và nghiệm thu trình duyệt dùng checkout tích hợp vì `main` cục bộ chưa có đầy đủ B3 và dependency workspace. [Báo cáo và patch UI B3](../docs/reviews/ui-audit/README.md)

---

## Phase U5: Layout Polish, Clean Copy + Tooltips & Deep i18n Verification (Bổ sung theo ảnh & review)

### Task U5.1: Rà Soát Kỹ & Đồng Bộ 100% Cả 5 Ngôn Ngữ (`vi - en - ja/jp - ko - zh/cn`) Không Thiếu Chuỗi Nào
**Description:** Rà soát kỹ từng file màn hình (`MarketScreen.ts`, `InventoryScreen.ts`, `CreatorPanel.ts`, `StreamPanel.ts`, `HomeHub.ts`, `PlayWizard.ts`, `LobbyScreen.ts`, `SettingsScreen.ts`, `ProfileScreen.ts`, `main.ts`, `remote.ts`, `overlay.ts`) sau khi rút gọn text & chuyển mô tả sang Tooltip (Task U3.2 & U3.3), bảo đảm 100% nhãn ngắn, tooltip, placeholder, tiêu đề bảng và thông báo lỗi đều đi qua `tr(...)` và có đủ bản dịch chính xác cho **toàn bộ 5 ngôn ngữ (`vi`, `en`, `ja`, `ko`, `zh`)** trong `i18n-dict.ts` (không sót bất kỳ chuỗi nào ở bất kỳ ngôn ngữ nào).
**Acceptance criteria:**
- [x] Đổi qua lại cả 5 ngôn ngữ (`vi`, `en`, `ja`, `ko`, `zh`) cập nhật 100% giao diện kể cả tooltip, placeholder, bảng lịch sử và thông báo — toàn bộ `1.690/1.690` mục trong `i18n-dict.ts` có đủ 5 ngôn ngữ (`missing_5lang = 0`).
- [x] `apps/server/test/i18n-coverage.test.ts` pass 100% (`159/159` chuỗi server).
**Verification:**
- [x] `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }` pass trên bản hợp nhất `origin/main`.
**Files likely touched:** `apps/web/src/i18n/i18n-dict.ts`, `apps/web/src/ui/screens/*.ts`, `apps/web/src/main.ts`
**Estimated scope:** Medium (6+ files)

### Checkpoint U5: Clean Layout, Zero Overlap, Uniform Controls, Tooltips & 5-Language i18n Verified
- [x] 0 lỗi đè nút (fix dứt điểm `Streamer Studio` đè `Leave room` trong Lobby và mọi nút nổi khác), không cắt nửa nút (`Offer`), mọi nút & ô nhập cùng hàng đồng đều chiều cao (`36px`), ô Search đủ rộng không cắt chữ.
- [x] Bố cục trên/dưới thoáng sạch (không dropdown, không scrollbar chật chội); không còn `Fee 3.5%` nằm lạc trên toolbar.
- [x] Chữ UI ngắn gọn sạch sẽ (không mở ngoặc chú thích hay văn bản lan man), mọi giải thích dài nằm trong Tooltip `.bb-tip`; đồng bộ chính xác 100% **cả 5 ngôn ngữ (`vi - en - ja - ko - zh`)** không thiếu chuỗi nào (`1.690/1.690`).
