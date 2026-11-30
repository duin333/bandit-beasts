# Capability Map: Bandit Beasts — Đại Trùng Tu Chế Độ & Map Việt Nam (V1)

> Approved by user on 2026-11-30.
> Core principles: Score-driven multi-mode gameplay (inspired by *Party Animals* & *Rubber Bandits*), 12 brand-new Vietnam Landmark & Enclosed Arena maps built with **Polyfork** (zero old maps reused; 6-map pool per mode via cross-mode tags), and 100% existing **Kenney GUI + HUD + Icons** across all 5 languages (`vi - en - zh - ja - ko`).

## Module Table

| Module ID | Responsibility | Depends On | Spec File |
|---|---|---|---|
| `core-modes` | Score-driven 4-mode architecture (`last_stand`, `team_score`, `heist_rush`, `chaos_lab`), round/match lifecycle, generic `ModeEngine` & score contracts, protocol/codec extensions, mode-aware Bot AI | — | [SPEC-core-modes.md](SPEC-core-modes.md) |
| `arena-mechanics` | Reusable interactive map mechanics (submerging vessel/waves, periodic wind gusts, conveyor belts + levers, cracking glass/collapsing bridges, scoring balls/goals, rotating escape gates, hazard gas ring) + upgraded `MapDef` schema for enclosed interiors & mode tags | `core-modes` | `SPEC-arena-mechanics.md` *(next after `core-modes`)* |
| `vietnam-maps` | Complete replacement of all old maps with 12 brand-new Vietnam Landmark & Enclosed Arena maps built with **Polyfork** (bounds, colliders, indoor/outdoor lighting, thumbnails), mapped into 6-map pools per mode | `arena-mechanics` | `SPEC-vietnam-maps.md` |
| `mode-map-ui` | Party Animals–inspired layout architecture (using 100% Kenney GUI/HUD/Icons): persistent bottom bar, Select Mode → Select Map Pool (`All / None / Create / Find Lobby`), 3-tab Profile/Achievements/Album, center-stage Locker with bottom circular carousel, Shop showcase, score-based HUD, 5-language i18n | `core-modes`, `vietnam-maps`, `fluffy-beasts` | [SPEC-mode-map-ui.md](SPEC-mode-map-ui.md) |
| `fluffy-beasts` | Stylized 3D fur/plush shell shader on animals (with mobile fallback), automated offscreen 3D thumbnail renderer (mode cards, 12 Vietnam map thumbnails, circular beast avatars, shop/achievement renders), and 3D Pre-Match Locker-Room Lineup screen | `vietnam-maps` | [SPEC-fluffy-beasts.md](SPEC-fluffy-beasts.md) |

## Build Order

```
core-modes ──→ arena-mechanics ──→ vietnam-maps ──→ fluffy-beasts ──→ mode-map-ui
```

## Non-Negotiable Cross-Cutting Constraints
1. **UI Assets:** 100% Kenney GUI + HUD + Icons from `apps/web/public/assets/ui/`; zero hand-drawn icons, zero dropdowns, zero cramped scrollbars.
2. **3D Assets:** All 12 new maps built exclusively with **Polyfork** assets (plus clean structural geometry where needed), targeting 60 FPS on Web & Mobile.
3. **Zero Legacy Map Carryover:** All 11 legacy maps are retired and replaced cleanly by the 12 new Vietnam arenas.
4. **Preserve Live Systems:** Skins (`bb-skin-v3`), 3-slot Cosmetic VFX, Shop, Inventory, Solana Market (`bb-market`), Streamer Studio/OBS, and 5-language i18n remain intact.
