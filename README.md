# Bandit Beasts

**A Solana party brawler where friends steal treasure, build a collection, and let the crowd join the match.**

[Play the web demo](https://bandit-beasts.vercel.app/) · [Download the Android APK](https://bandit-beasts-downloads.vercel.app/) · [Byte game specification](docs/byte-game.md)

Bandit Beasts is a real-time 3D multiplayer game built with TypeScript, Three.js, Rapier, and Solana. Players work in teams to carry treasure home, protect a teammate, or raid another team's vault. Spectators can watch, vote for events, and use the configured Solana support flow to affect a match.

The project is a **devnet prototype**. Use test SOL only. Playing a normal match does not require a wallet.

## Quick demo

1. Open the [web demo](https://bandit-beasts.vercel.app/) and choose **Play Now**.
2. Choose **Duo 4×2** for four teams of two, or **4v4** for two teams of four.
3. Enable bot fill to try a full match alone, choose an animal, and start a room.
4. Pick up treasure, carry it to your team's selling ring, and protect the carrier. The standard target is three treasures.
5. Open **Inventory**, **Shop**, or **Solana Market** to explore progression and collecting.
6. Connect a Solana wallet only when trying wallet-dependent features. Select **devnet** in the wallet and use test SOL.

The live deployment and downloadable APK can be updated separately. A public download link does not imply that its APK matches the latest Git commit.

### Mobile access

- **Android:** download and install the APK from the link above. The app packages the web game with Capacitor and connects to the game server.
- **iPhone/iPad:** open the web demo in Safari, choose **Share → Add to Home Screen**, and play in landscape.
- The repository also contains a Capacitor iOS project. Building and signing an iOS app requires macOS, Xcode, and appropriate Apple signing.
- **Track eligibility:** the current mobile client is a Capacitor web-based app. It should not be described as a separate Kotlin/React Native game or assumed to qualify for a track that excludes wrapped web apps.

## Gameplay

### Team objectives

Find the dropped treasure, bring it to your vault's selling ring, and sell it to score. Teammates can protect the carrier, pass treasure to each other, defend their base, or hold the interaction action near an enemy vault to raid it.

Combat uses punches, grabs, throws, dives, animal skills, and temporary weapons. Getting knocked off the arena interrupts a treasure run. Match settings, mode rules, and core effects can change the pace of play.

### Modes and systems

| System | What is in the code |
| --- | --- |
| Squad | Two teams of four with optional bot fill. |
| Duo | Four teams of two. |
| Party | A multi-round elimination variant. |
| Practice | A bot match with guided controls. |
| Animals | 27 animal definitions, passives, and active skills. |
| Cores / augments | Team and arena effects that change a match; vote rules and timings are controlled by the server. |
| Arenas | Built-in maps, day/night variants, and a custom map editor. |
| Combat | Eight temporary melee weapon types, knockback, ragdolls, and ledge interactions. |
| Progression | Coins, experience, unlocks, daily/weekly challenges, and match history. |
| Spectating | Follow cameras, fan interactions, event votes, support effects, and an OBS overlay. |
| Collecting | Ten crate types, five key tiers, a 150-item catalog, rarity, and collectible serial/provenance fields. |
| Replay | Server recordings and client replay/killcam support. |

Equipped collectible visuals are cosmetic. Spectator-triggered effects and temporary combat weapons are gameplay systems, so they are separate from cosmetic ownership.

### Controls

| Action | Default desktop input |
| --- | --- |
| Move / look | WASD / mouse |
| Jump / run | Space / Shift |
| Punch / grab or pass treasure | Left mouse / right mouse |
| Dive / animal skill | Ctrl / F |
| Interact with a vault | E |
| Vote for a displayed core | 1, 2, or 3 |
| Ping / quick chat / emotes | G / Q / V |
| Sound / performance overlay | M / F3 |
| Release mouse capture | Esc |

Controls can be changed in Settings. On touch devices, use the left joystick, swipe the right side to look, and use the action buttons. The **coin/vault button** is the touch equivalent of **E**.

## Solana integration

The game separates fast server-authoritative gameplay from wallet and transaction processing.

| Feature | Implementation and boundary |
| --- | --- |
| Wallet sign-in | Wallet connection and Sign-In With Solana (SIWS), with server verification and persistent session signing. |
| Keys and cosmetics | Wallet payments use SOL transfers and memos; server verification is required before granting paid content. |
| Spectator support | Donation intents, nonces, transaction verification, optional host/treasury splitting, and match effects. A custom program path and a transfer-plus-memo fallback are present. |
| Custom program | Anchor/Rust `bb_vote` provides vote rounds, paid votes, finalization, withdrawal, and donation instructions. |
| NFT minting | Optional Metaplex Core minting needs a funded **devnet** server signer and reachable metadata URLs. Inventory ownership alone does not mean an item has been minted on-chain. |
| Marketplace | Fixed-price listing/purchase and auction inventory logic are implemented. Fixed-price purchases verify a treasury payment before transferring the in-game inventory record. This is not a fully audited, trustless secondary-market settlement system. |

**Marketplace scope:** the UI displays a 5% fee, but that label is not evidence of a completed on-chain seller payout. Auction bids and inventory settlement should not be presented as escrowed SOL or automatic on-chain NFT transfers. See [the public repository review](docs/PUBLIC_REPOSITORY_REVIEW.md) for the review boundaries.

### Program address

The source-configured `bb_vote` address, verified as an executable devnet program on November 29, 2026, is:

```text
5L4X1YPo4rqwHXxeR8JE2PJXzn7xqaqCfbXZYtxXLvUZ
```

- [View this address on Solana Explorer (devnet)](https://explorer.solana.com/address/5L4X1YPo4rqwHXxeR8JE2PJXzn7xqaqCfbXZYtxXLvUZ?cluster=devnet).
- The address above matches [Anchor.toml](Anchor.toml) and [the Rust program declaration](programs/bb_vote/src/lib.rs).
- A read-only `getMultipleAccounts` query at devnet slot `527447683` returned `executable: true` and the upgradeable BPF loader as owner. This verifies that an executable program account exists at this address; it does not verify the deployed binary against a reproducible build or exercise a transaction.
- The deployment example has been aligned with this address. A deployed server still needs its own correct `BB_VOTE_PROGRAM_ID` and signer configuration.
- [Deployment script](scripts/deploy-devnet.sh) and [program-ID sync script](scripts/sync-program-id.sh) are provided for the team's own devnet setup.

### Payment checks

The transfer verifier checks a successful confirmed transaction, the expected memo, recipient, minimum amount, and expected payer where supplied. Payment nonces/signature storage limit reuse. The donation path also checks host/treasury transfers and the transaction age.

These checks do not constitute a security audit. Do not use real funds or deploy this prototype to mainnet.

## Run locally

### Requirements

- **Node.js 22.13+ or Node.js 24**, including the built-in `node:sqlite` module.
- npm and Git.
- A browser with WebGL support.
- Java 21 and the Android SDK only if building the Android APK.
- Rust, Anchor/Solana build tools, and Bash only for program development or local-validator tests.

### Install

```bash
git clone https://github.com/duin333/bandit-beasts.git
cd bandit-beasts
npm ci
```

### Start a local game

Use two terminals from the repository root:

```bash
# Terminal 1: HTTP and WebSocket game server
npm run dev:server
```

```bash
# Terminal 2: Vite web client
npm run dev:web
```

Open the Vite URL shown in the terminal, normally **http://localhost:5173**. The server defaults to **http://localhost:2567** and **ws://localhost:2567/ws**. Vite proxies the game API and WebSocket requests to the local server. If the web port is occupied, use the next URL printed by Vite.

A wallet is optional for gameplay. Configure the Solana values below only when testing chain-dependent features.

### Environment configuration

Copy `.env.example` to `.env` at the repository root if server configuration is needed:

```bash
# macOS / Linux / Git Bash
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `PORT` | Server port; default `2567`. |
| `PROFILE` | `hackathon_full` enables the devnet feature profile; `vn_demo` disables wallet/paid features. If unset, the server can select a profile using the country header. |
| `PUBLIC_URL` | Public backend origin for metadata and links; local example: `http://localhost:2567`. |
| `SOLANA_CLUSTER` | Explorer cluster; use `devnet`. |
| `SOLANA_RPC` | Solana RPC; the default is the public devnet endpoint. Do not use mainnet or private RPC credentials in public files. |
| `BB_VOTE_PROGRAM_ID` | Program address for the custom on-chain path. |
| `SERVER_KEYPAIR` | Secret server signer or an absolute JSON signer-file path, loaded only on the backend. Never commit it. |
| `TREASURY_PUBKEY` | Public treasury address for verified payments. This is a public key, not a secret key. |
| `AUTH_SECRET` | SIWS session-signing secret. If absent, the server persists a generated value in SQLite. |
| `BB_DB` | SQLite file path; default `apps/server/src/data/bb.sqlite`. Use persistent storage for hosted servers. |
| `MATCH_SECONDS` | Optional match-duration override. |
| `MAX_ROOMS` | Maximum room count for a server instance. |

For a separately hosted frontend or APK, set this **before building** the web bundle:

```text
VITE_SERVER_URL=wss://game-server-production-cbbc3e64.up.railway.app/ws
VITE_SOLANA_RPC=https://api.devnet.solana.com
```

Vite reads app-local env files such as `apps/web/.env.local`, or variables exported in the build process. **Every `VITE_*` value is public in the compiled frontend. Never put a signer, auth secret, or private RPC token there.**

When using a signer file, prefer an **absolute path**. The current loader resolves relative paths from the `apps/` directory; a root-level `keys/server.json` produced by the deployment helper therefore needs its path adjusted in your private configuration.

### Build and serve

```bash
npm run typecheck
npm run build
npm run start -w @bb/server
```

The web build is written to `apps/web/dist`. The backend can serve that build and the game WebSocket from one process. Alternatively, host the frontend on Vercel and run the persistent WebSocket/SQLite backend on a server such as Railway. Vercel's static frontend is not the game simulation server.

### Build the original Android app

Build the web bundle with a reachable `VITE_SERVER_URL`, then sync Capacitor:

```bash
npm run mobile:android
cd apps/web/android
./gradlew assembleDebug
```

On Windows, use `./gradlew.bat assembleDebug` for the last command.

Output: `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`.

For CI, see [Build Android APK](.github/workflows/android-apk.yml) and [Mobile builds](.github/workflows/mobile-build.yml). Set the WebSocket server URL in the workflow input/environment. Debug APKs are suitable for testing; distribution signing and store submission are separate steps.

## Testing

```bash
npm run typecheck
npm run build
npm test
```

`npm test` runs the default server test suite. Longer drop-distribution tests use `npm run test:slow -w @bb/server`.

Focused examples from the repository root:

```bash
node --import tsx apps/server/test/smoke.test.ts
node --import tsx apps/server/test/db-schema.test.ts
node --import tsx apps/server/test/b1-loot-drops.test.ts
node --import tsx apps/server/test/donate.test.ts
```

Optional chain tests require a **local validator**, the Solana build tools, and Bash:

```bash
npm run test:chain
```

Run tests with an isolated database and without real signing credentials. The `?admin` developer mode grants artificial unlocks/inventory; it is a demo/test tool, not proof of earned ownership or successful minting. Restrict it to isolated testing rather than treating it as a production authorization mechanism.

### Review on November 29, 2026

At source commit `577ff35`, server/web typechecks, the production web build, and the four focused test groups above passed during the documentation review. This does not mean the complete default suite, a physical-device wallet flow, seller payouts, or a new Byte-platform run were re-tested. Full details are in [the review notes](docs/PUBLIC_REPOSITORY_REVIEW.md).

## Byte integration

The Byte adapter is separate from ordinary keyboard/touch gameplay:

- HTTP deployment/state/action routes are under `/api/byte/`.
- Agents send discrete tactical commands; the game server drives their character in the real-time arena.
- Start/state/action formats and the public backend URL are documented in [docs/byte-game.md](docs/byte-game.md).
- The adapter includes a watch route for the live arena.

Having the adapter and a spec in this repository does **not** establish that the game has been submitted in Byte's **My games** or completed a full Byte run. Platform-run evidence and a video of Byte playing must be supplied separately for that track.

## Built before and during the hackathon

This is an **existing project**, not a claim that the entire game was created during the event. Dates below use **Vietnam time (UTC+7)**. The evidence is the Git history; merge commits and reverted experiments are not counted as additional shipped features.

### Before November 27, 2026

The November 21–25 history already contains the npm workspace, shared protocol, authoritative game server, Three.js client, Anchor `bb_vote` program, initial wallet/NFT integration, binary snapshots, client prediction, assets, map/editor work, and persistence.

Examples: [`53d8b3f`](https://github.com/duin333/bandit-beasts/commit/53d8b3f), [`e4ddaef`](https://github.com/duin333/bandit-beasts/commit/e4ddaef), [`b8ed8d1`](https://github.com/duin333/bandit-beasts/commit/b8ed8d1), [`682c88d`](https://github.com/duin333/bandit-beasts/commit/682c88d), [`e13de80`](https://github.com/duin333/bandit-beasts/commit/e13de80).

### November 27–29, 2026

| Date | Work added or improved | Commit evidence |
| --- | --- | --- |
| Nov 27 | Bot training/navigation, physics polish, and UI/test improvements. | [`b66aeca`](https://github.com/duin333/bandit-beasts/commit/b66aeca) |
| Nov 27 | Desktop/mobile hub redesign, animated emotes, vault-score/camera/movement fixes, and production checkbox rendering. | [`4575626`](https://github.com/duin333/bandit-beasts/commit/4575626), [`1d79b3c`](https://github.com/duin333/bandit-beasts/commit/1d79b3c), [`593d764`](https://github.com/duin333/bandit-beasts/commit/593d764), [`5870b8e`](https://github.com/duin333/bandit-beasts/commit/5870b8e) |
| Nov 28 | Expanded cores and animal skills, weapon/VFX work, progression, avatars, and relational SQLite storage. | [`b65f8d7`](https://github.com/duin333/bandit-beasts/commit/b65f8d7) |
| Nov 28 | Crates, keys, item catalog, lucky wheel, marketplace, mobile controls/PWA/Android packaging, and spectator support fixes. | [`36b320e`](https://github.com/duin333/bandit-beasts/commit/36b320e), [`ffb068f`](https://github.com/duin333/bandit-beasts/commit/ffb068f), [`422e1c6`](https://github.com/duin333/bandit-beasts/commit/422e1c6), [`7d5e737`](https://github.com/duin333/bandit-beasts/commit/7d5e737) |
| Nov 28 | NFT-skin verification retries, chat fixes, and treasure-selling/timeout behavior. | [`adb60b1`](https://github.com/duin333/bandit-beasts/commit/adb60b1), [`ede7168`](https://github.com/duin333/bandit-beasts/commit/ede7168) |
| Nov 29 | Byte tactical adapter, Polyfork maps, combat VFX, mobile lifecycle/wallet support and CI. | [`4fbfd9f`](https://github.com/duin333/bandit-beasts/commit/4fbfd9f), [`c7ab1e8`](https://github.com/duin333/bandit-beasts/commit/c7ab1e8) |
| Nov 29 | Collectible serial/provenance checks, equipped-item sockets, NFT thumbnail rendering, and stream-drop regression evidence. | [`577ff35`](https://github.com/duin333/bandit-beasts/commit/577ff35) |

The earlier Rust program is explicitly part of the pre-event foundation. New marketplace or spectator features should not be used to relabel that original program as newly written during the hackathon.

## Repository map

```text
apps/web/             Three.js/Vite game, UI, PWA, and Capacitor Android/iOS projects
apps/server/          HTTP/WebSocket server, game simulation, chain integration, SQLite
packages/shared/     Animal/core/item definitions, protocol, codecs, shared logic
programs/bb_vote/     Anchor/Rust Solana program
scripts/             Asset tools, local-validator tests, devnet deployment helpers
docs/byte-game.md    Byte game API specification
docs/reviews/b1/     Loot/socket/stream-drop evidence from checkpoint B1
```

## Screenshots and review evidence

![Inventory with collectible serial information](docs/reviews/b1/browser/inventory-serial.png)

[Marketplace screenshot](docs/reviews/b1/browser/market-serial.png) · [Equipment gallery](docs/reviews/b1/browser/index.html) · [B1 verification report](docs/reviews/b1/README.md)

Historical planning documents in `docs/` include Vietnamese design notes. They describe plans and experiments as well as implemented work; use the current source, this README, and linked test evidence to distinguish them.

## Assets and licensing

The source references Kenney, Quaternius, Polyfork, font packs, and supplied character/art/audio assets. The repository does not currently provide a complete third-party license/provenance bundle or a root source-code license.

**Public visibility is not a blanket permission to reuse or redistribute every asset.** Confirm each asset's license, retain required notices, and obtain permission for supplied/designer-made artwork before redistributing it. The review also flags animal-head packs, menu music, and any designer-made penguin art for source/permission confirmation; it does not assign a license on the author's behalf.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Wallet or paid buttons are unavailable | Check `PROFILE`, devnet wallet selection, and the backend's configured treasury/program. |
| A paid action or mint fails | Use test SOL, check the backend signer/RPC/metadata URL, and inspect the server logs. Do not repeatedly retry a real payment. |
| The host cannot start a room | Other human players must be ready. |
| The APK opens but cannot join a match | Build with a public `wss://…/ws` URL; `localhost` on a phone refers to that phone. |
| A local browser connects to an older server | Remove a previously saved `?server=` override or the `bb.serverUrl` localStorage entry, then reload. |
| Frame rate drops | Lower graphics/shadow quality, enable dynamic resolution or thermal mode, and compare FPS with network latency separately. |
| A deployment shows older code | Check its commit/build and reload the PWA/service worker; local source, backend, web deployment, and APK are separate artifacts. |
