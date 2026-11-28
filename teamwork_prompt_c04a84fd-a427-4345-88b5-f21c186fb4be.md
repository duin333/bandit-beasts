Execute Track A of the Bandit Beasts plan (`spec/SPEC-polyfork-maps.md`, `tasks/plan.md`, and `tasks/todo.md`): build the local Polyfork 3D asset loader and exact `.glb` AABB measurement pipeline, upgrade map helpers and night lighting, rebuild the 11 maps with Polyfork kits and exact 1:1 colliders (pausing at Checkpoint A2 after the first 4 maps for direct user inspection before continuing to the remaining 7 maps), update map thumbnails for all 11 maps, and complete the full 11-map collision audit and cleanup.

Working directory: d:\Project_A\bandit-beasts
Integrity mode: development

Reference material:
- `spec/SPEC-polyfork-maps.md` (11-map to Polyfork kit mapping, boundaries, success criteria)
- `tasks/plan.md` (architecture decisions and Track A overview)
- `tasks/todo.md` (Tasks A1.1, A1.2, A2.1, A2.2, A3.1, A3.2, A4.1, A4.2 and Checkpoints A1–A4)
- Polyfork MCP server (`polyfork_polyfork`: `get_kit`, `search_assets`, `get_asset`, `list_kits`, `get_terrain`, `preview_scene`)

## Requirements

### R1. Polyfork Local Asset Loader & Exact AABB Measurement Pipeline (Task A1.1)
Download needed `.glb` assets locally from `polyfork_polyfork` into `apps/web/public/assets/polyfork/<kit>/` (no runtime external URL loading). Extend `apps/web/src/engine/assets.ts` (`loadMapModels`) to load `pf/<kit>/<asset>` from `/assets/polyfork/<kit>/<asset>.glb`, and create `scripts/measure-polyfork.mjs` to measure real `[w, h, d]` bounding boxes of all Polyfork `.glb` files, generate `packages/shared/src/polyfork-bounds.ts`, and fail with a clear error if any map references a missing `pf/...` asset.

### R2. Exact-Collider Map Helpers & Night/Lighting Support (Task A1.2)
Update `packages/shared/src/mapkit.ts` with `pfSolid` and `pfDecor` helpers backed by `polyfork-bounds.ts` (handling `ry` rotations in multiples of `π/2`, with `pfDecor` never generating hidden colliders). Update `apps/web/src/engine/scene.ts` for Polyfork-friendly lighting (without dulling exposure) and `has_night` emissive illumination when `night: true`.

### R3. Rebuild Maps with Polyfork Kits & Checkpoint A2 Gate (Tasks A2.1, A2.2, A3.1, A3.2, A4.1)
Rebuild the maps in `packages/shared/src/maps/*.ts` using the Polyfork kits specified in `spec/SPEC-polyfork-maps.md`, preserving 4-corner symmetry (4v4 & Duo 4×2), existing map `half` dimensions, and each map's signature mechanics (gravity/launchers on `moon_base`, islands/lever bridges/wind pipes on `sky_bank`, conveyors on `factory`, railway lines/crossings on `rail_yard`, foam cover layout on `foam_range`, A* winding sweepers), without distorting asset scales.
- **Checkpoint A2 Pause:** Complete Tasks A1.1, A1.2, A2.1 (`moon_base`, `sky_bank`), and A2.2 (`harbor_sunset`, `pirate_isle`) first, pass Checkpoint A2 checks, and pause at Checkpoint A2 so the user can directly inspect those 4 maps before proceeding to the remaining 7 maps (Tasks A3.1, A3.2, A4.1, A4.2).

### R4. Map Thumbnails, 11-Map Audit, Cleanup & Progress Tracking (Task A4.2)
Regenerate/update map thumbnails for the rebuilt maps (all 11 maps across Track A). Run automated verification across all rebuilt maps (no legacy broken prop refs, all colliders matching `polyfork-bounds.ts`, valid A* sweeper paths across seeds, draw calls `<= 180` via `mergeStatic`), clean up redundant legacy collider patches in `packages/shared/src/maps/colliders.ts`, and update checkboxes in `tasks/todo.md` as each task and checkpoint completes.

### R5. Workspace & Git Constraints
Keep `skills/` untracked, do not commit or push changes unless asked, and chain Windows PowerShell 5.1 commands with `; if ($LASTEXITCODE -eq 0) { ... }` (never `&&`). (WSL Rust/Solana/Anchor setup is for future Track B2 and out of scope for Track A.)

## Acceptance Criteria

### Foundation & Pipeline (Tasks A1.1–A1.2)
- [ ] `loadMapModels` loads `pf/<kit>/<asset>` assets from `/assets/polyfork/<kit>/<asset>.glb` with 0 missing-model fallback red boxes.
- [ ] `node scripts/measure-polyfork.mjs` scans all `.glb` files in `apps/web/public/assets/polyfork/`, generates `packages/shared/src/polyfork-bounds.ts`, and fails clearly on missing `pf/...` references.
- [ ] `pfSolid` generates colliders matching 3D visuals within `< 0.15m` (including `π/2` rotations); `pfDecor` generates no hidden colliders; `night: true` activates `has_night` emissive lighting cleanly.

### Checkpoint A2 Gate (Tasks A2.1–A2.2)
- [ ] `moon_base`, `sky_bank`, `harbor_sunset`, and `pirate_isle` are rebuilt with 100% local Polyfork assets, 0 floating models, 0 invisible walls, preserved 4-corner symmetry and signature mechanics, and valid A* sweeper navigation.
- [ ] `node scripts/measure-polyfork.mjs`, `npm run typecheck`, `npm --workspace=@bb/web run build`, and `npm test` pass cleanly at Checkpoint A2, `tasks/todo.md` checkboxes up through Checkpoint A2 are updated, and execution pauses at Checkpoint A2 to present those 4 maps for user inspection before starting Tasks A3.1–A4.2.

### Full Track A Completion (Tasks A3.1–A4.2, upon resuming past Checkpoint A2)
- [ ] All 11/11 maps use local Polyfork assets with 0 missing-model fallback red boxes, 0 floating models, colliders within `< 0.15m`, valid A* sweeper paths across seeds, and per-map draw calls `<= 180`.
- [ ] Map thumbnails are updated for all 11 maps, redundant patches in `packages/shared/src/maps/colliders.ts` are cleaned up, and `tasks/todo.md` checkboxes for all Track A tasks and checkpoints are updated.
- [ ] `node scripts/measure-polyfork.mjs`, `npm run typecheck`, `npm --workspace=@bb/web run build`, and `npm test` pass cleanly.