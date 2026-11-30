# Spec: `core-modes` — Hệ Thống 4 Chế Độ Chơi & Tính Điểm Tổng Quát — V1

> Module ID: `core-modes` (from [capability-map.md](capability-map.md))
> Status: Approved (2026-11-30)

## Objective

Replace the current CTF/chest-only gameplay loop (which only had `squad`/`duo` + a `grandFeast` flag) with a **Score-driven 4-Mode Architecture** inspired by *Party Animals* and *Rubber Bandits*:

1. **`last_stand` (Sinh Tồn — Last Stand):**
   - Team format: `duo` (4×2, default) or `ffa` (8 solo players).
   - Loop: Short knockout rounds (max 90s/round). Players eliminate rivals via ring-out or map hazards; after 50s a closing toxic-fog/danger ring forces center combat.
   - Scoring: Last surviving team/player earns **+1 Star**. First to **3 Stars** wins the match.
   - Ghost/Spectate polish: Eliminated players in a round wait cleanly until the next round (or toss light distraction props in V2 — deferred).

2. **`team_score` (Đấu Điểm Đội — Team Score):**
   - Team format: `squad` (4v4).
   - Loop: Single 180s match (plus 30s Sudden-Death Golden Score on tie) where teams score points via the active map's objective (ball/goal, cargo/conveyor delivery, trebuchet target, or power-core deposit).
   - Scoring: First team to reach `targetScore` (default `100`, configurable per map objective) or highest score at timer expiry wins.

3. **`heist_rush` (Siêu Trộm — Heist Rush):**
   - Team format: `squad` (4v4, default) or `duo` (4×2).
   - Loop: **3 rounds × 90s**. Players smash vaults/crates/stalls to grab high-value loot & treasure chests, then extract through timed **Escape Gates / Elevators / Boats** before the round closes.
   - Scoring: Loot extracted adds to team score (small loot = `+5..+15`, heavy chest = `+40`). Highest cumulative score across 3 rounds wins.

4. **`chaos_lab` (Đại Tiệc Hỗn Loạn — Chaos Lab):**
   - Team format: `duo` (4×2).
   - Loop: **3 elimination rounds** (90s each). Each round pairs a compatible map with 1–2 active **Chaos Mutators** (`low_gravity`, `big_head`, `weapon_rain`, `slippery_floor`, `turbo_speed`, `double_knockback`).
   - Scoring: Round uses either knockout survival or rapid-loot scoring; at the end of Round 1 and Round 2, the lowest-scoring team is eliminated (4 → 3 → 2 → Champion).

**Why:** Decoupling gameplay rules from "deliver 3 chests" unlocks true party-game variety while keeping the proven physics, combat, weapons, skins, and VFX intact.

---

## Tech Stack

- **Monorepo:** TypeScript 5.x (`@bb/shared`, `@bb/server`, `@bb/web`), Node.js 22+ (`node --experimental-strip-types --test`)
- **Networking:** Binary/JSON WebSocket snapshots (`20 Hz`) + 60 Hz authoritative server tick (`TICK_HZ = 60`, `SNAPSHOT_HZ = 20`)
- **Physics:** Authoritative server physics (`packages/shared/src/sim.ts`, `apps/server/src/game/match.ts`) + client prediction (`apps/web/src/net/predict.ts`)

---

## Commands

```powershell
# Typecheck server + web
npm run typecheck

# Run server test suite (includes new mode ruleset unit tests)
node --experimental-strip-types --test apps/server/test/modes.test.ts
node --experimental-strip-types apps/server/test/run-all.mjs

# Build web client
npm --workspace=@bb/web run build
```

---

## Project Structure

```
packages/shared/src/
  modes.ts            → NEW: GameModeId, TeamFormat, MutatorId, GAME_MODES registry, ScoreState, ModeSnapshotMeta
  constants.ts        → Update: keep ModeId ("squad" | "duo" | "ffa") compatible; export default scoring constants
  protocol.ts         → Update: C2S create/join/quick/practice accept gameMode + mapPool[]; S2C snapshot includes modeState
  codec.ts            → Update: encode/decode compact modeState (gameMode, round, maxRounds, teamScores, targetScore, mutators, aliveMask)

apps/server/src/game/
  modes/
    mode-engine.ts    → NEW: IModeEngine interface + factory createModeEngine(gameMode, match)
    last-stand.ts     → NEW: Last Stand knockout + star scoring + shrinking hazard ring timer
    team-score.ts     → NEW: Team Score objective hooks + target score + overtime
    heist-rush.ts     → NEW: Heist Rush 3-round loot + extraction gate timer + cumulative scoring
    chaos-lab.ts      → NEW: Chaos Lab 3-round elimination + mutator engine (physics/weapon modifiers)
  match.ts            → Update: delegate round lifecycle, scoring, respawn rules, win checks to active IModeEngine
  bots.ts             → Update: mode-aware bot priorities (survive/knockout in Last Stand, score objective in Team Score, loot+extract in Heist Rush)

apps/server/test/
  modes.test.ts       → NEW: deterministic unit tests for all 4 mode engines (scoring, round transitions, ties/overtime, elimination, win conditions)
```

---

## Code Style & Boundary Contracts

### Shared Contract (`packages/shared/src/modes.ts`)
```ts
export type GameModeId = "last_stand" | "team_score" | "heist_rush" | "chaos_lab";
export type TeamFormat = "squad" | "duo" | "ffa";
export type MutatorId =
  | "low_gravity"
  | "big_head"
  | "weapon_rain"
  | "slippery_floor"
  | "turbo_speed"
  | "double_knockback";

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortDesc: string;
  formats: readonly TeamFormat[];
  defaultFormat: TeamFormat;
  roundsToWin?: number;   // e.g. 3 Stars for last_stand
  totalRounds?: number;   // e.g. 3 rounds for heist_rush & chaos_lab
  roundSec: number;
  targetScore?: number;   // e.g. 100 for team_score
  respawnEnabled: boolean;
}

export interface ModeSnapshot {
  mode: GameModeId;
  round: number;
  maxRounds: number;
  scores: number[];       // per-team (or top-N in FFA) score / stars
  target: number;         // stars or points needed to win
  phase: "play" | "round_end" | "overtime" | "match_end";
  phaseLeft: number;
  mutators?: MutatorId[];
  eliminatedTeams?: number[];
  extractOpen?: boolean;  // heist_rush escape gate status
}
```

### Downstream Interfaces (for `arena-mechanics`, `vietnam-maps`, `mode-map-ui`)
- **`IModeEngine.onObjectiveEvent(ev)`**: `arena-mechanics` calls this hook whenever a map mechanic triggers a score event (e.g., `{ kind: "goal", team, points }`, `{ kind: "extract", team, points }`, `{ kind: "ring_out", victimId, killerId }`).
- **`MapDef.modes: readonly GameModeId[]`**: `vietnam-maps` tags every map with the modes it supports; `core-modes` filters map voting/selection by `mapPool` intersected with `m.modes.includes(gameMode)`.
- **`Snapshot.modeState: ModeSnapshot`**: `mode-map-ui` renders all scorebars, round badges, mutator pills, and overtime banners purely from `Snapshot.modeState` (zero hardcoded mode logic in HUD).

---

## Testing Strategy

- **Unit tests (`apps/server/test/modes.test.ts`):**
  - `last_stand`: ring-out eliminates player for current round (no respawn), last surviving team gets +1 Star, next round resets positions & alive flags, first to 3 Stars triggers `match_end`.
  - `team_score`: `onObjectiveEvent({ kind: "goal", team: 0, points: 25 })` increments team 0 score; hitting `targetScore` wins immediately; tie at `t = 0` triggers 30s `overtime` where next score wins.
  - `heist_rush`: loot collected only counts when extracted while `extractOpen === true`; scores accumulate across 3 rounds; highest total wins.
  - `chaos_lab`: 1–2 mutators activate per round and modify physics/spawn parameters; lowest-scoring team is added to `eliminatedTeams` after Rounds 1 & 2; Round 3 winner is champion.
- **Codec round-trip test:** Update `apps/server/test/market-codec.test.ts` (or `modes.test.ts`) to verify `encodeSnapshot` / `decodeSnapshot` preserves `modeState` losslessly.
- **Regression:** Existing `apps/server/test/run-all.mjs` + `npm run typecheck` + `npm --workspace=@bb/web run build` must all PASS.

---

## Boundaries

- **Always:**
  - Keep `core-modes` decoupled from specific map geometry — interact with maps only via `onObjectiveEvent` and `MapDef.modes`.
  - Maintain backward compatibility for existing room creation payloads (defaulting `gameMode` to `"heist_rush"` if omitted by older clients).
  - Run `npm run typecheck` and `modes.test.ts` after every slice.
- **Ask first:**
  - Changing player max count beyond 8 players per room.
  - Changing ELO / coin / XP reward formulas for match completion.
- **Never:**
  - Break existing Solana Market, Shop, Skin, Cosmetic VFX, or Streamer Chaos Director integrations.
  - Put UI/DOM code inside `packages/shared` or `apps/server`.

---

## Success Criteria

1. All 4 modes (`last_stand`, `team_score`, `heist_rush`, `chaos_lab`) are defined in `packages/shared/src/modes.ts` with clear scoring, round, and respawn rules.
2. `Match` on the server runs any of the 4 modes cleanly via `IModeEngine`, emitting accurate `ModeSnapshot` every snapshot tick (`20 Hz`).
3. Bots adapt their behavior per mode (knockout/center-holding in `last_stand`, objective scoring in `team_score`, loot & extract in `heist_rush`, mutator-safe combat in `chaos_lab`).
4. Binary & JSON snapshot codecs round-trip `ModeSnapshot` with zero data loss.
5. `apps/server/test/modes.test.ts`, `apps/server/test/run-all.mjs`, `npm run typecheck`, and `npm --workspace=@bb/web run build` all PASS.

---

## Out of Scope (Deferred to V2)

- **Ghost Throwables in Last Stand:** Eliminated players throwing bananas/bombs from sidelines (Party Animals ghost mechanic) — deferred to V2 to keep V1 netcode & physics lean.
- **Custom User-Defined Rulesets / Mutator Sliders:** Allowing hosts to manually toggle individual mutators (Party Animals *What If?* customizer) — deferred to V2; V1 uses curated Chaos Lab mutator rotation.
- **16-Player Mega Lobbies:** Deferred to V2 due to mobile 60 FPS and WebSocket bandwidth budgets.

---

## Resolved Decisions (2026-11-30)

1. **Last Stand Formats:** Support BOTH `4×2 Duo` (default) and `8 Solo FFA`.
2. **Team Score Target:** Flexible per-map `targetScore` (default `100` for cargo/conveyor/cannon scoring, or e.g. `5` goals for ball/arena maps, declared on `MapDef.targetScore`).
3. **End-of-Match Rewards:** Keep existing Coin & XP reward formulas across all 4 modes.
