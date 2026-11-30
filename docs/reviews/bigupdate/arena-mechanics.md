# A2 Arena Mechanics

`MechanicsEngine` is driven by `MapDef.mechanics`. Each active Match tick advances the round clock and updates panel support before bot navigation and player movement. Boat targets, wind and tide impulses, and ball input feed the fixed Rapier step. Goals and extraction are evaluated after the step. Round breaks freeze the mechanic clock. Round reset restores panels, clears prior-round weapons and loot, resets boat targets, and starts a new snapshot epoch.

The implementation uses the fixed-step, Rapier kinematic and CCD references already reviewed in the [Big Update plan](../../../tasks/plan-bigupdate.md), especially R01–R04 and R10. Arenas carrying mechanic definitions use their authored sweeper schedules. Legacy maps still use their existing sweeper generator.

## Fixture and client contract

- [Arena scene and objective fixture](../../../apps/server/test/fixtures/arena-scene.ts) supplies geometry, a thin goal and rotating gates. [Snapshot fixtures](../../../apps/server/test/fixtures/vietnam-contracts.ts) cover all seven kinds. [Integration tests](../../../apps/server/test/arena-mechanics.test.ts) drive a real Rapier Match with panel, tide, wind, ice and boat configurations.
- [`arenaSupport(map, states)`](../../../packages/shared/src/mechanics.ts) returns collision boxes with broken panels removed, actual mover positions keyed by definition index, and a traction query at the player's feet. The shared movement integrator accepts that traction value. The `warningMask` and `brokenMask` bits refer to positions in `boxIndices`, including bit 31. `phaseLeft` for panels is the time to the next panel transition. B can use `round` and `tick` for reset and interpolation.
- Boat bodies are kinematic. Rapier carries vertical contact. The server provides horizontal platform velocity to the grounded movement controller and advances loose supported treasure by the platform delta. Client prediction and visuals are consumers of these states in B1.
- The binary trailer stores a common round/tick, kind and phase flags, IDs, float32 timers, centimeter transforms and roster indices for carriers. The combined fixture covers all seven kinds and measures **156 bytes** with eight boats, 32 panel slots across both masks, one ball and a rotating gate. The ceiling is **199 bytes** for the binary mechanics block. Arena construction checks its maximum warning payload before use. JSON debug packets prioritize readability.
- Current defaults for parameters missing from the spec fixture are a two-second minimum lethal warning, timer panels armed from 8 seconds with 4 seconds between panels, two seconds before ball respawn, and a tide impulse along positive X. Arena layouts, timing balance and production map payloads remain A3/A4 validation work.

The fixtures are ready to consume from the shared workspace. Client audio, visuals and prediction hookup can use these same definitions and state without inferring phase changes from wall clock time.

Verification passed: `npm run typecheck`, `npm run build`, 24 focused tests and `npm test` (exit 0). The full suite used the temporary Windows preload described in [baseline.md](baseline.md). The boat test follows a full change of direction. The bot fixtures exercise a blocked extraction route with a lever and conveyor, and an eight-bot Chaos round transition.
