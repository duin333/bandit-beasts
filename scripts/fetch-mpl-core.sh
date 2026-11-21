#!/usr/bin/env bash
# Tải bản program Metaplex Core đang chạy trên devnet về để nạp vào validator local (dùng cho test-localnet.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p programs/vendor
solana program dump -u devnet CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d programs/vendor/mpl_core.so
echo "OK → programs/vendor/mpl_core.so"
