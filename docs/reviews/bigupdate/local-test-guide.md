# Test local phần B

Đã đóng19/19 task và tích hợp A Wave2 `6d686ea`; đã xong task B5; H5 performance/human acceptance còn mở. Xem [client-report.md](client-report.md) để phân biệt code, bằng chứng và phần còn thiếu.

## Micro và bạn bè

Hai tab/trình duyệt vào cùng phòng, bật Micro từng bên và cấp quyền; kiểm tra nghe hai chiều, mute toàn cục, tắt mic và leave đều ngừng thu. Friends: hai ví SIWS khác nhau, gửi địa chỉ ví → nhận lời mời → chấp nhận → online/offline → xóa/từ chối/hủy. Chỉ nhận friends của ví đang đăng nhập. Internet NAT chặt cần operator cấu hình TURN; test tự động dùng micro giả lập trên LAN.

```powershell
node --import tsx scripts/verify-room-contacts.mts
node scripts/verify-wave2-lifecycle.mjs
node --import tsx scripts/verify-vietnam-memberships.mts
node --import tsx scripts/verify-vietnam-flow.mts --map=my_dinh_arena --mode=team_score
node scripts/gen-previews.mjs --kind=all --url=http://127.0.0.1:5187
node --import tsx scripts/report-bigupdate-coverage.mts
```

Các script browser trên cần Vite tại5187. Membership script tự mở server riêng; kết quả24cặp chỉ chứng minh network/start/snapshot, chưa thay manual result/vote/rematch. Kiểm wizard mỗi mode có6map, preview đủ12map và4mode; map sai mode phải bị server từ chối.

Runner GPU hỗ trợ12map và tự chọn mode/format hợp lệ, chờ ambient assets. Đã đo cuối12map Medium60s và Huế High/Low60s; xem final-benchmark.md. Mẫu5s lịch sử chỉ kiểm runner. Không chạy browser/test khác đồng thời benchmark.

## Khởi động

Từ root repo, cài dependency nếu cần: `npm ci --no-audit --no-fund`. Hai terminal riêng:

```powershell
$env:BIGUPDATE_WAVE1 = '1'
npm run dev:server
```

```powershell
npm --workspace=@bb/web run dev -- --host 127.0.0.1 --port 5187 --strictPort
```

Mở http://127.0.0.1:5187/. Cả bốn mode đều có6map; Team Score đã có map thật. Browser scripts dùng Chrome/Edge local (CHROME_PATH nếu cần); giữ web ở 5187. Script flow tự mở server cô lập.

## Kiểm tra tự động

```powershell
npm run typecheck
node scripts/verify-vietnam-epochs.mjs
node scripts/verify-vietnam-mechanics.mjs
node scripts/verify-vietnam-camera.mjs
node scripts/verify-audio-b1.mjs
node scripts/verify-bigupdate-room.mjs
node scripts/verify-bigupdate-lineup.mjs
node --import tsx scripts/verify-bigupdate-menu.mts
node --import tsx scripts/verify-bigupdate-shop.mts
node --import tsx scripts/verify-profile-rewards.mts
node --import tsx scripts/verify-vietnam-flow.mts
node --import tsx scripts/verify-vietnam-flow.mts --map=cai_rang_market --delay-ms=75
node --import tsx scripts/verify-vietnam-hud.mts
node scripts/verify-vietnam-previews.mjs
node scripts/verify-preview-cache.mjs
npm --workspace=@bb/web run build
npm test
```

Room tests cũ spawn src/index.ts theo cwd; chạy focus tại apps/server:

```powershell
Push-Location apps/server
node --import tsx --test test/rooms.test.ts test/matchmaking.test.ts test/predict-reset.test.ts test/mechanic-cues.test.ts test/objective-cues.test.ts test/b-ui-i18n.test.ts
Pop-Location
```

Fur gallery: `node scripts/verify-fur-gallery.mjs` (1.944 tổ hợp), `--production-only` hoặc `--production-only --mobile` cho quality/resource. Mobile là emulation, không phải benchmark điện thoại.

## Preview và benchmark

```powershell
node scripts/gen-previews.mjs --kind=all
node scripts/gen-previews.mjs --kind=all
node --import tsx scripts/report-bigupdate-coverage.mts
node --import tsx scripts/benchmark-gpu.mts --vietnam --quality=medium
```

Generator mở Vite tại 5191 và có writer lock; chạy tuần tự. Lượt hai phải cache hit khi source/asset không đổi. Có --kind=beast|map|mode|shop|achievement, --ids=frame-bronze,fx-bubbles, --skins=default và --quality=high|medium|low. Hiện830entry/813PNG; không thiếu beast/skin/shop/achievement đã có.

Benchmark cần production build, GPU hardware/1080p/8 slot/tắt dynamic resolution; mặc định12map Vietnam warmup10s + sample60s. Có --sample-seconds=30 cho baseline hiện tại, --maps=fansipan_peak lọc map và --quality=low|high|ultra. --resume yêu cầu cùng quality/duration. Runner polling tránh giữ Runtime.evaluate lâu hơn45s. Không chạy test/browser khác đồng thời. JSON ghi CPU/OS/renderer/fps/median/p95/p99/spikes/calls; physical mobile chưa đo; final --worst-case có fixture VFX dày và tám thú.

## Checklist người chơi

1. Home → Play: LS duo/FFA, CL duo, HR duo/squad; All/None, Back/Cancel, pool rỗng khóa Create/Find; CTA không bị bar che.
2. Hai cửa sổ cùng phòng: non-host không đổi luật; đổi mode/format/pool reset ready. Gõ chat không đổi thú/skin; thử A/D W/S Space và touch, countdown 10s, mất host và reload giữa trận.
3. Tủ thú: kéo chuột/touch, Favorite/Pin (ghim đưa thú lên đầu carousel), chọn skin/ba VFX qua shop. Vào lobby/trận giữ loadout; đóng/mở không mất texture. Shop đủ năm tab, giá/owned đúng, ảnh lỗi có fallback.
4. Profile: ba tab, filter/sort, ba pin, emote shortcut; reward ngày/tuần đúng một lần; tài khoản mới có album trống thật.
5. Trận: warning/active/reset khớp geometry/HUD, bóng/gate theo server; Master/Music/SFX riêng, không lặp cue hoặc xả cue cũ khi resume. Nghe WAV trong docs/reviews/bigupdate/b1/audio và ghi filename nếu cần chỉnh.
6. vi/en/zh/ja/ko tại 1280×720 và 844×390; HUD/OBS/minimap không đè nhau. Báo lỗi kèm map/mode/quality/thiết bị và bước tái hiện.

Wave2/H4 đã tích hợp, có đủ12map/24memberships và TeamScore. Mic/friends đã có service và browser test; 24full result/vote/rematch và2464camera cases đã đạt; benchmark hoàn thành, Medium/High chưa60FPS. Mobile FPS cần thiết bị thật.

Lịch sử: Fansipan delay150ms từng timeout reload; lượt độc lập sau đã đạt. Bounds lineup đã sửa và full suite trước Wave2 đã đạt. Sáu map Wave1 IntelUHD Medium/1080p đo20.1–30.1fps, chưa60; xem performance.json. Chưa suy số liệu cho Wave2.

## Nghiệm thu B5 mới

```powershell
node --import tsx scripts/collect-vietnam-phases.mts
node scripts/verify-vietnam-final-scenes.mjs
node --import tsx scripts/verify-vietnam-final-flow.mts
node scripts/verify-palette-visual.mjs
node scripts/verify-shadow-visual.mjs
node --import tsx scripts/verify-vietnam-flow.mts --map=landmark_81 --mode=heist_rush --delay-ms=75 --jitter-ms=30
```

Final flow dùng production build và test-only IPC để tiến objective/lineup; countdown rematch8s và vote UI chạy thật. Camera/phase screenshots trong `b5/scenes`; maps chỉ có objective/gate không bịa lethal-warning. Kiểm thủ công sàn GLB HạLong và kính Landmark biến mất khi vỡ, hồi đúng khi reset; FFA kết quả hiện8tên và chỉ winnerId được thưởng thắng; map vote đổi đủ5locale.

Benchmark chạy riêng sau build, không cùng browser/tests khác:

```powershell
node --import tsx scripts/benchmark-gpu.mts --vietnam --worst-case --quality=medium --sample-seconds=60 --output=docs/reviews/bigupdate/b5-benchmark/final-medium.json
```

Worst-case là load fixture:8server actors cóskin+FXdày nhất theo mỗi slot; kéo dài target/round và respawn trước snapshot để giữ8thú hiển thị. Có tick logs, sốthú thấy được, particles, shell layers và phase thực. Đây không phải chứng nhận competitive rules hay physical mobile. Map+shadow max37calls; full map frame có hậu kỳ Medium39/High52. Xem final-benchmark.md để phân biệt scope.

## Kết quả cuối và test tay cần làm

19/19task triển khai/đo/báo cáo đã hoàn thành, H5 chưa đóng. Đọc final-benchmark.md trước so FPS. Test tay: mỗi mode6map,7mechanics warning→active→reset; sàn GLB/kính vỡ; FFA chỉ winner nhận thắng; rematch/vote/reload; nghe Music/SFX/master riêng từng map; mic hai cửa sổ và friends hai ví; vi/en/zh/ja/ko trên desktop/mobile. Ghi map/mode/preset/thiết bị và bước lỗi. Mobile cần thiết bị thật.
