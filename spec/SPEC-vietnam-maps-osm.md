# Spec: `vietnam-maps-osm` — V2

> Module id: `vietnam-maps-osm` (see [capability-map-v2.md](capability-map-v2.md))  
> Evolves V1 [SPEC-vietnam-maps.md](SPEC-vietnam-maps.md)  
> Status: **approved** (2026-12-06)

## Objective

Rebuild all **12 canonical Vietnam arenas** in Bandit Beasts so that every map reflects authentic Vietnamese real-world geography from **OpenStreetMap (OSM)** footprints, maximizes **Polyfork** modular assets alongside clean bespoke hero landmarks, provides rich **foreground / midground / background** visual depth (zero empty void), includes detailed **underwater seabed ecosystems** on water maps, and enforces **100% authoritative Rapier3D collider parity** (zero walk-through 3D solids and zero misaligned Blender-over-Polyfork patchwork).

### Problems Solved
1. **Unconvincing geography & empty void:** Current maps float in sparse horizons and diverge from real-world Vietnamese landmark layouts.
2. **Walk-through 3D solids & Blender/Polyfork patchwork:** Previous manual Blender terrain edits overlapped Polyfork props inconsistently and drifted from `@bb/shared` Rapier collider boxes, allowing beasts to walk straight through visible 3D walls/props.
3. **Empty underwater beds:** Water maps currently lack underwater terrain slopes and seabed props (coral, rocks, sandbars, duckweed/bèo) needed for transparent stylized water & refraction in `render-tsl`.

### All 12 Target Maps (Full Scope)

| # | Map ID | Real-World OSM Anchor | Environment | Underwater Seabed | Foreground / Midground / Background Depth |
|---|---|---|---|---|---|
| 1 | `cam_ranh_sub` | Cam Ranh Naval Bay (Khánh Hòa) | Coastal Water | Yes (coral, seabed rocks, sandbars, anchor chains) | Fore: naval pier & buoys · Mid: submarine drydock & hull · Back: Cam Ranh peninsula mountains & islets |
| 2 | `ha_long_bay` | Vịnh Hạ Long (Quảng Ninh) | Coastal Water | Yes (limestone shelf, coral, seagrass, rocks) | Fore: floating dock & wooden boats · Mid: karst pillars & timber bridges · Back: layered limestone karst bay silhouette |
| 3 | `golden_bridge` | Cầu Vàng, Bà Nà Hills (Đà Nẵng) | Mountain / Sky | No (cloud sea below) | Fore: wind-shelter stone pillars · Mid: curved golden walkway & giant stone hands · Back: Bà Nà mountain ridge, French village spires & cable car pylons |
| 4 | `fansipan_peak` | Đỉnh Fansipan (Lào Cai) | Alpine / Clouds | No (cloud sea below) | Fore: terraced stone steps & prayer flags · Mid: summit stupa, flagpole & steel pyramid · Back: Hoàng Liên Sơn mountain ridges |
| 5 | `cai_rang_market` | Chợ nổi Cái Răng (Cần Thơ) | River Water | Yes (silty river sand, sunken logs, water hyacinth/bèo) | Fore: motorized sampans & cây bẹo poles · Mid: market boat cluster & wooden dock · Back: riverfront stilt houses & bridge |
| 6 | `hoi_an_lantern` | Phố cổ Hội An & sông Hoài (Quảng Nam) | River Water | Yes (river stones, lily pads/bèo, lantern reflections) | Fore: riverside quay & boats · Mid: Chùa Cầu & yellow ochre shophouses with lanterns · Back: tiled rooftops across Hoài river |
| 7 | `my_dinh_arena` | SVĐ Quốc gia Mỹ Đình (Hà Nội) | Stadium | No | Fore: pitch markings, goals & team benches · Mid: stadium lower bowl & floodlights · Back: arched roof truss, tiered stands & Hanoi west skyline |
| 8 | `hanoi_station` | Ga Hà Nội (Hà Nội) | Transit Hall | No | Fore: dual rail tracks, coal freight cars & buffers · Mid: platform canopy & pillars · Back: iconic Ga Hà Nội facade & clock tower |
| 9 | `ben_thanh_hall` | Chợ Bến Thành (TP.HCM) | Market Hall | No | Fore: 3-axis market stalls & crates · Mid: 4 cardinal market gates & iron trusses · Back: South clock tower & Quách Thị Trang roundabout skyline |
| 10 | `hue_citadel` | Ngọ Môn — Kinh thành Huế | Palace Courtyard | Yes (lotus moat with koi rocks & bèo) | Fore: stone bridges over lotus moat · Mid: Ngọ Môn 5-arch gate & Thái Hòa courtyard · Back: citadel walls & Kỳ Đài flag tower |
| 11 | `landmark_81` | Landmark 81 Skyview (TP.HCM) | High-Rise Deck | No | Fore: breakable glass sky-deck & escape elevators · Mid: structural steel ribs & rooftop lounge · Back: bamboo-bundle spire crown & Saigon river skyline |
| 12 | `ben_tre_factory` | Xưởng kẹo dừa sông Hàm Luông (Bến Tre) | Riverfront Factory | Yes (riverbed rocks, coconut husks, water hyacinth/bèo) | Fore: 2-tier candy conveyors & loading dock · Mid: brick factory hall & river boats · Back: coconut palm groves & Hàm Luông riverbanks |

### Per-Map Asset & Landmark Matrix (Item 9)

| # | Map ID | Signature Landmarks & Characteristic Props | Collider Type | Asset Source |
|---|---|---|---|---|
| 1 | `cam_ranh_sub` | Submarine drydock hull, conning tower, naval pier, mooring bollards, seabed coral/rocks | `compound-box` (hull/tower), `box` (pier/bollards), `non-solid` (seabed/islets) | `Polyfork + Procedural` |
| 2 | `ha_long_bay` | Karst sea stacks, breakable timber footbridges, junk boats, floating docks, limestone shelf & coral | `box` (bridges/docks), `compound-box` (karst bases), `non-solid` (distant karsts/seabed) | `Polyfork + Procedural` |
| 3 | `golden_bridge` | Giant stone hands arch, curved golden balustrade deck, `cover: true` stone wind pillars, cable car pylons | `compound-box` (curved deck/hands), `box` (cover pillars), `non-solid` (Bà Nà ridge/pylons) | `Polyfork + Procedural` |
| 4 | `fansipan_peak` | Summit stupa, bronze flagpole platform, 3143m steel pyramid, terraced stone steps, prayer flags | `ramp` (steps), `box` (ice summit deck/stupa base), `non-solid` (flags/Hoàng Liên Sơn ridges) | `Polyfork + Procedural` |
| 5 | `cai_rang_market` | Floating wooden boats (`floating_boats`), cây bẹo poles, produce crates, river stilt docks, water hyacinth (`bèo`) | `box` (boat decks/docks/crates), `non-solid` (cây bẹo canopies/stilt bank/seabed) | `Polyfork` |
| 6 | `hoi_an_lantern` | Chùa Cầu covered timber bridge, yellow ochre shophouses, escape boat piers, hanging lanterns, lotus/river stones | `box` (quay/piers/shophouse walls), `ramp` (carry ramps), `non-solid` (lanterns/roofs/seabed) | `Polyfork + Procedural` |
| 7 | `my_dinh_arena` | Stadium pitch & penalty boxes, East/West goals, team benches, arched roof truss, floodlight towers | `box` (goal frames/perimeter walls/benches), `non-solid` (arched truss/stands/skyline) | `Polyfork + Procedural` |
| 8 | `hanoi_station` | Twin rail beds, coal freight cars, bumper stops, platform canopy pillars, Ga Hà Nội clock facade | `box` (freight cars/buffers/pillars/platforms), `non-solid` (clock facade/city backdrop) | `Polyfork + Procedural` |
| 9 | `ben_thanh_hall` | South clock tower & cupola, 4 cardinal arched gates, 3-axis market stalls, iron roof trusses, roundabout | `box` (stalls/crate piles/gate piers), `non-solid` (roof trusses/clock spire/skyline) | `Polyfork + Procedural` |
| 10 | `hue_citadel` | Ngọ Môn 5-arch gate platform, Thái Hòa courtyard balustrades, stone moat bridges, Kỳ Đài flag tower, lotus moat | `box` (gate walls/bridges/courtyard curbs), `non-solid` (roof tiles/flag tower/lotus seabed) | `Polyfork + Procedural` |
| 11 | `landmark_81` | Bamboo-bundle skyscraper spire crown, breakable glass sky-deck panels, steel truss ribs, escape elevator shafts | `box` (solid trusses/elevator frames/breakable panels), `non-solid` (spire crown/Saigon skyline) | `Polyfork + Procedural` |
| 12 | `ben_tre_factory` | 2-tier coconut candy conveyors, factory brick arches, packaging tables, river loading pier, palm groves | `box` (conveyors/factory walls/pier), `ramp` (tier ramps), `non-solid` (palm groves/seabed) | `Polyfork + Procedural` |

---

## Tech Stack

- **OSM Footprint Extraction:** Offline Overpass API / OSM GeoJSON extractor (`scripts/osm-extract.mts`) generating deterministic, versioned footprint JSON files under `packages/shared/src/maps/osm/` (zero runtime internet calls during gameplay or tests).
- **3D Assets:**
  - **Primary (maximized):** **Polyfork** modular kits (`apps/web/public/assets/polyfork/`) for docks, boats, market stalls, foliage, rocks, urban facades, and background scenery.
  - **Bespoke Landmarks:** Clean low-poly GLB hero landmarks per location (`apps/web/public/assets/landmarks/`) with normalized pivots, meter scale, and explicit collider primitive manifests (eliminating ad-hoc patched Blender terrain overlays).
- **Shared Physics & Colliders:** `@bb/shared` (`MapDef`, `BoxDef`, `PropDef`, `SceneryLayerDef`, `SeabedDef`) consumed identically by **Rapier3D** (`apps/server`) and **3D rendering** (`apps/web`).

---

## Commands

```powershell
# Typecheck server + web + shared
npm run typecheck

# Build web client
npm run build

# Run map, collider, and 24 mode-membership tests
cd apps/server; node --import tsx test/vietnam-maps.test.ts

# Run OSM footprint & collider-parity audit (new test suite added in this module)
cd apps/server; node --import tsx test/map-collider-parity.test.ts
```

---

## Project Structure

```text
packages/shared/src/maps/
  osm/                        # Versioned offline OSM footprint JSONs (12 files)
  seabed.ts                   # SeabedDef & underwater prop schema (coral, rocks, bèo, depth)
  colliders.ts                # Single source of truth for static/dynamic/landmark colliders
  <map_id>.ts                 # 12 canonical Vietnam MapDefs (no Blender/Polyfork patchwork)
apps/web/public/assets/
  polyfork/                   # Primary modular 3D props & kits (maximized)
  landmarks/                  # Clean bespoke hero landmark GLBs with explicit collider manifests
scripts/
  osm-extract.mts             # Offline Overpass/OSM footprint exporter (dev-time only)
apps/server/test/
  vietnam-maps.test.ts        # Existing 29-case 12-map & 24-membership regression suite
  map-collider-parity.test.ts # New automated solid-mesh vs Rapier collider parity suite
```

---

## Code Style & Interface Contract

Every solid 3D prop or bespoke landmark placed inside the playable arena **must** declare its collider role explicitly — never render a solid playable obstacle without a matching Rapier collider, and never place an invisible collider without matching visual geometry:

```ts
export interface SceneryLayerDef {
  layer: "foreground" | "midground" | "background" | "seabed";
  asset: string;              // Polyfork or bespoke landmark GLB key
  pos: [number, number, number];
  size: [number, number, number];
  ry?: number;
  solid: boolean;             // true => auto-generates authoritative Rapier collider box
}

export interface SeabedDef {
  floorY: number;             // Deepest seabed elevation (e.g. -5.5m)
  shallowRadius: number;      // Coastal shelf radius for shallow->deep water ramp
  props: SceneryLayerDef[];   // Coral, seabed rocks, sunken logs, water hyacinth (bèo)
}
```

- **Single Source of Truth:** When `solid: true`, both Rapier3D (`apps/server`) and the 3D client (`apps/web`) derive bounds from the exact same `pos/size/ry` entry in `@bb/shared`.
- **Layer Separation & Radial Zones (Item 10):**
  - **Playable Area (`±24m..±36m`, `outY` vertical bound):** Contains `foreground` + interactive `midground` (`solid: true` colliders for decks, walls, cover pillars, goals, conveyors, plus explicit `solid: false` for tiny non-blocking accents like hanging lanterns/petals).
  - **Midground Framing (`±36m..±85m`):** Surrounding piers, quays, outer stands, bridges (`solid: false` unless reachable barrier) closing camera edges.
  - **Background Horizon (`±85m..±320m`, `solid: false`):** Distant skyline, karst mountains, riverbanks, clouds (zero physics cost, instanced/batched, `≤ 12` draw calls).
  - **`seabed` (`solid: false`):** Underwater terrain slope & coral/rocks/bèo (`≤ 8` draw calls) visible beneath transparent stylized water.
- **OSM Coordinate Projection & ODbL Attribution (Item 10):**
  - Deterministic equirectangular projection maps real-world center `(lat0, lon0) → (0, 0)` into game meters (`x = (lon - lon0) * 111320 * cos(lat0) * scale`, `z = -(lat - lat0) * 110540 * scale`), keeping arena radii compact inside `±36m` while preserving street/bridge angles and landmarks.
  - Every `packages/shared/src/maps/osm/<map_id>.json` stores `"attribution": "© OpenStreetMap contributors (ODbL 1.0)"`, bounding box, and extraction timestamp; surfaced in About/Credits UI.

### Compatibility & Migration (Item 13)

- **Legacy Blender Terrain Retirement:** Remove ad-hoc Blender terrain overlays imported from `wave1-terrain-data.ts` and `wave2-terrain-data.ts` from all 12 official maps (deprecate or empty export lists cleanly without leaving unused overlapping meshes or broken imports).
- **Custom Map & Replay Preservation:** `SceneryLayerDef` (`layers`) and `SeabedDef` (`seabed`) are optional fields on `MapDef`, so all existing `custom_*` community maps and stored match replays continue resolving with zero schema breakage.
- **29-Assertion Regression Guard:** All 29 existing assertions in `apps/server/test/vietnam-maps.test.ts` (12 canonical `MapId`s, 24 official mode–map memberships, spawn/drop clearances, ramp & shelter reachability) stay 100% intact.

---

## Testing Strategy

1. **Automated Collider Parity (`map-collider-parity.test.ts`):**
   - For all 12 maps, verify every `solid: true` prop/landmark generates a Rapier collider whose AABB matches its rendered bounding box within `≤ 0.08m` tolerance.
   - Sweep-test walking a beast against every playable wall, pillar, rail, and landmark to guarantee **0 walk-through penetrations**.
   - Verify no legacy patched Blender terrain GLB overlaps a Polyfork collider on the same footprint.
2. **Existing Regression (`vietnam-maps.test.ts`):**
   - All 29 existing assertions (12 maps, 24 mode memberships, spawn/drop support, Cam Ranh shelter reachability, Hội An carry-ramp reachability, Wave 2 mechanics) must remain **100% PASS**.
3. **Visual Depth & Seabed Audit:**
   - Multi-angle screenshots confirming visible foreground, midground, and background layers (no empty void) across all 12 maps, and visible seabed props below `waterY` on all 6 water maps.

---

## Boundaries

- **Always:**
  - Keep OSM data offline and deterministic under `packages/shared/src/maps/osm/` — never fetch Overpass/OSM at runtime.
  - Keep `MapDef` backward-compatible with `custom_*` community maps and replay resolution.
  - Run `npm run typecheck`, `vietnam-maps.test.ts`, and `map-collider-parity.test.ts` after each map batch.
- **Ask first:**
  - Changing any canonical `MapId` or removing any of the 24 official mode–map memberships.
  - Adding paid/licensed external 3D asset packs outside Polyfork or custom low-poly GLBs.
- **Never:**
  - Place playable solid 3D meshes without matching Rapier colliders.
  - Stack unaligned Blender terrain meshes on top of Polyfork props.
  - Exceed the map draw-call & geometry budget (`≤ 45` total map draw calls with `background ≤ 12` & `seabed ≤ 8`, `≤ 120k` static triangles, targeting `60 FPS` at 1080p on `Medium`).

---

## Success Criteria

1. All **12 Vietnam maps** use versioned offline OSM-derived footprints (`© OpenStreetMap contributors`, ODbL 1.0) and compose clear **foreground + midground + background** depth layers with zero empty-void horizons.
2. All **6 water maps** (`cam_ranh_sub`, `ha_long_bay`, `cai_rang_market`, `hoi_an_lantern`, `hue_citadel`, `ben_tre_factory`) have sloped underwater terrain + `SeabedDef` props (coral, rocks, duckweed/bèo, sandbars) below `waterY` ready for `render-tsl`.
3. **Zero walk-through defects:** `map-collider-parity.test.ts` passes 100% across all 12 maps (every solid playable 3D object has an authoritative Rapier collider within `0.08m`).
4. **Zero Blender/Polyfork patchwork:** Legacy misaligned Blender terrain overlays (`wave1-terrain-data.ts` / `wave2-terrain-data.ts`) are retired cleanly from all 12 official maps; landmarks use Polyfork + procedural/primitive geometry with explicit collider manifests; `custom_*` maps remain backward-compatible.
5. **Performance & Visual Gates:** Static map geometry meets `≤ 45` draw calls (`background ≤ 12`, `seabed ≤ 8`) and `≤ 120k` triangles (`60 FPS` `Medium` target), and all **3 screenshot review batches × 4 maps** pass user inspection (`Batch 1 → Batch 2 → Batch 3`).
6. `npm run typecheck`, `npm run build`, and `vietnam-maps.test.ts` (29/29) pass with exit code `0`.

---

## Out of Scope (Deferred)

- **Gameplay rule & physics fixes** (`tide_submerge` drowning, `wind_gust` effective push vs cover) → Covered in Module 2 (`spec/SPEC-mechanics-rules.md`).
- **R3F + WebGPU + TSL water shader, caustics, refraction, weather, post-processing** → Covered in Module 3 (`spec/SPEC-render-tsl.md`).
- **Runtime procedural OSM city streaming** → Deferred to V2/V3 (offline OSM footprints guarantee deterministic multiplayer physics & fast load times).

---

## Resolved Decisions

1. **Bespoke Landmarks:** Signature Vietnamese landmarks (Golden Bridge Hands, Chùa Cầu, Ngọ Môn, Bến Thành Clock Tower, Landmark 81, etc.) are built by combining **Polyfork** modular kits with clean **primitive / procedural structural geometry** in `@bb/shared` + `@bb/web` (zero ad-hoc Blender terrain overlays, 100% shared Rapier collider parity).
2. **Map Rollout Checkpoints:** Visual screenshot reviews will be delivered in **3 batches of 4 maps** (Batch 1: 4 outdoor coastal/mountain maps → Batch 2: 4 riverfront/market maps → Batch 3: 4 stadium/station/citadel/tower maps) before advancing to Module 2 (`mechanics-rules`).
