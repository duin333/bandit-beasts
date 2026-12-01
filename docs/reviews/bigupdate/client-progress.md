# Tiến độ thực thi phần B

Theo `tasks/plan-bigupdate.md` và `tasks/todo-bigupdate.md`. Cập nhật 01/12/2026; tiếp tục thực hiện B, không phải bàn giao dừng ở B0. Chỉ commit local, không push/deploy/merge vào nhánh của Nhật.

| Task | Trạng thái | Đã làm / cần làm tiếp |
|---|---|---|
| B0.1–B0.2 | Đạt trong phạm vi spike | Xem visual-reference.md và bằng chứng B0. |
| B1.1 | Đang làm | Đã sửa spectator prediction, phần dư input khi reset/resync, loại snapshot round cũ và xóa history khi đổi round. 4 regression test đạt; prediction ping giả 150 ms đạt (avg 0.13 m, p95 0.37 m). Còn browser reconnect/hazard/platform/ice đối chiếu server và renderer epoch. |
| B1.2 | Đang làm | Bảy cue (tide/wind/ice/floor/gate mở/nhặt-thả bóng) đọc snapshot, chống lặp round/tick/phase; không suy đoán goal từ vị trí bóng. Đã sửa ice đi nhầm bus Music; cue đi SFX. Âm ghe đọc khoảng cách và tốc độ displacement server, reset khi đổi map/round. 24 ca Web Audio + 20 vòng source lifecycle đạt. Còn kiểm tra trận thật đủ bảy primitive, warn-active-reset và resume. |
| B1.3 | Đang triển khai, chờ nghiệm thu | Camera ray giới hạn indoor bounds/trần; clamp sau shake, hai test hình học đạt. Đã đọc indoorLight ambient/key/intensity, dựng đèn treo từ warmPoints, gộp mesh đèn một draw và tối đa tám point lights. Sáu map hiện có chưa có authored indoorLight/roof; fixture/camera sweep và map indoor cuối vẫn cần nghiệm thu. |
| B2.1–B2.2 | Đạt gallery và lifecycle đã đo | Đã nối fur GLB production theo high/ultra=5, medium/custom=3, low/mobile=0; 27 thú × 24 skin × 3 mức = 1.944 tổ hợp shader/animation đạt. Tám thú production đổi quality đạt; mobile pointer emulation luôn 0 shell. 20 chu kỳ disposal không tăng GPU resource sau warmup, không hủy geometry cache mà peer đang dùng; phụ kiện gắn sau không nhận fur. Mobile/device FPS và worst-case VFX vẫn thuộc B5. |
| B3.1–B3.2 | Đạt pipeline/consumer theo dữ liệu H3 | 824 entries dùng 807 PNG: 675 beast/skin + 6 map + 4 mode + 122 shop; 17 achievement tái dùng portrait GLB. Đủ frame/FX/emote/challenge hiện có. Cache invalidation/restore và writer lock đạt; consumers static/fallback shop/beast/achievement ở hai viewport đạt, no-hover-WebGL và queue bounded/cancel đã có. Mode backdrop dùng map hợp lệ khi có; map/content cuối và device benchmark thuộc B5. |
| B3.3 | Đã có stage Polyfork/countdown/skin intent | Stage dùng renderer game, 8 GLB thật xếp một hàng, locker/deck GLB Polyfork có CC BY credits, ready dùng Kenney checkbox. A/D + carousel đổi thú; W/S + touch đổi skin có ownership/revision guard. State lặp giữ model, dispose sớm không thêm scene muộn; 20 vòng GPU resource đạt. Còn nghiệm thu multi-client/countdown/reconnect. |
| B4.2–B4.3 | Đã triển khai luồng chính, chờ nghiệm thu | Wizard bốn mode/format → map pool từ shared catalogue, All/None/Back/Cancel/Create/Find, giữ lựa chọn khi Back, chặn pool rỗng. Payload create/quick có gameMode/teamFormat/mapPool. Lobby có mode/format/pool controls host-only, khóa khi countdown và hiển thị 8 slot FFA. Style scope riêng và key mới đủ năm locale. Chưa nghiệm thu hai client/browser/viewport; chưa giả đủ sáu map cho các mode chưa có Wave 2. |
| B4.1 | Đã có shell/balance, còn dịch vụ social | Bar chung, ẩn trong trận; coins/XP/avatar/name/keys thật. SOL balance đọc RPC cùng cluster, cache 30 giây trên render, guard ví đổi; lỗi hiển thị —. Ví đã nối mở Account, không xin airdrop từ bar. ResizeObserver giữ CTA trên bar, smoke hai viewport đạt. Mic/friends còn disabled do chưa có service. Chưa test với ví thật hoặc mọi màn. |
| B4.4 | Đạt | Hai viewport × năm locale, filter/sort bằng button, ba pin có cap/persist, identity/status/emote và album trống thật. Thưởng tuần/ngày kiểm qua invState server; nhận lặp +0. Đã sửa loại khóa thưởng tuần. Bằng chứng b4-profile/rewards.json và menu-smoke. |
| B4.5 | Đã triển khai stage/carousel chính, chờ nghiệm thu | Tủ thú profile dùng stage thật ở giữa, drag xoay, thông tin phải, carousel avatar tròn có selected/favorite, favorite lưu local, giữ loadout ba VFX slot. Đổi skin đi qua shop/equip hiện có; cần kiểm tra touch và chuyển về trận. |
| B4.6 | Đã chỉnh showcase chính, chờ nghiệm thu | Board trái scoped, năm tab hiện có với tab nổi bật, hero theo thú đang chọn, giữ renderer phải và luồng giá/owned/buy/equip cũ, không sửa Market. Cần review layout/asset-failure và năm locale. |
| B4.7 | Đã nối renderer HUD theo mode, chờ nghiệm thu | LS star pips/alive/fog, TS score/target/overtime, HR loot/gate timer, CL eliminated/mutators và warning pills đọc snapshot; giữ background var(--c), không local scoring. Key mới đủ năm locale. Còn layout/OBS/minimap/phase/reconnect verification. |
| B5.1–B5.2 | Đã có kiểm kê, chưa nghiệm thu | coverage.json/gallery.md được sinh từ catalogue và 685 PNG thật: 6/12 map, 13/24 memberships. Chưa đủ shop-achievement preview, full flow, benchmark tám thú/device thật. Chỉ phần cần Wave 2/H4 mới phụ thuộc A; không xem phần độc lập là bị chặn theo. |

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
