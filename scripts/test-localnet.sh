#!/usr/bin/env bash
# Chạy toàn bộ test on-chain trên validator local (không cần devnet, không tốn SOL thật).
# Cần: Solana CLI (solana-test-validator, cargo-build-sbf) trong PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
(cd programs && cargo-build-sbf --manifest-path bb_vote/Cargo.toml)
PROGRAM_ID=$(solana-keygen pubkey programs/target/deploy/bb_vote-keypair.json)
grep -q "$PROGRAM_ID" programs/bb_vote/src/lib.rs || { echo "declare_id trong lib.rs khác keypair → chạy scripts/sync-program-id.sh"; exit 1; }
EXTRA=()
if [ -f programs/vendor/mpl_core.so ]; then EXTRA+=(--bpf-program CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d programs/vendor/mpl_core.so); fi
LEDGER=$(mktemp -d)
solana-test-validator --reset --quiet --ledger "$LEDGER" --rpc-port 8899 \
  --bpf-program "$PROGRAM_ID" programs/target/deploy/bb_vote.so "${EXTRA[@]}" > "$LEDGER/validator.log" 2>&1 &
VPID=$!
trap 'kill $VPID 2>/dev/null; rm -rf "$LEDGER"' EXIT
for i in $(seq 1 60); do solana -u http://127.0.0.1:8899 cluster-version >/dev/null 2>&1 && break; sleep 1; done
export SOLANA_RPC=http://127.0.0.1:8899 BB_VOTE_PROGRAM_ID=$PROGRAM_ID
cd apps/server
npx tsx test/bbvote.test.ts
if [ -f "$ROOT/programs/vendor/mpl_core.so" ]; then npx tsx test/nft.test.ts; fi
