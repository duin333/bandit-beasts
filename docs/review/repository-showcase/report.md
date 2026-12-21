# Repository showcase review

The screenshots were captured in Chrome from the production web build of main at `ee74688`, connected to a local game server. The hero shows a live Squad match in Fairy Town from the game's Director spectator camera. The practice screenshot shows the English tutorial in Harbor Sunset.

## Acceptance

| Criterion | Result |
| --- | --- |
| English README explains the treasure and vault objectives, modes, controls, and local setup | Passed |
| Live match screenshot appears immediately below the title | Passed |
| Public demo link and README-relative paths resolve | Passed |
| Captures show loaded models, readable HUD, and expected gameplay | Passed |

**Acceptance estimate for the repository files: 100% (4/4).**

## Verification

| Command or check | Result |
| --- | --- |
| `npm ci` | Passed on Node.js 24.13.0. |
| `npm run typecheck` | Passed for the server and web workspaces. |
| `npm test` | Passed all 49 suites. The sandboxed attempt could not start tsx because Windows blocked Node user lookup. The retry in the Windows user session completed. |
| `npm run build` | Passed. Vite warned about a runtime-resolved `panel.png` reference and a large Rapier bundle. |
| Public demo | HTTP 200 and the Bandit Beasts page title. |
| `git diff --check` | Passed. |

The Solana validator suite requires the local validator toolchain. This documentation update did not exercise it.

## Renderer

Chrome WebGL via ANGLE D3D11 on an NVIDIA GeForce RTX 3050 Laptop GPU. The source screenshots use a 1440 × 810 viewport. Draw calls and triangles are point-in-time Three.js renderer counts.

| Capture | Draw calls | Triangles | Match slots |
| --- | ---: | ---: | ---: |
| Fairy Town | 70 | 245,250 | 8 |
| Harbor Sunset practice | 109 | 326,098 | 8 |
| Main menu | 390 | 115,043 | — |

The browser recorded zero console errors or shader errors in either capture run. The missing-model diagnostics returned no entries for the captured frames. A treasure notification overlaps part of the spectator status strip in the Fairy Town frame, while the teams, timer, treasure and fighters remain visible.

## Captures

![Squad bots fighting for a treasure chest in Fairy Town](gameplay.jpg)

![English movement tutorial during a bot match in Harbor Sunset](practice.jpg)

![Main menu showing the animated title and four animal characters](main-menu.jpg)
