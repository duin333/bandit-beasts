# Tiến độ thực thi phần B

Theo `tasks/plan-bigupdate.md` và `tasks/todo-bigupdate.md`. Cập nhật 01/12/2026; tiếp tục thực hiện B. Người dùng đã cho phép push nhánh B để Nhật làm song song; không deploy/merge vào main/A. Đã tích hợp A Wave2 `6d686ea` qua `febd84a`; 46 focused tests/typecheck/build đạt, đủ 12 map/24 memberships trong development catalog. B5 không còn chờ asset Wave2.

| Task | Trạng thái hiện tại | Bằng chứng / phần còn thiếu |
|---|---|---|
| B0.1–B0.2 | Đạt | Reference/H0/fur spike. |
| B1.1 | Đạt | Regression reset/epoch/spectator/ping150ms; browser Cái Răng delay150ms sai sốboat0/120 mẫu và resume, Fansipan ice active/resume chạy độc lập đạt. Timeout cũ giữ lại, có diagnostic nếu tái phát. |
| B1.2 | Đạt renderer | Bảy kind/bốn ball variants warn-active-resume-reset có ảnh/HUD; actual scene→Soundscape cue đúng phase, duplicate/resume không replay. Audio30/live20. Final map playtest thuộc B5. |
| B1.3 | Đạt renderer | Authored stairs/elevator/roof/lamps/spectator GLB,192 góc/shake/clearance≥1.2m, map-only13calls. Final Wave2 map acceptance thuộc B5. |
| B2.1–B2.2 | Đạt | 1.944 tổ hợp, quality 5/3/0, cache và 20 vòng dispose. Sửa room/floor/frame texture leak. |
| B3.1–B3.3 | Đạt | 824 entries/807 PNG; cache/lock/static/fallback. Stage Polyfork có credits, 8 GLB, lifecycle20, hai client/keyboard/touch/deadline/host transfer/resume; locker drag và loadout tới lobby đạt. |
| B4.1 | Đạt | Room voice opt-in qua WebRTC: hai browser audio RTP/energy thật, master mute/leave/track cleanup; friends SIWS consent/presence. Hai viewport × năm locale/focus đạt, sáu regression social/i18n đạt; `b4-contacts/`. Internet NAT/TURN chưa đo. |
| B4.2 | Đạt UI | Hai viewport × năm locale không tràn; Back/Cancel và Find Lobby đúng state server; pool TS rỗng đúng dữ liệu.12 map/24 memberships tại B5. |
| B4.3 | Đạt | Hai client: host-only, đổi mode reset ready, đúng 2×4/4×2/8FFA, disconnect/rejoin/resume. Rooms/matchmaking đạt. |
| B4.4 | Đạt | Identity/status/emote/album thật, filter/sort, ba pin cap/persist; reward server và duplicate +0. |
| B4.5 | Đạt | Native drag/touch, Favorite/Pin persist và carousel đầu danh sách; skin/3 VFX vào snapshot trận thật. Hai viewport × năm locale đạt, có ảnh. |
| B4.6 | Đạt | Guest/owned/unowned/wallet gate và giá dài × năm tab × hai viewport × năm locale; sửa board/info đè bar. Static/fallback/equip3VFX có bằng chứng riêng, nonce/ownership regression đạt, không gửi SOL thật. |
| B4.7 | Đạt | 380 ca HUD mọi mode/phase/FFA/spectator, hai viewport × năm locale; không overlap scores/OBS/minimap. LS thật và reload resume đạt. |
| B5.1 | Đạt |24/24native browser result/rematch/vote/match+resume,830entries/813PNG,2464camera cases và72ảnh phase server thật. Sửa sàn GLB/kính/camera mái/FFA result. |
| B5.2 | Đã đo và báo cáo | 12map Medium60s:36.7–48.3FPS; Huế High25.9/Low60.003FPS. Map+shadow≤37; full frame Medium39/High52. Chưa đạt60Medium/High, mobile chưa đo; H5 giữ mở. |

Đã đóng **19/19 task**, không quy đổi số task thành phần trăm khối lượng code. Báo cáo hiện tại: [client-report.md](client-report.md); lệnh chạy: [local-test-guide.md](local-test-guide.md). Các phần bên dưới giữ lịch sử từng slice và số đo tại thời điểm chạy.

Lượt cuối: camera fixture 160 góc/10 map-only calls đạt; HUD 380 ca cả bảy warning đồng thời đạt; locker 10 locale/viewport có ảnh, full flow giữ ba VFX tới trận. Cái Răng thêm RTT150ms đạt 120 đối chiếu boat transform sai số0 và resume; Fansipan ice active đạt nhưng reload resume timeout, B1.1 vẫn mở. Full suite fail polyfork vì thiếu bounds cho hai GLB lineup mới; đã sinh đúng hai entries và chạy lại polyfork đạt. Typecheck/build chạy lại sau pin/bounds. GPU Intel UHD mới có bốn map 20.8–30.1 FPS, chưa đạt60; Cái Răng CDP timeout và Hội An chưa đo. Xem client-report/performance.json, không đánh dấu các giới hạn này là pass.

## Bằng chứng âm thanh B1 hiện tại

- `node scripts/verify-audio-b1.mjs` (Vite dev tại port 5187): Chrome Web Audio thật, hiện 24 ca OfflineAudioContext (sáu map Wave 1, bảy cue, master mute/dispose và các ca tách bus). Waveform khác 0 khi bật và im lặng khi mute/dispose; peak dưới 1. Có 17 WAV dưới `b1/audio/` để nghe review, gồm bốn cue khi Music=0.
- AudioContext live sau gesture unlock: 20 lần tạo/đổi map/dừng; số source hoạt động trở về 0 mỗi lần. JSON: `b1/audio/verification.json`.
- Đây không phải chứng nhận chất lượng âm nhạc hay test âm trong trận thật. Không kết luận FPS/mobile từ ca browser desktop này.
- Scene vẫn truyền rain/storm = 0 vì chưa có dữ liệu môi trường đó. Boat ambience đã nối vị trí/tick `floating_boats`, đo displacement và khoảng cách listener; sample đầu/reset speed=0, snapshot cũ không tua lại âm. Chưa xem đây là chứng nhận âm thuyền trong trận thật.
- Source loops và cue đã được dừng khi reset/đổi map/ra menu; cảnh menu không khởi tạo soundscape trận. Khi trở lại tab, cue đầu tiên chỉ cập nhật state để tránh xả cảnh báo cũ.
- Full suite lần đầu bị ảnh hưởng bởi việc thêm test quality trong khi runner đang chạy (export chưa được viết ở thời điểm runner nạp test); lưu tại `b1/suite.log`. Đã sửa và chạy lại trên source ổn định: `b1/suite-final.log`, exit 0. Không tính lần chạy lỗi là pass.

## Bằng chứng B2

- `node scripts/verify-fur-gallery.mjs`: `b2/gallery/verification.json`, 1.944 tổ hợp và 27 ảnh đại diện; kiểm tra skin hook/cache, shader compile, animation và skeleton dùng chung.
- `node scripts/verify-fur-gallery.mjs --production-only`: `b2/gallery/production-verification.json`; 20 vòng create/render/dispose trên `makeAnimal` thật, chuyển quality và kiểm tra peer cache, sau đó render tám loài hoạt hình cùng lúc.
- `node scripts/verify-fur-gallery.mjs --production-only --mobile`: `b2/gallery/mobile-verification.json`; kiểm tra nhánh coarse pointer. Đây là mô phỏng mobile trên Chrome desktop, không phải benchmark điện thoại thật.
- `disposeAnimalView` dừng mixer, giải phóng skeleton instance/material/label, phục hồi vật liệu trước khi bỏ shell; geometry/cache animal parts được đánh dấu ownership. Thumbnail dùng disposer chung thay vì hủy geometry nguồn. Không sửa logic hoặc số slot Cosmetic VFX.
- Build production với B2 đạt (`b2/build.log`). Shader/visual review gồm Bear, Elephant, Panda, Rabbit và gallery từng loài; bài test không thay thế kiểm tra tất cả phụ kiện thương mại hay benchmark B5.

## Asset và hỗ trợ từ người dùng

Đã có `ui_hover.ogg`, `ui_click.ogg`, các âm UI khác và `menu.ogg`; chưa cần người dùng tìm thêm âm chuột. Soundscape và bốn cue hiện dùng Web Audio procedural từ code đã có. Chưa cần đầu vào mới để tiếp tục B1/B2. Nếu cần thay âm có bản quyền/gu riêng hoặc thiếu asset thật, sẽ ghi rõ map/event, định dạng, loop/one-shot và lý do cần người dùng hỗ trợ thay vì chặn toàn bộ B.

## Việc tiếp theo

Theo yêu cầu mới của người dùng: ưu tiên triển khai tính năng, dời nghiệm thu tổng thể sang sau; vẫn chạy compile/build và focused check để tránh tích lỗi. Wizard/lobby được ghi là đã triển khai nhưng không tick nghiệm thu B4.2/B4.3. Typecheck, build (`wizard-build.log`), focused mode-options và i18n-coverage đạt ở slice này. `mode-options.ts` đọc cả map development non-enumerable từ shared MAPS, không tạo registry map UI riêng. Team Score chưa có map trong checkout nên CTA không giả hoạt động.

Slice menu/HUD/lineup: typecheck và build (`menu-hud-build.log`) đạt. Thêm filter/sort achievements, ba pin title local, album trống trung thực, bottom bar singleton, locker centered, showcase shop và HUD mode. Không chạy lại full suite hay nghiệm thu browser tổng thể cho slice này theo ưu tiên triển khai; không coi các mục chờ nghiệm thu là hoàn tất. B5.1/B5.2 vẫn chưa triển khai đầy đủ: thiếu 6 map Wave 2/H4 và chưa đủ toàn bộ preview/flow/device benchmark; không khẳng định 24 memberships hoặc FPS thiết bị thật.

Danh sách chạy/test local: [local-test-guide.md](local-test-guide.md). B3 đã có `scripts/gen-previews.mjs`, manifest cùng PNG dưới `apps/web/public/assets/previews`; 681 entry, 50,075,745 byte PNG ở lượt đầu. Lượt `b3-cache.log` xác nhận 0 ảnh sinh mới, 681 cache hit. `b3-consumers.json` ghi browser static/fallback/no-hover-WebGL. Đây không phải gallery cuối B5 hoặc nghiệm thu đủ tất cả màn UI.

Hoàn thiện kiểm tra browser B1.1/B1.2 và camera B1.3; tiếp tục B3 preview pipeline và B4 UI. Giữ B1 chưa tick đến khi đủ tiêu chí nghiệm thu; B2 đã có bằng chứng gallery/lifecycle, các giới hạn benchmark được chuyển đúng sang B5.

## Slice tiếp tục 01/12: skin, balance, cue, identity và mode art

- Test mới: ownership/revision và WebSocket skin (4), preview queue (2), boat audio (1), mechanic cues (3); i18n coverage đạt. Cue/queue đã chạy RED trước implementation rồi GREEN.
- Audio hiện có 24 ca offline, gồm tách bus SFX/Music cho ice/gate/ball; 20 vòng live source cleanup đều về 0. WAV/JSON được cập nhật dưới b1/audio.
- Menu smoke dùng server cô lập bật BIGUPDATE_WAVE1, Chrome desktop ở 1280×720 và 844×390: profile identity/status, bar, 4 PNG mode, All/None/CTA đạt. Lần đầu chưa kiểm CTA overlap; sau khi xem ảnh phát hiện bar che CTA và đã sửa bằng kích thước bar đo thật. Script hiện assert CTA nằm trên bar. Đây chưa phải nghiệm thu không-scroll/touch/mọi locale.
- Hai viewport có ảnh/JSON dưới menu-smoke. Generator mode lần hai: 0 written, 4 cache hits. Sau sửa renderer đã sinh lại sáu PNG map và bỏ sáu PNG hash cũ không còn được manifest tham chiếu. `report-bigupdate-coverage.mts` đọc header/kích thước mọi PNG: 685 entry, 50,264,788 byte, không thiếu tổ hợp beast/skin; 6 map/13 memberships.
- Build production và full suite trả exit 0; log b-final-build.log và b-final-suite.log. `treasure-kinds` thất bại lần đầu tại assertion đội khác không nhặt trong 5 giây (actual 2, expected 0), qua lần retry của runner; chưa xác định nguyên nhân, không gọi đây là lượt sạch hoàn toàn. Các mục thủ công vẫn mở, không suy diễn UI/device từ suite server.
- Sau suite, fixture browser bắt lỗi panel `kind: floor` bị merge tĩnh dù thuộc break_floor. Đã thêm guard loại panel động khỏi batching và chạy RED→GREEN qua `verify-bigupdate-indoor.mjs`: floor warning/vỡ/reset, ice reset, gate chỉ hiện index active và authored indoor lighting đạt. Bằng chứng `b1/indoor-fixture.json`; fixture tổng hợp không thay camera sweep trên map indoor thật. Build được chạy lại sau sửa này.
- Vẫn chưa hoàn tất toàn bộ B. Phần code còn thiếu gồm preview shop/frame/FX/achievement, stage Polyfork cuối, mic/friend service; phần nội dung chưa có gồm 6 map Wave 2/H4. Còn camera/lighting fixture, full flow và benchmark nghiệm thu như checklist. Không tick các task này.

## Lượt tiếp tục theo yêu cầu hoàn thiện B

- Remote đã kiểm tra lại: A vẫn `6c79d80`, main `5730d6c`; người dùng xác nhận Nhật mới làm đến Wave 1. Chỉ tiêu 12 map/24 memberships phụ thuộc Wave 2, không tick bằng map giả.
- `verify-bigupdate-room.mjs` bắt rò room geometry/texture và texture label khi đổi frame. Đã dispose floor texture, room geometry/material và label thay thế. RED trước sửa: tăng đến 668 geometry/73 texture qua 22 vòng. GREEN đo trên cảnh trống để không lẫn map props nạp bất đồng bộ: 20 vòng ổn định sau warmup, GLB vẫn dựng lại được. Xem `b2/room-lifecycle.json`.
- `verify-bigupdate-lineup.mjs`: stage locker/deck Polyfork thật, instanced props tối đa bốn draw; 8 GLB, skin, tên/Bạn và ready Kenney. State lặp không dựng lại model, dispose trong khi tải không thêm scene muộn, 20 vòng resource đạt. Xem `b3-lineup/` và credits dưới `public/assets/polyfork/lineup/`.
- B đang tiếp tục; các dòng thiếu stage ở phần lịch sử bên trên mô tả slice trước. Preview shop/achievement, UI/full-flow và benchmark vẫn được xử lý theo từng phần.
- Đã chốt B3.1/B3.2: CLI `--kind=shop|achievement`, `--ids=...`; 122 ảnh shop shader/frame/emote production, 17 challenge portrait canonical; ảnh mode có map backdrop khi dữ liệu có. `verify-preview-cache.mjs` đạt cache/invalidation/restore/lock. Menu smoke đạt static/fallback ở hai viewport; build catalogue exit 0 (`b3-catalog/build.log`). Không biến việc đóng pipeline H3 thành chứng nhận đủ 12 map/H4.

### Slice gameplay/UI tiếp theo

- B1: đã dựng ball/candy/coal/fireball, goal frame và gate frame từ mechanic snapshot. Interpolation chỉ trong cùng round/carrier/active state. Reset khôi phục floor và xóa state cũ. Fixture bảy primitive đạt (`b1/seven-mechanics.json`), không thay playtest map Wave 2.
- Cue gate sắp đóng và objective-score chỉ theo state/điểm server, chống lặp/stale/reset. Audio đạt 30 ca offline + 20 vòng live cleanup. Prediction Chaos Lab đã đọc low_gravity=0.55, turbo_speed=1.3 và slippery_floor như server, stack legacy events và clear round/reset; regression kiểm tất cả mutator và hai cặp phối hợp đạt.
- `verify-vietnam-flow.mts` đạt UI create → hai người thật → non-host bị chặn đổi luật → CL duo/HR squad/LS FFA có đúng số slot và reset ready → keyboard/chat guard → lineup Polyfork, server deadline 10s → touch đổi skin được server xác nhận → host disconnect → trận tám slot → reload resume cùng player/map. Test bắt và sửa crash renderer khi snapshot còn vaults nhưng mode không dựng legacy vault mesh. Xem `b5-flow/local-flow.json`.
- Wizard không tràn/không scroll ở 1280×720 và 844×390 trong đủ vi/en/zh/ja/ko; CTA nằm trên bottom bar. Map name/tag và mode label có bản dịch; profile filters/reward/emote shortcut dùng luồng thật. Xem 10 ảnh locale/viewport tại menu-smoke. Team Score vẫn pool rỗng vì thiếu map Wave 2.
- Đã đóng B4.4 bằng các phép kiểm trên. Các dòng “chờ” phía trên thuộc những slice trước và sẽ được đối chiếu lại khi báo cáo tổng hợp; chưa gọi toàn bộ B đạt 100%.
