# Checklist test âm thanh theo map

Ngày đối chiếu: 01/12/2026. Đây là danh sách cần kiểm thử, chưa phải kết quả nghe đạt.

## Trạng thái thực tế

- Phần B mới hoàn tất **B0.1/B0.2 (2/19 task)**; B1–B5 còn 17 task. Preview Lab B0 chỉ nghiệm thu fixture/fur, không phát hay nghiệm thu soundscape từng map.
- Checkout B đã tích hợp main `5730d6c` và A `6c79d80`. `audio.ts` có SFX chung từ OGG (hit, jump, land, pickup, deposit, alarm, win/lose, UI...) và nhạc menu.
- `soundscape.ts` và `tidewright-systems.test.ts` có ở `origin/bb/shader-ragdoll` (`bb57942` tại lần fetch gần nhất), **chưa nằm trong checkout B**. D7 được đánh dấu xong trong tài liệu nhánh A không đồng nghĩa code D7 đã tích hợp vào B.
- Nhánh shader có ambience gió/nước/mưa/sấm/thuyền và nhạc procedural. Có API bốn cue `tide_warn`, `wind_warn`, `ice_freeze`, `bridge_crack`; tìm toàn bộ `apps/web/src` trên nhánh đó chỉ thấy định nghĩa `triggerMechanicAudio`, chưa thấy nơi gọi. Cần nối cue vào chuyển phase từ snapshot tại B1.2, không coi việc có hàm phát âm là đã hoạt động trong trận.
- Sáu map Wave 1 có dữ liệu ở checkout này; sáu map Wave 2 vẫn là kế hoạch A4. Các âm thanh đề xuất bên dưới không được coi là đã triển khai.

## Ma trận nghe thử

Mỗi hàng phải có bản ghi âm/video trong trận, map/mode, round/tick và kết luận đạt/lỗi. Nhạc/ambience có thể chạy liên tục; cue sự kiện chỉ phát khi chuyển trạng thái tương ứng.

| Map | Nền cần nghe | Sự kiện/cue cần kiểm | Tình trạng |
|---|---|---|---|
| `cam_ranh_sub` — Cam Ranh | Gió, nước biển; thuyền khi có trong cảnh | Còi cảnh báo nước (`tide_warn`), nước dâng/giữ/rút; warning ≥2 giây trước nguy hiểm theo server | ☐ Chờ tích hợp audio; map đã có |
| `ha_long_bay` — Hạ Long | Nước, gió; thuyền theo khoảng cách | Gỗ rạn (`bridge_crack`) trong warning, phân biệt lúc cầu thực sự gãy; panel không gãy thì không phát tiếng sập | ☐ Chờ tích hợp audio; map đã có |
| `golden_bridge` — Cầu Vàng | Gió núi; không phát sóng biển chỉ vì có nền mây | Gió rít (`wind_warn`), cơn gió tăng/giảm đúng phase; trú sau cover vẫn phân biệt cue nguy hiểm với ambience | ☐ Chờ tích hợp audio; map đã có |
| `fansipan_peak` — Fansipan | Gió vùng cao; không phát tiếng biển | Chuông đóng băng (`ice_freeze`), thời điểm băng bật/tắt khớp snapshot; không lặp chuông mỗi frame | ☐ Chờ tích hợp audio; map đã có |
| `cai_rang_market` — Cái Răng | Nước sông, tiếng thuyền khi đến gần | Ghe bob/drift theo state; kiểm tra tiếng không bật/tắt đột ngột theo từng frame. Ambience chợ là đề xuất riêng, chưa có bằng chứng triển khai | ☐ Chờ tích hợp audio; map đã có |
| `hoi_an_lantern` — Hội An | Nước sông ban đêm, gió nhẹ; không chồng nhạc menu | Cảnh báo lũ; cue bến mở/sắp đóng/đổi bến (còn cần thiết kế/nối); cue extraction theo server; LS/CL không phát cue mục tiêu HR không tồn tại | ☐ Chờ tích hợp audio; map đã có |
| `ben_thanh_hall` — Bến Thành | Đề xuất ambience chợ trong nhà, âm lượng thấp | Bốn cổng luân phiên: mở/sắp đóng/đổi cổng; ghi điểm TS hoặc extraction HR đúng luật đã chốt | ☐ Chờ A4 và audio mapping |
| `hanoi_station` — Ga Hà Nội | Đề xuất tiếng ga/tàu; không dùng tiếng còi tàu làm tín hiệu chấm điểm | Sweeper/tàu cảnh báo, kiện than vào goal, cổng/extraction; âm thanh chỉ khi server chấp nhận sự kiện | ☐ Chờ A4 và audio mapping |
| `my_dinh_arena` — Mỹ Đình | Đề xuất ambience nhà thi đấu vừa phải | Bóng/va chạm, goal đúng đội, target 5, overtime, kết quả trận; không phát hai lần cho một bàn | ☐ Chờ A4 và audio mapping |
| `hue_citadel` — Huế | Đề xuất ambience sân điện; không tự thêm nhạc/văn hóa ngoài scope | Nạp/phóng fireball, goal, cổng/extraction; tách âm cue mục tiêu khỏi tiếng vũ khí thông thường | ☐ Chờ A4 và audio mapping |
| `ben_tre_factory` — Bến Tre | Đề xuất nền máy/băng chuyền nhẹ | Đảo chiều băng chuyền, candy vào goal, gate/extraction; cue đảo chiều không lặp theo snapshot | ☐ Chờ A4 và audio mapping |
| `landmark_81` — Landmark 81 | Đề xuất nền sảnh/gió tầng cao, cảnh sông nếu map thực sự có | Kính rạn/gãy theo tải (cần âm riêng, không mặc định dùng tiếng gỗ), thang máy, gate/extraction | ☐ Chờ A4 và audio mapping |

## Test bắt buộc áp dụng cho từng map

- [ ] Vào map sau click/chạm: AudioContext unlock đúng; không cần reload để có âm thanh. Test trình duyệt desktop và thiết bị mobile thật riêng.
- [ ] Nghe baseline trước hazard → warning → active → reset. Cue warning khớp HUD/snapshot; cảnh báo bắt buộc có ít nhất 2 giây, không tự suy timer từ thời gian tải trang.
- [ ] Snapshot lặp/delay/out-of-order/reconnect không phát lại cùng cue; round/epoch mới có thể phát cue mới. Dùng identity mechanic + round + chuyển phase/tick để đối chiếu log.
- [ ] Mỗi mode hợp lệ chỉ nghe sự kiện của mode đó; goal/extract/win chỉ sau xác nhận server, không phát do prediction cục bộ.
- [ ] Master/SFX/Music và mute điều khiển đúng các bus, kể cả soundscape procedural; không có ambience đi vòng qua mute. Mute được giữ sau reload.
- [ ] Âm cue vẫn nghe rõ khi có tám thú/vũ khí/VFX; ambience và nhạc không che warning. Kiểm tra clipping bằng capture/meter và nghe thực tế, không kết luận chỉ từ code.
- [ ] Chuyển map A→B không còn tiếng nền/cue trễ/thunder của A; thoát trận về lobby/menu không còn soundscape trận, nhạc menu không chồng nhạc trận.
- [ ] Ẩn tab rồi quay lại, pause/resume, tắt/bật âm: không dồn cue cũ hoặc phát liên tục các nhịp nhạc bị bỏ lỡ.
- [ ] Vào/ra 20 lần: không nhân loop/scheduler/AudioNode, không tăng tài nguyên đơn điệu sau warmup.
- [ ] Các OGG cần dùng tải/decode thành công; lỗi asset có chẩn đoán, không treo trận hoặc khóa UI.
- [ ] Ghi rõ thiết bị, trình duyệt, tai nghe/loa, âm lượng, map/mode và clip bằng chứng; chưa nghe thì để chưa test.

## Thứ tự thực hiện

1. Tích hợp soundscape từ nhánh shader sau khi rà xung đột `audio.ts`/`scene.ts`; giữ skin/fur và các thay đổi B đang có.
2. Làm B1.1 để client đọc snapshot/reset đúng, rồi B1.2 nối cue theo server, có chống lặp và dọn tài nguyên.
3. Test sáu map Wave 1 trước; sáu map Wave 2 nghiệm thu khi A4 bàn giao map/objective thật.
4. Chạy `npm run typecheck`, `npm --workspace=@bb/web run build`, test regression audio/mechanic bổ sung. `tidewright-systems.test.ts` chỉ chạy được sau khi file đã tích hợp; unit test không thay cho capture/nghe trong browser.

Mẫu ghi kết quả: `map | mode | browser/device | case | expected | observed | pass/fail/not-tested | clip/log | issue`.
