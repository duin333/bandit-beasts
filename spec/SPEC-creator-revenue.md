# Spec: `creator-revenue` — Streamer Revenue Sharing, Affiliate Codes, VIP Donors & Control Panel — V1

> [Đề xuất TapPlay](SPEC-tapplay.md) bổ sung doanh thu micro-USDC theo phiên livestream, theo dõi riêng với SOL và chi phí tài trợ giao dịch.

## Objective
Tạo động lực tài chính và công cụ kiểm soát chuyên nghiệp để **Streamer TikTok & Twitch chủ động chọn Bandit Beasts làm game stream hằng ngày**:
1. **Hai nguồn doanh thu cho Streamer:**
   - **Donate trong trận:** Giữ và hoàn thiện cơ chế chia **70% Host / 30% Treasury** (`donateSplit`), ghi nhận đầy đủ lịch sử doanh thu theo từng phiên stream.
   - **Creator Affiliate Code (Mã giới thiệu vĩnh viễn theo phiên):** Mỗi Streamer có 1 mã ngắn (VD: `?ref=MILKYWAY` hoặc nhập mã trong Shop/Chợ). Khi người xem dùng mã này mua Chìa khóa / Skin hoặc giao dịch Reselling trên Chợ (`resell-economy`), **5% phí giao dịch** tự động cộng vào ví `creator_earnings` của Streamer!
2. **VIP Donor Leaderboard & Danh hiệu Flex:**
   - Bảng xếp hạng **Top Donor của phiên Stream** (gộp quy đổi từ TikTok Gift + Twitch Bits + SOL Donate) hiển thị trực tiếp trên **OBS Overlay** và bảng tổng kết cuối trận.
   - Top 1–3 Donor nếu có vào chơi cùng streamer sẽ tự động nhận **Huy hiệu VIP / Vương miện Fan Cứng** cạnh tên trong suốt phiên stream đó.
3. **Streamer Control Panel (Bảng điều khiển ngay trong game / tab riêng):**
   - Bật/tắt nhanh từng loại sự kiện Hỗn Loạn (VD: tắt `quake` nếu streamer đang tryhard).
   - Nút **Safe Mode / Tạm dừng phá game** (1 click tạm khóa hàng đợi `Chaos Director`).
   - Chỉnh ngưỡng tối thiểu để kích hoạt từng gói (`minLamports` / `minTikTokCoins` / `minTwitchBits`) và tỷ lệ chia (`hostPct`).
   - Xem **Báo cáo phiên Stream** (tổng tương tác, tổng SOL donate, tổng hoa hồng Affiliate từ Chợ, số lượng Stream Drop đã phát) và nút **Rút doanh thu (Withdraw)** về ví Solana của Streamer.

### User Stories
- **Streamer:** "Tôi dán link `banditbeasts.gg/?ref=MYNAME` dưới mô tả TikTok/Twitch. Dù tôi đã tắt stream, hôm sau viewer vào Chợ resell vật phẩm rớt từ buổi live của tôi thì tôi vẫn nhận được 5% hoa hồng tự động."
- **Streamer đang đấu căng:** "Còn 30 giây cuối sắp thắng, tôi bấm 1 nút `Tạm dừng Hỗn Loạn` để giữ hàng đợi lại, hết trận bật tiếp không mất quà của fan."
- **Fan cứng (Top Donor):** "Tên tôi đứng Top 1 trên bảng OBS Overlay của streamer suốt buổi tối và khi vào phòng chơi chung cùng streamer, tên tôi có huy hiệu VIP phát sáng."

## Tech Stack
- **Shared:** `@bb/shared` (`packages/shared/src/constants.ts`, `packages/shared/src/protocol.ts`).
- **Server:** `@bb/server`, `node:sqlite`, tích hợp với `resell-economy` (`splitSaleProceeds`, `escrow_ledger`) và `stream-interact` (`Chaos Director`).
- **Client:** `apps/web/src/ui/screens/CreatorPanel.ts` (modal/panel dành cho Host/Streamer), `apps/web/src/overlay.ts` (widget Top Donors).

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
  protocol.ts                    → Thêm C2S/S2C: creatorRegisterCode, creatorBindRef, creatorGetDashboard, creatorUpdatePolicy, creatorWithdraw

apps/server/src/
  data/creatorstore.ts           → Bảng SQLite: creator_profiles (code, wallet, host_pct, policy_json), referral_bindings (player_key → creator_code, expires_at), creator_ledger (donate / affiliate / withdraw), session_donors
  index.ts                       → Xử lý đăng ký mã Creator, gắn ref tự động từ URL `?ref=CODE`, rút doanh thu về ví Solana

apps/web/src/
  ui/screens/CreatorPanel.ts     → Giao diện Streamer Control Panel (Cài đặt TikTok/Twitch, Bật/tắt sự kiện, Link OBS + Link Affiliate, Biểu đồ doanh thu & Nút rút SOL)
  overlay.ts                     → Widget Top 3 VIP Donors tự động cập nhật realtime trên OBS
  main.ts                        → Tự động đọc `?ref=CODE` từ URL, lưu `localStorage("bb.ref")` và gửi kèm khi mua/giao dịch
```

## Code Style & Interface Contracts

```ts
// packages/shared/src/protocol.ts — Chính sách kiểm soát của Streamer
export interface StreamerPolicy {
  paused: boolean;
  safeLast30s: boolean;
  disabledEvents: EventId[];        // Các sự kiện streamer muốn tắt khỏi Chaos Director
  minAlertUsd: number;              // Ngưỡng tối thiểu hiện Alert + TTS (VD: $0.5)
  dropHypeThreshold: number;        // Mặc định 100 Hype → rớt 1 Stream Drop Crate
  ttsEnabled: boolean;
}

export interface CreatorDashboardSnap {
  code: string;                     // VD: "MILKYWAY"
  shareUrl: string;                 // https://.../?ref=MILKYWAY
  overlayUrl: string;               // https://.../overlay.html?code=XXXX&key=YYYY
  balanceLamports: number;          // Số dư có thể rút ngay
  totalDonateLamports: number;
  totalAffiliateLamports: number;
  activeReferrals: number;
  topDonors: { name: string; platform: "tiktok" | "twitch" | "solana"; totalUsd: number }[];
  policy: StreamerPolicy;
}
```

```sql
CREATE TABLE IF NOT EXISTS creator_profiles (
  wallet TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,        -- 3–16 ký tự A-Z0-9_
  policy_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS referral_bindings (
  user_key TEXT PRIMARY KEY,        -- w:<wallet> hoặc f:<fid>
  creator_code TEXT NOT NULL,
  bound_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL       -- Hiệu lực 30 ngày (tự gia hạn nếu quay lại qua link)
);

CREATE TABLE IF NOT EXISTS creator_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  creator_wallet TEXT NOT NULL,
  source TEXT NOT NULL,             -- 'donate' | 'market_affiliate' | 'key_affiliate' | 'withdraw'
  amount_lamports INTEGER NOT NULL, -- Dương = thu nhập, Âm = rút tiền
  ref_id TEXT UNIQUE NOT NULL,      -- Idempotency key (trade_id / donate_sig / withdraw_id)
  created_at INTEGER NOT NULL
);
```

## Testing Strategy
- **Unit tests (`creatorstore.ts`):**
  - Chống tự giới thiệu (self-referral): `buyer_wallet === creator_wallet` → `affiliateFee = 0`.
  - Idempotency trên `creator_ledger.ref_id`: cùng 1 `trade_id` hoặc `donate_sig` không bao giờ cộng tiền 2 lần.
  - Rút tiền (`creatorWithdraw`): kiểm tra số dư nguyên tử trong transaction, từ chối nếu yêu cầu lớn hơn `balanceLamports` hoặc dưới ngưỡng tối thiểu (`0.01 SOL`).
- **Integration tests:**
  - Mở game với `?ref=STREAMER1` → mua 1 món trên Chợ `resell-economy` → kiểm tra `creator_ledger` cộng đúng 5% và hiện ngay trên `CreatorDashboardSnap`.

## Boundaries
- **Always do:** Xác thực ví chủ sở hữu bằng SIWS trước khi cho phép đăng ký mã Creator, sửa `StreamerPolicy`, hoặc rút tiền `creatorWithdraw`; chặn self-referral tuyệt đối; giữ nguyên tỷ lệ hiển thị công khai minh bạch cho người dùng.
- **Ask first:** Thay đổi thời hạn hiệu lực mã giới thiệu (mặc định 30 ngày) hoặc ngưỡng rút tối thiểu (`0.01 SOL`).
- **Never do:** Cho phép người không phải Host/Creator đọc `overlayKey` hoặc rút tiền của người khác; trả tiền payout mà không ghi bản ghi `withdraw` đã khóa trong SQLite trước khi gửi transaction Solana.

## Success Criteria
1. Streamer tạo mã Affiliate và lấy cả 2 link (**Link chia sẻ `?ref=...`** + **Link OBS Overlay**) trong 1 bảng điều khiển duy nhất.
2. Mọi giao dịch Reselling / mua chìa khóa từ người dùng có gắn `?ref=CODE` đều cộng chính xác hoa hồng vào `creator_ledger` (0 trùng lặp, 0 self-referral).
3. Streamer bấm bật/tắt sự kiện hoặc `Safe Mode` trên Control Panel → `Chaos Director` áp dụng ngay trong `< 300ms` mà không cần tạo lại phòng.
4. OBS Overlay hiển thị realtime Top 3 VIP Donors của phiên stream và đồng bộ tự động mỗi khi có Gift TikTok / Bits Twitch / SOL Donate mới.

## Out of Scope (Deferred — V2)
- **Rút tiền về tài khoản ngân hàng / MoMo / PayPal (Off-ramp Fiat)** — V1 rút trực tiếp bằng SOL về ví Phantom/Solflare của Streamer.
- **Hệ thống phân hạng Partner Streamer** (tự động nâng hoa hồng từ 5% lên 7% khi đạt mốc doanh số) — dời sang V2.
- **Web Dashboard độc lập có biểu đồ doanh thu theo tháng** — V1 tích hợp gọn ngay trong modal Control Panel của game.

## Open Questions (Resolved)
1. **Hiệu lực mã Affiliate:** Mặc định **30 ngày** (tự gia hạn mỗi lần người xem quay lại qua link `?ref=CODE`, có thể đổi sang mã streamer khác bất cứ lúc nào).
2. **Rút doanh thu Streamer (`creatorWithdraw`):** Đã chốt — **tự động chuyển SOL ngay** về ví Solana của Streamer từ ví Server (có khóa transaction nguyên tử + idempotency key chống rút trùng + kiểm tra ngưỡng tối thiểu `0.01 SOL`). Phần hoa hồng chợ Reselling (`1.75%` từ tổng phí `3.5%`) cũng có thể giải ngân trực tiếp on-chain trong Anchor Program.

**Status:** Approved — Ready for Phase 2 (Plan)
