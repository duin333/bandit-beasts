# Spec: `mechanics-rules` — V2

> Module id: `mechanics-rules` (see [capability-map-v2.md](capability-map-v2.md))  
> Depends on: `vietnam-maps-osm` ([SPEC-vietnam-maps-osm.md](SPEC-vietnam-maps-osm.md))  
> Evolves V1 [SPEC-core-modes.md](SPEC-core-modes.md) & [SPEC-arena-mechanics.md](SPEC-arena-mechanics.md)  
> Status: **approved** (2026-12-06)

## Objective

Audit, fix, and calibrate all **4 game modes** (`Last Stand`, `Team Score`, `Heist Rush`, `Chaos Lab`) and all **7 arena mechanics** (`tide_submerge`, `wind_gust`, `break_floor`, `ice_cycle`, `floating_boats`, `score_ball`, `escape_gate`) against the rebuilt OSM Vietnam maps so every environmental hazard, win condition, and physical interaction has genuine, unmistakable gameplay impact.

### Round formats and hazard timing

- Last Stand offers four teams of one or three teams of two. Team Score offers two teams of three or two teams of two. The room enforces each team's capacity and fills vacant seats when bots are enabled.
- Each Last Stand stun lasts at most 2 seconds. On tidal maps the round starts with 12 seconds of calm. A 4-second warning precedes the rise and repeats every 38 seconds. The map supplies its own rise, hold and retreat times.
- Last Stand drops up to three random weapons in a cluster on supported, dry ground inside the arena from round second 5, then every 18 seconds when viable ground remains. Each pickup can be collected once.
- Fansipan's two ice surfaces have an 8-second opening delay, a 3-second warning, and 9 seconds of active ice in a 23-second cycle. The game highlights the affected surfaces and displays a HUD warning. Active ice reduces traction to 14% of normal on those surfaces.
- After elimination, the camera follows a living teammate when one is available, then a living opponent. A round respawn returns camera control to the player.

### Verified Root Causes Being Fixed
1. **`tide_submerge` does not harm submerged beasts (e.g., `Last Stand` on coastal/river maps):**
   - *Current defect in `apps/server/src/game/mechanics-engine.ts` (`beforePhysics`):* When `feet.y < state.waterY`, the server only applies a mild lateral `+X` `applyImpulse` and never tracks submersion time, buoyancy/drag, or drowning elimination — so a beast standing underwater stays alive indefinitely.
   - *V2 Fix:* Track per-player `submergeSec` while `feet.y < state.waterY` (and `feet.y < def.safeY`). Apply vertical water drag + buoyancy slowdown (`tractionMul`), replicate submersion danger ratio, and trigger elimination (`drowned`) in `Last Stand` / `Chaos Lab` once submerged for `drownSec` (default `2.5s`) or when head dips below `state.waterY` (and trigger drop + respawn in `Team Score` / `Heist Rush`).
2. **`wind_gust` on `golden_bridge` feels ineffective:**
   - *Current defect in `apps/server/src/game/mechanics-engine.ts` & `match.ts`:* `beforePhysics(dt)` calls `p.body.applyImpulse(...)`, which is immediately overwritten or damped out on the very same tick by the player movement controller's horizontal `setLinvel` steering in `match.ts`.
   - *V2 Fix:* Expose `MechanicsEngine.playerEnv(p)` returning additive `windVel: [number, number]` and `tractionMul` applied directly inside `match.ts`'s movement velocity solver — full gust drift in open air, `0` wind when sheltered behind a stone pillar (`inWindShadow`), so unsheltered beasts are visibly pushed toward the bridge edge unless sprinting/holding behind cover.
3. **Mode & Mechanic Calibration across all 12 OSM Maps:**
   - Verify `ice_cycle` reduces steering traction (`tractionMul ≤ 0.35`, stopping distance `≥ 2.2×`) so ice feels genuinely slippery.
   - Verify `break_floor` (`warnSec ≥ 2.0s`), `floating_boats` (Last Stand outward drift + buoyance), `score_ball` (goal scoring & reset), and `escape_gate` (rotating gates & loot extraction) match the exact rebuilt colliders and coordinates from `vietnam-maps-osm`.
   - Calibrate Bot AI awareness for `safeY` high-ground evacuation during `tide_submerge` and pillar sheltering during `wind_gust`.

### 4-Mode Rules Audit Matrix (Item 5)

| Mode ID | Formats | Round / Timer | Win & Tie Rule | Respawn & Drowning Rule | Carried Drop & Hazards | Bot AI Priority |
|---|---|---|---|---|---|---|
| `last_stand` | `1x4` (four solo teams), `2x3` (three pairs) | 90s / round; closing ring at `50s` | Last surviving team earns **+1 Star**. First to **3 Stars** wins. Multiple surviving teams at expiry continue for up to **30s** at minimum ring size. With no sole survivor, the round awards no star. | No mid-round respawn; `tide_submerge` elimination (`drownSec`) | Drops carried weapon/loot; ring-out & hazards eliminate | Evacuate to `safeY` / pillar cover; push rivals toward edges |
| `team_score` | `3x2` (two teams of three), `2x2` (two teams of two) | 180s match; +30s **Golden Score** overtime if tied | First to the map target (5 at Mỹ Đình, 100 elsewhere) or highest score at expiry wins | **3s respawn** at safe team spawn; drowning drops objective & respawns `3s` | Carried `score_ball` drops in place on KO/drown | Contest ball/goals; pass/shoot; pause goal rush during hazards |
| `heist_rush` | `squad` (4v4), `duo` (4×2) | **3 rounds × 90s** | Highest cumulative extracted loot score wins. A tie adds one **90s** round with fresh loot and gate cycles. A tie after that round ends in a draw. | **3s respawn**; drowning **drops carried treasure in place & respawns `3s`** | Carried small loot (`+5..+15`) & chests (`+40`) drop on KO/drown | Smash crates/stalls; extract via active `escape_gate` |
| `chaos_lab` | `duo` (4×2) | **3 elimination rounds × 90s** + 1–2 Mutators | Lowest-scoring team eliminated after R1 & R2 (`4→3→2→Champion`); tie resolved by survival/score | Round-locked elimination on KO/`tide_submerge` drown (`drownSec`) | Drops carried loot/props on elimination; mutators stack cleanly | Adapt movement to mutators (`low_gravity`, `slippery_floor`, etc.) |

### 7-Mechanic × 12-Map Audit Matrix (Item 5)

| Map ID | Active Mechanics | Calibration & Pass Invariant |
|---|---|---|
| `cam_ranh_sub` | `tide_submerge` (`cam_tide`) | `peakY >= lowDeckY + beastHeadHeight + 0.35m`, `holdSec >= drownSec + 2.0s`; safe high drydock deck (`≥ safeY`) |
| `ha_long_bay` | `break_floor` (`bay_bridge`) | `warnSec ≥ 2.0s` visual shake/crack before collider drops; bridge gap spans walkable between karst platforms |
| `golden_bridge` | `wind_gust` (`bridge_gust`) | Open-lane displacement `≥ 6m`; stone pillars (`cover: true`) shelter `< 0.5m`; synced with wind streaks/cloth/leaves |
| `fansipan_peak` | `ice_cycle` (`peak_ice`) | `tractionMul ≤ 0.35`, stopping distance `≥ 2.2×`; frost shader roughness & snow squall synced to active phase |
| `cai_rang_market` | `floating_boats` (`market_boats`) | Sinusoidal `bobAmp` & Last Stand outward drift (`driftOutPerSec`) match Rapier kinematic boat colliders |
| `hoi_an_lantern` | `tide_submerge` (`hoai_flood`), `escape_gate` (`boat_gate`) | Flood `peakY` & `holdSec` drown below `safeY`; carry ramps & Bến Tây/Đông `escape_gate` collider parity |
| `my_dinh_arena` | `score_ball` | Ball goal triggers, net bounce colliders, and quick reset at center spot (`Team Score`) |
| `hanoi_station` | `score_ball`, `escape_gate` | Coal cargo ball / rotating platform escape gates aligned with track platform colliders |
| `ben_thanh_hall` | `escape_gate`, `score_ball` | 4 cardinal arched gate extraction zones + center stall lane clearance for carriers |
| `hue_citadel` | `score_ball`, `escape_gate` | Courtyard goal/ball physics + Ngọ Môn gate extraction aligned to moat bridge colliders |
| `landmark_81` | `break_floor`, `escape_gate`, `score_ball` | Glass sky-deck fracture warning (`≥ 2.0s`) drops panel cleanly without trapping; elevator `escape_gate` & rooftop ball |
| `ben_tre_factory` | `score_ball`, `escape_gate` | Candy ball goals + 2-tier conveyor belt carry velocity + river pier `escape_gate` |

---

## Tech Stack

- **Authoritative Server Simulation:** Node.js + TypeScript + `@dimforge/rapier3d-compat` (`apps/server`).
- **Shared Contracts & Wire Codec:** `@bb/shared` (`packages/shared/src/mechanics.ts`, mode state & binary/JSON snapshot encoders).
- **Client HUD & Hazard Cues:** `@bb/web` (`apps/web/src/ui/` — drowning breath/danger ring, wind-gust directional warning, mode score/phase HUD).

---

## Commands

```powershell
# Typecheck server + web + shared
npm run typecheck

# Run existing mode, codec, and mechanic test suites
cd apps/server; node --import tsx test/arena-mechanics.test.ts
cd apps/server; node --import tsx test/modes.test.ts
cd apps/server; node --import tsx test/modes-codec.test.ts
cd apps/server; node --import tsx test/vietnam-maps.test.ts

# Run new lethality & physics calibration suite (added in this module)
cd apps/server; node --import tsx test/mechanics-lethality.test.ts
```

---

## Project Structure

```text
packages/shared/src/
  mechanics.ts                   # MechanicDefs (drownSec, windSpeed), MechanicSnapshot, binary/JSON codec
apps/server/src/game/
  mechanics-engine.ts            # playerEnv(p), submergeSec tracking, drowning trigger, 7 mechanics runtime
  match.ts                       # Movement steering solver consuming MechanicForces (windVel, tractionMul, water drag)
  modes/mode-engine.ts           # Canonical 4-mode scoring, round reset, tie-break & elimination rules
  mechanics/score-ball.ts        # Ball physics, carry/throw, goal scoring & reset
apps/server/test/
  arena-mechanics.test.ts        # Existing mechanic schedule & phase tests
  modes.test.ts                  # Existing 4-mode rules & tie tests
  modes-codec.test.ts            # Existing binary/JSON codec tests
  mechanics-lethality.test.ts    # New physics-level drowning, wind displacement, and ice slip tests
```

---

## Code Style & Interface Contract

`MechanicsEngine` exposes a pure per-player environment state consumed directly inside `match.ts`'s movement velocity step instead of fighting `setLinvel` with isolated impulses:

```ts
export interface MechanicForces {
  windVel: [number, number];   // Additive XZ wind velocity (m/s); [0, 0] when sheltered inWindShadow
  tractionMul: number;         // 1.0 normal, ~0.32 on active ice_cycle, ~0.55 when wading in water
  submerged: boolean;          // true while active tide_submerge waterY > feet.y && feet.y < safeY
  submergeRatio: number;       // 0..1 progress toward drowning elimination (submergeSec / drownSec)
}
```

- **Steering Integration (`match.ts`):** Horizontal target velocity combines `steerVel` + `env.windVel` with acceleration/deceleration scaled by `env.tractionMul`, ensuring wind gusts and ice never get silently wiped by `setLinvel`.
- **Water Sync, HUD Cues, Wire Codec & Replay Compat (Item 6):**
  - **Authoritative `waterY` Sync:** `MechanicSnapshot` (`kind: 'tide_submerge'`) broadcasts `waterY`; client `WaterTSL` and physics height remain locked within `≤ 0.05m` (interpolated smoothly at 60 Hz).
  - **Client HUD & Wind Visual Cues (Items 6–7):** Player snapshots carry `submergeRatio` (`0..1`), driving a Kenney-styled underwater breath/danger ring + countdown warning on the HUD, plus localized 5-language (`vi/en/zh/ja/ko`) `"water rising"` / `"wind gust"` banners. On `golden_bridge`, `wind_gust` drives directional wind streaks, fluttering banners/cloth, and blowing leaves matching `dir`/`force`, leaving visible calm pockets behind `cover: true` stone pillars.
  - **Wire Codec & Replay Compatibility:** `packages/shared/src/codec.ts` and `mechanics-codec.ts` encode `submergeRatio` as an optional `uint8` (`0..255` quantized, guarded by bitflag) in both binary and JSON snapshot codecs; saved historical replays lacking the bitflag decode cleanly with `submergeRatio = 0`.
- **Idempotency & Reset:** Calling `MechanicsEngine.reset(round)` clears all per-player `submergeSec` timers, restores broken floor colliders, and resets balls/gates cleanly for the next round.

---

## Testing Strategy

1. **New Lethality & Physics Calibration Suite (`mechanics-lethality.test.ts`):**
   - **Submerge / Drowning (`tide_submerge`):** Place one beast below `safeY` and one above `safeY` during active peak tide; verify the submerged beast accumulates `submergeRatio → 1` and is eliminated within `drownSec + 0.5s` in `Last Stand`, while the sheltered high-ground beast survives.
   - **Wind Gust (`wind_gust` on `golden_bridge`):** Spawn an unsheltered beast in the open lane and a sheltered beast behind a pillar (`inWindShadow`); run active wind ticks and assert the unsheltered beast is displaced `≥ 6m` (or knocked off-bridge) while the sheltered beast drifts `< 0.5m`.
   - **Ice Slippery Steering (`ice_cycle`):** Compare stopping distance when releasing movement input during `ice_cycle` active vs idle; assert `≥ 2.2×` slide distance.
2. **Existing Regressions:** `arena-mechanics.test.ts`, `modes.test.ts`, `modes-codec.test.ts`, `vietnam-maps.test.ts`, and `npm run typecheck` must all pass with exit code `0`.

---

## Boundaries

- **Always:**
  - Keep physics and elimination rules 100% authoritative on `apps/server` (client only renders HUD/VFX from snapshots).
  - Keep binary and JSON snapshot codecs synchronized when adding any optional HUD field (such as drowning danger indicator).
  - Calibrate Bot AI so bots recognize hazards and seek high ground (`safeY`) or wind pillars during `warning` phases.
- **Ask first:**
  - Changing match round targets (e.g., 3 stars in Last Stand, 5 goals in Team Score) as part of hazard tuning. Current room sizes are defined below.
  - Breaking wire compatibility for existing saved replays.
- **Never:**
  - Leave environmental hazards as purely cosmetic effects without real physics/rule consequences.
  - Hardcode map-specific `if (mapId === ...)` hacks inside `match.ts` when `MechanicDef` fields can express the rule generically.

---

## Success Criteria

1. In `Last Stand` and `Chaos Lab`, standing underwater below `safeY` during `tide_submerge` active phase visibly slows, warns via HUD breath/danger ring, eliminates the player after `drownSec` (no infinite underwater survival), and stays synced within `≤ 0.05m` of rendered `waterY` (while `Heist Rush` & `Team Score` drop carried treasure/ball in place and respawn after `3s`).
2. On `golden_bridge`, active `wind_gust` pushes unsheltered players strongly toward the edge (`≥ 6m` open displacement), while standing behind a stone pillar (`inWindShadow`) blocks the wind (`< 0.5m` drift), matched by directional wind streaks, cloth/banner flutter, and blowing leaves.
3. All 4 game modes (`Last Stand`, `Team Score`, `Heist Rush`, `Chaos Lab`) and all 7 mechanics pass both existing tests and `mechanics-lethality.test.ts` across the rebuilt 12 OSM Vietnam maps, with backward-compatible wire/replay decoding.
4. `npm run typecheck` and all server test suites exit with code `0`.

---

## Out of Scope (Deferred)

- **Map geometry / OSM layout rebuild** → Owned by Module 1 ([SPEC-vietnam-maps-osm.md](SPEC-vietnam-maps-osm.md)).
- **R3F + WebGPU + TSL water caustics, refraction, sky/clouds/weather, and post-processing visuals** → Covered in Module 3 (`spec/SPEC-render-tsl.md`).

---

## Resolved Decisions

1. **Drowning Rule (`Last Stand` / `Chaos Lab` vs `Heist Rush` / `Team Score`):**
   - In **`Last Stand` & `Chaos Lab`:** hitting `drownSec` eliminates the player for the rest of the round (ring-out).
   - In **`Heist Rush` & `Team Score`:** hitting `drownSec` **drops carried treasure/ball on the spot and respawns the player after `3s`** at a safe team spawn.
2. **Deep-Water Countdown & Beast-Height Tide Calibration:**
   - Use countdown (`2.5s` normal submersion, `2×` faster `~1.25s` when head is fully submerged `> 1.0m` below `waterY`).
   - **Hard Map Calibration Invariant:** For every map with `tide_submerge`, `peakY` **must** exceed the playable low-deck elevation + full beast standing head height (`peakY >= lowDeckY + beastHeadHeight + 0.35m`), and `holdSec` **must** exceed drowning duration (`holdSec >= drownSec + 2.0s`) so the tide always rises past beast heads and holds long enough to drown unsheltered players (never receding halfway).
## Chế độ Cổ điển và luồng vào trận

- Cổ điển là chế độ thứ năm, hỗ trợ 4v4 và bốn đội hai người. Người chơi mang rương về vòng bán của đội, cướp kho báu ở két địch và thắng theo số rương bán hoặc kết quả khi hết giờ theo luật cũ.
- Cổ điển dùng 11 đấu trường trong `LEGACY_MAP_IDS`. Bốn chế độ theo vòng dùng các đấu trường Việt Nam có cơ chế tương ứng. Server áp dụng quy tắc này khi tạo, tìm, vào có bộ lọc và đổi cài đặt phòng.
- Phòng theo chế độ đi qua chọn thú, bỏ phiếu bản đồ và vào trận. Người vào phòng trong lúc bỏ phiếu nhận trạng thái phiếu hiện tại. Tải lại giữa trận khôi phục chế độ, map và trạng thái trận. Trận kế tiếp giữ chế độ, đội hình và danh sách map.
- Cài đặt thời lượng áp dụng cho Cổ điển. Các chế độ theo vòng dùng đồng hồ theo luật của chế độ.
