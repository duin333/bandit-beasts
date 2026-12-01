# Tiến độ thực thi phần B

Theo `tasks/plan-bigupdate.md` và `tasks/todo-bigupdate.md`. Cập nhật 01/12/2026; tiếp tục thực hiện B, không phải bàn giao dừng ở B0. Chỉ commit local, không push/deploy/merge vào nhánh của Nhật.

| Task | Trạng thái | Đã làm / cần làm tiếp |
|---|---|---|
| B0.1–B0.2 | Đạt trong phạm vi spike | Xem visual-reference.md và bằng chứng B0. |
| B1.1 | Đang làm | Đã sửa spectator prediction, phần dư input khi reset/resync, loại snapshot round cũ và xóa history khi đổi round. 4 regression test đạt; prediction ping giả 150 ms đạt (avg 0.13 m, p95 0.37 m). Còn browser reconnect/hazard/platform/ice đối chiếu server và renderer epoch. |
| B1.2 | Đang làm | Đã nối 4 cue vào snapshot renderer, chống lặp theo round/tick/phase và warning mask. Đã tích hợp soundscape từ nhánh shader, thêm dispose source/node, route ambience/SFX qua SFX volume, nhạc qua Music volume; nhạc không còn reverb đi vòng qua bus SFX. Còn kiểm tra trận thật đủ bảy primitive, gate/ball, text alert/HUD, warn-active-reset và background resume. |
| B1.3 | Đang triển khai, chờ nghiệm thu | Camera ray được giới hạn theo indoor bounds/trần; clamp sau shake, hai test hình học đạt. Indoor lighting/roof/camera sweep và batching toàn bộ cảnh vẫn cần hoàn thiện theo checklist. |
| B2.1–B2.2 | Đạt gallery và lifecycle đã đo | Đã nối fur GLB production theo high/ultra=5, medium/custom=3, low/mobile=0; 27 thú × 24 skin × 3 mức = 1.944 tổ hợp shader/animation đạt. Tám thú production đổi quality đạt; mobile pointer emulation luôn 0 shell. 20 chu kỳ disposal không tăng GPU resource sau warmup, không hủy geometry cache mà peer đang dùng; phụ kiện gắn sau không nhận fur. Mobile/device FPS và worst-case VFX vẫn thuộc B5. |
| B3.1–B3.2 | Đang làm, đã có pipeline/consumer | Generator render-target GLB + scene map thật đã tạo 681 PNG (675 beast/skin + 6 map), hash/cache và tỷ lệ ảnh đạt. Browser card ưu tiên static, hover không dựng WebGL, lỗi ảnh về icon placeholder. Còn mode/shop/achievement coverage, cache invalidation khi thay asset, lifecycle queue và mobile đầy đủ theo task. |
| B3.3 | Đã có stage/countdown, chưa đầy đủ contract | Stage riêng dùng renderer game, tối đa 8 GLB thật, tên/Bạn/ready từ LobbyPlayer, countdown đọc lineupEndsAt; carousel touch và A/D gửi pickAnimal, Space gửi ready cho non-host, bỏ qua chat/input/dialog. Dọn timer/model/stage khi rời lobby. W/S đổi skin chưa nối vì protocol hiện không có intent đổi skin lobby; stage đang dùng sàn cấu trúc, chưa có Polyfork stage manifest từ A; cần hoàn thiện và nghiệm thu multi-client/reconnect. |
| B4.2–B4.3 | Đã triển khai luồng chính, chờ nghiệm thu | Wizard bốn mode/format → map pool từ shared catalogue, All/None/Back/Cancel/Create/Find, giữ lựa chọn khi Back, chặn pool rỗng. Payload create/quick có gameMode/teamFormat/mapPool. Lobby có mode/format/pool controls host-only, khóa khi countdown và hiển thị 8 slot FFA. Style scope riêng và key mới đủ năm locale. Chưa nghiệm thu hai client/browser/viewport; chưa giả đủ sáu map cho các mode chưa có Wave 2. |
| B4.1 | Đã có shell/state chính, chưa đầy đủ dịch vụ | Bottom bar chung qua Home/wizard/profile/Inventory/shop/lobby; tự ẩn trong trận. Đọc coins/XP/avatar/name/keys thật, kết nối nút ví/mute; listener singleton và inventory event. Chưa có nguồn SOL balance, mic/friend service nên không giả balance/online count; mic/friends hiện disabled. |
| B4.4 | Đã có tab và state chính, chờ nghiệm thu | Profile/Achievements/Album; giữ đường vào account/beast cũ. Achievements dùng reward/progress thật, filter/sort và chống claim lặp từ luồng hiện có. Ghim tối đa ba title đã unlock, lưu local. Album có empty moments trung thực và collection thú hiện có. Còn hoàn thiện banner/status/emotes/layout theo spec và nghiệm thu. |
| B4.5 | Đã triển khai stage/carousel chính, chờ nghiệm thu | Tủ thú profile dùng stage thật ở giữa, drag xoay, thông tin phải, carousel avatar tròn có selected/favorite, favorite lưu local, giữ loadout ba VFX slot. Đổi skin đi qua shop/equip hiện có; cần kiểm tra touch và chuyển về trận. |
| B4.6 | Đã chỉnh showcase chính, chờ nghiệm thu | Board trái scoped, năm tab hiện có với tab nổi bật, hero theo thú đang chọn, giữ renderer phải và luồng giá/owned/buy/equip cũ, không sửa Market. Cần review layout/asset-failure và năm locale. |
| B4.7 | Đã nối renderer HUD theo mode, chờ nghiệm thu | LS star pips/alive/fog, TS score/target/overtime, HR loot/gate timer, CL eliminated/mutators và warning pills đọc snapshot; giữ background var(--c), không local scoring. Key mới đủ năm locale. Còn layout/OBS/minimap/phase/reconnect verification. |
| B5.1–B5.2 | Chưa triển khai | Gallery/24 cặp mode-map/full flow và benchmark tám thú/device thật. Chỉ nội dung đòi Wave 2/H4 mới chờ A; các task khác tiếp tục được. |

## Bằng chứng âm thanh B1 hiện tại

- `node scripts/verify-audio-b1.mjs` (Vite dev tại port 5187): Chrome Web Audio thật, 13 ca OfflineAudioContext (sáu map Wave 1, bốn cue, master mute, cả hai bus mute và dispose), waveform khác 0 khi bật và im lặng khi mute/dispose; peak dưới 1. Xuất 10 WAV dưới `b1/audio/` để nghe review.
- AudioContext live sau gesture unlock: 20 lần tạo/đổi map/dừng; số source hoạt động trở về 0 mỗi lần. JSON: `b1/audio/verification.json`.
- Đây không phải chứng nhận chất lượng âm nhạc hay test âm trong trận thật. Không kết luận FPS/mobile từ ca browser desktop này.
- Khi chưa có dữ liệu môi trường thật ở nhánh B, scene truyền rain/storm = 0 và không giả tiếng thuyền từ tọa độ không tồn tại. Nối mưa/sấm/thuyền theo dữ liệu khi tích hợp environment/boat renderer, không đánh dấu những phần đó đã chạy.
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
