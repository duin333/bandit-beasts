# Bandit Beasts

![Red and Blue animal fighters contest a treasure chest in the Fairy Town arena](docs/review/repository-showcase/gameplay.jpg)

**Bandit Beasts is a 3D multiplayer brawler you can play with friends in a browser.** Pick an animal, grab treasure before the other team, and protect your carrier on the way back to your vault. Leave your own vault open and your opponents can raid it.

[Play in your browser](https://bandit-beasts.vercel.app) · [How to play](#how-to-play) · [Run locally](#run-locally)

## How to play

1. **Start with Practice.** Play a three-minute bot match to learn movement, attacks, and treasure delivery.
2. **Invite friends.** Host a private room and share its link or six-character code. In rooms with at least two human players, everyone except the host must mark themselves ready before the match can start.
3. **Win the treasure race.** A plane drops treasure into the arena. Deliver it to your vault, pass it to a teammate under pressure, or raid an unguarded enemy vault. Mid-match Augment votes can change team abilities and arena conditions.

| Mode | Players |
| --- | --- |
| Squad | Two teams of four. The host can fill empty slots with bots. |
| Duo | Four teams of two in one arena. |
| Party | Three Duo rounds with elimination between rounds. |
| Practice | One player with bots and an interactive tutorial. |

Choose from 27 animals, each with a distinct ability. Earn XP and coins from matches and challenges to unlock more animals and customize your profile. Built-in arenas include hazards such as collapsing bridges and launch pads. You can also build and share symmetrical arenas with the map editor.

### Controls

| Action | Default PC input |
| --- | --- |
| Move and look | WASD and mouse. Click the arena to lock the cursor. |
| Jump and sprint | Space and Shift |
| Punch or swing a weapon | Left click or J |
| Grab, throw, or pass | Right click or K |
| Dive or charge | Ctrl or C |
| Use your animal's ability | F |
| Deposit treasure or raid a vault | Hold E |
| Vote for an Augment | 1, 2, or 3 |

Remap keys under **Settings → Controls**. On touchscreens, move with the virtual joystick, swipe on the right to look, and use the on-screen action buttons. The game has English and Vietnamese interfaces.

## Run locally

Use **Node.js 22+** and **npm 10+**. Run these commands from the repository root.

```bash
npm ci
npm run dev:server
```

In a second terminal, start the web client.

```bash
npm run dev:web
```

Open [localhost:5173](http://localhost:5173). The server defaults to port 2567 and serves WebSocket connections at `ws://localhost:2567/ws`.

Set `PROFILE=vn_demo` in the root `.env` for the wallet-free demo with free Augment voting. With no explicit profile, the server selects `vn_demo` for requests with a `CF-IPCountry: VN` header and otherwise selects `hackathon_full`.

### Solana Devnet showcase

The `hackathon_full` profile supports wallet sign-in, Metaplex Core collectibles, fixed-price listings, auctions, and Devnet-funded voting. Switch your wallet to **Solana Devnet** before testing these features. Devnet SOL is for testing.

For a local on-chain setup, install Solana CLI 2.x with `solana`, `solana-keygen`, and `cargo-build-sbf`. Back up any local settings before running [`bash scripts/deploy-devnet.sh`](scripts/deploy-devnet.sh), which writes the root `.env` and deploys the voting program. Restart the server after deployment. Configure `BB_MARKET_PROGRAM_ID` separately if you deploy your own market program. See [`.env.example`](.env.example) for the available settings.

## Project structure

| Path | Responsibility |
| --- | --- |
| [`apps/web`](apps/web/) | Vite and Three.js client, controls, localization, and wallet integration |
| [`apps/server`](apps/server/) | Authoritative Rapier3D simulation, WebSocket sessions, bots, replays, and SQLite storage |
| [`packages/shared`](packages/shared/) | Shared rules, maps, animal abilities, Augments, and network protocol |
| [`programs`](programs/) | Solana programs for voting and the marketplace |

```bash
npm run typecheck
npm test
npm run build
```

Run `npm run test:chain` with the Solana local validator toolchain installed. See the [screenshot and verification report](docs/review/repository-showcase/report.md) for capture details.
