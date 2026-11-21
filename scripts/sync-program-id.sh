#!/usr/bin/env bash
# Đồng bộ Program ID của bb_vote theo keypair trong programs/target/deploy (tạo mới nếu chưa có).
set -euo pipefail
cd "$(dirname "$0")/.."
KP=programs/target/deploy/bb_vote-keypair.json
[ -f "$KP" ] || { mkdir -p programs/target/deploy; solana-keygen new --no-bip39-passphrase -s -o "$KP"; }
ID=$(solana-keygen pubkey "$KP")
sed -i.bak "s/declare_id!(\"[^\"]*\")/declare_id!(\"$ID\")/" programs/bb_vote/src/lib.rs && rm programs/bb_vote/src/lib.rs.bak
sed -i.bak "s/bb_vote = \"[^\"]*\"/bb_vote = \"$ID\"/" Anchor.toml && rm Anchor.toml.bak
echo "Program ID: $ID"
