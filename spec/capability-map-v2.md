# Capability Map: Bandit Beasts — Next-Gen Overhaul (V2: OSM Maps + Rules + R3F/TSL)

> Evolves the shipped V1 capability map ([capability-map.md](capability-map.md)), keeping all V1 spec artifacts preserved for historical reference.  
> **Chosen Engine Architecture:** Option **1B** — **Three.js + React Three Fiber (R3F) + Three.js Shading Language (TSL)** (`WebGPURenderer` with automatic WebGL2 Node fallback).  
> **Map Scope:** All **12 canonical Vietnam maps** (Wave 1 + Wave 2).

## Module Table

| Module id | Responsibility | Depends on | Spec File |
|---|---|---|---|
| `vietnam-maps-osm` | Rebuild all 12 Vietnam arenas from offline **OpenStreetMap (OSM)** real-world footprints + maximized **Polyfork** kits + clean bespoke landmark GLBs; full foreground/midground/background depth (no empty void); detailed underwater seabed ecosystems (coral, rocks, duckweed/bèo, sand) for water maps; eliminate Blender/Polyfork patchwork overlaps and enforce 100% shared Rapier collider parity (zero walk-through solids). | — | [SPEC-vietnam-maps-osm.md](SPEC-vietnam-maps-osm.md) *(approved 2026-12-06; evolves V1 [SPEC-vietnam-maps.md](SPEC-vietnam-maps.md))* |
| `mechanics-rules` | Audit, fix, and test all 4 game modes (`Last Stand`, `Team Score`, `Heist Rush`, `Chaos Lab`) and all 7 arena mechanics (`tide_submerge` drowning/elimination, `wind_gust` effective wind impulse vs pillar cover, `break_floor`, `ice_cycle`, `floating_boats`, `score_ball`, `escape_gate`) calibrated directly against the rebuilt `vietnam-maps-osm` footprints, heights, and colliders. | `vietnam-maps-osm` | [SPEC-mechanics-rules.md](SPEC-mechanics-rules.md) *(approved 2026-12-06; evolves V1 [SPEC-core-modes.md](SPEC-core-modes.md) & [SPEC-arena-mechanics.md](SPEC-arena-mechanics.md))* |
| `render-tsl` | Migrate the 3D client renderer to **React + R3F + Three.js WebGPU + TSL**: Stylized Water Shader (transparent seabed, gentle refraction, depth shoreline foam, Worley caustics, shallow→deep color ramp, boat/object wakes, soft shadows), Day/Night Sky + Sun/Moon + Clouds + Weather (rain/snow/wind), and TSL Post-processing (Bloom, Color Grading, SSR/Planar reflection). | `vietnam-maps-osm`, `mechanics-rules` | [SPEC-render-tsl.md](SPEC-render-tsl.md) *(approved 2026-12-06)* |

## Build Order

```text
vietnam-maps-osm ──→ mechanics-rules ──→ render-tsl
```

## Cross-Cutting Constraints

1. **Zero Walk-Through Solids:** Every solid playable 3D prop/landmark in `@bb/shared` must match its Rapier3D collider bounds (`≤ 0.08m` tolerance) with no misaligned Blender-over-Polyfork patchwork.
2. **Real-World Depth & Grounded Horizons:** Every map must compose explicit `foreground`, `midground`, and `background` layers (plus `seabed` on water maps) so cameras never expose empty void.
3. **Preserve Core Gameplay & Economy:** Canonical 12 `MapId`s, 24 mode–map memberships, `custom_*` community maps, Skins, 1-slot equipped VFX (single-effect loadout), Shop, Inventory, Market, Streamer Studio/OBS, and 5-language i18n remain intact.
