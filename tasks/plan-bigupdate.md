# Plan Big Update V1 — 4 chế độ, 12 map Việt Nam, thú bông và Kenney UI

Ngày lập: **30/11/2026 (Asia/Saigon)**. Trạng thái: **đề xuất để review, chưa triển khai game**.

Nguồn yêu cầu: [capability-map](../spec/capability-map.md), [core-modes](../spec/SPEC-core-modes.md), [arena-mechanics](../spec/SPEC-arena-mechanics.md), [vietnam-maps](../spec/SPEC-vietnam-maps.md), [fluffy-beasts](../spec/SPEC-fluffy-beasts.md), [mode-map-ui](../spec/SPEC-mode-map-ui.md).

Checklist thực thi: [todo-bigupdate.md](todo-bigupdate.md). Đây là kế hoạch mới được người dùng chọn lưu riêng; không thay thế kế hoạch đang chạy trong `plan.md` / `todo.md`. Chỉ có **hai phần công việc A và B**, mỗi phần giao cho một người/chat thực thi. Chưa có quyền triển khai từ yêu cầu lập plan này.

## Kết quả cần đạt

Giữ physics/combat đang có, chuyển luật thắng khỏi vòng lặp chở rương sang bốn mode, thay toàn bộ danh mục map chính thức bằng 12 map Việt Nam. Tất cả mode có đúng sáu map. Giao diện và thumbnail phải phản ánh dữ liệu thật; thú có lông theo mức chất lượng; giữ Shop, Inventory, Market, skin, ba slot VFX, Streamer Studio/OBS và năm ngôn ngữ.

**Cách đọc bằng chứng:** số luật chơi, kích thước, thời lượng và shell count bắt buộc đến từ spec. Các mã `Rxx` là tài liệu đã truy xuất qua **MCP Firecrawl trước khi viết plan**. “Đề xuất” là lựa chọn áp dụng cho dự án sau khi tham khảo nguồn, không phải kết luận tác giả nguồn đã kiểm chứng cho Bandit Beasts. Không lấy lời quảng cáo game khác làm chứng cứ cho FPS, netcode hoặc shader của dự án này.

## Cơ sở thực tế trong repository

- Node đang cài `24.13.0`, Three.js `0.170.0`, Rapier `0.21.0`. Không nâng dependency trong phạm vi này. Tài liệu Three.js mới được đối chiếu thêm source tag `r170` [R07–R08].
- `Match` đã dùng Rapier, fixed tick 60 Hz, gửi snapshot 20 Hz; tái sử dụng. `mapkit.ts` / `maps/index.ts` hiện có 11 map cũ, chưa có bốn mode theo spec.
- `pfSolid` đã đo bounds thật nhưng chỉ nhận góc quay bội π/2. Cầu cong/tàu/thuyền không được ép một AABB bao toàn bộ làm chặn đường; dùng nhiều collider đơn giản theo bề mặt đi được, tách landmark trang trí khỏi collider gameplay.
- `skin-shader.ts` đã nối `onBeforeCompile` và `customProgramCacheKey` với tiền tố `bb-skin-v3`. Fur phải ghép vào chuỗi này; không ghi đè hook. `thumbs.ts` đã có renderer/cache; script đo bounds, render thumbnail, GPU benchmark và audit UI đã tồn tại.
- `custom.ts` tạo ID `custom_*` bằng cast `MapId`. Việc đổi union map không được loại mất custom map. Gói C2S/S2C, codec map index, replay, map vote, default room đều phải kiểm kê.
- Working tree có rất nhiều thay đổi chưa commit, gồm cả asset bị xóa. Trước build phải ghi baseline và phân biệt lỗi có sẵn; không reset, checkout, stash hàng loạt, dọn asset hay ghi đè phần việc khác.
- Runner thực tế: `npm test` chạy `node test/run-all.mjs` từ workspace server, từng test qua `--import tsx`. Dùng runner này, không lấy cách chạy `.mjs` với `--test` trong một số spec làm chuẩn duy nhất. Chưa chạy test/build trong phiên lập kế hoạch.

## Hai người làm song song như thế nào

| Chủ sở hữu | Khu vực | Bàn giao |
|---|---|---|
| **A — gameplay, physics, dữ liệu map** | `packages/shared`, server modes/mechanics/rooms/bots, 12 định nghĩa map, Polyfork và bounds | Contract, fixture, mode engines, map definitions, asset manifest và snapshot thật |
| **B — rendering, preview, menu/HUD** | web engine/UI/styles/i18n, fur, lineup, camera, thumbnail generator | Renderer theo snapshot, menu đầy đủ, PNG/manifest, gallery và đo GPU |

**Quy tắc tránh đụng file:** A là người ghi duy nhất vào `protocol.ts`, `codec.ts`, `mapkit.ts`, `modes.ts`, `mechanics.ts`, `polyfork-bounds.ts`, map registry và server `match.ts`/`index.ts`. B gửi yêu cầu schema cho A, không tự vá các file đó. B là người ghi duy nhất vào `scene.ts`, `scene-kit.ts`, `assets.ts`, `thumbs.ts`, `main.ts`, `ui.ts`, `net.ts`, `predict.ts`, CSS/i18n và script preview. A mô tả thay đổi prediction cho B qua fixture. A sở hữu GLB/bounds; B sở hữu ảnh PNG sinh ra. Mọi thay đổi runner test do A tích hợp một lần. Chỉ chủ sở hữu sửa checklist của task mình, tránh hai phiên cùng ghi nguyên file.

**Không tách hai nhánh từ working tree bẩn rồi tưởng đã có cùng baseline.** Trước triển khai, lập manifest phần việc đang có và thống nhất snapshot code chứa thay đổi cần kế thừa; sau đó mới dùng nhánh `bb/bigupdate-a` và `bb/bigupdate-b` nếu làm trên hai checkout. Không cần commit/push trong phiên lập plan.

```mermaid
flowchart LR
  A0[A0: contract + fixture] --> A1[A1: protocol + vòng đời mode]
  A0 --> B0[B0: UI từ fixture + fur spike]
  A1 --> A2[A2: mechanics + bots]
  A2 --> A3[A3: 6 map wave 1]
  A3 --> A4[A4: 6 map wave 2 + retire legacy]
  B0 --> B1[B1: render mechanics + camera]
  A2 --> B1
  B0 --> B2[B2: menu + fur + lineup]
  A3 --> B3[B3: preview wave 1 + trận thật]
  B1 --> B3
  B2 --> B3
  A4 --> B4[B4: đủ preview + UI + đo toàn bộ]
  B3 --> B4
```

Hợp đồng trước, implementation server và UI fixture sau. B không phải đợi A dựng xong 12 map mới bắt đầu shader/menu. B chỉ chốt hình, thumbnail cuối và nghiệm thu trận thật sau khi map tương ứng được bàn giao.

## Phần A — Luật chơi, vật lý và 12 map Việt Nam

### A0 — Khóa contract và các khoảng trống trong spec

Tham khảo state machine và giao tiếp bằng event của Robert Nystrom [R09–R10]; chỉ dùng interface/union và hàm có sẵn, không thêm ECS, event bus toàn cục hay framework mới.

**Gói bàn giao H0 bắt buộc trước khi A/B tách việc:**

| Contract | Nội dung phải chốt | Consumer |
|---|---|---|
| Mode/format | `GameModeId` tách khỏi `TeamFormat`; `mode` cũ vẫn biểu thị squad/duo/ffa; default thiếu `gameMode` là `heist_rush` | Rooms, bots, Play Wizard |
| Room/map pool | Normalize ID, loại trùng, giao với modes hỗ trợ, chặn pool rỗng; quick/find lobby lọc cả mode + format + pool; custom map policy riêng | Server entry, matchmaking, B menu |
| Mode snapshot | mode, phase, round/maxRounds, score theo team/player ID ổn định, target, alive/eliminated, phaseLeft; thời gian fog và readiness cần được khai báo đủ | Codec, HUD, spectator |
| Mechanic snapshot | ID ổn định, round epoch/tick, phase/time, waterY, gió, broken mask, platform transform, ball state/carrier, gate active/timer | Physics, prediction, visuals |
| Objective event | event ID + round ID + source ID; goal/extract/ring-out; quy ước `team` là **đội được cộng điểm**, không ngầm là chủ khung thành | Engine, score HUD |
| Map | official/custom ID tách rõ, modes, target, bounds, ceilingY, roof/walls, walkable surfaces, zones/movers/levers/sweepers, mechanics, lighting | Sim, bots, camera, preview |
| Preview | khóa `kind/id/skin/quality/assetHash`, tỉ lệ ảnh, đường dẫn static, placeholder có sẵn | Generator, carousel/shop/profile |
| Lineup | server deadline 10s, ready state, beast/skin selections, host/disconnect policy; B chỉ gửi intent hợp lệ | Lobby server, lineup HUD |

Fixture chứa bốn mode, mọi phase, FFA 8 điểm, 4→3→2 team, bảy mechanic, reconnect giữa hazard, gate đổi trạng thái. Test round-trip JSON/binary so sánh theo precision đã định; không hứa lossless float nếu codec quantize.

**Quyết định đề xuất để review cùng plan (không tự sửa spec):**

1. `break_floor`: ưu tiên quy tắc bắt buộc `warnSec >= 2.0s` thay ví dụ 1.2s; crack glow nằm trong cùng khoảng cảnh báo. Tide thiếu `riseSec`/`safeY` trong union mẫu và MapDef thiếu `ceilingY`/indoor bounds: bổ sung contract rõ ở A0.
2. Goal của đối phương: khai báo trực tiếp đội nhận điểm ở goal definition để event khớp test “goal team 0 → +team 0”; tránh ghi bàn vào lưới đối phương lại cộng cho chủ lưới.
3. `last_stand` hết 90s hoặc tất cả chết cùng tick: round hòa, không cộng sao, mở round mới. Không đổi ngưỡng thắng 3 sao. Có thể kéo dài trận nếu hòa nhiều; phải đo playtest, không tự thêm luật phân thắng.
4. `team_score` vẫn hòa sau overtime 30s và `heist_rush` hòa sau R3: kết quả draw qua luồng kết thúc hiện có, giữ nguyên công thức thưởng. Nếu hệ thống hiện tại không biểu diễn draw thì chốt adapter trước engine, không đổi thưởng ngầm.
5. `chaos_lab`: đề xuất V1 dùng survival trên sáu map sinh tồn, điểm round là thứ hạng sống sót; thứ hạng cuối round quyết định loại đội; trường hợp hòa dùng thời điểm ring-out rồi seeded tie-break có công bố. Cần thống nhất là điểm round hay tích lũy trước A1.5; rapid-loot chưa đủ định nghĩa objective, không triển khai bằng suy đoán.
6. `ben_thanh_hall` và `landmark_81` có tag `team_score` nhưng thiếu objective ghi điểm: đề xuất dùng `score_ball` variant `coal` làm kiện hàng/power-core vào deposit goal, target 100, tận dụng primitive hiện có. Không tạo primitive thứ tám. Chủ sản phẩm cần chấp thuận lựa chọn này trước A4.3/A4.5; có thể chọn objective khác trong contract hiện hữu.
7. Respawn Team Score/Heist chưa có thời gian rõ: trước hết giữ cooldown hiện tại nếu phù hợp, ghi giá trị baseline vào contract; Last Stand/Chaos không respawn trong round. Heist hết round bỏ loot chưa extract, không tự cộng tiền.
8. `fluffy-beasts` vẫn ghi Draft dù capability map đã approved: plan bao gồm module này theo yêu cầu hiện tại, nhưng nghiệm thu plan phải xác nhận cả fur/lineup. Profile Album/Reward/Favorite nếu thiếu API: nối luồng có sẵn hoặc empty state trung thực, không bịa backend/account balance.
9. Mười ảnh UI được nhắc trong spec chưa có file trong đầu vào; ảnh media công khai không thay được mười ảnh đó. Dùng bố cục đã mô tả bằng chữ làm chuẩn V1; không tuyên bố pixel-perfect với ảnh chưa xem.

### A1 — Bốn mode và giao thức

Giữ fixed tick và tách nhịp render/network theo Glenn Fiedler [R01–R02]. Server là nguồn điểm, trạng thái loại và tương tác objective. Không đòi lockstep Rapier giống từng bit giữa desktop/mobile.

- `last_stand`: duo 4×2 mặc định và FFA 8; tối đa 90s/round, fog từ 50s, +1 sao đội/người sống cuối, đủ 3 sao thắng; reset physics và mechanic mỗi round.
- `team_score`: squad 4v4, 180s, target map hoặc mặc định 100; Mỹ Đình target 5; hòa vào golden-score 30s. Cập nhật snapshot ngay khi điểm/phase đổi.
- `heist_rush`: squad hoặc duo, 3×90s; chỉ cộng loot khi qua gate hợp lệ; loot nhỏ +5..15, heavy chest +40; ghi điểm/extract đúng một lần.
- `chaos_lab`: duo, ba round 90s, 1–2 trong sáu mutator; loại 4→3→2→champion. Mọi gravity/friction/speed/knockback và weapon spawning phải reset khi chuyển round/map.
- Kiểm tra create/join/quick/practice, host mode switch, lobby list, map vote, rematch, reconnect, spectator, replay. Không gán lại byte map index cũ khiến replay cũ bị đọc thành map Việt Nam; version codec/replay hoặc từ chối version không hỗ trợ có thông báo rõ.
- Bảo toàn caller cũ thiếu gameMode; ID map cũ từ local settings/room cũ phải normalize sang map hợp lệ của mode, không tiếp tục xuất hiện trong danh mục chính thức.

### A2 — Bảy mechanic, bot và physics

Tái dùng Rapier đang cài; rigid body kinematic phù hợp platform do code điều khiển, CCD dành cho vật thể nhanh [R03–R04]. Không chuyển toàn bộ controller sang giải pháp mới chỉ vì tài liệu có ví dụ.

| Primitive | Phạm vi A | Kiểm chứng trọng yếu |
|---|---|---|
| `tide_submerge` | Phase warning/rise/hold/recede, dòng đẩy theo dt, vùng an toàn | Trên safe deck không bị đẩy; trễ snapshot vẫn render đúng phase |
| `wind_gust` | Hướng gió và kiểm tra shelter bằng collider cover theo hướng | Sau cover không có lực; cạnh cover/đổi hướng đúng; audio/visual báo trước ≥2s |
| `break_floor` | Weight/timer; warning, disable collider, reset | Ground query/prediction/bot đều biết sàn đã mất; không vô hiệu hóa cả mesh gộp |
| `ice_cycle` | Đổi friction/traction cùng công thức sim/prediction | Hết phase hoặc round trả về baseline; không chỉ đổi friction Rapier nếu controller tự tính vận tốc |
| `floating_boats` | Bob/drift theo thời gian server, collider platform di chuyển | Nhân vật/rương đứng trên thuyền không tụt/jitter; disconnect/rejoin đúng vị trí |
| `score_ball` | Dynamic body, grab/carry/throw theo aim đã validate, punch/kick, sensor scoring, respawn | Một chủ sở hữu; CCD/shape sweep chống xuyên goal; sensor dwell không cộng lặp |
| `escape_gate` | Lịch mở/đổi cổng, consume loot nguyên tử trong tick | Cổng đóng không cộng; cùng loot không extract hai lần; reset/reconnect không nhân điểm |

`zones(push)`, `levers`, `movers`, `sweepers` là hệ thống đã có cần tái dùng và kiểm tra tích hợp, không tính vào bảy primitive mới. Chuyển mechanic state trước bước query/physics phụ thuộc nó; thứ tự tick và vòng đời cleanup phải viết rõ trong A0. Bot đọc cùng walkable graph/hazard/objective state, không pathfind qua panel đã rơi, không đuổi goal của team đã bị loại.

### A3/A4 — Bản đồ: wave 1 trước, wave 2 sau

Level layout theo spec: ba vùng center/cover/perimeter, center trống ≥10×10m cho enclosed map, lane ≥2.8m, bậc ≤0.40m, trần thật 14–18m, spawn/drop trên sàn hợp lệ; đây là ngưỡng dự án, không gán cho nguồn mạng. Tham khảo ảnh game đã xem [R11] cho độ rõ silhouette và vùng objective; tài liệu kiến trúc [R13–R22] cho dấu hiệu nhận diện, không sao chép kích thước công trình thật vào arena.

| Wave | Map / mode pool | Cơ chế và bài kiểm tra riêng | Cơ sở hình ảnh/kiến trúc |
|---|---|---|---|
| 1 | `cam_ranh_sub` — LS/CL | Tide/wave, leo tháp trước submerge; kiểm tra sàn/tide không lệch | R11, R22; silhouette tàu từ ảnh công khai, không coi bố trí gameplay là tái hiện căn cứ thật |
| 1 | `ha_long_bay` — LS/CL | Cầu timer-break, lối thoát còn khả dụng trong warning | R13; karst nhiều lớp, nước xanh, phần trang trí ngoài vùng đấu |
| 1 | `golden_bridge` — LS/CL | Wind + cover shadow; collider sàn cong bằng nhiều đoạn | R14 từ chính TA Landscape Architecture: cầu cong, tay đá lớn; dùng Polyfork/geometry cấu trúc phù hợp |
| 1 | `fansipan_peak` — LS/CL | Ice + cabin sweeper, nhà ga trần 14–18m, một mặt vực | R18; tuyết/băng tuần hoàn là stylization theo spec, không khẳng định khí hậu thật quanh năm |
| 1 | `cai_rang_market` — LS/CL | Boats bob/drift, transfer người và rương qua thuyền | R17; cụm ghe, hàng hóa theo khu vực, tránh thành clutter |
| 1 | `hoi_an_lantern` — LS/HR/CL | Tide + gate cùng tick; boat extract khi gate mở | R15; mái ngói, gỗ, bến sông; đèn lồng theo spec |
| 2 | `ben_thanh_hall` — TS/HR | Bốn gate luân phiên, ba trục sạp; TS objective cần chốt ở A0 | R16 + R11; hall 16m là arena thiết kế mới, không mô tả đo thực địa |
| 2 | `hanoi_station` — TS/HR | Coal score + tàu sweeper + gate; ba tương tác phối hợp | R20; giữ nhận diện nhà ga, mái vòm 16m là yêu cầu stylized |
| 2 | `my_dinh_arena` — TS | Ball target 5, hai goal đối xứng, trần 18m | R11 ảnh objective sân thể thao + R23 bối cảnh Mỹ Đình; chưa có chứng cứ kiến trúc nhà thi đấu cụ thể |
| 2 | `hue_citadel` — TS/HR | Fireball deposit/launcher + gate; quyết định điểm qua event | R19; mái/cổng/trục cung đình, không biến mặt sân thành chướng ngại ngẫu nhiên |
| 2 | `ben_tre_factory` — TS/HR | Candy + conveyor hai tầng + lever đổi chiều + gate | R21 về nghề kẹo; hệ nhà xưởng hai tầng là thiết kế gameplay từ spec |
| 2 | `landmark_81` — TS/HR | Weight-break glass + elevators/gate; TS objective cần chốt ở A0 | R24 từ Atkins: tính đứng, sảnh cao/view; sàn phá là mechanic hư cấu theo spec |

LS=`last_stand`, TS=`team_score`, HR=`heist_rush`, CL=`chaos_lab`.

**Ma trận bắt buộc (test tập hợp ID, không chỉ đếm):**

- LS = CL = `cam_ranh_sub`, `ha_long_bay`, `golden_bridge`, `fansipan_peak`, `cai_rang_market`, `hoi_an_lantern`.
- TS = `my_dinh_arena`, `hanoi_station`, `hue_citadel`, `ben_tre_factory`, `ben_thanh_hall`, `landmark_81`.
- HR = `ben_thanh_hall`, `landmark_81`, `hanoi_station`, `ben_tre_factory`, `hue_citadel`, `hoi_an_lantern`.

A lấy asset qua Polyfork MCP lúc triển khai, lập manifest kit/asset/variant/path/bounds trước khi dựng. Chưa tìm/download Polyfork trong phiên nghiên cứu này nên không cam kết có sẵn model đặc thù (tàu ngầm, tay Cầu Vàng, mái Huế). Nếu kit thiếu landmark, tổ hợp structural geometry sạch trong giới hạn spec và thử silhouette sớm; không lén thêm kho asset khác.

Wave 1 dùng registry phát triển; không phát hành một phần vì TS/HR chưa đủ sáu map. Chỉ chuyển registry chính thức sau khi 12/12 map + B preview/UI tương ứng đạt. Retire 11 legacy ID khỏi official registry/vote/menu, cập nhật default/test/replay adapter; giữ custom editor. Không xóa GLB cũ khi chưa kiểm tra tham chiếu bên ngoài và quyền xóa theo spec.

### Checkpoint phần A

- **H0:** baseline + contract + quyết định còn thiếu được ghi rõ, fixture dùng được; A/B có thể bắt đầu song song.
- **H1:** bốn engine + JSON/binary + room validation chạy được, test phase/tie/reset/reconnect đạt; TS objective giả lập qua event, không cần map hoàn thiện.
- **H2:** bảy primitive + bot/prediction integration đạt; bàn giao fixture và map thử riêng, không thêm map thứ 13 vào official registry.
- **H3:** sáu map wave 1 chơi được LS/CL và Hội An Heist; ảnh trước/sau warning, collider và đường bot được B kiểm tra.
- **H4:** 12 map đủ, matrix đúng, legacy migration/custom map đạt, tất cả slice A xanh. Chờ H5 của B trước cutover chính thức.

## Phần B — Render, thú bông, preview và toàn bộ UI

### B0 — Nghiên cứu hình ảnh thành quy tắc có thể review

Đã xem ảnh official Party Animals số 1/4 (title art), 6/9/11 (nhân vật/vùng chơi/objective) và ảnh Ha Long từ Vietnam Tourism. Ảnh 11 cho thấy vật thể bóng nổi bật trên mặt sân có ít nhiễu; ảnh 6/9 cho thấy silhouette thú rõ giữa nền kiến trúc. Đây là nhận xét trực quan của phiên nghiên cứu, không suy ra netcode/physics từ ảnh. R11 dẫn ảnh cụ thể để người triển khai xem lại. Ảnh Cầu Vàng của Archello có URL nhưng direct image trả 403; đã đọc bài của kiến trúc sư, chưa tuyên bố nhìn được ảnh đó.

Áp dụng: hero thú ở trung tâm, objective dễ nhận ra, môi trường có landmark ngoài lane, chữ ngắn + tooltip, màu đội rõ. Bố cục menu từ chính spec; giữ khung/nút/icon Kenney [R12], không đổi sang theme vàng Party Animals. Không dùng ảnh web làm asset sản phẩm; mọi mode/map/beast/shop/achievement preview được render từ GLB dự án.

### B1 — Render mechanic, camera và đồng bộ prediction

B chỉ hiển thị state server: không tự quyết định goal, gate mở, sàn mất hay ai sống. Sử dụng tick/round epoch và interpolation để chuyển động thuyền/bóng liên tục [R02]; không tiếp tục extrapolate qua reset round. Telegraph có cả âm thanh, hình và icon/text, ≥2s với nguy hiểm chết người; reconnect nhận đúng phase còn lại, không khởi động lại timer local.

Camera enclosed phải xét tường thật, bounds và `ceilingY - 1.2`; kiểm tra ở góc tường, chân thang, sát cột, đứng trên elevator, spectate. XZ clamp đơn lẻ không xử lý đủ vật chắn giữa camera và người: ray/shape query trên collider occluder, pull-forward có damping và khoảng an toàn gần camera là **đề xuất dự án** dựa trên scene queries Rapier [R04]. Không gộp mặt kính vỡ/platform động với static render batch không thể tách.

Render nhẹ: một plane nước, uniform frost/wind, instance đồ trang trí lặp, merge geometry tương thích material [R06]. Đèn treo có mesh thật; không tạo hàng trăm point light có shadow. Ngân sách ≤45 draw calls **map-only**, báo thêm tổng scene có tám thú/VFX. Không dùng map-only đạt để tuyên bố tổng FPS đạt.

### B2 — Fur ghép được với skin trước khi mở rộng

NVIDIA/Sarah Tariq mô tả shell/fins và chi phí nhiều pass [R05]; V1 áp dụng shell normal extrusion đơn giản theo spec, không chuyển geometry shader DirectX sang WebGL. Spike trên một thú + skin có pattern để kiểm tra normal/skinning/animation, alpha/depth và mask mắt/mũi trước.

- High: 5 shell; Medium: 3; Mobile/Low: 0 shell thêm, velvet/Fresnel một pass. Không tăng >6 lớp hoặc bake GLB.
- Hook skin trước/fur sau phải có khóa shader cache đầy đủ, clone vật liệu ở đúng vòng đời, không làm mọi con thú dùng chung uniform skin/quality [R07].
- Giữ mặt tối `lum < 0.055` theo spec; kiểm tra skin tối, mắt/mũi/râu, pattern/emissive và phụ kiện để tránh mặt bị mất fur hoặc fur xuyên đồ. Không tự đổi ngưỡng theo cảm tính.
- Kiểm tra đủ 24 skin và chín pattern hiện có, tám thú trong trận và lineup; không mặc định `InstancedMesh` dùng được nguyên trạng cho mọi mesh có skeleton.
- Quản lý geometry/material/texture/render-target có ownership; dispose phần riêng, không dispose cache asset dùng chung [R08]. Mobile chưa đo thì trạng thái là “chưa xác minh 60 FPS”, không ghi “đảm bảo”.

### B3 — Preview tự sinh và lineup

Tái dùng logic render asset/map trong repo, tách scene fixture/preview khỏi server runtime. Generator đợi GLB/texture/shader sẵn sàng rồi render qua render target API có trong Three r170 [R07–R08]; chạy trên Chromium có WebGL thật, lỗi GPU/asset phải báo lỗi, không ghi ảnh trống như thành công.

Manifest gồm 4 mode card, 12 map 16:9, tất cả beast portrait, shop hero và achievement render được UI dùng. Khóa cache theo asset + skin + quality + camera preset. Render trước wave 1 để kiểm tra góc chụp, render lại khi geometry đổi. Runtime fallback dùng renderer/cache hiện có với giới hạn hàng đợi và placeholder Kenney; không tạo renderer cho mỗi card hoặc tiếp tục render carousel ẩn trong trận.

Lineup và Locker dùng thú thật: tối đa tám slot side-by-side, nhãn tên/YOU/ready, chọn beast/skin đồng bộ server; countdown 10s theo deadline server. A/D, W/S, Space và thao tác touch tương đương; focus vào chat/input không kích hoạt hotkey. Locker thú dead-center, kéo xoay 360°, không idle bounce. Rời stage phải ngừng render/listener và giải phóng phần tài nguyên riêng.

### B4 — Menu shell và UI đủ phạm vi spec

| Slice | Hành vi nghiệm thu |
|---|---|
| Persistent bottom bar | Có trên Home, wizard, profile, locker, shop; Shop/dot/Coins/SOL/Keys bên trái, avatar/name/XP/audio/mic/friends bên phải; số dư thật, không nhân bản WebSocket/listener |
| Play Wizard | Play mở thẳng bốn mode card → sáu map 3×2; format chỉ hiện lựa chọn hợp lệ; All/None, Cancel/Back, Find Lobby/Create; None vô hiệu hai CTA kèm lý do dịch đủ |
| Lobby | Mode/format/pool rõ; host đổi mode thì server validate lại pool/readiness; client cũ/reconnect theo contract A |
| Profile | Ba tab Profile/Achievements/Album; banner/masked ID/status, emote shortcut, XP/reward/pinned 3 achievements; filter/sort + progress; album/empty state thật |
| Locker | Thú giữa sân khấu, info phải, Change Skin/Favorite/Pin, carousel avatar tròn; nối Inventory/loadout hiện có, giữ ba slot VFX |
| Shop showcase | Năm tab Featured/Skins/Effects/Emotes/Frames, hero+grid bên trái, 3D preview bên phải; không đổi quy tắc mua/sở hữu/market |
| HUD/telegraph | LS sao/alive/fog; TS score/target/overtime; HR R1/3 + loot/gate timer; CL standings/eliminated/mutators; chỉ đọc snapshot; OBS/Minimap không chồng nút |
| Five-language + input | `vi/en/zh/ja/ko`; tooltip/focus/keyboard/touch, text dài không tràn ở 1280×720 và 844×390 landscape; không select/scrollbar trong picker |

Mỗi slice nối fixture trước rồi snapshot/API thật sau. `MapDef`, i18n key và image manifest là nguồn ID dùng chung, không duy trì danh sách 12 map khác trong UI.

### H5 — Tích hợp, chất lượng và bàn giao

**B chủ trì nghiệm thu client, A hỗ trợ server/physics.** Chỉ một người thực hiện cutover registry của A; hai người không cùng sửa phần kết nối entrypoint.

- Chạy đủ **24 cặp mode–map hợp lệ**, mọi format hỗ trợ, tối đa tám người/bot; theo dõi score, timeout, round reset, elimination, vote/rematch và reconnect. Cặp không hợp lệ bị server từ chối/normalize theo policy, không chỉ ẩn trên UI.
- Stress tương tác bóng/goal, sàn vỡ có player/rương/bot, conveyor đảo chiều, gate đóng đúng tick extract; network profile hiện có và profile đề xuất RTT 100–200ms/jitter 30–50ms để tìm lỗi đồng bộ. WebSocket có head-of-line blocking: không hứa behavior UDP từ bài tham khảo.
- Đo mechanics binary payload tối đa **<200 bytes trên mỗi snapshot** ở cấu hình map worst case, không chỉ average một mechanic; ở 20Hz tương đương <4KB/s/client cho phần mechanics, chưa tính mode/player/frame overhead. Nếu không đạt, tối ưu static config/quantization/delta trước, không lặng lẽ nâng budget.
- Đo desktop và Android/iOS thiết bị thật hoặc ghi rõ nền tảng chưa đo. Đề xuất mỗi map/quality warmup 10s + 60s mẫu với tám thú; log median/p95/p99 frame time, long frames >33ms, draw calls map-only/tổng, CPU tick và heap/GPU memory qua 20 lần mở/đóng menu. Đây là phương án đo dự án; **60 FPS là mục tiêu spec, chưa có kết quả**.
- ≤45 draw calls/map; enclosed ceiling 14–18m; không camera clip, tường vô hình, file asset mất, spawn lọt sàn hay bot rơi vì graph cũ. GPU/memory regression so với baseline phải được giải thích, không kết luận bằng FPS trung bình.
- Smoke giữ nguyên skins/VFX/Shop/Inventory/Market, Streamer Studio/OBS, custom editor, reward và năm ngôn ngữ. Các test cũ hardcode map cũ phải đổi fixture/assert phù hợp, không xóa test để xanh.
- Bàn giao gallery 12 map (overview/gameplay/hazard), screenshot mọi màn hình ở hai viewport, report log/version/device/settings, preview manifest và checklist đã tick theo chứng cứ. Không tự deploy/push hoặc xóa legacy asset.

**Lệnh nghiệm thu khi triển khai** (test mới cần được tạo trước và đăng ký vào runner):

```powershell
npm run typecheck
node --import tsx --test apps/server/test/modes.test.ts
node --import tsx --test apps/server/test/arena-mechanics.test.ts
node --import tsx --test apps/server/test/vietnam-maps.test.ts
node --import tsx --test apps/server/test/i18n-coverage.test.ts
npm test
node scripts/gen-previews.mjs
npm --workspace=@bb/web run build
```

Chạy test tập trung sau slice và typecheck theo spec; full suite/build tại checkpoint có tích hợp. Kết quả baseline fail phải có log riêng, không báo “tất cả pass” vì có retry xanh hoặc bỏ test.

## Nguồn đã tham khảo qua MCP Firecrawl

Truy xuất ngày 30/11/2026. “Đã đọc” nghĩa là đã scrape nội dung, không chỉ giữ search snippet. Nguồn bài viết không đồng nghĩa đã xem video đằng sau trang.

| Mã | Tác giả/đơn vị và đường dẫn | Áp dụng / giới hạn |
|---|---|---|
| R01 | [Glenn Fiedler — Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/) | Đã đọc; fixed step, headroom và tránh catch-up vô hạn; A1/A2 |
| R02 | [Glenn Fiedler — Snapshot Interpolation](https://gafferongames.com/post/snapshot_interpolation/) | Đã đọc; buffer/interpolation, không yêu cầu lockstep cross-platform; A1/B1 |
| R03 | [Dimforge — Rapier rigid bodies](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/) | Đã đọc; kinematic/dynamic, CCD; đối chiếu API đang cài khi code; A2 |
| R04 | [Dimforge — Character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) | Đã đọc; ray/shape casting và giới hạn kinematic; A2/B1 |
| R05 | [Sarah Tariq, NVIDIA — Fur using Shells and Fins (PDF)](https://developer.download.nvidia.com/SDK/10/direct3d/Source/Fur/doc/FurShellsAndFins.pdf) | Đã đọc; nguyên lý shell và silhouette/overdraw; nguồn DirectX 2007, không khẳng định 3–5 shell đủ trên mobile |
| R06 | [Three.js — Optimizing Lots of Objects](https://threejs.org/manual/en/optimize-lots-of-objects.html) | Đã đọc; giảm số đối tượng/draw submissions; B1/map |
| R07 | [Three.js r170 Material source](https://raw.githubusercontent.com/mrdoob/three.js/r170/src/materials/Material.js) | Đã đọc; hook và cache key đúng phiên bản; B2 |
| R08 | [Three.js r170 WebGLRenderer](https://raw.githubusercontent.com/mrdoob/three.js/r170/src/renderers/WebGLRenderer.js), [dispose guide](https://threejs.org/manual/en/how-to-dispose-of-objects.html) | Đã đọc; render target/pixel readback và tài nguyên GPU; B2/B3 |
| R09 | [Robert Nystrom — State](https://gameprogrammingpatterns.com/state.html) | Đã đọc; tổ chức vòng đời mode; A0/A1 |
| R10 | [Robert Nystrom — Event Queue](https://gameprogrammingpatterns.com/event-queue.html) | Đã đọc; tách producer/consumer và thời điểm xử lý; A0/A2; không bắt buộc queue mới |
| R11 | [Recreate Games — Official media](https://partyanimals.com/media), ảnh [6](https://partyanimals.com/media/screenshots/thumbnails/media-image-small-6.jpg), [9](https://partyanimals.com/media/screenshots/thumbnails/media-image-small-9.jpg), [11](https://partyanimals.com/media/screenshots/thumbnails/media-image-small-11.jpg) | Đã scrape và xem trực tiếp ảnh; tham khảo plush/silhouette/objective, không phải bằng chứng mười màn menu của spec |
| R12 | [Kenney — UI Pack](https://kenney.nl/assets/ui-pack) | Đã đọc; ngôn ngữ panel/button asset; dùng file sẵn trong repo, không tải thêm pack |
| R13 | [Vietnam Tourism — Ha Long](https://vietnam.travel/place-to-go/red-river-delta/ha-long/) | Đã đọc và xem hero image; cơ sở karst/nước/khung cảnh |
| R14 | [TA Landscape Architecture — The Golden Bridge](https://archello.com/project/the-golden-bridge) | Bài dự án do kiến trúc sư cung cấp đã đọc; ảnh trực tiếp 403, chưa xem ảnh |
| R15 | [UNESCO — Hoi An Ancient Town](https://whc.unesco.org/en/list/948/) | Đã đọc; gỗ, mái ngói, market/quay và cấu trúc phố; không khẳng định nội thất arena thật |
| R16 | [Vietnam Tourism — Ho Chi Minh City](https://vietnam.travel/place-to-go/southeastern-vietnam/ho-chi-minh-city/) | Đã đọc; địa danh Bến Thành và ngữ cảnh đô thị; không có mặt cắt nhà lồng 16m |
| R17 | [Vietnam Tourism — Can Tho: A glimpse of river and garden](https://vietnam.travel/things-to-do/can-tho-glimpse-river-and-garden/) | Đã đọc; chợ Cái Răng/ghe hàng; layout platform do game thiết kế |
| R18 | [Sun World — Fansipan](https://sunworld.vn/en/fansipan) | Đã đọc trang operator; ngữ cảnh đỉnh núi/cáp treo, không có bản vẽ nhà ga |
| R19 | [Vietnam Tourism — Hue](https://vietnam.travel/place-to-go/north-central-coast/hue/) | Đã đọc; cung đình/cổng/sân/trục cảnh quan; tham khảo nhận diện |
| R20 | [VietnamTourism.com — Main train stations](https://www.vietnamtourism.com/en/vietnam-s-main-train-stations-hanoi-saigon-da-nang-and-hue) | Đã đọc nguồn du lịch bổ trợ, không coi là hồ sơ thiết kế từ đơn vị đường sắt |
| R21 | [Visit Vietnam — Ben Tre coconut candy](https://visitvietnams.com/en/experiences/a-sweet-journey-through-ben-tre-with-coconut-candy) | Đã đọc nguồn giới thiệu nghề; không coi là bản vẽ nhà xưởng |
| R22 | [VietNamNet — The secret base of Hanoi Submarine](https://vietnamnet.vn/en/the-secret-base-of-hanoi-submarine-E92770.html) | Đã truy xuất bài báo/ảnh công khai, nguồn bối cảnh; không dùng cho thông số kỹ thuật physics |
| R23 | [VietNamNet — Vietnam returns to My Dinh](https://vietnamnet.vn/en/vietnam-returns-to-my-dinh-for-asean-cup-title-defense-2522853.html) | Đã truy xuất, chỉ xác nhận bối cảnh sân vận động; nhà thi đấu kín trong spec là stylized |
| R24 | [Atkins — Landmark 81 case study (PDF)](https://www.atkinsrealis.com/~/media/Files/A/atkinsrealis/download-centre/en/case-study/landmark-case-study.pdf) | Đã đọc tài liệu từ nhóm thiết kế, có Ian Milne Senior Design Director; nguồn scheme design, không coi là as-built |
| R25 | [Flashbulb Games — Rubber Bandits, official Steam listing](https://store.steampowered.com/app/1206610/Rubber_Bandits/) | Đã đọc phần publisher About This Game: heist, loot, physics combat; giữ công thức/số người của spec dự án |

Đã khảo sát GDC Vault “Talking to the Player” nhưng chỉ nhận trang giới thiệu, chưa xem talk; **không dùng làm bằng chứng chuyên môn cho quyết định cụ thể**. Hai URL Hoi An cũ và một trang làng kẹo trên tourism trả 404 đã được thay bằng R15/R21. Search social/wiki/aggregator không dùng làm nguồn kỹ thuật. Những phần chưa có ảnh/bản vẽ chuyên biệt được ghi rõ, không bịa rằng đã nghiên cứu kiến trúc thật.

## Rủi ro và điều kiện hoàn tất plan

| Rủi ro | Cách xử lý trong A/B |
|---|---|
| A/B chạy trên baseline khác nhau hoặc ghi đè người khác | A0.1/B0.1 ghi manifest, owner file và handoff H0 trước sửa code |
| Contract thiếu fog/alive/gate timer khiến B phải đoán luật | A0.2 fixture đủ trước B1/B4; A sở hữu mọi thay đổi contract |
| 12 map nghệ thuật che lỗi gameplay | Một map hazard + một map ball + thuyền là spike sớm; greybox đạt trước asset polish |
| Geometry gộp làm break-floor/camera/collider sai | Tách static/decor/dynamic; kiểm tra collider overlay và support queries |
| Fur phá shader hoặc FPS tám thú | B0.2 spike trước; B2 quality gates, memory test và đo thiết bị thật |
| Không đạt <200 bytes khi nhiều mechanic cùng có ball/mover | A0 định cap count và layout bit; A2 worst-case encode test; không suy diễn từ byte trung bình |
| Hai map TS thiếu luật, ties/rapid-loot chưa đủ định nghĩa | Ghi quyết định đề xuất ở A0; chỉ khóa các task phụ thuộc, phần nghiên cứu/UI fixture khác vẫn làm được |
| Mất live features khi Match/menu thay đổi lớn | Adapter nhỏ, regression có skin/VFX/stream/custom/reward; không viết lại toàn bộ Match |

Plan hoàn tất khi người dùng review được hai phần A/B, contract/đề xuất rõ, mọi task có phụ thuộc và phép kiểm tra. **Triển khai hoàn tất** chỉ khi H0–H5 có chứng cứ; toàn bộ checkbox thực thi hiện để trống. Không gộp V2 (ghost throwables, ruleset sliders, 16 người, voxel destruction, lái tàu, weather variants, video hover preview, editor palette) vào V1.
