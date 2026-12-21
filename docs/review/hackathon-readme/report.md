# Hackathon submission review

The reviewed build merges `bb/ver-2` at `0ac7c0c` into `main` at `2c5144d` and includes the English default and completed English labels in the lobby and practice range. The eight README images are real Chrome captures of that merged build, from an isolated local game server. The Devnet wallet image is the connection prompt. No wallet was connected and no transaction was submitted during capture.

## Acceptance

| Criterion | Evidence |
| --- | --- |
| Merge the Version 2 history into `main` | The merge commit contains both the previous `main` and `bb/ver-2` tips. |
| Use English in the game | A fresh browser reporting `vi-VN` showed English. Saved Vietnamese still worked and `?lang=en` overrode it for the visit. |
| Make the core gameplay readable without launching the demo | The README explains the Classic Brawl match loop, alternatives, and judge walkthrough. The gallery covers the actual selection, vote, and match UI. |
| Document what Solana does in the project | Use cases describe the game server, wallet session, Core mint, and market settlement. The diagrams show mint and fixed-price purchase flows. |
| Show representative English screenshots | Reviewed the menu, locker-room lineup, map vote, live Classic Brawl and Last Stand, inventory, wallet picker, and practice range. |
| Add the team-approved MIT license | The root `LICENSE` contains the standard MIT text. The README credits third-party assets and OpenStreetMap data. |

**Acceptance estimate** — 100% (6/6) for the requested merge, language, documentation and licensing changes.

## Verification

| Check | Result |
| --- | --- |
| `npm ci` | Passed after updating dependencies to the merged lockfile. |
| `npm run typecheck` | Passed for the merged game, including the localization changes. |
| `npm run build` | Passed. Vite warned about an existing mixed import and the size of the Rapier chunk. |
| `npm test` | Passed all 77 suite runs. |
| `practice-range.test.ts` and `b-ui-i18n.test.ts` | Both passed on the merged checkout. |
| Live Chrome | Passed. Verified English and saved Vietnamese, the English URL override, the Last Stand room-to-match flow, eight-player Classic Brawl, and the English practice labels. |
| `git diff --check` and README relative links | Passed. |

The Devnet integration diagrams reflect the implementation. The local sessions verified the screens and generated no Solana transactions. The separate validator suites were outside this review.

## Renderer measurements

Chrome used an NVIDIA WebGPU adapter on the RTX 3050 Laptop GPU. Gameplay values are from sampled frames. The Last Stand frame interval comes from 60 animation frames at 1280 × 720.

| Capture | Draw calls | Triangles | Visible match slots | p50 / p95 frame interval |
| --- | ---: | ---: | ---: | --- |
| Classic Brawl, Fairy Town | 110 | 685,837 | 8 | — |
| Last Stand, Cam Ranh Submarine | 96 | 862,965 | 4 | 16.7 / 16.8 ms |
| Practice range | 84 | 322,578 | 5 | — |

No console or shader errors were recorded. Chrome warned about its Windows adapter preference and some missing vertex attributes in TSL geometry. The local app rendered and the browser completed the captured flows.

## Browser captures

![English main menu](main-menu.jpg)

![Live Classic Brawl match in Fairy Town](classic-match.jpg)

![Two players picking beasts in the locker room](choose-your-beast.jpg)

![Map voting before Last Stand](arena-vote.jpg)

![Live Last Stand match in Cam Ranh](last-stand.jpg)

![Practice range with English instructions and weapon labels](practice-range.jpg)

![English crate inventory](collectible-inventory.jpg)

![Solana Devnet wallet picker](solana-wallet-picker.jpg)
