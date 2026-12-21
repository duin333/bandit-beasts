# Spec: Bandit Beasts Bespoke UI Kit, HUD & Motion System (`bb-ui`) — V1

## Objective

Thay thế toàn bộ bộ giao diện Kenney chắp vá hiện tại (`/assets/ui/`, `/assets/icons/`, `/assets/medals/`, `/assets/keycaps/`, `kenney.css`, `kenney-surfaces.css`) bằng **một bộ tài nguyên GUI + HUD + Icons + Keycaps + Medals thiết kế riêng duy nhất** (`apps/web/public/assets/bb-ui/` + hệ thống token & animation `bb-*`), đồng bộ 100% với phong cách hoạt hình chibi 3D của 27 avatar thú và bản đồ Việt Nam của Bandit Beasts.

Sau khi hoàn thành, **toàn bộ game chỉ dùng duy nhất bộ `bb-ui`** — không còn bất kỳ asset hay stylesheet Kenney cũ nào tồn tại trong runtime hoặc repo.

### Art Direction: **"Frosted Crystal Glass"** *(Style 3 đã chốt — Apple Arcade · Genshin-Lite + kỷ luật bố cục `ui-ux-pro-max` & `design-taste-frontend`)*
- **Chất liệu & Hình khối (Luminous Translucent Hairline UI):**
  - Bề mặt kính mờ pha lê (`backdrop-filter: blur(18–22px) saturate(1.35)`):
    - **Lobby / Shop / Modal (Light Crystal):** `rgba(255, 255, 255, 0.72)`, viền ánh sáng mảnh `1px solid rgba(255, 255, 255, 0.80)`, highlight đỉnh `inset 0 1px 0 rgba(255, 255, 255, 0.92)`, bóng khuếch tán êm (`0 16px 40px rgba(15, 23, 42, 0.16)`).
    - **In-Match HUD (Dark Obsidian Crystal):** `rgba(15, 23, 42, 0.48–0.58)` + `blur(18px) saturate(1.3)`, viền pha lê `1px solid rgba(255, 255, 255, 0.28)`, cực nhẹ mắt và nhường tối đa không gian (>82%) cho sân đấu 3D rực rỡ.
  - Bo góc đồng bộ: `8px` keycap · `18px` HUD pill · `24px` panel/modal · `999px` nút bấm dạng viên nang pha lê.
- **Logo Menu `BANDIT BEASTS` (giữ bản sắc cũ + nâng cấp chất liệu pha lê/kim loại):**
  - Giữ nguyên cấu trúc 2 tầng nghiêng nhẹ (`BANDIT` trắng băng trên / `BEASTS` vàng kim dưới), hiệu ứng từng ký tự `.lch` bay vào (`logoCharIn`) + sóng nhịp (`logoWaveTop`/`logoWaveBot`), 4 tia sao lấp lánh (`.logo-sparks`) và thanh sáng đáy.
  - **Nâng cấp:** Tinh chỉnh khối nổi 3D mượt hơn, thêm dải ánh kim chéo lướt qua chữ `BEASTS`, vầng sáng `.logo-aura` pha lê xanh băng + hổ phách ăn khớp hoàn toàn với nền kính mờ Style 3.
- **Kỷ luật Bố cục & Typography (`tasteskill` + `ui-ux-pro-max`):**
  - **Equal Edges & Cân bằng hình học tuyệt đối (Symmetric Grid Alignment):**
    - Lề an toàn đồng nhất cả 4 cạnh (`24px` Desktop / `14px` Mobile) trên mọi màn hình và HUD.
    - Mọi thanh top/bottom có 3 vùng (trái – giữa – phải) bắt buộc dùng lưới đối xứng `grid-template-columns: 1fr auto 1fr` (hoặc neo tâm độc lập `left: 50%; translateX(-50%)`) để cụm trung tâm (Logo, Đồng hồ trận, Mã phòng, Gợi ý cướp két) **luôn nằm chính giữa 100%**, không bao giờ bị kéo lệch khi cụm trái/phải có độ rộng khác nhau.
    - Hai cột trái/phải ở Title Hub, Lobby, Shop, Settings và 4 góc HUD phải đồng bộ trục trên/dưới, độ cao nút và khoảng cách gap cân đối.
  - **Chuẩn thiết kế Icon (`bb-ui/icons/` — Đúng ngữ nghĩa & Tương phản cao):**
    - Thiết kế ~73 icon SVG riêng biệt theo đúng ngữ nghĩa game (56 icon game + 17 icon editor `ed-*`), nét vẽ bo tròn đồng bộ (`24×24`, `stroke-width: 2–2.2`), hình khối rõ ràng ngay ở kích thước nhỏ `16px`.
    - Mọi icon phải có **độ tương phản ≥ 4.5:1** với nền nút/pill chứa nó (đặc biệt icon kỹ năng trên nút vàng/xanh phải dùng màu đậm/trắng sắc nét + bóng nhẹ, tuyệt đối không bị chìm màu như bản preview nháp).
  - **One Dominant Primary CTA:** Mỗi màn hình chỉ có 1 nút hành động chính nổi bật (`CHƠI NGAY` xanh ngọc pha lê); nút phụ dùng kính trắng mờ dịu mắt.
  - **Chống vỡ layout tuyệt đối:** Mọi pill, badge, keycap dùng `white-space: nowrap`, `flex-shrink: 0`, `min-width` tự co giãn theo text, số điểm/đồng hồ dùng `font-variant-numeric: tabular-nums`, khung ảnh luôn đặt kích thước/tỉ lệ cố định (CLS = 0).
  - **Typography:** Display `Fredoka` + `Be Vietnam Pro` ExtraBold (100% tiếng Việt có dấu, tracking gọn `-0.02em`), body `Be Vietnam Pro` Medium/Bold.
- **Bảng màu ngữ nghĩa thống nhất:**
  - `mint` (CTA chính: Chơi ngay / Sẵn sàng / Đã sở hữu): `rgba(16, 185, 129, 0.88)` + viền sáng `rgba(255,255,255,0.55)`
  - `gold` (Cửa hàng / Xu / Rương / Kỹ năng): `linear-gradient(135deg, rgba(253,224,71,0.92), rgba(245,158,11,0.92))`
  - `sky` (Phòng / Chế độ / Đội Xanh): `rgba(56, 189, 248, 0.85)`
  - `coral` (Thoát trận / Nguy hiểm / Đội Đỏ): `rgba(244, 63, 94, 0.86)`
  - `berry` (Solana Market / Hiếm / Epic): `rgba(168, 85, 247, 0.86)`
  - `crystal-light` / `crystal-dark`: Kính sáng mờ cho Lobby/Shop + Kính tối mờ cho In-Match HUD.
- **Hệ thống Motion & Game-Grade UI Juice (chuẩn game arcade, không dùng hiệu ứng web nhấp nhô):**
  - **Squash & Stretch + Anticipation/Overshoot** (kiểu *Brawl Stars / Nintendo / Supercell*): nút nhấn lún cơ học tức thì (`scale(0.94, 0.90)` + sập gờ đáy trong 2 frame), nhả ra bật nảy nhẹ không đối xứng (`scale(1.04, 1.02) → 1.0`).
  - **Diagonal Specular Glint + Rim Flash** khi hover/chọn (dải ánh sáng chéo lướt nhanh sắc gọn, không lơ lửng kiểu web).
  - **Slam-in / Snap-in Staggered Menus:** Panel & thẻ bài lao vào có độ giật nảy dứt khoát như menu game.
  - **Icon phản ứng theo hành động thật (Action-Triggered, không bobbing vô nghĩa):** Bánh răng xoay nấc cơ học 45° khi hover; nắm đấm lao chéo khi sẵn sàng/hover; xu lật ánh kim khi tăng điểm; vương miện đóng dấu (stamp-down) khi đổi đội dẫn đầu; chuông/cảnh báo rung giật khi có sự kiện.
  - **HUD phản ứng trực tiếp với combat:** Impact punch + chớp trắng trên số xu/điểm khi ghi điểm; vòng hồi chiêu kỹ năng quét tròn + chớp ring bung sáng khi hồi xong; thanh thể lực / vòng đuối nước rung vi mô + viền đỏ khi dưới 25%; phím cơ 3D (`W A S D`, `Space`, `E`, `F`…) lún cơ học đồng bộ theo phím bấm thật (`keydown`/`keyup`).
  - **Tôn trọng giảm chuyển động:** Hỗ trợ đầy đủ `@media (prefers-reduced-motion: reduce)` và `settings.reduceMotion`.

## Tech Stack

- **Web App:** TypeScript 5, Vite 6, Tailwind CSS (`apps/web/src/styles/`), DOM UI modules (`apps/web/src/ui/`), Web Audio SFX (`apps/web/src/engine/audio.ts`).
- **Asset Format:**
  - **Icons (`bb-ui/icons/`):** Bộ SVG nội tuyến / SVG Sprite (`bb-icons.svg`) nét tròn đồng nhất (`stroke-linecap="round"`, `stroke-linejoin="round"`, viewBox `24×24`, duotone 2–3 lớp màu có class `.bb-ic-primary` / `.bb-ic-accent` / `.bb-ic-glint`) — sắc nét ở mọi DPI, hỗ trợ animation từng bộ phận icon qua CSS, dung lượng rất nhẹ.
  - **GUI Surfaces (`bb-ui/surfaces/`):** Bộ thành phần CSS + SVG 9-slice/border-image tùy chỉnh (không vỡ nét khi co giãn) cho nút 6 màu, khung panel, thẻ card, tab, thanh tiến độ, slider, toggle, badge, input.
  - **Keycaps (`bb-ui/keycaps/`):** Component/SVG phím cơ 3D đồ chơi (tự sinh mọi phím `A–Z`, `0–9`, `Space`, `Shift`, `Ctrl`, `Tab`, `Esc`, `LMB`, `RMB`, `MouseMove`) có trạng thái `.is-pressed`.
  - **Medals & Badges (`bb-ui/medals/`):** 9 huy chương SVG/PNG thiết kế riêng cho Bandit Beasts kèm lớp ánh kim quét (`bbSheen`).

## Commands

```powershell
# Typecheck toàn bộ workspace
npm run typecheck

# Build production web bundle
npm run build

# Chạy kiểm tra đơn vị & audit bộ asset UI (không còn đường dẫn Kenney cũ)
npm test -w @bb/web
node scripts/verify-ui-kit.mjs

# Chạy server test live
npm run dev
```

## Project Structure

```text
apps/web/
├── public/assets/bb-ui/              # DUY NHẤT 1 thư mục gốc chứa toàn bộ asset UI mới
│   ├── icons/                        # SVG sprite + file nguồn ~56 icon riêng (không dùng alias chắp vá)
│   ├── surfaces/                     # 9-slice SVG/PNG nút, khung, panel, tab, thanh trượt, checkbox
│   ├── keycaps/                      # Vector/PNG phím cơ 3D & chuột
│   ├── medals/                       # 9 huy chương & biểu tượng hạng Bandit Beasts
│   └── manifest.json                 # Danh mục chuẩn toàn bộ asset UI (dùng cho audit tự động)
├── src/styles/
│   ├── bb-tokens.css                 # Design tokens: màu, bóng, bo góc, z-index, font scale
│   ├── bb-motion.css                 # Keyframes & micro-interaction classes (nút, icon, HUD, reduceMotion)
│   ├── bb-surfaces.css               # Thay thế hoàn toàn kenney.css + kenney-surfaces.css
│   ├── hud.css & mode-hud.css        # HUD trong trận cải tạo theo ngôn ngữ Bandit Toybox
│   └── screens.css, bottom-bar.css, lineup.css, mode-wizard.css, shop-showcase.css, profile-presentation.css, creator.css, mobile.css
└── src/ui/
    ├── icons.ts                      # API thống nhất: icon(), skillIcon(), key(), medal(), hydrateIcons() dùng 100% bb-ui
    └── motion.ts                     # Helper kích hoạt animation phản hồi (pop, shake, burst, keycap press)

scripts/
└── verify-ui-kit.mjs                 # Script audit: xác nhận 100% UI dùng bb-ui, 0 file/ref Kenney cũ

docs/review/
└── ui-kit/                           # Thư mục lưu báo cáo & ảnh chụp đối chiếu mọi màn hình + HUD
```

## Code Style

- Mọi nút/panel/icon phải dùng class và token prefix `bb-` (ví dụ: `.bb-btn`, `.bb-btn--gold`, `.bb-panel`, `.bb-ic`, `.bb-ic--spin`, `.bb-key`).
- Không hard-code mã màu rải rác trong từng file CSS màn hình; mọi màu, bóng, bo góc, tốc độ animation lấy từ `bb-tokens.css` và `bb-motion.css`.
- Ví dụ chuẩn sử dụng icon có animation trong TS/HTML:

```ts
// apps/web/src/ui/icons.ts
export type IconAnim = "none" | "spin" | "bounce" | "shake" | "glint" | "pulse" | "float";

export function icon(name: BbIconId, size = 20, anim: IconAnim = "none"): string {
  const cls = anim !== "none" ? `bb-ic bb-ic--${anim}` : "bb-ic";
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><use href="#bb-ic-${name}"></use></svg>`;
}
```

```css
/* apps/web/src/styles/bb-motion.css */
.bb-btn {
  transition: transform 140ms var(--bb-ease-pop), filter 140ms ease, box-shadow 140ms ease;
}
.bb-btn:hover { transform: translateY(-2px) scale(1.015); }
.bb-btn:active { transform: translateY(3px) scale(0.985); }
.bb-btn:hover .bb-ic--spin { animation: bbSpin 600ms var(--bb-ease-pop); }
.bb-btn:hover .bb-ic--shake { animation: bbShake 380ms ease-in-out; }
@media (prefers-reduced-motion: reduce) {
  .bb-btn, .bb-ic { animation: none !important; transition-duration: 1ms !important; }
}
```

## Testing Strategy

1. **Asset & Reference Audit (`scripts/verify-ui-kit.mjs`):**
   - Kiểm tra 100% `BbIconId`, `SkillIcon`, `keycap`, `medal` đều có mặt trong `bb-ui/manifest.json` và SVG sprite.
   - Quét toàn bộ `apps/web/src/`, `apps/web/index.html`, `apps/web/overlay.html`, `apps/web/remote.html` đảm bảo **0 tham chiếu** còn sót tới `/assets/ui/`, `/assets/icons/`, `/assets/medals/`, `/assets/keycaps/`, `kenney.css`, `kenney-surfaces.css`.
2. **Typecheck & Production Build:** `npm run typecheck` và `npm run build` đều PASS 0 lỗi.
3. **Visual & Runtime Verification (Chrome CDP — theo `AGENTS.md` >80% gate):**
   - Chụp ảnh thực tế & kiểm tra console/page errors = 0 trên cả Desktop (`1280×720`) và Mobile (`390×844`):
     1. **Title Hub** (nút PLAY NOW, menu trái, thẻ phải, bottom bar)
     2. **Play / Mode Wizard** (chọn chế độ, thể thức, tạo phòng)
     3. **Lobby & Lineup** (danh sách đội, thanh chọn thú, nút đổi skin, nút Pick Beast)
     4. **Map Vote & Augment Vote** (thẻ vote map, thẻ Lõi nâng cấp)
     5. **Shop / Inventory / Solana Market / Profile / Settings** (tabs, modal, slider, toggle, huy chương)
     6. **In-Match HUD** (bảng điểm, đồng hồ, nút Kỹ năng + hồi chiêu, thanh thể lực, phím hướng dẫn, minimap, thông báo cướp két, menu Cài đặt trong trận `#mset`, và Touch HUD trên Mobile)
     7. **End Match Screen** (huy chương, thống kê, nút chơi lại)
   - Lưu báo cáo & toàn bộ ảnh chụp trong `docs/review/ui-kit/`.

## Boundaries

- **Always:**
  - Giữ nguyên 100% ID DOM (`#btnStart`, `#hud`, `#mset`, `#msetLeave`, `#vote`, `#lineupDock`, `#clickToPlay`, v.v.) và hành vi gameplay/input để không làm hỏng logic hoặc test hiện có.
  - Mọi thành phần tương tác phải có đủ 4 trạng thái: `default`, `hover`, `active` (nhấn lún), `disabled` và `focus-visible` (accessible WCAG AA contrast).
  - Kiểm tra lại cả Desktop và Mobile (`ui-mobile`) sau mỗi nhóm màn hình.
  - Xóa sạch toàn bộ asset Kenney cũ chỉ sau khi bước audit xác nhận 0 tham chiếu còn sót.
- **Phạm vi đầy đủ 100% dự án:** Áp dụng bộ `bb-ui` cho toàn bộ game chính (`index.html`), Remote (`remote.html`), OBS Overlay (`overlay.html`) **và cả trang Editor (`editor.html` + 17 icon `ed-*`)** — đảm bảo 0 asset Kenney còn sót trong toàn bộ repo.
- **Never:**
  - Không để lẫn song song 2 bộ icon/GUI (Kenney + `bb-ui`) trong game sau khi hoàn tất.
  - Không thêm animation chạy nền nặng GPU/CPU (tránh `box-shadow` animate liên tục diện rộng; chỉ animate `transform` và `opacity` trên compositor layer).
  - Không chặn thao tác chuột/bàn phím trong trận (`#hud` luôn giữ `pointer-events: none` ngoại trừ các nút chủ đích).

## Success Criteria

1. **100% Single Asset Kit:** Toàn bộ game chỉ dùng tài nguyên trong `apps/web/public/assets/bb-ui/`; các thư mục Kenney cũ (`/assets/ui/`, `/assets/icons/`, `/assets/medals/`, `/assets/keycaps/`) và `kenney*.css` được gỡ bỏ hoàn toàn khỏi game; `node scripts/verify-ui-kit.mjs` trả về PASS (0 legacy refs).
2. **Đủ 100% icon riêng đúng ngữ nghĩa & sắc nét:** ~73 icon riêng biệt (56 game + 17 `ed-*` editor, không còn alias chắp vá), tương phản ≥ 4.5:1 trên mọi nền nút/HUD, nhận diện tức thì ở mọi kích thước `16–40px`.
3. **Cân bằng bố cục & căn tâm tuyệt đối:** Mọi cụm trung tâm (Logo, Đồng hồ trận, Mã phòng, Hint đáy) nằm đúng tâm hình học (`|centerX - viewportWidth/2| ≤ 1px`), lề 4 góc đồng đều (`24px` desktop / `14px` mobile), không tràn chữ hay lệch trục ở cả Desktop (`1280×720`, `1440×900`) và Mobile (`390×844`).
3. **Animation mượt & có chủ đích:** Toàn bộ nút chính/phụ có hover + press lún + sheen; các nhóm icon có micro-animation đặc trưng; HUD trong trận có animation phản hồi (coin pop, skill ready burst, low-stamina/alert pulse, keycap press); tắt sạch khi bật `reduceMotion`.
4. **Đầy đủ mọi màn hình & responsive:** Title, Mode Wizard, Lobby, Lineup, Map Vote, Augment Vote, Shop, Inventory, Market, Profile, Settings, In-Match HUD (Desktop + Mobile), End Screen đều đạt chuẩn thẩm mỹ & tương phản, không tràn chữ, không che mất nút, 0 lỗi console/page error.
5. **Báo cáo trực quan đạt >80% (mục tiêu 95–100%):** Đầy đủ ảnh chụp mọi màn hình + HUD lưu tại `docs/review/ui-kit/report.md` kèm kết quả `typecheck` + `build` + `verify-ui-kit.mjs`.

## Out of Scope (Deferred to V2)

- **Lottie / Rive vector skeletal UI cutscenes** (ví dụ hoạt ảnh mở rương 2D toàn màn hình phức tạp) — V1 tập trung vào bộ asset + CSS/WAAPI micro-interactions nhẹ, 60 FPS ổn định.
- **Custom UI Theme Switcher** (cho người chơi đổi skin giao diện Dark/Light/Tết) — V1 chốt 1 bộ chuẩn "Bandit Toybox" làm nền tảng token để V2 có thể mở rộng dễ dàng.
- **Trang Map/Menu Editor nội bộ (`editor.html`)** — trừ khi người dùng muốn gom luôn vào V1 (xem mục Open Questions).

## Open Questions

Không còn câu hỏi mở — tất cả các quyết định thiết kế đã chốt:
1. **Phong cách:** Style 3 — **Frosted Crystal Glass** (*Apple Arcade · Genshin-Lite*) + **Logo menu `BANDIT BEASTS` giữ hiệu ứng cũ và nâng cấp** (3D bevel sắc nét + ánh kim chéo + aura pha lê).
2. **Phạm vi:** 100% toàn bộ dự án (`index.html`, `remote.html`, `overlay.html`, **`editor.html` + 17 icon `ed-*`**), xóa sạch 100% Kenney sau khi migration hoàn tất.
3. **Animation:** Game-grade UI juice (nhấn lún biến dạng dẻo + overshoot, glint chéo, combat impact flash, radial cooldown lock-in, keycap nhấn thật, icon động theo hành động).

→ Chờ bạn xác nhận **"Duyệt"** để chuyển sang Phase 2 (`tasks/plan.md` & `tasks/todo.md`).
