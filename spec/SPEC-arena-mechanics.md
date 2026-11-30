# Spec: `arena-mechanics` — Hệ Thống Cơ Chế Map Tương Tác & Đấu Trường Kín — V1

> Module ID: `arena-mechanics` (from [capability-map.md](capability-map.md))
> Depends On: `core-modes` ([SPEC-core-modes.md](SPEC-core-modes.md))
> Status: Approved (2026-11-30)

## Objective

Extend `MapDef` and the authoritative simulation (`apps/server` + `apps/web`) with **7 reusable, composable interactive arena mechanics** and **enclosed-arena camera/lighting support** so every one of the 12 Vietnam Landmark maps has a signature *Party Animals*–style gameplay hook without duplicating one-off map code.

All scoring/elimination outcomes flow cleanly into `IModeEngine.onObjectiveEvent(...)` defined in `core-modes`.

---

## Tech Stack

- **Shared Schema & Deterministic Helpers:** TypeScript (`packages/shared/src/mapkit.ts`, `packages/shared/src/mechanics.ts`)
- **Authoritative Runtime:** Node.js 60 Hz tick (`apps/server/src/game/mechanics/`)
- **Client Rendering & Camera:** Three.js `^0.170.0` (`apps/web/src/engine/mechanics-visuals.ts`, `apps/web/src/engine/scene.ts`)

---

## Commands

```powershell
# Typecheck server + web
npm run typecheck

# Run arena mechanics unit tests
node --experimental-strip-types --test apps/server/test/arena-mechanics.test.ts
node --experimental-strip-types --test apps/server/test/run-all.mjs

# Build web client
npm --workspace=@bb/web run build
```

---

## Project Structure

```
packages/shared/src/
  mechanics.ts        → NEW: ArenaMechanicDef union (7 primitives), MechanicSnapshot, wind/cover/goal helpers
  mapkit.ts           → Update: add MapDef.modes, MapDef.enclosed, MapDef.targetScore, MapDef.mechanics, MapDef.indoorLight
  protocol.ts         → Update: Snapshot.mechanics?: MechanicSnapshot[]
  codec.ts            → Update: encode/decode compact MechanicSnapshot (waterY, windPhase, brokenMask, balls[], activeGateIdx)

apps/server/src/game/
  mechanics-engine.ts → NEW: Authoritative step(dt) for all 7 mechanics, firing IModeEngine.onObjectiveEvent(...)
  match.ts            → Update: instantiate MechanicsEngine per map, apply wind/ice/tide/floor-break physics & ball grab/throw

apps/web/src/engine/
  mechanics-visuals.ts → NEW: Visuals & telegraphs (rising water mesh, wind streaks + warning banner, cracking glass, frost sheen, glowing balls/goals, extraction gate beam)
  scene.ts             → Update: enclosed-arena camera wall-clip prevention (raycast/clamp inside indoor bounds) + indoor lighting preset

apps/server/test/
  arena-mechanics.test.ts → NEW: deterministic unit tests for all 7 mechanics (wind shelter, glass break, tide sweep, ball goal scoring, escape gate extraction)
```

---

## The 7 Reusable Mechanic Primitives

| Primitive (`kind`) | Behavior & Telegraph | Vietnam Maps Using It |
|---|---|---|
| `tide_submerge` | Periodic rising water/wave surge (`warnSec` siren/foam → `riseSec` submerge lower deck + lateral current push → recede). Players above `safeY` stay dry. | Tàu Ngầm Cam Ranh, Phố Cổ Hội An |
| `wind_gust` | Periodic strong crosswind (`warnSec` wind particles → `activeSec` push force along `dir`). Boxes tagged `cover: true` cast a wind-shadow sheltering players behind them. | Cầu Vàng Đà Nẵng |
| `break_floor` | Destructible/cracking floor panels (`trigger: "weight" \| "timer"`). Warns with crack glow (`1.2s`), drops collider out, resets cleanly each round. | Vịnh Hạ Long (cầu treo), Landmark 81 (sàn kính) |
| `ice_cycle` | Periodic frost wave lowering ground friction (`frictionMul: 0.22`) across marked floor slabs with visible frost sheen. | Đỉnh Fansipan — Cáp Treo |
| `floating_boats` | Buoyant bobbing boat platforms (`MoverDef` + vertical wave bob + optional gradual outward drift during Last Stand endgame). | Chợ Nổi Cái Răng |
| `score_ball` | Server-authoritative interactive physics ball / cargo / giant candy / fireball (can be punched, grabbed, thrown, or carried on conveyors) + team Goal/Chute zones firing `{ kind: "goal", team, points }`. | SVĐ Mỹ Đình, Xưởng Kẹo Dừa Bến Tre, Ga Hà Nội, Cố Đô Huế |
| `escape_gate` | Timed rotating extraction doors/elevators/boats for `heist_rush` (`openSec`, `rotateSec`, glowing beacon). Carrying loot inside active gate triggers `{ kind: "extract", team, points }`. | Chợ Bến Thành, Landmark 81, Ga Hà Nội, Xưởng Kẹo Dừa, Phố Cổ Hội An, Cố Đô Huế |

---

## Code Style & Contracts

```ts
export type ArenaMechanicDef =
  | { kind: "tide_submerge"; baseY: number; peakY: number; periodSec: number; warnSec: number; holdSec: number; pushForce: number }
  | { kind: "wind_gust"; dir: [number, number]; force: number; periodSec: number; warnSec: number; activeSec: number }
  | { kind: "break_floor"; id: string; boxIndices: number[]; trigger: "timer" | "weight"; warnSec: number; maxPlayers?: number }
  | { kind: "ice_cycle"; periodSec: number; activeSec: number; frictionMul: number }
  | { kind: "floating_boats"; moverIndices: number[]; bobAmp: number; driftOutPerSec?: number }
  | { kind: "score_ball"; variant: "ball" | "candy" | "coal" | "fireball"; spawn: [number, number, number]; radius: number; points: number; goals: Array<{ team: number; pos: [number, number, number]; size: [number, number, number] }> }
  | { kind: "escape_gate"; gates: Array<{ pos: [number, number, number]; radius: number; label: string }>; openSec: number; rotateSec: number };
```

### Enclosed Arena Support (`MapDef` additions)
- `enclosed?: boolean`: Enables smooth **camera wall-clamp** (pulling camera forward before hitting solid perimeter `wall` boxes so indoor rooms never clip outside walls or hide the player).
- `indoorLight?: { ambient: string; key: string; intensity: number; warmPoints?: [number, number, number][] }`: Clean warm indoor lighting for covered markets, factories, stadiums, and train stations.
- `modes: readonly GameModeId[]` & `targetScore?: number`: Consumed directly by `core-modes` and `mode-map-ui`.

---

## Testing Strategy

- **Unit tests (`apps/server/test/arena-mechanics.test.ts`):**
  - `wind_gust`: player in open space receives crosswind impulse; player behind a `cover: true` box receives 0 wind force.
  - `break_floor`: standing on a weight-triggered glass slab starts warning timer and disables collider after `warnSec`; round reset restores all slabs.
  - `tide_submerge`: water rises to `peakY` during surge window and pushes submerged players; players on high deck (`y > peakY`) unaffected.
  - `score_ball`: punching/throwing ball into Team 0's goal zone emits `{ kind: "goal", team: 0, points }` and respawns ball at center after brief celebration delay.
  - `escape_gate`: extracting loot inside the currently active gate emits `{ kind: "extract", team, points }`; inactive gate does nothing.
- **Regression:** `npm run typecheck`, `apps/server/test/run-all.mjs`, and `npm --workspace=@bb/web run build` all PASS.

---

## Boundaries

- **Always:**
  - Provide clear visual + audio telegraphs (`warnSec >= 2.0s`) before every lethal hazard (`tide_submerge`, `wind_gust`, `break_floor`) so deaths feel fair and hilarious, never cheap.
  - Keep mechanic physics deterministic or cleanly synced via compact `MechanicSnapshot` (`< 200 bytes/tick`).
  - Keep client visuals lightweight (instanced meshes / single water plane / simple shader uniforms) for 60 FPS on Mobile.
- **Ask first:**
  - Adding a brand-new physics engine dependency beyond existing `sim.ts` / Rapier.
- **Never:**
  - Hardcode specific `MapId` checks inside `mechanics-engine.ts` — everything must be driven purely by `MapDef.mechanics[]`.

---

## Success Criteria

1. All 7 mechanic primitives (`tide_submerge`, `wind_gust`, `break_floor`, `ice_cycle`, `floating_boats`, `score_ball`, `escape_gate`) are implemented in `MechanicsEngine` and rendered with clear telegraphs in `mechanics-visuals.ts`.
2. Enclosed arenas clamp the 3rd-person camera cleanly inside perimeter walls with zero wall-clipping.
3. Scoring & extraction mechanics emit events directly to `IModeEngine.onObjectiveEvent(...)`.
4. `arena-mechanics.test.ts`, `run-all.mjs`, `npm run typecheck`, and `npm --workspace=@bb/web run build` all PASS.

---

## Out of Scope (Deferred to V2)

- **Fully Destructible Voxel Walls:** Only pre-tagged `break_floor` / breakable props are supported in V1; arbitrary wall destruction deferred to V2.
- **Player-Controlled Vehicles (Driving Boats/Trains):** Boats & trains follow deterministic/physics-driven paths in V1; player steering deferred to V2.

---

## Resolved Decisions (2026-11-30)

1. **`score_ball` Interaction:** Supports BOTH **Grab/Carry + Camera-Aimed Throw** AND **Punch/Kick Launch** (like *Buzz Ball* in Party Animals).
2. **Enclosed Arena Architecture (`enclosed: true`):** Real roof & high ceiling (`ceilingY >= 14m–18m`) with warm hanging ceiling lights + perimeter wall camera-clamp (`y <= ceilingY - 1.2`, XZ clamped inside walls). Because the 3rd-person camera sits at `y ~ 3.5m–6.5m`, it never collides with the high ceiling while still giving an authentic indoor hall atmosphere.
3. **Intentional Prop Placement:** Zero random floor clutter — all obstacles & Polyfork models are placed purposefully (symmetric cover, clear sightlines, `>= 2.8m` walkable lanes, decorative props anchored to walls/perimeters/ceilings).
