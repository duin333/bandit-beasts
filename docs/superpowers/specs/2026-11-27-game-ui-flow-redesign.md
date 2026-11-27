# Bandit Beasts — Game UI/UX Flow Redesign Spec

**Date:** 2026-11-27  
**Path:** Architectural (Option A — Party Animals / Fall Guys Game Hub + DB-Ready Profile)

## 1. Goals & Constraints
- **Zero-friction FTUE:** New players immediately see their 3D beast showcase and a clear primary **`CHƠI NGAY`** CTA (≤ 2 clicks to enter a match).
- **Zero Dropdowns:** Eliminate 100% of native `<select>` and `<details>` elements across all game screens (`ui.ts`, `spectator.ts`, `replay.ts`, `custommap-ui.ts`), replacing them with Kenney game-native controls: Steppers (`◀ Value ▶`), Segmented Pill Bars, Icon Toolbars, and Visual Card Modals.
- **Asset Fidelity:** Use Kenney packs from `apps/web/assets-src/` (`kenney_ui-pack.zip`, `kenney_game-icons.zip`, `kenney_game-icons-expansion.zip`, `kenney_input-prompts_1.5.zip`, `kenney_medals.zip`, `kenney_emotes-pack.zip`).
- **DB-Ready Profile & Account:** Add a dedicated `#profileScr` screen (Overview + Stats/Badges, Beast Locker, Account & Wallet) backed by an `AuthService` adapter (`apps/web/src/auth.ts`) ready for future DB authentication without UI rework.
- **Responsive Without Layout Breakage:** Fixed-frame flex modals (`max-height: min(92dvh, 780px)`), scrollable bodies (`min-height: 0; overflow-y: auto`), safe-area support, and 2-column Lobby that gracefully stacks on small/mobile screens. Preserve all HUD element IDs for `layout.ts`.

## 2. Screen Architecture
- **Home Hub (`#title`):**
  - Top-left: Profile Pill (Beast Avatar + Name + Guest/Account tag + Wins + quick switch).
  - Top-right: Utility Icon Bar (`Cửa hàng`, `Thử thách`, `Hướng dẫn`, `Cài đặt`, `Ngôn ngữ`).
  - Center: Unobstructed 3D showcase + compact Logo.
  - Bottom-right: Action Dock — Giant Primary `CHƠI NGAY` + Secondary actions (`Phòng chơi`, `Luyện tập`, `Xem trận`).
- **Rooms Hub (`#find`):** Unified room screen with 3 clear tabs: `Phòng mở (Public/LAN)` | `Tạo phòng` | `Nhập mã`.
- **Lobby (`#lobby`):** Clean 2-column layout (Left: Teams + Chat; Right: Visual Map Card + Mode toggle + Quick actions for Beast Locker Modal, Map Picker Modal, and Host Room Settings Modal).
- **Profile & Account (`#profileScr`):** 3 tabs (`Tổng quan`, `Tủ Thú`, `Tài khoản & Ví`) with Guest status, Login/Register modal UI wired to `AuthService`, and Solana Devnet wallet controls.
- **Settings (`#settings` / `#mset`):** All graphics/display selects converted to Kenney Steppers (`◀ Value ▶`).
- **In-Match / Replay / Spectator / Custom Map:** Speed pills for Replay, event pills for Spectator donate, block-kind icon pills for Custom Map editor.
