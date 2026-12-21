# TODO Bandit Beasts V2

Theo [kế hoạch](plan.md) và [Capability map V2](../spec/capability-map-v2.md). Các checkbox ghi tiến độ triển khai. Điểm chốt dùng bằng chứng từ test, số đo và ảnh thực tế. Đường dẫn rút gọn trong mục File dùng `shared` = `packages/shared`, `server` = `apps/server`, `web` = `apps/web`. Các file sau dấu phẩy cùng thư mục hoặc module với file đứng trước, trừ khi có prefix mới.

## Lệnh và tiêu chí dùng chung

- **Test tên-suite** chạy từ `apps/server` bằng `node --import tsx test/<tên-suite>.test.ts`. Các lệnh `npm run typecheck`, `npm run build` và `npm test` chạy từ root.
- **Map gate** chạy typecheck, `vietnam-maps` (29/29 assertions) và `map-collider-parity`. Mỗi map có ảnh góc gameplay và góc thấy rõ foreground/midground/background, cùng số đo renderer; sáu map nước thêm ảnh dốc đáy và props dưới waterY. Kiểm tra spawn/drop support, các landmark/role theo spec, và khoảng nhìn không lộ void.
- **B gate** chạy typecheck, `arena-mechanics`, `modes`, `modes-codec`, `vietnam-maps`, `mechanics-lethality` và `replay`.
- **C gate** chạy typecheck, build, `tidewright-systems`, và `node --import tsx scripts/verify-render-tsl.mts` từ root. Ghi ảnh, log/timing và backend theo từng cấu hình. Dùng đầy đủ test server qua `npm test` ở cổng cuối.

## Rà soát gameplay sau rebuild

- [x] **G01 — Luồng vào trận và chế độ Cổ điển**
  - Nghiệm thu theo [spec luật và cơ chế](../spec/SPEC-mechanics-rules.md). Kiểm tra chế độ thứ năm, luật bán/cướp, 11 map cũ, giới hạn map của bốn chế độ theo vòng và vòng đời của phòng tới trận kế tiếp.
  - Xác minh bằng build, typecheck, test server và trình duyệt. Lưu ảnh và số đo tại [báo cáo G01](../docs/review/G01-gameplay-classic/report.md).

- [x] **G02 — Sương và hạt thời tiết**
  - Nghiệm thu theo [spec renderer](../spec/SPEC-render-tsl.md). Sương nền giữ chi tiết khu vực chơi, có chiều sâu, tông theo map và không phủ cảnh trong nhà. Sương do hiệu ứng gameplay vào và tan rõ ràng. Hạt tuyết, gió và mưa có viền mềm, tiết chế độ sáng.
  - Xác minh bằng typecheck, build, test renderer và ảnh đối chứng. Lưu ảnh và số đo tại [báo cáo G02](../docs/review/G02-atmospheric-fog/report.md).

- [x] **G03 — Điều khiển trong trận và vật liệu sàn**
  - Nghiệm thu theo [spec renderer](../spec/SPEC-render-tsl.md). Xác minh khóa camera, bàn phím, joystick và các nút hành động. Điều khiển tiếp tục sau cài đặt, Back trong ứng dụng và chọn Lõi. API tay cầm bị chặn vẫn cho phép gửi input bàn phím và cảm ứng.
  - Kiểm tra vật liệu sàn theo map trên WebGPU và WebGL2. Lưu ảnh đối chứng, kết quả build, test và số đo tại [báo cáo G03](../docs/review/G03-input-ground/report.md).

## A — OSM, địa hình và collider

- [x] **A01 — Mở rộng MapDef và xác nhận replay**
  - Phụ thuộc **—** · Cỡ **M** · File dự kiến shared/src/mapkit.ts, maps/seabed.ts, index.ts.
  - Nghiệm thu — Xuất SceneryLayerDef (layer, asset, pos/size/ry, solid) và SeabedDef (floorY, shallowRadius, props), giữ layers/seabed tùy chọn; resolveReplayMap tiếp tục mở dữ liệu custom và replay lịch sử.
  - Xác minh — npm run typecheck; test custommap, replay và vietnam-maps.

- [x] **A02 — Tạo dữ liệu OSM ngoại tuyến**
  - Phụ thuộc **A01** · Cỡ **M** · File dự kiến scripts/osm-extract.mts, shared/src/maps/osm/.
  - Nghiệm thu — Lưu 12 footprint theo anchor spec, tâm, bbox, scale, timestamp, phiên bản và attribution © OpenStreetMap contributors (ODbL 1.0). Chiếu equirectangular theo công thức spec và chuẩn hóa thứ tự dữ liệu; gameplay và test dùng file nội bộ.
  - Xác minh — Chạy lại từ cùng snapshot với mạng tắt; so output từng byte, schema, tọa độ mốc và hướng/trục x/z.

- [x] **A03 — Hiển thị nguồn OSM trong Credits**
  - Phụ thuộc **A02** · Cỡ **S** · File dự kiến web/src/ui/screens/, i18n/i18n-dict.ts.
  - Nghiệm thu — About/Credits hiển thị nguồn OpenStreetMap và giấy phép ODbL 1.0 qua UI hiện tại.
  - Xác minh — Mở Credits bằng vi/en/zh/ja/ko, xác nhận dòng attribution và link.

- [x] **A04 — Lắp scenery và collider từ dữ liệu chung**
  - Phụ thuộc **A01** · Cỡ **M** · File dự kiến shared/src/maps/colliders.ts, shared/src/mapkit.ts, server/src/game/match.ts, web/src/engine/scene.ts.
  - Nghiệm thu — Dùng chung transform/kích thước cho box, compound-box, ramp và vật động. Gắn solid role cho scenery; cho phép phụ kiện nhỏ, seabed và horizon không va chạm. Bố trí playable ±24–36 m với outY, midground ±36–85 m, horizon ±85–320 m theo spec.
  - Xác minh — Fixture có góc xoay, dốc, compound và lớp non-solid. So mesh thực sau transform với collider Rapier và kiểm tra số collider tạo.

- [x] **A05 — Tạo bộ kiểm tra collider và ngân sách map**
  - Phụ thuộc **A04** · Cỡ **M** · File dự kiến server/test/map-collider-parity.test.ts, server/test/run-all.mjs, web/src/engine/scene.ts.
  - Nghiệm thu — Đối chiếu AABB lệch ≤0,08 m hai chiều giữa hình học render và Rapier; sweep tường/trụ/rail/landmark với 0 xuyên vật cản, kiểm tra collider động và patch Blender chồng. Đo browser riêng theo tổng ≤45, background ≤12, seabed ≤8 draw calls, ≤120k static tris.
  - Xác minh — Chạy map-collider-parity với fixture đúng/sai để chứng minh test bắt được sai lệch; thu số liệu renderer theo map và đăng ký test mới trong runner.

- [x] **A06 — Cam Ranh — bến và drydock**
  - Phụ thuộc **A02, A05** · Cỡ **M** · File dự kiến shared/src/maps/cam_ranh_sub.ts, web/public/assets/.
  - Nghiệm thu — Dựng cầu tàu/phao, hull và conning tower, dãy núi/đảo; dùng compound hull, bollard box và bãi san hô/đá/cát/xích neo. Giữ deck cao và đường đến nơi trú.
  - Xác minh — Map gate; chụp bến, drydock, chân trời và đáy; kiểm tra spawn, chỗ trú và collider.

- [x] **A07 — Hạ Long — karst và cầu gỗ**
  - Phụ thuộc **A02, A05** · Cỡ **M** · File dự kiến shared/src/maps/ha_long_bay.ts, web/public/assets/.
  - Nghiệm thu — Dựng bến nổi/thuyền, cầu gỗ sập giữa nền karst, horizon đá vôi; thêm limestone shelf, san hô/cỏ biển/đá; bỏ overlay cũ.
  - Xác minh — Map gate; chụp toàn vịnh và dưới nước, sweep chân karst và cầu ở trạng thái nguyên/sập.

- [x] **A08 — Cầu Vàng — cầu cong và trụ chắn gió**
  - Phụ thuộc **A02, A05** · Cỡ **M** · File dự kiến shared/src/maps/golden_bridge.ts, web/public/assets/.
  - Nghiệm thu — Dựng lối đi cong và tay đá bằng compound, trụ cover: true, núi Bà Nà, chóp làng Pháp và cáp treo phía xa.
  - Xác minh — Map gate; thử lối đi và tiếp cận bóng gió từ open lane; chụp góc dọc cầu và phía ngoài.

- [x] **A09 — Fansipan — đường bậc lên đỉnh**
  - Phụ thuộc **A02, A05** · Cỡ **M** · File dự kiến shared/src/maps/fansipan_peak.ts, web/public/assets/.
  - Nghiệm thu — Dựng bậc/ramp, cờ cầu nguyện, stupa, cột cờ, chóp 3143m và nhiều lớp Hoàng Liên Sơn; giữ deck đủ chỗ cho ice_cycle.
  - Xác minh — Map gate; test ramp lên đỉnh, chụp lối lên và biển mây.

- [x] **Checkpoint A1** — 4 map đợt 1 qua Map gate; người dùng duyệt bộ ảnh Cam Ranh, Hạ Long, Cầu Vàng, Fansipan cùng số đo trước khi sang A10.

- [x] **A10 — Cái Răng — cụm ghe và bến nổi**
  - Phụ thuộc **A06–A09; checkpoint A1** · Cỡ **M** · File dự kiến shared/src/maps/cai_rang_market.ts, web/public/assets/.
  - Nghiệm thu — Bố trí ghe/sampan, cây bẹo, thùng hàng, bến, nhà sàn/cầu; bề mặt ghe và bến dùng box. Đáy có cát bùn, gỗ chìm và bèo.
  - Xác minh — Map gate; kiểm tra bước qua ghe/bến và collider ghe khi bob/drift; chụp cụm ghe và đáy.

- [x] **A11 — Hội An — bến sông và Chùa Cầu**
  - Phụ thuộc **A06–A09; checkpoint A1** · Cỡ **M** · File dự kiến shared/src/maps/hoi_an_lantern.ts, web/public/assets/.
  - Nghiệm thu — Dựng Chùa Cầu, mặt tiền vàng, đèn lồng, mái xa và hai bến; giữ carry ramp và lối thoát lên cao khi lũ, thêm đá sông/lá nổi/bèo, bỏ overlay cũ.
  - Xác minh — Map gate; chạy carry ramp và bến Tây/Đông, chụp phố sông và đáy.

- [x] **A12 — Bến Thành — bốn cổng và lối quầy**
  - Phụ thuộc **A06–A09; checkpoint A1** · Cỡ **M** · File dự kiến shared/src/maps/ben_thanh_hall.ts, web/public/assets/.
  - Nghiệm thu — Dựng tháp đồng hồ phía nam, bốn cổng vòm, quầy ba trục và giàn mái; ngoại cảnh Quách Thị Trang. Khớp collider chân cổng và quầy, giữ lối giữa cho carrier.
  - Xác minh — Map gate; chụp từ cổng nam và trong sảnh, sweep bốn cổng, thử mang đồ qua lối giữa.

- [x] **A13 — Bến Tre — xưởng và bến Hàm Luông**
  - Phụ thuộc **A06–A09; checkpoint A1** · Cỡ **M** · File dự kiến shared/src/maps/ben_tre_factory.ts, web/public/assets/.
  - Nghiệm thu — Dựng băng chuyền hai tầng, ramp, vòm gạch, bàn, bến và bờ dừa; đáy có đá, vỏ dừa và bèo.
  - Xác minh — Map gate; thử ramp với carrier ở hai tầng, chụp xưởng, bến và đáy.

- [x] **Checkpoint A2** — 4 map đợt 2 qua Map gate cùng hồi quy đợt 1; người dùng duyệt ảnh Cái Răng, Hội An, Bến Thành, Bến Tre trước khi sang A14.

- [x] **A14 — Mỹ Đình — sân, cầu môn và khán đài**
  - Phụ thuộc **A10–A13; checkpoint A2** · Cỡ **M** · File dự kiến shared/src/maps/my_dinh_arena.ts, web/public/assets/.
  - Nghiệm thu — Dựng sân/vạch phạt, hai cầu môn, ghế, đèn, giàn mái, khán đài và skyline; khớp khung thành, perimeter và ghế với collider.
  - Xác minh — Map gate; sút bóng qua hai cầu môn, sweep perimeter; chụp từ mặt sân lên khán đài.

- [x] **A15 — Ga Hà Nội — ray đôi và sân ga**
  - Phụ thuộc **A10–A13; checkpoint A2** · Cỡ **M** · File dự kiến shared/src/maps/hanoi_station.ts, web/public/assets/.
  - Nghiệm thu — Dựng ray đôi, toa than và chặn bánh, trụ/mái sân ga, mặt tiền và đồng hồ Ga Hà Nội; giữ lối chơi trên platform.
  - Xác minh — Map gate; sweep toa/chặn bánh và thử tiếp cận các platform; chụp ray và mặt tiền.

- [x] **A16 — Huế — Ngọ Môn và hào sen**
  - Phụ thuộc **A10–A13; checkpoint A2** · Cỡ **M** · File dự kiến shared/src/maps/hue_citadel.ts, web/public/assets/.
  - Nghiệm thu — Dựng Ngọ Môn năm vòm, lan can sân Thái Hòa, cầu qua hào, thành và Kỳ Đài; thêm đá, sen/bèo và seabed hào.
  - Xác minh — Map gate; kiểm tra qua cầu và lane trong sân; chụp cổng, tường thành và đáy hào.

- [x] **A17 — Landmark 81 — sky-deck và tháp**
  - Phụ thuộc **A10–A13; checkpoint A2** · Cỡ **M** · File dự kiến shared/src/maps/landmark_81.ts, web/public/assets/.
  - Nghiệm thu — Dựng sàn kính vỡ, khung thép, thang thoát, lounge, đỉnh bó tre và skyline ven sông; khớp frame và từng tấm sàn với collider.
  - Xác minh — Map gate; chụp sàn và skyline, thử cạnh tấm kính và elevator frame trước/sau khi vỡ.

- [x] **Checkpoint A3** — Cả 12 map qua Map gate và production build; người dùng duyệt ảnh Mỹ Đình, Ga Hà Nội, Huế, Landmark 81. Kiểm đủ 6 seabed, 12 footprint, attribution trong Credits (A03), 24 cặp canonical và xác nhận overlay Wave 1/2 đã rời khỏi map chính thức; chốt trước B01.

## B — Luật chơi và vật lý

- [x] **B01 — Đưa lực môi trường vào steering**
  - Phụ thuộc **A17; checkpoint A3** · Cỡ **M** · File dự kiến shared/src/mechanics.ts, server/src/game/mechanics-engine.ts, match.ts.
  - Nghiệm thu — playerEnv trả windVel/tractionMul/submerged/submergeRatio. Bước steering cộng drift và áp traction vào tăng/giảm tốc; tránh cộng impulse lặp hoặc triệt gió cùng tick; phụ thuộc MechanicDef.
  - Xác minh — Test arena-mechanics và fixture tick cho input, thả input và lực kết hợp.

- [x] **B02 — Mô phỏng ngập nước và hiệu chỉnh tide**
  - Phụ thuộc **B01** · Cỡ **M** · File dự kiến server/src/game/mechanics-engine.ts, shared/src/maps/cam_ranh_sub.ts, hoi_an_lantern.ts, server/test/mechanics-lethality.test.ts.
  - Nghiệm thu — Xử lý drag dọc/buoyancy và traction wading ~0,55 khi feet dưới waterY và safeY; tích lũy 2,5s mặc định, ~1,25s khi đầu sâu >1 m. Cả cam_tide/hoai_flood đạt peakY ≥ lowDeckY + standing head height + 0,35 m và holdSec ≥ drownSec + 2s; có đường thoát tới safeY.
  - Xác minh — Fixture Rapier đo tỷ lệ tới 1 trong drownSec + 0,5s ở peak, ca nước sâu và ca lên cao/thoát nước. Kiểm tra ray/sweep để leo được tới safeY.

- [x] **B03 — Áp hậu quả drowning theo mode**
  - Phụ thuộc **B02** · Cỡ **M** · File dự kiến server/src/game/match.ts, modes/mode-engine.ts, server/test/mechanics-lethality.test.ts.
  - Nghiệm thu — Last Stand và Chaos Lab loại đến hết round, rơi đồ đang cầm; Team Score và Heist Rush rơi bóng/kho báu tại chỗ và respawn 3s tại safe team spawn. Drowned chỉ phát sinh một lần và timer được xóa khi kết thúc vòng hoặc respawn.
  - Xác minh — Test đủ bốn mode, vị trí rơi đồ, thời điểm respawn, high-ground survivor và reset lặp; dùng fixture nếu mode không có tide trong map pool.

- [x] **B04 — Mở rộng codec và giữ replay cũ**
  - Phụ thuộc **B02** · Cỡ **M** · File dự kiến shared/src/codec.ts, mechanics-codec.ts, server/test/modes-codec.test.ts, server/test/replay.test.ts.
  - Nghiệm thu — submergeRatio tùy chọn, lượng tử hóa 0..255 và có bitflag theo layout binary. Snapshot JSON giải ra cùng nghĩa; historical snapshot/replay thiếu trường hoặc bitflag giải ra 0 và không lệch offset.
  - Xác minh — Round-trip min/max/mid, nhiều player trộn cũ/mới, trường liền sau và replay fixture ghi trước thay đổi.

- [x] **B05 — Hiển thị mặt nước và hiểm nguy trên client**
  - Phụ thuộc **B03, B04** · Cỡ **M** · File dự kiến web/src/engine/scene.ts, ui/hud/mode-hud.ts, i18n/i18n-dict.ts, styles/mode-hud.css.
  - Nghiệm thu — Nội suy snapshot ở 60 Hz và giữ mặt nước theo server ±0,05 m trong chuyển pha. HUD Kenney có breath/danger ring, countdown, banner nước dâng/gió theo snapshot và vi/en/zh/ja/ko; reset khi hồi sinh, replay seek hoặc đổi map.
  - Xác minh — Chơi Cam Ranh/Hội An qua warning, peak, recede và respawn; so waterY tại timestamp tương ứng; kiểm tra cả 5 locale.

- [x] **Checkpoint B1** — Chạy arena-mechanics, modes-codec, replay và lethality; so snapshot server với HUD và nước trên client.

- [x] **B06 — Hiệu chỉnh gió và bóng chắn**
  - Phụ thuộc **B01** · Cỡ **M** · File dự kiến server/src/game/mechanics-engine.ts, shared/src/maps/golden_bridge.ts, web/src/engine/scene.ts, server/test/mechanics-lethality.test.ts.
  - Nghiệm thu — Open lane drift ≥6 m hoặc bị đẩy khỏi cầu; sau trụ cover: true drift <0,5 m. Hiện streak, lá và cờ/rèm theo dir/force, với vùng lặng sau trụ.
  - Xác minh — Cùng điều kiện spawn/input, đo displacement và đọc pha hazard; ghi hình open lane và sau trụ. C10 xác minh lại trên TSL.

- [x] **B07 — Hiệu chỉnh ma sát băng**
  - Phụ thuộc **B01** · Cỡ **M** · File dự kiến server/src/game/mechanics-engine.ts, shared/src/maps/fansipan_peak.ts, server/test/mechanics-lethality.test.ts.
  - Nghiệm thu — Fansipan active traction ≤0,35; khi nhả input trượt ≥2,2× idle trên cùng mặt sàn và cùng tốc độ đầu.
  - Xác minh — Đo quãng dừng active/idle bằng tick Rapier; kiểm tra sang phase idle trở lại và ghi dấu hiệu frost/snow để C10 đối chiếu.

- [x] **B08 — Kiểm tra cầu và sàn kính sập**
  - Phụ thuộc **A07, A17, B01** · Cỡ **M** · File dự kiến server/src/game/mechanics-engine.ts, shared/src/maps/ha_long_bay.ts, landmark_81.ts, server/test/arena-mechanics.test.ts.
  - Nghiệm thu — Cầu Hạ Long và panel Landmark 81 warn ≥2s với rung/nứt rồi mới rơi collider. Qua cầu khi còn nguyên và không kẹt ở mép panel vỡ; reset phục hồi sàn.
  - Xác minh — Test warning, active, collider và reset hai lần; kiểm tra hình ảnh nứt/rụng trong match.

- [x] **B09 — Đồng bộ chuyển động ghe Cái Răng**
  - Phụ thuộc **A10, B01** · Cỡ **M** · File dự kiến shared/src/mechanics.ts, server/src/game/mechanics-engine.ts, web/src/engine/scene.ts, server/test/arena-mechanics.test.ts.
  - Nghiệm thu — Quỹ đạo bobAmp và driftOutPerSec của Last Stand khớp kinematic collider, mặt ghe render và carry velocity của người đứng trên ghe.
  - Xác minh — So tâm và deck qua nhiều chu kỳ nổi/trôi theo tick; replay nối lại vẫn cho vị trí đúng.

- [x] **B10 — Nối cảnh báo với đường đi của bot**
  - Phụ thuộc **B02, B06, B07** · Cỡ **M** · File dự kiến server/src/game/bots.ts, bot-policy.ts, server/test/mechanics-lethality.test.ts.
  - Nghiệm thu — Bot rời low deck tới safeY và tìm sau trụ ngay từ warning; trở lại ưu tiên mode khi hết nguy hiểm. Giữ bot push, pass/shoot, smash/extract, thích nghi mutator theo mode.
  - Xác minh — Chạy seed cố định trên Cam Ranh, Hội An và Cầu Vàng; theo dõi đường đi, sống sót và quay lại objective.

- [x] **Checkpoint B2** — Chạy arena-mechanics và lethality; lưu kết quả displacement, stopping distance, cầu/sàn sập, ghe và đường bot.

- [x] **B11 — Nghiệm thu mục tiêu Team Score và score_ball**
  - Phụ thuộc **B03, B09** · Cỡ **M** · File dự kiến server/src/game/mechanics/score-ball.ts, modes/mode-engine.ts, server/test/modes.test.ts.
  - Nghiệm thu — Hai đội, mỗi đội 3 hoặc 2 người. Trận kéo dài 180 giây và thêm tối đa 30 giây Golden Score nếu hòa. MapDef điều khiển mục tiêu (mặc định 100, Mỹ Đình 5 bàn). Kiểm tra goal trigger, net bounce, carry/throw, reset giữa sân, carrier trên băng chuyền và điểm cao nhất lúc hết giờ.
  - Xác minh — Test theo matrix: Mỹ Đình, Ga Hà Nội, Bến Thành, Huế, Landmark 81, Bến Tre. Thử ghi bàn, hết giờ, hòa, KO và drowning.

- [x] **B12 — Nghiệm thu Heist Rush và escape_gate**
  - Phụ thuộc **B03, B09** · Cỡ **M** · File dự kiến server/src/game/mechanics-engine.ts, modes/mode-engine.ts, server/test/modes.test.ts, server/test/arena-mechanics.test.ts.
  - Nghiệm thu — 4v4/4×2, 3×90s, điểm loot nhỏ +5..+15/chest +40, tổng điểm và overtime khi hòa; chỉ cổng active nhận loot, respawn 3s. Khớp collider/trigger với lối carrier và lịch xoay cổng.
  - Xác minh — Thử Bến Tây/Đông Hội An, platform Ga Hà Nội, bốn cổng Bến Thành, Ngọ Môn, thang Landmark 81 và bến Bến Tre; test rơi đồ và cổng inactive.

- [x] **B13 — Nghiệm thu luật Last Stand**
  - Phụ thuộc **B03, B09** · Cỡ **M** · File dự kiến server/src/game/modes/mode-engine.ts, match.ts, server/test/modes.test.ts.
  - Nghiệm thu — Bốn đội một người hoặc ba đội hai người. Vòng 90 giây, vòng bo bắt đầu thu hẹp từ giây 50, đội trụ cuối nhận một sao, đội đạt ba sao thắng. Choáng tối đa 2 giây. Thủy triều cảnh báo ở giây 12, dâng từ giây 16, lặp mỗi 38 giây. Vũ khí rơi thành cụm ngẫu nhiên từ giây 5 và lặp mỗi 18 giây nếu còn chỗ an toàn. Camera theo đồng đội còn sống rồi chuyển sang đối thủ.
  - Xác minh — Kiểm tra hai thể thức, cutoff vòng bo, vòng hòa, loại khi ngập, đợt vũ khí, camera và trận kết thúc ở sao thứ ba.
  - Xem [báo cáo thay đổi gameplay và cẩm nang](../docs/review/gameplay-round-formats/report.md).

- [x] **B14 — Nghiệm thu luật Chaos Lab**
  - Phụ thuộc **B03, B07** · Cỡ **M** · File dự kiến server/src/game/modes/mode-engine.ts, match.ts, server/test/modes.test.ts.
  - Nghiệm thu — 4×2, 3 vòng 90s với 1–2 mutator, lọc 4→3→2→Champion. Giữ tie-break theo survival/score, loại khóa round và rơi loot/prop; mutator stack chạy cùng hazard.
  - Xác minh — Test trình tự loại, tie-break, reset giữa rounds và fixture ngập khi chồng slippery_floor hoặc low_gravity.

- [x] **B15 — Kiểm tra reset mechanics và replay xuyên vòng**
  - Phụ thuộc **B04, B08, B11, B12, B13, B14** · Cỡ **M** · File dự kiến server/src/game/mechanics-engine.ts, server/test/arena-mechanics.test.ts, server/test/replay.test.ts.
  - Nghiệm thu — reset(round) xóa timer, phục hồi floor, reset bóng/cổng và trạng thái về round mới. Gọi lặp không nhân đôi collider hoặc objective event.
  - Xác minh — Chạy ít nhất hai vòng liên tiếp, test reset lặp, replay seek trước/sau đổi round; xác nhận replay thiếu field mới.

- [x] **B16 — Đóng ma trận 12 map và 24 cặp hợp lệ**
  - Phụ thuộc **B05, B06, B07, B08, B09, B10, B11, B12, B13, B14, B15** · Cỡ **S** · File dự kiến server/test/vietnam-maps.test.ts, server/test/run-all.mjs.
  - Nghiệm thu — Ghi kết quả 12 hàng theo matrix mechanics trong spec và 24 cặp canonical trên 4 mode; đủ 7 mechanics và nhánh mode từ fixture. Đăng ký mechanics-lethality vào runner mặc định.
  - Xác minh — Chạy B gate và npm test; lưu seed, mode/format, map, phase và kết quả ngưỡng vật lý.

- [x] **Checkpoint B3** — Chạy B gate và npm test; đối chiếu 12 map theo matrix và đủ 4 mode × format hợp lệ, sau đó chuyển C.

## C — R3F, WebGPU và TSL

- [x] **C01 — Chốt baseline và các lối rollback**
  - Phụ thuộc **B16; checkpoint B3** · Cỡ **M** · File dự kiến web/package.json, web/tsconfig.json, package-lock.json, web/src/main.ts.
  - Nghiệm thu — Ghi commit baseline sạch và tag bb/ver-2-pre-tsl trước merge C. Dùng React/DOM 19, R3F 9, Drei 10, Three ≥0.174 theo spec, kiểm tra versions/types/lockfile với demo. Cả ?renderer=legacy và VITE_RENDERER_LEGACY=1 mở scene.ts.
  - Xác minh — npm run typecheck và npm run build; boot legacy bằng từng switch và đối chiếu baseline.

- [x] **C02 — Khởi tạo GameCanvas và phục hồi backend**
  - Phụ thuộc **C01** · Cỡ **M** · File dự kiến web/src/r3f/GameCanvas.tsx, web/src/main.ts, scripts/verify-render-tsl.mts.
  - Nghiệm thu — Probe navigator.gpu/adapter trong thời gian hữu hạn. Boot WebGPU thực hoặc forceWebGL: true khi thiếu GPU, timeout, init lỗi hoặc device lost; khôi phục scene và dọn context cũ khi đổi backend.
  - Xác minh — Chạy smoke với GPU thật, forced WebGL2, adapter timeout và device loss; log backend và console/page/shader errors.

- [x] **C03 — Nối gameplay qua WorldScene**
  - Phụ thuộc **C02** · Cỡ **M** · File dự kiến web/src/r3f/WorldScene.tsx, web/src/engine/scene.ts, web/src/main.ts.
  - Nghiệm thu — Giữ entry points đang dùng của GameScene, bao gồm setRoom, applyMap, renderFrame và dispose theo adapter spec; dùng refs/useFrame cho snapshot và kiểm tra không có render React mỗi tick. Giữ input, prediction, audio, HUD, replay.
  - Xác minh — Trace mount → match → đổi map → replay → dispose trên cả hai backend; dùng React Profiler và so state/input/audio với legacy.

- [x] **C04 — Chuyển Lobby và Lineup lên stage chung**
  - Phụ thuộc **C03** · Cỡ **M** · File dự kiến web/src/engine/lineup-stage.ts, lineup-decor.ts, web/src/r3f/WorldScene.tsx.
  - Nghiệm thu — Lobby/Lineup dùng GameCanvas chính; giữ camera, skin, VFX và thao tác chọn beast khi chuyển lobby ↔ match.
  - Xác minh — Đổi mode/lobby/match lặp lại, kiểm tra một context chính và không mất audio/input.

- [x] **C05 — Chuyển các preview sang hàng đợi dùng chung**
  - Phụ thuộc **C03** · Cỡ **M** · File dự kiến web/src/engine/preview-queue.ts, preview-harness.ts, catalog-preview.ts, mode-preview.ts, loot-thumbs.ts, thumbs.ts.
  - Nghiệm thu — Shop, Inventory/Locker, Catalog và Mode previews dùng một offscreen target với queue tuần tự; giữ thumbnail, hủy job cũ khi đổi màn hình và giải phóng target khi kết thúc.
  - Xác minh — Chạy test preview-queue và preview-b0; mở/đóng nhanh các màn hình trên hai backend, so hình và đếm context/render target.

- [x] **Checkpoint C1** — Hai backend chạy match/lobby/preview; rollback qua query và env đều mở legacy. Đính kèm trace boot, timeout/device loss và Profiler.

- [x] **C06 — Render seabed và sóng Gerstner**
  - Phụ thuộc **C03, A17** · Cỡ **M** · File dự kiến web/src/r3f/WaterTSL.tsx, SeabedScene.tsx, web/src/engine/waves.ts.
  - Nghiệm thu — Dùng 8 sóng Gerstner, normal giải tích và tham số CPU parity với ghe; seabed có slope và vật thể đúng vị trí trên sáu map; mặt nước dùng snapshot và giữ lệch ≤0,05 m.
  - Xác minh — Test tidewright-systems, so mẫu height/normal với CPU tại cùng thời điểm và chụp một điểm nông, một điểm sâu trên từng map nước.

- [x] **C07 — Thêm depth foam, caustics và refraction**
  - Phụ thuộc **C06** · Cỡ **M** · File dự kiến web/src/r3f/WaterTSL.tsx, SeabedScene.tsx.
  - Nghiệm thu — Depth foam ôm đảo/đá/bến/ghe; có Worley caustics, ramp turquoise nông→sâu, bóng mềm và refraction nhẹ. WebGL2 vẫn có foam/caustics/shadows và tự dùng Fresnel khi không cấp được refraction target.
  - Xác minh — Chụp sáu map nước trên hai backend; mô phỏng lỗi cấp target và đối chiếu ripple, shore foam, bóng, màu và seabed.

- [x] **C08 — Thêm wake cho ghe và vật chuyển động**
  - Phụ thuộc **C06, C07** · Cỡ **S** · File dự kiến web/src/r3f/WaterTSL.tsx, web/src/engine/waves.ts.
  - Nghiệm thu — Wake Kelvin chữ V và ripple đi theo hướng/tốc độ vật thể, giới hạn MAX_WAKE_BOATS = 8; đối tượng đứng yên hoặc giải phóng ngừng tạo wake.
  - Xác minh — Thử đứng yên, đổi hướng, dỡ vật và ≥9 nguồn wake; xem cùng pha ở hai backend.

- [x] **Checkpoint C2** — Tidewright pass; có bộ ảnh 6 map nước ở hai backend, kiểm cả refraction fallback và waterY sync.

- [x] **C09 — Dựng lịch ngày đêm cho 12 map**
  - Phụ thuộc **C03** · Cỡ **M** · File dự kiến web/src/r3f/SkyWeatherTSL.tsx, WorldScene.tsx.
  - Nghiệm thu — Dùng đầy đủ lịch per-map trong spec, gồm sunsetRatio/nightRatio, mặt trời/trăng, gradient chuyển liên tục, mây nhiều lớp và hướng sáng/bóng.
  - Xác minh — Chụp preset mặc định của 12 map ở hai backend, ghi thời gian trong scene, hướng light và tỷ lệ sunset/night theo bảng spec.

- [x] **C10 — Đồng bộ weather với hazard**
  - Phụ thuộc **C07, C09, B05, B06, B07, B08** · Cỡ **M** · File dự kiến web/src/r3f/SkyWeatherTSL.tsx, WorldScene.tsx, WaterTSL.tsx.
  - Nghiệm thu — Render mưa xiên/wetness, tuyết/frost theo ice_cycle, gió/cờ/lá theo dir/force và khoảng lặng sau trụ Cầu Vàng, sét khi storm. Giữ các hiệu ứng riêng trong bảng atmosphere như mist, spray, haze, splash và steam.
  - Xác minh — Replay cùng pha warning/active/idle, chụp Day/Sunset/Night/Rain/Storm/Wind và đối chiếu effects với snapshot trên hai backend.

- [x] **C11 — Chuyển fur và skin sang NodeMaterial**
  - Phụ thuộc **C04, C05** · Cỡ **M** · File dự kiến web/src/r3f/AnimalFurTSL.ts, web/src/engine/fur-shell.ts, skin-shader.ts.
  - Nghiệm thu — Giữ base plush, bb-skin-v3 patterns/rim và loại trừ mắt/mũi/phụ kiện; Low/mobile 0 shells, Medium 3, High/Ultra 5 theo tier. VFX một ô vẫn hoạt động ở gameplay, stage và preview.
  - Xác minh — So ảnh beast/skin/VFX giữa legacy, WebGPU và WebGL2 qua các tier; kiểm tra shader, eye/nose/accessory mask và preview.

- [x] **C12 — Ghép post-processing theo tier**
  - Phụ thuộc **C07, C09** · Cỡ **M** · File dự kiến web/src/r3f/PostFxTSL.tsx, GameCanvas.tsx, web/src/state/settings.ts.
  - Nghiệm thu — Graph scene pass + bloom + grading + ACES Filmic + vignette; Low tắt bloom và SSR, Medium có refraction/caustics/bloom nhẹ và SSR tắt, High/Ultra có SSR trên WebGPU, Ultra mây/SSR chi tiết hơn. WebGL2 dùng planar/env-map, giữ grading và tone mapping.
  - Xác minh — Chuyển đủ 4 tier trên 2 backend, đối chiếu settings/DPR, reflections, foam và bóng; kiểm tra teardown và restart.

- [x] **C13 — Chạy audit hai backend và hồi quy ứng dụng**
  - Phụ thuộc **C05, C08, C10, C11, C12** · Cỡ **M** · File dự kiến scripts/verify-render-tsl.mts, web/src/r3f/.
  - Nghiệm thu — Audit 12 map atmosphere, 6 map nước, secondary views và cả hai rollback switch. Ghi backend thực, 0 shader/console/page errors và số tài nguyên trở về baseline sau lặp map/preview/unmount; đối chiếu ngân sách và FPS Medium 1080p.
  - Xác minh — C gate; kiểm tra skin/VFX, Shop/Inventory/Market, Streamer Studio/OBS, 5 locale, input, audio và replay. Ghi GPU/browser, scene/preset, số đo và ảnh cho người dùng duyệt.

- [x] **Checkpoint C cuối** — C gate và npm test pass; 12 map trên hai backend, đủ preset, log hiệu năng và disposal, hồi quy UI/economy/stream. Người dùng duyệt ảnh trước khi gỡ demo.

- [x] **C14 — Dọn demo sau xác minh**
  - Phụ thuộc **C13; checkpoint C cuối** · Cỡ **S** · File dự kiến demos/water-tsl/.
  - Nghiệm thu — Dọn sandbox water-tsl khi các bằng chứng dual-backend và review trong @bb/web đã hoàn tất. Kiểm tra references sau khi gỡ.
  - Xác minh — npm run typecheck; npm run build; chạy lại verify-render-tsl trên hai backend.
  - Kết quả — Đã gỡ demo sau khi duyệt. C gate exit 0 trên WebGPU và WebGL2 với 12 map và 6 cảnh nước mỗi backend. Typecheck, build, Tidewright 3/3 và toàn bộ 76 suite đều qua. [Báo cáo, log và ảnh C14](../docs/review/C14-water-tsl-cleanup/report.md).


## Phase D — Giao diện, HUD & Bộ Asset UI Riêng (`SPEC-ui-kit.md`)

**Phong cách chốt:** Style 3 — **Frosted Crystal Glass** (*Apple Arcade · Genshin-Lite*) + **Logo `BANDIT BEASTS` nâng cấp** + **Game-Grade UI Juice** + **73 Icon SVG riêng (kể cả 17 icon `ed-*` Editor)** + **Căn tâm hình học ≤ 1px**.

### D01–D03: Nền tảng Design System & Bộ Asset `bb-ui` (Checkpoint D1)

- [x] **D01 — Design Tokens, Motion Primitives & Frosted Crystal Surfaces**
  - *Mô tả:* Tạo hệ thống token, animation game-grade (deformable press, overshoot rebound, diagonal sheen, combat flash, `reduceMotion`) và bề mặt kính mờ pha lê (`bb-tokens.css`, `bb-motion.css`, `bb-surfaces.css`) thay thế nền tảng `kenney.css` / `kenney-surfaces.css`.
  - *File chính:* `apps/web/src/styles/bb-tokens.css`, `apps/web/src/styles/bb-motion.css`, `apps/web/src/styles/bb-surfaces.css`, `apps/web/src/styles/index.css`.
  - *Tiêu chí nghiệm thu:* Có đủ 6 biến thể màu ngữ nghĩa (`mint`, `gold`, `sky`, `coral`, `berry`, `crystal`), đủ 4 trạng thái `default/hover/active/disabled` + `focus-visible`, tắt sạch animation lặp khi `prefers-reduced-motion` hoặc `body.reduce-motion`.
  - *Xác minh:* `npm run typecheck -w @bb/web`; `npm run build -w @bb/web`.

- [x] **D02 — Bộ 73 Icon SVG Đa Lớp (`bb-ui/icons/`) + API `icons.ts` & `motion.ts`**
  - *Mô tả:* Thiết kế bộ SVG sprite thống nhất `apps/web/public/assets/bb-ui/icons/bb-icons.svg` (56 icon game riêng không alias chắp vá + 17 icon `ed-*` Editor, nét `24×24`, tương phản ≥ 4.5:1) và nâng cấp `apps/web/src/ui/icons.ts` + `apps/web/src/ui/motion.ts` hỗ trợ action-triggered animations (`spin`, `lunge`, `glint`, `shake`, `pulse`, `stamp`).
  - *File chính:* `apps/web/public/assets/bb-ui/icons/bb-icons.svg`, `apps/web/src/ui/icons.ts`, `apps/web/src/ui/motion.ts`.
  - *Tiêu chí nghiệm thu:* 73/73 icon hiển thị sắc nét ở `16px–40px`, không còn bất kỳ alias chắp vá nào (`crown`, `chest`, `shield`, `bolt`, `clock`, `dice`, `shirt`, `wind`, 7 skill icons đều có hình riêng), `hydrateIcons()` hoạt động 100% tương thích ngược.
  - *Xác minh:* `npm run typecheck -w @bb/web`; test render bảng 73 icon trên nền sáng + nền tối.

- [x] **D03 — Bộ Keycaps Cơ 3D, 9 Huy Chương & `bb-ui/manifest.json`**
  - *Mô tả:* Xây dựng component/SVG keycap cơ 3D tự co giãn (`whitespace-nowrap`, `min-width`, trạng thái `.is-pressed` phản hồi `keydown`/`keyup` thật), thiết kế 9 huy chương Bandit Beasts riêng (`apps/web/public/assets/bb-ui/medals/medal1..9.svg`) kèm ánh kim quét, và tạo `apps/web/public/assets/bb-ui/manifest.json`.
  - *File chính:* `apps/web/public/assets/bb-ui/medals/`, `apps/web/public/assets/bb-ui/manifest.json`, `apps/web/src/ui/icons.ts`, `apps/web/src/state/keybinds.ts`.
  - *Tiêu chí nghiệm thu:* Mọi phím (`WASD`, `SPACE`, `SHIFT`, `CTRL`, `E`, `F`, `LMB`, `RMB`, `TAB`, `1-9`) không bao giờ tràn/cắt chữ; 9 huy chương đồng bộ phong cách; `manifest.json` liệt kê đủ 100% asset.
  - *Xác minh:* `npm run typecheck -w @bb/web`; `npm run build -w @bb/web`.

- [x] **Checkpoint D1 (Sau D01–D03):**
  - `npm run typecheck` & `npm run build` PASS 0 lỗi; chụp bảng trưng bày 73 icon + nút + keycaps + 9 huy chương lưu tại `docs/review/ui-kit/checkpoint-d1/` để duyệt chất lượng asset trước khi áp lên toàn bộ màn hình.

### D04–D06: Màn hình Menu, Lobby, Shop & Settings (Checkpoint D2)

- [x] **D04 — Title Hub, Logo `BANDIT BEASTS` Nâng Cấp & Thanh Bottom Bar Đối Xứng**
  - *Mô tả:* Áp **Frosted Crystal Glass** lên Title Hub (1 CTA chính `CHƠI NGAY` + menu kính mờ trái + 2 thẻ phải cân bằng lề `24px`), nâng cấp Logo 2 tầng `.hub-brand .logo` (giữ `.lch` wave + 4 sao `.logo-sparks`, nâng cấp khối 3D + ánh kim chéo + `.logo-aura` pha lê) và thanh Bottom Bar đồng nhất.
  - *File chính:* `apps/web/index.html`, `apps/web/src/styles/screens.css`, `apps/web/src/styles/bottom-bar.css`.
  - *Tiêu chí nghiệm thu:* Lề trái/phải = `24px` (desktop) / `14px` (mobile); Logo căn chính tâm (`|centerX - W/2| ≤ 1px`); 0 tràn chữ ở 5 ngôn ngữ (`vi/en/zh/ja/ko`).
  - *Xác minh:* `npm run build`; chụp Title Hub ở `1280×720`, `1440×900`, `390×844`.

- [x] **D05 — Mode Wizard, Lobby, Lineup & Map/Augment Vote**
  - *Mô tả:* Cải tạo Mode Wizard (`#play`), Lobby (`#lobby`), thanh chọn thú/skin Lineup (`#lineupDock`, `#lineupRoster`, `#lineupCountdown`), màn hình Vote Map (`#mapVoteScr`) và màn hình chọn Lõi nâng cấp (`#vote`) bằng lưới đối xứng `1fr auto 1fr` và thẻ pha lê.
  - *File chính:* `apps/web/src/styles/mode-wizard.css`, `apps/web/src/styles/lineup.css`, `apps/web/src/styles/screens.css`, `apps/web/src/ui/screens/LobbyScreen.ts`.
  - *Tiêu chí nghiệm thu:* Thanh header Lobby (nút rời phòng – mã phòng/đếm ngược – chế độ) căn giữa tuyệt đối (`≤ 1px`); 27 avatar chibi hiển thị sắc nét; `#btnStart` / `Pick Beast` hoạt động nguyên vẹn.
  - *Xác minh:* `npm run build`; chụp Mode Wizard, Lobby, Lineup, Map Vote qua Chrome CDP.

- [x] **D06 — Shop, Inventory, Solana Market, Profile, Achievements & Settings/Modals**
  - *Mô tả:* Cải tạo toàn bộ các màn hình Shop (`#shopScr`), Kho đồ (`#invScr`), Chợ Solana (`#marketScr`), Hồ sơ (`#profileScr`), Thành tựu (`#chalScr`), Cài đặt (`#settings`, `#mset`), và hộp thoại Modal (`#modal`) với tab pha lê, slider/toggle mới, nút thoát trận `#msetLeave` rõ ràng.
  - *File chính:* `apps/web/src/styles/shop-showcase.css`, `apps/web/src/styles/profile-presentation.css`, `apps/web/src/styles/screens.css`.
  - *Tiêu chí nghiệm thu:* Không vỡ thẻ item/skin/effect; slider, checkbox, tab phản hồi mượt; không che khuất preview 3D thú trong Shop.
  - *Xác minh:* `npm run build`; chụp Shop, Inventory, Profile, Settings qua Chrome CDP.

- [x] **Checkpoint D2 (Sau D04–D06):**
  - Kiểm chứng toàn bộ các màn hình ngoài trận (Desktop `1280×720`, `1440×900` + Mobile `390×844`), đo tự động sai lệch tâm `≤ 1px`, 0 lỗi console/page, lưu ảnh + báo cáo tại `docs/review/ui-kit/checkpoint-d2/`.

### D07–D12: In-Match HUD, Trang Phụ, Dọn Kenney & Cổng Nghiệm Thu Cuối (Checkpoint D3)

- [x] **D07 — In-Match HUD Pha Lê Tối + Animation Phản Hồi Combat**
  - *Mô tả:* Thiết kế lại toàn bộ `#hud` (bảng điểm đội góc trên-trái, đồng hồ + mục tiêu căn chính tâm, cài đặt góc trên-phải, cụm keycap cơ 3D phản hồi phím thật góc dưới-trái, gợi ý cướp két căn chính tâm đáy, quả cầu Kỹ năng `F` kèm vòng hồi chiêu radial + chớp sáng ready + thanh thể lực + minimap góc dưới-phải).
  - *File chính:* `apps/web/src/styles/hud.css`, `apps/web/src/styles/mode-hud.css`, `apps/web/src/ui/motion.ts`, `apps/web/src/main.ts`.
  - *Tiêu chí nghiệm thu:* Trung tâm sân đấu 3D thoáng `> 80%`; đồng hồ & hint đáy căn tâm `≤ 1px`; `#hud` giữ `pointer-events: none` (không cản di chuyển/đấm); coin pop + skill ready flash + low-stamina pulse + live keycap press hoạt động mượt.
  - *Xác minh:* `npm run build`; test live trong trận + Phòng tập (xác nhận di chuyển/nhảy/đấm vẫn hoạt động 100%).

- [x] **D08 — Mobile Touch HUD & Responsive Balance Pass**
  - *Mô tả:* Đồng bộ hóa joystick cảm ứng, các nút hành động `.tb` (đấm/nhảy/chộp/lao/kỹ năng), bố cục màn hình dọc/ngang mobile (`390×844`, `844×390`) theo ngôn ngữ Frosted Crystal Glass với vùng chạm tối thiểu `≥ 44×44px` và lề an toàn `14px`.
  - *File chính:* `apps/web/src/styles/mobile.css`, `apps/web/src/styles/desktop.css`.
  - *Tiêu chí nghiệm thu:* Không chồng lấn nút touch với minimap/bảng điểm/skill; các nút touch lún mềm tức thì khi chạm.
  - *Xác minh:* `npm run build`; chụp Mobile HUD (`390×844` & `844×390`) qua Chrome CDP.

- [x] **D09 — Màn hình Kết Trận (`#end`) & Streamer Studio (`#creator-panel`)**
  - *Mô tả:* Áp Frosted Crystal Glass + 9 huy chương mới (`bb-ui/medals/`) có hiệu ứng ánh kim quét lên màn hình kết trận (`#end`), bảng thưởng XP/Xu, nút chơi lại và bảng Streamer Studio (`creator.css`).
  - *File chính:* `apps/web/src/styles/screens.css`, `apps/web/src/styles/creator.css`.
  - *Tiêu chí nghiệm thu:* Huy chương mới hiển thị sắc nét, bảng điểm cân đối, Streamer Studio không che khuất nút đóng/lưu.
  - *Xác minh:* `npm run build`; kiểm tra trực quan `#end` & `#creator-panel`.

- [x] **D10 — Trang Phụ: Remote, OBS Overlay & Map/Menu Editor (+ 17 Icon `ed-*`)**
  - *Mô tả:* Chuyển toàn bộ `remote.html` (`remote.css`), `overlay.html` và `editor.html` (cùng toàn bộ 17 icon `ed-*`) sang dùng 100% bộ `bb-ui` (tokens + Frosted Crystal surfaces + `bb-icons.svg`).
  - *File chính:* `apps/web/remote.html`, `apps/web/overlay.html`, `apps/web/editor.html`, `apps/web/src/styles/remote.css`, `apps/web/src/editors/*.ts`.
  - *Tiêu chí nghiệm thu:* Cả 3 trang phụ load sạch 0 lỗi console, 17 icon `ed-*` sắc nét, không còn bất kỳ tham chiếu `/assets/ui/` hay `/assets/icons/` nào.
  - *Xác minh:* `npm run build`; mở & chụp `remote.html`, `overlay.html`, `editor.html` qua Chrome CDP.

- [x] **D11 — Gỡ Bỏ 100% Asset & CSS Kenney Cũ + Script Audit Tự Động**
  - *Mô tả:* Tạo `scripts/verify-ui-kit.mjs` kiểm tra 0 tham chiếu legacy (`/assets/ui/`, `/assets/icons/`, `/assets/medals/`, `/assets/keycaps/`, `kenney.css`, `kenney-surfaces.css`) và kiểm tra 100% `manifest.json`; sau đó xóa sạch các thư mục/file Kenney cũ khỏi repo.
  - *File chính:* `scripts/verify-ui-kit.mjs`, xóa `apps/web/public/assets/ui/`, `apps/web/public/assets/icons/`, `apps/web/public/assets/medals/`, `apps/web/public/assets/keycaps/`, `apps/web/src/styles/kenney.css`, `apps/web/src/styles/kenney-surfaces.css`.
  - *Tiêu chí nghiệm thu:* `node scripts/verify-ui-kit.mjs` trả về exit code 0 (0 legacy refs, 0 missing icons/medals); `npm run typecheck` & `npm run build` PASS sạch.
  - *Xác minh:* `node scripts/verify-ui-kit.mjs`; `npm run typecheck`; `npm run build`.

- [x] **D12 — Cổng Nghiệm Thu Cuối Toàn Diện & Báo Cáo `docs/review/ui-kit/report.md`**
  - *Mô tả:* Chạy kiểm chứng toàn bộ luồng end-to-end (Title → Mode Wizard → Lobby → Lineup → Map Vote → In-Match HUD + di chuyển/đấm + `#mset` → End Screen → Shop/Profile → Mobile HUD → Editor/Remote/Overlay), đo tự động căn tâm `≤ 1px` & 0 console/page errors, lưu đầy đủ ảnh & báo cáo tổng hợp.
  - *File chính:* `docs/review/ui-kit/report.md` + bộ ảnh chụp cuối cùng.
  - *Tiêu chí nghiệm thu:* Đạt `> 80%` (mục tiêu 95–100%) toàn bộ tiêu chí của `SPEC-ui-kit.md`, 0 lỗi console/page, 0 asset Kenney còn sót.
  - *Xác minh:* `npm run typecheck`; `npm run build`; `node scripts/verify-ui-kit.mjs`; Chrome CDP full visual suite.

- [x] **Checkpoint D3 (Chốt Phase D):**
  - Toàn bộ `D01`–`D12` hoàn tất, báo cáo trực quan lưu tại `docs/review/ui-kit/report.md`, chờ người dùng duyệt chốt.

## SH — Hiểm họa theo thời gian của vòng đấu

[Spec đã duyệt](../spec/SPEC-survival-hazards.md) · [Kế hoạch và quy tắc thu bằng chứng](plan.md#hiểm-họa-theo-thời-gian-của-vòng-đấu).

Mỗi task chạy `npm run typecheck`, `npm run build` và bộ test ghi ở mục xác minh. Lệnh cho từng bộ là `npm exec -w @bb/server -- tsx test/<tên-bộ>.test.ts`. Mỗi checkpoint chạy thêm `npm test`. Lưu ảnh và báo cáo theo ID trong `docs/review/` theo `AGENTS.md` trước khi chuyển task.

- [x] **SH01 — Trạng thái hiểm họa qua snapshot** · [Báo cáo](../docs/review/SH01/report.md)
  - Phụ thuộc — Không. Cỡ M. File dự kiến `shared/mechanics.ts`, `protocol.ts`, `codec.ts`, `mechanics-codec.ts` và `server/test/modes-codec.test.ts` (các đường dẫn `shared/`, `server/`, `web/` ở đây tương ứng `packages/shared/src/`, `apps/server/`, `apps/web/`).
  - Nghiệm thu — Round/tick, ranh giới nước/khí/tuyết và phơi nhiễm/KO theo thú qua được JSON và binary với dung sai trong spec. Trộn khung mới/cũ với ball, gate, boat; replay thiếu trường mặc định mức mới bằng 0 và giữ offset. Đo payload tối đa trên roster và mechanic thực tế.
  - Xác minh — `modes-codec`, `replay`; ghi baseline và số byte theo trường hợp.

- [x] **SH02 — Đồng hồ vòng và chu trình KO** · [Báo cáo](../docs/review/SH02/report.md)
  - Phụ thuộc **SH01**. Cỡ M. File dự kiến `shared/modes.ts`, `server/src/game/modes/mode-engine.ts`, `mechanics-engine.ts`, `match.ts`, `server/test/mechanics-lethality.test.ts`.
  - Nghiệm thu — Last Stand ở map có profile chạy 150 giây + tối đa 30 giây. Hai thể thức kết thúc sớm, có sao đúng đội, đồng loại tick cuối cho hòa. Ranh giới giữ khi overtime và reset ở round mới; map đang dùng luật cũ vẫn chơi được trong giai đoạn chuyển.
  - Nghiệm thu — Nước/khí tính theo đầu thú, tuyết tính XZ. Rời vùng ở 3,49 giây còn thoát được; KO ở 3,5 giây và hoàn tất sau 0,5 giây, dung sai một tick. Thoát vùng dưới/trên 0,5 giây, chồng nguồn, input bị khóa đúng lúc, ngã khỏi map trong lúc KO và rơi đồ cùng tick đều đúng. Rơi đồ/loại chỉ phát một lần.
  - Xác minh — `modes`, `mechanics-lethality`, `daze-lifecycle`; dùng fixture tick điều khiển vượt ranh giới, xem một lượt KO và hai lần reset.

- [x] **SH03 — Cam Ranh từ boong lên tháp** · [Báo cáo](../docs/review/SH03/report.md)
  - Phụ thuộc **SH02**. Cỡ M. File dự kiến `shared/maps/cam_ranh_sub.ts`, `server/src/game/mechanics-engine.ts`, `web/src/engine/scene.ts`, `water.ts`, `server/test/vietnam-maps.test.ts`.
  - Nghiệm thu — Nước bắt đầu dưới thân tàu, dâng đơn điệu qua đầu thú trên boong thấp ở giây 90, giữ trần ở giây 150–180. Cả hai lối lên tháp đi được với input và bot; thú ngập chân bì bõm trước khi tích KO. Map bỏ bo chung khi dùng profile mới.
  - Xác minh — `arena-mechanics`, `mechanics-lethality`, `vietnam-maps`; chụp 0/90/150/180 giây ở lượt Duo và Solo, kiểm tra server/render ≤0,05 m.

- [x] **Checkpoint SH1 — Vòng chơi đầu-cuối tại Cam Ranh** · [Báo cáo và ngoại lệ i18n](../docs/review/checkpoint-sh1/report.md)
  - Chơi hai vòng liên tiếp và một hiệp phụ. Kiểm tra snapshot/replay cũ và mới, sao, KO và reset. Lưu báo cáo tại `docs/review/checkpoint-sh1/`.

- [x] **SH04 — HUD hiểm họa và cảnh báo cá nhân** · [Báo cáo](../docs/review/SH04/report.md)
  - Phụ thuộc **SH03**. Cỡ M. File dự kiến `web/src/ui/hud/mode-hud.ts`, `web/src/main.ts`, `web/src/styles/mode-hud.css`, `web/src/engine/audio.ts`, `web/src/engine/mechanic-cues.ts`.
  - Nghiệm thu — Last Stand giữ sao và số người sống, ẩn mọi số đếm vòng/hiệp phụ/hiểm họa khi chơi. Cả ba loại có viền khác hình dạng và âm riêng; tăng theo phơi nhiễm và chừa giữa màn hình. Low/reduced motion giữ cue tĩnh, tắt âm vẫn đọc được. Viền biến mất đúng khi chết, spectate, thoát an toàn hoặc reset; không lưu cảnh báo cũ qua seek/reconnect.
  - Xác minh — `mechanic-cues`, `b-ui-i18n`, `replay`; chụp Cam Ranh mức 0, giữa và sát KO, cùng fixture snapshot tuyết/khí để kiểm tra HUD trước khi tích hợp map.

- [x] **SH05 — Đường lên cao ở Hạ Long và Hội An** · [Báo cáo](../docs/review/SH05/report.md)
  - Phụ thuộc **SH03–SH04**. Cỡ M. File dự kiến `shared/maps/ha_long_bay.ts`, `hoi_an_lantern.ts`, `server/src/game/mechanics-engine.ts`, `server/test/vietnam-maps.test.ts`, `map-collider-parity.test.ts`.
  - Nghiệm thu — Nước qua đầu ở sàn thấp đã định tại giây 90. Hai đảo ngoài Hạ Long có lối sang gò giữa kể cả sau khi sập cầu. Hội An có dốc từ bến lên khu cao giữa phố. Vùng khô cuối vòng còn chỗ giao tranh và tiếp cận được từ các spawn; bot chọn đúng đường. Profile Hội An chỉ đổi ở Last Stand trong lượt này.
  - Xác minh — `vietnam-maps`, `arena-mechanics`, `map-collider-parity`; thử từng phía, chụp nước sát mốc 90 và route sau cầu sập.

- [x] **SH06 — Ghe và bến cao Cái Răng** · [Báo cáo](../docs/review/SH06/report.md)
  - Phụ thuộc **SH03–SH04**. Cỡ M. File dự kiến `shared/maps/cai_rang_market.ts`, `server/src/game/mechanics-engine.ts`, `web/src/engine/boats.ts`, `server/test/arena-mechanics.test.ts`.
  - Nghiệm thu — Nước qua đầu ở cầu bến thấp giây 90. Mặt ghe, vị trí vật lý và carry velocity cùng quỹ đạo khi mực nước lên; người và bot về được bến cao giữa chợ trước khi ghe dạt quá tầm. Đổi vòng trả ghe và nước về đúng vị trí.
  - Xác minh — `arena-mechanics`, `predict-reset`, `boat-audio`, `map-collider-parity`; quay đoạn băng qua ghe và cập bến theo seed đã ghi.

- [x] **Checkpoint SH2 — Bốn map nước** · [Báo cáo](../docs/review/checkpoint-sh2/report.md)
  - Chạy cả bốn map từ spawn đến đường trú cuối vòng, đo lệch cao độ render/server và kiểm tra cảnh báo tắt đúng lúc. Lưu ảnh và báo cáo tại `docs/review/checkpoint-sh2/`.

- [x] **SH07 — Bão tuyết Fansipan** · [Báo cáo](../docs/review/SH07/report.md)
  - Phụ thuộc **SH02**, **SH04**. Cỡ M. File dự kiến `shared/maps/fansipan_peak.ts`, `server/src/game/mechanics-engine.ts`, `web/src/engine/mechanics-visuals.ts`, `web/src/engine/rig-visuals.ts`, `server/test/mechanics-lethality.test.ts`.
  - Nghiệm thu — Vòng tròn thu về sân đá, mép bão trùng vùng trơn và kiểm tra phơi nhiễm theo XZ. Cabin chạy bình thường. Có tuyết xiên, sương sát đất, băng trên lông xuất hiện ngay và lan dần. Băng phủ toàn thân khi khóa điều khiển; người xem thấy hoạt ảnh và băng được gỡ lúc reset.
  - Xác minh — `mechanics-lethality`, `arena-mechanics`, `replay`; đo lệch mép tuyết ≤0,15 m và chụp bước khỏi vòng, quay lại an toàn, đóng băng hoàn toàn.

- [x] **SH08 — Nâng mặt cầu Cầu Vàng** · [Báo cáo](../docs/review/SH08/report.md)
  - Phụ thuộc **SH02**. Cỡ M. File dự kiến `shared/maps/golden_bridge.ts`, `web/src/engine/scenery-layers.ts`, `server/test/map-collider-parity.test.ts`, `server/test/vietnam-maps.test.ts`.
  - Nghiệm thu — Thử nâng mặt cầu 0,5 m, giữa cầu cao hơn hai đầu khoảng 0,75 m. Chốt độ cao sau thử route. Hình học và collider liền dốc; tay đá ôm mặt cầu, lan can/trụ, spawn và đồ rơi đặt khớp. Vị trí núp gió tiếp tục có tác dụng.
  - Xác minh — `map-collider-parity`, `vietnam-maps`, `mechanics-lethality`; chạy/sweep từ hai đầu lên giữa và chụp góc gameplay trên cầu lẫn dưới tay đá.

- [x] **SH09 — Khí độc dâng ở Cầu Vàng** · [Báo cáo](../docs/review/SH09/report.md)
  - Phụ thuộc **SH04**, **SH08**. Cỡ M. File dự kiến `shared/maps/golden_bridge.ts`, `server/src/game/mechanics-engine.ts`, `web/src/engine/mechanics-visuals.ts`, `server/test/mechanics-lethality.test.ts`.
  - Nghiệm thu — Nhìn thấy khí từ thung lũng, tràn hai đầu trước, giữa cầu là nơi tụ cuối vòng. Mặt khí theo đúng cao độ server, viền vàng lục và cue thở chạy qua HUD, KO sau ngưỡng chung. Bot dùng được dốc để tránh khí và trụ để tránh gió. Hoàn tất chuyển cả sáu map khỏi bo độc chung.
  - Xác minh — `mechanics-lethality`, `arena-mechanics`, `vietnam-maps`; đo render/server ≤0,05 m và chụp khí dưới cầu, tràn hai đầu, lên giữa.

- [x] **Checkpoint SH3 — Sáu map Last Stand** · [Báo cáo](../docs/review/checkpoint-sh3/report.md)
  - Chơi và chụp Fansipan/Cầu Vàng cùng bộ so Low/High. Chạy lại ma trận sáu map Last Stand, bao phủ cả hai thể thức, bot, spectate và reconnect. Lưu `docs/review/checkpoint-sh3/`.

- [x] **SH10 — Áp lực cuối vòng Chaos Lab** · [Báo cáo](../docs/review/SH10/report.md)
  - Phụ thuộc **SH05–SH09**. Cỡ M. File dự kiến `shared/mechanics.ts`, `server/src/game/mechanics-engine.ts`, `match.ts`, `server/test/chaos-gameplay.test.ts`, `mechanics-lethality.test.ts`.
  - Nghiệm thu — Dùng hazard theo map nhẹ hơn, tăng rõ giây 45–90, vùng an toàn vẫn chơi được đến hết giờ. Giữ 3 vòng, mutator và lọc đội; KO khóa hết vòng. Đường thoát còn đi được với `slippery_floor` và `low_gravity`; đồ rơi và trạng thái reset đúng.
  - Xác minh — `chaos-gameplay`, `chaos-physics`, `modes`, `mechanics-lethality`; thử ba vòng với các profile đại diện và chụp route khi có mutator.

- [x] **SH11 — Đường thoát loot Heist Rush** · [Báo cáo](../docs/review/SH11/report.md)
  - Phụ thuộc **SH04–SH05**. Cỡ M. File dự kiến `shared/maps/hoi_an_lantern.ts`, `server/src/game/mechanics-engine.ts`, `match.ts`, `server/test/arena-mechanics.test.ts`, `mechanics-lethality.test.ts`.
  - Nghiệm thu — Lũ cục bộ Hội An tác động bến thấp; mọi lần đổi cổng đều có đường khô đến cổng active và điểm hồi sinh an toàn. KO áp cùng mức phơi nhiễm, loot rơi tại chỗ, respawn sau 3 giây tính từ KO hoàn tất. Giữ lịch cổng, đồng hồ cổng/vòng, điểm và luật hòa.
  - Xác minh — `arena-mechanics`, `mechanics-lethality`, `modes`, `objective-cues`; ghi lượt mang loot qua tất cả lần đổi cổng và một lần KO/respawn.

- [x] **SH12 — Đường ghi điểm Team Score** · [Báo cáo](../docs/review/SH12/report.md)
  - Phụ thuộc **SH04**, **SH11**. Cỡ M. File dự kiến `server/src/game/mechanics/score-ball.ts`, `mechanics-engine.ts`, `server/test/mode-contract-matrix.test.ts`, `mechanics-lethality.test.ts`.
  - Nghiệm thu — Các map Team Score có đường từ safe spawn đến bóng và hai đích trong giờ chính thức/Golden Score. Khi map có phơi nhiễm gây KO, bóng rơi tại chỗ và respawn sau 3 giây; bóng ngoài vùng chơi dùng reset hiện có. Dùng fixture kiểm nhánh hazard ở cặp hiện chưa có hazard gây KO. Giữ luật Cổ điển, các cặp map hợp lệ và điểm mục tiêu.
  - Xác minh — `mode-contract-matrix`, `modes`, `mechanics-lethality`, `objective-cues`; quay đường tranh bóng ở Golden Score và kiểm smoke phòng Cổ điển.

- [x] **Checkpoint SH4 — Ma trận chế độ** · [Báo cáo](../docs/review/checkpoint-sh4/report.md)
  - Tổng hợp kết quả Chaos Lab/Heist Rush/Team Score và smoke Cổ điển. Lưu ảnh thực và báo cáo tại `docs/review/checkpoint-sh4/`.

- [x] **SH13 — Cẩm nang và mô tả mode** · [Báo cáo](../docs/review/SH13/report.md)
  - Phụ thuộc **SH09–SH12**. Cỡ M. File dự kiến `web/src/i18n/guide/guide.ts`, `guide-zh.ts`, `guide-ja.ts`, `guide-ko.ts` và bộ kiểm nội dung liên quan.
  - Nghiệm thu — vi/en/zh/ja/ko khớp thời lượng, cách nhận cảnh báo, cơ chế map và hậu quả KO/respawn. So cẩm nang trong game, các nhãn mode và mọi mặt hiển thị cùng nguồn; loại mô tả chu kỳ/bo độc/đồng hồ cũ cho Last Stand.
  - Xác minh — `i18n-coverage`, `b-ui-i18n`; mở và chụp cẩm nang kiểm tra nội dung và không tràn chữ ở desktop/mobile.

- [x] **SH14 — Nghiệm thu tích hợp và replay** · [Báo cáo](../docs/review/SH14/report.md)
  - Phụ thuộc **SH01–SH13**. Cỡ M. File dự kiến các regression/fixture cần bổ sung trong `server/test/replay.test.ts`, `server/test/e2e/b5-controlled-server.ts`, một kịch bản thu bằng chứng nếu cần và `docs/review/SH14/report.md`.
  - Nghiệm thu — Khóa ma trận mốc 0/45/90/150/180, hai vòng/reset, reconnect giữa phơi nhiễm, tua replay cũ/mới, camera spectate, hai thể thức Last Stand và các chế độ khác. Kiểm tra không có shader/page error mới và ghi số đo so với baseline ở preset thấp/cao và giảm chuyển động.
  - Xác minh — `npm test`, `npm run typecheck`, `npm run build` và bộ ảnh gameplay/số đo theo [spec](../spec/SPEC-survival-hazards.md). Đính kèm báo cáo từng checkpoint và checklist đối chiếu toàn spec ở `docs/review/SH14/`.

- [x] **SH15 — Làm lại hiệu ứng sinh tồn** · [Báo cáo](../docs/review/SH15/report.md)
  - Băng trong có tinh thể, tuyết xiên và sương sát đất, khí độc loang theo lớp, viền nước có bọt. Giữ rõ thú, lối chạy và cảnh báo khi giảm chuyển động. Không đổi luật hoặc ranh giới server.
  - Xác minh bằng typecheck, build, mechanics-lethality, vietnam-maps, mechanic-cues, ảnh và số đo gameplay Low/High.

- [x] **SH16 — Kỹ năng 27 thú và hiệu ứng chiến đấu** · [Báo cáo](../docs/review/SH16/report.md)
  - Tách tác dụng, giới hạn lực và choáng, mô tả khớp 5 ngôn ngữ. Cải thiện nổ, vệt vũ khí, va chạm và tín hiệu kỹ năng.
  - Typecheck, build, kiểm thử kỹ năng, choáng, vũ khí, i18n và ảnh gameplay có số đo.

- [x] **SH17 — Khử khựng nổ đầu, bot đấu kỹ năng và cân bằng** · [Báo cáo](../docs/review/SH17/report.md)
  - Đo lần nổ đầu và lặp trên Cam Ranh, kiểm tra hai vụ nổ đồng thời. Bot dùng chiêu đúng tình huống, so sánh nhiều trận có đối chứng, chỉnh chiêu thụ động. Typecheck, build, test, ảnh và số đo.

- [x] **SH18 — Menu chính đêm kho báu** · [Báo cáo](../docs/review/SH18/report.md)
  - Nền 16:9, nhóm thao tác bên trái, giữ truy cập các chức năng. Kiểm tra desktop, điện thoại, chuyển vào trận và đo renderer.

- [x] **SH19 — Nền menu phụ và chuyển đồ họa trong trận**
  - Kiểm tra Cài đặt, Kho đồ và các màn 2D, đổi chất lượng, nước, bóng khi đang chơi. Build, typecheck, test và ảnh gameplay có số đo.

- [x] **SH20 — Hoạt ảnh đấm trong trận**
  - Kiểm tra thao tác đấm và chuyển động thực của nhân vật, kèm ảnh và số đo.

- [x] **SH21 — Sân luyện tập**
  - Sân phẳng, bia bot đứng yên, hàng vũ khí lấy lại được, thử thú và skin ngay tại chỗ.

- [x] **SH22 — Đồng bộ sân tập với asset có sẵn**
  - Dùng bộ điều khiển chung và GLB trong game. Kiểm tra đổi thú, skin, nhặt vũ khí và đặt lại.

- [x] **SH23 — Đồng bộ asset menu chính**
  - Dùng nút, icon và thanh dưới chung, giữ nền và khôi phục hiệu ứng chữ cũ. Kiểm tra PC và mobile ngang.

- [x] **SH24 — Hiển thị model nhân vật và súng xốp**
  - Không còn khăn thừa cắt qua mặt. Kiểm tra súng trên bục, trên tay và khi bỏ súng.

- [x] **SH25 — Tầm kỹ năng và chuyển động Lăn Ủi**
  - Đo tầm Mèo, Thỏ, Heo. Xác minh động tác lăn, thử kích hoạt và hiệu ứng toàn bộ 27 thú.

- [x] **SH26 — Rà soát tầm và hiệu ứng 27 kỹ năng**
  - Đo trước/sau, kiểm tra biên tác động, mất đà và hướng lao, xác minh hiệu ứng trong trận ngang và hồi chiêu.

- [x] **SH27 — Sửa nhãn Studio và ngừng render map ở phòng chờ**
  - Kiểm tra tạo phòng, đội hình, bỏ phiếu, vào trận và nhãn Studio trên màn hình ngang.

- [x] **SH28 — Hiện đủ tab cài đặt trong trận và khôi phục Studio cho chủ phòng**
  - Kiểm tra 873 × 813, ngang di động, mở Studio trong đội hình và trận.

- [ ] **SH29 — Last Stand loại ngay khi nước đạt đỉnh và chạm đầu nếu còn trên hai đội**
  - Kiểm tra trước đỉnh, bằng mặt nước, trên mặt nước, nhiều mục tiêu, hai đội và các hiểm họa khác.
