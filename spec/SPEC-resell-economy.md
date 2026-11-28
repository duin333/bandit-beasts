# Spec: `resell-economy` — P2P Reselling Marketplace, Escrow Auctions & Price Discovery — V1

## Objective
Biến Chợ P2P hiện tại (chỉ mới lưu đơn đăng bán/bid dạng sổ sách trong SQLite) thành một **sàn reselling vật phẩm thực sự an toàn, minh bạch và có thanh khoản cao** trên Solana:
1. **Anchor Smart Contract Escrow & Settlement on-chain (V1):**
   - **Mua ngay (Fixed Price):** Người mua gọi instruction `buy_now` trên **Anchor Program** (`programs/bb-market/`): hợp đồng tự động khóa/chuyển tài sản + chia tiền nguyên tử on-chain với **tổng phí 3.5% (`350 bps`)** — người bán luôn nhận **96.5%**. Nếu giao dịch có Streamer Affiliate thì tách `1.75%` Treasury + `1.75%` Streamer Affiliate (không có Affiliate thì `3.5%` về Treasury).
   - **Đấu giá có ký quỹ on-chain (Escrowed Auction):** Người đấu giá gọi `place_bid` nạp SOL thẳng vào PDA Vault của Anchor Program; khi có người trả giá cao hơn, chương trình tự động hoàn 100% SOL cho người bị vượt giá ngay trong cùng transaction; khi hết giờ, gọi `settle_auction` để giải ngân và chuyển vật phẩm.
2. **Anti-Snipe:** Mọi lượt đặt giá trong **60 giây cuối** của phiên đấu giá sẽ tự động gia hạn thêm **60 giây** (tối đa +10 phút) để đảm bảo cạnh tranh công bằng.
3. **Price Discovery (Khám phá giá thị trường):**
   - Lưu bảng lịch sử giao dịch (`market_trades`) để hiển thị **Giá sàn hiện tại (Floor Price)**, **Giá bán gần nhất (Last Sale)**, **Biểu đồ giá 7 ngày**, và **Top món tăng giá mạnh**.
   - Hỗ trợ **Offer trực tiếp** (người mua đặt lời đề nghị mua một vật phẩm chưa niêm yết hoặc trả giá thấp hơn giá niêm yết; chủ sở hữu bấm Chấp nhận để khớp lệnh ngay).
4. **Chống lạm phát & chống gian lận:** Giữ `floorLamports` tối thiểu theo bậc rarity, khóa giao dịch 5 phút sau khi vừa mua (anti-wash-trading), và giới hạn hủy đơn đấu giá khi đã có người bid.

### User Stories
- **Người bán (Reseller):** "Tôi mở được món Sử thi `#012/100` từ Stream Drop, xem thấy Floor Price đang là `0.12 SOL`, tôi đặt đấu giá khởi điểm `0.08 SOL` trong 6 giờ và nhận tiền tự động ngay khi kết thúc."
- **Người mua / Săn kèo:** "Tôi lọc chợ theo `Rương Hư Không` + `Serial <= 20`, thấy một món chưa ai niêm yết giá rẻ nên tôi gửi Offer `0.15 SOL` trực tiếp cho chủ món đồ."
- **Vận hành sàn:** "Mỗi giao dịch resell thành công đều tự động thu phí 5% + ghi nhận lịch sử giao dịch công khai để tạo niềm tin cho người chơi."

## Tech Stack
- **On-chain Program:** **Rust + Anchor Framework** (`programs/bb-market/`) trên Solana Devnet + Metaplex Core CPI / PDA SOL Escrow Vault.
- **Shared:** `@bb/shared` (`packages/shared/src/loot.ts`, `packages/shared/src/protocol.ts`).
- **Server:** `@bb/server`, `node:sqlite` (indexer cache cho lịch sử giá & tìm kiếm nhanh), `@coral-xyz/anchor`, `@solana/web3.js`, `@metaplex-foundation/mpl-core`.
- **Client:** `apps/web/src/ui/screens/MarketScreen.ts`, `apps/web/src/services/solana.ts` (ký trực tiếp Anchor instructions qua Phantom/Solflare).

## Commands
```powershell
# Typecheck toàn monorepo
npm run typecheck

# Build web production
npm --workspace=@bb/web run build

# Chạy test server
npm --workspace=@bb/server run test
```

## Project Structure
```
packages/shared/src/
  loot.ts                    → Thêm MARKET_FEE_BPS (500 = 5%), AFFILIATE_BPS (500 = 5%), ANTI_SNIPE_SEC (60), MIN_BID_STEP_PCT (5%)
  protocol.ts                → Thêm C2S/S2C cho: marketOffer, marketAcceptOffer, marketCancelOffer, marketHistory, escrowWithdraw

apps/server/src/
  data/marketstore.ts        → Tách riêng logic Chợ & Escrow khỏi lootstore: market_listings, market_bids, market_offers, market_trades, escrow_ledger
  chain/payout.ts            → Xử lý giải ngân SOL tự động từ ví Escrow/Server tới người bán + streamer affiliate (có idempotency key chống trả trùng)
  index.ts                   → Cron worker mỗi 5s chốt các phiên đấu giá hết giờ & giải ngân an toàn

apps/web/src/
  ui/screens/MarketScreen.ts → Nâng cấp giao diện Chợ: bộ lọc Rarity/Crate/Serial/Streamer, biểu đồ giá sparkline SVG, tab Offers, đồng hồ Anti-Snipe nhấp nháy đỏ khi < 60s
```

## Code Style & Interface Contracts

```ts
// packages/shared/src/loot.ts — Công thức chia tiền giao dịch Reselling (khớp 1-1 với Anchor Program)
export const MARKET_FEES = {
  totalFeeBps: 350,    // Tổng phí cố định 3.5% (người bán luôn giữ 96.5% để kích thích reselling)
  affiliateShareBps: 175, // Nếu có mã Streamer Affiliate: chia 1.75% Streamer + 1.75% Treasury
  antiSnipeSec: 60,
  antiSnipeMaxExtSec: 600,
  minBidStepPct: 0.05, // Giá bid mới phải cao hơn ít nhất 5% hoặc +0.005 SOL
  minBidStepLamports: 5_000_000,
  resellCooldownSec: 300, // 5 phút chống wash-trading
} as const;

export function splitSaleProceeds(grossLamports: number, hasAffiliate: boolean) {
  const totalFee = Math.floor((grossLamports * MARKET_FEES.totalFeeBps) / 10_000);
  const affiliateFee = hasAffiliate ? Math.floor(totalFee / 2) : 0;
  const platformFee = totalFee - affiliateFee;
  const sellerNet = grossLamports - totalFee;
  return { sellerNet, platformFee, affiliateFee };
}
```

```sql
-- Lịch sử giao dịch phục vụ Floor Price & biểu đồ giá
CREATE TABLE IF NOT EXISTS market_trades (
  trade_id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  instance_id TEXT NOT NULL,
  serial_no INTEGER,
  seller_wallet TEXT NOT NULL,
  buyer_wallet TEXT NOT NULL,
  price_lamports INTEGER NOT NULL,
  platform_fee INTEGER NOT NULL,
  affiliate_fee INTEGER NOT NULL,
  affiliate_wallet TEXT,
  tx_sig TEXT,
  settled_at INTEGER NOT NULL
);

-- Sổ ký quỹ (Escrow Ledger) giúp hoàn tiền/rút tiền an toàn không mất lamport
CREATE TABLE IF NOT EXISTS escrow_ledger (
  wallet TEXT PRIMARY KEY,
  available_lamports INTEGER NOT NULL DEFAULT 0,
  locked_lamports INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
```

## Testing Strategy
- **Unit tests:**
  - `splitSaleProceeds`: tổng `sellerNet + platformFee + affiliateFee === grossLamports` với mọi mức giá (kể cả số lẻ lamport).
  - Luật đấu giá: bid thấp hơn `+5%` bị từ chối; bid trong 60s cuối gia hạn đúng `+60s` và không vượt quá `+600s`; tự hoàn `locked_lamports` cho người bị vượt giá ngay khi bid mới hợp lệ.
  - Chống race condition: 2 người mua cùng lúc 1 listing → chỉ 1 giao dịch thành công (SQLite transaction `IMMEDIATE`), người còn lại nhận `ALREADY_SOLD`.
- **Integration tests (Devnet):**
  - Xác minh flow nạp ký quỹ / mua ngay bằng `verifyPayment` + idempotency key chống replay signature.

## Boundaries
- **Always do:** Mọi thay đổi quyền sở hữu item & số dư `escrow_ledger` phải nằm trong 1 SQLite transaction nguyên tử; xác minh chữ ký/giao dịch Solana on-chain trước khi cộng tiền hoặc khớp lệnh; ghi audit log cho mọi payout.
- **Ask first:** Chuyển từ Solana Devnet sang Mainnet; viết Smart Contract Anchor on-chain riêng (V1 dùng custodial escrow có kiểm toán bằng `escrow_ledger` + `SERVER_KEYPAIR`, V2 mới chuyển sang Anchor program).
- **Never do:** Xóa bản ghi `market_trades` (chỉ append); cho phép người bán tự bid vào listing của chính mình (self-bidding); cho phép rút tiền vượt quá `available_lamports`.

## Success Criteria
1. 100% giao dịch Mua ngay và Đấu giá kết thúc đều tự động chuyển quyền sở hữu vật phẩm + chia đúng tiền (`sellerNet`, `platformFee`, `affiliateFee`) với sai số `0 lamports`.
2. Đấu giá có Anti-Snipe hoạt động chính xác (bid ở giây thứ 45 còn lại → tăng lên 105s) và người bị vượt giá được mở khóa ký quỹ ngay lập tức (`< 200ms`).
3. Trang Chợ hiển thị đúng **Floor Price**, **Last Sale**, và **lịch sử 20 giao dịch gần nhất** cho từng loại vật phẩm.
4. Không có lỗi double-spend hoặc bán trùng khi 2 client bấm Mua cùng một thời điểm.

## Out of Scope (Deferred — V2)
- **Tích hợp niêm yết chéo Magic Eden / Tensor** (cross-marketplace listing) — dời sang V2.
- **Giao dịch bằng USDC / SPL Token** — V1 chỉ dùng SOL.

## Open Questions (Resolved)
1. **Escrow V1:** Đã chốt — triển khai **Anchor Smart Contract** on-chain (`programs/bb-market/`) ngay từ V1 (SQLite đóng vai trò indexer cache để tìm kiếm/vẽ biểu đồ nhanh).
2. **Mức phí Reselling:** Đã chốt — tổng phí **3.5% (`350 bps`)** (người bán nhận **96.5%**; khi có mã Streamer Affiliate thì chia `1.75%` Streamer + `1.75%` Treasury).

**Status:** Approved — Ready for Phase 2 (Plan)
