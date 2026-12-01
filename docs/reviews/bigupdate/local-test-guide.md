# Test local phần B

**Tiến độ: B0/B2 đạt 4/19 task. B1 và B3 đang làm; B4/B5 chưa hoàn tất. Danh sách này dùng kiểm tra phần đã triển khai, không thay cho nghiệm thu toàn bộ B.** Checklist chuẩn: `tasks/todo-bigupdate.md`; báo cáo chi tiết: [client-progress.md](client-progress.md).

## Khởi động

Từ root repository, cài `npm ci --no-audit --no-fund`. Mở hai terminal riêng:

```powershell
$env:BIGUPDATE_WAVE1 = '1'
npm run dev:server
```

```powershell
npm --workspace=@bb/web run dev -- --host 127.0.0.1 --port 5187 --strictPort
```

Game: `http://127.0.0.1:5187/`; fixture/fur lab: `http://127.0.0.1:5187/preview.html`. Các script browser bên dưới tìm Chrome/Edge cài local; có thể đặt `CHROME_PATH` nếu không tìm được browser. Giữ terminal web đang chạy.

## Kiểm tra tự động đã có

```powershell
npm run typecheck
node --import tsx --test apps/server/test/predict-reset.test.ts apps/server/test/mechanic-cues.test.ts apps/server/test/preview-b0.test.ts
$env:NO_START_AUG = '1'
node --import tsx apps/server/test/predict.test.ts
Remove-Item Env:NO_START_AUG
node scripts/verify-vietnam-epochs.mjs
node scripts/verify-audio-b1.mjs
node scripts/verify-fur-gallery.mjs --production-only
node scripts/verify-fur-gallery.mjs --production-only --mobile
node scripts/verify-vietnam-previews.mjs
npm --workspace=@bb/web run build
npm test
```

Để chạy gallery toàn bộ: `node scripts/verify-fur-gallery.mjs` (27 thú × 24 skin × 3 shell setting, mất vài phút). `--mobile` là pointer/device emulation trên desktop, không phải benchmark điện thoại.

## Sinh và kiểm tra ảnh preview

```powershell
node scripts/gen-previews.mjs
node scripts/gen-previews.mjs
```

Generator tự mở Vite riêng tại port 5191 và dọn browser/server khi xong. Có thể dùng server sẵn: `node scripts/gen-previews.mjs --url=http://127.0.0.1:5187`. Lượt thứ hai với input không đổi phải báo toàn bộ cache hit. Có `--kind=beast`, `--kind=map`, `--skins=default` hoặc danh sách skin ID, `--quality=high|medium|low`. Hash bao gồm asset và source renderer liên quan; chưa tuyên bố đã nghiệm thu riêng ca thay binary asset khi đang dùng cache.

Manifest: `apps/web/public/assets/previews/manifest.json`; entry TS generated: `apps/web/src/engine/preview-generated.ts`. Hiện có 675 ảnh beast/skin 1:1, 6 map và 4 ảnh mode 16:9. Ảnh mode minh họa từ GLB thật trên stage, không chứng nhận gameplay/map đã có. Có `--kind=mode`; lượt kế tiếp phải 4 cache hit. Chưa có đủ 12 map.

## Nghe và xem thủ công

- WAV âm nền/cue ở `docs/reviews/bigupdate/b1/audio/`. Nghe mức âm, độ gắt, sự khác biệt cue; ghi filename + nhận xét. Waveform test chỉ chứng minh tín hiệu/mute/dispose, chưa chứng minh âm hay hoặc dễ nghe trong trận.
- Vào trận ở sáu map Wave 1: warning/active/reset phải khớp HUD/geometry, không lặp cue mỗi frame, mute/SFX/Music đúng. Các luồng gate/ball và HUD mới còn nghiệm thu; ghi lỗi thay vì tự đánh dấu task xong.
- Đổi quality high/medium/low, đổi thú/skin; đóng/mở locker/shop nhiều lần rồi vào trận: không mất texture, không còn shell của thú cũ. Ảnh đối chiếu ở `b2/gallery/`.
- Mở menu trên 1280×720 và 844×390; ảnh static không bị vỡ, lỗi file hiện placeholder. Các layout B4 mới chưa triển khai đầy đủ nên chưa coi giao diện cũ là thiết kế cuối.

## Phần chưa sẵn sàng để nghiệm thu cuối

**Wizard/lobby đã có luồng mới, chờ test:** Home → Play → chọn từng mode/format → Next; All/None, Back giữ lựa chọn, Cancel về Home; pool rỗng phải disable Create/Find. Tạo phòng LS/FFA phải hiện 8 slot; host đổi luật/map, non-host không đổi được, countdown khóa controls. Team Score chưa có map thật trong checkout nên hiện empty state, không thể tạo phòng từ pool rỗng. Chưa đánh dấu các ca này đã nghiệm thu.

B1: reconnect/hazard/prediction đối chiếu browser-server, đủ bảy mechanic và camera indoor. B3: coverage ảnh mode/shop/achievement, lineup/ready và queue lifecycle đầy đủ. B4 đã có các luồng chính, vẫn cần nghiệm thu toàn bộ layout/state. B5: 24 cặp mode–map, full flow/reconnect và benchmark tám thú/VFX trên thiết bị ghi rõ.

## Tính năng menu/HUD/lineup mới để thử sau

- Bottom bar: Home → wizard → profile → locker → shop; Xu/XP/keys đổi theo state, mute hoạt động, vào trận bar phải ẩn. SOL đọc RPC thật, chưa đọc được hiển thị `—`, không số dư giả; nhấn khi đã nối ví mở Account. Mic/Friends vẫn disabled vì chưa có service. Kiểm tra CTA nằm trên bar, cả khi tên dài/đổi locale.
- Profile: ba tab, lọc/sắp xếp challenge, nhận reward không lặp; ghim/bỏ ghim tối đa ba title đã unlock. Album moments chưa có ảnh phải hiện empty state; collection thú dùng progress thật.
- Locker: vào Tủ Thú từ Profile, thú ở giữa, kéo xoay và đổi thú qua carousel; favorite còn sau reload, đổi skin qua shop rồi quay lại, không mất ba VFX slot.
- Shop: năm tab, hero đổi theo thú đang chọn, giá/owned/buy/equip dùng luồng cũ. Chỉ test giao dịch bằng môi trường dev và luồng đã có; không cần chi SOL thật cho smoke UI.
- HUD: LS stars/alive/fog; TS score/target/overtime; HR loot/gate; CL elimination/mutators. Dữ liệu lấy snapshot, không tự cộng điểm. Kiểm tra OBS/minimap và 8 FFA sau.
- Lineup: host start theo luồng server, deadline 10 giây; tối đa tám GLB, tên/Bạn/ready; A/D và avatar carousel đổi thú, W/S và nút touch đổi skin đã sở hữu hoặc mặc định, Space non-host đổi ready; gõ chat không kích hoạt hotkey. Guest không equip skin NFT giả, phản hồi xác minh cũ không ghi đè yêu cầu mới. Rời lobby dọn timer/model. Sàn stage vẫn là geometry cấu trúc, chưa phải Polyfork stage cuối.

## Lệnh kiểm tra bổ sung 01/12

```powershell
node --import tsx --test apps/server/test/lobby-skin.test.ts apps/server/test/preview-queue.test.ts apps/server/test/boat-audio.test.ts apps/server/test/mechanic-cues.test.ts apps/server/test/i18n-coverage.test.ts
node --import tsx scripts/verify-bigupdate-menu.mts
node --import tsx scripts/report-bigupdate-coverage.mts
node scripts/verify-audio-b1.mjs
node scripts/verify-bigupdate-indoor.mjs
```

Menu script tự chạy server cô lập bật Wave 1 và admin test, dùng Chrome + Vite 5187; không dùng ví/giao dịch thật. Kiểm tra profile/status/bar/4 ảnh mode/pool/CTA ở hai viewport; không thay nghiệm thu mọi màn hoặc điện thoại. Audio script hiện có 24 ca offline và 20 vòng lifecycle: cue ice/gate/ball còn tiếng khi Music=0, im khi SFX=0. Âm ghe đọc khoảng cách/tốc độ từ snapshot, không gắn tiếng thuyền khi chưa có dữ liệu. Thêm kiểm tra thủ công banner/ID/status, đổi emote đang trang bị và ngắt mạng.

Indoor script dùng fixture tổng hợp: panel floor động không bị merge, warning/vỡ/reset, ice/gate reset và config ánh sáng. Chưa chứng nhận roof/camera sweep hoặc draw calls map indoor cuối.

Chưa cần người dùng tìm thêm âm chuột: đã có `ui_click.ogg`, `ui_hover.ogg` và các file UI. Nếu muốn thay soundscape procedural bằng track riêng, ghi rõ file/giấy phép và map tương ứng; đây là lựa chọn nội dung, không chặn các việc B độc lập.
