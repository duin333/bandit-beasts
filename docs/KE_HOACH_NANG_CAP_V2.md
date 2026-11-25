# 🐾 Bandit Beasts — Kế hoạch nâng cấp V2

> Trạng thái: **PLAN — chưa thực hiện**. Ngày lập: 22/11/2026 · Cập nhật: 22/11/2026 (kiểm kê asset · 11 map + biến thể · dựng thú bằng Blender MCP · chốt 8 câu ở mục 12 · bộ đầu thú, font, âm thanh mới · **sự kiện thả súng xốp (6.5)** · **kế hoạch thực hiện 3 ngày (mục 13)**).
> Phạm vi: performance, luồng UI kiểu game, hệ thống phòng, card thú/map có preview 3D, ragdoll mềm + đánh theo bộ phận, cơ chế **Kho Báu thả dù**, map rộng hơn dựng bằng asset thật, art direction.

## Mục lục
0. [Quyết định đã chốt](#0-quyết-định-đã-chốt)
1. [Hiện trạng (đọc từ code)](#1-hiện-trạng-đọc-từ-code)
2. [GĐ1 — Performance (ưu tiên số 1)](#2-gđ1--performance-ưu-tiên-số-1)
3. [GĐ2 — Luồng màn hình & hệ thống phòng](#3-gđ2--luồng-màn-hình--hệ-thống-phòng)
4. [GĐ3 — Card thú/map có preview 3D](#4-gđ3--card-thúmap-có-preview-3d)
5. [GĐ4 — Ragdoll mềm & đánh theo bộ phận](#5-gđ4--ragdoll-mềm--đánh-theo-bộ-phận)
6. [GĐ5 — Cơ chế Kho Báu thả dù](#6-gđ5--cơ-chế-kho-báu-thả-dù)
7. [GĐ6 — Map rộng hơn, dựng bằng asset](#7-gđ6--map-rộng-hơn-dựng-bằng-asset) · [7.4 Danh sách 11 map](#74-danh-sách-map-mở-rộng--tận-dụng-toàn-bộ-kit)
8. [GĐ7 — Art direction & UI kit](#8-gđ7--art-direction--ui-kit)
9. [Asset miễn phí — kiểm kê & việc còn thiếu](#9-asset-miễn-phí--kiểm-kê--việc-còn-thiếu) · [9.5 Dựng thú bằng Blender](#95-dựng-8-con-thú-bằng-blender-mcp)
10. [Lộ trình & phân công 2 người](#10-lộ-trình--phân-công-2-người)
11. [Rủi ro](#11-rủi-ro)
12. [Đã chốt & còn mở](#12-đã-chốt--còn-mở)
13. [**Kế hoạch thực hiện 3 ngày**](#13-kế-hoạch-thực-hiện-3-ngày)

---

## 0. Quyết định đã chốt

| # | Vấn đề | Quyết định |
|---|---|---|
| 1 | Asset | Dùng **pack miễn phí (ưu tiên CC0)**. Đã có 21 pack CC0 cho map, UI và âm UI. Còn thiếu thú, âm gameplay, font, xem [mục 9](#9-asset-miễn-phí--kiểm-kê--việc-còn-thiếu). |
| 2 | Tab "Cùng mạng" | Nhận diện theo **IP public** của người tạo phòng. |
| 3 | Kinh tế | Bỏ xu rải. **Một kho báu duy nhất được máy bay thả dù xuống**. Người chơi nhặt nó thành **item mang trên người**, đem về base và **giữ 10s để bán**. Mỗi lần chỉ có một kho báu: bán xong thì kho tiếp theo mới được thả, ở vị trí random nhưng **cân bằng thuật toán**. Ragdoll làm lại cho mềm kiểu Party Animals: **trúng đầu thì choáng 0.5–1s và rơi kho báu**. **Map rộng ra.** |
| 4 | Thứ tự | **Performance trước tiên.** |
| 5 | Số lượng map | **Tận dụng toàn bộ 12 kit 3D đã tải, làm càng nhiều map càng tốt.** Kế hoạch có 11 map và 2 biến thể đêm, chia 4 đợt ([mục 7.4](#74-danh-sách-map-mở-rộng--tận-dụng-toàn-bộ-kit)). |
| 6 | Nhân vật thú | **Dựng 8 con thú trong Blender qua Blender MCP** (đã cài, Blender 5.3, addon đã cập nhật). Ảnh pack trả phí chỉ dùng làm tham khảo *phong cách chung*; mỗi con là thiết kế riêng ([mục 9.5](#95-dựng-8-con-thú-bằng-blender-mcp)). **Cập nhật:** đã có bộ 36 đầu thú (`Pack001 Animal Head Pack`), nên **chỉ dựng phần thân** trong Blender cho 7 con. Riêng cá sấu thì dựng cả đầu. |
| 7 | Cướp két | **Giữ.** Đổi thành cướp **1 kho báu** từ base địch, xem 6.2 |
| 8 | Điều kiện thắng | **Đội đầu tiên bán đủ 5 kho báu.** Hết giờ thì đội nhiều kho nhất thắng; hoà thì đá luân lưu bằng kho kế tiếp |
| 9 | Chuyền kho báu | **Có.** Ném cho đồng đội, xa 8m |
| 10 | Map mỗi trận | **1 trận 1 map.** Lobby: **host chọn** "Ngẫu nhiên" hoặc "Chọn map". Hết trận: **vote map tiếp** (3 map + Ngẫu nhiên), xem 3.2 |
| 11 | Ragdoll | Đồng ý chốt sau spike tuần 3. **Trong kế hoạch 3 ngày: dùng ragdoll lò xo nâng cấp (phương án B)**, Rapier để sau |
| 12 | Súng xốp | **Chọn (b):** súng xốp là **vật phẩm do sự kiện thả xuống** ở mọi map, xem 6.5 |
| 13 | License bộ đầu thú và `menu theme.wav` | Theo quyết định của bạn: **dùng luôn, không cần license** |
| 14 | Chọn đầu cho từng con | Để mình quyết, xem bảng 9.4 (đã chốt) |
| 15 | Thời gian | **Thực hiện trong 3 ngày**, theo mục 13 |

---

## 1. Hiện trạng (đọc từ code)

- **UI** (`apps/web/index.html`, `main.ts` 406 dòng): một panel menu gồm tên, chấm màu chọn thú, radio mode, `<select>` map, nút tạo phòng và ô nhập mã. Chưa có danh sách phòng, chưa có public/private, chưa có mật khẩu.
- **Nhân vật** (`scene.ts` → `makeAnimal`): ghép từ capsule/sphere, có "ragdoll hình ảnh" bằng lò xo một chiều. Server coi nhân vật là **một capsule**; khi choáng thì mở khóa xoay cho ngã lăn (`TECH_DECISIONS.md`).
- **Map** (`packages/shared/src/map.ts`): toàn bộ là `BoxDef`, và mỗi box vừa là hình vẽ vừa là collider. Cảng Cá 60×60m, Trên Mây khoảng 58×58m.
- **Kinh tế** (`apps/server/src/match.ts`): cứ 30s `spawnCoinWave()` rải 15 xu ra 9 điểm cố định. Gửi két tức thì. Có cướp két 15%.
- **Mạng:** snapshot nhị phân 20Hz, input 30Hz, client prediction, nội suy 100ms.

---

## 2. GĐ1 — Performance (ưu tiên số 1)

### 2.1 Đo trước khi sửa
- Mở rộng overlay F3, hiển thị:
  - FPS, frame time trung bình và p95;
  - `renderer.info.render.calls`, số triangles, geometries, textures, programs;
  - JS heap (`performance.memory` trên Chrome);
  - ping, kbps.
- Server: đo thời gian `tick()` trung bình/p99 và độ lệch nhịp gửi snapshot (jitter). Log mỗi 10s khi `PERF_LOG=1`.
- Kịch bản đo cố định: trận Duo 8 người (bot), 3 phút, map Cảng Cá. Đo **trước và sau** từng nhóm sửa và ghi kết quả vào `TESTING.md`.
- **Mục tiêu:**
  - Laptop GPU tích hợp: 60fps, p95 < 16.7ms, < 150 draw calls.
  - Điện thoại tầm trung: ≥ 30fps.
  - Heap không tăng sau 5 trận liên tiếp.

### 2.2 Lỗi đã thấy trong code & cách sửa

| # | Vị trí | Vấn đề | Hậu quả | Sửa |
|---|---|---|---|---|
| P1 | `scene.ts` `makeAnimal`, `drawCoins`, `buildMap`, `makeLabel` | Mỗi instance tạo **geometry, material, CanvasTexture mới** và **không dispose** khi xoá | Rò bộ nhớ GPU, càng chơi nhiều trận càng chậm, có thể crash trên mobile | `art/cache.ts`: cache geometry/material theo key. Viết `disposeView()` khi xoá thú/xu. `buildMap` dispose map cũ |
| P2 | Viền bằng mesh nhân đôi (`withOutline`) | Mỗi thú khoảng 30 mesh ×2. 8 người tương đương khoảng 450 draw calls chỉ riêng nhân vật | GPU bị nghẽn ở draw call (CPU-bound) | Hoạ Thấp/Vừa: gộp các mảnh tĩnh của từng bộ phận thành một geometry có vertex color, viền gộp thành một mesh. Hoạ Cao: outline post-process |
| P3 | Xu | Mỗi xu là một Group gồm tối đa 6 mesh + 6 viền | ~12 draw call mỗi xu | Một `InstancedMesh` cho tất cả xu. Khi chuyển sang kho báu thì xu chỉ còn dùng cho hiệu ứng |
| P4 | Map | Mỗi box/ván/mây là một mesh riêng (60 mây + 30 ván + ~40 box, đều có viền) | Hàng trăm draw call tĩnh | Gộp static geometry theo material (`BufferGeometryUtils.mergeGeometries`). Đồ lặp lại dùng `InstancedMesh` |
| P5 | Shadow | 2048², `PCFSoftShadowMap`, mọi mảnh nhỏ đều `castShadow`, frustum 80×80m cố định | Pass shadow tốn gần bằng pass chính. Map rộng ra sẽ mờ hoặc vỡ | Chỉ nhân vật, kho báu và props lớn cast shadow. Frustum 40×40m **bám theo camera**. Map tĩnh có thể bake AO vào vertex color. Hoạ Thấp dùng blob shadow (decal tròn) |
| P6 | `drawPlayer`, `animateBody`, `render`, `playFx` | Tạo object mới mỗi frame: `new Quaternion` ×2, `new Vector3`, `clone()` ×3, `new Map`, `players.find` trong vòng lặp (xray) | GC chạy định kỳ, **giật vi mô** dù FPS trung bình cao | Dùng vector/quaternion scratch tái sử dụng. Map id→player tạo một lần mỗi snapshot |
| P7 | `renderHud()` | Gán `innerHTML` bảng điểm và effects 20 lần/giây | Layout/style recalculation liên tục | Dựng DOM một lần, chỉ cập nhật `textContent`/`style.width` khi giá trị thay đổi. Countdown cập nhật bằng rAF |
| P8 | `WebGLRenderer` | `pixelRatio` tới 2 kèm antialias | Màn 2K/4K/retina phải tô 4× pixel | Preset **Thấp/Vừa/Cao** trong Cài đặt. **Độ phân giải động**: p95 > 20ms thì hạ scale 10%, ổn định thì tăng lại |
| P9 | `sample()` nội suy | Dùng giờ **lúc gói tin tới client** | Gói tin tới lệch giờ thì chuyển động lệch theo, nhìn **giật** | Nội suy theo `snap.time` của server, kèm clock offset làm mượt (EMA). Buffer động 80–150ms theo jitter |
| P10 | `main.ts` vòng lặp input | `inputAcc = 0` làm mất phần dư | Nhịp gửi input không đều 30Hz, prediction lệch | `inputAcc -= 1/30` |
| P11 | `match.ts` `setInterval` + `Math.round(steps)` | Trên Windows timer có độ chính xác khoảng 15.6ms nên có lúc 0 tick, có lúc 2 tick | Server tick và snapshot đều bị jitter | Accumulator bước cố định: `acc += now-last; while (acc >= DT) { tick(); acc -= DT }`, giới hạn chạy bù 4 tick. Snapshot gửi theo bộ đếm tick |
| P12 | `vfx.ts` | Mỗi frame duyệt cả 600 hạt | Nhẹ, nhưng thừa | Theo dõi số hạt còn sống, chỉ cập nhật dải đang dùng |
| P13 | Bundle | Chưa đo | — | `vite build --report`; tách chunk Solana (đã có `index.browser.esm`) để không chặn lần tải đầu |

### 2.3 Hạ tầng dùng cho các giai đoạn sau
- `art/cache.ts`: cache geometry/material và hàm dispose.
- `art/instancing.ts`: helper gom props thành InstancedMesh.
- `settings.ts`: preset đồ hoạ, âm lượng, độ nhạy chuột (lưu `localStorage`).
- Hệ thống **LOD**: nhân vật ở xa dùng ragdoll lò xo rẻ, ở gần dùng ragdoll vật lý (xem GĐ4).

---

## 3. GĐ2 — Luồng màn hình & hệ thống phòng

### 3.1 Sơ đồ
```
TITLE ─┬─ VÀO CHƠI ─▶ [1] Tên + Solo/Duo ─▶ [2] Chọn thú (card) ─▶ [3] Chọn map (card) ─▶ [4] Cài đặt phòng ─▶ LOBBY ─▶ TRẬN
       ├─ TÌM PHÒNG ─▶ [Public] [Cùng mạng] [Nhập mã] ─▶ (mật khẩu nếu 🔒) ─▶ Chọn thú ─▶ LOBBY
       ├─ CÀI ĐẶT ───▶ Âm thanh · Đồ hoạ · Điều khiển · Hiển thị (FPS/ping)
       └─ THOÁT GAME ▶ Xác nhận
```

### 3.2 Chi tiết từng màn
- **Title**
  - Nền là cảnh 3D: bục, vài con thú idle, camera quay chậm. Dùng chính renderer game ở preset thấp.
  - Logo lớn và 4 nút xếp dọc to, có phím tắt ↑↓/Enter.
  - Ví Solana và Shop skin chuyển thành icon nhỏ ở góc phải.
  - Phiên bản game và ping hiển thị ở góc trái dưới.
- **Các bước của "Vào chơi"**
  - Thanh tiến trình 1/4…4/4. Nút **Quay lại** và phím Esc. Lựa chọn được nhớ trong `localStorage`.
  - [1] Tên, có validate 2–16 ký tự và lọc ký tự lạ. Chọn Solo 4×1 hoặc Duo 4×2 bằng 2 card lớn.
  - [2] Chọn thú bằng card (GĐ3).
  - [3] Chọn map bằng card (GĐ3).
  - [4] Cài đặt phòng:
    - tên phòng;
    - **Public / Private**; Private bắt buộc mật khẩu 4–20 ký tự;
    - bật/tắt bot;
    - số người tối đa;
    - thời lượng trận.
- **Lobby**
  - 4 ô đội, mỗi người có avatar thumbnail con thú (bake sẵn ở GĐ3), nút **Sẵn sàng** và chat nhanh (emote).
  - **Host**:
    - bấm **Bắt đầu bất cứ lúc nào**; chỗ trống được bot lấp nếu bật bot, không bật thì chơi với đội trống;
    - đổi map/mode/visibility/mật khẩu;
    - kick người chơi;
    - đổi đội cho người chơi.
  - Host thoát thì **chuyển host** cho người vào sớm nhất.
  - Người chơi được đổi thú ngay trong lobby.
- **Tìm phòng**
  - Tab **Public**: phòng public đang ở trạng thái lobby.
  - Tab **Cùng mạng**: tất cả phòng (cả private 🔒) có cùng IP public với người xem.
  - Mỗi dòng hiển thị: tên phòng, host, map (thumbnail), mode, người/tối đa, trạng thái, 🔒.
  - Có ô **Nhập mã** để vào thẳng. Danh sách tự làm mới mỗi 3s khi đang mở màn này.
  - Phòng đang chơi có nút **Xem** (spectate, giữ chức năng đã có).
- **Cài đặt**
  - Âm lượng tổng, nhạc, SFX.
  - Preset đồ hoạ, độ phân giải động bật/tắt, bóng đổ.
  - Độ nhạy chuột, đảo trục.
  - Bảng phím (chỉ để xem ở bản đầu).
  - Hiện FPS/ping.
- **Chọn map và vòng chơi (đã chốt):**
  - **1 trận 1 map.**
  - Ở bước [3] và trong lobby, **host chọn một trong hai**: 🎲 **Ngẫu nhiên** (máy chọn, chỉ lộ map khi bắt đầu) hoặc 🗺️ **Chọn map** (bằng card).
  - **Hết trận**, màn kết quả có **vote map tiếp** trong 15s:
    - 3 card map ngẫu nhiên (khác map vừa chơi) cộng 1 card "Ngẫu nhiên";
    - mỗi người một phiếu, bot không vote;
    - hoà thì random trong số card hoà;
    - host có thể tắt vote để tự chọn.
  - Phòng giữ nguyên người chơi sang trận sau. Ai muốn đi thì bấm "Rời phòng".
- **Thoát game**
  - Hộp thoại xác nhận.
  - Khi chạy dạng PWA standalone thì gọi `window.close()`.
  - Tab trình duyệt thường không cho đóng bằng script, nên hiện màn "Cảm ơn đã chơi — bạn có thể đóng tab" kèm nút quay lại.

### 3.3 Protocol (`packages/shared/src/protocol.ts`)
```ts
// C2S
| { t: "create"; name; animal; mode; bots; map; skin?; room: { name: string; visibility: "public" | "private"; password?: string; maxHumans: number; durationSec?: number; mapMode: "pick" | "random"; postMatchVote: boolean } }
| { t: "join"; code; name; animal; skin?; password?: string }
| { t: "listRooms" }                       // trả về rooms
| { t: "setRoom"; patch: Partial<RoomSettings> }   // chỉ host
| { t: "kick"; playerId: string }          // chỉ host
| { t: "setTeam"; playerId: string; team: number } // chỉ host
| { t: "ready"; on: boolean }
| { t: "pickAnimal"; animal: AnimalId }    // trong lobby
| { t: "voteMap"; map: MapId | "random" }  // màn kết quả
| { t: "playAgain" } | { t: "leaveRoom" }
// S2C
| { t: "rooms"; public: RoomInfo[]; lan: RoomInfo[] }
| { t: "lobby"; ...như cũ; room: RoomSettings (không kèm mật khẩu); ready: string[] }
| { t: "kicked" }
| { t: "mapVote"; options: MapId[]; endsAt: number; tally: Record<string, number> }
| { t: "nextMatch"; map: MapId }
interface RoomInfo { code; name; host; map; mode; humans; maxHumans; state: "lobby" | "playing"; locked: boolean }
```

### 3.4 Server (`apps/server/src/index.ts`, `match.ts`)
- `Match` thêm các trường `settings`, `passwordHash` (scrypt + salt), `creatorIp`, `readySet`.
- IP lấy từ `x-forwarded-for` (khi sau proxy/Cloudflare) hoặc `req.socket.remoteAddress`, chuẩn hoá IPv6 về dạng `::ffff:`.
- **Bảo mật:**
  - Không gửi hash mật khẩu ra client.
  - Nhập sai 5 lần thì khoá 30s theo IP.
  - Mọi lệnh host đều kiểm tra quyền ở server.
- Chuyển host trong `removePlayer`.
- **Code client:** tách `main.ts` thành:
  - `ui/router.ts`: stack màn hình, chuyển cảnh, Esc để quay lại;
  - `ui/screens/{title,play-steps,find-room,settings,lobby,hud,end}.ts`;
  - `ui/components/{button,card,modal,tabs,toast}.ts`.
  - Vẫn dùng vanilla TS, không thêm framework.

---

## 4. GĐ3 — Card thú/map có preview 3D

### 4.1 Kỹ thuật
- Tách `makeAnimal` ra `apps/web/src/art/animals.ts`, để game, preview, lobby và title cùng dùng.
- Dùng **một `PreviewRenderer` duy nhất** (một WebGL context phụ, canvas offscreen). Lý do: trình duyệt giới hạn khoảng 16 context, nên không thể mỗi card một canvas.
  - **Bake thumbnail** cho 8 thú (kèm skin đang mặc) và mỗi map khi vào game, lưu thành `ImageBitmap`. Card hiển thị bằng `<img>`/`<canvas 2d>` nên lưới card rất nhẹ.
  - Card **đang hover hoặc đang chọn** thì vẽ preview **3D sống** vào một canvas lớn: xoay 360°, kéo chuột để xoay, chạy animation idle → đấm → nhảy → vẫy.
- Thumbnail được cache trong IndexedDB theo hash của phiên bản asset, để lần sau mở nhanh.

### 4.2 Card thú
- Thông tin trên card:
  - ảnh 3D, tên, badge vai trò (Tank/Trộm/Runner/…) có màu riêng;
  - 5 thanh chỉ số (khối lượng/tốc độ/nhảy/bám/thể lực) lấy từ `ANIMALS`, kèm số;
  - nội tại (passive) và skin đang mặc;
  - dòng "Đồng đội đã chọn" khi ở lobby.
- Tương tác: hover thì phóng to nhẹ và phát âm thanh; click chọn thì card nảy, viền màu sáng lên và con thú làm động tác.
- Bố cục: lưới 4×2 bên trái, preview lớn và mô tả chi tiết bên phải. Trên mobile là carousel vuốt.

### 4.3 Card map
- Thông tin trên card:
  - thumbnail isometric; card đang chọn có preview bay quanh map;
  - kích thước, số két, tag đặc điểm ("🌊 Rơi biển = ring-out", "🌉 Cầu sập", "☁️ Vực");
  - danh sách sự kiện cho phép (`allowedEvents`), độ khó.
- Cho phép **thêm map mới mà không phải sửa UI**: card tự sinh từ `MAPS`.

---

## 5. GĐ4 — Ragdoll mềm & đánh theo bộ phận

> Mục tiêu cảm giác: người chơi lắc lư, mềm như **Party Animals**; đấm trúng đầu thì ngã choáng ngắn; người đang ôm kho báu thì làm rơi kho báu.
> Ràng buộc: `TECH_DECISIONS.md` từng ghi *"ragdoll qua mạng là rủi ro số 1"*, nên thiết kế dưới đây **không đồng bộ từng chi qua mạng**.

### 5.1 Kiến trúc lai (đề xuất)

| Lớp | Chạy ở | Nội dung |
|---|---|---|
| Di chuyển | Server, authoritative (giữ như cũ) | Capsule gốc, prediction như hiện tại |
| **Hitbox bộ phận** | Server | Gắn vào capsule: **đầu** (sphere r≈0.32 ở đỉnh), **thân** (capsule), **2 tay** (để tóm). Kinematic, chỉ dùng cho query |
| **Ragdoll hình ảnh** | Client | 6 thân cứng: đầu, thân, 2 tay, 2 chân, nối bằng khớp. Có **motor PD kéo về pose animation**. Gốc bị kéo theo vị trí server bằng lò xo |
| Sự kiện va chạm | Server → client | `fx` mở rộng thêm `{ k: "hit", part: "head" \| "body", dir, force }`. Mọi client áp **cùng một xung lực** vào ragdoll cục bộ, nên ai nhìn cũng thấy giống nhau mà không cần sync chi |

- **Client physics:** dùng `@dimforge/rapier3d-compat`, đã có ở server và cùng phiên bản 0.21.
  - Mỗi nhân vật 6 body. 8 người là 48 body, rất nhẹ.
  - **LOD:** chỉ nhân vật trong khoảng 35m quanh camera chạy ragdoll Rapier. Xa hơn thì dùng lò xo cũ.
  - Cần đo thêm dung lượng WASM (khoảng 1–2MB) và lazy-load sau khi vào trận.
- **Độ mềm:** hai tham số `motorStiffness`/`damping`:
  - bình thường: cứng vừa, vẫn lắc lư khi tăng tốc hoặc dừng;
  - choáng: stiffness → 0 nên rũ hẳn;
  - hồi lại: stiffness tăng dần trong 0.4s, kèm animation "đứng dậy".
- **Spike 2–3 ngày trước khi làm thật:** so (A) Rapier client và (B) nâng cấp lò xo thành verlet chain. Chấm theo cảm giác chơi và frame time. Chọn A nếu frame time tăng < 1.5ms với 8 người.

### 5.2 Luật đánh theo bộ phận (server)

| Trúng | Hiệu ứng | Ghi chú |
|---|---|---|
| **Đầu** | **Choáng 0.5–1.0s**: tính theo lực tích (charge), chênh khối lượng và nội tại. **Nếu đang ôm kho báu thì rơi kho báu** | Sau khi hồi có **miễn choáng 1.5s** để tránh bị combo khoá cứng |
| Thân | Đẩy lùi theo `punchImpulse`, cộng vào thanh choáng tích luỹ (cơ chế `dazeThreshold` cũ) | Thanh choáng đầy thì choáng dài 2.5s như cũ |
| Lặn/húc trúng người ôm kho | Đẩy lùi mạnh, 50% rơi kho báu | Cho cách cướp khác ngoài đấm đầu |
| Tóm | Tóm vào tay/thân. Tóm người ôm kho báu rồi **ném** thì kho báu rơi | |

- **Phát hiện trúng:** khi ra đòn, server sweep một sphere từ vai tới tầm `punchRange` theo hướng yaw, hitbox đầu tiên chạm được quyết định bộ phận.
- **Lag compensation:** rewind vị trí mục tiêu theo RTT của người đánh, tối đa 150ms, lưu lịch sử 10 tick. Nếu không có bước này thì đánh đầu trên mạng chậm gần như không bao giờ trúng.
- Thông số đặt trong `PHYS.hitZones` ở `constants.ts`.

### 5.3 Ảnh hưởng tới code
- `match.ts`: thêm hitbox, `hitTest()`, lịch sử vị trí, `stunUntil`, `stunImmuneUntil`.
- `sim.ts`/`predict.ts`: tắt prediction khi đang choáng (đã có sẵn).
- `scene.ts`: thay `animateBody` bằng `RagdollView` gồm 2 nhánh LOD.
- Test: bot tự đấm nhau trong 1.000 tick. Kiểm tra tỉ lệ trúng đầu nằm trong khoảng 15–30% và không có trường hợp choáng liên hoàn > 2s.

---

## 6. GĐ5 — Cơ chế Kho Báu thả dù

### 6.1 Vòng đời một kho báu
```
[Thông báo] ──8s──▶ [Rơi dù] ──▶ [Nằm đất] ──nhặt──▶ [Đang ôm] ──vào base──▶ [Đang bán 10s] ──▶ [Đã bán] ──5s──▶ kho tiếp theo
                                     ▲                  │  bị đấm đầu / ném / húc          │ bị đánh rơi / ra khỏi base
                                     └──── [Rơi ra] ◀───┴───────────────────────────────────┘
```
- **Thông báo:**
  - Toast toàn màn hình "📦 Máy bay đang thả Kho Báu!" kèm còi.
  - Máy bay bay ngang trời (chỉ hình ảnh).
  - **Cột sáng và vòng đỏ** ở điểm rơi, hiện trên minimap và có mũi tên chỉ hướng ở mép màn hình.
  - Kho báu chạm đất sau 8s, nên mọi đội đều có thời gian chạy tới.
- **Nhặt:** chạm vào là nhặt. Người vừa làm rơi bị khoá nhặt lại 1s.
- **Đang ôm:**
  - Hai tay ôm rương nên **không đấm được**; vẫn **lặn** và **chuyền** được (chuột phải ném cho đồng đội, xa 8m).
  - Tốc độ −25%, không chạy nhanh, nhảy −30%.
  - Có icon trên đầu, mọi đội đều thấy. Trên minimap hiện chấm vàng.
- **Rơi ra:** văng theo hướng đòn khoảng 2–3m, nảy vật lý trên server.
  - Rơi xuống nước hoặc vực, hoặc nằm đất 30s không ai chạm, thì **thả lại ở vị trí mới** (lần này không tính là đã bán).
- **Bán ở base:**
  - Người ôm đứng trong vòng base của đội mình và **giữ E 10s**.
  - Toàn server thấy thông báo "🚨 Đội Đỏ đang bán Kho Báu — 10s!" và một thanh tiến trình trên base đó, để các đội khác lao vào phá.
  - Mỗi đồng đội đứng trong vòng bán nhanh thêm 15%, tối đa 2 người. Mục đích là thưởng cho việc phòng thủ.
  - Có **địch trong vòng thì tạm dừng** (tranh chấp).
  - Người bán bị choáng thì kho báu rơi và **tiến trình về 0**. Ra khỏi vòng thì tiến trình giảm 2×/giây.
- **Đã bán:** đội nhận giá trị kho báu. Kho tiếp theo **chỉ thả sau khi bán xong**, cộng 5s nghỉ.

### 6.2 Giá trị, điều kiện thắng, các hệ thống cũ
- **Điều kiện thắng (đã chốt):** **đội đầu tiên bán đủ 5 kho báu** thắng ngay. Điểm của mỗi đội là **số kho báu**, không còn đếm xu.
  - Hết giờ (Solo 8 phút, Duo 10 phút; sẽ chỉnh sau playtest) thì đội nhiều kho nhất thắng.
  - Hết giờ mà có kho báu đang được bán: **overtime** tới khi bán xong hoặc bị đánh rơi.
  - Hoà: **đá luân lưu**. Thả thêm một kho, đội nào bán được trước thì thắng.
  - Ước tính: một vòng thả, giành, bán mất khoảng 60–90s, nên tối đa khoảng 9–13 kho mỗi trận. Mốc 5 kho là vừa, cần playtest lại.
- **Cướp két (đã chốt giữ, chỉnh lại cho hợp luật đếm kho):**
  - Đứng ở base địch và **giữ E 5s** để cướp **1 kho báu** khỏi két địch (két phải đang có ít nhất 1 kho).
  - Kho cướp được trở thành **item phải ôm về base mình và bán lại 10s**, nên đội bị cướp có cơ hội đuổi theo lấy lại.
  - Két vừa bị cướp được **miễn cướp 60s**. Chỉ mèo/cáo cướp nhanh hơn, theo nội tại cũ.
  - Toàn server được báo "🚨 Đội X đang cướp két Đội Y!".
  - Chạy song song với kho báu thả dù (một kho thả dù và tối đa 4 kho "bị cướp" cùng tồn tại). Đây là đường lật kèo thứ hai.
- **Xu rải:** bỏ `spawnCoinWave`. Giữ cờ `ECON.ambientCoins` (mặc định tắt) để thử nghiệm.
- **Các hệ thống cần chỉnh lại:**
  - **Cướp két 15%:** cần chốt giữ hay bỏ ([mục 12](#12-còn-cần-chốt)).
  - Sự kiện `coin_rain` đổi thành "Hàng Rơi": rương nhỏ 50 điểm ở 4 điểm cách đều.
  - Lõi M12 Ngân Hàng Trung Ương đổi thành "Bán nhanh: −3s bán".
  - Nam Châm Xu đổi thành "Tay Dính: không làm rơi kho khi bị đấm thân".
  - Duyệt lại toàn bộ 30 lõi trong `augments.ts` để bỏ hoặc đổi lõi nào chỉ có nghĩa với xu.
- **Bot** (`bots.ts`), thêm 4 trạng thái:
  - tới điểm rơi;
  - ôm kho chạy về base, ưu tiên đường ít địch;
  - hộ tống đồng đội đang ôm;
  - chặn hoặc phá đội đang bán.

### 6.3 Thuật toán chọn vị trí thả cân bằng
Mục tiêu: vị trí nhìn **ngẫu nhiên** nhưng **không đội nào lợi thế hệ thống**, cả về đường tới điểm rơi lẫn đường ôm về base.

**Tiền xử lý (lúc server khởi động, một lần cho mỗi map):**
1. Lấy mẫu **lưới 2m** trên mọi bề mặt đi được. Lọc bỏ điểm:
   - nằm trong collider;
   - cách mép hoặc vực < 4m;
   - cách base < 25m;
   - không có đường tới cả 4 base.
2. Dựng đồ thị lưới đi được, tính cả cầu và bệ nhảy. Chạy **Dijkstra từ 4 base** để ra bảng `D[c][t]` = độ dài đường đi từ base `t` tới điểm `c`. Map đối xứng xoay 90° nên tập điểm cũng đối xứng.
3. Lưu cache vào `maps/<id>.drops.json`. Cùng đồ thị này dùng lại làm **navmesh cho bot**, thay `nav` graph hiện tại.

**Mỗi lần cần thả:** chấm điểm từng ứng viên `c`, điểm càng thấp càng tốt.
```
spreadS(c) = (max_t D[c][t] − min_t D[c][t]) / mean_t D[c][t]          // lệch đường về base (quan trọng nhất)
ETA_t(c)   = min over người sống của đội t: pathDist(người→c)/tốcĐộ + thời gian hồi sinh còn lại
ETA'_t     = max(ETA_t, T_báo)                                          // ai tới được trước khi rương chạm đất đều coi như bằng nhau
spreadD(c) = (max ETA' − min ETA') / mean ETA'                          // lệch theo vị trí người chơi lúc đó
ledger_t   = tổng lợi thế đội t nhận từ các lần thả trước = Σ (meanD − D[c_k][t]) / meanD
imbal(c)   = max_t |ledger_t + lợiThế_t(c)|                             // lệch tích luỹ nếu chọn c
recent(c)  = phạt nếu cách 2 lần thả gần nhất < 25m

score(c) = 3.0·spreadS + 1.5·spreadD + 2.0·imbal + 1.0·recent
```
- Lấy **K = 8 ứng viên có điểm thấp nhất**, rồi bốc ngẫu nhiên một điểm theo trọng số softmax. RNG là **seed commit–reveal sẵn có**, nên cuối trận vẫn chứng minh được là random công bằng.
- **Ý nghĩa của `ledger`:** nếu chỉ yêu cầu từng lần thả cân bằng tuyệt đối thì trên map vuông đối xứng, điểm rơi sẽ luôn quanh tâm, rất nhàm. Có sổ lợi thế thì một lần được phép lệch nhẹ về đội A, và các lần sau tự bù cho B, C, D. **Cộng dồn cả trận thì cân bằng**, trong khi vị trí vẫn đa dạng.
- **Không dùng catch-up**, tức không ưu tiên đội đang thua, đúng yêu cầu "không nghiêng về phe nào". Để sẵn cờ `DROP_CATCHUP=0` nếu sau này muốn thử.
- **Kiểm chứng:**
  - Test headless chạy **1.000 trận bot**, mỗi trận đổi vị trí xuất phát. Mỗi đội phải thắng 25% ± 2% và có tổng `D` trung bình bằng nhau ± 3%.
  - Mỗi lần thả, log `D`, `ETA`, đội nhặt, đội bán vào telemetry để kiểm tra khi playtest.

### 6.4 Protocol
- Snapshot thêm trường `treasure`:
  ```ts
  {
    id;
    state: "incoming" | "falling" | "ground" | "carried" | "selling";
    p;
    carrier?: string;
    sellTeam?: number;
    sellProgress?: number;
    value;
    landAt?: number;
  }
  ```
- `codec.ts` thêm khối nhị phân cho trường này: khoảng 12 byte.
- Message `treasureEvent` cho thông báo: `incoming` / `picked` / `dropped` / `selling` / `sold` / `respawn`.

### 6.5 Sự kiện "Thả Súng Xốp" (đã chốt, phương án b)

- **Cách xuất hiện:**
  - Thêm sự kiện `foam_drop` vào `EVENTS` (`events.ts`). Sự kiện này nằm trong vòng vote Sự kiện Hỗn loạn như các sự kiện khác, và server cũng có thể tự bật một lần mỗi trận.
  - Máy bay thả **4 thùng súng** (Blaster `crate-medium`, có animation `open`) ở **4 điểm `dropPoints` đối xứng**, nên các đội nhận như nhau.
  - Thùng chạm đất thì nắp tự mở. Chạm vào thùng là nhặt súng.
- **Súng:** dùng Blaster `blaster-*`, mỗi thùng random một kiểu, nhưng chỉ số **giống hệt nhau** (chỉ khác hình).
  - **6 viên đạn**, hồi 0.6s giữa hai phát. Súng **biến mất sau 25s** hoặc khi hết đạn.
  - Đạn xốp (`bullet-foam`) bay khoảng 30m/s, rơi nhẹ, tầm hiệu quả 20m.
  - Chuột trái bắn thay cho đấm khi đang cầm súng. Có tâm ngắm.
- **Trúng đạn:** dùng chung luật đánh theo bộ phận ở 5.2.
  - **Trúng đầu:** choáng **0.5s** (ngắn hơn đấm) và **rơi kho báu**. Miễn choáng như cũ.
  - **Trúng thân:** đẩy lùi vừa, cộng vào thanh choáng, **không** làm rơi kho.
- **Giới hạn cân bằng:**
  - **Người đang ôm kho báu không bắn được** (hai tay bận). Người hộ tống mới là người cầm súng.
  - Bị choáng thì rơi súng, người khác nhặt được (số đạn còn lại giữ nguyên).
  - Tối đa 4 súng cùng lúc trên map.
  - Không bắn xuyên tường: server raycast theo collider map.
- **Biến thể sau (không thuộc 3 ngày):** sự kiện "Lựu Đạn Xốp" (Blaster `grenade-a/b`), nổ đẩy lùi theo vùng.
- **Map #11 Trường Bắn Xốp:** đổi thành map **luôn có súng** (thùng súng hồi lại mỗi 30s) kiêm khu tập luyện.
- **Mạng:**
  - Snapshot thêm danh sách `projectiles` (id, vị trí, vận tốc; thường dưới 10 phần tử).
  - Đạn của chính mình được **client vẽ ngay lúc bấm**, để cảm giác không trễ.
  - Server phân xử trúng/trượt **có lag compensation** (dùng chung lịch sử vị trí ở 5.2).
  - Thêm `fx` `shoot` và `foam_hit`.
- **Bot:** cầm súng thì bắn người ôm kho báu của đội khác khi trong tầm 15m và có đường nhìn thẳng.

---

## 7. GĐ6 — Map rộng hơn, dựng bằng asset

### 7.1 Kích thước mới
- Vùng chơi khoảng **120×120m** (hiện tại 60×60, tức **diện tích ×4**).
  - Base ở khoảng (±48, ±48), cách tâm khoảng 68m.
  - Ôm kho báu chạy về mất khoảng 14–22s, tuỳ thú. Đủ dài để bị đuổi nhưng chưa nhàm.
- Codec int16 hiện tại cho phép ±128m với sai số < 4mm, nên vẫn dùng được.
- **Đồ di chuyển nhanh** để map rộng không bị chán:
  - **bệ nhảy** (jump pad);
  - **dây trượt** (zipline, chỉ một chiều về phía tâm);
  - ở Trên Mây có **ống gió** nâng người lên đảo cao.
  - Người ôm kho báu vẫn dùng được nhưng chậm hơn.
- `half`, `vaults`, `spawns`, `dropPoints` cập nhật theo kích thước mới. Prediction (`sim.ts`) không bị ảnh hưởng.

### 7.2 Tách lớp va chạm và lớp hình ảnh
```ts
interface MapDef {
  ...
  colliders: ColliderDef[];   // box | cylinder | ramp — server Rapier + client sim.ts dùng
  props: PropDef[];           // { asset: "pirate/crate", pos, rotY, scale, collider?: "auto" | "none" | ColliderDef }
  surfaces: SurfaceDef[];     // sàn đi được (để lấy mẫu điểm rơi + navmesh)
  traversal: { pads: ..., ziplines: ... };
}
```
- `collider: "auto"`: tự sinh box/cylinder từ bounding box của model lúc build, có hệ số co.
- `sim.ts` (client prediction) **phải hỗ trợ thêm cylinder và ramp**, hiện mới có trụ–hộp.
- Viết một **trình soạn map đơn giản** (`?editor=1`): kéo/thả props, xoay, xuất JSON. Không bắt buộc, nhưng giúp dựng map rộng nhanh hơn rất nhiều so với gõ toạ độ tay.
- Giữ **đối xứng xoay 90°**: chỉ dựng 1/4 map, phần còn lại sinh bằng `sym4` như hiện tại.

### 7.3 Nội dung map (theo asset đã có, xem [mục 9.2](#92-kiểm-kê--đã-có))
- **Cảng Cá Hoàng Hôn (làm lại):**

  | Khu vực | Asset |
  |---|---|
  | Sàn bến nhiều tầng có cọc | Pirate `structure-platform-dock*`, `platform-planks`, `structure-fence` |
  | Thuyền neo mép bến (leo lên được) | Watercraft `boat-fishing-small`, `boat-tug-*`, `ship-cargo-*`; Pirate `ship-*` |
  | Bãi container và cần cẩu (đường trên cao) | Watercraft `cargo-container-a/b/c`, `cargo-pile-*`; Factory `crane*`, `catwalk-*`, `catwalk-stairs` |
  | Chợ cá | Fantasy Town `stall*`, `lantern`, `cart`; Survival `fish*`, `bucket`, `campfire-fishing-stand` |
  | Đồ lặt vặt, chỗ nấp | Pirate `barrel`, `crate*`; Car Kit `truck`, `delivery`, `cone` |
  | Tâm map | Tháp hải đăng tạm từ Pirate `tower-complete-large`/`tower-watch`, quanh là quảng trường |
  | Nền xa (không collider) | Suburban `building-type-*`; Pirate `ship-large` ngoài khơi; `skybox-morning` |

- **Ngân Hàng Trên Mây (làm lại):**

  | Khu vực | Asset |
  |---|---|
  | Đảo nổi | Mặt cỏ dựng bằng code; đáy dùng Nature `cliff_*_rock` lật ngược và xếp quanh mép |
  | Cầu | Nature `bridge_wood*`, `bridge_stone*` |
  | Toà ngân hàng ở tâm | Fantasy Town `pillar-stone`, `wall*`, `roof*`, `stairs-wide-stone`, `fountain-round` |
  | Cây, đá, hàng rào | Nature (cây, đá, hoa, `fence_*`); Fantasy Town `hedge*` |
  | Trời | `skybox-day` + biển mây instanced |

- **Base (két) mới:**
  - Không có két sắt trong các pack, nên dựng bằng code: khối bo tròn, mặt số và tay quay. Cửa bật ra khi bị cướp (nếu giữ cơ chế cướp két).
  - Cờ đội dùng Pirate `flag-high-pennant`, tô theo màu đội.
  - **Vòng bán** dùng Factory `indicator-special-lines`, kèm vòng phát sáng.
- **Kho báu:** Pirate `chest`, cộng dù và glow dựng bằng code, có trail khi bị văng. Toy Car `item-coin-gold` bắn ra thành hiệu ứng khi bán xong.
- **Hiệu năng cho map rộng** (dựa trên hạ tầng GĐ1):
  - Instancing theo asset, gộp static mesh.
  - Frustum culling theo cụm 20×20m.
  - LOD hai mức cho props lớn, fog che biên xa.
  - Shadow bám camera.

### 7.4 Danh sách map mở rộng — tận dụng toàn bộ kit

**Nguyên tắc chung cho mọi map:**
- **Đối xứng xoay 90°** quanh tâm, 4 base ở 4 góc, để công bằng và để thuật toán điểm thả (6.3) chạy được.
- Kích thước 100–140m, tuỳ theo chủ đề.
- Mỗi map có **một cơ chế riêng** để không map nào giống map nào.
- Mọi cơ chế động đều **xác định theo thời gian trận**, xem 7.5.

| # | Map | Kit dùng | Cỡ | Trời | Cơ chế riêng | Đợt |
|---|---|---|---|---|---|---|
| 1 | **Cảng Cá Hoàng Hôn** (làm lại) | Pirate, Watercraft, Factory (cẩu, catwalk), Survival (cá), Fantasy Town (sạp), Car (xe tải), Suburban (phông) | 120m | morning | Rơi biển = ring-out; **cần cẩu xoay chở container** (bệ di động); thuyền cá bập bềnh | 1 |
| 2 | **Ngân Hàng Trên Mây** (làm lại) | Nature (vách đá, cầu), Fantasy Town (toà ngân hàng) | 120m | day | Vực; cầu sập (M08 đã có); **ống gió** đẩy người lên đảo cao | 1 |
| 3 | **Đảo Cướp Biển** | Pirate (toàn kit: 4 tàu `ship-pirate-large` làm **base của 4 đội**, pháo đài `castle-*`/`tower-*` ở tâm, cọ, bãi cát, đá) | 130m | day | Tàu base **bập bềnh**, nối bằng cầu ván; **pháo** `cannon` bắn đạn đẩy lùi theo chu kỳ; thuỷ triều (đã có) | 2 |
| 4 | **Nhà Máy Băng Chuyền** | Factory (toàn kit: conveyor, piston, robot-arm, hopper, pipe, catwalk, door/lever, cog) | 100m | trong nhà | **Băng chuyền** cuốn người và kho báu rơi; **piston** đẩy; **gạt cần** mở cửa tắt; cẩu nam châm `crane-magnet` hút kho báu khỏi tay người ôm | 2 |
| 5 | **Thị Trấn Cổ Tích** | Fantasy Town (toàn kit: nhà ghép tường/mái, đài phun nước ở tâm, chợ, cầu thang, hàng rào cây, xe kéo, đèn lồng) | 120m | morning | **Đường mái nhà** lên bằng cầu thang (lối tắt nhưng dễ bị đấm rơi); **xe kéo lăn** dốc theo chu kỳ | 2 |
| 6 | **Khu Phố Ngoại Ô** | Suburban (toàn kit), Car (xe đỗ, xe chạy, mảnh vỡ) | 130m | day | **Xe chạy trên đường vành đai** (đụng là choáng); sân sau rào kín nhiều đường vòng | 3 |
| 7 | **Ga Tàu Hàng** | Train (ray, toa), Watercraft (container), Factory (cẩu, catwalk) | 140m | day | **Tàu chạy cắt ngang 2 đường ray** (đèn cảnh báo 3s); nhảy lên toa phẳng đi nhờ; kho báu có thể rơi trúng toa | 3 |
| 8 | **Trạm Mặt Trăng** | Space (toàn kit: hangar, corridor, platform, crater, terrain, monorail, rocket, chảo vệ tinh, tinh thể) | 130m | space / alien | **Trọng lực 0.45×** (nhảy xa); **monorail** chạy vòng; miệng hố = vực; sự kiện phóng tên lửa | 3 |
| 9 | **Rừng Sinh Tồn** | Survival (lều, lửa trại, gỗ, đá), Nature (cây, sông, thác, cầu, ca nô) | 130m | day | **Sông chảy** đẩy người và đồ (rơi thác = ring-out); **bụi cỏ cao để ẩn mình** | 3 |
| 10 | **Phòng Đồ Chơi Khổng Lồ** | Toy Car (đường đua phóng to ×6–8: dốc, vòng lộn, cầu), Car (`kart-*` làm đồ chơi khổng lồ), Toy Car `item-*` | 120m | trong nhà | **Đường dốc tăng tốc** và vòng lộn; **xe kart đồ chơi chạy theo đường đua** (đụng là choáng); thú bé tí giữa đồ chơi khổng lồ | 4 |
| 11 | **Trường Bắn Xốp** | Blaster (thùng mở được, bia, súng xốp, lựu đạn xốp), Factory (sàn, vạch) | 70m | day | Map nhỏ cho **hướng dẫn chơi và luyện tập**. Tuỳ chọn chế độ party: nhặt **súng xốp** bắn đẩy lùi | 4 |
| V1 | **Cảng Cá Về Đêm** (biến thể #1) | #1 + Watercraft `boat-speed-*`, đèn lồng | 120m | night | Tầm nhìn hẹp, đèn đội rõ hơn; ca nô cao tốc chạy quanh bến | 4 |
| V2 | **Thị Trấn Đêm Lễ Hội** (biến thể #5) | #5 + `banner-*`, đèn lồng dày | 120m | night | Đèn lồng rơi (hazard nhẹ) | 4 |

> **Mức dùng kit sau khi mở rộng:** cả **12/12 kit 3D** đều có map dùng. Space Kit và Blaster Kit trước đây xếp là "không dùng", giờ có map riêng (#8, #11). Train Kit có map #7, Toy Car Kit có map #10.

### 7.5 Module cơ chế dùng chung (viết một lần, map nào cũng dùng được)

| Module | Dùng ở map | Cách làm để **không phá prediction và đồng bộ mạng** |
|---|---|---|
| **Bệ di động** (tàu, xe, monorail, cẩu xoay, thuyền bập bềnh, ca nô) | 1, 3, 6, 7, 8, 10, V1 | Đường đi là **hàm xác định theo thời gian trận** `pose(t)` (spline + tốc độ), khai báo trong MapDef. Server dùng Rapier `kinematicPositionBased`. Client tự tính `pose(matchTime)` nên không phải gửi qua mạng. Người đứng trên bệ được cộng vận tốc bệ, cả ở `sim.ts` lẫn server |
| **Mặt trượt có vận tốc** (băng chuyền, dòng sông) | 4, 9 | Collider có `surfaceVelocity`, cộng vào chuyển động trong `sim.ts` và server. Kho báu đang nằm đất cũng trôi theo |
| **Hazard định kỳ** (piston, pháo, xe kéo, đèn lồng rơi, tên lửa) | 3, 4, 5, 8, V2 | Theo lịch `period/phase` từ seed. Có cảnh báo 1–3s trước (âm + vòng đỏ). Trúng thì áp luật trúng thân/choáng ở 5.2 |
| **Trọng lực theo map** | 8 | Thêm `MapDef.gravityMul`, gộp với sự kiện `low_grav` đã có |
| **Đồ di chuyển nhanh** (bệ nhảy, zipline, ống gió, dốc tăng tốc) | 1, 2, 5, 10 | Vùng trigger, áp vận tốc xác định nên prediction chạy được. Người ôm kho báu bị giảm hiệu lực 30% |
| **Tương tác** (cần gạt/cửa) | 4 | Trạng thái nằm ở server, gửi trong snapshot (bitfield). Dùng animation `toggle`/`open` có sẵn trong Factory Kit |
| **Vùng ẩn** (bụi cỏ) | 9 | Tái dùng cờ `invis` (S10): server không gửi vị trí địch trong bụi nếu khoảng cách > 6m |

> **Lưu ý cho thuật toán điểm thả (6.3):** khi lấy mẫu điểm rơi, loại các điểm nằm trên bệ di động, mặt băng chuyền hoặc trong vùng hazard. Trên map có vật di động, dùng "thời gian chạy tới" được tính lại theo lịch bệ ở thời điểm thả.

### 7.6 Dây chuyền làm map hàng loạt
1. **Bảng scale theo kit** (`assets/kit-scale.json`). Kenney dựng theo ô 1 đơn vị, nhân vật game cao 1.9m nên cần nhân hệ số. Các số dưới là ước lượng, sẽ chốt bằng map editor:

   | Kit | Hệ số |
   |---|---|
   | Fantasy Town, Space | ×3–4 |
   | Factory | ×2.5–3 |
   | Nature | ×2–3 |
   | Suburban | ×4–5 |
   | Car | ×1.5 |
   | Pirate, Watercraft | ×1–1.5 (tàu đã to 13–21m) |
   | Train | ×1.5–2 |
   | Toy Car | ×6–8 (có chủ đích) |

2. **Map editor** (`?editor=1`, 7.2):
   - Có bảng chọn asset theo kit với thumbnail lấy từ thư mục `Previews/` có sẵn trong zip.
   - Snap theo lưới.
   - **Chỉ dựng 1/4 map**, editor tự nhân 4 bản xoay 90°.
   - Đặt base, điểm spawn, đồ di chuyển nhanh, bệ di động bằng spline.
   - Xuất JSON vào `packages/shared/src/maps/<id>.json`.
3. **Tiền xử lý tự động** cho mỗi map: lấy mẫu điểm rơi, tính Dijkstra 4 base, dựng navmesh lưới cho bot, bake thumbnail cho card.
4. **Tiêu chí xong (Definition of Done) cho mỗi map:**
   - đối xứng 4 phía đúng;
   - 60fps trên máy mục tiêu, dưới 150 draw call;
   - bot chơi trọn trận không bị kẹt;
   - **test công bằng 1.000 trận**: mỗi đội thắng 25% ± 2%;
   - có card, thumbnail, danh sách sự kiện cho phép (`allowedEvents`);
   - playtest người thật ít nhất 2 trận.
5. **Chọn map khi có nhiều map:** host chọn "Ngẫu nhiên" hoặc chọn map. Hết trận thì vote map tiếp (đã chốt, xem 3.2).

---

## 8. GĐ7 — Art direction & UI kit

- **Phong cách:**
  - "party brawler" toon: hình khối tròn mập, viền đậm, màu bão hoà;
  - mỗi map một bảng màu (Cảng: cam–tím hoàng hôn; Mây: xanh trời–kem);
  - nhân vật mềm, có má hồng, mắt to có điểm sáng.
- **Font:** chọn font **có hỗ trợ tiếng Việt**, ví dụ Baloo 2 cho tiêu đề và Be Vietnam Pro cho nội dung. Tự host trong `public/fonts`. Kenney Future (trong UI Pack) chỉ dùng cho số và chữ không dấu.
- **UI kit:**
  - nút viền dày, bóng đổ, nhún khi bấm; nền nút, panel, thanh trượt, checkbox lấy **SVG từ Kenney UI Pack**, đổi màu theo bảng màu game;
  - panel bo góc lớn, có texture nhẹ;
  - **icon thay emoji** lấy từ Kenney **Game Icons (+ Expansion)**, vì emoji trên Windows hiển thị khác máy khác;
  - phím hướng dẫn hiển thị bằng Kenney **Input Prompts**;
  - emote ở lobby và trên đầu nhân vật từ **Emotes Pack**; huy chương ở màn kết thúc từ **Medals**;
  - chuyển màn bằng animation slide/scale, âm thanh khi hover/click từ **Interface Sounds** và âm của UI Pack.
- **Âm thanh:**
  - UI dùng file `.ogg` của Kenney.
  - Gameplay giữ âm tổng hợp trong `audio.ts` cho tới khi có pack âm thanh gameplay ([mục 9.3](#93-còn-thiếu--cần-bạn-tìm-thêm)).
  - Thêm bộ trộn âm (master/nhạc/SFX) nối với màn Cài đặt.
- **HUD mới:**
  - điểm 4 đội ở trên cùng;
  - **chỉ báo kho báu** (khoảng cách, mũi tên, trạng thái);
  - thanh bán 10s và cảnh báo khi có đội đang bán;
  - minimap tròn ở góc;
  - vote lõi dạng card lật;
  - kill feed kiểu "Gấu 💫 Mèo (trúng đầu!)".
- **Post-process (chỉ ở preset Cao):** outline pass, bloom nhẹ cho kho báu và base, color grading.

---

## 9. Asset miễn phí — kiểm kê & việc còn thiếu

> Cập nhật 22/11/2026, lần 2: thêm **font** (Baloo 2, Be Vietnam Pro), **âm thanh** (Kenney Impact Sounds, RPG Audio, Music Jingles), **`menu theme.wav`** và **bộ đầu thú** `animal/Pack001 Animal Head Pack.zip`. Tổng cộng 27 file, khoảng 98MB. Lần 1 bạn đã thả **21 file zip** (~82MB) vào `apps/web/assets-src/`. Mình đã đọc nội dung từng zip (chưa giải nén). **Tất cả đều là CC0**, có `License.txt` trong từng zip: dùng thương mại được, không bắt buộc ghi công. Vẫn nên ghi "Kenney.nl" và "Quaternius" trong màn Credits.
> Thư mục `assets-src/animal/` hiện **đang trống**, bạn vẫn đang tìm thêm.

### 9.1 Thư mục quy ước
```
apps/web/assets-src/                ← zip gốc (đã có). KHÔNG commit: thêm "apps/web/assets-src/" vào .gitignore (hiện chưa có → 82MB đang ở trạng thái untracked)
  _extracted/<pack>/                ← script giải nén chỉ lấy GLB + texture + License.txt (bỏ FBX/OBJ/DAE/STL/preview)
  animal/                           ← bạn đang tìm thêm
  LICENSES.md                       ← script sinh: pack, phiên bản, license, tác giả
apps/web/public/assets/<pack>/      ← bản đã tối ưu mà game dùng (chỉ những model thật sự dùng)
apps/web/public/assets/manifest.json
scripts/build-assets.mjs            ← gltf-transform: dedup, prune, weld, meshopt, resize texture; sinh manifest + collider "auto"
```
> Gần như mọi kit 3D của Kenney đều dùng chung **một texture `colormap.png`** cho mỗi kit. Như vậy mỗi kit chỉ cần **một material**, nên props cùng kit gộp hoặc instance được rất hiệu quả. Đây là lợi thế performance lớn cho GĐ1/GĐ6.

### 9.2 Kiểm kê — đã có

| Pack (phiên bản) | Số model GLB / file | Dùng cho | Mức dùng |
|---|---|---|---|
| **Pirate Kit 2.1** | 72 | **Rương kho báu** (`chest`), `barrel`, `crate`, `crate-bottles`, sàn bến (`structure-platform-dock`, `platform-planks`), thuyền (`ship-*`, `boat-row-*`, `ship-wreck`), cờ đội (`flag-*`), `cannon`, tháp/hải đăng tạm (`tower-complete-large`, `tower-watch`), cọ (`palm-*`), đá | ★★★ Map Cảng + kho báu |
| **Watercraft Pack 2.1** | 46 | Thuyền cá (`boat-fishing-small`), tàu kéo (`boat-tug-*`), **container** (`cargo-container-a/b/c`, `cargo-pile-*`), tàu hàng (`ship-cargo-*`), phao (`buoy`, `buoy-flag`), `ramp` | ★★★ Map Cảng |
| **Factory Kit 3.0** | 143 | **Cần cẩu** (`crane`, `crane-lift`, `crane-magnet`), **lối đi trên cao** (`catwalk-*`, `catwalk-stairs`), thùng (`box-*`), `cone`, vạch khu vực (`indicator-special-*`) dùng làm **vòng bán ở base** | ★★★ Map Cảng |
| **Survival Kit 2.0** | 80 | `fish`, `fish-large` (sạp cá, vũ khí cá khô M05), `campfire-fishing-stand`, `bucket`, `fence*`, `signpost`, lều, `tree*`, đá | ★★ Cả 2 map |
| **Fantasy Town Kit 2.0** | 167 | **Sạp chợ** (`stall`, `stall-red/green`, `stall-bench`), `lantern`, `fountain-*`, `pillar-stone`, tường/mái/cầu thang để dựng **toà ngân hàng** (map Mây), `banner-red/green`, `cart`, `hedge*` | ★★★ Cả 2 map |
| **Nature Kit 2.1** | 329 | **Vách đá** `cliff_*` (đáy đảo nổi), **cầu gỗ/đá** `bridge_*`, cây, đá, cỏ, hoa, hàng rào, `canoe` | ★★★ Map Mây |
| **City Kit Suburban 2.0** | 40 | `building-type-a…u` làm phông nhà xa (skyline) cho Cảng, `tree-*`, `planter` | ★ Nền trang trí |
| **Skyboxes 1.0** | 5 ảnh | `skybox-morning` (Cảng hoàng hôn), `skybox-day` (Mây). Cần đổi sang cubemap hoặc equirect khi build | ★★ |
| **Toy Car Kit 1.2** | 157 | **Map #10 Phòng Đồ Chơi Khổng Lồ** (đường đua phóng to); `item-coin-*` làm hiệu ứng điểm khi bán kho báu | ★★ Map riêng |
| **Car Kit 3.1** | 50 | Trang trí bến: `truck`, `delivery`, `van`, `cone`, `box`; `debris-*` làm mảnh văng | ★ Một phần |
| **Train Kit 1.1** | 103 | Toa hàng `train-carriage-*` + ray làm trang trí bến. **Map #7 Ga Tàu Hàng** (ray, toa chạy) | ★★ Map riêng |
| **Space Kit 2.0** | 153 | **Map #8 Trạm Mặt Trăng** (toàn kit) | ★★ Map riêng |
| **Blaster Kit 2.1** | 40 | **Map #11 Trường Bắn Xốp** (thùng mở được, bia, súng xốp) | ★ Map riêng |
| **UI Pack 2.0** | 870 PNG + 434 SVG, 6 âm `.ogg`, 2 font | Nền nút/panel/thanh/checkbox (dùng SVG, 5 màu) cho UI kit; âm click/switch/tap | ★★★ UI |
| **Game Icons + Expansion** | ~1.200 PNG + vector | Icon HUD/menu thay emoji (cài đặt, âm thanh, khoá 🔒, cúp, người, mũi tên, …) | ★★★ UI |
| **Input Prompts 1.5** | 3.056 PNG + 1.504 SVG | Phím bàn phím/chuột/tay cầm trong màn Cài đặt, gợi ý "Giữ **E** để bán", hướng dẫn | ★★ UI |
| **Interface Sounds 1.0** | 100 `.ogg` | Âm UI: back, click, confirmation, error, open/close, select, toggle, tick (đếm ngược bán 10s) | ★★★ Âm thanh UI |
| **Emotes Pack** | 513 PNG | Emote ở lobby và bong bóng trên đầu nhân vật trong trận | ★★ |
| **Medals 1.1** | 27 PNG | Màn kết thúc trận (MVP, nhiều đầu nhất, bán nhiều nhất…) | ★★ |
| **Baloo 2** (font) | 6 TTF, có variable font | Tiêu đề, nút. **License OFL 1.1** (có `OFL.txt`) | ★★★ UI |
| **Be Vietnam Pro** (font) | 18 TTF | Chữ nội dung. **License OFL 1.1** | ★★★ UI |
| **Kenney Impact Sounds** | 130 `.ogg` | Bước chân theo mặt sàn (carpet/concrete/grass/snow/wood… khớp từng map), va chạm (đấm, rơi đồ, kim loại, gỗ). CC0 | ★★★ Âm gameplay |
| **Kenney RPG Audio** | 52 `.ogg` | Vải/thắt lưng (nhặt/ôm rương), cửa cót két (két, cửa nhà máy), chặt, sách (UI). CC0 | ★★ Âm gameplay |
| **Kenney Music Jingles** | 86 `.ogg` (nhiều bộ NES, HIT, …) | Nhạc ngắn: bán kho thành công, thắng/thua, bắt đầu trận, đếm ngược. CC0 | ★★★ |
| **`menu theme.wav`** | 1 file, 47.7s, stereo 44.1kHz, 8.4MB | Nhạc menu. **Không có file license kèm theo**, cần bạn cho biết nguồn (12). Khi build sẽ đổi sang `.ogg`/`.opus` loop (khoảng 0.6MB) | ★★★ (chờ license) |
| **`Pack001 Animal Head Pack`** | 36 đầu `.obj` + 10 texture 2048² | Đầu cho nhân vật. Xem 9.4. **Không có file license**, cần nguồn (12) | ★★★ (chờ license) |
| **Quaternius Universal Animation Library (Standard)** | 1 GLB 7.6MB (+ bản root-motion) | Bộ animation cho rig humanoid. Dùng làm **pose đích cho motor PD của ragdoll** (map Hips/Spine/Head/UpperArm/UpperLeg vào 6 bộ phận) và cho preview ở card. Chỉ trích các clip cần dùng (idle, run, jump, punch, fall, get-up, wave) để file nhẹ | ★★ GĐ4 |

**Lưu ý:**
- Font trong UI Pack (**Kenney Future**) **không có dấu tiếng Việt**: kiểm tra cmap thì không có `ạ`, `ư`, `đ`. Chỉ dùng được cho số và chữ không dấu (đồng hồ, điểm), không dùng cho chữ tiếng Việt.
- Nature Kit và Space Kit để GLB trong thư mục "GLTF format", nhưng file thực tế vẫn là `.glb`.

### 9.2b Kiểm tra kỹ thuật các model (đọc header GLB trong zip, chưa giải nén)

| Kiểm tra | Kết quả | Việc phải làm trong `build-assets.mjs` |
|---|---|---|
| Texture | 10 kit **không nhúng texture vào GLB** mà trỏ ra file ngoài `Textures/colormap.png`. Copy riêng file `.glb` sẽ ra model **trắng trơn** | Copy kèm `colormap.png` (mỗi kit một file riêng) rồi **nhúng vào GLB**. Gộp texture trùng |
| Material | Mỗi kit Kenney chỉ có 1–2 material, rất tốt cho việc gộp mesh. Nature dùng 23 material màu phẳng, Space dùng 11 | Với Nature và Space, đổi màu material thành **vertex color**, để mỗi kit còn 1 material |
| `KHR_materials_unlit` | Nature và Space bật unlit, nên three.js vẽ **không có ánh sáng**, lệch tông với các kit khác | Bỏ extension unlit, chuyển sang toon material chung |
| `KHR_texture_transform` | Các kit còn lại có dùng. three.js hỗ trợ | Giữ nguyên |
| Số tam giác | Trung bình 110–1.300 mỗi model, lớn nhất khoảng 3.100 (Car Kit). Rất nhẹ | Không cần làm LOD cho props nhỏ. Chỉ tàu lớn (Watercraft tới 21m, Pirate 13m) mới cần LOD xa |
| Kích thước | Kenney theo ô 1 đơn vị (trung vị khoảng 1m). Tàu thì đã to sẵn | Bảng scale theo kit (7.6) |
| Animation có sẵn | Pirate/Survival `chest`: open, close, open-close. Factory: `piston-*`, `button-floor-*`, `lever-*` (toggle), `door` (open/close). Blaster `crate-*`: open | Dùng `chest` **open** khi bán xong kho báu; piston, cần gạt, cửa cho map Nhà Máy; nút sàn làm **bệ nhảy**; thùng Blaster làm thùng loot ở map #11 |
| Universal Animation Library | Rig humanoid 65 xương (có ngón tay), **43 clip**, gồm: `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, `Jump_Start/Loop/Land`, **`Punch_Jab`, `Punch_Cross`, `Hit_Head`, `Hit_Chest`**, `Roll`, `PickUp_Table`, `Push_Loop`, `Interact`, `Swim_Fwd/Idle_Loop`, `Dance_Loop`, `Death01`, `Crouch_*`, `Sitting_*` (và nhóm Pistol/Sword/Spell không dùng) | Trích ~20 clip cần dùng và retarget sang rig thú (9.5). Bỏ phần mesh Mannequin. File gốc 7.6MB sẽ còn khoảng 0.5–1MB |


### 9.3 Còn thiếu — tổng hợp sau khi kiểm tra model

**A. Model 3D: mình tự dựng bằng Blender MCP** (không cần bạn tìm thêm):

| Thiếu | Dùng ở | Ghi chú |
|---|---|---|
| **8 con thú** (gấu, mèo, thỏ, heo, dê, cáo, vịt, cá sấu) | Mọi nơi | Xem 9.5 |
| **Máy bay thả hàng + dù** | Kho báu (GĐ5) | Không pack nào có. Máy bay cartoon cánh quạt, khoảng 1.5k tam giác |
| **Két sắt base** (1 model, đổi màu theo đội) | Mọi map | Không pack nào có. Có cửa mở được (animation) |
| **Zipline** (cột + cáp) | Map 1, 5 | Cáp vẽ bằng code, chỉ dựng cột |
| **Ống gió / quạt** | Map 2 | Có thể ghép Space `pipe_ring` với particle, chỉ dựng nếu ghép không đẹp |
| **Hải đăng thật** | Map 1 | `tower-*` của Pirate dùng tạm được, dựng riêng nếu cần làm điểm nhấn |
| **Đồ chơi khổng lồ phụ** (khối gỗ chữ cái, bóng, gấu bông nền) | Map 10 | Toy Car chỉ có đường đua và item |
| **Logo game 3D** | Màn Title | Render từ Blender ra PNG/WebP. Cần thêm một bản SVG phẳng |
| **Tàu lượn trên mây / khinh khí cầu** (trang trí) | Map 2 | Không bắt buộc |

**B. Dựng bằng code, không cần asset:** mặt nước biển và sông (shader), mặt cỏ đảo nổi, sàn thảm phòng đồ chơi, vòng bán phát sáng, cột sáng điểm rơi, đèn cảnh báo tàu.

**C. Animation: dựng trong Blender** (UAL không có các động tác sau):
- ôm vật nặng: `Carry_Idle`, `Carry_Walk`;
- `Throw` (ném người/kho báu);
- tóm: `Grab_Reach`, `Grab_Hold`;
- `Dive` (lặn/húc);
- `Stunned_Loop` (choáng, sao quay);
- `GetUp` (đứng dậy sau ragdoll);
- `Sell_Channel` (giữ E bán, có thể biến thể từ `Interact`);
- emote: `Emote_Wave`, `Emote_Laugh`, `Emote_Taunt`;
- `Victory` (có thể dùng `Dance_Loop`);
- `Zipline_Hang`, `Parachute`.

**D. Âm thanh và font: phần lớn đã có (lần 2). Còn lại:**

| Hạng mục | Trạng thái |
|---|---|
| Font tiếng Việt | ✅ Đủ (Baloo 2 + Be Vietnam Pro) |
| Bước chân, va chạm, đấm | ✅ Impact Sounds. Tiếng "bốp" hoạt hình khi trúng đầu có thể ghép 2 âm |
| Nhạc ngắn (bán kho, thắng/thua) | ✅ Music Jingles |
| Nhạc menu | ✅ `menu theme.wav` (chờ license) |
| **Nhạc trong trận** (vòng lặp 1–2 phút, bản nhanh cho 30s cuối) | ❌ Bổ sung sau, theo ý bạn |
| **Máy bay, mở dù, còi báo, té nước, gió, tàu hoả, băng chuyền, pháo, tên lửa** | ❌ Bổ sung sau. Tạm thời giữ âm tổng hợp trong `audio.ts` |
| Ambience từng map (sóng, gió núi, rừng, nhà máy, trạm vũ trụ) | ❌ Bổ sung sau |

> Các **thư viện asset và công cụ sinh 3D trong Blender MCP** (Poly Haven, Sketchfab, Poly Pizza, Tripo, Hunyuan3D, Hyper3D, Meshy) hiện **đang tắt**, theo `get_addon_status`. Kế hoạch **không phụ thuộc** vào chúng: mọi model đều dựng bằng Python (bpy) trong Blender. Nếu sau này bạn bật Poly Pizza (CC0/CC-BY), có thể dùng nó để tìm thêm props.

### 9.4 Bộ đầu thú `Pack001 Animal Head Pack` — kết quả kiểm tra

Mình đã giải nén **ra thư mục tạm bên phía mình** (không đụng tới thư mục của bạn) và render 36 đầu thành ảnh `animal_heads_contact_sheet.png`.

| Hạng mục | Kết quả |
|---|---|
| Nội dung | 36 file `model_0…35.obj` + 10 texture `*_Albedo.png` 2048² (Squirrel, Cow, Lion, Chick, Dog, JackRussellDog, Monkey, Pig, PolarBear, Reindeer) |
| Phong cách | Đầu tròn mềm, mắt nhỏ, mõm nhô: **khớp hướng thân "hạt đậu"** của game |
| Số tam giác | 2.7k–8.2k mỗi đầu, phần lớn 3–5k. Cần giảm xuống **≤ 2.5k** |
| Tỉ lệ | Đơn vị lớn (68–120 mỗi chiều). Cần scale về khoảng 0.85m (đầu chiếm khoảng 45% chiều cao 1.9m) |
| **Texture** | ⚠️ **Không có `.mtl`, và 10 texture không khớp với 36 đầu.** Texture trông như atlas của model toàn thân (thấy cả tay chân trong ảnh), UV của các đầu trải kín 0–1 nên không ghép được. → **Tô màu lại bằng palette riêng** trong Blender (vertex paint hoặc bake ra palette 64×64), đúng với hướng một material mỗi con |
| **License / nguồn** | Không có file license. **Bạn quyết định dùng luôn** (asset sưu tầm). Ghi chú: nếu sau này phát hành thương mại hoặc bán skin NFT dựa trên các đầu này mà có người nhận bản quyền, có thể phải gỡ. Lúc đó thay bằng đầu tự dựng theo pipeline 9.5 |

**Chọn đầu cho 8 con của game** (mình đã chốt theo ảnh render, đổi lại lúc nào cũng được):

| Thú game | Đầu ứng viên | Ghi chú |
|---|---|---|
| Gấu | **`model_0`** | Các biến thể 22, 24, 26, 32, 33 để dành làm skin |
| Mèo | **`model_4`** | Tai tam giác ngắn, mặt tròn. Thêm ria trong Blender |
| Cáo | **`model_13`** | Tai cao nhọn nhất. Phân biệt với mèo bằng palette cam, mõm và chóp tai trắng, đuôi bông to |
| Thỏ | **`model_25`** | ✓ |
| Heo | **`model_23`** | ✓ |
| Dê | **`model_14`** | ✓ (có sừng, râu). `model_30` (cừu) để dự phòng |
| Vịt | **`model_6`** | Chỉnh mỏ dẹt và to hơn, tô cam. `model_5` để dự phòng |
| **Cá sấu** | ❌ Không có | **Dựng cả đầu** trong Blender, theo cùng phong cách và độ mềm của bộ đầu |

**Thú dự trữ cho các bản sau** (các đầu còn lại): bò (2, 7), sư tử (19), khỉ (20), voi (11), tuần lộc (21, 28), tê giác (29), cừu (30), chuột/koala (17, 18, 27), kỳ lân/rồng (16, 35), lừa (10), hà mã/hải cẩu (8, 15, 31), chuột hamster (3). Khi thêm thú mới chỉ cần thêm một dòng trong `animals.ts`, giữ tổng chỉ số = 30.

### 9.5 Dựng 8 con thú bằng Blender (MCP)

**Hiện trạng công cụ:**
- Blender 5.3, addon MCP 2.0, đã đúng phiên bản.
- Mình dùng được 3 công cụ: `execute_blender_code` (chạy Python trong Blender), `look` (render ảnh để xem và gửi bạn duyệt), `get_scene_info`.
- Các công cụ sinh 3D và thư viện asset đang tắt, và **không cần** dùng tới.

**Về ảnh tham khảo:**
- Ảnh "Cartoon Animal Head Pack" (TurboSquid, $99) **chỉ dùng làm tham khảo phong cách chung**: đầu to tròn, mắt to bóng, mõm nhô, màu pastel.
- **Không dựng lại** từng con trong ảnh, **không** đưa ảnh đó vào công cụ ảnh-sang-3D.
- Mình sẽ làm một **bảng thiết kế riêng** (bước 0) để bạn duyệt trước khi dựng. Nếu bạn có ảnh tự vẽ hoặc phác thảo, đó mới là ảnh tham khảo chính.

**Bước 0 — Bảng thiết kế (style sheet), 1 ảnh render để bạn duyệt:**
- **Tỉ lệ chibi:** đầu khoảng 45% chiều cao, thân hạt đậu, tay chân ngắn tròn.
- **Mắt:** hình bầu dục đen, 1 điểm sáng lớn và 1 điểm sáng nhỏ. Có má hồng.
- **Bảng màu:** mỗi con có 1 màu chính, 1 màu phụ (bụng/mõm) và 1 màu nhấn.
- **Khăn quàng màu đội** ở cổ. Có khe gắn **skin NFT** (đổi palette) và mũ.
- **Hình bóng mỗi con phải phân biệt được từ xa:**

  | Thú | Nét nhận diện | Dáng thân (theo chỉ số khối lượng) |
  |---|---|---|
  | Gấu | Tai tròn nhỏ, mõm to sáng màu, bụng tròn | To, đậm (Tank) |
  | Mèo | Tai tam giác, ria, đuôi cong chữ S | Thon |
  | Thỏ | Tai dài rủ một bên, răng thỏ, đuôi bông | Thon, chân to |
  | Heo | Mũi đĩa tròn, tai cụp, đuôi xoắn | Tròn |
  | Dê | Sừng cong xoắn, râu cằm, móng | Vừa |
  | Cáo | Tai nhọn cao, đuôi bông to có chóp trắng, mõm nhọn | Thon |
  | Vịt | Mỏ dẹt cam, chỏm lông, chân màng | Đáy thân phình |
  | Cá sấu | Mõm dài hàng răng, gai lưng, đuôi dày | To, thấp |

**Bước 1 — Template thân chung:**
- **Thân, tay, chân là các mesh riêng**, pivot đặt đúng khớp.
- Armature là **tập con tên xương của UAL**: `pelvis, spine_01..03, neck_01, Head, upperarm_l/r, lowerarm_l/r, thigh_l/r, calf_l/r, foot_l/r`. Mỗi bộ phận được **skin cứng 100% vào một xương**, như vậy clip UAL áp được trực tiếp và ragdoll điều khiển được từng xương.
- **Socket** (empty): `hand_r`, `hand_l`, `carry` (chỗ ôm rương), `head_top` (icon, emote), `back` (rương khi chạy).

**Bước 2 — Kỹ thuật dựng đầu bằng Python:**
- Dùng **metaball/khối cơ bản** (đầu, mõm, má, tai, sừng, mỏ), chuyển sang mesh.
- **Voxel remesh** để các khối hoà liền mạch, tạo cảm giác "plush mềm", rồi smooth.
- **Decimate** xuống 2–3k tam giác cho đầu, tổng mỗi con **≤ 4k tam giác**.
- Mắt, mũi, răng là mesh riêng để sắc nét.
- **Một texture palette 64×64 cho mỗi con** (kiểu `colormap` của Kenney): một material, một draw call. Skin NFT chỉ cần đổi palette.
- Thêm một **LOD xa** khoảng 1.2k tam giác.

**Bước 3 — Vòng duyệt:**
- Mỗi con render 4 góc (trước, nghiêng, 3/4, sau) bằng `look`, kèm ảnh đứng cạnh con đã duyệt để so tỉ lệ.
- Bạn góp ý, tối đa khoảng 2 vòng sửa mỗi con.

**Bước 4 — Animation:**
- Import UAL vào Blender, **retarget theo tên xương** (cùng tên nên chỉ cần copy action và chỉnh chiều dài xương).
- Dựng thêm các clip còn thiếu (9.3-C) bằng keyframe qua Python.
- Mỗi con có thể có biến thể riêng: gấu đấm nặng, thỏ nhảy cao, vịt lạch bạch.

**Bước 5 — Xuất:**
- `public/assets/animals/<id>.glb` gồm 6 bộ phận, skin, khoảng 20 clip và các socket, nén meshopt. Mục tiêu **≤ 400KB mỗi con**.
- `<id>.ragdoll.json`: mỗi bộ phận gắn với xương nào, kích thước collider, giới hạn khớp, khối lượng tương đối. Client dùng file này dựng ragdoll Rapier (GĐ4).
- `models/manifest.json` cập nhật. `models.ts` đã có sẵn cơ chế nạp glTF (fallback về model dựng khối).

**Bước 6 — Kiểm tra:**
- Trang xem model riêng (`?viewer=animals`): xoay model, chạy từng clip, xem palette và skin.
- Thử trong card preview (GĐ3) và trong trận cùng ragdoll (GĐ4).

**Cập nhật: dùng bộ đầu có sẵn, chỉ dựng thân** (cá sấu dựng cả đầu):
- **Bước 2 đổi thành "Chuẩn hoá đầu":**
  - import OBJ, gộp đỉnh trùng, smooth shading;
  - **decimate xuống ≤ 2.5k tam giác**, có giữ đường viền mắt và mõm;
  - scale về khoảng 0.85m, đặt pivot ở cổ, xoay mặt về +Z;
  - **tô màu lại bằng palette riêng** (màu chính, phụ, nhấn; mắt đen có điểm sáng; má hồng), vì texture đi kèm không khớp;
  - thêm socket `head_top`.
- **Thân dựng mới, ăn khớp với đầu:**
  - thân "hạt đậu", đường cổ giấu dưới **khăn quàng màu đội** để che mối nối;
  - tay, chân tròn ngắn, độ mềm và độ bo tương đương đầu;
  - riêng vịt có chân màng, cá sấu có đuôi dày và gai lưng, cáo và mèo có đuôi, thỏ và heo có đuôi ngắn (đuôi là bộ phận phụ, lắc theo lò xo, không tham gia ragdoll).
- **Dáng thân theo chỉ số khối lượng:** gấu, cá sấu, heo to; mèo, thỏ, cáo thon; dê vừa; vịt phình đáy.
- **Thời gian rút ngắn:**
  - template thân + armature: 1.5 ngày;
  - mỗi con: chuẩn hoá đầu + ráp thân + tô màu khoảng 0.5 ngày;
  - cá sấu: 1 ngày.
  - Tổng khoảng **5–6 ngày** cho 8 con, chưa tính animation.

**Thứ tự dựng:**
1. **Gấu**, làm template và dùng cho spike ragdoll ở tuần 3.
2. Thỏ.
3. Mèo.
4. Heo.
5. Cáo.
6. Dê.
7. Vịt và cá sấu làm sau cùng, vì khác dáng nhất (mỏ, mõm dài, đuôi).

**Ước lượng thời gian:**
- Bảng thiết kế + template: 2 ngày.
- Mỗi con: 0.5–1 ngày (gồm duyệt), tổng 6–8 ngày.
- Animation: 3 ngày.
- Cùng pipeline này, mình dựng tiếp các model ở 9.3-A (máy bay, dù, két, zipline, …): 2–3 ngày.

**Điều kiện từ phía bạn:**
- Mở Blender và bấm **Start MCP Server** mỗi buổi làm. Không thao tác trong Blender lúc mình đang chạy script.
- File làm việc lưu ở `apps/web/assets-src/animal/animals.blend`. Mỗi lần duyệt xong một con, bạn tự lưu thêm bản backup.
- Duyệt ảnh render đúng hạn, vì đây là đường găng (critical path) của card preview và ragdoll.

---

## 10. Lộ trình & phân công 2 người

Ba luồng việc chạy song song:
- **A** — server/gameplay;
- **B** — client/đồ hoạ;
- **C** — **dựng model trong Blender qua MCP** (Claude làm, bạn duyệt).

| Tuần | A — server / gameplay | B — client / đồ hoạ | C — Blender (model) | Mốc kiểm tra |
|---|---|---|---|---|
| 1 | P11 tick loop; đo server; gửi `time` chuẩn | Overlay F3; sửa P1–P8, P12; preset đồ hoạ; độ phân giải động | Chuẩn hoá đầu (decimate, scale, palette); template thân + armature | Số đo trước/sau đạt 2.1; **duyệt bảng thiết kế** |
| 2 | Protocol phòng; mật khẩu; list phòng; LAN; host/kick/ready; chọn map + vote map sau trận | Router; Title; 4 bước Vào chơi; Tìm phòng; Cài đặt; `build-assets.mjs` | **Gấu** (hoàn chỉnh kèm rig) + Thỏ | Vào phòng private từ 2 máy |
| 3 | Spike ragdoll (dùng Gấu); hitbox đầu/thân; lag compensation | PreviewRenderer; card thú/map; viewer model | Mèo, Heo, Cáo | Chốt phương án ragdoll |
| 4 | Kho báu: vòng đời, bán 10s, chuyền, thắng 5 kho, cướp két 1 kho; thuật toán điểm thả | Ragdoll client + LOD; HUD kho báu | Dê, Vịt, Cá sấu; **retarget UAL + clip thiếu** | Test công bằng 1.000 trận |
| 5 | Tách collider/props; cylinder/ramp; **module bệ di động + mặt trượt**; navmesh bot | Map editor (nhân 4, snap, spline); bảng scale theo kit | Máy bay, dù, két, zipline, ống gió | Editor xuất được map |
| 6 | Bot kho báu; chỉnh 30 lõi + sự kiện | **Đợt 1:** Cảng Cá + Trên Mây; UI kit, font, icon | Hải đăng, logo 3D, LOD thú | Đợt 1 đạt tiêu chí 7.6 |
| 7 | Sửa lỗi playtest | Post-process; âm thanh; credits | Sửa model theo playtest | **Bản demo 2 map + 8 thú** |
| 8–9 | Module hazard định kỳ, cần gạt/cửa | **Đợt 2:** Đảo Cướp Biển, Nhà Máy Băng Chuyền, Thị Trấn Cổ Tích | (theo yêu cầu map) | 5 map |
| 10–11 | Module trọng lực, sông, vùng ẩn, tàu chạy | **Đợt 3:** Ngoại Ô, Ga Tàu, Mặt Trăng, Rừng Sinh Tồn | Đồ chơi khổng lồ (cho đợt 4) | 9 map |
| 12 | Chế độ súng xốp (tuỳ chọn) | **Đợt 4:** Phòng Đồ Chơi, Trường Bắn Xốp, 2 biến thể đêm | — | **11 map + 2 biến thể** |

**Phụ thuộc giữa các việc:**
- GĐ1 phải xong trước GĐ6 (map rộng cần instancing và shadow bám camera).
- **Gấu phải xong trước spike ragdoll** (tuần 3).
- **Cả 8 con phải xong trước tuần 6**, vì card preview và demo cần đủ.
- Module 7.5 phải xong trước đợt map dùng nó.
- Asset map, UI và âm UI đã có. Còn thiếu (9.3-D): **âm thanh gameplay và font cần trước tuần 6**, **nhạc nền cần trước tuần 7**.

---

## 11. Rủi ro

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Ragdoll client và server lệch nhau, khó phân biệt trúng đầu hay trúng thân | Cao | Server mới là nguồn sự thật về trúng bộ phận. Client chỉ diễn. Có lag compensation. Hiện chữ "TRÚNG ĐẦU!" để người chơi hiểu |
| WASM Rapier làm nặng bundle và giảm FPS trên mobile | Trung bình | Lazy-load. LOD. Phương án B (lò xo/verlet) làm dự phòng |
| Map rộng làm trận loãng, ít va chạm | Trung bình | Bệ nhảy/zipline. Thông báo bán toàn server. Playtest để chỉnh 120m lên hoặc xuống ±20m |
| Một kho báu mỗi lần → có lúc chờ lâu, chán | Trung bình | Thông báo 8s + 5s nghỉ là ngắn. Kho tự thả lại sau 30s nằm đất. Sự kiện "Hàng Rơi" xen giữa |
| Dựng thú bằng Python trong Blender chưa đạt độ "dễ thương" mong muốn | Trung bình | Duyệt bảng thiết kế trước. Làm Gấu trọn vẹn trước rồi mới nhân rộng. Tối đa 2 vòng sửa mỗi con. Có thể chỉnh tay trong Blender sau |
| Blender MCP mất kết nối, hoặc người dùng thao tác cùng lúc làm hỏng scene | Thấp | Mỗi bước nhỏ một script. Lưu `.blend` sau mỗi con. Có bản backup |
| Quá nhiều map làm loãng người chơi, phải bảo trì nhiều | Trung bình | Phát hành theo đợt. Mỗi map phải đạt tiêu chí xong (7.6). Map nào playtest kém thì để "thử nghiệm", không đưa vào xoay vòng |
| Bộ đầu thú và nhạc menu không rõ license (bạn đã quyết dùng) | Thấp khi demo, Trung bình khi phát hành | Lưu riêng danh sách asset "không rõ nguồn" trong `LICENSES.md`. Khi cần thay thì dùng pipeline 9.5 (khoảng 0.5 ngày mỗi con) và nhạc CC0 |
| Bệ di động/băng chuyền làm prediction lệch | Trung bình | Đường đi xác định theo thời gian, client tự tính. Test lệch < 0.2m với ping giả 150ms |
| Nhận diện "cùng mạng" theo IP sai với mạng có CGNAT | Thấp | Phòng private vẫn cần mật khẩu, nên lộ danh sách cũng không vào được |

---

## 12. Đã chốt & còn mở

**Đã chốt (22/11/2026):**

| # | Câu hỏi | Trả lời | Áp dụng ở |
|---|---|---|---|
| 1 | Cướp két | Giữ, chỉnh thành cướp 1 kho báu | 6.2 |
| 2 | Điều kiện thắng | Đội đầu tiên bán **5 kho báu** | 6.2 |
| 3 | Chuyền kho báu | Có | 6.1 |
| 4 | Map mỗi trận | 1 trận 1 map, hết trận vote map tiếp hoặc ngẫu nhiên | 3.2 |
| 6 | Host chọn map | "Ngẫu nhiên" hoặc "Chọn map" | 3.2 |
| 7 | Ảnh tham khảo thú | Dùng bộ đầu trong `assets-src/animal`, chỉ dựng thân | 9.4, 9.5 |
| 8 | Ragdoll | Chốt sau spike tuần 3. Trong 3 ngày dùng phương án B | 5.1, 13 |
| 5 | Súng xốp | (b): vật phẩm do sự kiện thả | 6.5 |
| — | License đầu thú, nhạc menu | Dùng luôn | 9.4 |
| — | Chọn đầu | Mình chốt: gấu 0, mèo 4, cáo 13, thỏ 25, heo 23, dê 14, vịt 6, cá sấu dựng mới | 9.4 |

**Còn mở:** không còn câu nào chặn việc thực hiện. Các con số cân bằng (thời lượng trận, mốc 5 kho, sát thương súng) sẽ chỉnh sau buổi playtest cuối ngày 3.

---

---

## 13. Kế hoạch thực hiện 3 ngày

> **Nói thẳng về phạm vi:** toàn bộ plan ở các mục trên tương đương khoảng 12 tuần cho 2 người. 3 ngày **không đủ làm hết**. Mục tiêu 3 ngày là một **bản chơi trọn vẹn một vòng (vertical slice)**:
> - chạy mượt, có UI mới và hệ thống phòng;
> - 8 thú mới;
> - đủ vòng kho báu, đánh đầu, súng xốp;
> - **1 map dựng lại hoàn chỉnh** (Cảng Cá 120m), thêm Trên Mây nếu kịp.
>
> Phần còn lại đưa vào backlog có thứ tự (13.6).
> **Người thực hiện:** mình (Claude) viết code trên thư mục dự án và dựng model qua Blender MCP. Bạn duyệt và playtest ở 3 checkpoint buổi tối.

### 13.1 Phạm vi

| ✅ Bắt buộc xong trong 3 ngày | 🟡 Nếu kịp | ⏭️ Để sau (backlog) |
|---|---|---|
| GĐ1: sửa P1–P12, overlay F3 | Map **Ngân Hàng Trên Mây 120m** | 9 map còn lại và 2 biến thể (đợt 2–4) |
| Pipeline asset (`build-assets.mjs`: nhúng colormap, bỏ unlit, vertex color, meshopt, scale theo kit, manifest) | Lag compensation khi phân xử trúng đòn | Map editor, module bệ di động / băng chuyền / hazard (7.5) |
| UI mới: Title, 4 bước Vào chơi, Tìm phòng (Public + Cùng mạng + mã), Cài đặt, Thoát; font, icon, âm UI | Model máy bay và dù trong Blender (không kịp thì dựng bằng code) | Ragdoll Rapier (phương án A) |
| Phòng: public/private, mật khẩu, LAN theo IP, host chọn map (Ngẫu nhiên/Chọn), kick, ready, chuyển host, **vote map sau trận** | Live preview 3D ở card (không kịp thì chỉ dùng thumbnail bake sẵn) | Animation emote, zipline, parachute; LOD thú |
| **8 thú**: 7 đầu có sẵn + cá sấu dựng mới, thân hạt đậu, palette, retarget clip UAL cơ bản + Carry/Stunned | Minimap | Post-process, skin NFT theo palette |
| **Kho báu**: thả dù, ôm, chuyền, rơi, bán 10s, thắng 5 kho, cướp két 1 kho, **thuật toán điểm thả cân bằng**, bot | Nhạc trong trận (khi có file) | Âm thanh còn thiếu (9.3-D) |
| **Đánh theo bộ phận** (đầu choáng 0.5–1s và rơi kho) + ragdoll lò xo nâng cấp | | Test công bằng 1.000 trận cho từng map mới |
| **Sự kiện súng xốp** (6.5) | | |
| Card thú/map (thumbnail bake) | | |
| **Cảng Cá Hoàng Hôn 120m** dựng bằng props + tiền xử lý điểm rơi + navmesh bot | | |

### 13.2 Chuẩn bị trước ngày 1 (bạn, khoảng 15 phút)
1. **Commit các thay đổi đang dở.** `git status` đang có `main.ts`, `net.ts`, `chain.ts`, `env.ts`, `package-lock.json` bị sửa mà chưa commit. Hai file `main.ts` và `net.ts` sẽ bị viết lại nhiều, nên commit trước để không mất phần của bạn.
2. Đồng ý khi mình **xin quyền xoá file** trong thư mục dự án. Lý do: git và npm cần xoá file tạm, không có quyền thì commit bị kẹt file `.lock`. Mình sẽ làm việc trên nhánh `feat/v2-slice` và commit theo từng mốc.
3. Mở **Blender** và bấm **Start MCP Server**. Trong lúc mình chạy script thì không thao tác trong Blender.
4. Chuẩn bị 2 trình duyệt hoặc 2 máy cùng mạng để test phòng và tab "Cùng mạng".
5. **Dev server chạy trên Windows** (`npm run dev:server`, `npm run dev:web`), vì trình duyệt của bạn mở từ đó. Phía mình chạy test headless, typecheck và build trong môi trường Linux riêng. `node_modules` hiện cài cho Windows, nên mình dùng một bản cài riêng, không đụng vào bản của bạn.

### 13.3 Ngày 1 — Performance, pipeline asset, nhân vật mẫu

| Buổi | Code (Claude) | Blender (Claude) |
|---|---|---|
| Sáng | Đo số liệu ban đầu (F3 mở rộng, log tick server). Sửa **P11** (tick loop), **P9** (nội suy theo giờ server), **P10**, **P6** (bỏ tạo object mỗi frame), **P7** (HUD), **P1** (cache + dispose), **P3** (xu instanced) | Import 7 đầu, chuẩn hoá (decimate ≤ 2.5k, scale, pivot cổ). Dựng **template thân + armature** theo tên xương UAL |
| Chiều | **P2** (gộp mesh thú), **P4** (gộp map tĩnh), **P5** (shadow bám camera), **P8** (preset + độ phân giải động), **P12**. Viết `build-assets.mjs` + `kit-scale.json` + `LICENSES.md`. Font → woff2, `menu theme.wav` → ogg. Thêm `assets-src/` vào `.gitignore` | **Gấu hoàn chỉnh**: thân, palette, retarget clip UAL (Idle, Jog, Sprint, Jump ×3, Punch_Jab/Cross, Hit_Head, Hit_Chest, Roll, Interact, Dance, PickUp). Xuất `bear.glb`. Trang `?viewer=animals` |
| Tối | **Checkpoint 1 (bạn, ~30 phút):** xem bảng số trước/sau; duyệt Gấu (4 ảnh render + chạy trong game) | |

**Tiêu chí xong ngày 1:**
- Map hiện tại chạy 60fps, p95 < 16.7ms.
- Heap không tăng sau 3 trận liên tiếp.
- Gấu `.glb` chạy trong game thay cho model khối.

### 13.4 Ngày 2 — UI, phòng, 7 thú còn lại, kho báu

| Buổi | Code (Claude) | Blender (Claude) |
|---|---|---|
| Sáng | **Protocol và server phòng** (3.3–3.4): room settings, `listRooms`, mật khẩu scrypt, LAN theo IP, `setRoom`, kick, ready, `pickAnimal`, chuyển host, vote map sau trận. **UI**: router, Title 3D, 4 bước, Tìm phòng, Cài đặt, Thoát; SVG Kenney, icon, font, âm UI | **Thỏ, Mèo, Heo, Cáo**: chuẩn hoá đầu, ráp thân, palette, retarget |
| Chiều | **Kho báu** (6.1–6.3): bỏ đợt xu; máy trạng thái kho báu ở server; ôm, chuyền, rơi; bán 10s có tranh chấp; thắng 5 kho; cướp két 1 kho; thông báo; HUD (mũi tên chỉ hướng, thanh bán); **thuật toán điểm thả** (lấy mẫu lưới, Dijkstra, chấm điểm, sổ lợi thế, softmax theo seed); bot chế độ kho báu; sửa smoke test | **Dê, Vịt, Cá sấu** (dựng cả đầu). Clip thêm: Carry_Idle/Walk, Stunned_Loop, GetUp, Throw (bản đơn giản) |
| Tối | **Checkpoint 2 (bạn, ~30 phút):** tạo/vào phòng private từ 2 máy, xem tab Cùng mạng; duyệt **ảnh ghép 8 thú**; chơi thử vòng kho báu với bot | |

**Tiêu chí xong ngày 2:**
- Tạo, tìm và vào được phòng private.
- Một trận bot chơi trọn tới 5 kho.
- Cả 8 file `.glb` thú nạp được.

### 13.5 Ngày 3 — Đánh nhau, súng xốp, card, map mới, playtest

| Buổi | Code (Claude) | Blender (Claude) |
|---|---|---|
| Sáng | **Hitbox đầu/thân** + luật 5.2 (choáng, rơi kho, miễn choáng). **Ragdoll lò xo nâng cấp** (chuỗi verlet từng bộ phận, rũ khi choáng, đứng dậy). **Sự kiện súng xốp** (6.5): thùng, súng, đạn, tâm ngắm, bot bắn. **Card thú/map** (bake thumbnail). Host chọn Ngẫu nhiên/Chọn map | **Máy bay + dù** (đơn giản), **két sắt base** đổi màu theo đội |
| Chiều | Tách **props/colliders** trong MapDef, thêm cylinder ở `sim.ts` và Rapier. **Dựng Cảng Cá 120m** bằng props (dựng 1/4 rồi nhân 4), tiền xử lý điểm rơi + navmesh lưới. Gắn nhạc menu và SFX Kenney. Chạy nền: smoke test + **test công bằng 1.000 trận** trên Cảng Cá; typecheck; build | (nếu kịp) LOD thú, sửa model theo góp ý |
| Tối | **Checkpoint 3: playtest 4–8 người.** Ghi lỗi và số cân bằng. Mình sửa lỗi chặn, commit + tag `v2-slice`, cập nhật README, `TESTING.md`, `TECH_DECISIONS.md` | |

**Tiêu chí xong ngày 3:**
- Mọi mục "bắt buộc" ở 13.1 chạy được.
- Cảng Cá mới đạt 60fps.
- Mỗi đội thắng 25% ± 3% trong 1.000 trận bot.
- Không còn lỗi chặn.

### 13.6 Khi bị trễ: cắt theo thứ tự này
1. Bỏ map Trên Mây (chuyển sang backlog).
2. Bỏ lag compensation.
3. Máy bay và dù dựng bằng code thay vì Blender.
4. Card chỉ dùng thumbnail, không có live preview.
5. Clip Throw/GetUp dùng tạm `Roll`/`Hit_*` của UAL.
6. Tạm ẩn tab "Cùng mạng" (vẫn còn tab Public và nhập mã).

**Không bao giờ cắt:** sửa performance, vòng kho báu, đủ 8 thú, hệ thống phòng.

### 13.7 Backlog sau 3 ngày (theo thứ tự)
1. Map Trên Mây 120m (nếu chưa xong), minimap, lag compensation.
2. Map editor + module 7.5 (bệ di động, băng chuyền, hazard, trọng lực, sông, vùng ẩn).
3. Map **đợt 2**: Đảo Cướp Biển, Nhà Máy Băng Chuyền, Thị Trấn Cổ Tích.
4. Map **đợt 3**: Ngoại Ô, Ga Tàu, Mặt Trăng, Rừng Sinh Tồn.
5. Map **đợt 4**: Phòng Đồ Chơi, Trường Bắn Xốp (luôn có súng), 2 biến thể đêm; sự kiện Lựu Đạn Xốp.
6. Ragdoll Rapier (phương án A), clip animation đầy đủ (emote, zipline, parachute), LOD.
7. Post-process preset Cao, skin NFT theo palette, thú mới từ 22 đầu dự trữ.
8. Âm thanh còn thiếu (nhạc trong trận, máy bay, gió, nước, ambience từng map).

