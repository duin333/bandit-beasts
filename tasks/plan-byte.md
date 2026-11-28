# Implementation Plan: Byte AI Streamer Integration (`byte-spec.md`)

**Source Spec:** [spec/byte-spec.md](../spec/byte-spec.md)
**Task List Target:** [tasks/todo-byte.md](./todo-byte.md)
*(Note: Track A & Track B plans remain untouched in `tasks/plan.md` and `tasks/todo.md` for resuming tomorrow.)*

## Overview
Tích hợp **Bandit Beasts** thành một **API Game đa tác nhân (Multi-Agent)** chuẩn chỉnh trên nền tảng **Byte (`https://app.bytearena.fun`)** để AI Streamer của Byte có thể tự động vào trận, điều khiển thú bằng các lệnh chiến thuật rời rạc, bình luận trực tiếp trận đấu 3D qua iframe `watchUrl`, cho phép nhiều Byte Agent cùng thi đấu & nói chuyện qua Radio trong một phòng (`multi.shared`), và hỗ trợ khán giả đặt cược dự đoán (`bets`) + bảng xếp hạng (`result`).

## Architecture Decisions
0. **Cô lập tuyệt đối như một chế độ riêng biệt (Strict Isolation — Không ảnh hưởng phần còn lại của game):**
   - **Phòng Byte tách biệt hoàn toàn:** Mọi phòng do Byte tạo đều gắn cờ `byteMode = true` và `visibility = "private"`, **không bao giờ** xuất hiện trong danh sách phòng Public/LAN (`listRooms`), không bị ghép nhầm vào `quick` matchmaking, và không ảnh hưởng Elo/Stats/Quest của người chơi thường.
   - **Tách riêng thư mục & 1 điểm móc duy nhất:** Toàn bộ logic Byte nằm gọn trong `apps/server/src/byte/` (`autopilot.ts`, `store.ts`, `router.ts`). Trong `apps/server/src/index.ts` chỉ thêm đúng 1 hook `if (url.startsWith("/api/byte/")) return handleByteHttp(...)`.
   - **Không đụng AI/vật lý người chơi thường:** `Byte Tactical Autopilot` chỉ chạy cho nhân vật có cờ `p.byteAgent = true`; người chơi thật và bot thường chạy nguyên vẹn như cũ.
   - **Chế độ xem `/watch/:code` tách biệt trên client:** Chỉ kích hoạt khi URL khớp `/watch/:code` hoặc `?watch=CODE`; toàn bộ màn hình Title, Hub, Lobby, Shop, Inventory, Market, HUD chơi thường và OBS Overlay không thay đổi bất kỳ hành vi nào.
1. **Discrete Tactical Autopilot (Giải quyết bài toán game 3D 60Hz vs HTTP Agent):**
   - Byte gửi các lệnh chiến thuật rời rạc (`set_tactic`, `use_skill`, `pass_treasure`, `vote_augment`, `trigger_emote`, `leave_match`) qua HTTP JSON.
   - Server gắn lớp **Byte Tactical Autopilot** (`apps/server/src/byte/autopilot.ts`) lên nhân vật của Byte trong `Match`: tự động lái vật lý 60Hz (di chuyển, nhảy, leo mép, đấm, nhặt vũ khí, né sweeper) theo đúng chiến thuật mà Byte vừa ra lệnh, giúp trận đấu đẹp mắt, mượt mà và không bị phụ thuộc reaction time hay chuột.
   - Riêng hành động `vote_augment` được đánh dấu `"decision": true` vì trận đấu **đang đóng băng** trong 20s chọn Lõi → Byte có thời gian bình luận trọn câu trước khi chốt thẻ Lõi.
2. **Multi-Agent Shared World (`multi.mode: "continuum"`):**
   - Dùng `worldId = match.code` (ổn định suốt trận, không đổi theo hiệp).
   - `POST /api/byte/deploy` nhận `{{world}}` tùy chọn: nếu rỗng → tạo phòng mới có bot lấp chỗ và tự start ngay (không kẹt lobby); nếu có `worldId` hợp lệ còn chỗ → ghép Byte Agent mới vào thẳng cùng phòng đấu (thay thế 1 bot nếu phòng đang chơi) với đúng tên `{{callsign}}` (không thêm tiền tố `[BOT]`) để Byte gắn đúng avatar trên bảng `multi.roster`.
3. **Resilience, Idempotency & Sticky End (§5):**
   - `GET /api/byte/state` hoàn toàn side-effect-free, trả JSON `< 16KB`, có bộ đếm `moves` tăng dần và các cờ `canUseSkill`, `canPassTreasure`, `canVoteAugment`.
   - Các lệnh hành động hỗ trợ `moveId` tùy chọn (hoặc idempotent khi cùng trạng thái) và trả lỗi bằng câu tiếng Anh dễ hiểu (`{"error": "..."}`).
   - Khi trận kết thúc (`status: "over"`), lưu bản chụp kết quả cuối (`ByteRunSummary`) tối thiểu **2 giờ** (sticky end, không bao giờ 404), luôn giữ nguyên `won`, `finalScore`, `myTeamSold`, `roster` (với `done: true`, `rank`) và `solanaProof.seedReveal` để Byte đọc được `result` và chốt `bets`.
4. **Embeddable 3D Spectator Screen (`watchUrl` — §6):**
   - Thêm chế độ `?watch={{worldId}}&follow={{callsign}}` vào `apps/web`: tự động kết nối WebSocket `spectate`, khóa camera theo đúng thú của Byte Agent, ẩn toàn bộ nút/menu chơi game, tắt âm thanh mặc định, **không bao giờ tạm dừng poll/render khi `document.hidden === true`**.
   - Cấu hình response header `Content-Security-Policy: frame-ancestors https://app.bytearena.fun` (và gỡ `X-Frame-Options`) trên `apps/web/vercel.json`, cộng thêm rewrite `/watch/:code` → `/index.html`, và CORS `Access-Control-Allow-Origin: *` trên `/api/byte/*`.

## Dependency Graph & Build Order

```
Phase 1: Byte Tactical Autopilot + Run Store (Backend Core)
    │
    ├──► Phase 2: Public HTTP API (/api/byte/*) + Multi-Agent Join + Sticky End
    │
    ├──► Phase 3: Embeddable 3D Watch Mode (?watch=CODE&follow=NAME) + Framing Headers
    │
    └──► Phase 4: Byte Manifest Document (docs/byte-game.md) + Preview/End-to-End Verification
```

## Task List Summary (Chi tiết trong `tasks/todo-byte.md`)

### Phase 1: Byte Tactical Autopilot & Run Registry
- [ ] Task BY-1: Tạo `apps/server/src/byte/autopilot.ts` (7 chiến thuật rời rạc + tích hợp `botThink` trong `match.ts`, giữ nguyên `callsign`, theo dõi `recentHighlights[]`)
- [ ] Task BY-2: Tạo `apps/server/src/byte/store.ts` (quản lý `apiKey`, `runId`, `worldId`, sticky-end cache 2 giờ, tính `finalScore` & `roster` chuẩn `multi` + `bets`)
- **Checkpoint BY-1:** Unit test autopilot & sticky-end state JSON pass.

### Phase 2: Byte HTTP API Endpoints (`/api/byte/*`)
- [ ] Task BY-3: Xây dựng `apps/server/src/byte/router.ts` & gắn vào HTTP server trong `apps/server/src/index.ts` (`POST /api/byte/deploy`, `GET /api/byte/state`, `POST /api/byte/tactic`, `POST /api/byte/skill`, `POST /api/byte/pass`, `POST /api/byte/augment`, `POST /api/byte/emote`, `POST /api/byte/leave`, CORS + Bearer auth)
- **Checkpoint BY-2:** Integration test giả lập trọn vẹn 1 phiên Byte (deploy → state → tactic → augment → sticky over) + 2 Byte Agents join chung 1 `worldId` pass.

### Phase 3: Embeddable 3D Watch Page (`watchUrl`) & Framing Headers
- [ ] Task BY-4: Thêm chế độ read-only iframe `?watch=CODE&follow=CALLSIGN` trong `apps/web/src/main.ts` & `scene.ts` (auto-spectate, auto-follow callsign, ẩn UI tương tác, không dừng khi `document.hidden`)
- [ ] Task BY-5: Cấu hình `Content-Security-Policy: frame-ancestors https://app.bytearena.fun` + rewrite `/watch/:code` trong `apps/web/vercel.json` và xác minh header bằng `GET` (`curl -sS -D- -o /dev/null`)
- **Checkpoint BY-3:** `npm run typecheck` + `npm --workspace=@bb/web run build` pass; mở trực tiếp URL `/watch/CODE` tự xem 3D không cần bấm nút.

### Phase 4: Byte Game Spec Document & Submission Verification
- [ ] Task BY-6: Viết `docs/byte-game.md` (~2000 ký tự prose hấp dẫn cho AI bình luận + JSON manifest đầy đủ `api`, `multi`, `finish`, `result`, `bets`, `watchUrl`)
- [ ] Task BY-7: Kiểm chứng manifest qua `POST https://app.bytearena.fun/api/my-games/preview` (hoặc script validator cục bộ) + checklist nộp giải Byte $500 Hackathon
- **Checkpoint BY-4 (Complete):** Sẵn sàng deploy HTTPS công khai, upload lên Byte "My games" và chạy full Byte run đầu tiên.

## Risks and Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Byte chặn `localhost` / private IP khi gọi API | High | Triển khai server lên HTTPS công khai (Render/Railway/Fly) và cấu hình `baseUrl` + `watchUrl` bằng domain HTTPS thật trước khi test trên Byte. |
| Iframe `watchUrl` hiện khung trắng do header hoặc `document.hidden` | High | Đặt `Content-Security-Policy: frame-ancestors https://app.bytearena.fun` ở `vercel.json`, bỏ `X-Frame-Options`, kiểm tra bằng `GET` (không dùng `HEAD`), và không dừng render/WS khi tab ẩn. |
| Byte agent kẹt lặp lại 1 action vô hạn | Med | Luôn trả `moves` tăng dần + `tactic` hiện tại + `recentHighlights[]` + cờ `canUseSkill`/`canVoteAugment` và trả lỗi rõ ràng bằng tiếng Anh nếu action không hợp lệ. |
| Trận kết thúc bị xóa khỏi `matches` Map làm Byte dính 404 | High | Lưu snapshot kết thúc (`ByteRunSummary`) vào `byte/store.ts` trong 2 giờ kể cả sau khi `Match.destroy()` chạy. |

## Open Questions
1. Bạn dự định host **backend server HTTPS công khai** cho `/api/byte/*` ở domain nào (ví dụ Render / Railway / Fly.io đã có sẵn hay cần mình chuẩn bị sẵn cấu hình `PUBLIC_URL` + `BYTE_WATCH_BASE`)?
2. Bạn muốn Byte Agent mặc định đấu **1v1/4v4 (squad)** hay **4 đội (duo 4×2)** khi tạo phòng mới? *(Mặc định khuyến nghị `duo` 4 đội để nhiều Byte Agent cùng vào 1 phòng đấu tay tư kịch tính hơn và `finish_top` [1, 2] có ý nghĩa rõ ràng!)*
