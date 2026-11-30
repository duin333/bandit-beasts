#!/usr/bin/env bash
# Real Core NFT / SOL escrow tests on an isolated validator. Never reads the CLI's default cluster.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
if [ -f "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"; fi
export CARGO_TARGET_DIR="${BB_MARKET_TARGET:-$HOME/.cache/bandit-beasts-market}"
# Anchor 0.30's IDL macros use Span::source_file, removed in newer nightlies.
export RUSTUP_TOOLCHAIN="${BB_MARKET_IDL_TOOLCHAIN:-nightly-2025-02-01}"
cd "$ROOT/programs/bb-market"
mkdir -p "$CARGO_TARGET_DIR/deploy" target/deploy
install -m 600 "$ROOT/keys/bb-market-program.json" "$CARGO_TARGET_DIR/deploy/bb_market-keypair.json"
install -m 600 "$ROOT/keys/bb-market-program.json" target/deploy/bb_market-keypair.json
anchor build -- --tools-version v1.52
if [ "$(realpath "$CARGO_TARGET_DIR/deploy/bb_market.so")" != "$(realpath target/deploy/bb_market.so)" ]; then
  cp "$CARGO_TARGET_DIR/deploy/bb_market.so" target/deploy/bb_market.so
fi
node "$ROOT/scripts/sync-market-idl.mjs"
PROGRAM_ID=$(solana-keygen pubkey target/deploy/bb_market-keypair.json)
EXPECTED_PROGRAM_ID=$(node -p "require('./target/idl/bb_market.json').address")
if [ "$PROGRAM_ID" != "$EXPECTED_PROGRAM_ID" ]; then
  echo "Program keypair does not match the compiled IDL address" >&2
  exit 1
fi
AUTHORITY=$(solana-keygen pubkey "$ROOT/keys/server.json")
PORT=${MARKET_TEST_PORT:-8899}
VALIDATOR_BIN=${MARKET_VALIDATOR_BIN:-solana-test-validator}
if [ -z "${MARKET_VALIDATOR_BIN:-}" ] && [ -x "$HOME/.local/share/solana/install/releases/3.1.10/solana-release/bin/solana-test-validator" ]; then
  VALIDATOR_BIN="$HOME/.local/share/solana/install/releases/3.1.10/solana-release/bin/solana-test-validator"
fi
"$VALIDATOR_BIN" --version
LEDGER=$(mktemp -d /tmp/bb-market-ledger.XXXXXX)
VPID=""
cleanup() {
  if [ -n "$VPID" ]; then kill "$VPID" 2>/dev/null || true; wait "$VPID" 2>/dev/null || true; fi
  if [ -f "$LEDGER/validator.log" ]; then
    tail -200 "$LEDGER/validator.log" > "$ROOT/docs/reviews/track-b/market-validator.log"
  fi
  case "$LEDGER" in /tmp/bb-market-ledger.*) rm -rf -- "$LEDGER";; *) echo "Unexpected ledger path; preserving it" >&2;; esac
}
trap cleanup EXIT
"$VALIDATOR_BIN" --reset --quiet --ledger "$LEDGER" --rpc-port "$PORT" --faucet-port "$((PORT + 2))" \
  --bind-address 127.0.0.1 --mint "$AUTHORITY" --limit-ledger-size 100000 \
  --url https://api.devnet.solana.com --clone-upgradeable-program CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d \
  --upgradeable-program "$PROGRAM_ID" target/deploy/bb_market.so "$AUTHORITY" > "$LEDGER/validator.log" 2>&1 &
VPID=$!
READY=0
for _ in $(seq 1 90); do
  if ! kill -0 "$VPID" 2>/dev/null; then cat "$LEDGER/validator.log"; exit 1; fi
  if solana -u "http://127.0.0.1:$PORT" cluster-version >/dev/null 2>&1; then READY=1; break; fi
  sleep 1
done
if [ "$READY" != 1 ]; then tail -60 "$LEDGER/validator.log"; echo 'Validator startup timed out' >&2; exit 1; fi
export ANCHOR_PROVIDER_URL="http://127.0.0.1:$PORT" ANCHOR_WALLET="$ROOT/keys/server.json"
export MARKET_REPORT_FILE="$ROOT/docs/reviews/track-b/market-anchor-report.json"
timeout --signal=TERM --kill-after=10s 900s anchor test --skip-build --skip-deploy --skip-local-validator --provider.cluster "$ANCHOR_PROVIDER_URL" --provider.wallet "$ANCHOR_WALLET"
