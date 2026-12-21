# Kế hoạch triển khai Bandit Beasts V2

Bản rà soát ngày 06/12/2026. Ba đặc tả sửa đổi cùng ngày đang chờ tái phê duyệt. Thứ tự triển khai theo [Capability map V2](../spec/capability-map-v2.md). Tiến độ và tiêu chí từng đầu việc được quản lý trong [TODO](todo.md).

## Phạm vi và thứ tự

| Giai đoạn | Nguồn yêu cầu | Đầu việc | Điều kiện bàn giao |
|---|---|---|---|
| A — Bản đồ | [OSM](../spec/SPEC-vietnam-maps-osm.md) | A01–A17 | 12 map và 24 cặp mode–map, dữ liệu OSM ngoại tuyến, 6 seabed, collider parity, 3 đợt duyệt ảnh theo thứ tự. |
| B — Gameplay | [Mechanics/rules](../spec/SPEC-mechanics-rules.md) | B01–B16 | 4 mode × các cặp map hợp lệ, 7 mechanics trên 12 map, bot, HUD 5 ngôn ngữ, codec/replay tương thích. |
| C — Renderer | [Render TSL](../spec/SPEC-render-tsl.md) | C01–C14 | Option 1B chạy trên WebGPU và WebGL2 Node, 12 bộ ảnh atmosphere và 6 map nước trên cả hai backend, rollback kiểm chứng được. |
| D — UI Kit & HUD | [UI Kit](../spec/SPEC-ui-kit.md) | D01–D12 | Bộ asset `bb-ui` duy nhất (Frosted Crystal Glass + Logo nâng cấp + 73 icon SVG + keycaps + 9 huy chương), game-grade animation, căn tâm ≤1px, xóa sạch 100% Kenney (kể cả Editor). |

## Quyết định kiến trúc

- A dùng dữ liệu có phiên bản từ OSM, dựa trên tọa độ tâm và projection trong đặc tả. Tách thao tác tải dev-time khỏi bước chuẩn hóa có thể chạy offline. Cố định snapshot nguồn và timestamp của lần trích xuất khi kiểm tra tính tái lập. Chỉ thêm trường tùy chọn vào MapDef để hỗ trợ custom map và replay cũ.
- A dùng chung mô tả collider giữa Rapier và client. Đo hai đầu ra thật của đường render và physics, kể cả vật xoay, dốc, collider compound và trạng thái động. Dùng Polyfork cùng geometry landmark procedural/bespoke, kiểm tra pivot, tỉ lệ mét và manifest collider trước khi ghép. Đặt kiểm tra ngân sách draw call trong trình duyệt. Đợt A dùng renderer hiện tại để kiểm tra bố cục và hình học seabed bằng góc chụp debug nếu mặt nước đang che đáy. Đợt C nghiệm thu chất lượng nhìn xuyên nước.
- B xử lý chuyển động, loại người chơi, rơi vật phẩm và respawn trên server bằng MechanicDef. Client lấy hazard cues từ snapshot. Triển khai đồng bộ mặt nước, cảnh báo và gió nhìn thấy được trên renderer hiện tại trước khi chuyển sang TSL. Dùng đường replay cũ để kiểm tra cả dữ liệu map và codec.
- C giữ Option 1B với một GameCanvas cho gameplay và Lobby/Lineup, một hàng đợi offscreen dùng chung cho các preview, và ref cho dữ liệu cập nhật mỗi frame. WebGPU và WebGL2 Node dùng TSL; legacy là lối rollback riêng qua URL hoặc biến môi trường. Gắn tag baseline sạch trước khi hợp nhất Phase C và duy trì cả hai lối rollback đến khi hoàn tất xác minh. Các thay đổi chỉ tập trung vào render 3D, duy trì HUD/menu DOM, input, âm thanh, prediction, networking và Rapier.
- Smoke test xuyên suốt giữ skin, một ô VFX, Shop, Inventory, Market, Streamer Studio/OBS và vi/en/zh/ja/ko. Runtime streaming OSM, hardware ray tracing và chuyển UI DOM sang React thuộc phạm vi hoãn trong đặc tả.
- D áp dụng phong cách **Frosted Crystal Glass (Style 3)** chuẩn `ui-ux-pro-max` + `design-taste-frontend`, giữ nguyên DOM ID gameplay (`#hud`, `#btnStart`, `#mset`, `#vote`, `#lineupDock`…) và toàn bộ logic input/network. Toàn bộ tài nguyên tập trung trong `apps/web/public/assets/bb-ui/` (73 icon SVG đa lớp tương phản ≥4.5:1, keycap cơ 3D không tràn chữ, 9 huy chương, `manifest.json`). Mọi cụm 3 vùng dùng lưới đối xứng `1fr auto 1fr` hoặc neo tâm độc lập để sai lệch tâm `≤ 1px`. Xóa sạch 100% file Kenney cũ ở bước cuối kèm `scripts/verify-ui-kit.mjs`.

## Checkpoint và bằng chứng

- **A1 → A2 → A3.** Sau mỗi nhóm bốn map, chạy typecheck, test 29 assertions của Vietnam maps và collider parity cho tập đã chuyển. Ghi kết quả test, ngân sách và ảnh nhiều góc theo từng MapId để người dùng duyệt. A3 thêm production build và kiểm tra collider parity trên cả 12 map. Chốt A3 trước B.
- **B1 → B2 → B3.** Chạy regression liên quan sau từng nhóm. Chốt B bằng test toàn suite server, báo cáo cho 4 mode và ma trận 12 map, đồng thời kiểm tra cảnh báo nước dâng và gió trong client, replay cũ và mới. Chốt B3 trước C.
- **C1 → C2 → C3.** Xác minh boot, fallback và rollback trước khi chuyển shader; nghiệm thu nước và môi trường theo từng nhóm. Cổng cuối xác nhận backend thực, chụp/tái hiện cùng scene, preset, góc máy và pha mechanic trên cả hai backend, thu shader/console/page errors và lặp map/preview/unmount để kiểm tra tài nguyên GPU. Chạy typecheck, production build, Tidewright và script verify từ root; dọn demo sau nghiệm thu.
- **D1 → D2 → D3.** D1 khóa nền tảng token, motion, 73 icon SVG, keycaps & 9 huy chương. D2 kiểm chứng trực quan toàn bộ màn hình Menu/Lobby/Lineup/Vote/Shop/Profile/Settings trên Desktop (`1280×720`, `1440×900`) & Mobile (`390×844`). D3 hoàn tất In-Match HUD + Mobile Touch + End Screen + Remote/Overlay/Editor, xóa sạch 100% Kenney cũ, chạy `node scripts/verify-ui-kit.mjs` + chụp báo cáo đầy đủ tại `docs/review/ui-kit/report.md`.
- **Ngân sách.** Theo từng map, tổng ≤45 draw calls, background ≤12, seabed ≤8, static triangles ≤120k. Ghi cấu hình GPU/browser/backend, 1080p và preset Medium khi đo mục tiêu 60 FPS. Báo riêng kết quả phần cứng thật và môi trường headless hoặc software GPU.

## Điểm cần đối chiếu và rủi ro

| Điểm | Cách xử lý trong TODO |
|---|---|
| Drowning khi đầu chìm | Một đoạn mô tả có thể đọc thành loại ngay khi đầu chìm. B02 bám quyết định đã ghi cuối spec: tích lũy khi chân dưới waterY và safeY, gấp đôi khi đầu sâu hơn 1 m, kích hoạt hậu quả ở ngưỡng drownSec. |
| Team Score 100 điểm / 5 bàn | 100 là mặc định của mode hiện tại; Mỹ Đình đã có MapDef.targetScore = 5, các map mục tiêu điểm giữ ngưỡng của mình. B11 khóa cả hai đường bằng regression. |
| Eligibility của mode và mechanic | Giữ 24 cặp canonical. Những nhánh hậu quả dưới nước chưa có cặp map chính thức dùng fixture, để phủ đủ bốn mode mà không đổi map pool. |
| Map và collider trông đúng nhưng chưa khớp | Đối chiếu mesh sau transform với collider runtime độc lập; sweep tường/trụ/rail và kiểm tra cả trạng thái cầu sập/thuyền động. Renderer budget đo riêng trong browser. |
| Fallback che mất kết quả WebGPU hoặc rò tài nguyên | Ghi backend được khởi tạo thực, mô phỏng adapter timeout/device loss, kiểm tra đổi map, quay lại lobby, preview queue và unmount lặp lại. C14 phụ thuộc bằng chứng của cả hai backend. |
| Các thay đổi đang có trong working tree | Khi bắt đầu triển khai, ghi baseline trên nhánh đang dùng và tách kết quả có sẵn khỏi regressions của V2; chọn commit baseline phù hợp trước khi tạo tag. |
| Kính mờ `backdrop-filter` giảm FPS trên máy yếu/mobile | Giới hạn `backdrop-filter` ở bề mặt tĩnh nhỏ, tự giảm blur trên `quality === "low"` hoặc `settings.reduceMotion`; chỉ animate `transform`/`opacity` trên compositor layer. |
| Lệch tâm cụm HUD/Header khi bên trái/phải đổi độ rộng | Bắt buộc dùng `grid-template-columns: 1fr auto 1fr` hoặc neo tâm `left: 50%; translateX(-50%)`; kiểm đo tự động `|centerX - viewportWidth/2| ≤ 1px` trong CDP gate D2 & D3. |
| Sót đường dẫn Kenney ẩn trong TS/CSS/HTML phụ | Chạy `node scripts/verify-ui-kit.mjs` quét toàn bộ `apps/web/` (gồm `index.html`, `remote.html`, `overlay.html`, `editor.html`, `src/`) trước khi đóng D11/D12. |

## Hiểm họa theo thời gian của vòng đấu

Nguồn yêu cầu là [spec đã duyệt](../spec/SPEC-survival-hazards.md). Checklist triển khai nằm ở [nhóm SH trong TODO](todo.md#sh--hiểm-họa-theo-thời-gian-của-vòng-đấu).

| Đợt | Task | Kết quả tại checkpoint |
| --- | --- | --- |
| 1 | SH01–SH03 | Snapshot và đồng hồ mô phỏng chạy qua vòng Cam Ranh có nước dâng liên tục, KO và hiệp phụ đúng luật. |
| 2 | SH04–SH06 | HUD/cảnh báo theo mức nguy hiểm. Bốn map nước có đường thoát đi được khi nước lên. |
| 3 | SH07–SH09 | Fansipan có bão tuyết và hiệu ứng đóng băng. Cầu Vàng có mặt cầu nâng và khí dâng. Cả sáu map dùng hiểm họa riêng. |
| 4 | SH10–SH12 | Chaos Lab, Heist Rush, Team Score qua regression theo mục tiêu từng mode. Cổ điển giữ luật hiện tại. |
| 5 | SH13–SH14 | Cẩm nang cập nhật và nghiệm thu tích hợp toàn bộ. |

### Quyết định triển khai

- Lấy thời gian từ tick mô phỏng round. Giữ cùng epoch xuyên qua hiệp phụ Last Stand và clamp profile ở giây 150. Chỉ thay vòng bo cũ ở map đã bật profile mới để từng bước triển khai vẫn chơi được. Profile lấy mốc cao độ hoặc vòng XZ từ cấu hình map. Cam Ranh là lượt thử đầu-cuối trước khi mở rộng. Riêng Cầu Vàng dùng cùng profile mặt sàn cho mesh, collider và các điểm đặt phụ thuộc.
- Tính phơi nhiễm sau khi xác định vị trí vật lý của tick, dùng cao độ đầu theo kích thước thú. Thu tất cả trường hợp loại trong cùng tick rồi xét đội thắng, kể cả tick chạm mốc 150 giây. Chuyển sang hiệp phụ giữ mức tích lũy hiện tại. Dùng lại đường rơi đồ, spectate và hồi sinh. Ring-out và KO do hiểm họa trùng tick chỉ xử lý hậu quả một lần.
- `mechanics-codec.ts` dùng 3 bit cho loại với 7 mã đã dùng. Xem xét dùng mã còn lại cho bản ghi hiểm họa có subtype nước/tuyết/khí, giữ giá trị mã cũ và kiểm tra byte budget trên các map có nhiều mechanic. Snapshot sử dụng epoch/tick, ranh giới và trạng thái phơi nhiễm/KO theo thú. Nội suy trong cùng epoch, đặt lại khi đổi vòng hoặc seek. Kiểm chứng client mới mở được replay cũ giữ đúng tide/fog đã ghi, và đo payload tối đa trước khi chốt định dạng.
- Dùng `scene.ts`/`mechanics-visuals.ts` cho hiệu ứng thế giới, `rig-visuals.ts` cho băng trên thú, `mode-hud.ts`/`main.ts` cho HUD và `audio.ts`/`mechanic-cues.ts` cho âm cảnh báo. Viền cá nhân dùng thú do người chơi điều khiển. Bot dùng ranh giới gameplay với các điểm đường đi có support collider.

### Xác minh và bàn giao

- Trước SH01 ghi trạng thái checkout và baseline `npm run typecheck`, `npm test`, `npm run build`. Chụp một lượt Cam Ranh với seed/camera/preset có thể dùng lại ở SH03. Ghi các lỗi sẵn có để đối chiếu khi kiểm thử từng task.
- Mỗi task chạy `npm run typecheck`, `npm run build` và các test được ghi trong checklist. Chạy `npm test` toàn suite tại các checkpoint. Dùng `npm run dev:server` và `npm run dev:web` để chơi thử, fixture `apps/server/test/e2e/b5-controlled-server.ts` và CDP trong `scripts/verify-vietnam-final-flow.mts` để lặp input. Lấy renderer metrics theo `scripts/verify-render-tsl.mts` trên đường render thật.
- Trước khi đánh dấu hoặc sang task tiếp theo, lưu `docs/review/<task-id>/report.md` cùng ảnh gameplay thật nếu task ảnh hưởng runtime, map, UI hoặc renderer. Ghi tiêu chí, điểm nghiệm thu **>80%** với mục tiêu **95–100%**, lệnh và kết quả, seed/preset/backend/GPU/độ phân giải, draw calls, triangles, frame time p50/p95, lỗi console/shader và ghi chú còn lại. Sửa và thu lại bằng chứng khi còn lỗi làm sai hành vi trong spec.
- Cổng cuối đo trên preset thấp/cao và giảm chuyển động. Đối chiếu server/render cùng timestamp (nước/khí ≤0,05 m, tuyết ≤0,15 m). Lưu ảnh đầu vòng, giây 90, cuối vòng hoặc hiệp phụ, sát ngưỡng KO, lúc đóng băng toàn thân và mặt cầu đã nâng. Chạy lại các đường thoát sau cầu sập/ghe dạt, mọi lần đổi cổng tại Hội An, Golden Score và reconnect/replay xuyên vòng.

### Rủi ro cần kiểm chứng sớm

| Rủi ro | Cách kiểm chứng |
| --- | --- |
| Bot lao qua vực hoặc thú mắc ở sàn thấp | Chạy seed từ mọi spawn, quét support collider trước/sau biến cố cầu hoặc ghe. Sửa geometry hay quỹ đạo trong task map tương ứng. |
| Khí làm mất đường leo hoặc tay đá xuyên mặt cầu | Đo bước chuyển ở hai vai cầu và dốc giữa. Chốt mốc nâng thử 0,5 m và độ chênh 0,75 m bằng route test và góc camera gameplay. |
| KO xử lý sai thứ tự ở sát hạn round | Ca đồng thời hai đội cuối, kết thúc đúng tick, giữ mức phơi nhiễm khi sang hiệp phụ và rơi đồ đúng một lần. |
| Render che lối thoát hoặc chậm trên máy yếu | So cùng camera/preset trước–sau, dùng lớp viền tĩnh khi giảm chuyển động, giới hạn lớp trong suốt và kiểm tra tài nguyên qua đổi map/seek. |
| Rơi objective vào khu khó quay lại | Dùng reset bóng hiện tại khi bóng ra ngoài vùng chơi. Kiểm chứng đường nhặt loot và cổng Hội An qua mọi chu kỳ. |
