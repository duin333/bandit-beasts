# Báo cáo B — 01/12/2026

Branch `bb/bigupdate-b`; người dùng đã cho phép push B để Nhật làm song song. Không merge vào main/A hoặc deploy. Checklist chuẩn: `tasks/todo-bigupdate.md`. Đã đóng 19/19 task theo bằng chứng, **đủ task triển khai/đo và báo cáo; nghiệm thu hiệu năng H5 chưa đạt**. Số task đóng không phải phần trăm khối lượng code.

Đã tìm và tích hợp A `6d686eae6c9a16310953a24282fd4e5aa2863cac` bằng merge `febd84a`: đủ 12 map/24 memberships trong development catalog. Typecheck, 46 test map/mode/mechanic và production build đạt (`wave2-integration-*.log`). Wave 2 không còn là dependency bị thiếu; B5 đang kiểm nội dung thật. Official cutover A5.2 vẫn theo gate chung.

## Đã hoàn thành

- B0.1/B0.2: reference, fixture H0 và fur spike.
- B2.1/B2.2: 27 thú × 24 skin × 0/3/5 shell = 1.944 tổ hợp; quality/mobile emulation và 20 vòng resource/cache. Sửa leak room/floor/label khi đổi frame.
- B3.1/B3.2: 824 entry/807 PNG thật: 675 beast/skin, 6 map, 4 mode, 122 shop; 17 achievement alias. Cache invalidation/restore, writer lock, static/fallback và bounded queue đạt.
- B3.3: stage Polyfork có credits, 8 GLB một hàng; keyboard/chat guard, touch skin, deadline 10s, host disconnect/resume qua hai client thật. Locker kéo chuột/touch, skin/ba VFX từ shop vào lobby đạt.
- B4.3: đúng 2×4, 4×2, 8FFA; host-only, đổi mode reset ready, room/matchmaking regression đạt.
- B4.4: ba tab Profile/Achievements/Album, identity/status/emote, filter/sort, ba pin persist/cap. Reward ngày/tuần đọc invState server, nhận lặp +0; sửa prefix khóa thưởng tuần.
- B4.5: locker centered/drag chuột và touch, Favorite/Pin persist, pin đưa thú lên đầu carousel; hai viewport × năm locale không overlap. Skin/ba VFX giữ vào snapshot trận thật và sau rejoin bằng UI.
- B4.7: HUD bốn mode đọc snapshot, overtime countdown/gate sắp đóng/mutator tooltips; 380 ca mọi phase/FFA/spectator × hai viewport × năm locale không overlap scores/OBS/minimap. Trận LS thật và reload resume đạt.
- B1.1: shared prediction/support/epoch/reset/spectator có regression; Cái Răng RTT thêm150ms qua120 đối chiếu boat sai số0, Fansipan ice active và reload resume chạy độc lập đạt. Giữ lỗi timeout cũ để theo dõi, chưa kết luận nguyên nhân.
- B4.6: Shop năm tab × hai viewport × năm locale qua guest/owned free equip/unowned/wallet gate, static/fallback và nhãn giá dài; board/info không đè bottom bar. Payment nonce/ownership cũ có regression, không gửi SOL thật trong UI smoke.
- B4.2: Back giữ pool, Cancel về Home, Find Lobby tạo phòng đúng mode/format/pool từ server; hai viewport × năm locale không tràn. Content cuối tiếp tục theo dõi ở B5/H4, không làm giả pool Team Score.
- B1.2: fixture đủ bảy mechanic/bốn ball variants có ảnh warn/active/resume/reset1280×720 và HUD thật; spy trên Soundscape instance của scene xác nhận cue đúng phase, duplicate không phát lại, resume không xả warning cũ. Audio30 ca/lifecycle20 đã có.
- B1.3: camera fixture authored có shared stairs, mover elevator, roof/lamps và spectator GLB:192 góc/shake, theo đúng target, clearance trần≥1.2m, map-only13 calls. Đây là nghiệm thu renderer; map Wave2 vẫn kiểm riêng ở B5.

- B5.1: đủ830entries/813PNG và24/24native browser flow tới result/rematch/vote/match, córesume vàduo/FFA/squad.2464camera cases/24memberships,72ảnh phase server thật. Sửa sàn GLB/kính vỡ và roof camera; FFA reward/label theo người thắng. Chi tiết: [optimization-ledger.md](optimization-ledger.md).

## Task và nghiệm thu còn lại

Đã hoàn thành19/19task triển khai, kiểm tự động, đo và báo cáo. B5.2 không phải chứng nhận đạt mọi ngưỡng: Medium12map36.7–48.3FPS; High Huế25.9FPS, Low Huế60.003FPS trong mẫu60s. H5/60FPS Medium–High, physical mobile, H3 human recognition và A5.2 official cutover vẫn chưa đóng. Xem [final-benchmark.md](final-benchmark.md), raw [performance.json](performance.json).

## Kiểm tra và bằng chứng

**Lượt renderer mới nhất:** typecheck/build đạt; full suite exit0 với1predict retry (avg0.153m rồi0.13m), không gọi là lượt sạch. Pixel ngày/đêm16→4calls, shadow17→11calls, zero pixel difference.20map lifecycle giữ cache, mỗi owned batch dispose đúng1lần.2464camera cases/24memberships và72ảnh phase. Map+shadow max37calls ở cảMedium/High; full frame có hậu kỳ Medium39/High52. Generator cuối16written/814hits, lặp lại0written/830hits (lượt trước138written/692hits). Benchmark60s hoàn thành; provenance và giới hạn trong final-benchmark.md.

Các bullet dưới đây là lịch sử; trạng thái cuối theo báo cáo phía trên.


- B5 lượt mới: generator138 ảnh mới/692 cache hits, tổng830entries/813PNG;12map/24memberships, mỗi mode6map và không thiếu ảnh beast/skin/shop/achievement. Network24cặp đạt trong `b5/membership-network.json`; lifecycle20map switches giữ51cache resources,0dispose/0late actors. Typecheck/build đạt (`b5/`). Full result/vote/rematch và hiệu năng cuối vẫn mở.
- Lượt generator lặp lại:0written/830cache hits. Browser MỹĐình/TeamScore thật đạt create/find→lobby→lineup→match→reload resume; host transfer, skin/3FX persist và guarded hotkeys đạt (`b5-flow/my_dinh_arena-team_score-delay-0.json`). Chưa gọi đây là24browser full flow hoặc result/vote/rematch.

- Toàn bộ `npm test` trên A+B mới:exit0, không retry (`b5/full-suite.log`); typecheck/build exit0.
- Runner GPU đã mở rộng12map, chọn mode/format hợp lệ và chờ ambient assets. Smoke MỹĐình/TeamScore/High1080p/8slots,IntelUHD,warmup10s+sample5s:25.8fps,p95=46.5ms,p99=50.5ms,calls max282. Đây là kiểm runner/mẫu ngắn, chưa phải benchmark60s hoặc map-only calls; target60fps chưa đạt. Raw:`b5-benchmark/high.json`.

Các bullet lịch sử bên dưới ghi kết quả tại thời điểm chạy; trạng thái hiện tại theo bảng phía trên.

- B4.1 đạt: mic opt-in trong phòng, WebRTC audio hai chiều có RTP/energy thực tế, master mute và dừng track/peer khi leave/tắt; friends SIWS request/accept/remove/presence, lọc response theo owner wallet. Hai viewport × năm locale/focus đạt. `b4-contacts/verification.json` và `browser.log`; sáu test social/i18n đạt trong `focused.log`, typecheck đạt. Dùng micro giả lập trong test, không thu micro thật. NAT ngoài LAN/TURN triển khai chưa đo, cấu hình trong `contacts-contract.md`.

- Typecheck/build đạt ở slice `17e7175`; build sau camera/HUD/preview ở b-final-build.log.
- menu-smoke/verification.json: hai viewport × năm locale; b4-profile/rewards.json: server rewards; b5-flow/local-flow.json: locker/hai client/lineup/resume.
- b1/seven-mechanics.json, camera-sweep.json và audio/verification.json ghi rõ phạm vi fixture; b4-hud/verification.json có 380 ca.
- b3-lineup/lifecycle.json và b2/room-lifecycle.json: 20 vòng resource. Coverage mới 824 entries/807 PNG, 63,017,908 byte; không thiếu beast/skin/shop/achievement hiện có.
- Full suite trước exit 0 nhưng treasure-kinds fail lần đầu rồi qua retry, không phải lượt sạch. Room focus từ root lỗi cwd được giữ ở b5-flow/focused.log; chạy lại tại apps/server đạt trong focused-server-cwd.log.
- Lượt full suite camera mới fail duy nhất polyfork do bounds chưa có hai GLB lineup. Đã sinh bổ sung đúng hai entries (không đổi bounds cũ); chạy lại polyfork đạt, log b5-flow/polyfork-fixed.log. Không gọi lượt full suite fail là pass hoặc khẳng định đã chạy lại toàn suite sau fix.
- Browser qua proxy WS 75ms mỗi chiều: Cái Răng đạt 120 đối chiếu transform thuyền sai số 0, full flow/reload resume đạt. Fansipan thấy ice active đúng state nhưng timeout reload resume; B1.1 vẫn mở và lỗi được ghi riêng, không bỏ qua.
- Cập nhật sau lượt trên: Fansipan chạy độc lập đạt cả ice active và resume; lỗi trước được giữ `fansipan_peak-delay-75-previous.json`, diagnostic UI/socket/runtime/server đã bổ sung khi lỗi tái phát. B1.1 đã đóng theo các bằng chứng hiện có, không gọi đây là một bản sửa lỗi sản phẩm đã xác định nguyên nhân.
- Camera đã sửa thêm khoảng cách tới trần tối thiểu1.2m đúng plan, hai regression và sweep160 góc/10 map-only calls đạt. B1.3 vẫn cần map indoor Wave2 để nghiệm thu cảnh cuối.
- Không thêm nhạc tải ngoài; menu.ogg, UI click/hover và soundscape/cue procedural hiện có. WAV để nghe tại b1/audio; chưa cần người dùng tìm thêm âm chuột.

Lệnh chạy và checklist local: [local-test-guide.md](local-test-guide.md). Lịch sử: [client-progress.md](client-progress.md). Không giao phần code B độc lập cho người dùng tự làm; nội dung/API/thiết bị còn thiếu được ghi riêng ở trên.
