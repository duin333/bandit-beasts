# Spec: `fluffy-beasts` — Lông Thú 3D (Fur Shell Shader), Tự Gen Ảnh Preview & Sân Khấu Lineup — V1

> Module ID: `fluffy-beasts` (from [capability-map.md](capability-map.md))
> Depends On: `vietnam-maps` ([SPEC-vietnam-maps.md](SPEC-vietnam-maps.md))
> Status: Draft — ready for review

## Objective

Elevate the 3D presentation of *Bandit Beasts* to match the tactile plush appeal of *Party Animals* while keeping our own Kenney UI style and 60 FPS Web/Mobile budget:

1. **Stylized Plush Fur Shader (`fur-shell.ts`):**
   - Add soft, tactile plush fur to all playable animal GLBs using lightweight **Shell Texturing** (3–5 concentric alpha-masked fur shells extruded slightly along vertex normals + soft backlit rim fuzz, preserving crisp dark eyes/noses/whiskers via luminance mask).
   - **Adaptive Quality:** Desktop High = 5 shells; Desktop Medium = 3 shells; Mobile / Low Quality = 0 extra shells (uses single-pass velvety Fresnel fuzz in fragment shader so Mobile stays locked at 60 FPS).
   - **Skin Compatibility:** Works seamlessly with all 24 `bb-skin-v3` skin shaders & 9 procedural patterns.

2. **Automated 3D Preview Thumbnail Generator (`scripts/gen-previews.mjs` + runtime fallback):**
   - Automatically renders crisp, studio-lit PNG images directly from existing **animal GLBs + Vietnam Polyfork maps + weapons/crates** (zero external AI art or hand-drawn icons):
     - **4 Mode Cards** (`apps/web/public/assets/previews/modes/<modeId>.png`): Stylized animal posing in front of a softly blurred signature Vietnam map backdrop.
     - **12 Vietnam Map Cards** (`apps/web/public/assets/maps/<mapId>.png`): Clean 16:9 elevated architectural showcase angle of each Polyfork map.
     - **Circular Animal Avatars** (`apps/web/public/assets/previews/beasts/<animalId>.png`): Close-up bust portrait with fur shader enabled for the Locker carousel, Pre-Match lineup, Profile, and Achievements.
     - **Shop Hero & Achievement Renders**: Rendered directly from existing 3D beast/skin/weapon assets.

3. **3D Pre-Match Lineup Stage (`lineup-stage.ts`):**
   - Before a match starts (10s ready countdown), display all players' 3D fluffy beasts standing side-by-side in a stylized locker-room stage (built with Polyfork locker/gym props):
     - Overhead ready checkmarks (`✓`) + player names + `YOU` marker.
     - Bottom circular beast selector (`A/D` switch beast, `W/S` switch skin/color, `Space` Ready/Unready) using 100% Kenney HUD controls.

---

## Tech Stack

- **3D Rendering:** Three.js `^0.170.0` (`ShaderMaterial` / `onBeforeCompile` shell fur + `InstancedMesh` / cloned shell pass)
- **Preview Generation:** Headless Chromium / Three.js offscreen renderer script (`scripts/gen-previews.mjs`) outputting optimized PNG/WebP into `apps/web/public/assets/`

---

## Commands

```powershell
# Typecheck web
npm run typecheck -w @bb/web

# Generate / refresh all 3D preview PNGs from current GLBs & Vietnam maps
node scripts/gen-previews.mjs

# Build production web bundle
npm --workspace=@bb/web run build
```

---

## Project Structure

```
apps/web/src/engine/
  fur-shell.ts        → NEW: Multi-shell plush fur pass + mobile single-pass velvet fuzz, skin-shader compatible
  lineup-stage.ts     → NEW: 3D Pre-Match Locker-Room Lineup scene (up to 8 beasts side-by-side + ready pose)
  scene-kit.ts        → Update: attach optional fur shells inside makeAnimal() respecting quality settings

scripts/
  gen-previews.mjs    → NEW: Auto-renders mode cards, 12 map thumbnails, and circular beast portraits from real 3D assets

apps/web/public/assets/
  previews/modes/     → Generated 4 mode card images
  previews/beasts/    → Generated circular beast portraits
  maps/               → Generated 12 Vietnam map 16:9 thumbnails
```

---

## Boundaries

- **Always:**
  - Keep eyes, nose, whiskers, and dark facial markings crisp (mask out fur extrusion where `lum < 0.055`).
  - Gate multi-shell fur by `isMobilePlatform` / quality setting to guarantee 60 FPS on Mobile.
  - Generate ALL preview images purely from existing in-repo 3D GLBs and Polyfork maps.
- **Ask first:**
  - Increasing shell count above 6 layers (fill-rate cost on integrated GPUs).
- **Never:**
  - Bake fur shells permanently into source `.glb` files (keep fur procedural so skins & quality toggles work dynamically).

---

## Success Criteria

1. Animals display soft, cute plush fur silhouette on Desktop (3–5 shells) and smooth velvet fuzz on Mobile with zero facial artifacts and full compatibility with all 24 skins.
2. `scripts/gen-previews.mjs` produces crisp, consistent previews for all 4 modes, 12 Vietnam maps, and all playable beasts from real 3D assets.
3. Pre-match 10s countdown shows all players' 3D beasts side-by-side in the locker-room lineup with live beast/skin switching and ready checkmarks.
4. `npm run typecheck` and `npm --workspace=@bb/web run build` PASS.
