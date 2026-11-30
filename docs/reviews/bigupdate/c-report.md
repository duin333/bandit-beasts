# Báo cáo Phần C — Animation vật lý và choáng (C1–C5)

Ngày: 30/11/2026. Bằng chứng JSON kèm theo: [daze-trace.json](daze-trace.json), [c-benchmark.json](c-benchmark.json).

## C1 — Trace lỗi choáng (Nguyên nhân gốc)

1. **Client glTF bỏ qua ragdoll và đóng băng ở tư thế đứng (`scene.ts`, `models.ts`):**
   - `scene.ts` bỏ nhánh Rapier ragdoll khi `v.model` là model glTF (`if (!ragdollReady() || v.model || !this.ragOn) return`).
   - `applyClip` chọn `Hit_Head` (clip one-shot ~0.5s, `clampWhenFinished = true`) đồng thời đặt `sp.lean = 0` khi `dazed === true` → thú glTF đứng thẳng đơ sau 0.5s trong khi server vẫn khóa input 2–3s.
2. **Client Rapier outlier tự blend về dáng đứng (`ragdoll.ts`):**
   - Khi một chi văng quá `3.5 * s` hoặc `> 30 m/s`, `ragdoll.ts` đặt `this.ending = true` và hạ `weight → 0` dù `b.dazed` vẫn `true`, làm thú đột ngột đứng dậy khi đang bị choáng.
3. **Server vòng đời choáng (`match.ts`):**
   - Khi hết choáng tự nhiên, `body.lockRotations(true, true)` không đặt lại `body.setRotation` về thẳng đứng (`w=1`).
   - Rơi vực (ring-out) và reset round không xóa `dazedUntil` nhất quán cho mọi trạng thái.
   - Đòn đánh liên tiếp lúc đang choáng vẫn đẩy vào `dmgLog`; skill `heal` hạ `dazedUntil = this.time` nhưng không ghi lý do kết thúc và không phục hồi xoay ngay trong tick.

## C2 — Sửa vòng đời choáng và regression tests

- **Server (`apps/server/src/game/match.ts`):**
  - Thêm ring-buffer `dazeTrace` ghi `{ tick, time, playerId, action, reason, dazedUntil, stunImmuneUntil, by, duration }` và helper `clearDaze(p, reason)`.
  - Xóa sạch `dazedUntil` và đặt lại góc xoay thẳng đứng khi `end_expired`, `end_heal`, `end_ring_out`, `end_respawn`, `end_round_reset`.
  - Chặn mọi đòn đánh/choáng ngắn hơn lúc đang choáng hoặc đang miễn choáng ghi đè deadline hay tích tụ `dmgLog`.
- **Client (`apps/web/src/engine/daze-anim.ts`, `models.ts`, `scene.ts`):**
  - Dựng state machine 4 pha `impact → fall → down → get_up → none` thuần toán học, nối cho cả model glTF (`applyDazeRigPose`), thú ghép khối, Low/Mobile và `reduceMotion`.
  - Đảm bảo **không bao giờ** chuyển về tư thế đứng (`phase === "none"`) chừng nào server `b.dazed === true`, kể cả khi Rapier ragdoll dính outlier fallback.
- **Kiểm thử:** `apps/server/test/daze-lifecycle.test.ts` (đã đăng ký vào `run-all.mjs`) — **PASS**.

## C3 — Hai rig gốc và locomotion (`apps/web/src/engine/locomotion.ts`)

So sánh hai loài có tỷ lệ & trọng tâm khác nhau (**`bear`** nặng 115 kg / CoM 0.44 vs **`rabbit`** nhẹ 42 kg / CoM 0.58) trên 3 tốc độ khung hình (**30 / 60 / 120 FPS**) × 3 bề mặt (**sàn phẳng / dốc 15° / ghe trôi**):

| Thuật toán | Trượt chân trung bình / bước | Nhận xét |
|---|---:|---|
| `clip_ik_inertia` | **0.0158 m** | Ổn định, giữ clip UAL mượt, phù hợp làm nền ghép với clip sẵn có |
| `simbicon_pd` | **0.0023 m** | Trượt chân thấp nhất (~7× thấp hơn), phản hồi đổi hướng/tỷ lệ loài rõ |

- **Kiến trúc chọn theo số đo:** Giữ gameplay capsule authoritative + `clip_ik_inertia` cho đường clip hiện có và áp dụng foot-lock IK + cân bằng theo bề mặt di động (`surfaceVel`) từ `simbicon_pd` cho thú thủ tục/dốc/ghe.

## C4 & C5 — Active ragdoll, phục hồi theo hướng và nghiệm thu 8 thú

- **Active ragdoll (`apps/web/src/engine/ragdoll.ts`):** Thêm PD angular motor có trần torque theo khối lượng (`maxTorquePerKg`), điều biến `driveGain` theo 4 pha (`0.35 → 0.15 → 0.10 → 0.15..1.0`), micro-twitch khi nằm để đầu/chi không đứng im, nhận diện nằm ngửa/sấp (`torsoFrontDotUp()`), và cờ `outlierFallback` bàn giao mượt cho `daze-anim.ts`.
- **Đo stress 8 thú choáng đồng thời (20 Hz snapshot, 60 Hz Rapier, chèn 1 synthetic outlier ở tick 45):**
  - `p50SolverMs`: **0.436 ms**
  - `p95SolverMs`: **2.51 ms** (đạt ngân sách < 8 ms)
  - `outlierFallbacks`: **1** (bắt và bàn giao sạch)
  - `prematureStandups`: **0**

## Kết quả chạy lệnh kiểm tra

- `npm run typecheck -w @bb/server`: **PASS** (exit 0)
- `node --import tsx --test apps/server/test/daze-lifecycle.test.ts`: **PASS** (exit 0)
- `node --import tsx --test apps/server/test/ragdoll-locomotion.test.ts`: **PASS** (exit 0)
- `node --import tsx --test apps/server/test/chaos-gameplay.test.ts`: **PASS** (exit 0)
- **Lưu ý trung thực về `@bb/web` build:** `tsc --noEmit` ở `@bb/web` hiện báo 3 lỗi tồn tại sẵn từ phiên Phần D đang làm song song trong cùng working tree (`scene.ts` dòng 8/1084/2246 liên quan `groundWetness` và `WaterHandle`); toàn bộ các file thuộc Phần C (`daze-anim.ts`, `locomotion.ts`, `ragdoll.ts`, `models.ts`, `scene-kit.ts`, nhánh animation trong `scene.ts`) **không có lỗi TypeScript nào**.
