# Spec: `mode-map-ui` — Giao Diện Chọn Chế Độ, Chọn Map Pool & HUD Điểm Số (Kenney UI + 5 Ngôn Ngữ) — V1

> Module ID: `mode-map-ui` (from [capability-map.md](capability-map.md))
> Depends On: `core-modes` ([SPEC-core-modes.md](SPEC-core-modes.md)), `vietnam-maps` ([SPEC-vietnam-maps.md](SPEC-vietnam-maps.md)), `fluffy-beasts` ([SPEC-fluffy-beasts.md](SPEC-fluffy-beasts.md))
> Status: Approved — updated with 10-screenshot layout architecture (2026-11-30)

## Objective

Redesign the **layout & information architecture** of the game's menus, overlays, and in-match HUD — inspired by *Party Animals*' clean spatial organization while keeping **100% of our existing Kenney GUI + HUD + Icons visual style** (layout & placement only, NOT copying Party Animals' yellow flat theme):

1. **Persistent Global Bottom Bar (Menu Shell):**
   - Left cluster: `Shop` button (with notification dot) · `Coins` pill · `SOL / Keys` pill.
   - Right cluster: Player circular avatar + Name + Level/XP bar · Audio/Mic toggle · Friends/Online counter pill.
   - Stays cleanly anchored at the bottom across Home, Mode/Map Picker, Profile, Locker, and Shop.

2. **Play Flow — Step 1 (`Select Mode`) → Step 2 (`Select Map Pool`):**
   - Clicking **Play** from Home opens **Step 1 — Select Mode** directly: centered Kenney modal with **4 tall visual cards** (auto-generated beast+map backdrop from `fluffy-beasts`, bold title, 2–4 word pill tag, format toggle `4×2` / `8 FFA` where applicable, `.bb-tip` tooltip for full rules).
   - **Step 2 — Select Map Pool:** Header (`← Select Mode` · `X / 6 Maps` · `All` · `None`), clean **3×2 grid** of the 6 compatible Vietnam maps (16:9 auto-generated Polyfork thumbnails + name + short mechanic badge + green Kenney selection border), footer (`Cancel` · `Find Lobby` · `Create`).

3. **3-Tab Profile Modal (`PROFILE | ACHIEVEMENTS | ALBUM`):**
   - Top segmented Kenney tab bar + close button.
   - **`PROFILE`:** Player banner (circular avatar, name, masked ID, online status, `Emotes >` shortcut), Level & XP progress bar + `Reward` button, and 3 pinned showcase achievements.
   - **`ACHIEVEMENTS`:** Total score header + `Filter` / `Sort` Kenney buttons + clean horizontal rows (rendered icon, title, short condition, reward icon & progress `%`).
   - **`ALBUM`:** Clean screenshot/moment grid with friendly empty state.

4. **Center-Stage Locker / Beast Selector (`LOCKER`):**
   - Full-screen 3D stage with the fluffy beast standing **dead-center** (manual 360° drag rotation, no idle bounce).
   - Right floating info column: Beast Name + Role/Passive + `Change Skin` + `Favorite/Pin` Kenney buttons.
   - Bottom horizontal **circular avatar carousel** (auto-generated beast portraits with active gold/green Kenney ring & favorite badge).

5. **Shop Showcase Layout:**
   - Left tilted/framed Kenney showcase board with top tabs (`Featured | Skins | Effects | Emotes | Frames`) — hero featured cards on top + clean grid below; right side shows the 3D beast / prop preview cleanly without overlap.

6. **Pre-Match 3D Lineup HUD & In-Match Score HUD:**
   - **Pre-Match Lineup:** Top countdown badge (`10`), overhead `✓` ready indicators, bottom circular beast carousel, footer bar (`A/D Change Hero` · `Ready / Unready` · `W/S Change Skin`).
   - **In-Match HUD (driven purely by `Snapshot.modeState` & `Snapshot.mechanics`):**
     - `last_stand`: Crisp team/player **Star pips (`★ ★ ☆` / 3)** + alive count + toxic-fog timer.
     - `team_score`: Vibrant Kenney team score cards (`.score` with `background: var(--c)`) showing `Score / Target` + Golden-Score Overtime banner.
     - `heist_rush`: Round pill (`1/3`) + team loot score + **Escape Gate Open/Closing** beacon timer.
     - `chaos_lab`: Round pill (`1/3`) + team standings with elimination marker + active **Mutator pills** (Kenney icon + short name + `.bb-tip` tooltip).
   - **Mechanic Telegraphs:** Clean top-center Kenney alert pill (`Wave Incoming!`, `Wind Gust!`, `Escape Gate Open!`, `Floor Freezing!`).

---

## Tech Stack

- **UI Layer:** Vanilla TypeScript + Tailwind CSS v4 (`apps/web/src/ui/`, `apps/web/src/styles/`)
- **Visual Assets:** **100% existing Kenney GUI + HUD + Icons** (`apps/web/public/assets/ui/`)
- **Localization:** 5-language dictionary (`apps/web/src/i18n/i18n-dict.ts`: `vi`, `en`, `zh`, `ja`, `ko`)

---

## Commands

```powershell
# Typecheck web + server
npm run typecheck

# Verify 5-language i18n coverage (0 missing entries across vi/en/zh/ja/ko)
node --experimental-strip-types --test apps/server/test/i18n-coverage.test.ts

# Build production web bundle
npm --workspace=@bb/web run build
```

---

## Project Structure

```
apps/web/src/ui/screens/
  PlayWizard.ts       → Update: 2-step flow (Select Mode 4-card grid → Select Map Pool 3×2 grid with All/None/Find Lobby/Create)
  LobbyScreen.ts      → Update: display gameMode, team format (4v4/4×2/8 FFA), mapPool badge, host mode switcher

apps/web/src/ui/
  ui.ts               → Update: render score-driven HUD from Snapshot.modeState (stars, score/target, round, mutators, escape gate, mechanic alerts)

apps/web/src/styles/
  screens.css         → Update: 4-card mode picker & 3×2 map pool grid using Kenney borders, uniform button heights, zero scrollbars
  hud.css             → Update: star pips, mutator pills, mechanic warning banner (preserving vibrant Kenney team colors)

apps/web/src/i18n/
  i18n-dict.ts        → Update: add all 5-language translations (vi/en/zh/ja/ko) for 4 modes, 12 Vietnam map names/tags, 6 mutators, and HUD alerts
```

---

## Code Style & UI Asset Rules (Strict)

```ts
// Example: Mode-driven HUD score card using existing Kenney icon helper & vibrant team colors
const stars = (n: number, max: number) =>
  Array.from({ length: max }, (_, i) => icon(i < n ? "star" : "starOff", 14)).join("");
```

- **100% Kenney Pack:** Every panel, button, border, and icon MUST use existing Kenney assets (`panel.png`, `input.png`, `frame-blue.png`, `frame-green.png`, `icon(...)` from `ui/icons.ts`).
- **Clean Layout:** Zero `<select>` dropdowns, zero cramped scrollbars on Mode/Map pickers (4 mode cards fit cleanly in 1 row/2×2; 6 map cards fit cleanly in 3×2 without scrolling!).
- **Concise Copy + Tooltips:** Short 2–4 word titles/badges; any longer explanation goes inside `.bb-tip` Kenney info tooltips.
- **Vibrant Kenney Team Colors:** Keep `.tc` and `.score` at crisp `background: var(--c)` (never washed-out pastel or muddy dark `color-mix`).

---

## Testing Strategy

- **5-Language i18n Audit:** Run `i18n-coverage.test.ts` + verify zero missing `en | zh | ja | ko` columns in `i18n-dict.ts`.
- **Desktop & Mobile Responsive Check:** Verify Mode Picker (4 cards) & Map Pool Picker (3×2 grid) fit cleanly without overflow or overlapping buttons on `1280×720` Desktop and `844×390` landscape Mobile.
- **Build Verification:** `npm run typecheck` + `npm --workspace=@bb/web run build` must pass cleanly.

---

## Boundaries

- **Always:**
  - Use existing Kenney GUI + HUD + Icons exclusively.
  - Sync all new UI strings across all 5 languages (`vi`, `en`, `zh`, `ja`, `ko`).
  - Keep HUD strictly read-only from `Snapshot.modeState` & `Snapshot.mechanics`.
- **Ask first:**
  - Adding any new PNG/SVG UI asset outside the existing Kenney pack.
- **Never:**
  - Introduce dropdowns, cramped scrollbars, overlapping HUD buttons (e.g. Streamer Studio over Minimap), or raw unstyled dark boxes.

---

## Success Criteria

1. Play Wizard presents a clean 2-step flow: **Select Mode (4 cards)** → **Select Map Pool (6 cards in 3×2 grid + All / None / Find Lobby / Create)** with zero scrollbars and 100% Kenney styling.
2. Lobby displays the active mode, team format (`4v4` / `4×2` / `8 FFA`), and selected map pool cleanly.
3. In-match HUD renders mode-appropriate scoring (Stars for `last_stand`, Score/Target + Overtime for `team_score`, Round + Escape Gate timer for `heist_rush`, Round + Mutators + Elimination warning for `chaos_lab`) and mechanic alerts cleanly.
4. All new mode, map, mutator, and HUD strings exist in all 5 languages (`vi - en - zh - ja - ko`) with `i18n-coverage.test.ts`, `npm run typecheck`, and `npm --workspace=@bb/web run build` all PASS.

---

## Out of Scope (Deferred to V2)

- **Animated Video/3D WebGL Hover Previews on Map Cards:** Static 16:9 PNG thumbnails in V1 for instant load & 60 FPS mobile performance; animated hover previews deferred to V2.
- **Custom Mutator Toggle UI (What If? Sliders):** Deferred to V2 alongside `core-modes` V2 custom rulesets.

---

## Resolved Decisions (2026-11-30)

1. **Direct Play Flow:** Clicking **Play** from Home opens **Select Mode (4 visual cards)** → **Select Map Pool (3×2 grid of 6 maps)** → **Find Lobby / Create**.
2. **Layout Architecture (Style Preserved):** Adopt the clean layout & spatial organization from the 10 reference screens (Persistent Bottom Bar, 3-Tab Profile/Achievements/Album, Center-Stage Locker with circular bottom carousel, Shop Showcase, Pre-Match 3D Lineup) rendered strictly with our existing **Kenney GUI + HUD + Icons** style.
3. **Auto-Generated Previews:** All Mode, Map, Beast, and Shop preview images are rendered automatically from existing 3D assets (defined in `SPEC-fluffy-beasts.md`).
4. **Planning Handoff:** User will drive/customize the implementation plan next.
