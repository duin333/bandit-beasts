#!/usr/bin/env bash
# Deploy toàn bộ phần Solana lên DEVNET và tạo file .env cho server.
# Cần: Solana CLI 2.x (solana, solana-keygen, cargo-build-sbf). Không đụng tới mainnet.
set -euo pipefail
cd "$(dirname "$0")/.."
URL=${DEPLOY_URL:-https://api.devnet.solana.com}   # DEPLOY_URL=http://127.0.0.1:8899 để chạy thử với validator local
mkdir -p keys
say() { printf "\n\033[1;33m▶ %s\033[0m\n" "$*"; }

say "1/6 Ví deploy (~/.config/solana/id.json)"
[ -f ~/.config/solana/id.json ] || solana-keygen new --no-bip39-passphrase -s -o ~/.config/solana/id.json
DEPLOYER=$(solana-keygen pubkey ~/.config/solana/id.json)
echo "Deployer: $DEPLOYER — số dư: $(solana balance -u $URL $DEPLOYER)"

say "2/6 Ví server + kho bạc (keys/, đã gitignore)"
[ -f keys/server.json ] || solana-keygen new --no-bip39-passphrase -s -o keys/server.json
[ -f keys/treasury.json ] || solana-keygen new --no-bip39-passphrase -s -o keys/treasury.json
SERVER=$(solana-keygen pubkey keys/server.json); TREASURY=$(solana-keygen pubkey keys/treasury.json)
echo "Server: $SERVER   Kho bạc: $TREASURY"

say "3/6 Xin SOL devnet (deploy cần ~2 SOL, server cần ~0.5 SOL)"
solana airdrop -u $URL 2 "$DEPLOYER" || echo "⚠️  Airdrop bị giới hạn → vào https://faucet.solana.com xin SOL cho $DEPLOYER rồi chạy lại"
solana airdrop -u $URL 1 "$SERVER" || echo "⚠️  Xin SOL cho ví server $SERVER tại https://faucet.solana.com"

say "4/6 Build program bb_vote"
bash scripts/sync-program-id.sh
(cd programs && cargo-build-sbf --manifest-path bb_vote/Cargo.toml)
PROGRAM_ID=$(solana-keygen pubkey programs/target/deploy/bb_vote-keypair.json)

say "5/6 Deploy lên devnet"
solana program deploy -u $URL --program-id programs/target/deploy/bb_vote-keypair.json programs/target/deploy/bb_vote.so
echo "Explorer: https://explorer.solana.com/address/$PROGRAM_ID?cluster=devnet"

say "6/6 Ghi .env"
cat > .env <<ENV
PROFILE=hackathon_full
PUBLIC_URL=${PUBLIC_URL:-http://localhost:2567}
SOLANA_CLUSTER=$( [ "$URL" = "https://api.devnet.solana.com" ] && echo devnet || echo "$URL")
SOLANA_RPC=$URL
BB_VOTE_PROGRAM_ID=$PROGRAM_ID
SERVER_KEYPAIR=keys/server.json
TREASURY_PUBKEY=$TREASURY
AUTH_SECRET=$(head -c 32 /dev/urandom | base64 | tr -d '/+=')
ENV
echo "✅ Xong. Chạy: npm run dev:server  và  npm run dev:web"
echo "   Nhớ commit thay đổi declare_id trong programs/bb_vote/src/lib.rs + Anchor.toml (Program ID mới: $PROGRAM_ID)"
