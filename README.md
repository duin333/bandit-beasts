# Bandit Beasts

**Bandit Beasts is a 3D team brawler for friends who want to play together in a browser.** Share a private room link, pick an animal, and work together to bring treasure back to your vault. New players can learn the controls in a three-minute bot match, then join friends in a 4v4 match or a four-team match for pairs.

[Open the web build](https://bandit-beasts.vercel.app) · [How a match works](#how-a-match-works) · [Run locally](#run-locally)

## Who it is for

Getting friends into the same multiplayer match takes more work when everyone has to install a client or learn the controls during their first match. Bandit Beasts gives the host a room link to share, supports keyboard and touch controls, and gives newcomers a place to practice first. Hosts can add bots to fill empty slots in 4v4.

**For players in Vietnam**, the game offers a Vietnamese interface and in-game guide so groups can learn the rules and coordinate in the language they play in. The Vietnam demo lets friends play and vote on in-match Augments without setting up a crypto wallet. It disables Solana features, paid shop purchases, and paid votes.

## How a match works

1. **Claim the drop.** A plane drops one treasure at a time. Grab it and bring it back to your team's vault to score. Heavy treasure slows its carrier, and cursed treasure comes with penalties that make passing or covering the carrier worthwhile.
2. **Decide whether to escort or raid.** If opponents close in on the carrier, pass the treasure to a teammate with a clear route home. When opponents leave their own vault unguarded to chase the carrier, another teammate can break in and steal from it. A raid triggers an arena-wide alarm.
3. **Adapt mid-match.** Choose from 27 animals with distinct abilities and vote on Augments that can change your team's options or the arena itself. A low-gravity vote, for example, changes how teams approach the edge of the map.
4. **Reach the score target or lead when time expires.** Tied leaders go to sudden death, where the next point wins. If the tie persists, the game compares treasure deposited, vault raids, and knockouts in that order. A full tie ends in a draw.

### Game modes

| Mode | What to expect |
| --- | --- |
| Squad | Two teams of four. Bots can fill empty slots when enabled. |
| Duo | Four teams of two competing in the same arena. |
| Party | Three Duo rounds. The lowest-scoring team is eliminated after each round and can spectate. |
| Practice | A three-minute solo match with bots and an interactive tutorial. |
| Private / LAN | Share a six-character room code or a `?room=CODE` link. Private rooms can be password-protected. |
| Spectate | Watch live and press `Tab` to switch players. |

When a lobby has at least two human players, everyone except the host must mark themselves ready before the host can start.

### Controls

| Action | Default PC input |
| --- | --- |
| Move and look | `W` `A` `S` `D` and mouse. Click the arena to lock the cursor. |
| Jump and sprint | `Space` and `Shift` |
| Punch or swing a weapon | Left click or `J` |
| Grab, throw, or pass treasure | Right click or `K` |
| Dive or charge | `Ctrl` or `C` |
| Use your animal's ability | `F` |
| Deposit treasure or raid a vault | Hold `E` |
| Vote on an Augment | `1`, `2`, or `3` |
| Chat, emotes, and pings | `Enter` or `T`, `B`, and `G` |
| Quick settings and mute | `O` and `M` |
| Network diagnostics and prediction | `F3` and `F4` |

You can remap PC controls under **Settings → Controls**. On phones and tablets, use the left virtual joystick to move, swipe on the right to look around, and use the on-screen action buttons.

### Animals, Augments, and arenas

- **27 animals.** Five are available at the start. Unlock the rest with coins earned through matches, levels, and challenges. Abilities include dashes, shields, stealth, knockback, and support effects.
- **Eight pickup weapons.** Arena pickups such as frying pans and oversized lollipops change your reach and knockback.
- **50 Augments.** Each vote presents three choices. Team Augments change what your team can do. Arena Augments can create conditions such as fog, slippery floors, or low gravity.
- **12 built-in arenas.** Hazards include conveyor belts, collapsing bridges, and launch pads. The map editor lets players build and share their own symmetrical arenas.

## Progression and Solana Devnet

Play matches and complete challenges to earn XP and coins, unlock animals, and customize your profile. Cosmetics such as skins, nameplates, and visual effects do not increase combat stats. Players can also revisit matches with replays or watch the last few seconds before a ring-out with the killcam. Hosts can use an OBS overlay when streaming.

The **`hackathon_full`** profile enables the Solana Devnet showcase. It supports Sign-In With Solana, Metaplex Core minting, and a peer-to-peer market with fixed-price listings and auctions. It also enables Devnet-funded voting options. Devnet SOL is for testing and the game does not charge real assets.

1. Set a supported wallet such as Phantom, Solflare, or Backpack to **Solana Devnet**, then connect and sign in. Use the in-game faucet shortcut or the [Solana faucet](https://faucet.solana.com) for test SOL.
2. Win matches to earn chests, and use a key of the matching tier to open one. There are ten chest types with fifteen collectibles each. Play challenges for keys or use Lucky Wheel tickets for a chance at rewards.
3. Open **Inventory** to equip a collectible, or use **Mint** on a supported item to send it to your wallet. Use **Market** to browse fixed-price listings and auctions.

## Run locally

Requires **Node.js 22+** and **npm 10+**. From the repository root, install dependencies and start the server in the first terminal.

```bash
npm install
npm run dev:server
```

In a second terminal, start the browser client.

```bash
npm run dev:web
```

Open [localhost:5173](http://localhost:5173). The server listens on `http://localhost:2567` and `ws://localhost:2567/ws` by default.

To preview the Vietnam demo locally, set `PROFILE=vn_demo` in the root `.env` before starting the server. Without an explicit profile, the server selects `vn_demo` when it receives the `CF-IPCountry: VN` header and otherwise selects `hackathon_full`.

### Local testing shortcuts

| URL or setting | Purpose |
| --- | --- |
| `/?room=ABCDEF` | Prefill a room code. |
| `/?viewer=animals` | Preview animal models and animations. |
| `/?menuedit` | Edit the main-menu background scene layout. |
| `/?admin` | Preview test loadouts. To grant test inventory on a local server, set `ENABLE_ADMIN_GRANT=1` before starting it. |
| `DEMO_FAST=1` | Bring forward the Augment votes and arena events for a short walkthrough. |

## Configure Solana Devnet

For on-chain testing, install Solana CLI 2.x with `solana`, `solana-keygen`, and `cargo-build-sbf`. In a Bash shell, run the deployment script from the repository root. The script writes the root `.env`, so save any existing settings you want to reuse first.

```bash
bash scripts/deploy-devnet.sh
```

Restart the server after configuring the Devnet program and server wallet. The script deploys the voting program. Marketplace features that use the separate market program also require that program's configuration.

| Setting | Purpose |
| --- | --- |
| `PROFILE` | Force `vn_demo` or `hackathon_full`. |
| `PORT` | HTTP and WebSocket port. Defaults to `2567`. |
| `PUBLIC_URL` | Public origin used for NFT metadata and as a fallback when building web SEO metadata. |
| `SEO_SITE_URL` | Preferred public site origin for the web build. Rebuild after changing it so the canonical URL and sitemap update. |
| `SOLANA_RPC`, `SOLANA_CLUSTER` | RPC endpoint and cluster used for on-chain testing and explorer links. |
| `BB_VOTE_PROGRAM_ID` | Voting program ID. The server can use its memo flow when the program ID is absent. |
| `BB_MARKET_PROGRAM_ID` | Override the marketplace program ID for your deployment. |
| `SERVER_KEYPAIR`, `TREASURY_PUBKEY` | Server keypair path and treasury public key. |
| `AUTH_SECRET` | Secret used to sign wallet sessions. The server generates and stores one when omitted. |
| `MATCH_SECONDS` | Override the match duration. |
| `NET_LAG_MS` | Simulate network latency for local testing. |
| `MAX_ROOMS` | Maximum concurrent rooms per server. Defaults to `40`. |

## Architecture and checks

The browser client uses Three.js and Vite. The Node.js server runs the authoritative Rapier3D simulation at 60 Hz and sends binary snapshots over WebSocket. The client uses prediction and interpolation for movement. SQLite stores progression, cosmetics, inventory, and market data.

| Path | Responsibility |
| --- | --- |
| `apps/web/` | Browser client, rendering, controls, localization, and wallet integration |
| `apps/server/` | HTTP and WebSocket services, matches, bots, replays, storage, and Solana integration |
| `packages/shared/` | Shared game rules, animal abilities, maps, Augments, simulation, and protocol |
| `programs/` | Solana programs |
| `scripts/` | Deployment and local testing scripts |

```bash
npm run typecheck
npm test
npm run build
npm run test:chain
```

Run the chain tests with the Solana local validator toolchain installed.

## Troubleshooting

| Issue | What to check |
| --- | --- |
| The host cannot start the match | Ask everyone except the host to mark themselves ready. |
| The mouse will not lock | Click inside the arena. Press `Esc` to release the cursor. |
| The game stutters or the device heats up | Lower graphics quality and try dynamic resolution or thermal mode in **Settings → Graphics**. |
| Wallet is connected but sign-in is required | Reconnect and sign again to renew the wallet session. |
| Mint or payment fails | Check that the active profile supports Solana, the wallet is on Devnet, and the server's keypair and treasury are configured. |
