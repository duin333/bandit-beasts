# Spec: `stream-interact` — TikTok Live & Twitch Real-Time Game Interaction — V1

> **[TapPlay — Một lần xác thực, cả khán đài cùng chơi](SPEC-tapplay.md)** là đề xuất cho QR, passkey và nhiều lượt tương tác micro-USDC trong một phiên. Thả đồ là một trong các thao tác của TapPlay.

> **Đề xuất mở rộng donate** — [Thả đồ xuống sàn đấu](SPEC-arena-drops.md) mô tả cách chọn vùng, né bom và tranh vũ khí. Khi bật tính năng này, quy tắc chọn vùng thay cho việc thả cạnh streamer ở mục 5. Bản mở rộng đang chờ duyệt riêng.

## Objective
Biến mỗi buổi livestream Bandit Beasts trên **TikTok Live** và **Twitch** thành một sân chơi tương tác trực tiếp: khán giả không chỉ ngồi xem mà có thể **tác động thẳng vào trận đấu đang diễn ra** thông qua:
1. **TikTok Live Connector:** Lắng nghe sự kiện trực tiếp từ phòng live TikTok (Gift như Hoa hồng, Tim, Sư tử, Like burst, Follow, Comment lệnh `!event`, `!vote`).
2. **Twitch EventSub & Chat (IRC):** Lắng nghe **Twitch Bits (Cheer)**, **Channel Points Redemption**, **Sub / Gifted Sub**, và lệnh chat (`!chaos`, `!drop`, `!vote 1/2/3`).
3. **Web-Remote & QR / Solana Blink trên OBS Overlay:** Hiển thị mã QR gọn gàng trên góc màn hình OBS để khán giả trên điện thoại quét và bấm tương tác/donate SOL trực tiếp mà không cần mở game.
4. **Chaos Director Queue (Bộ điều phối hỗn loạn công bằng):**
   - Chuyển đổi Gift TikTok / Bits Twitch / Donate SOL sang một thang điểm thống nhất (**Chaos Power**).
   - Xếp hàng đợi sự kiện thông minh: có cooldown giữa các sự kiện lớn (`15–25s`), không để 2 sự kiện xung đột chồng nhau gây hỏng trận (VD: không chạy `quake` chồng `wind` quá mạnh), có chế độ **Safe Mode** (streamer bấm 1 nút để tạm khóa phá game ở 30s cuối quyết định thắng thua).
5. **Tác động trực quan 3D trong đấu trường + OBS Overlay v2:**
   - **Gói nhẹ (Hoa hồng TikTok / 50 Bits / Pháo hoa):** Bắn pháo hoa mang tên khán giả + bong bóng lời nhắn + cộng Hype.
   - **Gói trung (100–300 Coins TikTok / 200 Bits / Call Event):** Gọi ngay 1 sự kiện Hỗn Loạn (`ice_floor`, `low_grav`, `turbo_rush`, `mega_knockback`, `big_head`, `foam_drop`, `wind`, `quake`) hoặc thả **Thùng vũ khí / Quả bom vui** ngay cạnh Streamer.
   - **Gói lớn (500+ Coins / 500+ Bits / Combo):** Quay **Vòng Quay 2 Sự kiện cùng lúc**, gắn **Vương miện Truy nã** lên đầu kẻ dẫn đầu (ai hạ được nhận thưởng xu), đọc lời nhắn bằng **TTS (Text-to-Speech)** trên OBS Overlay, và **kích hoạt ngay Stream Drop Crate** (từ module `item-utility-drops`) cho toàn bộ người xem!

### User Stories
- **Streamer TikTok:** "Tôi chỉ cần nhập `@username` TikTok của mình vào bảng điều khiển phòng chơi và dán link OBS Overlay vào TikTok LIVE Studio. Khán giả tặng Hoa hồng là pháo hoa nổ tung trên sân kèm tên họ, tặng quà lớn là bão tuyết/động đất ập xuống ngay lập tức."
- **Streamer Twitch:** "Tôi liên kết tài khoản Twitch, map Channel Points 'Thả súng xốp' và Bits 200 = 'Gọi Hỗn Loạn'. Chat gõ `!vote 2` để chọn sự kiện tiếp theo khi thanh Hype đầy."
- **Khán giả:** "Tôi tặng quà xong thấy tên mình hiện to trên màn hình game + nghe giọng TTS đọc lời nhắn troll streamer + làm rớt rương Stream Drop cho cả kênh cùng tranh."

## Tech Stack
- **TikTok Live:** `tiktok-live-connector` (Node.js Webcast listener, không cần API key chính thức của TikTok, chạy theo từng phòng đang live, có auto-reconnect).
- **Twitch:** Twitch EventSub WebSocket + OAuth (`tmi.js` hoặc native WebSocket cho chat `!vote` / Channel Points / Bits / Subs).
- **Server:** `@bb/server` (`apps/server/src/stream/` — cầu nối adapter chuẩn hóa mọi nguồn về `StreamTriggerEvent`).
- **OBS Overlay & Web-Remote:** `apps/web/overlay.html` + `apps/web/src/overlay.ts` (WebSocket `overlaySub` có sẵn, thêm hàng đợi Alert 3D/TTS + QR code + hiển thị Queue & Hype).

## Commands
```powershell
# Typecheck toàn monorepo
npm run typecheck

# Build web + overlay production
npm --workspace=@bb/web run build

# Chạy server dev (hỗ trợ test giả lập Gift TikTok & Bits Twitch)
npm run dev:server
```

## Project Structure
```
packages/shared/src/
  stream.ts                    → Mapping chuẩn giữa TikTok Gift / Twitch Bits / SOL Pack → ChaosAction; giới hạn Queue & Cooldown
  protocol.ts                  → Thêm C2S/S2C: streamConnect, streamDisconnect, streamStatus, streamTestTrigger, chaosQueue

apps/server/src/stream/
  types.ts                     → Interface StreamAdapter chuẩn (connect, disconnect, onEvent)
  tiktok.ts                    → Adapter kết nối TikTok Live (@handle) → chuẩn hóa Gift / Like / Chat
  twitch.ts                    → Adapter kết nối Twitch (channel + OAuth token) → chuẩn hóa Bits / Channel Points / Sub / Chat
  director.ts                  → Chaos Director Queue: chống spam, gộp combo quà nhỏ (batching), cooldown, Safe Mode 30s cuối

apps/web/src/
  overlay.ts                   → OBS Overlay v2: thanh Hype + hàng đợi sự kiện + Alert donor + TTS (Web Speech API) + QR Web-Remote + Banner Stream Drop
  ui/hud/spectator.ts          → Hiển thị trạng thái kết nối TikTok/Twitch + nút test sự kiện cho Host/Streamer
```

## Code Style & Interface Contracts

```ts
// apps/server/src/stream/types.ts — Contract chuẩn hóa mọi nền tảng stream
export type StreamPlatform = "tiktok" | "twitch" | "solana";

export interface StreamTriggerEvent {
  platform: StreamPlatform;
  eventId: string;           // Idempotency ID từ TikTok/Twitch/Solana tx
  senderName: string;
  senderAvatar?: string;
  action: "cheer_burst" | "spawn_crate" | "trigger_event" | "bounty_leader" | "combo_roulette" | "stream_drop";
  preferredEvent?: EventId;  // Nếu người xem chọn cụ thể sự kiện
  message?: string;          // Lời nhắn hiển thị + đọc TTS (lọc từ cấm, tối đa 80 ký tự)
  valueUsdEst: number;       // Quy đổi tương đương USD để xếp hạng VIP Donor & mức hiệu ứng
  rawLabel: string;          // VD: "TikTok · 10x Rose" hoặc "Twitch · 300 Bits"
}
```

```ts
// Quy tắc Chaos Director Queue (chống phá game quá đà)
export const DIRECTOR_LIMITS = {
  maxQueueLen: 12,
  eventCooldownSec: 18,      // Khoảng nghỉ tối thiểu giữa 2 sự kiện lớn
  lastSecSafeMode: 30,       // Tùy chọn khóa sự kiện phá hủy trong 30s cuối trận
  likeBatchThreshold: 100,   // Gom mỗi 100 tim TikTok = +5 Hype (không spam packet)
  chatVoteCooldownSec: 5,    // Mỗi viewer chỉ đổi phiếu !vote mỗi 5s
} as const;
```

## Testing Strategy
- **Unit tests (`director.ts`):**
  - Test gộp combo quà nhỏ (10 Hoa hồng gửi liên tiếp trong 2s → gộp thành 1 Alert `"10x Rose"`).
  - Test `eventCooldownSec` và `maxQueueLen`: sự kiện gửi dồn dập được xếp hàng tuần tự, không bị chồng lấn làm lag server.
  - Test lọc nội dung (`message`): chặn XSS/HTML tags và cắt đúng 80 ký tự trước khi phát ra OBS Overlay/TTS.
- **Mock Simulator (Dev Tool):**
  - Thêm nút / lệnh `streamTestTrigger` (chỉ Host/Admin) để giả lập ngay Gift TikTok, Bits Twitch, Sub và Chat `!vote` mà không cần mở livestream thật khi dev.

## Boundaries
- **Always do:** Tách biệt hoàn toàn lỗi mạng của TikTok/Twitch khỏi vòng lặp vật lý 60Hz của `Match` (adapter lỗi chỉ log + báo toast cho Host, tuyệt đối không crash trận đấu); tự động ngắt kết nối adapter khi phòng đóng (`match.destroy()`) để không rò rỉ memory/socket.
- **Ask first:** Thêm dependency npm mới (`tiktok-live-connector`, `tmi.js` hoặc thư viện QR); cấu hình Twitch Client ID / OAuth redirect URI trong `.env`.
- **Never do:** Lưu Twitch OAuth token dạng plaintext trong file commit lên git; để tin nhắn chat/donate chưa sanitize chạy thẳng vào `innerHTML` của OBS Overlay; cho phép khán giả gửi lệnh làm crash/dừng trận.

## Success Criteria
1. Streamer nhập `@tiktok_handle` hoặc kết nối kênh Twitch thành công trong `< 10 giây`, trạng thái `LIVE / CONNECTED` hiện rõ trong phòng chờ và trong trận.
2. Gift TikTok / Bits Twitch / lệnh `!vote` phản hồi vào trận đấu và OBS Overlay với độ trễ `< 1.5 giây`.
3. Khi 50 Gift gửi dồn dập trong 5 giây, `Chaos Director` gom batch mượt mà, server giữ ổn định 60Hz và không phát quá 1 sự kiện lớn mỗi `18 giây`.
4. Streamer có thể bấm **Test Gift / Test Bits** trong chế độ phòng chờ/tập luyện để kiểm tra trước khi lên sóng.

## Out of Scope (Deferred — V2)
- **YouTube Live & Kick** adapter — dời sang V2 (kiến trúc `StreamAdapter` đã sẵn sàng để cắm thêm sau).
- **AI Voice Cloning TTS** (ElevenLabs) — V1 dùng Web Speech API miễn phí ngay trên trình duyệt OBS.
- **Điều khiển trực tiếp Bot đồng minh/kẻ địch bằng chat** (`!bot left/jump`) — dời sang V2.

## Open Questions (Resolved)
1. **TikTok Live Adapter:** Đã chốt — dùng **`tiktok-live-connector`** trực tiếp trên `@bb/server` (chỉ cần nhập `@username`, miễn phí, có auto-reconnect & cô lập lỗi khỏi vòng lặp trận).
2. **TTS trên OBS Overlay:** Bật mặc định bằng Web Speech API (miễn phí, chạy trực tiếp trong trình duyệt OBS), kèm công tắc tắt/mở trong `StreamerPolicy`.

**Status:** Approved — Ready for Phase 2 (Plan)
