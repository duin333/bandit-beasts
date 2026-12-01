# Big Update B — Visual references and asset audit

Status: B0.1 and the bounded B0.2 spike verified on 2026-12-01. Full fur rollout, production menus and final preview generation remain B2–B5 work.

## Current handoff — after integration

Integrated `origin/main` (`5730d6c`) and `origin/bb/bigupdate-a` (`6c79d80`) into B at merge `fd6ab00`. Both remote tips are ancestors of this checkout. The original local checklist note is preserved in stash `codex-b0-before-integration`; its missing-H0 conclusion is superseded. The initial audit below is retained as history only.

The standalone `/preview.html` imports `preview-harness.ts` only in Vite dev or `--mode preview-review`. The production index never imports it. `preview-fixtures.ts` derives 19 valid mode/format/phase combinations from A's H0 data and `GAME_MODES`, including FFA8, without creating a map registry. All seven mechanic snapshots are visible as diagnostic data; this is not the B1 mechanic renderer or B4 production HUD. `preview-manifest.ts` defines the agreed kind/id/skin/quality/assetHash key and image aspect contract; the generated manifest is intentionally empty until B3.

### Reference board — images actually reviewed

The direct R11 images were fetched successfully via HTTP and visually reopened after the web viewer failed. R13's current hero was likewise reopened. Reference copies stayed in the OS temporary folder and were not added to product assets. These apply the existing plan's ideas, without adding new research-dependent ideas to code.

| Source image | Observation from this review | Application carried forward |
|---|---|---|
| [R11 / 6](https://partyanimals.com/media/screenshots/thumbnails/media-image-small-6.jpg) | Dark gorilla silhouette separates from warm pale rocks and a wooden bridge; background props surround the action. | Keep the beast silhouette readable against architecture; review fur close-ups against a calm background. |
| [R11 / 9](https://partyanimals.com/media/screenshots/thumbnails/media-image-small-9.jpg) | Characters separate against a light paved foreground; greenery and walls sit farther back. | Reserve clear foreground space for character/pose review; do not infer a camera or physics model from the picture. |
| [R11 / 11](https://partyanimals.com/media/screenshots/thumbnails/media-image-small-11.jpg) | A glowing ball reads between three beasts on a relatively uncluttered sports floor. | Keep objective contrast above surrounding floor detail when B1/B4 integrate real snapshots. |
| [R13 / current hero](https://images.vietnam.travel/styles/card_wide_1200w/s3/2017-06/visitvietnam-3.jpg?itok=76-AgMhI) | Cave rock frames a boat, green water and layered distant karsts. | Use karst layers and water as recognition cues in A's map scenes; the photo is never a game thumbnail. |

### Evidence and how to run

- Start: `npm --workspace=@bb/web run dev -- --host 127.0.0.1 --port 5187 --strictPort`, then open `http://127.0.0.1:5187/preview.html`.
- Capture dev: `node scripts/verify-preview-b0.mjs`. Build review: `npm --workspace=@bb/web run build -- --mode preview-review`, then `node scripts/verify-preview-b0.mjs --built docs/reviews/bigupdate/b0/built`.
- [Dev verification](b0/verification.json) and [built verification](b0/built/verification.json): 19 fixtures at each of 1280×720 and 844×390; no document overflow, runtime errors or shader compile errors. Each run writes 50 PNGs (38 fixture views + 12 fur close/motion views). The diagnostic sidebar scrolls independently; this is not a claim that B4 menus are complete.
- Total generated evidence: 100 PNGs, 8,884,952 bytes; no GLB binaries added or modified. The production build was separately checked to contain neither `preview.html` nor the fur/harness shader markers. Local dependency installation followed the existing lockfile, without a dependency upgrade.
- [Production build](b0/build.log), [preview build](b0/preview-build.log), [typecheck](b0/typecheck.log) and [regression suite](b0/suite.log) passed (exit 0). Focused `preview-b0.test.ts`: 3 tests passed, covering fixture coverage, material/geometry/skeleton ownership, and skin hook/cache/clock compatibility. Initial sandbox restrictions and the incorrect `Run_Loop` assumption were resolved; the actual bear clip is `Jog_Fwd_Loop`.
- [Desktop 5-shell close-up](b0/1280-fur-5-close.png), [0-shell baseline](b0/1280-fur-0-close.png), [mobile-size 3-shell view](b0/844-fur-3-close.png). These are diagnostic captures, not the ten final UI screenshots below.

### B0.2 conclusion — proceed to B2 with measured limits

The spike reuses `instantiate`, `partMaterial` and the existing skin shader, with Bear / Sakura (`blossom`). No production `makeAnimal` default was changed. Each shell shares geometry and skeleton/morph weights with its source and is parented to that mesh. Normal extrusion happens before skinning. Both vertex extrusion and fragment coverage mask original dark color at luminance <0.055; visual review of close-ups found no inflated eyes/nose or detached shell poses. The three shell settings advance the real GLB animation. This is one beast/skin combination, not validation of all animals/24 skins or accessories.

Skin and rim hooks are explicitly chained on material clones; the cache key retains the source skin signature and distinguishes shell/velvet programs. Shell layer/length live in independent uniforms. Zero shells uses a velvet rim in the base pass. The handle restores original materials and disposes only owned material clones. The harness separately releases its own materials, mixer and cloned skeleton while preserving cached GLB geometry/textures.

Device: Windows 10.0.22621, Node 24.20.0, Intel i5-13420H, Intel UHD via ANGLE D3D11; headless Chrome, DPR 1, antialias on, no tone mapping, one animated bear, no map/shadows/VFX. Full resolution canvas is 940×720 at desktop viewport and 554×390 at the smaller viewport. These are desktop GPU measurements at two viewport sizes, not a mobile device test. Dev samples were taken while the regression suite was also active; consult the separately built run for repeat measurements.

| Shells | Calls | Triangles | Desktop GPU sample median (ms) | Half resolution median (ms) |
|---|---:|---:|---:|---:|
| 0 | 1 | 7,961 | 0.594 | 0.272 |
| 3 | 4 | 31,844 | 1.776 | 0.853 |
| 5 | 6 | 47,766 | 2.564 | 1.081 |

Raw EXT_disjoint_timer_query_webgl2 samples (12 per configuration; median is the mean of the middle two sorted samples) are in the JSON. The resolution sweep demonstrates pixel/overdraw sensitivity: 5 shells cost roughly 4.3× the base sample at full desktop resolution. This measures render cost under changing pixel load, not absolute hardware fill-rate throughput, nor sustained FPS. Do not extrapolate 60 FPS or eight-beast performance. B2/B5 must measure those workloads and representative devices before rollout.

After warmup, each viewport's 20 close/open cycles stayed at 1 geometry, 3 textures and 2 programs with 5 shells; the final reopen still rendered the patterned beast and shared skeleton correctly. Full harness disposal stopped RAF, detached resize observation and button/select handlers, disposed the renderer and removed its canvas. No B0 blocker remains; broader quality, accessories, eight beasts and mobile performance remain later gates.

## Historical pre-integration audit — 2026-12-01 (superseded)

Polyfork MCP is connected: `list_kits({})` returned successfully with 59 kits. This checks catalogue access only; no assets were downloaded or purchased.

The current checkout is based on `5de3971`. A0.1–A0.3 and B0.1–B0.2 are unchecked. Neither `baseline.md`, `contracts.md`, `packages/shared/src/modes.ts`, `packages/shared/src/mechanics.ts`, nor `apps/server/test/fixtures/vietnam-contracts.ts` exists here. The current protocol has no `modeState`, `mechanics`, or `GameModeId` contract. H0 is therefore unavailable in this checkout, rather than merely undocumented in the checklist. Do not fabricate four-mode snapshots or a second map registry to bypass this dependency.

R11 images [6](https://partyanimals.com/media/screenshots/thumbnails/media-image-small-6.jpg), [9](https://partyanimals.com/media/screenshots/thumbnails/media-image-small-9.jpg), and [11](https://partyanimals.com/media/screenshots/thumbnails/media-image-small-11.jpg) could not be reopened through the web tool in this recheck. The visual observations recorded in the agreed plan remain historical evidence, not a fresh image review. R13's page was reopened and its text confirms emerald water and rugged karst islands; its hero image was not visually reverified. No new visual idea has been introduced into code, and no new Firecrawl research is claimed.

### UI rules carried forward from the approved spec

- Preserve the existing Kenney style. Use short 2–4 word titles/tags and `.bb-tip` for full rules.
- Reserve the bottom bar across menu screens; keep its contents clear of primary actions.
- Mode picker: four tall cards. Map picker: six cards in a 3×2 grid with 16:9 game renders.
- Keep the locker beast centered and the information column on the right; keep shop content clear of its preview.
- Score colors retain `background: var(--c)`; HUD values must come from the shared snapshot.
- Verify both 1280×720 and 844×390. The ten captures listed below are still missing at both sizes.

### Asset inventory and gaps

Filesystem audit found 24 PNGs in `apps/web/public/assets/ui/`: arrows (left/right), buttons (blue/green/green-gloss/grey/red/yellow), check/check-on, divider, frames (blue/green/grey/red/yellow), hangle, input, slides (blue/grey), star, tabs (blue/grey). This confirms file presence, not visual validation of every state. Existing frames/checks/arrows/stars can be reused before commissioning replacements.

There are 27 animal GLBs under `apps/web/public/models/`, including `bear.glb`; a beast source exists for the fur spike. Generated mode images, Vietnam-map previews, fur close-ups/motion captures, and the ten required layout screenshots have not been supplied by B0. The approved Polyfork lineup-stage manifest is also pending A's handoff. Dedicated notification-dot, favorite-ring, and mutator icon mappings still need an audit of the wider icon folders; their absence from the UI folder alone does not prove they are missing from the repo.

### B0.2 handoff and verification still required

After H0 arrives, use one animated beast and one existing patterned skin to compare 0/3/5 shells. Preserve the skin hook/cache key; mask dark facial regions at luminance <0.055, and verify shells follow animation. Record renderer calls/triangles, GPU timing where supported (otherwise mark fill-rate unmeasured), close-up and moving captures, and resource counts across repeated open/close. Dispose only spike-owned materials/resources. Do not infer FPS or animation correctness from still images.

No dependency installation exists at the workspace root (`node_modules` absent). No web typecheck, shader compilation, browser capture, GPU benchmark, or lifecycle test is claimed for this recheck. B0.1 and B0.2 remain open. Required next input is A0.1's baseline and the H0 shared types/fixtures in this checkout; this is not a request to approve a new local contract.

## References from the agreed plan

- [R11: Party Animals official media](https://partyanimals.com/media): reference for readable beast silhouettes and objectives. Do not reuse their images as Bandit Beasts previews.
- [R13: Vietnam Tourism — Ha Long](https://vietnam.travel/place-to-go/red-river-delta/ha-long/): reference for layered karst, water, and landscape framing; game arena geometry is a separate design.
- [R14: The Golden Bridge](https://archello.com/project/the-golden-bridge): architectural reference from the plan; its direct image previously returned 403, so visual details require separate verification.
- [R15: UNESCO — Hoi An](https://whc.unesco.org/en/list/948/): context for the town, not evidence for an arena interior.
- [R16: Vietnam Tourism — Ho Chi Minh City](https://vietnam.travel/place-to-go/southeastern-vietnam/ho-chi-minh-city/): location context for Ben Thanh; do not infer hall dimensions.
- [R17: Vietnam Tourism — Can Tho](https://vietnam.travel/things-to-do/can-tho-glimpse-river-and-garden/): floating market context; platform layout is game design.
- [R18: Sun World — Fansipan](https://sunworld.vn/en/fansipan): summit and cable-car context, not a station blueprint.
- [R19: Vietnam Tourism — Hue](https://vietnam.travel/place-to-go/north-central-coast/hue/): gates, courtyards, and axial composition context.

## Existing UI assets

The repository contains Kenney UI assets under `apps/web/public/assets/ui/`, including buttons (`btn-blue.png`, `btn-green.png`, `btn-grey.png`, `btn-red.png`, `btn-yellow.png`), arrows, `check.png`, `check-on.png`, and `frame-blue.png`. Confirm each required state against the full asset set before introducing a new asset.

## Required screenshots not yet captured

1. Home and global bar.
2. Four-mode selection.
3. Six-map pool picker.
4. Profile tab.
5. Achievements tab.
6. Album tab.
7. Center-stage locker and carousel.
8. Shop showcase.
9. Pre-match lineup.
10. In-match HUD and mechanic alert.

These are pending deliverables, not screenshots of implemented product features. Capture each at the required desktop and mobile viewports after the fixture harness exists.

## Dependencies and unresolved items

- H0/A0.1 contract and approved snapshot fixture are prerequisites. Do not define a parallel production map registry.
- Final game previews require A's map assets and geometry. Do not substitute online reference images for generated game previews.
- Record missing UI states and final reference-image permissions when the corresponding screens are audited.
