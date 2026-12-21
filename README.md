# Bandit Beasts

![Red and Blue animal fighters contest a treasure chest in the Fairy Town arena](docs/review/hackathon-readme/classic-match.jpg)

<p align="center"><strong>Grab the treasure. Get it home. Watch your vault.</strong></p>

<p align="center">
  <a href="https://bandit-beasts.vercel.app/?lang=en"><strong>Play the browser demo</strong></a> ·
  <a href="#gameplay">Gameplay</a> ·
  <a href="#solana-devnet">Solana Devnet</a> ·
  <a href="#judge-walkthrough">Judge walkthrough</a> ·
  <a href="#run-locally">Run locally</a>
</p>

## The problem

Getting a group into the same multiplayer game can take longer than teaching the game itself. Everyone needs a copy, the group needs enough players, and newcomers often learn the rules while their friends are already fighting. Blockchain games can add wallet setup before players get to see what makes the game fun.

**Bandit Beasts, shown as ZoozDays in game, is a browser-based 3D multiplayer brawler.** Bring a treasure chest back to your team's vault while the other team tries to intercept you. A friend can join by room link, a solo player can learn with bots, and a collector can decide later whether to mint and trade an item on Solana Devnet.

> [!TIP]
> Start with **Practice** to try weapons and animal abilities against bots. For the treasure rules explained below, choose **Play Now → Classic Brawl**. The walkthrough also works as a read-only tour.

## Gameplay

### Classic Brawl puts the whole team on one objective

1. **Contest the drop.** A plane drops a chest into the arena. Both teams converge. A heavy chest slows its carrier, so a quick route home may need an escort.
2. **Carry, pass, or intercept.** The carrier brings the chest to the team's vault. A teammate can take a pass and run a different route. Opponents can knock the chest loose and take over as carrier.
3. **Punish an exposed vault.** Chasing the chest can leave your own vault open. An opponent who holds **E** at an unguarded enemy vault can raid it and set off an arena-wide alarm. A team ahead on points still has a reason to defend.
4. **Change the next fight.** Augment votes offer three cards at a time. A winning card can change team abilities or arena rules. Low gravity, for example, changes how players approach jumps and the edge of the map.
5. **Reach the score target.** Standard Squad matches target three points. If the clock runs out, the leading team wins. A tie at the top goes to sudden death.

A typical decision is whether to follow your teammate with the chest or stay near your vault. Two players chasing you can give your teammate a clear route to raid theirs. That trade-off gives attacks, movement, and team positioning a purpose beyond scoring knockouts.

<table>
<tr>
<td width="50%"><img src="docs/review/hackathon-readme/choose-your-beast.jpg" alt="Two players selecting their animals in the 3D locker room"><br><strong>Pick a role.</strong> The 27 animals support different jobs. The Bear can knock foes back with Ground Slam. The Cat can open an enemy vault faster.</td>
<td width="50%"><img src="docs/review/hackathon-readme/arena-vote.jpg" alt="Map voting screen with compatible Vietnamese arenas"><br><strong>Choose the arena.</strong> Share the room code to bring friends in. Players vote from maps that support the selected mode.</td>
</tr>
</table>

![A live Last Stand round above the water in the Cam Ranh Submarine arena](docs/review/hackathon-readme/last-stand.jpg)

*Last Stand at Cam Ranh Submarine. The arena can flood, so getting to high ground can decide the round.*

### Play your way

| Mode | What happens |
| --- | --- |
| **Classic Brawl** | Race for drops and score at your vault. Choose 4v4 Squad or four teams of two in Duo. |
| **Last Stand** | Stay in the arena as hazards eliminate rivals. Round wins earn stars. Reach three to win the match. |
| **Team Score** | Carry or move the scoring object into a team goal. The scoreboard tracks progress toward the target. |
| **Heist Rush** | Get the loot to an escape gate before the round ends while rivals contest the extraction. |
| **Chaos Lab** | Survive short rounds with rule changes such as low gravity or double knockback. |
| **Practice and Spectate** | Try weapons and abilities in the practice range, or watch a live room in Follow, Free, or Director view. |

Classic Brawl includes Fairy Town, Rail Yard, and Moon Base. The other competitive modes use a separate catalog of twelve Vietnamese arenas, including Cam Ranh Submarine. The map choices change more than the scenery. A rising tide in Last Stand can force players off low ground, while escape gates give teams a destination to contest in Heist Rush.

The game starts in English for first-time players. Vietnamese, Chinese, Japanese, and Korean are available under **Settings → Display**.

## Solana Devnet

**Solana is where eligible collectibles become wallet-owned assets and where the configured marketplace settles trades.** The game server handles the match, including movement, combat, treasure, and scores. A player can complete a whole match before making any decision about a wallet.

| Use case | What the player does | What the system records |
| --- | --- | --- |
| **Play as a guest** | Join a room or enter Practice. Earn and equip in-game rewards. | The server stores progression and inventory. |
| **Link a wallet** | Connect a supported wallet and approve a Sign-In With Solana message. | The server verifies the message, starts a wallet session, and can link guest inventory to the wallet profile. |
| **Mint a collectible** | Open **Inventory → Items**, choose an eligible item, and select **Mint**. | The configured server signer creates a Metaplex Core asset owned by the player's wallet. The game saves the asset address and transaction signature alongside the item. |
| **Sell at a fixed price** | A seller lists a minted item. A buyer approves the listed price in their wallet. | The configured marketplace program escrows the item, then transfers it to the buyer and settles payment. The server indexes the confirmed trade and refreshes the inventory. |
| **Bid in an auction** | A seller opens an auction. Another player signs a bid. | The program holds the bid's Devnet SOL in escrow. Settlement at expiry moves the asset and payment, and the game reflects that result. |

### From a match reward to wallet ownership

```mermaid
flowchart TB
    Match["Play a match · earn a reward"] --> Item["Game server records the inventory item"]
    Item --> Equip["Equip the item in game"]
    Item --> MintRequest["Choose Mint on an eligible item"]
    MintRequest --> Check["Game server checks signed-in wallet and item ownership"]
    Wallet["Player wallet signs a login message"] --> Check
    Check --> Core["Server signer creates the Core asset on Devnet"]
    Core --> Asset["Player wallet owns the asset"]
    Core --> Record["Game inventory saves asset address and transaction signature"]
    classDef game fill:#173b50,color:#f3f8ff,stroke:#58c4e5
    classDef wallet fill:#412e63,color:#fff7ff,stroke:#c4a5f6
    classDef chain fill:#16453b,color:#f1fff5,stroke:#69d5a8
    class Match,Item,Equip,MintRequest,Check,Record game
    class Wallet,Asset wallet
    class Core chain
```

<table>
<tr>
<td width="50%"><img src="docs/review/hackathon-readme/collectible-inventory.jpg" alt="Crates and rarity tiers in the Bandit Beasts inventory"><br><strong>Inventory.</strong> Crates group possible rewards by rarity. An eligible collectible in Items can be equipped or minted.</td>
<td width="50%"><img src="docs/review/hackathon-readme/solana-wallet-picker.jpg" alt="Solana Devnet wallet picker with supported wallets"><br><strong>Wallet prompt.</strong> The game opens this picker when the player chooses to connect a wallet.</td>
</tr>
</table>

### Fixed-price trade on Devnet

```mermaid
sequenceDiagram
    participant Seller as Seller wallet
    participant Buyer as Buyer wallet
    participant Program as Bandit Beasts market program
    participant Core as Metaplex Core
    participant Game as Game server and indexer
    Seller->>Program: Approve listing transaction
    Program->>Core: Escrow the listed asset
    Buyer->>Program: Approve purchase transaction
    Program->>Core: Transfer the asset to the buyer
    Note over Buyer,Program: Payment settles in the same purchase
    Buyer->>Game: Submit the transaction signature
    Game->>Program: Read confirmed trade events via RPC
    Game-->>Seller: Refresh the listing and inventory
    Game-->>Buyer: Show the item in inventory
```

**What a judge can verify.** A successful mint yields an asset address and transaction signature. For an on-chain sale, the purchase signature identifies the settlement, and the Core asset record identifies its owner. Select Devnet in the explorer when following either record. [Solana Devnet](https://solana.com/developers/docs/references/clusters) · [Metaplex Core ownership](https://www.metaplex.com/docs/smart-contracts/core)

**Which profile is running?** The public deployment can serve the wallet-free `vn_demo` profile in Vietnam. Use a server configured for `hackathon_full` with a funded Devnet signer to review the mint flow. The on-chain market requires the configured Anchor program as well. Test SOL on Devnet has no monetary value.

<details>
<summary>Voting program and match rules</summary>

The normal player vote is the free Augment vote. The game server counts it and applies the result. The repository also contains a separate `bb_vote` program and integration for optional paid spectator Chaos votes. In that flow, a spectator wallet signs a Devnet vote transaction, the program records paid votes per round, and the game server reads the totals when resolving an open vote. It is a separate showcase path from the active Augment loop and is outside the standard gameplay walkthrough below.

</details>

## Judge walkthrough

| Start here | Follow this path | Look for |
| --- | --- | --- |
| **Solo, no wallet** | Choose **Practice**. Move with WASD, punch with left click or **J**, and step onto a weapon station. | Try a weapon, switch animals, then reset the range to repeat the same setup. |
| **With a second player** | Choose **Play Now → Classic Brawl** and create a 4v4 room. Share the room code, ready up, then select your animals and vote for an arena. | Two browsers enter the same arena. Bots can fill empty slots. Try passing a chest to the other player. |
| **With a configured Devnet build** | Connect a Devnet wallet, sign in, and select **Mint** on an eligible item. With a second wallet, buy a listed item or bid on an auction. | The inventory updates after confirmation. Inspect the asset owner and transaction in the Devnet explorer. |

<table>
<tr>
<td width="50%"><img src="docs/review/hackathon-readme/main-menu.jpg" alt="English ZoozDays main menu with Play Now, Rooms, Practice and Inventory"><br><strong>Start here.</strong> The title screen has direct routes to matches, practice, and inventory.</td>
<td width="50%"><img src="docs/review/hackathon-readme/practice-range.jpg" alt="The practice range with English weapon labels and four training bots"><br><strong>Get comfortable.</strong> Pick up weapons from the pads and try them against training bots.</td>
</tr>
</table>

<details>
<summary>Desktop and touch controls</summary>

| Action | Default desktop input |
| --- | --- |
| Move and look | WASD and mouse. Click the arena to lock the cursor. |
| Jump and sprint | Space and Shift |
| Punch or swing a weapon | Left click or J |
| Grab, throw, or pass | Right click or K |
| Dive or charge | Ctrl or C |
| Use your animal's ability | F |
| Raid an enemy vault | Hold E |
| Vote for an Augment | 1, 2, or 3 |

Touch players steer with the virtual joystick, swipe to look, and use the action buttons. PC controls are remappable under **Settings → Controls**.

</details>

## Architecture

| Layer | Responsibility |
| --- | --- |
| [Web client](apps/web/) | Three.js, React Three Fiber, and TSL render the arena and handle keyboard, touch, wallet prompts, and UI. WebGPU is supported, with a WebGL2 fallback. Client-side prediction and interpolation smooth movement between updates. |
| [Game server](apps/server/) | Node.js runs the authoritative 60 Hz Rapier simulation and sends binary WebSocket snapshots. SQLite backs profiles, inventory, and indexed market views. |
| [Shared rules](packages/shared/) | Shared TypeScript definitions and codecs cover maps, abilities, Augments, and the network protocol. |
| [Solana programs](programs/) | The Anchor marketplace handles configured escrow and trade settlement. The voting program tracks its own rounds. [Metaplex Core minting](apps/server/src/chain/nft.ts) links eligible game items to wallet-owned assets. |

## Run locally

Use **Node.js 22+** and **npm 10+**. From the repository root, start the game server.

```bash
npm ci
npm run dev:server
```

Start the browser app in a second terminal.

```bash
npm run dev:web
```

Open [localhost:5173](http://localhost:5173). The server defaults to HTTP port 2567 and WebSocket endpoint `ws://localhost:2567/ws`. Set `PROFILE=vn_demo` in the root `.env` for wallet-free multiplayer.

<details>
<summary>Devnet setup and verification commands</summary>

Set `PROFILE=hackathon_full` and configure a Devnet RPC, funded server keypair, and the program settings for the features you want to demonstrate. The [environment example](.env.example) lists server settings. The [vote deployment script](scripts/deploy-devnet.sh) writes the root `.env`, so save any existing local settings before running it. See the [marketplace program notes](programs/bb-market/README.md) for the matching market program and its isolated local validator tests.

```bash
npm run typecheck
npm test
npm run build
npm run test:chain
```

Run the chain tests with the Solana local validator toolchain installed.

</details>

[Review the original match captures](docs/review/repository-showcase/report.md) · [Review the hackathon screenshots and verification](docs/review/hackathon-readme/report.md)


## License

Project source code and documentation are available under the [MIT License](LICENSE). Third-party assets, fonts, dependencies, and map data remain under their respective terms.

Vietnam arena geography includes data from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. See the [asset credits](apps/web/public/assets/polyfork/lineup/credits.txt) for the locker-room models.
