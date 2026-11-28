# Task List: Byte AI Streamer Integration (`byte-spec.md`)

Source plan: [tasks/plan-byte.md](./plan-byte.md)
Source spec: [spec/byte-spec.md](../spec/byte-spec.md)

---

### Task BY-1: Byte Tactical Autopilot & Highlights Tracker (Isolated Mode)
**Description:** Tạo `apps/server/src/byte/autopilot.ts` cho phép nhân vật có cờ `byteAgent = true` nhận 7 lệnh chiến thuật rời rạc (`hunt_treasure`, `deliver_to_vault`, `raid_enemy_vault`, `ambush_carrier`, `grab_weapon`, `defend_vault`, `brawl_nearest`) và tự động thực thi lái vật lý 60Hz mượt mà mà **không ảnh hưởng** tới người chơi thường hay bot thường trong `Match`, đồng thời ghi nhận 5 sự kiện nổi bật gần nhất (`recentHighlights[]`) để AI bình luận.
**Acceptance criteria:**
- [x] Chỉ chạy cho nhân vật có cờ `byteAgent = true` trong phòng `byteMode = true`; phòng thường và bot thường hoạt động 100% như cũ.
- [x] Nhân vật Byte giữ nguyên tên `callsign` (không gắn hậu tố bot) để Byte khớp đúng avatar trong `multi.roster`.
- [x] Đổi `tactic` thay đổi hành vi thực tế của nhân vật trong `Match`; `use_skill` và `pass_treasure` kích hoạt ngay lập tức khi hợp lệ.
- [x] `recentHighlights[]` lưu tối đa 5 sự kiện mới nhất (nhặt kho báu, cướp két, hạ gục, mở Lõi, ghi điểm).
**Verification:**
- [x] Tests pass: `node --import tsx apps/server/test/byte-api.test.ts`
- [x] Build succeeds: `npm run typecheck`
**Dependencies:** None
**Files likely touched:**
- `apps/server/src/byte/autopilot.ts`
- `apps/server/src/game/match.ts`
- `apps/server/src/game/bots.ts`
**Estimated scope:** Medium (3 files)

### Task BY-2: Byte Run Registry, Multi-Agent Roster & Sticky End Store
**Description:** Tạo `apps/server/src/byte/store.ts` quản lý phiên chạy (`apiKey` → `{ runId, worldId, playerId, callsign, moves }`), xây dựng payload JSON trạng thái gọn nhẹ (`< 16KB`, tự giải thích, đầy đủ `multi.roster` với `id/label/rank/score/self/done`, `solanaProof.seedCommit/seedReveal`), và giữ nguyên kết quả cuối (`status: "over"`, `won`, `finalScore`) trong 2 giờ sau khi trận kết thúc (sticky end).
**Acceptance criteria:**
- [x] `GET` trạng thái hoàn toàn side-effect-free (gọi nhiều lần không tăng `moves` hay đổi game).
- [x] Sau khi `Match` kết thúc và `destroy()`, đọc trạng thái vẫn trả `200 OK` với `status: "over"`, `won: boolean`, `finalScore: number`, `roster[].done: true`.
- [x] Payload JSON luôn `< 16KB` và không lộ `apiKey` hay secret trong body state.
**Verification:**
- [x] Tests pass: `node --import tsx apps/server/test/byte-api.test.ts`
- [x] Build succeeds: `npm run typecheck`
**Dependencies:** Task BY-1
**Files likely touched:**
- `apps/server/src/byte/store.ts`
**Estimated scope:** Small (1 file)

### Checkpoint BY-1: Byte Core Engine Ready
- [x] Autopilot, state builder và sticky-end cache pass unit tests & `npm run typecheck`.

---

### Task BY-3: Byte Public HTTP API Router (`/api/byte/*`)
**Description:** Tạo `apps/server/src/byte/router.ts` và gắn vào HTTP server trong `apps/server/src/index.ts`, cung cấp đầy đủ endpoints: `POST /api/byte/deploy` (hỗ trợ tạo phòng mới hoặc join `{{world}}` có sẵn), `GET /api/byte/state`, `POST /api/byte/tactic`, `POST /api/byte/skill`, `POST /api/byte/pass`, `POST /api/byte/augment`, `POST /api/byte/emote`, `POST /api/byte/leave`, kèm Bearer auth, CORS `Access-Control-Allow-Origin: *`, lỗi rõ ràng bằng tiếng Anh và idempotency theo `moveId`.
**Acceptance criteria:**
- [x] 1 lời gọi `POST /api/byte/deploy` tạo phòng `byteMode = true` riêng biệt (không xuất hiện ở `listRooms` hay `quick` matchmaking) hoặc join `worldId` có sẵn, trả về `{ apiKey, runId, worldId, callsign, ...state }`.
- [x] 2 Byte Agents dùng chung `worldId` xuất hiện cùng nhau trong `roster` của cả hai bên với đúng `callsign`.
- [x] Thiếu/sai Bearer token trả `401` kèm JSON `{"error": "..."}`; lệnh không hợp lệ trả `400` kèm lời giải thích cụ thể.
**Verification:**
- [x] Tests pass: `node --import tsx apps/server/test/byte-api.test.ts`
- [x] Build succeeds: `npm run typecheck`
**Dependencies:** Task BY-2
**Files likely touched:**
- `apps/server/src/byte/router.ts`
- `apps/server/src/index.ts`
- `apps/server/test/byte-api.test.ts`
**Estimated scope:** Medium (3 files)

### Checkpoint BY-2: Byte HTTP API Verified End-to-End
- [x] Test tự động chạy trọn vòng đời: deploy → multi-agent join → state → tactic → skill → augment vote → match over (sticky end) pass 100%.

---

### Task BY-4: Embeddable 3D Spectator Mode (`?watch=CODE&follow=CALLSIGN`)
**Description:** Nâng cấp `apps/web/src/main.ts` và `apps/web/src/engine/scene.ts` để khi mở URL có `?watch=<CODE>&follow=<CALLSIGN>` (hoặc đường dẫn `/watch/<CODE>`), web tự động kết nối chế độ khán giả chỉ đọc (`spectate`), tự bám camera theo đúng thú mang tên `CALLSIGN`, ẩn toàn bộ nút chơi/menu, tắt âm thanh mặc định và không tạm dừng render/WS khi `document.hidden === true`.
**Acceptance criteria:**
- [x] Mở trực tiếp URL `/watch/<CODE>?follow=<CALLSIGN>` trong tab mới (không cookie, không bấm nút) tự vào xem trận 3D ngay lập tức.
- [x] Camera tự bám đúng nhân vật của Byte Agent (nếu chưa có thì bám người dẫn đầu) và vẫn cập nhật khi tab ở nền.
- [x] Không hiển thị nút đăng nhập, nút chơi, hay popup chặn màn hình.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** Task BY-3
**Files likely touched:**
- `apps/web/src/main.ts`
- `apps/web/src/engine/scene.ts`
**Estimated scope:** Small (2 files)

### Task BY-5: Iframe Framing Headers & Deep-Link Rewrite (`vercel.json`)
**Description:** Cấu hình `Content-Security-Policy: frame-ancestors https://app.bytearena.fun` (loại bỏ `X-Frame-Options` nếu có) và rewrite `/watch/:code` → `/index.html` trong `apps/web/vercel.json` để iframe trên Byte hiển thị mượt, không bị khung trắng hay 404.
**Acceptance criteria:**
- [x] `apps/web/vercel.json` có rewrite `/watch/:path*` → `/index.html` và header `Content-Security-Policy: frame-ancestors https://app.bytearena.fun`.
- [x] Kiểm tra bằng `GET` (`curl -sS -D- -o /dev/null`) xác nhận `Content-Type: text/html` và đúng header `frame-ancestors`.
**Verification:**
- [x] Build succeeds: `npm --workspace=@bb/web run build`
**Dependencies:** Task BY-4
**Files likely touched:**
- `apps/web/vercel.json`
**Estimated scope:** Small (1 file)

### Checkpoint BY-3: Watch Screen & Framing Verified
- [x] `npm run typecheck` và `npm --workspace=@bb/web run build` pass.
- [x] Chế độ `/watch/:code` hoạt động độc lập, sẵn sàng nhúng vào iframe của Byte.

---

### Task BY-6: Author Byte Game Spec Document (`docs/byte-game.md`)
**Description:** Soạn tài liệu nộp lên Byte (*My games*) tại `docs/byte-game.md` gồm ~2000 ký tự prose súc tích (luật chơi, chiến thuật, cách đọc state, các khoảnh khắc kịch tính để AI bình luận) và khối ` ```json ` manifest đầy đủ (`api`, `multi`, `actions`, `finish`, `result`, `bets`, `watchUrl`).
**Acceptance criteria:**
- [x] Prose dưới 2500 ký tự, nêu rõ luật 3 Kho Báu, 7 chiến thuật, hệ thống Lõi, và yếu tố Solana provably fair.
- [x] Khối JSON hợp lệ 100% theo `spec/byte-spec.md`: đủ `start`, `auth`, `state`, `actions` (enum rõ cho cả AI & human pad), `multi` (`worldId`, `roster`), `finish`, `result` (`win` + `score`), `bets` (`win`, `reach`, `finish_top`), `watchUrl`.
**Verification:**
- [x] Script kiểm tra cú pháp JSON & đối chiếu mọi field/path trong `docs/byte-game.md` với payload thật từ `byte/store.ts`.
**Dependencies:** Task BY-3, Task BY-5
**Files likely touched:**
- `docs/byte-game.md`
**Estimated scope:** Small (1 file)

### Checkpoint BY-4: Byte Integration Complete
- [x] Toàn bộ test `byte-api.test.ts`, `npm run typecheck`, `npm --workspace=@bb/web run build` pass.
- [x] `docs/byte-game.md` sẵn sàng paste vào Byte (`My games` → Preview → Save → Run) sau khi deploy HTTPS công khai.
