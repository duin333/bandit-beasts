# Checklist Big Update V1 — A, B, C và D

Plan và catalog nguồn: [plan-bigupdate.md](plan-bigupdate.md). Ngày: 30/11/2026. Các mục đã đánh dấu phản ánh triển khai và kiểm thử cho Big Update.

Mỗi task là một phiên tập trung; nếu vượt khoảng 5 file source/test hoặc hơn một phiên thì tách tiếp trước khi làm. Các đường dẫn NEW là đề xuất tạo khi triển khai, chưa tồn tại. GLB/PNG theo manifest là sản phẩm dữ liệu, vẫn phải thống kê số file/kích thước khi bàn giao. Nguồn `Rxx` nằm trong plan; quy tắc sản phẩm/số liệu lấy từ sáu spec.

**Lệnh dùng chung:** `TC` = `npm run typecheck`; `BUILD` = `npm --workspace=@bb/web run build`; `FOCUS(name)` = `node --import tsx --test apps/server/test/<name>.test.ts`; `SUITE` = `npm test`. Chạy từ root. Test mới phải được tạo rồi đăng ký vào runner. B dùng browser thật khi nghiệm thu UI/WebGL; fixture/screenshot không thay cho trận thật.

## Phần A — Gameplay, server physics và map data

### A0 — Baseline, quyết định và contract

- [x] **A0.1 — Ghi baseline và quyền sở hữu.** Ghi working-tree manifest, version, lệnh chạy và lỗi có sẵn, phân vùng file A/B cùng người đang làm hệ cũ.
  - **Đạt:** không mất thay đổi cũ; baseline test/typecheck/build có log exit code và phân loại fail; thống nhất snapshot kế thừa trước khi tạo hai checkout.
  - **Phụ thuộc:** không. **File:** `docs/reviews/bigupdate/baseline.md` NEW, `tasks/todo-bigupdate.md`. **Cỡ:** S.
  - **Kiểm tra:** đối chiếu `git status --short`; TC + BUILD + SUITE một lần cho baseline (ghi thời gian/giới hạn runner); kiểm kê UI/animal asset bị thiếu, không tự phục hồi file đã xóa. **Nguồn:** hiện trạng repo, quy tắc không ghi đè trong plan.

- [x] **A0.2 — Khóa các quyết định gameplay còn thiếu.** Ghi lựa chọn đã thống nhất về draw/timeout, Chaos ranking, respawn, nhận điểm goal và TS objectives của Bến Thành/Landmark.
  - **Đạt:** có quyết định hoặc mục còn chờ cụ thể; ưu tiên warning ≥2s; không tự đổi reward, số người hay đưa rapid-loot chưa định nghĩa vào engine.
  - **Phụ thuộc:** A0.1. **File:** `docs/reviews/bigupdate/contracts.md` NEW. **Cỡ:** S.
  - **Kiểm tra:** so chéo core/arena/map specs và mục A0 trong plan; chỉ task phụ thuộc quyết định chưa chốt bị chặn. **Nguồn:** R09–R10 + spec.

- [x] **A0.3 — Shared types, fixture và H0.** Tạo contract mode, mechanic, objective event, map fields; fixture đủ bốn mode/bảy primitive, round epoch/timer/alive/ready; thống nhất preview manifest với B.
  - **Đạt:** snapshot có đủ dữ liệu HUD/prediction; phân biệt official/custom IDs; validate discriminated union và fixture compile độc lập, không chứa DOM/server runtime.
  - **Phụ thuộc:** A0.2; phần chưa chốt đánh dấu rõ, không cast `any` để bỏ qua. **File:** `packages/shared/src/modes.ts` NEW, `mechanics.ts` NEW cùng thư mục, `mapkit.ts`, `index.ts`, `apps/server/test/fixtures/vietnam-contracts.ts` NEW. **Cỡ:** M.
  - **Kiểm tra:** TC, kiểm tra fixture phủ FFA8 + 4→3→2 + reconnect hazard; gửi contract revision H0 cho B. **Nguồn:** R01–R04, R09–R10.

### A1 — Giao thức và bốn mode

- [x] **A1.1 — Gói room/snapshot và codec.** Thêm modeState/mechanics, config room và lineup fields; version binary/replay khi cần.
  - **Đạt:** JSON/binary giữ đúng ID/phase/score/bitmask trong precision đã định; client thiếu gameMode mặc định heist; byte index map cũ không biến thành map mới.
  - **Phụ thuộc:** H0. **File:** `packages/shared/src/protocol.ts`, `codec.ts`, `apps/server/test/modes-codec.test.ts` NEW, `apps/server/test/run-all.mjs`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(modes-codec), TC; fixture malformed/version cũ/FFA/multi-mechanic đều có kết quả rõ. **Nguồn:** R02, contract H0.

- [x] **A1.2 — ModeEngine lifecycle adapter.** Tách scoring/respawn/win khỏi luồng CTF cũ qua interface nhỏ.
  - **Đạt:** Match gọi engine tại tick/reset/end đúng một lần; cleanup hủy timer/body/loot của round trước; event có round/source ID không cộng lặp.
  - **Phụ thuộc:** A1.1. **File:** `apps/server/src/game/modes/mode-engine.ts` NEW, `match.ts`, `match-types.ts`, `apps/server/test/modes.test.ts` NEW. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(modes), TC; test round-end lặp và event cũ đến sau reset. **Nguồn:** R09–R10.

- [x] **A1.3 — Last Stand chơi được qua engine.** Duo/FFA, KO, sao, fog và spectate tới round sau.
  - **Đạt:** fog từ 50s, giới hạn round 90s, người bị loại không respawn; đội/người cuối +1 sao và 3 sao kết thúc, timeout/double-KO theo A0.2.
  - **Phụ thuộc:** A1.2. **File:** `apps/server/src/game/modes/last-stand.ts` NEW, `mode-engine.ts`, `apps/server/test/modes.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(modes), TC; fake-clock test 49.99/50/90s, FFA8 và duo nhiều người sống cùng đội. **Nguồn:** core spec, R09.

- [x] **A1.4 — Team Score chơi được qua objective event.** Map target, timeout và overtime.
  - **Đạt:** 4v4, 180s, target mặc định 100/override 5; hòa → golden-score 30s; goal nhận điểm đúng team và không kết thúc/thưởng hai lần.
  - **Phụ thuộc:** A1.2 + quyết định draw A0.2. **File:** `apps/server/src/game/modes/team-score.ts` NEW, `mode-engine.ts`, `apps/server/test/modes.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(modes), TC; score đúng tick timeout, score đầu overtime và hết overtime không goal. **Nguồn:** core spec, R09–R10.

- [x] **A1.5 — Chaos Lab ranking và mutator lifecycle.** Ba round, loại đội, modifiers được gỡ sạch.
  - **Đạt:** duo 4→3→2→champion; 1–2 mutator hợp lệ mỗi round; không còn gravity/speed/friction/knockback/weapon-rain của round trước.
  - **Phụ thuộc:** A1.2 + Chaos scoring/tie A0.2. **File:** `apps/server/src/game/modes/chaos-lab.ts` NEW, `mutators.ts` NEW cùng thư mục, `mode-engine.ts`, `apps/server/test/modes.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(modes), TC; seeded ranking, mọi cặp mutator hợp lệ và reset; không để `big_head` đổi hitbox trái contract đã chốt. **Nguồn:** core spec, R09.

- [x] **A1.6 — Heist Rush có scoring/extraction contract.** Loot chỉ thành điểm sau extraction hợp lệ.
  - **Đạt:** squad/duo, 3×90s; nhỏ +5..15 và heavy +40; carry chưa extract không tính, điểm tích lũy và tie theo A0.2.
  - **Phụ thuộc:** A1.2. **File:** `apps/server/src/game/modes/heist-rush.ts` NEW, `mode-engine.ts`, `apps/server/src/game/treasure.ts`, `apps/server/test/modes.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(modes), TC; emit extract lặp, timeout khi đang cầm, reset loot và disconnect carrier. **Nguồn:** core spec, R25/R10.

- [x] **A1.7 — Room validation, matchmaking và lobby lineage.** Đi dây gameMode/format/mapPool/ready từ create tới rematch.
  - **Đạt:** pool loại trùng và đúng mode, pool rỗng bị chặn; server chặn format trái luật và host-switch có chính sách reset pool/ready; quick/find lobby xét mode+format+pool.
  - **Phụ thuộc:** A1.3–A1.6. **File:** `apps/server/src/index.ts`, `apps/server/src/game/match.ts`, `packages/shared/src/protocol.ts`, `apps/server/test/rooms.test.ts`, `apps/server/test/matchmaking.test.ts`. **Cỡ:** M, tách tiếp nếu entrypoint thực tế quá lớn.
  - **Kiểm tra:** FOCUS(rooms), FOCUS(matchmaking), TC; payload cũ, practice/join/vote/rematch, host disconnect và reconnect countdown. **Nguồn:** contract H0, R09–R10.

**Checkpoint H1 (A chủ trì):**

- [x] Bốn bộ luật, room contract và codec có test chạy. Quyết định và fixture cho B nằm trong [hợp đồng H0](../docs/reviews/bigupdate/contracts.md).
- [x] TC, BUILD và SUITE qua ở lượt hồi quy A2. Snapshot và fixture cùng revision có trong repo.

A1 bàn giao goal/extract dưới dạng sự kiện server. Trận dùng bóng và cổng thật thuộc A2. Xem [baseline và kết quả kiểm tra](../docs/reviews/bigupdate/baseline.md).

### A2 — Mechanics và bot dùng state thật

- [x] **A2.1 — MechanicsEngine tick/reset và snapshot budget.** Dispatcher theo `kind`, không rẽ nhánh MapId.
  - **Đạt:** thứ tự step/query/reset rõ; epoch/tick/ID ổn định; layout codec worst-case đã tính cả cấu hình nhiều primitive của ga/xưởng/Landmark.
  - **Phụ thuộc:** H1. **File:** `apps/server/src/game/mechanics-engine.ts` NEW, `match.ts`, `packages/shared/src/mechanics.ts`, `apps/server/test/arena-mechanics.test.ts` NEW. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(arena-mechanics), FOCUS(modes-codec), TC; đo bytes phần mechanics với max balls/movers/panels, không hứa <200 từ mẫu rỗng. **Nguồn:** R01–R04/R10.

- [x] **A2.2 — Tide + wind hazards.** Hai force field có phase, warning và cover query.
  - **Đạt:** safe deck không dính tide, lực không phụ thuộc FPS client; wind shadow theo hướng/cover bounds; cả hai báo trước ≥2s và reset.
  - **Phụ thuộc:** A2.1. **File:** `apps/server/src/game/mechanics/hazards.ts` NEW, `mechanics-engine.ts`, `packages/shared/src/mechanics.ts`, `apps/server/test/arena-mechanics.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(arena-mechanics), TC; rìa cover, peak/safeY và transition dt. **Nguồn:** R01/R03/R04 + arena spec.

- [x] **A2.3 — Break floor + ice support state.** Trạng thái mặt sàn dùng được cho physics, prediction và bot.
  - **Đạt:** weight/timer warning ≥2s rồi disable đúng panel; ice traction thống nhất công thức sim; round reset khôi phục collider/friction và support graph.
  - **Phụ thuộc:** A2.1. **File:** `apps/server/src/game/mechanics/floors.ts` NEW, `mechanics-engine.ts`, `packages/shared/src/sim.ts`, `packages/shared/src/mechanics.ts`, `apps/server/test/arena-mechanics.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(arena-mechanics), TC; đứng nhiều người/cầm rương, vừa bước khỏi panel, reset trước lúc vỡ; bàn giao support API cho B1.1. **Nguồn:** R01/R03/R04.

- [x] **A2.4 — Boats và nền di chuyển.** Tái sử dụng movers với lịch bob/drift theo server.
  - **Đạt:** collider và mesh có cùng transform/epoch; người và rương được chở trên platform, không tụt/jitter; không teleport xuyên người bằng cập nhật vị trí tùy tiện.
  - **Phụ thuộc:** A2.1. **File:** `apps/server/src/game/mechanics/platforms.ts` NEW, `mechanics-engine.ts`, `packages/shared/src/sim.ts`, `packages/shared/src/mechanics.ts`, `apps/server/test/arena-mechanics.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(arena-mechanics), TC; lên/xuống/thuyền đổi hướng/drift, reconnect giữa phase; fixture cho B. **Nguồn:** R03–R04/R02.

- [x] **A2.5 — Ball/cargo grab, throw, punch và goal.** Một primitive đủ ball/candy/coal/fireball.
  - **Đạt:** ownership duy nhất và aim/range/speed server validate; CCD/sweep bảo vệ vật nhanh; goal event đúng đội một lần rồi respawn có delay.
  - **Phụ thuộc:** A2.1 + A1.4. **File:** `apps/server/src/game/mechanics/score-ball.ts` NEW, `mechanics-engine.ts`, `match.ts`, `packages/shared/src/mechanics.ts`, `apps/server/test/arena-mechanics.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(arena-mechanics), TC; hai người grab cùng tick, disconnect/death carrier, ném nhanh qua goal mỏng, sensor overlap nhiều tick. **Nguồn:** R03–R04/R10, arena spec.

- [x] **A2.6 — Escape gates và loot consume.** Kết nối gate lịch mở với Heist thật.
  - **Đạt:** chỉ active gate cộng điểm; extract event và consume cùng tick, cùng loot không cộng hai lần; luân phiên/reset/timer sync chính xác.
  - **Phụ thuộc:** A2.1 + A1.6. **File:** `apps/server/src/game/mechanics/escape-gate.ts` NEW, `mechanics-engine.ts`, `treasure.ts`, `apps/server/test/arena-mechanics.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(arena-mechanics), FOCUS(modes), TC; close boundary, hai người trùng vùng, reconnect và hết round. **Nguồn:** R10/R25 + arena spec.

- [x] **A2.7 — Mode-aware bots + existing systems.** Chọn mục tiêu và đường đi theo mode/mechanic hiện tại.
  - **Đạt:** survive/center/cover ở LS; ball/deposit ở TS; loot→gate ở HR; tránh hazard và team đã loại ở CL; tận dụng zones/levers/sweeper có sẵn.
  - **Phụ thuộc:** A2.2–A2.6. **File:** `apps/server/src/game/bots.ts`, `mechanics-engine.ts`, `apps/server/test/mode-bots.test.ts` NEW, `apps/server/test/run-all.mjs`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(arena-mechanics) gồm các ca bot, TC; path trên floor đã vỡ/mover/conveyor, eight-bot multi-round soak; không chỉ check bot còn sống. **Nguồn:** R09/R04 + core/map spec.

**Checkpoint H2 (A + B):**

- [x] Bảy primitive qua test tích hợp Rapier. TC, BUILD, 24 test tập trung và SUITE đều qua.
- [x] Scene fixture, API transform/support và số đo payload đã lưu trong [báo cáo A2](../docs/reviews/bigupdate/arena-mechanics.md) để phần B sử dụng.

### A3 — Wave 1: sáu map sinh tồn

**Quy trình chung cho mỗi task map:** tra kit/asset qua Polyfork MCP → manifest/bounds → greybox/spawn/lane/hazard → visual placement có chủ đích. Ghi structural geometry nếu asset đặc thù thiếu. Mỗi task chạm tối đa một map source, bounds registry, manifest và validator test; asset binaries liệt kê riêng. Đăng ký development catalog một lần ở A3.1, chưa cutover official registry. Nguồn phong cách chung R11, giới hạn hình học từ spec.

- [x] **A3.1 — Cam Ranh Sub.** Tàu/sàn/tháp và tide/wave chơi được.
  - **Đạt:** landmark tàu rõ, đường leo safe deck có thể tới trước warning kết thúc; collider chia vùng, spawn/drop không vào nước/tường.
  - **Phụ thuộc:** H2. **File:** `packages/shared/src/maps/cam_ranh_sub.ts` NEW, `maps/vietnam-development.ts` NEW, `polyfork-bounds.ts`, asset manifest NEW, `apps/server/test/vietnam-maps.test.ts` NEW. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(vietnam-maps), TC; LS/CL, screenshot collider + tide dry/wet giao B. **Nguồn:** R22/R11.

- [x] **A3.2 — Ha Long Bay.** Đảo đá và cầu timer-break.
  - **Đạt:** karst là perimeter, lane không clutter; cầu warning/vỡ/reset đúng panel, player/bot có đường thoát trước khi collider mất.
  - **Phụ thuộc:** A3.1 development harness + A2.3. **File:** `packages/shared/src/maps/ha_long_bay.ts` NEW, `polyfork-bounds.ts`, manifest, `apps/server/test/vietnam-maps.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(vietnam-maps), TC; LS/CL từ start tới endgame + reset bridge. **Nguồn:** R13/R11.

- [x] **A3.3 — Golden Bridge.** Cầu cong, cover và gust.
  - **Đạt:** hướng gió/cover đọc rõ, collider nhiều đoạn không lấp khoảng trống; silhouette theo nghiên cứu, không giả định Polyfork có sẵn tay đá.
  - **Phụ thuộc:** A3.1 + A2.2. **File:** `packages/shared/src/maps/golden_bridge.ts` NEW, `polyfork-bounds.ts`, manifest, `apps/server/test/vietnam-maps.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(vietnam-maps), TC; open vs sheltered gust, đi dọc cầu ở mọi đoạn nối. **Nguồn:** R14/R03/R11.

- [x] **A3.4 — Fansipan Peak.** Ga kính ba mặt, vực, ice và cabin.
  - **Đạt:** mái/trần thật 14–18m, đường cabin rõ; ice/sweeper không tạo spawn kill trước warning và stairs ≤0.40m.
  - **Phụ thuộc:** A3.1 + A2.3/A2.4. **File:** `packages/shared/src/maps/fansipan_peak.ts` NEW, `polyfork-bounds.ts`, manifest, `apps/server/test/vietnam-maps.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(vietnam-maps), TC; cabin collision/ice reset, handoff camera indoor cho B1.3. **Nguồn:** R18/R03, stylization từ spec.

- [x] **A3.5 — Cai Rang Market.** Cụm ghe có bob và drift.
  - **Đạt:** tải hàng và nhân vật cùng platform; khoảng cách nhảy/di chuyển còn hợp lý ở phase đầu/cuối; đồ trang trí không chặn lối.
  - **Phụ thuộc:** A3.1 + A2.4. **File:** `packages/shared/src/maps/cai_rang_market.ts` NEW, `polyfork-bounds.ts`, manifest, `apps/server/test/vietnam-maps.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(vietnam-maps), TC; tám bot qua thuyền với rương, no-desync khi rejoin. **Nguồn:** R17/R03.

- [x] **A3.6 — Hoi An Lanterns.** Mái ngói/gỗ/bến, tide + boat gate.
  - **Đạt:** ba tag LS/HR/CL đúng; đường loot→gate và đường tránh lũ không mâu thuẫn; hai mechanic có timer/reset độc lập.
  - **Phụ thuộc:** A3.1 + A2.2/A2.6. **File:** `packages/shared/src/maps/hoi_an_lantern.ts` NEW, `polyfork-bounds.ts`, manifest, `apps/server/test/vietnam-maps.test.ts`. **Cỡ:** M.
  - **Kiểm tra:** FOCUS(vietnam-maps), TC; ba mode, nhất là tide peak cùng gate close. **Nguồn:** R15/R25.

**Checkpoint H3:**

- [x] Sáu map wave 1 đạt hình học/spawn/hazard/bot; TC + BUILD + SUITE; cảnh start/warn/active/reset đã giao B.
- [x] B có thumbnail wave 1 và ít nhất một trận thật LS/CL/HR tại Hội An; không phát hành catalog thiếu TS/HR pool.

Bằng chứng A3/H3 nằm trong [hồ sơ Wave 1](../docs/reviews/bigupdate/wave1.md). Playtest thủ công của B còn mở.

### A3 — Bổ sung sau H3

- [x] **A3.7 — Baseline kích thước và tuyến.** A đo diện tích walkable nối liền, số tuyến, thời gian đến giao tranh/mục tiêu và đường thoát trước hoặc sau hazard. Đánh dấu lý do nới của từng map. Thử +15–30% diện tích ở map thiếu chỗ né theo ngưỡng trong plan. Đầu ra là bảng baseline/dự kiến cho sáu map và clip đường chạy nhanh/chậm. Phụ thuộc H3. Kiểm tra FOCUS(vietnam-maps) và trận tám slot.
- [x] **A3.8 — Prototype terrain từ Blender.** A xuất GLB render + collision/marker từ Hạ Long và Hội An, thử heightfield và mesh tĩnh đơn giản ở ca phù hợp. B đọc chung surface ở prediction/camera. Chốt origin, mét, trục, checksum và quy tắc chọn collider. Kiểm tra capsule, bot, projectile, rương, mối ghép, sàn nghiêng và lối thoát. A3.7, R26–R28. Chia work giữa export/physics và client khi sửa qua hai workspace.
- [x] **A3.9 — Bỏ hoặc thay két theo mode.** A kiểm kê consumer của vault và tách spawn/objective của LS/CL/TS/HR khỏi marker bán rương. B nối scene/HUD/preview với mode. Kiểm tra Hội An ở ba mode, legacy/custom vẫn có marker bán nếu dùng luật bán rương, replay/rematch/rejoin không hiển thị nhầm. Phụ thuộc H1 và A3.7. Chia thành hai slice server và client.
- [x] **A3.10 — Cam Ranh và Cầu Vàng.** Làm từng map một. Cam Ranh có vịnh núi, thân/tầng tháp dễ nhận ra và hai dốc chạy được trước nước dâng. Cầu Vàng có hai tay đá đọc được từ camera gameplay, mặt đường vòng cung có đường né gió. Phụ thuộc A3.8. FOCUS(vietnam-maps), chạy đường thoát và ảnh trước/sau warning. R14/R22.
- [x] **A3.11 — Hạ Long và Fansipan.** Làm từng map một. Hạ Long có lớp karst, sàn nhiều cao độ và lối vòng khi cầu gãy. Fansipan nhận ra sống núi/ga/cabin với bot đi được dưới mái. Phụ thuộc A3.8. FOCUS(vietnam-maps), thử cabin/ice, collider seam và đường bot sau break. R13/R18.
- [x] **A3.12 — Cái Răng và Hội An.** Làm từng map một. Cái Răng hiện mũi ghe, luồng sông và cụm sào hàng với đường đi được khi drift. Hội An hiện dãy phố–ngõ–bến và hai bến thoát hợp lệ khi lũ. Phụ thuộc A3.8/A3.9. FOCUS(vietnam-maps), rejoin giữa boat phase và đủ ba mode Hội An. R15/R17.
- [x] **A3.13 — Tái thiết kiến trúc 6 map Wave 1 bằng Blender 5.3 + Polyfork.** Khắc phục toàn bộ lỗi lơ lửng/dị hình bằng quy tắc `bbox.min.y` và dựng lại landmark nhận diện rõ: Cầu Vàng dài 88m cong đồng bộ sàn gỗ + 2 tay đá giải phẫu ôm khít (lòng bàn tay, 4 ngón ngoài vực, ngón cái bên cẳng tay hướng núi) + rừng núi Bà Nà nhiều lớp; Fansipan dựng lại ngoài trời (bỏ lồng kính) + cờ Tổ quốc sao 5 cánh chuẩn + trụ cáp treo Polyfork (`lift-pylon-4e4385`) + chùa & tháp chuông Polyfork + biển mây; Cái Răng bờ sông mượt + nhà gỗ Polyfork (`minka-farmhouse`) + ghe bầu; Hội An 4 mặt tường vàng đèn lồng + Chùa Cầu; Cam Ranh tàu ngầm Kilo liền khối + hải đăng/cần cẩu; Hạ Long karst nhiều lớp + tàu buồm/tàu cá. Kiểm tra `vietnam-maps.test.ts` 21/21 PASS & ảnh RTX 3050 (`docs/reviews/bigupdate/wave1-v3/*-ultra.png`).
- [x] **H3 bổ sung — kiểm tra kỹ thuật.** Đo diện tích và tuyến, chạy trận tám slot, đối chiếu marker, ảnh Low/High/Ultra và clip Cam Ranh. TC, BUILD và SUITE đạt. [Hồ sơ và bằng chứng](../docs/reviews/bigupdate/wave1-expanded.md).
- [ ] **H3 bổ sung — review người chơi.** B xác nhận playtest thủ công và nhận diện ẩn tên theo ngưỡng trong plan.

### A4 — Wave 2: sáu map scoring/heist

- [x] **A4.0 — Khóa layout và chuẩn kỹ thuật trước art.** Áp contract terrain từ A3.8, objective từ A3.9, chuẩn `bbox.min.y` / Polyfork-first / chân trời thấp từ A3.13 và ánh xạ âm thanh/thời tiết/thuyền động từ D7. Đã chốt 15 asset Polyfork mới (`polyfork-bounds.ts`, 214 assets) + 4 landmark Blender `min_y=0` (`scripts/build-wave2-terrain.py`, `wave2-assets.json`, `wave2-terrain-data.ts`).

- [x] **A4.1 — My Dinh Arena.** Ball arena đầu tiên kiểm tra end-to-end scoring (`packages/shared/src/maps/my_dinh_arena.ts`, target 5, trần 18m, Polyfork goals/bleachers/scoreboards/clock posts).

- [x] **A4.2 — Hanoi Station.** Coal + rail sweeper + extraction (`packages/shared/src/maps/hanoi_station.ts`, trần 16m, 2 ray tàu Polyfork `diesel-shunter` cố định + mặt tiền Ga Hà Nội Blender).

- [x] **A4.3 — Ben Thanh Hall.** Nhà lồng ba trục, bốn cổng xoay Đông–Tây–Nam–Bắc và TS deposit đã chốt (`packages/shared/src/maps/ben_thanh_hall.ts`, trần 16m, Polyfork market stalls/clock tower/awnings + mặt tiền Cửa Nam Bến Thành Blender).

- [x] **A4.4 — Hue Imperial Hall.** Fireball deposit và escape gate (`packages/shared/src/maps/hue_citadel.ts`, trần 16m, Polyfork City Gate/Wall Corner Towers/chandeliers + 2 khẩu Cửu Vị Thần Công Blender).

- [x] **A4.5 — Landmark 81 Skyhall.** Glass weight-break (`warnSec=2.2s`), 2 thang máy và TS objective đã chốt (`packages/shared/src/maps/landmark_81.ts`, trần 16m, Polyfork skyline/curtain glass + tháp Landmark 81 Blender).

- [x] **A4.6 — Ben Tre Factory.** Candy, conveyor hai tầng (`zones(push)` 4 dải) và cần gạt (`levers`) (`packages/shared/src/maps/ben_tre_factory.ts`, trần 15m, Polyfork conveyors/cauldrons/candies/coconut palms/pallets).

- [x] **A4.7 — Validator đầy đủ và map-pool helper.** `VIETNAM_MAPS` (12 map, 24 membership chuẩn 6 map/mode qua `vietnamMapsForMode`), validator hình học/asset/SHA-256 + negative fixtures trong `apps/server/test/vietnam-maps.test.ts` (28/28 PASS).

### A5 — Migration và tích hợp cuối

- [x] **A5.1 — Legacy ID migration/custom/replay.** Chuẩn bị cutover loại 11 official ID cũ ở mọi consumer (`LEGACY_MAP_IDS`, `LEGACY_MAPS`, `DEFAULT_VIETNAM_MAP_BY_MODE`, `migrateMapSetting`, `migrateMapPool`, `resolveReplayMap`, tách `custom.ts` khỏi `harbor.ts`). Pass `custommap.test.ts`, `vietnam-maps.test.ts` (29/29), `modes.test.ts` (6/6), `arena-mechanics.test.ts` (11/11).

**Checkpoint H4:**

- [x] A4/A5.1 đạt, TC + BUILD + SUITE (`npm test` 100% pass, web production build 8.62s); 12 map definition và asset manifest (`241` Polyfork bounds + SHA-256 Blender GLBs) bàn giao B trong [h4-handoff.md](../docs/reviews/bigupdate/h4-handoff.md).
- [x] A báo cáo physics tick (`0.219 ms/tick`), worst-case mechanics binary payload (`156 bytes < 200B`) và 8-bot soak, không đánh dấu FPS/mobile đạt thay B.

- [x] **A5.2 — Cutover và server regression cuối theo V2.** Danh mục chính thức được chọn theo mode tại server.
  - **Đạt:** Cổ điển giữ 11 map. Bốn mode theo vòng dùng 12 map Việt Nam, sáu map mỗi pool, tổng 24 cặp. Hồi quy score, reward, stream, shop, custom và replay đạt.
  - **Phụ thuộc:** H4 + B5.1 + B5.2 đạt, quyết định A0 không còn chặn. **File:** `packages/shared/src/maps/index.ts`, `apps/server/src/index.ts`, `apps/server/test/vietnam-maps.test.ts`, `docs/reviews/bigupdate/server-report.md` NEW; nếu >5 source file tách migration theo consumer.
  - **Xác minh:** Typecheck và build exit 0. Qua 239/239 ca tập trung, 35/35 cặp map–mode qua WebSocket và 76/76 suite hồi quy khi tính lượt chạy riêng `lobby-skin` sau lỗi khởi động/hệ thống file Windows ở lượt tổng. [Báo cáo, log và ảnh A5.2](../docs/review/A5.2-catalog/report.md).
  - Đợt cập nhật gameplay sau A5.2 áp dụng đội hình Last Stand và Team Score mới, điều chỉnh thủy triều, băng Fansipan, vũ khí và camera. Cẩm nang trong game và trang hướng dẫn dùng cùng luật. [Báo cáo gameplay, kiểm thử và ảnh](../docs/review/gameplay-round-formats/report.md).

## Phần B — Web rendering, preview và UI

### B0 — Bắt đầu song song từ H0

- [x] **B0.1 — Visual reference board và UI fixture harness.** Xem lại ảnh R11/R13, bố cục chữ trong UI spec, Kenney assets thật; dựng harness bốn mode với snapshot H0.
  - **Đạt:** board dẫn URL + nhận xét áp dụng, không dùng ảnh web làm preview sản phẩm; liệt kê asset thiếu và mười screenshot chưa có; harness không tạo registry map UI riêng.
  - **Phụ thuộc:** H0, A0.1. **File:** `docs/reviews/bigupdate/visual-reference.md` NEW, `apps/web/src/engine/preview-harness.ts` NEW, `apps/web/src/engine/preview-fixtures.ts` NEW, `apps/web/src/engine/preview-manifest.ts` NEW. **Cỡ:** M. Harness chỉ nạp trong trang/dev flow dùng cho preview, không chạy trong trận production.
  - **Kiểm tra:** web typecheck, mở fixture mỗi phase/format, ảnh hai viewport; bổ sung ý tưởng mới phải đọc nguồn qua Firecrawl trước khi đưa vào code. **Nguồn:** R11–R24 + mode-map-ui spec.

- [x] **B0.2 — Fur/skin compatibility spike.** Một beast hoạt hình, một skin pattern, 0/3/5 shell.
  - **Đạt:** skin hook/cache còn nguyên, mắt/mũi không phồng và animation không tách shell; đo draw calls/fill-rate trước khi mở rộng, ghi hướng khả thi hoặc blocker.
  - **Phụ thuộc:** H0. **File:** `apps/web/src/engine/fur-shell.ts` NEW, `skin-shader.ts`, `scene-kit.ts`, preview harness. **Cỡ:** M.
  - **Kiểm tra:** TC, browser shader compile + ảnh close-up/chuyển động và memory lifecycle; không phán FPS từ ảnh tĩnh. **Nguồn:** R05/R07/R08.

**B0 nghiệm thu 01/12/2026:** Đã tích hợp main `5730d6c` và A `6c79d80` (merge `fd6ab00`); H0 thật có trong checkout. [Visual board và báo cáo spike](../docs/reviews/bigupdate/visual-reference.md) ghi nguồn đã xem, asset còn thiếu và mười ảnh UI chưa có. Harness riêng `/preview.html` phủ 19 tổ hợp × 2 viewport, không thêm map registry, không chạy từ production index. Dev + build preview-review đều qua browser/shader/motion và 20 chu kỳ lifecycle mỗi viewport; fur Bear/Sakura 0/3/5 shell có số đo GPU/resolution sweep. TC, BUILD, SUITE đạt; focused preview-b0 đạt 3 test. Đây là nghiệm thu spike một thú, chưa phải B2 toàn bộ skin, benchmark tám thú hoặc mobile thật. Lệnh chạy và bằng chứng nằm trong báo cáo.

### B1 — Physics presentation và camera

**Tiến độ B đang thực thi:**18/19 task đóng; xem [client-progress.md](../docs/reviews/bigupdate/client-progress.md). A Wave2 `6d686ea` đã tích hợp, B4.1 mic/friends đã đạt,12map/24memberships có assets/network smoke. B5.1/B5.2 còn full browser result-vote-rematch/camera map thật và benchmark cuối; không còn chờ asset từ Nhật.

- [x] **B1.1 — Client decode, prediction/support và state reset.** Nối codec của A với sim/predict và rendering tick.
  - **Bằng chứng:** codec/epoch/reset/spectator và prediction Rapier ping150ms có regression; shared support cho floor/ice/boat. Browser Cái Răng qua relay75ms mỗi chiều đối chiếu 120 transform thuyền sai số0, giữ loadout và reload resume; Fansipan ice active/reload resume chạy độc lập đạt. Lượt Fansipan trước timeout vẫn lưu `fansipan_peak-delay-75-previous.json`; chưa xác định nguyên nhân, không gọi là đã sửa lỗi sản phẩm. Diagnostic mới lưu UI/socket/runtime/server nếu tái phát. Không dự đoán score/gate.
  - **Đạt:** broken floor/platform transform/ice dùng đúng epoch; local prediction được reconcile, spectator read-only; không dự đoán score hoặc tự mở gate.
  - **Phụ thuộc:** A1.1 + A2.3/A2.4 (fixture có thể bắt đầu từ H0). **File:** `apps/web/src/net/net.ts`, `predict.ts`, `apps/web/src/main.ts`, `apps/web/src/engine/mechanics-visuals.ts` NEW, browser verification script NEW. **Cỡ:** M.
  - **Kiểm tra:** TC; reconnect giữa hazard/reset và network delay profiles, đối chiếu server transform. **Nguồn:** R02–R04.

- [x] **B1.2 — Visual/audio telegraph bảy primitive.** Thêm nước, gió, nứt/frost, boats/balls/goals/gate từ snapshot.
  - **Bằng chứng renderer:** combined fixture đủ bảy kind/bốn ball variants qua warn/active/resume/reset, ảnh `b1/fixture-*.png`; cue thực tế từ scene→Soundscape đúng phase, duplicate snapshot không phát lại, flush/resume không xả warning cũ. Audio30 ca + live20 vòng cleanup; floor động không merge cứng. Kiểm map cuối vẫn nằm B5/H4, không gọi fixture là playtest Wave2.
  - **Đạt:** warning đúng server ≥2s, audio/visual/text cùng phase; dynamic panel không bị merge cứng; fixture cho đủ kind và nhiều mechanic phối hợp.
  - **Phụ thuộc:** B1.1 + H2; HUD text hookups chốt tại B4.7. **File:** `apps/web/src/engine/mechanics-visuals.ts`, `audio.ts`, `scene.ts`, `scripts/verify-vietnam-mechanics.mts` NEW. **Cỡ:** M.
  - **Kiểm tra:** TC + browser; chụp warn/active/reset, no double audio trên snapshot lặp, background tab/resume. **Nguồn:** R02/R06 + arena spec.

- [x] **B1.3 — Enclosed camera, indoor lighting và batching.** Dùng bounds/roof/occluder data của A.
  - **Bằng chứng renderer:** authored fixture có roof/lamps, cầu thang từ shared stairs, mover thang nâng và GLB spectator. Sweep192 góc/quake/impact qua floor/cột/chân-đỉnh thang/elevator/corner; spectator theo đúng GLB và clearance trần≥1.2m; map-only13 calls, không runtime error. Final authored map Wave2 cần chạy lại tại B5/H4; chưa chứng nhận map chưa có.
  - **Bằng chứng fixture:** ray chuẩn hóa, camera kéo vào ngay khi gặp vật chắn và kiểm lại sau shake; 160 góc qua cột/trần/corner/nhiều cao độ đạt, map-only 10 calls. Ambient/key/warm fixtures và panel động/reset đã kiểm. Cần map indoor Wave 2 thật để nghiệm thu stairs/elevator/spectator/lighting/calls cuối; fixture không thay map cuối.
  - **Đạt:** camera không qua tường/trần/cột ở góc, stairs, elevator và spectator; trần/đèn treo thật, màu sáng đọc được; map-only ≤45 calls ở cảnh nghiệm thu.
  - **Phụ thuộc:** B1.1 + A3.4 (fixture indoor làm sớm). **File:** `apps/web/src/engine/scene.ts`, `scene-kit.ts`, `mechanics-visuals.ts`, `scripts/verify-vietnam-camera.mts` NEW. **Cỡ:** M.
  - **Kiểm tra:** TC + browser camera sweep, ảnh collider overlay và lighting; đo draw calls map-only lẫn toàn scene. **Nguồn:** R04/R06, map geometry từ spec.

**Checkpoint B-Render (sau B1.1–B1.3):**

- [ ] BUILD, browser không shader/console error; A/B xác nhận cùng map/epoch và không có sàn “nhìn thấy nhưng đã rơi” hoặc ngược lại ngoài interpolation budget.

### B2 — Fur đầy đủ và quản lý tài nguyên

- [x] **B2.1 — Tất cả thú/skin với quality presets.** Mở rộng spike, giữ ba slot Cosmetic VFX.
  - **Đạt:** 24 skin/chín pattern giữ nguyên, face mask `lum <0.055`, phụ kiện không bị xuyên rõ; 5/3/0 shell theo quality/mobile; không bake GLB.
  - **Phụ thuộc:** B0.2 pass. **File:** `apps/web/src/engine/fur-shell.ts`, `scene-kit.ts`, `skin-shader.ts`, `scripts/verify-vietnam-fur.mts` NEW. **Cỡ:** M.
  - **Kiểm tra:** TC + shader gallery đủ tổ hợp animal/skin hợp lệ; high/medium/mobile và tám thú hoạt hình. **Nguồn:** R05/R07.

- [x] **B2.2 — Dispose/cache ownership cho fur và preview scenes.** Ngăn rò GPU và phá asset dùng chung.
  - **Đạt:** đóng/mở 20 lần không tăng tài nguyên đơn điệu sau warmup; dispose tài nguyên riêng nhưng không hủy GLB texture/geometry đang dùng trong trận.
  - **Phụ thuộc:** B2.1. **File:** `apps/web/src/engine/fur-shell.ts`, `thumbs.ts`, `assets.ts`, `scripts/verify-vietnam-fur.mts`. **Cỡ:** M.
  - **Kiểm tra:** TC, memory/context counters và quay lại trận sau dispose vẫn đủ skin/texture. **Nguồn:** R08.

### B3 — Preview pipeline và stage 3D

**B2 nghiệm thu gallery/lifecycle 01/12/2026:** [client-progress.md](../docs/reviews/bigupdate/client-progress.md) ghi 1.944 tổ hợp GLB/skin/shell, tám thú production, quality 5/3/0, coarse-pointer 0 shell, 20 chu kỳ dispose/cache peer và kiểm tra phụ kiện không nhận shell. Build và full suite chạy lại đạt. Chưa khẳng định FPS mobile thật hay worst-case tám thú/VFX; các phép đo đó vẫn mở tại B5.

- [x] **B3.1 — Generator + manifest từ scene/asset thật.** Tái dùng renderer/góc chụp đã có, xuất ảnh có hash.
  - **Bằng chứng:** 122 shop capture frame/FX/emote từ room renderer thật; 17 achievement dùng portrait GLB; 4 mode art, backdrop lấy map hợp lệ khi có; 675 beast/skin + 6 map H3. PNG/nonblank/aspect, CLI lọc ID/quality, cache hit → đổi input render → hash mới → phục hồi/cache hit và khóa writer đạt. 12 map/24 memberships cuối vẫn thuộc B5/H4, Team Score chưa có backdrop map để giả.
  - **Đạt:** script CLI rõ, đợi asset/shader/texture, lỗi WebGL fail rõ; PNG hợp lệ và nonblank; map 16:9/circular portrait crop nhất quán, đủ shop/achievement consumers.
  - **Phụ thuộc:** B0.1 + B2.1; map output đầu tiên từ H3. **File:** `scripts/gen-previews.mjs` NEW, `apps/web/src/engine/preview-manifest.ts` NEW, preview harness, `apps/web/src/engine/thumbs.ts`. **Cỡ:** M.
  - **Kiểm tra:** `node scripts/gen-previews.mjs`, TC, mở ảnh thật; chạy lại cache hit, đổi asset hash sinh lại đúng ảnh. **Nguồn:** R07–R08, fluffy spec.

- [x] **B3.2 — Static-first image consumption và fallback.** Kết nối mode/map/beast/shop/achievement paths thống nhất.
  - **Bằng chứng:** `verify-vietnam-previews.mjs`, `verify-bigupdate-menu.mts` và test preview-queue: static/no-hover-WebGL, fallback lỗi ảnh shop/beast, consumers achievement/frame/FX/emote ở hai viewport, queue 64 target/một job-frame và hủy khi đổi màn/ẩn tab. Chưa coi layout picker toàn bộ hoặc mobile FPS đã đạt; chúng có task riêng.
  - **Đạt:** ưu tiên PNG static, thiếu file dùng placeholder/runtime queue có giới hạn; không renderer mỗi card, không job ảnh cho view đã đóng; mobile không render hover 3D liên tục.
  - **Phụ thuộc:** B3.1. **File:** `apps/web/src/engine/thumbs.ts`, `preview-manifest.ts`, `apps/web/src/ui/components/BeastCard.ts`, `scripts/verify-vietnam-previews.mts` NEW. **Cỡ:** M.
  - **Kiểm tra:** TC + browser cache/network/error-asset; vào trận sau menu không còn GPU việc nền. **Nguồn:** R06/R08.

- [x] **B3.3 — Locker/lineup stage lifecycle và server ready.** Thú giữa locker hoặc tám slot lineup, không dùng preview giả.
  - **Bằng chứng:** locker/deck Polyfork thật có manifest/credits; 8 GLB một hàng, 20 vòng GPU lifecycle đạt. `verify-vietnam-flow.mts` qua hai client thật: 4v4/4×2/8FFA, đổi mode reset ready, keyboard có chat guard, touch skin được server xác nhận, deadline 10s, host disconnect, vào trận và reload resume. Locker GLB centered kéo chuột/touch đạt, giữ skin/ba VFX từ shop vào lobby; không idle bounce ở root. Layout/locale locker theo dõi riêng tại B4.5.
  - **Đạt:** countdown 10s/server deadline, YOU/name/ready và switch beast/skin đồng bộ; drag 360° locker không idle bounce, A/D W/S Space/touch không kích hoạt khi gõ chat.
  - **Phụ thuộc:** A1.7 + B2.2; Polyfork stage manifest do A cung cấp theo contract. **File:** `apps/web/src/engine/lineup-stage.ts` NEW, `apps/web/src/main.ts`, `apps/web/src/ui/screens/LobbyScreen.ts`, `apps/web/src/state/input.ts`, `scripts/verify-vietnam-lineup.mts` NEW. **Cỡ:** M.
  - **Kiểm tra:** TC, hai client ready/change/rejoin/host disconnect, tối đa tám slot, đóng stage không còn RAF/listener. **Nguồn:** R11/R08, fluffy/UI specs.

**Checkpoint B-Presentation (sau B2/B3):**

- [ ] BUILD + generation; gallery fur/lineup/preview wave 1; frame-time/memory spike được ghi, không che bằng giảm shell trái preset.

### B4 — Toàn bộ menu, HUD, kiến trúc layout clean & luồng 5 bước

**Quy tắc mọi B4 task (cập nhật 01/12 theo yêu cầu người dùng):**
- Dùng **bộ assets GUI + HUD + Icons riêng của Bandit Beasts** (chỉ áp dụng **kiến trúc bố cục clean, gọn, trực quan, mỗi màn hình focus 1 việc**, KHÔNG copy visual style màu vàng).
- **Dọn sạch màn hình Home & gộp tính năng:** xóa nút trùng lặp (avatar/xu góc trên trái, nút `Đổi thú`/`Nhận SOL devnet`/ví nổi trên bottom bar, dãy 7 nút dày góc trên phải); chuyển **Ngôn ngữ (`vi/en/zh/ja/ko`)** và **Hướng dẫn (`Guide`)** vào trong **Cài đặt (`Settings`)**; gộp **Cửa hàng + Chợ Solana** thành 1 hub, gộp **Hồ sơ + Thử thách/Thành tựu + Album** thành 1 modal 3 tab mở từ bottom bar.
- **Luồng vào trận 5 bước tách bạch:** `Step 1: Chọn chế độ` → `Step 2: Tạo phòng (toàn bộ setting phòng ở đây)` → `Step 3: Chọn thú (đếm ngược 90s, chọn xong hết thì qua bước tiếp)` → `Step 4: Vote bản đồ (40s, không phải checkbox pick)` → `Step 5: Vào chơi`.
- Giữ `background: var(--c)` cho màu đội, đủ 5 ngôn ngữ `vi/en/zh/ja/ko`, kiểm tra `1280×720` và `844×390`, scope CSS để không phá OBS/Inventory/Market.

- [x] **B4.1 — Persistent bottom bar & Clean Home.** Một bottom bar duy nhất xuyên suốt các menu + dọn gọn màn hình Home.
  - **Đã triển khai (02/12):** Dọn sạch các nút trùng/rối trên Home (`#hubProfile`, `#hubBeastBtn`, `#walletBox`, dãy nút dư ở `.hub-utils` — Home chỉ còn logo + nút Chơi/Phòng chơi/Luyện tập/Xem trận + Cài đặt + Bottom Bar xuyên suốt); đưa **Ngôn ngữ (`vi/en/zh/ja/ko`)** và **Hướng dẫn (`Guide`)** vào trong **Cài đặt (`SettingsScreen`)** và tắt dropdown ngôn ngữ nổi (`initI18n(false)`); gắn icon Kenney lên Bottom Bar và hiển thị xuyên suốt các menu (`title/play/profileScr/invScr/shopScr/marketScr/lobby/find/live/settings`).
  - **Bằng chứng đã đạt (từ B):** mic room opt-in, audio WebRTC hai chiều có RTP/energy, master mute/leave/tắt dừng track; friends ví SIWS request/accept/remove/presence (`b4-contacts/verification.json`). `typecheck`, `build`, `i18n-coverage`, `b-ui-i18n` PASS.
  - **Đạt:** Home thoáng gọn chỉ tập trung nút Chơi + bottom bar + nút Cài đặt; Shop/dot/Coins/SOL/Keys + avatar/name/level/XP/audio/mic/friends nối state thật; không che CTA, không nhân subscription khi đổi screen.
  - **Phụ thuộc:** B0.1. **File:** `apps/web/src/ui/components/GlobalBottomBar.ts` NEW, `ui.ts`, `screens/HomeHub.ts`, `screens/SettingsScreen.ts`, `apps/web/src/styles/screens.css`, `apps/web/src/i18n/i18n-dict.ts`. **Cỡ:** M.
  - **Kiểm tra:** bộ kiểm tra B4 chung; đi Home→Step1→Step2→Profile→Locker→Shop→Settings (đổi ngôn ngữ + mở hướng dẫn). **Nguồn:** UI spec/R11/R12.

- [x] **B4.2 — Luồng Step 1–4: Chọn chế độ → Tạo phòng → Chọn thú (90s) → Vote bản đồ (40s).** Mỗi bước 1 màn hình/modal rõ ràng, chỉ focus đúng 1 việc.
  - **Đã triển khai (02/12):**
    1. **Step 1 (Chọn chế độ):** `ModeWizard.ts` chỉ hiển thị 4 card chế độ (`Last Stand`, `Team Score`, `Heist Rush`, `Chaos Lab`).
    2. **Step 2 (Tạo phòng / Lobby):** Toàn bộ cài đặt phòng (đội hình `4v4`/`4×2`/`8 FFA`, tên phòng, công khai/riêng tư, thời lượng, bot, ban đêm) gom gọn tại Step 2, có `Hủy` / `Tìm phòng` / `Tạo phòng`.
    3. **Step 3 (Chọn thú — 90s):** `match.ts` (`startMapVote` → `beginLineupPhase(90)`) đếm ngược **90s** theo server; khi tất cả người chơi thật bấm **Sẵn sàng** (`setReady`) thì lập tức chuyển sang Step 4. `LobbyScreen.ts` hiển thị nút Sẵn sàng cho cả chủ phòng trong pha chọn thú và bỏ danh sách checkbox map.
    4. **Step 4 (Vote bản đồ — 40s):** `openPreMapVote()` mở `#mapVoteScr` đếm ngược **40s** hiện thẻ ảnh các map của chế độ đã chọn, đủ phiếu hoặc hết 40s vào thẳng trận (Step 5).
  - **Bằng chứng kiểm tra:** `npm run typecheck`, `npm run build`, `i18n-coverage`, `b-ui-i18n`, `modes-codec` (6/6), `rooms` (pass), `vietnam-maps` (29/29) đều PASS.
  - **Đạt:** 5 bước tuần tự mạch lạc, không nhồi nhét; không dropdown/scrollbar/cramped text; 5 ngôn ngữ & 2 viewport gọn đẹp.
  - **Phụ thuộc:** A1.7 + B3.2 + B4.1. **File:** `apps/web/src/ui/screens/PlayWizard.ts`, `ModeWizard.ts`, `LobbyScreen.ts`, `apps/server/src/game/match.ts`, `apps/web/src/styles/mode-wizard.css`, `apps/web/src/i18n/i18n-dict.ts`. **Cỡ:** M.
  - **Kiểm tra:** B4 chung; đủ 4 mode, đếm ngược 90s chọn thú (auto-advance khi ready hết), đếm ngược 40s vote map, server từ chối forged vote/mode. **Nguồn:** UI/core spec/R12.

- [x] **B4.3 — Lobby mode/pool controls.** Hiện mode/format/pool và host switch bằng contract server.
  - **Bằng chứng:** bốn mode button Kenney đọc RoomSettings, host-only/countdown lock, mode/format/pool và ready theo server. Browser hai client xác nhận đúng 2×4, 4×2, 8FFA, forged non-host bị bỏ qua, đổi mode reset ready, chuyển host và reload resume. Focus rooms/matchmaking đạt tại apps/server; log `b5-flow/focused-server-cwd.log`. Lượt đầu chạy từ root lỗi cwd của test cũ được giữ ở focused.log, không tính là pass.
  - **Đạt:** đúng 4v4/4×2/8FFA, non-host không đổi luật; host switch invalidate selection/ready đúng policy; reconnect hiển thị state server.
  - **Phụ thuộc:** B4.2 + B3.3. **File:** `apps/web/src/ui/screens/LobbyScreen.ts`, `RoomsHub.ts`, `apps/web/src/styles/screens.css`, `apps/web/src/i18n/i18n-dict.ts`. **Cỡ:** M.
  - **Kiểm tra:** B4 chung; hai client host/non-host, old payload/default Heist và Find Lobby mismatch. **Nguồn:** contract H0/R09/R12.

- [x] **B4.4 — Profile/Achievements/Album ba tab.** Tái dùng profile/progress state thật.
  - **Bằng chứng:** menu browser 2 viewport × 5 locale qua identity/status/emote/static portrait/filter buttons. `verify-profile-rewards.mts` xác nhận thưởng tuần +250 coins/rare key, thưởng ngày common key qua invState server, nhận lặp +0; ba pin duy nhất lưu lại, album trống trung thực và shortcut emote. Đã sửa prefix khóa thưởng tuần `ch:week:`. Xem `b4-profile/rewards.json` và `menu-smoke/verification.json`.
  - **Đạt:** banner/masked ID/status/Emotes/XP/Reward/3 pins; achievements rows với filter/sort/reward/progress; album và empty state trung thực, không giả dữ liệu.
  - **Phụ thuộc:** B4.1 + B3.2. **File:** `apps/web/src/ui/screens/ProfileScreen.ts`, `challenges.ts`, `apps/web/src/styles/screens.css`, `apps/web/src/i18n/i18n-dict.ts`. **Cỡ:** M; tách tab nếu logic backend hiện có làm vượt 5 file.
  - **Kiểm tra:** B4 chung; reward qua luồng hiện có không claim lặp, progress/empty/long names. **Nguồn:** UI spec/R12/R08.

- [x] **B4.5 — Center-stage Locker và avatar carousel.** Kết nối engine stage với loadout/Inventory.
  - **Bằng chứng:** GLB centered, native mouse/touch drag, skin/favorite/pin và carousel active/favorite/pinned ring. Pin local đưa thú lên đầu mà không đổi selected beast; skin và cả ba VFX giữ từ shop/locker qua lobby/rejoin tới snapshot trận thật. Hai viewport × năm locale không overlap info/carousel/bar, có ảnh locker. Đã sửa carousel kế thừa grid hai cột và neo sai container; passive dài xem đầy đủ qua tooltip/focus. Xem menu-smoke và b5-flow/local-flow.json.
  - **Đạt:** thú giữa, info cột phải, skin/favorite/pin, avatar tròn có active/favorite ring; kéo xoay/touch ổn định, giữ equipped skin và ba VFX slot.
  - **Phụ thuộc:** B3.3 + B4.1. **File:** `apps/web/src/ui/screens/InventoryScreen.ts`, `apps/web/src/state/loadout.ts`, `apps/web/src/ui/components/BeastCard.ts`, `apps/web/src/styles/screens.css`, `apps/web/src/i18n/i18n-dict.ts`. **Cỡ:** M.
  - **Kiểm tra:** B4 chung; locker→trận giữ skin/VFX/favorite, tab switch không mất state hay camera center. **Nguồn:** fluffy/UI spec/R11/R12.

- [x] **B4.6 — Shop + Market Hub showcase.** Gộp Cửa hàng & Chợ Solana vào 1 hub gọn: board trái có các tab (`Featured / Skins / Effects / Emotes / Frames / Market`) và preview 3D bên phải.
  - **Đã triển khai (02/12):**
    1. Gộp **Chợ Solana** thành tab `market` ngay trong `#shopScr` (dùng chung `MarketScreen` qua `setMarketMount("shopMarketBody", "shopMarketTabs")`, giữ nguyên đủ 4 tab con Mua ngay/Đấu giá/Đề nghị/Tin của tôi và logic mua/đấu giá/đăng bán).
    2. Khôi phục hiển thị swatch trực quan cho **tab Hiệu ứng (`Effects`)** (gradient theo màu FX + icon slot + badge theme) và **tab Khung (`Frames`)** (render live `frameCss` chữ `Bandit`) thay vì ghi đè bằng ảnh tĩnh chú gấu giống nhau.
  - **Bằng chứng:** `npm run typecheck`, `npm run build`, `b-ui-i18n` PASS; các kiểm tra mua/equip/wallet gate trước đó giữ nguyên (`b4-shop/verification.json`).
  - **Đạt:** Featured/Skins/Effects/Emotes/Frames rõ, hero/grid không đè preview; sở hữu/giá/coins lấy hệ hiện có, không đổi logic Market.
  - **Phụ thuộc:** B3.2 + B4.1/B4.5. **File:** `apps/web/src/main.ts` (hiện có `renderShop`/`renderShopBeastInfo`), `apps/web/src/engine/thumbs.ts`, `apps/web/src/styles/screens.css`, `apps/web/src/i18n/i18n-dict.ts`, `scripts/verify-vietnam-shop.mts` NEW. **Cỡ:** M.
  - **Kiểm tra:** B4 chung; mua/equip qua luồng cũ, thiếu ảnh/asset, giá dài, owned/unowned; không dùng SOL thật để smoke UI. **Nguồn:** UI spec/R12/R08.

- [x] **B4.7 — Score HUD và mechanic alert.** Các view renderer theo modeState/mechanics.
  - **Bằng chứng:** HUD LS star/alive/fog, TS target/overtime countdown, HR gate timer/sắp đóng, CL elimination và mutator pill/tooltips chỉ đọc snapshot. 380 ca browser bốn mode/mọi phase/FFA/spectator × hai viewport × năm locale không overlap scores/OBS/minimap. Đã sửa overlap broadcast strip và tên FFA dài. Trận LS thật/reload resume đạt trong flow; đầy đủ playtest map Wave 2 vẫn thuộc B5.
  - **Đạt:** LS sao/alive/fog; TS target/overtime; HR round/loot/gate; CL standings/elimination/mutator pills/tooltips; không local scoring và không chồng OBS/Minimap.
  - **Phụ thuộc:** H1/H2 + B1.2 + B4.3. **File:** `apps/web/src/ui/ui.ts`, `apps/web/src/ui/hud/layout.ts`, `apps/web/src/styles/hud.css`, `apps/web/src/i18n/i18n-dict.ts`, `scripts/verify-vietnam-hud.mts` NEW. **Cỡ:** M.
  - **Kiểm tra:** B4 chung; mọi phase và FFA8 fixture rồi trận thật, spectator/reconnect và snapshot cùng điểm không phát alert lặp. **Nguồn:** UI/core/arena specs, R02/R12.

**Checkpoint B-UI (sau B4):**

- [ ] BUILD + FOCUS(i18n-coverage), năm locale không thiếu key; mọi screen và picker không overflow tại hai viewport.
- [ ] TC + SUITE cùng A; regression skins, Inventory, Market, Streamer Studio/OBS, custom editor; ảnh minh chứng các layout bắt buộc.

### B5 — Final content, runtime và báo cáo chung

- [x] **B5.1 — Preview/galleries đủ scope và 24 cặp mode–map.** Chuyển fixture UI sang tất cả dữ liệu thật của H4.
  - **Cập nhật tích hợp:** A Wave2 `6d686ea` đã merge vào B tại `febd84a`, đủ12map/24memberships trong development catalog; typecheck/46 focused tests/build đạt. Không còn chờ Nhật bàn giao Wave2; đang chuyển preview/flow sang dữ liệu thật, chưa đóng gate A5.2.
  - **Bằng chứng cuối:**830entries/813PNG đủ12map/4mode/allbeast-skin/122shop/17achievement;24/24native browser flows tới result→8srematch→vote→match và reload/resume, đủduo/FFA/squad (`b5/final-flow.json`).2464camera cases/24memberships,72ảnh phase từ MechanicsEngine thật; warning N/A nếu map không có warning hazard. Sửa GLB floor placeholder/kính không ẩn theo server và camera mái Landmark; FFA dùngwinnerId/slot labels. Generator/build/typecheck đạt; suite exit0 có1predict retry, không gọi là lượt không retry.
  - **Đạt:** 4 mode images + 12 map 16:9 + tất cả beast/shop/achievement images được dùng đều đúng manifest/nonblank; 24 mode-map memberships có test/playtest và sai mode bị chặn server.
  - **Phụ thuộc:** H4 + B3/B4 xong. **File:** `scripts/gen-previews.mjs`, `apps/web/src/engine/preview-manifest.ts`, `scripts/verify-vietnam-flow.mts` NEW, `docs/reviews/bigupdate/gallery.md` NEW, generated PNG manifest. **Cỡ:** M + assets.
  - **Kiểm tra:** generator + BUILD; full flow create/find→lobby→lineup→match→result→vote/rematch; duo/FFA/squad hỗ trợ, reconnect giữa round, screenshot mỗi map warn/active/reset. **Nguồn:** toàn bộ spec, R11–R25 cho nhận diện.

- [x] **B5.2 — GPU/network/lifecycle benchmark trên thiết bị ghi rõ.** Đo cùng tám thú và worst-case mechanic/VFX.
  - **Kết quả cuối:** Đủ12map Medium/1080p/IntelUHD, warmup10s+sample60s/map,8thú/skin/VFX/3shell:36.7–48.3FPS; Huế High5shell25.9FPS, Low0shell60.003FPS trong mẫu60s. Map+shadow max37calls, full frame Medium39/High52 do hậu kỳ; payload phase max60bytes. Benchmark/report hoàn thành, **không chứng nhận60FPS Medium/High, mobile hoặc mở H5**. Jitter/lifecycle/tick logs và provenance trong `final-benchmark.md`/`performance.json`.
  - **Đạt:** map-only calls ≤45, payload mechanics <200 bytes/snapshot do A chứng minh; 60 FPS chỉ xác nhận trên cấu hình đã đo, có median/p95/p99/long frame và tick time; mobile chưa đo phải ghi chưa xác minh.
  - **Phụ thuộc:** B5.1 + B2.2 + B1.3. **File:** `scripts/benchmark-gpu.mts` (tái dùng), verification scripts B1/B2, `docs/reviews/bigupdate/performance.json` NEW, `docs/reviews/bigupdate/client-report.md` NEW. **Cỡ:** M.
  - **Kiểm tra:** warmup 10s + 60s/map/quality/device đề xuất; network RTT/jitter, 20 menu open/close, high/medium/mobile 5/3/0 shell; TC + BUILD + SUITE cuối cùng cùng A. **Nguồn:** R01/R02/R05/R06/R08, ngưỡng theo spec.

**Checkpoint H5 — A5.2 + B5.1/B5.2, cả hai chủ trì phần của mình:**

- [ ] Không còn quyết định A0 chặn. Theo V2, bốn mode theo vòng dùng 12 map Việt Nam trong 4 pool với 24 cặp; Cổ điển giữ 11 map. Custom map hoạt động.
- [x] Seven-mechanic reset/goal/extract idempotency, mode phases/ties, bots, prediction và binary/JSON đạt. Đã xác minh trên luật V2 bằng 273 ca tập trung, gồm 202 ca mới trong suite mặc định. [Báo cáo luật và cơ chế](../docs/review/mode-rules/report.md).
- [ ] Preview, fur/skins, bottom bar, wizard, lobby, profile/achievements/album, locker, shop, lineup và HUD đủ phạm vi.
- [ ] Test/typecheck/build/generation có log exit code, gallery/report/device/settings đầy đủ; lỗi có sẵn/giới hạn chưa xác minh ghi rõ.
- [ ] Người dùng có bản tích hợp để review; không tự push/deploy/xóa assets cũ hoặc mở rộng V2.

## Phần C — Animation vật lý và choáng

- [x] **C1 — Trace lỗi choáng.** A ghi hit/start/end/reason theo tick server. B ghi model path, snapshot, blend, fallback và frame client. Tái hiện với heal bật/tắt, hit liên tiếp, glTF/thú ghép khối và reconnect. Lưu video và trace có thể đối chiếu. Phụ thuộc H2. File chính `match.ts`, `scene.ts` và `ragdoll.ts`. Đọc R29–R32. ([Trace](../docs/reviews/bigupdate/daze-trace.json), [báo cáo C](../docs/reviews/bigupdate/c-report.md))
- [x] **C2 — Sửa vòng đời choáng có test.** Sau C1, A tái hiện lỗi bằng regression trước khi sửa, bảo toàn giải choáng chủ động, reset/ring-out và chống rút hạn ngoài luật. B xác nhận pose dự phòng còn hiển thị choáng khi server vẫn khóa input. FOCUS(chaos-gameplay) và test C mới, TC. Nếu cần đổi codec, thêm test JSON/binary và replay trước tích hợp. (`daze-lifecycle.test.ts` + `chaos-gameplay.test.ts` PASS)
- [x] **C3 — Hai rig gốc và locomotion.** B dùng hai loài có trọng tâm/tỷ lệ khác nhau, dựng idle/đi/chạy/đổi hướng/đáp, và ghi vệt trượt chân. So sánh blend clip + IK/quán tính và target pose theo tiếp xúc từ paper R31. Phụ thuộc C1, dùng Blender/GLB R26. Thử 30/60/120 FPS trên sàn phẳng, dốc và ghe. (`locomotion.ts`, [benchmark](../docs/reviews/bigupdate/c-benchmark.json))
- [x] **C4 — Prototype active ragdoll và phục hồi.** B thử khớp có giới hạn và PD/motor, chuyển drive khi hit rồi chọn get-up theo hướng nằm. Cùng fixture so sánh với clip + spring, có fallback Low và solver outlier. Phụ thuộc C2/C3. Kiểm tra head/limb không đứng im, hit theo hướng, đầu tiếp xúc sàn/tường và ít pop khi phục hồi. R31/R32. (`ragdoll.ts`, `daze-anim.ts`, `models.ts`)
- [x] **C5 — Tích hợp và nghiệm thu C.** Thử tám thú bị choáng đồng thời, cadence 20 Hz, jitter/reconnect/replay, mobile và reduce motion. Thu p95 frame time/CPU solver, lệch chân, số lần rớt fallback và clip hai rig. Chọn kiến trúc bằng số đo. TC, BUILD, SUITE và checkpoint C. Phụ thuộc C4. (`ragdoll-locomotion.test.ts` PASS; [báo cáo C](../docs/reviews/bigupdate/c-report.md))

## Phần D — Shader, ánh sáng và thời tiết

- [x] **D1 — Baseline và nghiên cứu độ khả thi.** B đối chiếu Bliss/BSL, docs Iris và kiến trúc Three.js r170. Ghi ảnh cùng seed, chế độ và camera, thời gian từng pass, thiết bị tham chiếu và extension fallback. File chính `fx.ts`, `groundmat.ts`, `settings.ts`. Chốt budget cho Low/Medium/High/Ultra High. R33–R39. ([Baseline](../docs/reviews/bigupdate/shader-baseline/metrics.json))
- [x] **D2 — Bầu trời và dữ liệu môi trường.** Dùng baseline D1 thử sky gradient/cubemap và LUT scattering, chọn thông số ngày/đêm/sương cho arena. Giữ hướng sáng chung cho bóng, nước và mây. Kiểm tra đổi map/preset, replay và hội tụ chuyển cảnh. R36/R39. (`environment.ts`)
- [x] **D3 — Nước và bờ.** Thử normal đơn giản, sóng ít octave, Fresnel, độ sâu/foam, rồi refraction và phản xạ theo cấp. Giữ waterY theo snapshot. Chụp Cam Ranh và Hội An trước/sau lũ, đo pass, test depth fallback. Phụ thuộc D2 và A3.8. R35/R39. (`water.ts`)
- [x] **D4 — Mây, sương và thời tiết.** Mây texture/2D cho Low/Medium, raymarch giảm độ phân giải cho High/Ultra High. Kiểm tra history reset khi resize/camera cut và fallback nếu frame time vượt ngưỡng. Dùng seed cho mưa, tuyết, sương và wetness. Test Fansipan, Hạ Long và marker hazard xuyên thời tiết. Phụ thuộc D2. R36/R37. (`environment.ts`, `groundmat.ts`)
- [x] **D5 — Vật liệu, bóng và hậu kỳ.** Chuẩn hóa ánh sáng/vật liệu sàn, thú/fur, skin, VFX, outline và compositing. Gắn từng pass vào bốn preset và migrate custom settings. Chạy test resize, thermal mode, context recovery, reduce motion/flash và LUT fallback. Phụ thuộc D3/D4. R33/R34/R38/R39. (`groundmat.ts`, `fx.ts`, `scene.ts`, `settings.ts`)
- [x] **D6 — Nghiệm thu D.** Chạy bốn preset cùng camera/seed với tám thú và VFX, trên cấu hình của D1. Đối chiếu p50/p95 CPU/GPU, VRAM ước tính, draw calls/hitch và ảnh. Kiểm tra nước/gió/băng/cổng đọc được và gameplay giữ cùng dữ liệu qua mọi preset. TC, BUILD, SUITE. Dùng H3 bổ sung và cảnh Wave 2 làm hồi quy. Phụ thuộc D5. C5 và D6 đo lại cùng nhau trước khi chốt chất lượng tích hợp. ([Báo cáo D](../docs/reviews/bigupdate/d-report.md), [metrics](../docs/reviews/bigupdate/shader-review/metrics.json))
- [x] **D7 — Sóng Gerstner, Thuyền tự hành, Chớp/Mưa xiên, Tranh sơn dầu (opt-in) & Âm thanh Procedural (Tidewright).** Triển khai 4-wave Gerstner CPU/GPU (`waves.ts`) + bọt Jacobian, SSS, glitter và vệt nước chữ V Kelvin wake cho ≤8 thuyền (`water.ts`); hệ thuyền bối cảnh tự hành né vật cản 3 tia dò, vật lý buồm/gió, chu kỳ `roam ↔ flyby` ghé ngang đảo và nhấp nhô lò xo (`boats.ts`, gộp lưới từng thuyền `mergeStatic`); nâng cấp mây parallax scud, chớp trong mây, mưa xiên theo gió (`environment.ts`) và tùy chọn hậu kỳ Kuwahara/vân vải tắt mặc định (`fx.ts`, `settings.ts`, `SettingsScreen.ts`); xây dựng soundscape & nhạc 6/8 thích ứng 100% Web Audio API (`soundscape.ts`, `audio.ts`) có gió, sóng, mưa, sấm trễ, wake thuyền và cue từng mechanic. Thêm `tidewright/` vào `.gitignore`. Kiểm tra `npm run typecheck` 0 lỗi, `tidewright-systems.test.ts` + `vietnam-maps.test.ts` **24/24 PASS**, và benchmark RTX 3050.

## Nhịp bàn giao đề xuất cho hai người

| Nhịp | A | B | Điều kiện mở nhịp sau |
|---|---|---|---|
| 0 | A0 baseline/contract/decisions | Đối chiếu ownership và input preview/ready/HUD | H0 |
| 1 | A1 modes/protocol/room | B0 spike + B4.1 và fixture wizard/profile | H1; shader spike có kết luận |
| 2 | A2 mechanics/bots | B1 nối support + B2 fur; B4 fixture tiếp tục | H2 + B-Render |
| 3 | A3 wave 1 và A3.7–A3.12 | B3 previews/lineup, C1 và D1 trên fixture | H3 bổ sung + B-Presentation |
| 4 | A4 wave 2, C2 và A5.1 | B4 và các slice tuần tự C3–C4, D2–D5 | H4 + B-UI |
| 5 | A hỗ trợ test/payload rồi A5.2 cutover | B5, C5, D6 và đo GPU tích hợp theo lịch B | H5 và báo cáo C/D |

Đây là thứ tự phụ thuộc, không phải ước lượng ngày cố định. Không chạy nhiều task cùng sửa `Match`, shared schema hoặc `scene.ts` trong một nhịp; người sở hữu làm tuần tự từng slice. Nếu một task bị chặn bởi quyết định sản phẩm, tiếp tục task độc lập còn lại thay vì tự đổi yêu cầu.
