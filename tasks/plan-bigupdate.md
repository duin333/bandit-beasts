# Plan Big Update V1 — 4 chế độ, 12 map Việt Nam, thú bông và Kenney UI

Cập nhật **01/12/2026 (Asia/Saigon)**. A0–A3, C1–C5, D1–D7 (gồm tái thiết 6 map Wave 1 bằng Blender 5.3 + Polyfork và hệ thống sóng Gerstner / thuyền tự hành / âm thanh procedural học từ Tidewright) đã hoàn tất và có bằng chứng kiểm thử. Tài liệu khóa chuẩn kỹ thuật áp dụng chung cho A3 và A4.

Nguồn yêu cầu: [capability-map](../spec/capability-map.md), [core-modes](../spec/SPEC-core-modes.md), [arena-mechanics](../spec/SPEC-arena-mechanics.md), [vietnam-maps](../spec/SPEC-vietnam-maps.md), [fluffy-beasts](../spec/SPEC-fluffy-beasts.md), [mode-map-ui](../spec/SPEC-mode-map-ui.md).

Checklist thực thi: [todo-bigupdate.md](todo-bigupdate.md). Đây là kế hoạch mới được người dùng chọn lưu riêng; không thay thế kế hoạch đang chạy trong `plan.md` / `todo.md`. A và B tiếp tục là hai đầu mối hiện có. C và D là hai nhánh công việc mới có đầu ra và checkpoint riêng. C chia phần trạng thái server cho A, phần rig và animation cho B. B sở hữu D. Lượt này cập nhật kế hoạch.

## Kết quả cần đạt

Dùng physics/combat hiện có làm baseline, cải tiến có đo lường qua C, chuyển luật thắng khỏi vòng lặp chở rương sang bốn mode, thay toàn bộ danh mục map chính thức bằng 12 map Việt Nam. Tất cả mode có đúng sáu map. Giao diện và thumbnail phải phản ánh dữ liệu thật; thú có lông theo mức chất lượng; giữ Shop, Inventory, Market, skin, ba slot VFX, Streamer Studio/OBS và năm ngôn ngữ.

**Cách đọc bằng chứng:** số luật chơi, kích thước, thời lượng và shell count bắt buộc đến từ spec. Các mã `Rxx` là tài liệu đã truy xuất qua **MCP Firecrawl trước khi viết plan**. “Đề xuất” là lựa chọn áp dụng cho dự án sau khi tham khảo nguồn, không phải kết luận tác giả nguồn đã kiểm chứng cho Bandit Beasts. Không lấy lời quảng cáo game khác làm chứng cứ cho FPS, netcode hoặc shader của dự án này.

## Baseline lúc lập kế hoạch ban đầu

- Node đang cài `24.13.0`, Three.js `0.170.0`, Rapier `0.21.0`. Không nâng dependency trong phạm vi này. Tài liệu Three.js mới được đối chiếu thêm source tag `r170` [R07–R08].
- `Match` đã dùng Rapier, fixed tick 60 Hz, gửi snapshot 20 Hz; tái sử dụng. `mapkit.ts` / `maps/index.ts` hiện có 11 map cũ, chưa có bốn mode theo spec.
- `pfSolid` đã đo bounds thật nhưng chỉ nhận góc quay bội π/2. Cầu cong/tàu/thuyền không được ép một AABB bao toàn bộ làm chặn đường; dùng nhiều collider đơn giản theo bề mặt đi được, tách landmark trang trí khỏi collider gameplay.
- `skin-shader.ts` đã nối `onBeforeCompile` và `customProgramCacheKey` với tiền tố `bb-skin-v3`. Fur phải ghép vào chuỗi này; không ghi đè hook. `thumbs.ts` đã có renderer/cache; script đo bounds, render thumbnail, GPU benchmark và audit UI đã tồn tại.
- `custom.ts` tạo ID `custom_*` bằng cast `MapId`. Việc đổi union map không được loại mất custom map. Gói C2S/S2C, codec map index, replay, map vote, default room đều phải kiểm kê.
- Working tree có rất nhiều thay đổi chưa commit, gồm cả asset bị xóa. Trước build phải ghi baseline và phân biệt lỗi có sẵn; không reset, checkout, stash hàng loạt, dọn asset hay ghi đè phần việc khác.
- Runner thực tế: `npm test` chạy `node test/run-all.mjs` từ workspace server, từng test qua `--import tsx`. Dùng runner này, không lấy cách chạy `.mjs` với `--test` trong một số spec làm chuẩn duy nhất. Chưa chạy test/build trong phiên lập kế hoạch.

## Phân công A, B, C và D

| Chủ sở hữu | Khu vực | Bàn giao |
|---|---|---|
| **A — gameplay, physics, dữ liệu map** | `packages/shared`, server modes/mechanics/rooms/bots, 12 định nghĩa map, Polyfork và bounds | Contract, fixture, mode engines, map definitions, asset manifest và snapshot thật |
| **B — rendering, preview, menu/HUD** | web engine/UI/styles/i18n, fur, lineup, camera, thumbnail generator | Renderer theo snapshot, menu đầy đủ, PNG/manifest, gallery và đo GPU |
| **C — animation vật lý và choáng** | A sở hữu trạng thái gameplay và giao thức. B sở hữu rig, clip, solver hiển thị và phục hồi pose | Trace tái hiện lỗi, rig gốc, prototype, test và clip đối chiếu |
| **D — shader và chất lượng đồ họa** | B sở hữu shader, preset, weather presentation và hồ sơ GPU | Pipeline Three.js, bốn preset, screenshot/clip cùng camera và báo cáo frametime |

**Quy tắc tránh đụng file:** A là người ghi duy nhất vào `protocol.ts`, `codec.ts`, `mapkit.ts`, `modes.ts`, `mechanics.ts`, `polyfork-bounds.ts`, map registry và server `match.ts`/`index.ts`. B gửi yêu cầu schema cho A, không tự vá các file đó. B là người ghi duy nhất vào `scene.ts`, `scene-kit.ts`, `assets.ts`, `thumbs.ts`, `main.ts`, `ui.ts`, `net.ts`, `predict.ts`, CSS/i18n và script preview. A mô tả thay đổi prediction cho B qua fixture. A sở hữu GLB/bounds; B sở hữu ảnh PNG sinh ra. Mọi thay đổi runner test do A tích hợp một lần. Chỉ chủ sở hữu sửa checklist của task mình, tránh hai phiên cùng ghi nguyên file.

**Không tách hai nhánh từ working tree bẩn rồi tưởng đã có cùng baseline.** Trước triển khai, lập manifest phần việc đang có và thống nhất snapshot code chứa thay đổi cần kế thừa; sau đó mới dùng nhánh `bb/bigupdate-a` và `bb/bigupdate-b` nếu làm trên hai checkout. Không cần commit/push trong phiên lập plan.

```mermaid
flowchart LR
  A0[A0: contract + fixture] --> A1[A1: protocol + vòng đời mode]
  A0 --> B0[B0: UI từ fixture + fur spike]
  A1 --> A2[A2: mechanics + bots]
  A2 --> A3[A3: 6 map wave 1]
  A3 --> A3R[A3 bổ sung: địa hình và nhận diện]
  A3R --> A4[A4: 6 map wave 2]
  A2 --> C0[C: phân tích choáng và prototype ragdoll]
  B0 --> D0[D: baseline và prototype shader]
  A3R --> QA
  C0 --> QA[Đo tích hợp tám thú và hiệu ứng]
  D0 --> QA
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

Wave 1 đã có 21 GLB với [manifest Polyfork](../docs/reviews/bigupdate/wave1-assets.json). Giữ quy trình tra Polyfork MCP cho prop phù hợp và lập manifest kit/asset/variant/path/bounds. Dùng Blender để tự dựng landmark hoặc mặt sàn khi cần hình dáng riêng. Đối chiếu nhận diện từ góc chơi trước khi sản xuất art cuối.

### A3/A4 — Bổ sung kích thước, địa hình và mục tiêu theo mode

**Diện tích chơi.** Đo diện tích walkable nối liền trên mặt chiếu XZ theo pha của map, loại phần nước sâu, vực, roof trang trí và phần không thể tiếp cận. Với Wave 1 dùng H3 hiện tại làm baseline. Với Wave 2 đo greybox trước, rồi thử nới các đoạn chật. Mục tiêu thử ban đầu là thêm khoảng **15–30% diện tích chơi** ở các map thiếu chỗ né nhau. Cam Ranh thử sàn chính từ **36×12 m lên khoảng 39×13 m**. Hội An thử sân **37×24 m lên khoảng 40×26 m** và bổ sung lối ngang nối phố với bến. Đây là kích thước prototype. Chốt bằng thời gian đi từ spawn tới giao tranh hoặc mục tiêu và thời gian thoát hazard với tám người/bot, kể cả thú chậm và người đang ôm rương. Mỗi lối thoát phải tới nơi trước khi hết warning. Giữ ngưỡng lane, center và ceiling của spec.

**Địa hình Blender.** Làm prototype một tuyến ngoài trời ở Hạ Long và một tuyến sát bến ở Hội An, sau đó khóa quy ước cho Wave 2. Giữ file Blender, mesh hiển thị GLB và mesh collision đơn giản cùng origin, mét, trục và version. Sườn liền mạch có thể dùng heightfield. Cầu có tầng chồng, hang và mái cần mesh tĩnh đơn giản hoặc compound primitives. Sàn di động dùng collider kinematic riêng. Export kèm marker spawn, goal, gate, bậc, cạnh vực, vùng vật liệu và cảnh warning. Một gói terrain dùng chung cho server support/raycast, client prediction, bot và camera. Lát sàn hơi nghiêng, dốc đá, bậc bờ sông và sàn gỗ cao thấp là lựa chọn thiết kế. Kiểm tra trượt, đặt chân, projectile, đồ rơi, rìa mesh và đường nối bằng Rapier thật. Chốt ngưỡng dốc và sai lệch cao độ từ prototype bằng loài nhanh/chậm và trạng thái mang rương. [R26–R28]

| Map | Hình dáng cần đọc được từ camera gameplay | Thay đổi đường đi hoặc mặt sàn cần thử |
|---|---|---|
| Cam Ranh | Vịnh có sườn núi, thân tàu ngầm Kilo liền khối, tháp chỉ huy, hải đăng & cần cẩu cảng [R22] | Bo mũi và đuôi phẳng đỉnh (`y=-0.05`), giữ hai dốc thoát nước dẫn lên tháp (`safeY=2.4`, `peakY=1.32`); tàu tuần tra tự hành né thân tàu |
| Hạ Long | Karst đá vôi nhiều lớp, thuyền buồm đỏ & tàu cá Polyfork trên sóng Gerstner [R13] | Bãi đá ba cao độ, lối cầu gãy và mép đá vòng sang đảo khác; thuyền bối cảnh tự hành né đảo/karst và định kỳ lướt ngang đảo |
| Cầu Vàng | Dải cầu vàng uốn lượn 88m đồng bộ sàn gỗ, 2 bàn tay đá ôm vừa khít (lòng bàn tay, 4 ngón ngoài vực, ngón cái bên cẳng tay hướng núi), 5 trụ thép xanh & rừng núi Bà Nà nhiều lớp [R14] | Mặt cầu cong liên tục (`z=5.2-x²/105`), hai đầu mở vai né gió, 2 tay đặt cách nhau 33m tiếp tuyến đường cong |
| Fansipan | Đỉnh núi ngoài trời (không lồng kính), sân đá granite có lan can, tầng nhà ga kính bên dưới, chóp inox 3.143m, cờ Tổ quốc ngôi sao 5 cánh chuẩn, chùa & tháp chuông Polyfork, trụ cáp treo Polyfork (`lift-pylon-4e4385`) + biển mây trắng [R18] | Sân quan sát ngoài trời + bậc đá lên đài ngắm; dây cáp đôi đi xuyên ròng rọc ở `y=5.20m` khớp khít móc cabin |
| Cái Răng | Ghe bầu cây bẹo, ghe gỗ & nhà sàn/nhà gỗ Polyfork (`minka-farmhouse`) trên bờ sông uốn lượn [R17] | Lối bến qua cụm sà lan nổi; thuyền bối cảnh tự hành trong hành lang sông, né sà lan/bờ và định kỳ ghé sát chợ |
| Hội An | Phố cổ tường vàng đèn lồng bao quanh 4 mặt, Chùa Cầu, hoa đăng và thuyền sông Thu Bồn [R15] | Tách phố chính và ngõ xuống bến, hai bến thoát hợp lệ khi lũ (`tide_submerge`), thuyền gỗ tự hành dọc kênh |
| Bến Thành | Khối cổng tháp đồng hồ và nhịp mái/sạp của nhà lồng [R16] | Mở ba trục sạp, bậc ở ngoại vi, mục tiêu thấy từ hành lang trung tâm; áp chuẩn grounding `bbox.min.y` & âm thanh chợ/đô thị procedural |
| Ga Hà Nội | Biển tên ga, nhịp mái sân ga, đường ray và sân đón [R20] | Đường giữa sân ga và lối sang ray có bậc thoải, tầm nhìn tàu sớm; dùng Polyfork cho kiến trúc/đạo cụ + Blender cho mặt tiền ga |
| Mỹ Đình | Nhịp khán đài và ngữ cảnh sân thể thao Mỹ Đình [R23] | Mặt sân bóng sạch, mở vành chạy ở ngoại vi, xuống cao độ sân bằng dốc; chân trời đô thị thấp không bít bầu trời |
| Huế | Trục cổng–sân–điện, mái cung đình và bậc đá [R19] | Bậc rộng giữa sân, hai lối đi ngang đến mục tiêu và gate; kết hợp kiến trúc Á Đông Polyfork + Ngọ Môn Blender |
| Bến Tre | Dừa và quy trình nấu, cắt, gói kẹo thể hiện qua bố cục xưởng [R21] | Ramp giữa hai cao độ và lối quanh băng chuyền, test đường mang candy cả hai chiều; nối âm thanh nền sông nước miền Tây |
| Landmark 81 | Khối giật cấp, sảnh kính và skyline Sài Gòn [R24] | Mở lối vòng cạnh kính vỡ, giữ đường tiếp cận elevator và gate sau khi mất panel; hậu cảnh sông Sài Gòn có thuyền tự hành & mây/gió tầng cao |

**Chuẩn kỹ thuật khóa cho A3 & A4 (Blender + Polyfork + Môi trường):**
1. **Quy tắc căn cao độ `bbox.min.y`:** `scene.ts` luôn đặt đáy `bbox.min.y` của prop tại `p[1]`. Mọi GLB Blender có phần chân/cọc/thung lũng đi xuống âm (`min_y < 0`) bắt buộc in `min_y` khi export và đặt `p[1] = targetY + min_y * scale` để tuyệt đối không lơ lửng hay cắt sàn.
2. **Ưu tiên Polyfork cho kiến trúc/phương tiện/cây cối, Blender `bmesh` cho landmark đặc thù:** Dùng Polyfork MCP (`polyfork-bounds.ts`, hiện 199 assets) cho trụ cáp treo, chùa, tháp chuông, nhà gỗ, thuyền cá, dừa, hải đăng; dùng `scripts/build-wave1-terrain.py` (smooth-shaded `bmesh`) cho landmark không có sẵn (đôi tay Cầu Vàng, tàu ngầm Kilo, chóp 3.143m & cờ sao 5 cánh, biển mây/dãy núi).
3. **Chân trời tự nhiên & gộp lưới:** Đường chân trời hậu cảnh luôn giữ thấp hơn đỉnh khung hình để lộ bầu trời; mọi đạo cụ tĩnh gộp qua `mergeStatic`, riêng từng phương tiện di động (`boats.ts`) gộp lưới nội bộ trước khi gắn vào pivot động để kiểm soát draw calls.
4. **Áp dụng đồng bộ cho Wave 2 (A4.0–A4.6):** Trước khi mở art Wave 2, mỗi map A4 phải khai báo bảng vật cản (nếu có nước/phương tiện động), cấu hình khí hậu (`environmentWeather`), và ánh xạ âm thanh/nhạc nền phù hợp trong `soundscape.ts`.

Mỗi map có bảng ảnh tham khảo đã đọc, tác giả/URL và dấu hiệu nhận diện dự định dùng. Bến Thành, Ga Hà Nội và Mỹ Đình cần thêm ảnh cận chính diện/góc chéo từ cơ quan quản lý hoặc tác giả công trình trước art cuối vì nguồn hiện có chủ yếu xác nhận bối cảnh. B nhận ảnh từ góc chơi cố định và overview của cả hai wave. Nghiệm thu theo vòng review chọn đúng địa danh trong 12 lựa chọn khi ẩn tên, thấy ít nhất hai dấu hiệu từ góc chơi và đọc được hazard ở Low lẫn High. Ngưỡng review đề xuất là ít nhất 2/3 người chọn đúng trên từng map.

**Két và mục tiêu.** LS/CL bỏ hình két và vòng bán trong HUD/cảnh. Dùng marker spawn khi cần định hướng hoặc landmark nhỏ phù hợp bối cảnh, ví dụ phao Cam Ranh hay đèn bến Cái Răng. TS hiện goal/thùng nộp/cổng bóng theo objective từng map. HR hiện điểm lấy rương và dấu bến thoát đang mở. Hội An khi đổi giữa LS/CL/HR phải đổi đúng marker và chỉ dẫn dù cùng một map. A rà riêng các consumer của `vaults` trong spawn, bot, loot, room rematch và gameplay cũ. B chọn mesh, HUD, i18n và thumbnail theo mode. Legacy/custom còn luật bán rương tiếp tục sử dụng marker tương ứng với luật chơi của chúng. Kiểm tra spectator, replay và reconnect nhận đúng objective.

**Bàn giao.** H3 đã đạt cho bản Wave 1 đầu tiên. Mở **H3 bổ sung** cho bản chỉnh địa hình, landmark, preset nhìn và marker. Khóa schema terrain và mục tiêu trước khi A4 dựng hàng loạt. H4 kiểm tra lại cả 12 map theo ma trận, cùng các bài test cũ của A. C/D có thể nghiên cứu song song trên fixture. B chỉ tích hợp từng thay đổi vào scene khi slice tương ứng đã qua review riêng.

Wave 1 dùng registry phát triển; không phát hành một phần vì TS/HR chưa đủ sáu map. Chỉ chuyển registry chính thức sau khi 12/12 map + B preview/UI tương ứng đạt. Retire 11 legacy ID khỏi official registry/vote/menu, cập nhật default/test/replay adapter; giữ custom editor. Không xóa GLB cũ khi chưa kiểm tra tham chiếu bên ngoài và quyền xóa theo spec.

### Checkpoint phần A

- **H0:** baseline + contract + quyết định còn thiếu được ghi rõ, fixture dùng được; A/B có thể bắt đầu song song.
- **H1:** bốn engine + JSON/binary + room validation chạy được, test phase/tie/reset/reconnect đạt; TS objective giả lập qua event, không cần map hoàn thiện.
- **H2:** bảy primitive + bot/prediction integration đạt; bàn giao fixture và map thử riêng, không thêm map thứ 13 vào official registry.
- **H3:** sáu map wave 1 chơi được LS/CL và Hội An Heist; ảnh trước/sau warning, collider và đường bot được B kiểm tra.
- **H3 bổ sung:** sáu map đã mở rộng tại các điểm nghẽn, có landmark đọc được, terrain/collider khớp và marker theo mode. B duyệt trận thử và ảnh mới.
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

### B4 — Menu shell, kiến trúc layout clean và luồng vào trận 5 bước

**Nguyên tắc thiết kế UI (chỉ học kiến trúc layout gọn/trực quan, KHÔNG copy visual style vàng):**
- Giữ nguyên bộ **GUI + HUD + Icons riêng của Bandit Beasts**; tuyệt đối không dồn nhiều thanh/nút trùng lặp như màn Home cũ.
- Mỗi màn hình/modal chỉ **focus đúng 1 mục đích chính**, khoảng thở rộng, trực quan bằng thẻ hình ảnh.
- **Dọn gọn Home & gom cụm điều hướng:**
  - Xóa toàn bộ pill/nút bị lặp (không lặp avatar/xu ở góc trên trái khi đã có trên bottom bar; không để nút `Đổi thú`, `Nhận SOL devnet`, mã ví nổi lơ lửng ngay trên bottom bar; không dồn 7 nút dài ở góc trên phải).
  - **Ngôn ngữ (`vi/en/zh/ja/ko`)** và **Hướng dẫn (`Guide`)** gộp hẳn vào trong **Cài đặt (`Settings`)**.
  - **Gộp các hub liên quan:** **Cửa hàng + Chợ Solana** gom chung thành 1 hub (các tab con bên trong; riêng **tab Hiệu ứng & tab Khung** giữ cách hiển thị hiệu ứng/khung trực quan như bản cũ, không dùng ảnh chú gấu tĩnh giống nhau); **Hồ sơ (`Profile`) + Thử thách/Thành tựu (`Achievements/Challenges`) + Album** gom thành 1 modal 3 tab mở từ avatar trên bottom bar; **Kho đồ / Đổi thú (`Locker`)** là sân khấu 3D trung tâm riêng gọn gàng.
- **Luồng vào trận 5 bước tuần tự (mỗi step chỉ làm đúng 1 việc):**
  1. **Step 1 — Chọn chế độ (`Select Mode`):** Modal trung tâm gọn, chỉ hiện 4 card chế độ (`Last Stand`, `Team Score`, `Heist Rush`, `Chaos Lab`).
  2. **Step 2 — Tạo phòng / Cài đặt phòng (`Room Setup & Lobby`):** Tập trung toàn bộ setting phòng tại đây (format đội, công khai/riêng tư, mật khẩu, mời/slot, cài đặt luật phòng).
  3. **Step 3 — Chọn thú (`Beast Lineup` — đếm ngược 90s):** Toàn màn hình sân khấu 3D chọn thú & skin; hết **90s** hoặc khi tất cả người chơi chọn/Ready xong thì tự chuyển bước ngay.
  4. **Step 4 — Vote bản đồ (`Map Vote` — đếm ngược 40s):** Màn hình riêng hiện grid thẻ ảnh các map hợp lệ của chế độ đã chọn để người chơi **vote bản đồ** trong **40s** (bản đồ là **vote**, không phải checkbox pick đơn thuần).
  5. **Step 5 — Vào chơi (`In-Match`):** Vào thẳng trận với map thắng vote.

| Slice | Hành vi nghiệm thu |
|---|---|
| Persistent bottom bar & Clean Home | Duy nhất 1 bottom bar trên Home/modal/locker/shop (`Cửa hàng`, `Xu`, `SOL`, `Chìa khóa` bên trái; `Avatar/Tên/XP`, âm thanh, mic, bạn bè bên phải); Home sạch, không lặp nút, Ngôn ngữ & Hướng dẫn nằm trong Cài đặt |
| Step 1 → Step 2 (Mode & Room Setup) | Play mở modal chọn 4 mode card gọn → tạo/tìm phòng có toàn bộ setting phòng tập trung tại 1 chỗ; không nhồi checkbox pick map vào bước này |
| Step 3 (Lineup 90s) | Sân khấu 3D chọn thú/skin cho tối đa 8 người, đếm ngược **90s** theo server, tất cả chọn xong tự chuyển sang Vote map |
| Step 4 (Map Vote 40s) | Grid thẻ ảnh map trực quan thuộc chế độ đã chọn, mọi người chơi **vote bản đồ** trong **40s** (đủ lượt hoặc hết giờ → vào trận) |
| Profile / Achievements / Album | Modal 3 tab gom Hồ sơ + Thử thách/Thành tựu + Album, mở trực tiếp từ avatar trên bottom bar |
| Locker (Kho đồ & Đổi thú) | Thú đứng chính giữa sân khấu 3D, info & nút đổi skin/Favorite/Pin bên phải, carousel avatar tròn phía dưới, giữ đủ 3 slot VFX |
| Shop + Market Hub | Gộp Cửa hàng & Chợ Solana vào 1 hub gọn (Featured / Skins / Effects / Emotes / Frames / Market), hero+grid bên trái, preview 3D bên phải; **tab Hiệu ứng & tab Khung hiển thị trực quan như bản cũ** |
| HUD/telegraph | LS sao/alive/fog; TS score/target/overtime; HR R1/3 + loot/gate timer; CL standings/eliminated/mutators; chỉ đọc snapshot; OBS/Minimap không chồng nút |
| Five-language + input | `vi/en/zh/ja/ko` chỉnh trong Cài đặt; tooltip/focus/keyboard/touch, text dài không tràn ở 1280×720 và 844×390 landscape |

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

## Phần C — Di chuyển, animation vật lý và trạng thái choáng

**Từ nghiên cứu đến prototype.** Nhà sáng lập Recreate Games Zixiong Luo mô tả cách tác giả dùng quan sát hành vi động vật để tạo biểu cảm và chuyển động riêng. Đây là bằng chứng về phương pháp thiết kế nhân vật. Tài liệu tìm được từ studio chưa công bố solver, cấu trúc rig, animation graph hay tham số choáng. Tomas Sakalauskas xác nhận animation thủ tục trong Human: Fall Flat qua buổi chơi và phỏng vấn. SIMBICON công bố cách điều khiển góc khớp theo pose mục tiêu bằng PD và chuyển trạng thái theo tiếp xúc. Ba nguồn đủ để thử một bộ chuyển động gốc cho Bandit Beasts với dáng đi lảo đảo, phản lực có hướng và đứng dậy theo tư thế ngã. Chúng không xác định được implementation nội bộ của hai game. [R29–R32]

**C1 — Tái hiện và phân loại.** Ghi cùng tick server và frame client cho hit, knockback, vào choáng, lý do kết thúc, respawn/round reset, render blend và nguồn pose. Trong code hiện tại, `Match` hạ deadline ngay khi skill heal giải choáng, đặt lại state khi spawn/hết hạn và ghi deadline khi áp choáng. Hàm áp choáng hiện có guard cho người đang choáng hoặc đang miễn choáng. Vì vậy cần trace đường ghi trạng thái khác nếu ca lỗi liên quan nhiều hit. Phía client, `scene.ts` bỏ nhánh ragdoll khi `v.model` là model glTF. `ragdoll.ts` có thể đánh dấu ending vì vượt ngưỡng khoảng cách hoặc tốc độ, độc lập với thời hạn gameplay. Đây là điểm để đặt trace, chưa phải kết luận về ca lỗi người dùng. Phân biệt giải choáng có chủ đích, lỗi server bị rút deadline và lỗi hình ảnh khi server vẫn khóa điều khiển. Lặp trên model glTF và thú ghép khối, ở Low và High.

**C2 — Vòng đời choáng.** Server giữ hạn và lý do kết thúc theo luật. Một đòn choáng ngắn xảy ra trong lúc đang choáng chỉ được rút hạn nếu luật mô tả rõ một hành vi giải choáng. Heal, immunity, ring-out, respawn, reset và hủy round có case riêng. Client dựng phase impact → stagger/fall → down → get-up. Trường hợp visual solver vượt ngưỡng phải chuyển sang pose dự phòng và tiếp tục thể hiện choáng. Dùng snapshot hiện có nếu tái hiện đủ. Chỉ bổ sung deadline theo tick hoặc ID sự kiện nếu test cho thấy cần, kiểm tra cả JSON/binary, reconnect, replay và input/prediction.

**C3–C5 — Rig và lựa chọn thuật toán.** Dùng hai loài đại diện có tỷ lệ khác nhau. So sánh clip gốc + IK chân đơn giản + lực quán tính đầu/thân với active ragdoll thụ động dần khi trúng đòn. Giữ gameplay capsule authoritative trong prototype chính. Thử target khớp có giới hạn, damping và lực/torque có trần theo mass, giảm drive khi ngã, hòa pose theo tiếp xúc sàn và hướng mặt khi đứng dậy. Chọn hướng có phản lực đọc rõ, ít trượt chân và giữ ngân sách tám thú. Thử multibody điều khiển cả di chuyển ở sandbox offline nếu có lý do từ dữ liệu prototype, rồi quyết định riêng trước khi chạm netcode. Rig, model, clip và tham số là nội dung gốc. Test đi/chạy/đổi hướng, nhảy/đáp, grab/ném, hit trước/sau/bên, va tường, sàn nghiêng/bậc/ghe, knockback nối tiếp và đứng dậy ngửa/sấp. Thử 30/60/120 FPS, mạng bất lợi, spectate, replay, tám thú choáng đồng thời và fallback thiết bị thấp. [R27, R31–R32]

**Checkpoint C.** Case người dùng có trace tái hiện hoặc hồ sơ thử với ca gần nhất. Bài server chứng minh thời hạn và lý do kết thúc đúng. Clip đồng góc cho thấy thân và chi phản ứng theo hướng lực, thay pose trong khi nằm và hồi phục liên tục trên hai rig. Test không báo chuyển đứng khi server còn khóa điều khiển. Báo p95 CPU/frame, lệch chân và số lần solver fallback khi có tám thú.

## Phần D — Xây lại shader và thời tiết theo preset

**Nguồn và giới hạn áp dụng.** Bliss của Xonk và BSL của CaptTatsu là tham chiếu về vẻ khác nhau giữa các cảnh, chất lượng ánh sáng, nước, mây và tùy chọn. Code công khai của Bliss dùng nhiều lớp mật độ mây theo mức mưa, lấy mẫu noise nhiều tần số cho mây và normal nước, và thay mật độ sương theo độ cao/thời tiết. Các quan sát này định hướng thử nghiệm độc lập theo từng pass. BSL công bố shadow thời gian thực, volumetric light, AO, bloom và tùy chỉnh mây/nước. Iris tách gbuffer/shadow khỏi composite và có các pass dành riêng cho Minecraft. Bandit Beasts dùng Three.js/WebGL hiện có. Thuật toán triển khai nghiên cứu từ GPU Gems của Mark Finch, mô hình khí quyển của Eric Bruneton và Nubis của Guerrilla. Tự viết GLSL và art direction, ghi nguồn và điều kiện sử dụng cho mọi LUT, noise texture hoặc asset nhập vào. [R33–R39]

| Mức | Nước | Bầu trời, mây và thời tiết | Ánh sáng, vật liệu và hiệu ứng |
|---|---|---|---|
| Low | Một pass, normal nhẹ, phản xạ theo môi trường, màu nước theo map | Sky gradient/cubemap, mây texture, fog theo khoảng cách, mưa nhẹ theo cụm | Bóng đơn giản, vật liệu toon, cue trận đấu đủ tương phản |
| Medium | Sóng sin hoặc Gerstner ít thành phần, Fresnel, foam mép bờ theo depth khi GPU hỗ trợ | Mây 2D nhiều lớp, sương theo độ cao, mưa/tuyết có ngân sách | PCF, wetness theo thời tiết, grading và bloom nhẹ |
| High | Sóng hình học + normal chi tiết, độ sâu/đục, refraction có depth và phản xạ giới hạn có fallback | Sky theo LUT hoặc xấp xỉ Rayleigh/Mie, mây và tán xạ thể tích giảm độ phân giải, có thể bật theo cảnh | Shadow lọc tốt hơn, AO có giới hạn, bloom và tonemap HDR nếu thiết bị hỗ trợ |
| Ultra High | Thử SSR giới hạn bước hoặc reflection pass chọn lọc cùng một phương án fallback môi trường | Raymarch mây có noise nhiều tần số, weather map, temporal reprojection với reset history khi đổi camera, resize hoặc context restore | Shadow mềm, AO, volumetric lighting và hậu kỳ tăng dần theo ngân sách |

**D1–D6.** Chốt baseline WebGL2 theo phần cứng, pass hiện có và ảnh hash/seed cố định. Build lần lượt môi trường + bầu trời, nước, mây/thời tiết, rồi thay hậu kỳ và nâng preset. Dùng depth/color của opaque cho nước ở mức hỗ trợ. Lập thứ tự composite trong cảnh có vật thể trong suốt để tránh mây hoặc fog phủ sai độ sâu. Giữ tương thích hook skin/fur, highlight mechanic và accessibility. Thời tiết hình ảnh có thể phát lại theo seed/clock. Mực nước, ice, gió tác động gameplay, cầu gãy và gate dùng dữ liệu server. Không gắn displacement shader vào collider hay tự đổi gameplay khi đổi preset.

**Tiêu chí nghiệm thu D.** Dựng cảnh Cam Ranh nước và lũ, Hạ Long hoặc Fansipan có mây, Hội An ban đêm và một cảnh mưa/tuyết. So sánh bốn preset với cùng camera, seed, pose và timeline. Chạy tám thú, fur, nước và VFX thật. Theo dõi draw calls, GPU/CPU frame time p50/p95, bộ nhớ render target, shader compile hitch và resize/context loss. Chốt thiết bị và ngân sách sau D1. Mốc thử là Low/Medium p95 ≤33,3 ms trên thiết bị phổ thông được chọn và High p95 ≤16,7 ms trên desktop tham chiếu. Ultra High chỉ chốt khi công bố cấu hình, độ phân giải và số đo. Khi thiếu tính năng GPU, hạ pass có fallback và giữ cue hazard. Test chuyển preset trong trận, reconnect, replay, thermal mode, tắt motion blur/flash và khả năng đọc UI. B chốt D sau khi có terrain mới và phép đo tích hợp C/D.

### D7 — Tích hợp kỹ thuật Tidewright: Sóng Gerstner, Thuyền tự hành, Thời tiết động & Âm thanh Procedural

Học hỏi từ mã nguồn tham khảo cục bộ `tidewright/` (đã đưa vào `.gitignore`, không commit vào repo) và triển khai tối ưu cho ngân sách FPS của Bandit Beasts (Three.js WebGL2):

- **Sóng Gerstner đồng nhất CPU/GPU (`apps/web/src/engine/waves.ts` + `water.ts`):**
  - Tổng 4 thành phần sóng Gerstner dùng chung công thức toán học cho cả vertex shader và CPU (`sampleWave`, `sampleSeaHeight` đảo dịch ngang 2 vòng lặp), chia biên độ theo đặc trưng từng map (`cam_ranh_sub`, `ha_long_bay`, `cai_rang_market`, `hoi_an_lantern`).
  - Tính **Jacobian** giải tích để sinh bọt sóng trắng trên đỉnh sóng dốc, kết hợp **SSS ngọc lục bảo ngược sáng**, **dải lấp lánh trăng/nắng kéo dài**, phản chiếu tia chớp và **vệt nước chữ V (Kelvin wake góc ~19.5°)** + bóng tiếp xúc thân tàu cho tối đa 8 thuyền đang di chuyển ngay trong fragment shader (`0` draw call phát sinh).
- **Thuyền bối cảnh tự hành né vật cản (`apps/web/src/engine/boats.ts` + `scene.ts`):**
  - Tự động trích xuất vùng cấm từ `map.boxes`, `map.movers` và các prop lớn (karst, bờ sông, mũi đất, Chùa Cầu) cộng tách khoảng cách giữa các thuyền.
  - Bắn **3 tia dò phía trước (`0°, ±28°`)** để né đảo/đá/thuyền khác, kết hợp **vật lý đi buồm theo góc gió** (chậm khi ngược gió, nhanh nhất ở *broad reach*) và **nhấp nhô lò xo giảm chấn (heave/pitch/roll)** đồng bộ với `sampleSeaHeight`.
  - Chu kỳ **`roam` ↔ `flyby`**: thuyền đi theo lộ trình ngẫu nhiên trong hành lang nước an toàn và định kỳ bắt buộc chọn điểm **lướt ngang ven đảo** trong khung hình camera để không trôi mất hút. Các sà lan chơi được (`movers`) vẫn giữ server-authoritative trên Rapier.
- **Bầu trời bão, Chớp, Mưa xiên & Hậu kỳ Tranh sơn dầu tùy chọn (`environment.ts`, `fx.ts`, `settings.ts`, `SettingsScreen.ts`):**
  - Bổ sung tầng mây thấp **parallax scud** trôi theo gió, **chớp lóe trong mây** đồng bộ với phản xạ mặt nước và tiếng sấm trễ, **mưa xiên theo vector gió**, và chuyển sắc bình minh hồng đào mượt.
  - Bổ sung bộ lọc hậu kỳ **Tranh sơn dầu (`painterly`: Kuwahara 4-quadrant + vân vải canvas)** dạng tùy chọn **tắt mặc định** trong Settings để bảo toàn độ rõ và FPS khi giao tranh.
- **Âm thanh & Nhạc nền Procedural 100% Web Audio API (`apps/web/src/engine/soundscape.ts` + `audio.ts`):**
  - Không thêm bất kỳ file âm thanh nào: tổng hợp gió (rít theo `wind_gust` / tuyết Fansipan), sóng biển/nước sông, mưa, sấm rền trễ theo tia chớp, tiếng rẽ nước khi thuyền lướt ngang gần camera, và tín hiệu cảnh báo từng cơ chế map (`tide_warn`, `wind_warn`, `ice_freeze`, `bridge_crack`).
  - Nhạc nền 6/8 tự thích ứng chuyển mượt giữa **ngũ cung Việt Nam** (buổi sáng êm), **D Dorian** (bão/đêm/căng thẳng) và **D Major** (bình minh), qua chuỗi `HPF 28Hz → Compressor → Reverb` kèm ducking tự động.
  - Kiểm chứng tự động bằng `apps/server/test/tidewright-systems.test.ts` (mô phỏng 1.200 tick không va chạm + kiểm tra flyby trên cả 4 map nước) và benchmark phần cứng RTX 3050.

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
| R14 | [TA Landscape Architecture — The Golden Bridge](https://archello.com/project/the-golden-bridge) | Bài dự án do kiến trúc sư cung cấp đã đọc; Firecrawl lần cập nhật trả lại URL ảnh kiến trúc; dùng làm bảng tham chiếu khi dựng |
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
| R26 | [Blender 4.5 Manual — glTF 2.0](https://docs.blender.org/manual/en/4.5/addons/import_export/scene_gltf2.html) | Đã đọc phần mesh, GLB, material, trục export và animation |
| R27 | [Rapier — JavaScript colliders](https://rapier.rs/docs/user_guides/javascript/colliders/) | Đã đọc phần shape, triangle mesh và heightfield |
| R28 | [Rapier — Character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) | Đã đọc slope và contact. Áp dụng làm tiêu chí test cho capsule động hiện tại |
| R29 | [GameRes — phỏng vấn Zixiong Luo của Recreate Games](https://www.gameres.com/879532.html) | Đã đọc phần lời nhà sáng lập về thiết kế và chuyển động nhân vật. Nguồn trực tiếp cho ý đồ, không xác định được thuật toán game |
| R30 | [bit-tech — trao đổi trực tiếp với Tomas Sakalauskas](https://bit-tech.net/previews/gaming/human-fall-flat-preview/1/) | Đã đọc lời xác nhận procedural animation và đoạn demo grab/climb |
| R31 | [Yin, Loken và van de Panne — SIMBICON, SIGGRAPH 2007](https://www.cs.ubc.ca/~van/papers/2007-siggraph-simbicon.pdf) | Đã đọc paper về state contact, PD và phản ứng với lực đẩy, dốc và bậc |
| R32 | [Rapier — JavaScript joints](https://rapier.rs/docs/user_guides/javascript/joints/) | Đã đọc bậc tự do, spherical/revolute joint và mục motor |
| R33 | [Xonk — Bliss Shader](https://github.com/X0nk/Bliss-Shader) | Đã đọc repo chính thức và đối chiếu [mây](https://github.com/X0nk/Bliss-Shader/blob/Stable/shaders/lib/volumetricClouds.glsl), [normal nước](https://github.com/X0nk/Bliss-Shader/blob/Stable/shaders/lib/waterBump.glsl), [sương](https://github.com/X0nk/Bliss-Shader/blob/Stable/shaders/lib/overworld_fog.glsl) và [license Stable](https://raw.githubusercontent.com/X0nk/Bliss-Shader/refs/heads/Stable/LICENSE.md). Dùng nguyên lý và hình ảnh để thiết kế shader riêng |
| R34 | [CaptTatsu — BSL Shaders](https://www.curseforge.com/minecraft/shaders/bsl-shaders) | Đã đọc danh sách realtime shadow, volumetric light, AO, bloom, mây và nước |
| R35 | [Mark Finch, Cyan Worlds — GPU Gems, water simulation](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) | Đã đọc cách tách sóng hình học và normal chuyển động |
| R36 | [Eric Bruneton — Precomputed Atmospheric Scattering](https://ebruneton.github.io/precomputed_atmospheric_scattering/) | Đã đọc tài liệu tác giả về LUT và các bước scattering/kiểm chứng |
| R37 | [Guerrilla — Nubis](https://www.guerrilla-games.com/read/nubis-authoring-real-time-volumetric-cloudscapes-with-the-decima-engine) | Đã đọc abstract của nhóm về Perlin–Worley, chuyển cảnh và tích hợp thời tiết. Chi phí GPU trong tài liệu thuộc engine của họ |
| R38 | [Iris shader docs — Program overview](https://shaders.properties/current/reference/programs/overview/) | Đã đọc gbuffer, shadow và composite để xác định ranh giới kỹ thuật khi chuyển ý tưởng sang WebGL |
| R39 | [Three.js — Post Processing](https://threejs.org/manual/en/post-processing.html) | Đã đọc kiến trúc render pass, buffer trung gian và hậu kỳ. Đối chiếu r170 qua R07–R08 khi triển khai |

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
