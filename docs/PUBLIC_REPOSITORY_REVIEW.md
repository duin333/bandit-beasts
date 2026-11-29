# Public repository review — November 29, 2026

Source baseline: `577ff35dba98080fbee9ea73d25a86e545b15e8e`. This review covers documentation, public-file hygiene, build checks, and selected regression tests. It is not a complete security audit or a fresh deployment.

## Verified

- GitHub reported `duin333/bandit-beasts` as **public**, with `main` as its default branch.
- Server and web TypeScript checks passed.
- The production Vite build passed. A large-chunk warning remains; a successful build is not an FPS or mobile-performance guarantee.
- Focused server tests passed: `smoke`, `db-schema`, `b1-loot-drops`, and `donate`. Signing credentials were removed from the test environment and storage was isolated.
- A read-only Solana devnet query at slot `527447683` returned the configured program `5L4X1YPo4rqwHXxeR8JE2PJXzn7xqaqCfbXZYtxXLvUZ` as **executable**, owned by the upgradeable BPF loader. The address agrees with `Anchor.toml` and `programs/bb_vote/src/lib.rs`. The stale public address in `deploy/.env.example` was corrected.
- A pattern scan examined **917 historical text blobs** reachable from local Git refs. No matching private-key PEM blocks, recognised provider-token patterns, inline long secret assignments, tracked signer keypair files, or private env/database paths were detected. Secret values were not printed or included in this report.

## Privacy safeguards

Git ignores now cover local env variants, Vercel credentials/configuration, signing keys, keypair JSON files, databases, common credential files, local assistant directories, recordings/output/log directories, and generated teamwork prompts. Safe example env files and the existing web production file containing only public SEO configuration remain available.

Docker build-context exclusions cover the important env/signer/database categories, so a local image build does not accidentally copy a development database or secret from the `apps/` tree. Deployment tooling must also use its own secret store and appropriate upload exclusions.

The internal file matching `teamwork_prompt_*.md` was removed from the current Git index while preserving the local copy. **Ignore rules and a new commit do not remove an older public copy from Git history.** No history rewrite was performed. If a real credential is discovered later, revoke/rotate it first and coordinate any history cleanup with collaborators.

The scan is a limited pattern check. It does not prove that all arbitrary strings, screenshots, binary assets, metadata, third-party logs, or previously published deployments are free of private information.

## Remaining technical and submission checks

| Area | Evidence and next check |
| --- | --- |
| Deployed program | Executable account existence was checked. Reproducible binary/source equivalence, authority configuration, and a new transaction were not checked. Confirm the hosted server uses the same program ID. |
| Signer-file path | `apps/server/src/chain/chain.ts` resolves a relative signer path from `apps/`, while the deployment helper creates root-level `keys/`. Use an absolute file path or a backend secret-store value until the path conventions are aligned. |
| Marketplace payout | `apps/server/src/index.ts` verifies a fixed-price treasury payment, while `apps/server/src/storage/lootstore.ts` updates inventory ownership. These paths do not establish an automatic seller SOL payout or an on-chain NFT resale transfer. Do not claim complete escrow/settlement from a 5% UI fee label. |
| Auctions | Bids and expiry handling are recorded in SQLite. A bid is not evidence that SOL has been escrowed on-chain. |
| Developer grants | The `adminGrant` message and `?admin` tooling grant artificial inventory/unlocks. They need production access control before real-value use. No authorization redesign was made in this documentation pass. |
| Mobile | The current client uses Capacitor (`apps/web/capacitor.config.ts`). It is a packaged web game with mobile wallet/lifecycle code; a generated APK alone does not satisfy a native-only prize track. |
| Byte | The HTTP adapter and `docs/byte-game.md` exist. A platform submission, completed Byte run, and video of Byte playing remain separate evidence. |
| Video | The edited submission video is a separate deliverable. Add its actual accessible hosted URL to the submission; a local file path is not a judge-accessible video link. |
| Licensing | No root source-code license or complete bundled third-party notices were found. Public visibility does not itself grant redistribution rights. Confirm supplied character/art/audio rights and add the appropriate license/notices with the rights holders' approval. |

## Asset provenance to confirm

- **Kenney:** UI, icons/input prompts, fonts, props, audio, and other pack-derived assets are referenced by `scripts/build-assets.py`. Preserve the license for each actual source pack; a source comment alone is not a complete license bundle.
- **Quaternius:** animation/model processing is referenced by `scripts/build-rig.py` and the planning notes. Keep the actual pack's license with redistributed outputs.
- **Polyfork:** locally fetched assets are under `apps/web/public/assets/polyfork`; download provenance is in `scripts/fetch-polyfork.mjs`. Confirm the relevant asset/kit redistribution terms.
- **Fonts:** planning notes reference Baloo 2, Be Vietnam Pro, and Kenney Future. Include the relevant OFL/pack notices where required.
- **Supplied animal-head packs and menu music:** `docs/KE_HOACH_NANG_CAP_V2.md` records missing license evidence for `Pack001 Animal Head Pack` and `menu theme.wav`. A decision to use an asset does not establish redistribution permission.
- **Designer-made artwork, including any penguin designs:** confirm authorship and permission for the actual files used. This review did not establish a standalone penguin asset license and does not declare every animal/NFT image to be owned by the project.

## Deliberately unchanged

No mainnet transaction, paid mint, deployment, repository-visibility change, database reset, source-code-license selection, asset removal, or Git-history rewrite was performed. The English README separates pre-event code from November 27–29 work using actual commit history.
