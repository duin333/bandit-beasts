# Checkpoint B1 — completed

Review date: November 29, 2026. B1.1, B1.2, and B1.3 were completed. This report records checkpoint evidence; it does not claim completion of later checkpoints.

## Recorded results

| Area | Result and evidence |
| --- | --- |
| B1.1 — Serial and provenance | Atomic serial assignment, concurrency/cap/exhaustion checks, and guest-fingerprint-to-wallet merging. Inventory and Market show matching serial, supply, and season fields. Supply caps: NFT 50, Epic 250, non-NFT Legendary 100. [Unit log](b1-regression.log), [UI report](browser/serial-report.json). |
| B1.2 — 3D equipment sockets | **1,200 combinations passed**: 150 items × cat/rabbit/bear/elephant × Shop/real match. Checks cover actual models, socket parents, finite size, proximity to the character, unequipping, and head penetration. [Full data](browser/socket-report.json). |
| Thumbnails | **130 GLB + 20 NFT** thumbnails loaded, plus all 150 catalog cards. A blank 1-pixel SVG was not accepted as a valid thumbnail. |
| NFT textures | **160 GPU pixel reads** (20 NFTs × 4 animals × 2 contexts) contained 426–452 distinct colours, confirming actual image rendering. |
| B1.3 — Stream Drop | An isolated real server, five spectator clients, and an OBS overlay were tested. Spectator delivery: **22 ms**; OBS banner: **64 ms**. Ten claim slots, a 30-second window, correct crate grants, and duplicate/exhausted-claim rejection were verified. [Report](drop-e2e-report.json), [log](drop-e2e.log). |

## Two visual defects fixed during the checkpoint

1. **Head accessories intersected the model.** The old socket used a fixed 0.42 m offset from the neck pivot, but the asset pivot was at `HEAD_Y=-0.1`, rather than the geometric centre of the head. The regression measured approximately 0.79 m of penetration. The new socket measures actual model/head bounds, allows animation clearance, and places the accessory base on the socket. The final pass measured 112 head-accessory cases with positive clearance of approximately 0.10–0.12 m.
2. **NFT cards showed only a coloured frame.** The HTML image and uploaded texture existed, but GPU reads showed a single colour; checking `image.complete` did not catch the defect. The loader now rasterizes the existing SVG to a 256×256 CanvasTexture before upload. The artwork was not replaced or redrawn. All 20 NFT textures passed the GPU pixel-read check.

## Visual review

The review inspected **40 screenshots** covering four animals and five categories (`accessory`, `armor`, `relic`, `weapon_skin`, `nft`), in the Shop and an eight-character match.

- [Gallery](browser/index.html).
- [40-image contact sheet](browser/socket-contact-sheet.png).
- [Inventory](browser/inventory-serial.png) and [Market](browser/market-serial.png).

The camera was moved to inspect front/back views. Equipment state still went through the actual server. Orbiting items can be occluded from some camera angles. Hand-slot equipment yields to temporary combat weapons. Collectible equipment remains cosmetic and adds no stats.

## Reproduction commands

Run from the repository root with isolated test storage and no real signing credentials:

```powershell
npm run typecheck
npm --workspace=@bb/web run build
node --import tsx apps/server/test/b1-loot-drops.test.ts
node --import tsx scripts/verify-inventory-serial.mts --sockets
node --import tsx scripts/verify-b1-drop.mts
node scripts/capture-b1-gallery.mjs
```

The recorded checkpoint passed server/web typechecks, the production build, B1 unit/integration checks, and the browser audit. See the [typecheck log](typecheck.log), [build log](browser/socket-build.log), and [socket audit log](browser/socket-audit.log).

Fixtures used ephemeral SIWS wallets and an isolated server with the machine's actual signing key removed from the environment. Admin grants were enabled only for the fixture. These B1 tests did not send SOL or perform paid minting. UI frames/icons used the existing pack.

## Scope and handoff

Byte/bot logic and `apps/server/src/game/match.ts` were unchanged. This report closes B1 only; it does not certify the outstanding sustained-FPS target from Track A or the devnet marketplace, livestream, and payout gates from B2–B4. The original handoff limited its commit/push to B1 on `codex/checkpoint-b1`, without shutting down the test environment.

The handoff used a separate worktree and dependency tree to avoid including unfinished work from another chat. CreatorPanel/referral hooks whose module was missing in the base commit were removed from this B1 build. Previously committed mobile changes were retained.
