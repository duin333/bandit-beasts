# Bandit Beasts — Kế hoạch tối ưu & phát triển V3

> Ngày lập: 23/11/2026 · Phạm vi: `apps/web`, `apps/server`, `packages/shared`, `programs/bb_vote`.
> Tài liệu gồm kế hoạch (§1–6) và **tiến độ thực hiện (§7)**. Mỗi mục ghi rõ: vị trí, vấn đề, hậu quả, hướng sửa, mức độ.
> Mức độ: 🔴 nghiêm trọng (bug thật / mất tiền / mất input) · 🟠 ảnh hưởng cảm giác chơi rõ · 🟡 tối ưu, nên làm · ⚪ dọn dẹp.
> Cột "Đã xác minh": ✅ đã đọc code/chạy thử xác nhận · 🔍 suy ra từ code, cần đo/tái hiện trước khi sửa.

---

## Mục lục
1. [Lỗi & điểm yếu thuật toán](#1-lỗi--điểm-yếu-thuật-toán)
   - 1.1 Mạng: input, dự đoán, đồng bộ
   - 1.2 Chuyển động & va chạm
   - 1.3 Camera
   - 1.4 Hiệu năng render (client)
   - 1.5 Hiệu năng server
   - 1.6 Bảo mật & thanh toán Solana
   - 1.7 Kiến trúc / bảo trì
2. [Kế hoạch tối ưu theo giai đoạn](#2-kế-hoạch-tối-ưu-theo-giai-đoạn)
3. [Những gì chưa thực hiện](#3-những-gì-chưa-thực-hiện)
4. [Tính năng hay từ game khác — phù hợp gameplay hiện tại](#4-tính-năng-hay-từ-game-khác)
5. [Lộ trình tích hợp Solana](#5-lộ-trình-tích-hợp-solana)
6. [Cách kiểm chứng sau khi sửa](#6-cách-kiểm-chứng)
7. [Tiến độ thực hiện](#7-tiến-độ-thực-hiện-cập-nhật-cuối-đợt-làm-phase-ae)

---

## 1. Lỗi & điểm yếu thuật toán

### 1.1 Mạng: input, dự đoán, đồng bộ

| # | Mức | Vị trí | Vấn đề | Hậu quả | Hướng sửa | Đã xác minh |
|---|---|---|---|---|---|---|
| N1 | 🔴 | `web/src/main.ts:555-561`, `web/src/input.ts:95-113` | Input gửi 30Hz và chỉ lấy **trạng thái phím tại thời điểm gửi** (level-sampled). Nhảy/đấm/tóm là sự kiện cạnh (`!prev`) trên server. | Bấm nhanh Space/J < ~33ms giữa 2 lần gửi → server **không thấy** cú nhảy/đấm. Trong khi client prediction (chạy mỗi frame) đã nhảy → server kéo nhân vật về ("giật ngược"). | Chốt cạnh: `input.read()` trả về `jumpPressed/punchPressed/...` = OR của mọi lần nhấn kể từ lần gửi trước (latch), server dùng cờ này thay vì so `prev`. Hoặc gửi input theo tick (60Hz) kèm số tick. | ✅ |
| N2 | 🔴 | `web/src/predict.ts:59-77`, `:114` | Dự đoán dùng input **mỗi frame** (`input.peek()`), server chỉ nhận mẫu 30Hz → hai bên mô phỏng bằng chuỗi input khác nhau, sai lệch là chắc chắn. Reconcile so với lịch sử theo **thời gian** (`now − RTT`) chứ không theo `ackSeq`. | Sai số thường trực → kéo vị trí liên tục (k=0.25), cảm giác "trôi/dính". | Chuẩn hoá: client mô phỏng đúng bước 60Hz, mỗi bước gắn `seq`; gửi lô input (mảng các bước chưa ack). Server áp từng bước theo `seq`. Reconcile: nhận snapshot có `ackSeq` → đặt lại state server → **phát lại** các input chưa ack (rewind & replay) thay vì nội suy vị trí. | ✅ |
| N3 | 🟠 | `web/src/predict.ts:128-134` | `snapTo` đặt `vx=vy=vz=0`, `grounded=false`. | Mỗi lần lệch > 2.5m hoặc hết choáng → nhân vật khựng lại giữa không trung 1 nhịp. | Snapshot mang theo vận tốc (đã có body.linvel trên server) → snap cả vận tốc. Thêm vận tốc vào codec (int16 ×100). | ✅ |
| N4 | 🟠 | `server/src/match.ts:1468` (`time: +this.time.toFixed(2)`), `shared/codec.ts:29` (float32) | Thời gian snapshot bị làm tròn 10ms rồi lưu float32 (sai số tăng theo thời lượng trận). Client nội suy theo mốc này. | Nội suy giật nhẹ, khó thấy ở 60Hz nhưng rõ ở 120/144Hz; về cuối trận dài sai số float32 lớn hơn. | Gửi **số tick nguyên** (uint32) thay vì giây; client tự đổi = tick/60. | ✅ |
| N5 | 🟠 | `web/src/net.ts:17-24` | Mất kết nối → tự `connect()` lại nhưng là **phiên mới** (id mới), không vào lại trận. | Rớt mạng 2s trên mobile = mất trận. | Cấp `resumeToken` khi vào phòng; server giữ chỗ người chơi 20–30s (bot tạm điều khiển); client gửi `resume` khi kết nối lại. | ✅ |
| N6 | 🟡 | `server/src/index.ts:136` + `match.ts:401-403` | `broadcast` gọi `send` cho từng người, mỗi lần `JSON.stringify` lại cùng một object. | CPU server tăng tuyến tính theo số người × số tin (chat, toast, foam 20Hz…). | `broadcast` stringify một lần, gửi chuỗi đã có. Thêm `sendRaw`. | ✅ |
| N7 | 🟡 | `server/src/match.ts:629` | Gói `foam` gửi 20Hz dạng JSON kể cả khi không có súng/đạn mới. | Băng thông thừa trên map foam_range. | Chỉ gửi khi thay đổi; gộp vào snapshot nhị phân. | 🔍 |
| N8 | 🟡 | `shared/codec.ts` | (Ghi chú sửa: vị trí/quaternion **đã** là int16 từ trước — mô tả "float32" ban đầu là sai.) Còn thừa: thời gian float32, thiếu vận tốc cho reconcile, chưa đo băng thông. | Không đo được → không biết có đạt ≤135 kbps. | Đo thực tế (xem §7); thời gian đổi sang tick nguyên; thêm vận tốc int16. | ✅ |
| N9 | ⚪ | `web/src/predict.ts:75`, `server match.ts:674-678` | `hist.shift()` trong vòng lặp. | O(n) mỗi lần; nhỏ nhưng dễ thay. | Ring buffer cố định. | ✅ |

### 1.2 Chuyển động & va chạm

| # | Mức | Vị trí | Vấn đề | Hậu quả | Hướng sửa | Đã xác minh |
|---|---|---|---|---|---|---|
| M1 | 🔴 | `shared/sim.ts:28-105` vs `server/match.ts:529` | Client dự đoán bằng **trụ tròn đáy phẳng** (R=0.45, HALF_H=0.95) va AABB; server dùng **capsule Rapier** (đáy tròn, ma sát 0, cộng xung lực). | Ở mép bục: capsule trượt xuống, trụ đứng vững → lệch. Va chạm người–người, đẩy, sàn di động khác nhau. | Ngắn hạn: client dùng capsule (điểm gần nhất từ đoạn thẳng tới AABB) + cùng ngưỡng "đứng trên mép". Dài hạn: chạy **Rapier ở client** (đã nạp cho ragdoll) với đúng collider map + character controller giống server (`KinematicCharacterController` ở cả hai). | ✅ |
| M2 | 🟠 | `shared/sim.ts:69` | Duyệt **mọi hộp** của map mỗi bước, giải va chạm 1 lượt, không chặn xuyên (CCD). | Map nhiều hộp → tốn CPU; rơi nhanh (vy ≈ −30 → 0.5m/bước) có thể xuyên sàn mỏng; kẹt góc rung. | Lưới không gian (uniform grid 4m) dựng 1 lần/map; giải 2–3 lượt; quét theo trục Y (swept) khi |vy·dt| > độ dày sàn. | ✅ |
| M3 | 🟠 | `server/match.ts:701-706` | `grounded()` bắn 1 tia thẳng từ tâm. | Đứng mép bục (capsule còn tựa) nhưng tia trượt → không nhảy được; tạo `new RAPIER.Ray` mỗi người mỗi tick. | Shape-cast hình cầu nhỏ hoặc 4–5 tia; thêm **coyote time** 0.1s & **jump buffer** 0.1s (cả client và server dùng chung trong `sim.ts`). Tái dùng một Ray. | ✅ |
| M4 | 🟠 | `server/match.ts:773` | Thân thú luôn quay theo **yaw camera**, không theo hướng chạy. | Chạy ngang/lùi trông như trượt; đấm theo hướng camera chứ không theo hướng thân. | Quyết định thiết kế: (a) giữ "aim theo camera" cho đấm, nhưng thân quay mượt về hướng vận tốc khi không đấm; (b) thêm `faceYaw` riêng trong input. | ✅ |
| M5 | 🟡 | `server/match.ts:759` | `herd` tạo mảng `[...players]` + duyệt mọi người cho **mỗi** người mỗi tick (O(n²) + cấp phát). | Không đáng kể với 16 người, nhưng là dạng lặp lại ở nhiều chỗ (`findInFront`, hit, sell). | Mỗi tick dựng một lưới/bảng vị trí đội một lần, các hệ thống dùng chung. | ✅ |
| M6 | 🟡 | `shared/sim.ts:37` vs server `steerK` | Client hiệu chỉnh `k` theo `dt*60`, server dùng `k` thô (đúng vì bước cố định 60Hz). Nếu đổi TICK_HZ sẽ lệch. | Rủi ro tương lai. | Hàm chung nhận `dt`. | ✅ |
| M7 | 🟠 | (ghi nhận từ trước) | Lỗi "bay lên trời" và "rương bị bán khi đang rơi" chưa tái hiện được. | Mất kho báu oan / phá trận. | Viết test tái hiện (map + bước), thêm assert vận tốc tối đa, giới hạn xung lực cộng dồn trong 1 tick. | 🔍 |

### 1.3 Camera

| # | Mức | Vị trí | Vấn đề | Hậu quả | Hướng sửa | Đã xác minh |
|---|---|---|---|---|---|---|
| C1 | 🟠 | `web/src/scene.ts:1413-1427` | Camera không có **va chạm**: khoảng cách cố định 7.5m, xuyên tường/cây/mái. | Đứng sát tường → camera nằm trong tường, không thấy nhân vật. | Spherecast từ điểm nhìn ra vị trí camera trên lưới AABB map (đã có trong `sim`), kéo camera lại gần; làm mờ vật chắn (dither) thay vì kéo khi vật nhỏ. | ✅ |
| C2 | 🟠 | `web/src/scene.ts:1413` | Chế độ xem (spectate): lọc bỏ `decoy` nhưng lấy `% this.animals.size` (chưa lọc). | Chỉ số vượt mảng → `undefined` → camera về gốc (0,0,0). | Modulo theo độ dài mảng đã lọc. | ✅ |
| C3 | 🟡 | `web/src/scene.ts:1429-1432` | Rung camera dùng `Math.random()` mỗi frame. | Rung "nhiễu trắng", phụ thuộc FPS (144Hz rung dày hơn 60Hz). | Rung bằng noise mượt theo thời gian (trauma²·perlin), giảm theo `exp(-dt)`. | ✅ |
| C4 | 🟡 | `web/src/scene.ts:1436` | Sương mù lerp `dt*2` tuyến tính. | Phụ thuộc FPS nhẹ. | `1 - exp(-dt*2)`. | ✅ |
| C5 | 🟡 | `web/src/scene.ts:1416`, `input.ts:39` | Không zoom, pitch kẹp −0.2..1.2 cố định, không có camera "nhìn về két / rương" khi ôm rương. | Mobile màn nhỏ khó quan sát. | Zoom (cuộn chuột / chụm 2 ngón), FOV theo tỉ lệ màn, tùy chọn tự xoay camera theo hướng chạy (mobile), mũi tên chỉ hướng két khi ôm rương (đã có `#arrows`, cần kiểm). | ✅ |
| C6 | 🟡 | `web/src/scene.ts:456` | `camera.position.clone()` mỗi frame trong motion blur. | Rác GC nhỏ. | Dùng vector tạm. | ✅ |

### 1.4 Hiệu năng render (client)

| # | Mức | Vị trí | Vấn đề | Hậu quả | Hướng sửa | Đã xác minh |
|---|---|---|---|---|---|---|
| R1 | 🟠 | `web/src/scene.ts:1472-1480` | Độ phân giải động coi "chậm" là `dt > 1/40`. Khi người chơi đặt **giới hạn 30 FPS**, dt = 1/30 luôn "chậm". | Pixel ratio tụt dần về 0.7 dù máy dư sức → hình mờ. | So với mục tiêu = `1/fpsCap` (hoặc refresh thực đo), dùng thời gian GPU (`EXT_disjoint_timer_query`) nếu có. | ✅ |
| R2 | 🟠 | `web/src/scene.ts:1478`, `:775-780` | Mỗi lần đổi pixel ratio gọi `resize()` → tạo lại render target của post-processing. | Khựng 1 khung mỗi lần chỉnh (mỗi 1.5–6s khi dao động). | Thêm trễ/khoảng chết (hysteresis), giới hạn 1 lần/10s; hoặc chỉ đổi viewport scissor thay vì realloc. | 🔍 |
| R3 | 🟡 | `web/src/scene.ts:1447-1450` | `stats()` đọc `renderer.info` sau khi composer chạy → chỉ phản ánh pass cuối ("calls 1 · tri 0k" như ảnh F3). | Số liệu hiệu năng sai → không tối ưu được. | `renderer.info.autoReset = false`, reset đầu frame, đọc sau toàn bộ pass. | ✅ |
| R4 | 🟡 | `web/src/scene.ts:1710` và các `withOutline` | Viền (inverted hull) nhân đôi mesh; mỗi đồng xu là mesh riêng + viền. | Draw call tăng gấp đôi; xu nhiều → hàng trăm draw call. | `InstancedMesh` cho xu (1 call + 1 call viền); viền bằng post-process (normal/depth edge) thay vì hull cho vật nhỏ. | ✅ |
| R5 | 🟡 | `web/src/vfx.ts:55` | Cập nhật & ghi matrix cho **cả 600** hạt mỗi frame kể cả hạt chết. | Tốn CPU + upload 600 ma trận/frame. | Danh sách hạt sống (swap-remove), `mesh.count = alive`; cập nhật vị trí trong shader (bắn tham số ban đầu + thời gian). | ✅ |
| R6 | 🟡 | `web/src/scene.ts:479-480` | Bóng `PCFSoftShadowMap`, mọi mesh map `castShadow`. | Nặng trên mobile. | Mobile: `PCFShadowMap`/tắt bóng prop nhỏ, bóng blob cho thú; bake AO/bóng tĩnh vào texture map. | 🔍 |
| R7 | 🟡 | `web/src/ragdoll.ts` | Nạp Rapier WASM ở client chỉ để ragdoll. | Tăng thời gian tải đầu (~2MB). | Lazy-load khi lần đầu cần ragdoll; mobile low dùng lò xo mềm. (Nếu làm M1 dài hạn thì Rapier client trở thành bắt buộc → nạp song song với asset.) | 🔍 |
| R8 | 🟡 | (ghi nhận từ trước) | Menu nạp model chậm trên GL yếu; `menu.json` chỉ vào bản `dist` khi build lại. | Màn chính trống lâu. | Gộp model menu thành 1 GLB (atlas), Draco/Meshopt, ưu tiên nạp diễn viên trước, prop sau. | 🔍 |
| R9 | ⚪ | `web/src/scene.ts:1385` | `new Map` + `new Set` mỗi frame trong render. | Rác GC. | Tái dùng cấu trúc. | ✅ |

### 1.5 Hiệu năng server

| # | Mức | Vị trí | Vấn đề | Hướng sửa | Đã xác minh |
|---|---|---|---|---|---|
| S1 | 🟡 | `server/match.ts:473` | `setInterval(STEP/2)` + bù tối đa 4 tick: ổn, nhưng nhiều phòng trong 1 tiến trình Node chia nhau một luồng. | Đo `PERF_LOG`; tách phòng ra `worker_threads` (mỗi worker N phòng) khi > ~20 phòng. | ✅ |
| S2 | 🟡 | `server/bots.ts:19-21` | Bot dùng `Math.random()` (không theo seed trận). | Phá tính tái lập (replay/kiểm chứng seed commit-reveal), khó viết test ổn định. | Dùng `m.rand()` có seed. | ✅ |
| S3 | ⚪ | `server/match.ts` (`sweepHitAt`, `hist`, …) | Map theo id người chơi không xoá khi rời phòng. | Dọn trong `leave()`. | 🔍 |
| S4 | 🟡 | (ghi nhận) | Test `drops`/`rooms` từng bị treo. | Thêm timeout từng test, đóng socket/interval trong teardown. | 🔍 |

### 1.6 Bảo mật & thanh toán Solana

| # | Mức | Vị trí | Vấn đề | Hậu quả | Hướng sửa | Đã xác minh |
|---|---|---|---|---|---|---|
| X1 | 🔴 | `server/src/index.ts:119`, `:264`, `:280` | `usedSigs` là `Set` **trong từng kết nối**. Nonce trong memo do **client tự chọn**. `verifyPayment` không kiểm tuổi giao dịch. | Trả 1 lần, kết nối lại, gửi lại cùng chữ ký → **mint skin NFT lần nữa** (mất NFT/phí mint của server). Tương tự cosmetics. | Lưu chữ ký đã dùng **toàn cục, bền** (SQLite/Redis, khoá duy nhất). Server cấp nonce (lưu, hết hạn 10 phút, dùng 1 lần). Kiểm `blockTime` < 15 phút, người trả = ví đã SIWS, đích = treasury, số tiền ≥ giá. | ✅ |
| X2 | 🟠 | `server/src/index.ts` + `web/src/loadout.ts` | Mở khoá vật phẩm (quest/SOL) chỉ lưu `localStorage`; server không kiểm. | Sửa localStorage là có mọi khung/hiệu ứng/emote; đổi máy mất đồ đã mua. | Bảng sở hữu ở server (theo ví/tài khoản); server từ chối `frame/fx/emote` chưa sở hữu; vật phẩm mua bằng SOL nên là asset on-chain (xem §5). | ✅ |
| X3 | 🟡 | `server/src/solana.ts:53-61` | `verifyPayment` thăm dò RPC 6 lần × 1s trong luồng xử lý. | RPC chậm → người mua chờ, nhiều yêu cầu đồng thời dồn RPC. | Hàng đợi xác minh + webhook (Helius) hoặc `signatureSubscribe`; giới hạn đồng thời. | ✅ |
| X4 | 🟡 | `server/match.ts` (toast/chat) | Server gửi chuỗi **tiếng Việt** (toast, thông báo), client dịch bằng từ điển/regex. | Thêm ngôn ngữ / đổi câu là vỡ dịch. | Gửi `key + tham số`, client tra bảng i18n. | ✅ |
| X5 | 🟡 | `server/index.ts:132` | Giới hạn 150 tin/giây/kết nối, không giới hạn theo IP, không giới hạn tạo phòng. | Spam phòng/kết nối. | Token bucket theo IP; trần số phòng mỗi IP. | 🔍 |

### 1.7 Kiến trúc / bảo trì

- ⚪ Các file rất dài, mỗi dòng rất dài (`scene.ts` ~105KB, `match.ts` ~73KB). Tách `scene.ts` → `camera.ts`, `players.ts`, `stage.ts` (menu), `room.ts` (shop), `water.ts`; `match.ts` → `movement.ts`, `combat.ts`, `economy.ts`, `events.ts`. Bật Prettier với `printWidth` 140 để review được.
- ⚪ Không có test tự động cho client (dự đoán, nội suy). Thêm test Node cho `predict.ts` với chuỗi input giả + server giả (dùng chung `sim.ts`).
- 🟡 `menu.json` chỉ sửa được khi chạy `vite` dev và cần build lại; thêm lệnh `npm run menu:check` báo khác biệt `public` ↔ `dist`.

---

## 2. Kế hoạch tối ưu theo giai đoạn

Thứ tự ưu tiên: sửa thứ làm **mất input / mất tiền** trước, rồi tới **cảm giác điều khiển**, cuối cùng là **hiệu năng**.

### Giai đoạn A — Sửa lỗi nghiêm trọng (≈ 3–4 ngày)
1. **X1** chống phát lại thanh toán: kho chữ ký toàn cục + nonce do server cấp + kiểm `blockTime`. Test: gửi lại cùng chữ ký qua 2 kết nối → chỉ mint 1 lần.
2. **N1** chốt cạnh nhảy/đấm/tóm/lặn. Test: bấm-thả trong 10ms → server ghi nhận 1 lần nhảy.
3. **C2** spectate modulo. **R1** ngưỡng độ phân giải động theo giới hạn FPS. **R3** số liệu F3 đúng.
4. **M7** viết test tái hiện "bay lên trời" và "bán khi đang rơi" (cần bạn cho map/bước tái hiện).

### Giai đoạn B — Netcode chuẩn (≈ 1–1.5 tuần)
1. **N2** input theo tick + rewind & replay; gửi lô input chưa ack (dự phòng mất gói).
2. **N3/N4** snapshot mang vận tốc + số tick nguyên.
3. **M1 ngắn hạn** client dùng capsule; **M3** coyote time + jump buffer dùng chung.
4. **N5** vào lại trận sau rớt mạng (resumeToken, bot giữ chỗ).
5. Đo: sai số reconcile trung bình (F3 đã có `lệch`), mục tiêu < 5cm ở ping 150ms (`NET_LAG_MS=150`).

### Giai đoạn C — Camera & cảm giác (≈ 4–5 ngày)
1. **C1** camera tránh vật chắn + làm mờ vật nhỏ chắn tầm nhìn.
2. **C3/C4** rung camera theo noise, lerp theo `exp`.
3. **C5** zoom, chụm 2 ngón trên mobile, tự xoay theo hướng chạy (tùy chọn), mũi tên chỉ két khi ôm rương.
4. **M4** thân thú quay theo hướng chạy, đấm theo hướng nhìn.

### Giai đoạn D — Hiệu năng (≈ 1 tuần)
1. **R4** xu & prop lặp → InstancedMesh; viền post-process cho vật nhỏ.
2. **R5** VFX chỉ cập nhật hạt sống / chuyển sang GPU.
3. **R6** tier đồ hoạ mobile (bóng, outline, bloom tắt; pixel ratio ≤ 1.25 đã có).
4. **R2** hysteresis độ phân giải động. **R7/R8** nạp lười Rapier, gộp model menu.
5. **N6/N7/N8** broadcast 1 lần stringify, foam vào snapshot, lượng tử hoá vị trí/quaternion. Mục tiêu ≤ 135 kbps/người ở 16 người.
6. **S1** tách worker khi nhiều phòng; **M2** lưới không gian cho va chạm dự đoán.

### Giai đoạn E — Dọn kiến trúc (song song, cơ hội)
Tách file lớn (§1.7), i18n theo key (X4), bot dùng seed (S2), dọn Map khi rời (S3), timeout test (S4).

---

## 3. Những gì chưa thực hiện

So với `KE_HOACH_GAME_WEB3_ANIMAL_BANDITS.md` (checklist §19) và các phiên làm việc gần đây.

**Gameplay / nội dung**
- 🟡 Cân bằng 27 thú: đã có công cụ `apps/server/test/balance.ts` (bot đấu bot, thống kê thắng/thị phần theo thú). **Chưa chạy đủ mẫu** (cần ≥ 300 trận để có ý nghĩa) và là số liệu của bot, không phải người.
- ⏸ Hình học thiếu ở một số thú (chân/cổ) — **không cần làm** (chủ dự án xác nhận, chỉ ghi nhận).
- [ ] Khớp bộ phận trong trang chỉnh menu: pivot là ước lượng (đuôi mèo không thấy đổi) — chưa sửa (cần dữ liệu rig từ bạn).
- 🟡 Hai lỗi chưa tái hiện: bay lên trời, rương bán khi đang rơi — **đã gia cố** (kẹp vận tốc, chỉ bán khi đã chạm đất ≥ 0.3s, test stress 11 map không thấy thú bay) nhưng **không tái hiện được** nên chưa thể khẳng định đã hết. Cần map + các bước cụ thể.
- [ ] Ghi lại / xem lại trận (replay), killcam khi bị cướp — **chưa làm** (cần lưu luồng snapshot + trình phát riêng; để giai đoạn sau).

**Hệ thống**
- 🟡 Tài khoản + cơ sở dữ liệu: **chưa có tài khoản/DB thật**. Đã làm bản tạm theo ví, lưu file JSON phía server: đồ đã mua (`cosstore`), tiến trình nhiệm vụ (`profstore`). Chưa có đăng nhập không-ví, chưa có DB.
- ✅ Server kiểm quyền dùng khung/hiệu ứng/emote bán bằng SOL (X2) — theo ví đã mua. Đồ mở bằng nhiệm vụ: server chưa kiểm (chỉ có số liệu cho ví đã liên kết).
- [ ] Matchmaking theo vùng + MMR/xếp hạng — chưa làm (cần DB tài khoản + nhiều server).
- ✅ Vào lại trận sau rớt mạng (N5): giữ chỗ 30s (bot điều khiển tạm), vào lại bằng token. Test `resume.test.ts`. Chưa thử trên mạng di động thật.
- [ ] Transport WebTransport / server Rust (kế hoạch gốc) — **không làm**: vẫn WebSocket + Node.
- 🟡 Load test: **không thể test 5.000 CCU ở đây**. Đã có `test/load.ts` (CPU/phòng) và đo băng thông snapshot (xem §7).
- ✅ Gamepad (Standard mapping), 🟡 "auto-grab" mobile → làm dạng **chạm để giữ / chạm lại để thả** (không tự chộp, vì chộp là hành động có chủ đích), ✅ chế độ chống nóng máy (Cài đặt → Đồ hoạ). Chưa thử tay cầm / nhiệt thực tế.
- ⏸ Thử trên điện thoại thật — **không cần làm** (mới thử bằng trình duyệt giả lập 844×390 / 390×844).
- [ ] Trang chỉnh menu chỉ chạy trên desktop + `vite` dev — giữ nguyên (công cụ nội bộ).

**Solana**
- ✅ Chống phát lại thanh toán (X1): nonce do server cấp gắn ví, kho chữ ký bền toàn server, giới hạn tuổi giao dịch 15 phút. Test `paystore.test.ts`. **Chưa thử với giao dịch devnet thật.**
- [ ] Huy hiệu bằng cNFT (Bubblegum) — chưa làm (cần kiểm chứng on-chain).
- [ ] Season Pass, nhiều ví / ví nhúng, Mobile Wallet Adapter (Android), deeplink iOS — chưa làm (cần thiết bị + ví thật).
- [ ] Audit + verifiable build cho `bb_vote`, triển khai mainnet — **không làm** (cần bên audit; dự án đang khoá ở devnet).
- 🟡 Đọc túi đồ on-chain (DAS): đã viết `listOwnedSkins` + đồng bộ khi đăng nhập ví; **chưa chạy thử** vì cần RPC hỗ trợ DAS (Helius…), RPC devnet công cộng không có — lỗi thì trả rỗng, không ảnh hưởng.

**Việc của bạn (dọn tay)**
- [ ] Xoá `_glb_out/upd29…upd40.tgz` (classifier chặn lệnh xoá của tôi).

---

## 4. Tính năng hay từ game khác

Lọc theo 3 tiêu chí: hợp vòng chơi **gom xu → cướp/bán kho báu**, làm được trên web/mobile, **không pay-to-win**.

| Ý tưởng | Lấy từ | Áp vào Bandit Beasts | Công sức |
|---|---|---|---|
| **Hệ thống ping** (đánh dấu rương, địch, "cần hỗ trợ") | Apex Legends | Chuột giữa / nút trên mobile → biểu tượng trên đầu + minimap; thay chat gõ chữ trên mobile. Dùng icon Kenney. | S |
| **Quick chat / vòng emote** | Rocket League, Fortnite | Giữ nút emote → vòng 8 câu soạn sẵn đã dịch sẵn 5 ngôn ngữ (đã có emote bar, mở rộng thành wheel). | S |
| **Treo thưởng đầu người dẫn đầu** (bounty) | Brawl Stars (Bounty) | Đội dẫn ≥ 2 kho → người ôm rương của họ bị đánh dấu, hạ gục được thưởng xu. Cơ chế bắt kịp tự nhiên. | S |
| **Rương mồi / rương nguyền** | Sea of Thieves | Thỉnh thoảng thả rương giả (nổ choáng khi bán) hoặc rương nặng (2 người khiêng nhanh hơn). Hợp Lõi map (thẻ M). | M |
| **Leo bám mép / ném người khỏi bục** | Gang Beasts, Human Fall Flat | Tóm mép bục khi rơi (giữ tóm), kéo người khác khỏi mép. Tận dụng ragdoll đã có. | M |
| **Vũ khí vui nhặt trên map** | Party Animals | Mở rộng "cá khô" sang gậy bóng chày (đánh bay xa), chảo (phản đòn), bóng nước (choáng vùng). Có giới hạn lượt dùng. | M |
| **Vòng loại nhiều hiệp + vương miện** | Fall Guys | Chế độ "Đại tiệc": 3 hiệp ngắn trên 3 map khác nhau, đội điểm thấp bị loại, hiệp cuối giành vương miện. | L |
| **Thử thách ngày / tuần** | Fortnite, Stumble Guys | Đã có bộ đếm stats (`addStat`) → thêm nhiệm vụ xoay vòng (bán 3 rương, chuyền 5 lần…) thưởng khung/emote. Cần server lưu (X2). | M |
| **Replay & khoảnh khắc nổi bật** | Rocket League | Server đã giữ lịch sử tư thế; ghi snapshot cả trận (đã nhị phân) → xem lại, cắt clip 10s "cướp ngoạn mục" để chia sẻ. | L |
| **Bản đồ do người chơi tạo** | Stumble Guys, Fall Guys Creative | Trình sửa map (`editor.ts`) đã có → cho xuất/nhập JSON, phòng riêng chơi map tự tạo, bình chọn map hay. | L |
| **Chế độ xem & dự đoán cho khán giả** | Twitch Predictions | Khán giả đã vote Sự kiện Hỗn loạn → thêm dự đoán đội thắng bằng điểm miễn phí (không tiền thật). | S |
| **Đồng đội AI lấp chỗ khi rớt mạng** | Rocket League, Overwatch | Kết hợp N5: bot giữ chỗ đến khi người chơi vào lại. | S |
| **Bộ sưu tập / album thú** | Pokémon, Party Animals | Trang thú đã sở hữu skin, thống kê theo thú, huy hiệu theo thú. | S |

Ưu tiên đề xuất: **ping + quick chat** (giải quyết luôn chat trên mobile) → **bounty** (cân bằng) → **leo bám mép** → **thử thách ngày** (sau khi có tài khoản).

---

## 5. Lộ trình tích hợp Solana

**Hiện có:** SIWS đăng nhập ví (Phantom/Solflare/Backpack qua `window`), chương trình `bb_vote` (vote bậc hai, init/cast/finalize/withdraw), mint Metaplex Core (skin chuyển nhượng, royalty 5%; huy hiệu vô địch bị đóng băng), mua cosmetics bằng SOL kiểm ở server, commit-reveal seed trận, 2 profile (VN hạn chế / Hackathon đầy đủ).

**Nguyên tắc giữ nguyên:** không pay-to-win; mọi tính năng có tiền phải tắt được theo profile; trận không bao giờ chờ chain.

### Giai đoạn S1 — An toàn trước tiên (bắt buộc trước mainnet)
1. X1: kho chữ ký dùng 1 lần (DB), nonce server cấp, kiểm `blockTime`, người trả, đích, số tiền.
2. Chuyển từ thăm dò RPC sang webhook / `signatureSubscribe`, hàng đợi mint có thử lại (idempotent theo `nonce`).
3. Priority fee + `getLatestBlockhash` mới + gửi lại khi hết hạn blockhash (ví client).
4. `bb_vote`: test Anchor đầy đủ, `close` tài khoản round để thu lại rent, verifiable build, audit nhỏ.

### Giai đoạn S2 — Sở hữu on-chain là nguồn sự thật
1. Cosmetics mua bằng SOL (khung, hiệu ứng, emote hiếm) mint thành asset Core trong một **Collection** riêng; server đọc DAS `getAssetsByOwner` để biết sở hữu → đổi máy không mất đồ, có thể bán lại (royalty về treasury).
2. Huy hiệu (vô địch, cột mốc nhiệm vụ) chuyển sang **cNFT (Bubblegum)** — chi phí mint gần như 0.
3. Thuộc tính động bằng plugin `Attributes` của Core (số trận thắng với skin đó), cập nhật theo lô cuối ngày.

### Giai đoạn S3 — Trải nghiệm ví tốt hơn (mobile)
1. Wallet Standard (`@wallet-standard/app`) thay dò `window.*`.
2. **Mobile Wallet Adapter** cho Android PWA; deeplink Phantom/Solflare cho iOS.
3. Ví nhúng (đăng nhập email/Google tạo ví) cho người mới — tuỳ chọn, theo profile.
4. **Solana Actions / Blinks**: link "Mua skin Gấu Băng" / "Vote sự kiện trận #ABC" chia sẻ lên X/Discord, ký ngay trong feed.

### Giai đoạn S4 — Tính năng cộng đồng (không P2W, cân nhắc pháp lý)
1. **Season Pass** là NFT: mở khoá tuyến thưởng cosmetics theo nhiệm vụ; hết mùa vẫn giữ được làm kỷ niệm.
2. **Bảng xếp hạng có chứng thực**: mỗi ngày ghi Merkle root kết quả trận (đã có commit-reveal seed) lên chain → ai cũng kiểm được.
3. **Quỹ giải đấu do nhà tài trợ góp** (không thu phí người chơi) chia thưởng qua chương trình escrow — chỉ ở profile Hackathon/khu vực hợp lệ.
4. **Vote khán giả** mở rộng `bb_vote` cho dự đoán đội thắng bằng điểm miễn phí; phần trả phí giữ quadratic như hiện tại.
5. Không làm: cá cược ăn tiền, vé vào trận trả phí, vật phẩm tăng chỉ số bán bằng tiền.

---

## 6. Cách kiểm chứng

| Hạng mục | Cách đo | Đạt khi |
|---|---|---|
| Mất input (N1) | Bot test bấm-thả 10ms × 1000 lần | 100% được server ghi nhận |
| Netcode (N2–N4) | `NET_LAG_MS=150`, F3 "lệch" | Trung bình < 5cm, không giật ngược khi nhảy |
| Camera (C1) | Đi sát 20 bức tường trên 11 map | Không lần nào camera nằm trong tường |
| FPS mobile | Điện thoại tầm trung thật, map nặng nhất, 16 người | ≥ 50 FPS ổn định 10 phút, không nóng quá |
| Băng thông (N8) | Đếm byte/giây ở client, 16 người | ≤ 135 kbps/người |
| Thanh toán (X1) | Gửi lại chữ ký qua kết nối mới, chữ ký cũ > 15 phút | Bị từ chối, chỉ mint 1 lần |
| Hiệu năng server (S1) | `PERF_LOG=1`, 20 phòng × 16 bot | Tick trung bình < 4ms, tệ nhất < 12ms |

---

## 7. Tiến độ thực hiện (cập nhật cuối đợt làm Phase A–E)

Ký hiệu: ✅ xong và có test/đo · 🟡 xong một phần / chưa kiểm chứng đầy đủ · ❌ không làm (lý do ghi rõ).

| Mục | Trạng thái | Ghi chú / bằng chứng |
|---|---|---|
| N1 mất input bấm ngắn | ✅ | Cờ cạnh `jp/pp/gp/dp` + hàng đợi input theo bước 60Hz; `input.test.ts` |
| N2 dự đoán ↔ server khác chuỗi input | ✅ | Mỗi bước 1/60s có seq, server tiêu thụ 1 bước/tick, client rewind + phát lại theo `ackSeq`; `predict.test.ts` ping 150ms: lệch TB **0.10m** (không dự đoán: 1.74m). *Mục tiêu <5cm chưa đạt* — 10cm là sai số hiển thị đo ở ping 150ms |
| N3 snap mất vận tốc | ✅ | Snapshot mang vận tốc (int16) |
| N4 thời gian snapshot | ✅ | Tick nguyên uint32 |
| N5 vào lại trận | ✅ | `resume.test.ts`; chưa thử rớt mạng thật |
| N6 stringify mỗi người | ✅ | WeakMap theo object |
| N7 foam 20Hz thừa | ✅ | Chỉ gửi khi đổi |
| N8 băng thông | ✅ đo | Snapshot 8 thú ≈ 322 B → **51.6 kbps** @20Hz (≈ 100 kbps cho 16 thú, ước theo tuyến tính) + JSON khác ≈ 2.4 kbps. Đạt ≤135 kbps trên giấy; chưa đo qua mạng thật |
| N9 hist.shift | 🟡 | Giữ nguyên (nhỏ); lịch sử client đã có trần 240 |
| M1 capsule client ↔ server | ✅ | Capsule 3 cầu + chia bước nhỏ ở `sim.ts` |
| M2 lưới không gian va chạm | ✅ | `grid.test.ts`: khớp tuyến tính từng bước trên mọi map, **nhanh ≈ 9×** |
| M3 grounded/coyote/jump buffer | ✅ | COYOTE = JUMP_BUFFER = 0.1s dùng chung |
| M4 thân quay theo hướng chạy | ✅ | `by` trong input, đòn đánh vẫn theo hướng ngắm. **Chưa kiểm bằng mắt** trên thiết bị |
| M5 herd cấp phát | ✅ | Bỏ mảng tạm |
| M6 | 🟡 | Giữ nguyên (chỉ rủi ro khi đổi TICK_HZ) |
| M7 bay trời / bán khi rơi | 🟡 | Gia cố, **chưa tái hiện được** nên chưa khẳng định hết |
| C1 camera xuyên tường | ✅ | Tia từ điểm nhìn, kéo vào tức thì / nới ra mượt. *Chưa làm "mờ vật nhỏ chắn tầm nhìn"*; chưa chạy bài kiểm "20 bức tường × 11 map" |
| C2 spectate | ✅ | |
| C3 rung camera | ✅ | Sin lệch pha ∝ trauma², không phụ thuộc FPS |
| C4 fog lerp | ✅ | `1 − exp(−dt·2)` |
| C5 zoom / mũi tên về két | ✅ | Cuộn chuột / chụm 2 ngón (0.45×–1.5×), mũi tên xanh về két khi ôm rương. *Chưa làm*: tự xoay camera theo hướng chạy |
| C6 | ✅ | Vector tạm |
| R1/R2/R3 | ✅ | Đã làm ở Phase A |
| R4 xu InstancedMesh | ✅ | 2 InstancedMesh (thân + viền) thay hàng trăm mesh. *Chưa làm*: viền post-process cho prop |
| R5 VFX hạt sống | ✅ | Swap-remove + `count` |
| R6 mobile shadow | 🟡 | PCF thường cho mobile/low; chưa có bóng blob |
| R7 lazy Rapier | ✅ | `import()` động, nạp lúc rảnh |
| R8 menu nạp chậm | 🟡 | Nạp từng loại model riêng, xong cái nào hiện cái đó. **Không** gộp model/Draco (đụng vào asset, bạn dặn giữ nguyên) |
| R9 rác GC | ✅ | Tái dùng Set/Map |
| S1 tách worker | ❌ | `load.ts`: 20 phòng × 8 thú ≈ 11.7 ms/tick TB → 1 lõi ≈ 28 phòng theo TB (≈ 7 theo đỉnh p99). Chưa cần tách worker ở quy mô hiện tại; làm khi vượt ~20 phòng |
| S2 bot seed | ✅ | RNG riêng theo seed trận (không lẫn với chuỗi loot kiểm chứng) |
| S3 dọn Map theo id | ✅ | |
| S4 timeout test | ✅ | `test/run-all.mjs`; `drops` chuyển sang `npm run test:slow` (≈ 7 phút) |
| X1 chống phát lại | ✅ | Xem §3 |
| X2 quyền sở hữu | ✅ | `cosstore` theo ví + `profstore` |
| X3 hàng đợi xác minh | ❌ | Chưa làm |
| X4 i18n theo key | 🟡 | Không đổi sang key; thay bằng test `i18n-coverage` (bắt chuỗi server thiếu dịch) — **tìm ra và bổ sung 22 chuỗi thiếu bản dịch** |
| X5 rate limit theo IP | ❌ | Chưa làm |
| §1.7 tách file lớn | ❌ | Chưa tách `scene.ts` / `match.ts` (rủi ro lớn, lợi ích thấp lúc này) |

**Không kiểm chứng được trong môi trường này:** điện thoại thật (bạn xác nhận không cần), giao dịch SOL thật trên devnet, DAS, tay cầm thật, FPS trên GPU thật, load test mạng.

---

## 8. Tiến độ thực hiện mục 4 (đợt làm tính năng V4)

Làm **tất cả mục 4 trừ "Chế độ xem & dự đoán cho khán giả"** (theo yêu cầu). Thiết kế chi tiết: `docs/KE_HOACH_TINH_NANG_V4.md` §3. Ký hiệu như §7.

| Tính năng | Trạng thái | Đã làm / bằng chứng | Giới hạn thật |
|---|---|---|---|
| Ping chiến thuật | ✅ server · 🟡 client | `social.test.ts` (chỉ đồng đội nhận, giới hạn tốc độ, toạ độ sai bị bỏ). Phím G / chuột giữa / nút cảm ứng, icon Kenney | Client biên dịch + build OK, **chưa kiểm bằng mắt** trong trận; chưa có ping trên minimap |
| Quick chat (vòng 8 câu) | ✅ server · 🟡 client | Giữ Q mở vòng, 1–8 gửi; dịch 5 ngôn ngữ ở client | Như trên: chưa kiểm bằng mắt |
| Treo thưởng (bounty) | ✅ | `treasure-kinds.test.ts`: đánh dấu 👑, +0.25 kho cho đội hạ gục, hồi 30s, tự gỡ | Con số thưởng (0.25 kho) **chưa cân bằng bằng `balance.ts`** |
| Rương nguyền / nặng | ✅ server · 🟡 client | Nguyền: bán xong không điểm + choáng vùng 1.5s; nặng (thẻ map M14 "Rương Nặng"): chậm ×0.8, bán ×1.5 nếu không có đồng đội ≤2.5m, không chuyền được; codec mang `kind`; dự đoán client suy từ snapshot | Rương nguyền chỉ hé ánh tím khi lại gần (≤3m) — hiệu ứng chưa kiểm bằng mắt; pool lõi từ 30 → 31 |
| Leo bám mép | ✅ server · 🟡 client | `ledge.test.ts`: bám khi rơi sát mép + giữ Chộp, treo ≤3s, Nhảy leo lên, bị chộp kéo rơi; cờ `hang` trong snapshot | Client **ngừng dự đoán** khi đang bám (server giữ vị trí) thay vì mô phỏng trong `sim.ts`; hoạt ảnh chỉ giơ 2 tay, chưa dùng ragdoll |
| Vũ khí vui | ✅ | `weapons.test.ts`: gậy (hất ×2, vung chậm 0.3s), chảo (đỡ 1 cú phía trước + phản choáng 0.6s), bóng nước (2 quả, nổ choáng vùng 2m); thùng vũ khí xuất hiện đều (không cần thẻ) | Model vũ khí là hình thay thế đơn giản (đổi màu/tỷ lệ cái cá), không thêm asset |
| Thử thách ngày/tuần | ✅ | `challenges.test.ts`: chọn xác định theo ngày UTC+7, cuộn kỳ, lưu theo ví (`profstore`), cộng "challenges" mở khung **Thử Thách** | Không có "Điểm Fan" (phụ thuộc tính năng khán giả đã loại) nên thưởng chỉ là khung; thử thách "cổ vũ khi xem" không có |
| Album thú | ✅ | Thống kê theo loài (trận/thắng/bán/hạ gục), lưu theo ví + cục bộ, trang ở menu "Thử thách" | Không có huy hiệu riêng theo thú |
| Đại tiệc | ✅ server · 🟡 client | `party.test.ts`: 3 hiệp × 3 phút, loại đội thấp nhất sau hiệp 1–2 (ngồi ghế khán giả), vô địch ở hiệp cuối, trả người bị loại | Chưa thử với người chơi thật trên 2 trình duyệt; huy hiệu Core chỉ mint ở hiệp cuối; không có Điểm Fan |
| Replay + killcam | ✅ server · 🟡 client | `replay.test.ts`: ghi roster + snapshot nhị phân + điểm nhấn, gzip, giải mã lại, dọn sau 48h; `/replay/<id>`; trình phát có tạm dừng/tốc độ/tua/điểm nhấn, đổi người xem (Tab), quay clip 10s (`MediaRecorder`) | **Chưa chạy trình phát và quay clip trong trình duyệt thật**; không có camera bay tự do (chỉ quay quanh người được chọn); killcam chọn "kẻ tấn công" = địch gần nhất lúc rơi (suy đoán) và chỉ chạy khi rơi khỏi map |
| Bản đồ người chơi tạo | ✅ server · 🟡 client | `custommap.test.ts`: spec 1/4 map → nhân 4 đối xứng, server kiểm giới hạn/luật (két/spawn/xu không bị chắn, có sàn), không model ngoài, đăng ký không lẫn vào `MAPS`, chạy 5s trong trận; thư viện cộng đồng 👍 | **Không có trình soạn trực quan** (nhập/xuất JSON + xem trước từ trên xuống; `editor.ts` thật ra là trình sửa rig thú, không phải map); chưa chạy `fence/stress` trên map mới và chưa kiểm khả năng đi tới giữa các base |
| Chế độ xem & dự đoán cho khán giả | ⏸ chưa làm | Theo yêu cầu: để lại | — |

**Kiểm chứng đợt này:** `tsc` web + server sạch; `node test/run-all.mjs` — 21/21 bài qua (thêm `social`, `treasure-kinds`, `ledge`, `weapons`, `challenges`, `party`, `replay`, `custommap`); `vite build` OK; trình duyệt headless mở được màn "Thử thách" + "Album" không lỗi console; chạy thật 1 phòng với map tuỳ chỉnh qua WebSocket (start mang spec, ping nhận được). **Chưa làm:** cân bằng bằng `balance.ts` cho bounty/rương/vũ khí, thử đa người trên trình duyệt thật, thử điện thoại thật.

### 8.1 Đợt bổ sung (đóng các việc còn dang dở của §8)

- **Cân bằng** (`apps/server/test/balance-v4.ts`, 24 trận bot solo/biến thể, 300 s; mẫu nhỏ nên sai số ~±9%): đội dẫn ở phút 2 thắng 83% (gốc) → 94% (+bounty) → 89% (+nguyền) → 88% (+thùng vũ khí); thẻ Rương Nặng 89% (9 trận). Chênh lệch két ≈0.5 ở mọi biến thể, không trận nào kết thúc sớm. **Kết luận trung thực:** các khác biệt nằm trong sai số, dữ liệu không đủ để chỉnh số; giữ nguyên `BOUNTY.rewardBank=0.25`, `cursedChance`. Bot không phản ánh người thật nên cần theo dõi khi có người chơi thật. Bot-vs-bot cho thấy bản gốc đã khá "một chiều" (đội dẫn thắng nhiều), bounty chưa chứng minh được tác dụng kéo cân bằng.
- **Leo bám mép:** `findLedge`/`ledgeClimbPos` chuyển sang `packages/shared/src/sim.ts`, server và client dùng chung; `predictStep` dự đoán bám/treo/leo/nhả nên client không còn ngừng dự đoán khi treo. `ledge.test.ts` thêm ca đối chiếu điểm bám và điểm leo giữa client và server (qua).
- **Replay:** nút chữ thay emoji lỗi; thêm **camera tự do** (WASD, Q/E hạ-nâng, Shift nhanh); killcam chọn kẻ tấn công theo kẻ địch tiến sát nhất trong 1.5 s cuối (trước đây chỉ xét khung cuối). Camera tự do, killcam mới và clip MediaRecorder **chưa kiểm bằng mắt/trên trình duyệt thật** (MediaRecorder không chạy được trong headless).
- **Bản đồ tự tạo:** thêm trình sửa trực quan ngay trên bản xem trước (bấm chọn, kéo di chuyển, bấm chỗ trống để đặt, sửa rộng/sâu/cao, xoá) và kiểm tra **liên thông** (BFS lưới 1 m: két các đội phải đi tới được từ két đội 1, ≤25% điểm xu bị cô lập); `custommap.test.ts` có ca tường bao kín két. Trình sửa chưa thử bằng mắt/cảm ứng; liên thông là xấp xỉ (không tính hết cầu thang/nhảy kép, có thể chặn nhầm map rất khít).
- **Phần thưởng:** "Điểm Fan" vẫn phụ thuộc chế độ khán giả (chưa làm). Bù bằng khung mới **Bậc Thầy Thử Thách** (20 thử thách, Sử thi). Không thêm emote/hiệu ứng mới vì hiệu ứng cần phần dựng riêng.
- **Pool lõi:** rà lại, 31 lõi = 17 thẻ đội + 14 thẻ map (bạc 7+5, vàng 6+5, kim cương 4+4); cấu trúc hợp lệ, sửa chú thích cũ "30 lõi".
- **Kiểm chứng:** tsc web + server sạch, 21/21 bài trong `run-all.mjs` qua, `vite build` thành công, `sw.js` bb-v46.

### 8.2 Cài đặt mới và sách hướng dẫn

- **Cài đặt:** tab Hiển thị chia nhóm Thông tin, Phối hợp đội, Trong trận; thêm công tắc hiện ping đồng đội, hiện vương miện treo thưởng, hiện nút Ping và Chat nhanh trên cảm ứng, giữ Killcam. Tab Điều khiển thêm các phím Ping (G, chuột giữa), Chat nhanh (Q), Emote (V), Chat (Enter), Cài đặt (O) và sửa dòng phím F3/F4 bị ghi nhầm là Ping.
- **Sách hướng dẫn:** nút hình cuốn sách nằm bên phải nút Thoát game ở màn hình chính, mở trang `guide` gồm 18 chương (giới thiệu, vào trận, điều khiển, Kho Báu, chiến đấu, bám mép, thú, vũ khí, rương đặc biệt, thẻ lõi, phối hợp, Đại tiệc, bản đồ, replay, thử thách, cửa hàng, cài đặt, mẹo). Dùng lại khung, tab, nút và icon Kenney của game. Nội dung đủ 5 ngôn ngữ (vi, en, zh, ja, ko), mỗi ngôn ngữ 18 chương cùng id. Icon cuốn sách `book.png` do mình vẽ vì bộ icon có sẵn không có icon này.
- **Kiểm chứng:** xem bằng trình duyệt headless (màn hình chính, trang hướng dẫn, bảng phím), không lỗi console. Test `treasure` từng lỗi một lần khi chạy cả bộ lúc máy tải nặng nhưng qua 3/3 lần khi chạy riêng; chưa tìm ra nguyên nhân gốc, nghi do thời gian chờ.

### 8.3 Sửa lỗi sau khi dùng thử

- **Bản đồ tự tạo:** chuyển thành cửa sổ nổi (trước đây mở ngay trong lưới phòng chờ nên đè lên ô đội và danh sách map). Đại tiệc đưa lên mục Chế độ vì ô tick cũ nằm quá sâu trong mục Phòng.
- **Gỡ hàng rào bao quanh mép map:** `fenced()` giờ trả nguyên map; ai chạy ra mép sẽ rơi và hồi sinh như cơ chế ring-out gốc. Rương rơi ra ngoài sàn được dời lại chỗ khác (đã có sẵn). Các hàng rào trang trí bên trong map (nhà dân, rừng, thị trấn) giữ nguyên. `fence.test.ts` viết lại: kiểm không còn hàng rào dài sát mép và chạy ra mép thì rơi được; một số map có vật cản trên một số hướng nên chỉ yêu cầu rơi được ít nhất một hướng.
- **Xem lại trận báo "Failed to fetch":** không tái hiện được trên máy mình (trận Đại tiệc, replay tải mã 200 và mở được). Đã gia cố: máy chủ đọc hết file rồi mới gửi để `content-length` luôn khớp, bỏ cache, máy khách thử lại 3 lần và báo đúng bước bị lỗi (kết nối, tải dở, file hỏng). Nếu vẫn lỗi trên máy bạn, thông báo giờ sẽ nói rõ nguyên nhân.
