# Báo cáo B — 01/12/2026

Branch local: `bb/bigupdate-b`. Không push/deploy/merge. Checklist nghiệm thu vẫn là `tasks/todo-bigupdate.md`; chưa hoàn tất toàn bộ B, không đánh dấu các mục chưa đủ tiêu chí.

## Thay đổi mới

- `c63c39a`: intent pickSkin có ownership/rate-limit/revision guard; bảy cue mechanic qua SFX, sửa ice đi nhầm Music; âm ghe dùng displacement snapshot; queue preview giới hạn và hủy khi đóng view; đọc indoor light/đèn treo; sửa panel floor động bị merge cứng.
- `cfda1f1`: W/S và touch đổi skin theo xác nhận server; số dư SOL RPC cùng cluster và nút Account; profile banner/ID/status/emote; bốn ảnh mode GLB thật; sửa bar che CTA và cập nhật hash sáu ảnh map.
- Báo cáo/guide có lệnh test, dữ liệu kiểm kê, PNG và WAV để review. Không thêm track nhạc bên ngoài; nhạc nền vẫn là soundscape procedural và menu.ogg hiện có.

## Đã chạy

| Kiểm tra | Kết quả / giới hạn |
|---|---|
| Typecheck server + web | Exit 0 |
| Production build cuối | Exit 0, b-final-build.log; còn warning chunk lớn và panel.png hiện có |
| Full suite | Exit 0, b-final-suite.log; treasure-kinds lỗi lần đầu tại assertion loot lock 5 giây, qua retry của runner. Chưa xác định nguyên nhân |
| Skin ownership + WebSocket | 4 ca đạt: forged/unowned, stale async, default clear, server-confirmed equip |
| Queue / boat / mechanic cues | 2 + 1 + 3 ca đạt; có RED→GREEN cho tính năng mới |
| Web Audio | 24 ca offline, 20 vòng source lifecycle đạt; Music=0 không tắt ice/gate/ball, SFX=0 tắt đúng cue |
| Menu smoke | Profile/status/bar/mode images/pool/CTA đạt ở 1280×720 và 844×390; chưa chứng nhận touch, không-scroll hoặc mọi locale |
| Indoor fixture | Floor warning/vỡ/reset, ice/gate, ambient/key/intensity và fixtures đạt; dữ liệu tổng hợp, chưa phải map indoor cuối |
| Static previews | Static/fallback/no-hover-WebGL đạt; bốn ảnh mode rerun 4 cache hits |
| Asset inventory | 685 PNG entry, 50,264,788 byte; 675 beast/skin + 6 map + 4 mode. Header/aspect hợp lệ, không thiếu beast/skin |

## Chưa làm xong — tách triển khai khỏi nghiệm thu

**Code/content còn thiếu:**

- B1: cue/extraction/goal đặc thù và cảnh báo sắp đóng cần objective/event thật, không suy từ tọa độ bóng; môi trường mưa/sấm chưa có nguồn state. Chưa có authored roof/indoor map cuối để đối chiếu camera.
- B3: static preview đầy đủ cho frame/FX/achievement và rà lại mọi shop consumer; Polyfork stage manifest cuối chưa có trong checkout. Không xem sàn hình trụ hiện tại là stage cuối.
- B4: mic và friend service chưa có API/signaling/presence trong repo; controls vẫn disabled. SOL path đã triển khai, chưa test ví thật. Layout/tooltips/full locale và shop/locker còn phải rà toàn bộ theo spec.
- B5: shared catalogue hiện có 6/12 map và 13/24 memberships; Team Score chưa có map. Cần Wave 2/H4 để đủ content, không tự tạo pool/map giả. Xem coverage.json/gallery.md.

**Nghiệm thu được dời theo yêu cầu người dùng:**

- Reconnect/delay/hazard/platform/ice đối chiếu browser-server; đủ bảy primitive warn-active-reset và resume.
- Camera sweep indoor/stairs/elevator/spectator, roof/collider và draw calls cảnh cuối.
- Multi-client ready/lineup đổi thú/skin, host disconnect; 20 menu/locker/shop cycles rồi vào trận, giữ skin/ba VFX slot.
- Full flow create/find → lobby → lineup → match → result → vote/rematch, mọi format, OBS/minimap/Inventory/Market regression.
- Benchmark tám thú + mechanic/VFX trên cấu hình ghi rõ, median/p95/p99/network/tick; điện thoại thật chưa đo. Không khẳng định 60 FPS.

Chưa cần người dùng tìm thêm UI click/hover. Việc người dùng có thể hỗ trợ là nghe WAV, review gu nhạc và chạy thử thiết bị thật sau; các phần còn thiếu code không được ghi thành yêu cầu người dùng tự triển khai.

Guide chạy local: [local-test-guide.md](local-test-guide.md). Nhớ bật `BIGUPDATE_WAVE1=1` cho server development; Team Score sẽ vẫn hiện empty state cho tới khi có map hợp lệ.
