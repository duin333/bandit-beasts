# SPEC — ZoozDays Profile UI (2-Column Gamer Passport)

> **Status:** Approved & In Implementation  
> **Design System:** `bb-ui` Frosted Crystal Glass (`bb-tokens.css`, `bb-surfaces.css`, `bb-motion.css`, `sm` `10px` button rounding, 95 SVG icons, 9 SVG rank medals).

## 1. Design Goal
Replace the legacy single-column web-form profile (`.prof-clean-stack`) with an authentic **Game Player Passport** inspired by *Party Animals × Brawl Stars × Genshin Impact*:
- **Live 3D Beast Stage (Left 40%):** Equipped beast with live Skin, cosmetic VFX (`loadout.fxSlots`), and 360° drag-to-rotate on the left side of the screen.
- **Player Passport Card (Bottom-Left):** Compact Frosted Crystal identity card with circular avatar + upload trigger, player name + modal rename button (`✎`), dynamic **Rank Medal** (`bb-ui/medals/medal1..9.svg` scaled by level/wins), active title pill, copyable ID, glowing Level/EXP bar, and quick `Tủ thú` / `Đổi skin` CTAs.
- **Frosted Crystal Data Panel (Right 60%):** Clean 5-tab panel (`Hồ sơ`, `Tủ thú`, `Thành tựu`, `Lịch sử`, `Tài khoản`) with equal `24px` outer safe insets and zero vertical clutter on Overview.

## 2. Tab Breakdown
1. **Hồ sơ (`overview`):**
   - 4 Career Stat Tiles (`Chiến thắng`, `Tỉ lệ thắng %` with mini ring, `Kho báu`, `Trận đấu`).
   - 3-Slot Interactive **Showcase Shelf** (click slot to assign/swap unlocked titles directly via compact popover/picker, replacing the legacy stepper dropdown).
   - Compact **Titles Strip** (unlocked + locked progress).
   - **Recent 5-Match Form Strip** (`W/L` badges with beast icons + quick jump to History).
2. **Tủ thú (`beast`):** 1:1 chibi beast cards with `Tất cả / Yêu thích / Đã mở` filter pills; clicking updates the live 3D beast on the left immediately.
3. **Thành tựu (`achievements`):** Crystal filter bar + mission cards with gold `Nhận thưởng` CTA + Beast Album collection.
4. **Lịch sử (`history`):** Win-rate donut + 10-match EXP bar chart + rich match cards + NFT champion badges.
5. **Tài khoản (`account`):** 2 balanced side-by-side crystal cards (ZoozDays Account & Solana Devnet Wallet).

## 3. Acceptance Criteria
- 3D beast stands unobstructed on the left 40% stage on all Profile tabs; dragging rotates 360°.
- Right panel fits cleanly inside `1280×720` and mobile landscape `844×390` with zero clipped buttons or overlapping elements.
- `npm run typecheck`, `npm run build`, `node scripts/verify-ui-kit.mjs`, and live headless Chromium captures PASS with 0 page/console errors.
