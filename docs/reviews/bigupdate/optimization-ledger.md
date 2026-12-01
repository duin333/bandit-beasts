# B5 — Rendering optimization ledger

All numbers are measured Chrome/Intel UHD D3D11 frames at the same authored overview camera, map only, including shadow/post passes. Actor positions can change with wall clock. These are not all-angle or full eight-player FPS guarantees. Medium is the application desktop default. Full High frames can exceed45calls when including global post passes; the separate map+shadow budget is reported below.

| Map | High trước | High sau | Medium mặc định |
|---|---:|---:|---:|
| cam_ranh_sub | 74 | 35 | 22 |
| ha_long_bay | 76 | 47 | 34 |
| golden_bridge | 63 | 26 | 13 |
| fansipan_peak | 57 | 29 | 16 |
| cai_rang_market | 63 | 32 | 19 |
| hoi_an_lantern | 81 | 45 | 32 |
| my_dinh_arena | 190 | 45 | 32 |
| hanoi_station | 205 | 43 | 30 |
| ben_thanh_hall | 192 | 38 | 25 |
| hue_citadel | 112 | 33 | 20 |
| landmark_81 | 97 | 45 | 32 |
| ben_tre_factory | 164 | 47 | 34 |

## Kept changes and evidence

- Palette batches bake diffuse colors into vertex attributes while retaining lighting, texture exclusions, transparency, night emission and outline settings. GPU fixture16→4calls, zero channel difference by day and night (`b5/palette-visual.json`).
- Skinned submeshes retain bind matrices, bones and weights. Independent moving actors/panels use a combined bone palette. Tests compare world vertex positions through20animation frames and authoritative hidden-panel visibility (`palette-tests.log`).
- Static opaque shadow depth uses one instance during the shadow pass and zero during color passes. Fixture17→11calls, pixel difference0 (`shadow-visual.json`); renderer callbacks preserve shadows and avoid another color submission. Installed Three.js `WebGLShadowMap.js` and `WebGLBufferRenderer.js` were inspected for pass behavior.
- Resource ownership:20map changes preserve cache resources, each owned batch disposes exactly once, and late loads cannot populate another map (`ambient-lifecycle.json`).
- Fixed real integration defects: breakable GLB floors referenced placeholders, and glass panels returned before registration. Both now use the authoritative renderer entry. Landmark roof metadata follows the authored GLB soffit and enforces1.2m camera clearance.2464camera cases/24membershipss and72phase screenshots pass (`final-scenes.json`).
- Result UI uses winnerId for FFA rewards and server slot IDs for player labels, with focused regression; map vote names/tags/status have translations.

## Test method and limits

`final-flow.json`:24native browser create/vote/lineup/match/reload/result/real8s rematch/vote/match flows. Server objectives and the10slineup clock are advanced by test-only IPC. No synthetic S2C result is injected and no production debug route is added. This is integration verification, not human recognition/playtesting.

`authoritative-phases.json`:actual MechanicsEngine snapshots on all12authored maps. Warning is N/A on maps without a warning hazard; start states are shown there instead of inventing warnings.

Jitter relay uses a FIFO queue like TCP. The earlier per-message timers could reorder equal-deadline delta frames, a harness defect. Final Landmark flow passes with75±30ms configured one-way jitter; measured150deliveries45–118ms, median85ms, p95=116ms. This is not an Internet route guarantee.

Full suite final exit0, with one prediction retry: first avg0.153m exceeded0.15m, retry avg0.13m passed. Prior failure log is retained; do not call this a no-retry suite. Build/typecheck pass. Final full-duration benchmark is recorded separately; physical mobile remains unverified.

Chromium's [GPU switch definitions](https://chromium.googlesource.com/chromium/src.git/+/refs/heads/main/gpu/config/gpu_switches.cc) document `force-high-performance-gpu`; an isolated probe still reports Intel UHD here (`b5-benchmark/discrete-probe.json`). No system GPU preference was changed.

Cross-group shadow consolidation reduced one submission in a synthetic fixture but changed no actual-map counters; reverted as neutral. Final rigid normal correction preserves inverse-transpose shading under nonuniform scales, with a numerical regression.

Final phase-aware profile covers24memberships ×3phases: map+shadow max37calls for Medium and High; full frames including global post max39/52 respectively. Keep both scopes visible. Full-duration GPU results: final-benchmark.md; Medium12maps37–48FPS, High Hue25.9FPS, Low Hue60.003FPS in one60s sample. H5 remains open; no60FPS Medium/High or physical-mobile claim.
