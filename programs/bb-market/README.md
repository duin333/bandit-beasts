# bb-market

Anchor 0.30.1 marketplace for registered Bandit Beasts Metaplex Core assets.
Program ID: `6bfuqxsYX7Vgg3TAc91PE5TDcAEvnes3kviQiGryqBB6`.

The program escrows the actual NFT in a listing PDA and actual SOL in auction/offer
accounts. A sale transfers the asset and distributes 350 bps atomically. An active
server-attested referral receives half the fee; the seller receives the remainder
after the total fee. Config initialization requires the program upgrade authority.

From the repository root, with npm dependencies installed and the operator's
matching ignored `keys/server.json` and `keys/bb-market-program.json` available:

```bash
rustup toolchain install nightly-2025-02-01 --profile minimal
bash scripts/test-market-localnet.sh
```

The launcher uses Anchor 0.30.1, SBF tools v1.52, Node 24 and Agave 3.1.10 when
installed. Cargo.lock retains BLAKE3 1.5.5 and proc-macro2 1.0.94 for compatibility
with this Anchor release. It clones the Core program from Devnet into its isolated
validator, funds local test actors from genesis, and explicitly selects localnet.
It does not deploy to Devnet. The complete auction test waits at least five minutes
and exercises the real +60 second extension and resale cooldown.

Artifacts and evidence:

- `target/deploy/bb_market.so`: compiled SBF artifact, ignored by Git.
- `target/idl/bb_market.json`: compiled IDL; synced by `scripts/sync-market-idl.mjs`
  to `packages/shared/src/bb-market-idl.json`.
- `docs/reviews/track-b/market-anchor-report.json`: successful transaction checks.
- `docs/reviews/track-b/market-validator.log`: last 200 validator log lines, also
  retained on failure.

`apps/server/test/market-codec.test.ts` compares all 13 instructions and their
account privileges against the generated IDL. These tests establish contract and
codec behavior; the server indexer, wallet UI and Devnet release have separate
acceptance criteria in `tasks/todo.md`.
