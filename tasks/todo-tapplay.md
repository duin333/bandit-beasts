# Checklist TapPlay và Arena Drops

[Kế hoạch](plan-tapplay.md) · [TP — TapPlay](../spec/SPEC-tapplay.md) · [AD — Arena Drops](../spec/SPEC-arena-drops.md)

Mọi mục đang mở. Dùng ID riêng trong file này, ví dụ thư mục cho A01 là `docs/review/tapplay-A01/`. Đường dẫn rút gọn theo [kiến trúc](plan-tapplay.md). Tên test mới là đề xuất, tạo và đăng ký vào `apps/server/test/run-all.mjs` khi triển khai. Mỗi việc dự kiến 1–5 file chính, tách nhỏ nếu vượt một phiên.

## Cách nghiệm thu áp dụng cho từng mục

Áp dụng [quy trình kiểm chứng và duyệt](plan-tapplay.md#quy-trình-kiểm-chứng-và-duyệt). AD và TP kèm số là mục trong hai spec. Ba dòng .1, .2, .3 là nhóm ca tối thiểu cho từng việc. Mỗi điều kiện trong nhóm cần kết quả riêng. Không được chỉ chạy test có sẵn rồi kết luận đã làm xong tính năng mới.

**Trạng thái ban đầu** — 33 việc và 11 checkpoint đều mở. Ghi kết quả vào [mẫu báo cáo](review-template-tapplay.md). Chỉ đánh dấu sau khi đủ bằng chứng theo quy trình. Điểm kỹ thuật không thay thế người dùng duyệt trải nghiệm.

- Sau khi làm từng việc, từ root chạy `node --import tsx apps/server/test/<tên>.test.ts` theo tên ghi bên dưới, `npm run typecheck`, `npm test` và `npm run build`. Với tích hợp ví hoặc chương trình mới, ghi thêm lệnh và kết quả kiểm thử môi trường tương ứng.
- Đối chiếu từng tiêu chí trong việc và spec, lưu `docs/review/tapplay-<ID>/report.md` kèm lệnh, kết quả, điểm, thiếu sót. Việc có runtime hoặc hình ảnh cần bằng chứng thật, ảnh nhúng, draw calls, tam giác, console/shader và số đo liên quan. Ghi rõ mục không áp dụng kèm lý do.
- Chỉ chuyển việc sau khi trên 80%, mục tiêu 95–100%. Không đóng việc nếu có lỗi tiền, quyền hoặc sai trận. Mỗi checkpoint xem lại báo cáo, chạy lại bộ lệnh chung, thử luồng nối tiếp và trình người dùng duyệt. Nhánh dự phòng không thay thế bằng chứng cho nhánh đang bị chặn.

## Phân biệt test hiện có và test phải viết

Khi lập kế hoạch, 6 test nền `director`, `donate`, `stream-remote`, `stream-handoff`, `creatorstore`, `chaos-gameplay` đã chạy riêng với exit code 0 sau khi xử lý lỗi khởi động Node trong sandbox. Đây là mốc của code cũ. Chưa có bằng chứng nghiệm thu tính năng mới. Chưa chạy toàn bộ suite, typecheck, build, validator, thiết bị hoặc benchmark trong lượt lập kế hoạch.

| Việc chịu trách nhiệm | File test phải tạo trong `apps/server/test/` | Kiểm chứng bổ sung ngoài file test |
|---|---|---|
| A01, A02–03 | `arena-zones.test.ts`, `arena-bomb.test.ts` | Collider và cảnh báo nhìn từ sân |
| A06, S06 | `arena-snapshot.test.ts`, `arena-remedy.test.ts` | Reconnect thật và quyền bù qua hai trận |
| U01–03 | `tap-session.test.ts`, `tap-budget.test.ts` | Thiết bị thật, quyền tại ví, hai tab |
| U04–06 | `tap-payment.test.ts`, `tap-settle.test.ts`, `tap-arena.test.ts` | Ví thử, biến động số dư và một trận có cả hai nguồn |
| U07–08 | `tap-group.test.ts`, `tap-history.test.ts` | Năm người góp, hoàn từng phần và phân quyền lịch sử |

Với các việc còn lại, thêm ca mới vào suite được nêu khi có logic thay đổi. Ở P02, P03 và R01–06, test server chỉ kiểm tra hồi quy. Kết luận phải dựa vào ca thiết bị, đối soát hoặc số đo nêu tại từng việc. Các mã AD và TP trong dòng .1 áp dụng cho cả ba nhóm của việc đó.

## P · Rà soát khả thi

- [ ] **P01 — Mỹ Đình và luật phòng** · Phụ thuộc không có · Test `modes`
  - **P01.1 · AD4,8** — Ghi mode, map, luật cầm bóng và trạng thái nhặt từng món trong phòng riêng có đồng hồ.
  - **P01.2 · Biên và lỗi** — Thử phòng xếp hạng, phòng giải thưởng, không đồng hồ, chưa bật và mode cấm vũ khí. Không có báo giá.
  - **P01.3 · Bằng chứng** — Video từ phòng chờ tới sân và bảng mode × món ghi cả tổ hợp bị khóa.
  - Chạy phòng riêng có đồng hồ, đối chiếu khả năng cầm bóng, nhặt và bắn từng món. Lưu bảng mode × món và vị trí ứng viên A/B/C.
  - Phạm vi dự kiến gồm mapkit, chaos-gameplay.

- [ ] **P02 — Thử ví trên điện thoại** · Phụ thuộc không có · Test `stream-remote`
  - **P02.1 · TP4,10** — Cài mới ví thử trên điện thoại, quét QR và ghi số lần xác thực thực tế.
  - **P02.2 · Biên và lỗi** — Thử sai mint, người nhận, chương trình, phiên hết hạn và quyền đã thu hồi ở tầng ví hoặc chương trình. UI bị khóa thôi chưa đủ.
  - **P02.3 · Bằng chứng** — Video che thông tin riêng và giao dịch thử bị từ chối, kèm thiết bị, SDK, mạng, ngân sách phí.
  - Ghi SDK, thiết bị, mạng test và kết quả từng dòng TP4. Thử từ chối sai người nhận, hết quyền và thu hồi. Ghi rõ nhánh ký từng lượt nếu thiếu.
  - Phạm vi dự kiến gồm remote, thử nghiệm ví mới.

- [ ] **P03 — Chứng minh luồng tiền thử** · Phụ thuộc P02 · Test `paystore`
  - **P03.1 · TP5,10** — Giữ 100000 đơn vị rồi chia 70000/30000 hoặc hoàn 100000. So biến động số dư độc lập với DB.
  - **P03.2 · Biên và lỗi** — Dừng sau thu, gửi lại khi RPC trễ và hủy một phần góp trong nhóm. Không có trạng thái thu dở nhóm hoặc vừa chia vừa hoàn.
  - **P03.3 · Bằng chứng** — Sổ trước/sau, biên nhận thử và kết luận riêng cho mô phỏng, mạng thử, giao dịch nhóm.
  - Mô phỏng một khoản giữ → chia hoặc hoàn, lỗi giữa chừng và nhóm 10 phần. Chốt khả năng triển khai từng nhánh bằng bằng chứng test, không dùng tiền thật.
  - Phạm vi dự kiến gồm chain, storage, chương trình thử nếu cần.

- [ ] **Checkpoint P** — Duyệt bảng tương thích, giới hạn nhà cung cấp và nhánh dự phòng.

## A · Chơi thử Arena Drops

- [ ] **A01 — Danh sách vùng an toàn** · Phụ thuộc P01 · Test `arena-zones`
  - **A01.1 · AD4,8** — Chạy đủ 3 món × 3 vùng. Kiểm tra mặt sàn, không gian rơi, đường tới và khoảng cách mép ≥3.
  - **A01.2 · Biên và lỗi** — Xóa sàn, thay mapRevision, chọn điểm hồi sinh, khung thành, vùng nguy hiểm hoặc tọa độ tùy ý. Server từ chối trước khi ký.
  - **A01.3 · Bằng chứng** — Ảnh đánh dấu A/B/C và tọa độ collider, ghi riêng vùng không khả dụng.
  - Đo collider 3 vùng, kiểm tra mép, tường, khung thành, hồi sinh và sàn mất. Từ chối tọa độ client, profile sai và trận không hỗ trợ.
  - Phạm vi dự kiến gồm mapkit, map Mỹ Đình, stream.ts.

- [ ] **A02 — Bom trong phòng tập** · Phụ thuộc A01 · Test `arena-bomb`
  - **A02.1 · AD3,8** — Đo xung lực đầu vào tại d=0, 1,5 và 3 lần lượt (9,6;3), (4,8;1,5), (0;0) theo cấu hình thử.
  - **A02.2 · Biên và lỗi** — Thử trùng tâm, d>3, chênh cao 2 và trên 2, tường, miễn nhiễm, đã chết. Không NaN, không cộng mạng, ép rơi bóng hay choáng trực tiếp.
  - **A02.3 · Bằng chứng** — Trace tick, vector và số người trúng đối chiếu độc lập với cảnh quay.
  - Kích hoạt lệnh thử từ server. Đo lực tại 0, 1,5 và 3, thử sau tường, khác tầng, người chết. Một vụ nổ mỗi ID, không gán mạng cho viewer.
  - Phạm vi dự kiến gồm crowd, chaos-gameplay, stream.ts.

- [ ] **A03 — Cảnh báo trên sân** · Phụ thuộc A02 · Test `arena-bomb`
  - **A03.1 · AD2,8** — So tick cảnh báo và impact cách đúng 3 giây mô phỏng. Ghi hình đếm 3–2–1 và người chạy ngay thoát vòng.
  - **A03.2 · Biên và lỗi** — Tắt âm, bật giảm chuyển động, tâm ngoài camera, kết nối lại ở T−1. Không mất chỉ báo, không nổ hai lần.
  - **A03.3 · Bằng chứng** — Video góc Beast, OBS và log đồng hồ đồng bộ, gồm cả test người đứng yên.
  - Hiện đủ 3 giây, rìa cố định, chỉ báo ngoài camera và chế độ giảm chuyển động. Kết nối lại giữa chừng không phát lại bom.
  - Phạm vi dự kiến gồm scene, HUD, stream.ts.

- [ ] **Checkpoint A1** — Duyệt ảnh ba vùng, góc nhìn Beast và số đo lực. Xem người chạy ngay có né được không.

- [ ] **A04 — Thùng súng và bom chuyền** · Phụ thuộc A03 · Test `chaos-gameplay`
  - **A04.1 · AD3,8** — Trong bán kính 1,3 nhặt đúng một lần. Blower 3 phát, bom 1 phát, kíp 2,8 giây và hồi chuyền 0,45 giây.
  - **A04.2 · Biên và lỗi** — Thử đồng khoảng cách đảo thứ tự người chơi, đã cầm đồ, nhặt ở T+10, chuyền lại, trượt và hết hiệp. Không reset kíp, không hồi thùng.
  - **A04.3 · Bằng chứng** — Replay có tick thắng tranh chấp, số đạn và thời điểm hủy.
  - Kiểm tra 3 phát blower, 1 hot_potato, hết hạn 10 giây, hai người nhặt cùng tick, kíp không reset và dọn hết sau hiệp.
  - Phạm vi dự kiến gồm chaos-gameplay, scene, chaos.ts.

- [ ] **A05 — Quét QR và chọn món** · Phụ thuộc A04 · Test `stream-remote`
  - **A05.1 · AD2,8,9** — Quét QR thật, so hướng A/B/C trên điện thoại dọc, ngang, HUD và bàn phím. Đo vùng chạm theo mục tiêu 44 px.
  - **A05.2 · Biên và lỗi** — Đổi hiệp, mất mạng, đổi vùng sau khi giữ chỗ, thử quét QR cũ. Không tự mua, không giữ lựa chọn lỗi.
  - **A05.3 · Bằng chứng** — Ảnh từng bước và log không có giao dịch ở bước xem trước.
  - Thử trên điện thoại và bàn phím. Chọn được ba vùng cùng hướng với OBS, thấy lý do khóa, mất kết nối hoặc đổi hiệp xóa báo giá cũ. Chỉ phát lượt thử.
  - Phạm vi dự kiến gồm remote, spectator, index.ts, stream.ts.

- [ ] **A06 — OBS và khôi phục** · Phụ thuộc A05 · Test `arena-snapshot`
  - **A06.1 · AD1,2,9,10** — Tái hiện hai Beast giằng co, một chạy thoát và một bị đẩy. So dropId, tên, vùng và thông báo 3 giây cho nổ hụt, có người trúng, thùng hết hạn và có người nhặt.
  - **A06.2 · Biên và lỗi** — Gửi revision đảo thứ tự, đổi trận, tên chứa markup, ẩn danh, tải lại OBS. Không rò ví, nonce, số dư hoặc phát lại.
  - **A06.3 · Bằng chứng** — Ảnh đồng thời ba màn hình và payload công khai đã lọc.
  - Thử ẩn danh, tên đã lọc, bom trượt, thùng hết hạn và có người nhặt. Bỏ revision cũ, đồng bộ lại khi tải trang, không lộ ví.
  - Phạm vi dự kiến gồm overlay, crowd, remote, stream.ts.

- [ ] **Checkpoint A2** — Quét QR đến kết quả trên sân cho cả 3 món. So ảnh HUD, remote và OBS cùng dropId.

## D · Khán đài miễn phí

- [ ] **D01 — Studio và quyền host** · Phụ thuộc A06 · Test `stream-policy`
  - **D01.1 · TP9,AD4** — Thử ba mức Studio và đóng từng món giữa trận. Xác minh hiệu lực ở server.
  - **D01.2 · Biên và lỗi** — So dừng nhận tiền với dừng hiệu ứng tại T−1. Người không phải host không đổi được policy. Demo không ghi sổ thật.
  - **D01.3 · Bằng chứng** — Video host và viewer, bản ghi trạng thái trước/sau.
  - Đổi ba mức tương tác, khóa từng món, dừng nhận tiền và hủy hiệu ứng riêng biệt. Demo luôn ghi nhãn và tách sổ.
  - Phạm vi dự kiến gồm stream.ts, director, Studio, index.ts.

- [ ] **D02 — Cổ vũ và pháo giấy** · Phụ thuộc D01 · Test `stream`
  - **D02.1 · TP3,9** — 14 lượt từ 9 người cùng đội trong 500 ms thành một đợt, đếm 9 người và 14 lượt. Hype miễn phí vẫn hoạt động.
  - **D02.2 · Biên và lỗi** — Gửi bản tin trùng, khác đội, khác cửa sổ, tên ẩn. Không cộng thưởng SOL, không chiếm suất lớn hoặc ghi doanh thu demo.
  - **D02.3 · Bằng chứng** — Ảnh OBS và bảng đối chiếu ID lượt với hiệu ứng gộp.
  - Vỗ tay không ví, gộp pháo trong 500 ms, phân biệt số lượt với số người, không chiếm suất lớn. Điểm demo không ghi doanh thu.
  - Phạm vi dự kiến gồm remote, overlay, crowd, director.

- [ ] **D03 — Hai kịch bản bỏ phiếu thử** · Phụ thuộc D02 · Test `stream-room`
  - **D03.1 · TP7,9,AD6** — Chạy riêng phiếu chọn món 10 giây và góp 10 vạch trong 20 giây. Đủ phiếu chỉ phát một hiệu ứng.
  - **D03.2 · Biên và lỗi** — Thử hòa ưu tiên món ít xuất hiện, phiếu lặp, hết giờ 9/10, góp lần ba và host dừng. Không mở ví.
  - **D03.3 · Bằng chứng** — Video 90 giây và số phiếu theo đồng hồ server. Ghi rõ đây là bản miễn phí.
  - Thử bình chọn món 10 giây của AD §6 và thanh trọng lực 10 vạch trong 20 giây của TP3 ở hai lượt riêng. Kiểm tra hòa, hết giờ, 2 vạch/người và 90 giây trên máy chiếu.
  - Phạm vi dự kiến gồm rooms, director, remote, overlay.

- [ ] **Checkpoint D** — Duyệt demo không ví, xác nhận không tạo bút toán. Lưu video hoặc chuỗi ảnh theo các mốc thời gian.

## S · Suất thả và SOL

- [ ] **S01 — Giữ lịch dùng chung** · Phụ thuộc A06 · Test `director`
  - **S01.1 · AD4,9** — Thử 11/12 và 12/12 chỗ, sự kiện thứ 8/9, lượt ví thứ 2/3, ngay trước và tại 18/25 giây.
  - **S01.2 · Biên và lỗi** — Còn 55 giây đợi 14 thì chỉ bom mở, đúng 47 thì bom đóng. Cho hai nguồn cùng tranh suất cuối, đảo thứ tự 100 lần, chỉ một thắng mỗi lần.
  - **S01.3 · Bằng chứng** — Trace lịch và bộ đếm trước/sau, không trừ lượt khi hủy trước thu.
  - Kiểm tra 12 chỗ, 18/25 giây, 8 sự kiện, 2 lượt/ví, một suất chờ. Hai nguồn tranh suất cuối chỉ một thắng. Thử 55 giây và đúng 47 như AD4.
  - Phạm vi dự kiến gồm director, crowd, stream.ts.

- [ ] **S02 — Lưu ý định và phục hồi** · Phụ thuộc S01 · Test `paystore`
  - **S02.1 · AD9,10** — So DB trống, bản sao DB cũ, chạy migration hai lần và khởi động lại khi đang giữ lịch.
  - **S02.2 · Biên và lỗi** — Thử 11999/12000 ms, nonce còn hạn sau khi nhả lịch. Đến trễ không chiếm suất người khác hoặc rơi về call ngẫu nhiên.
  - **S02.3 · Bằng chứng** — Đối chiếu hàng dữ liệu đã che ví và log phục hồi.
  - Migration DB cũ và trống. Giữ 12 giây độc lập nonce 10 phút. Khởi động lại khôi phục đúng món, ví, lịch và trạng thái. Hết hạn vẫn tra được biên nhận.
  - Phạm vi dự kiến gồm storage/paystore, chain/donatechain, schema.

- [ ] **S03 — Báo giá call trên SOL thử** · Phụ thuộc S02 · Test `donate`
  - **S03.1 · AD2,5** — Báo đúng 5000000 lamport, phí và chính sách trước ký. Client cũ, Blink và đường ký hiện có giữ hành vi cũ.
  - **S03.2 · Biên và lỗi** — Thử event cùng drop, sai gói, ví người chơi, sai profile, hủy ký và sửa giá. Không mở thanh toán sai trên WS hoặc HTTP.
  - **S03.3 · Bằng chứng** — Ảnh ví test và log từng đường vào, bao gồm profile vn_demo.
  - Xem 0,005 SOL và phí trước ký. Từ chối event kèm drop, người thi đấu, thiếu quyền và sai vùng. Hủy ký nhả lịch. Client cũ, Blink giữ luồng cũ.
  - Phạm vi dự kiến gồm index.ts, donatechain, remote, spectator.

- [ ] **Checkpoint S1** — Duyệt giữ suất khi đồng thời và giao diện ký SOL trên mạng thử.

- [ ] **S04 — Xác minh và phát lệnh** · Phụ thuộc S03 · Test `donate`
  - **S04.1 · AD5,10** — Watcher và client cùng gửi tổng 10 bản sao. Một biên nhận, một lệnh, +30 Hype, mặc định chia 3500000/1500000.
  - **S04.2 · Biên và lỗi** — Thử cùng nonce khác chữ ký, chữ ký cũ khác trận, sai ví và dừng giữa ghi sổ với giao lệnh. Không cấp lại, không kích hoạt trigger_event.
  - **S04.3 · Bằng chứng** — Biên nhận mạng thử, log Director và chênh sổ chính xác tới lamport.
  - Watcher và client gửi cùng chữ ký 10 lần. Đúng một biên nhận, +30 Hype một lần, chia 70/30 mặc định, không chạy thêm sự kiện ngẫu nhiên.
  - Phạm vi dự kiến gồm donatechain, paystore, crowd, director.

- [ ] **S05 — Dừng và chuyển trận** · Phụ thuộc S04 · Test `stream-handoff`
  - **S05.1 · AD9,10** — Chuyển trận cùng host với quà cũ và drop cùng hàng. Chỉ quà hợp lệ được chuyển.
  - **S05.2 · Biên và lỗi** — Host dừng T−1, sàn mất, tiền trễ, crash trước/sau impact. Thiếu chứng cứ thì đối soát, không vừa bù vừa phát lại.
  - **S05.3 · Bằng chứng** — Timeline hai trận, hàng đợi và kết quả đối soát.
  - Dừng tại T−1, kết trận, tiền đến muộn và crash sát tick. Không chuyển bom sang trận mới. Quà cũ chuyển đúng, ca không rõ được đưa đi đối soát.
  - Phạm vi dự kiến gồm director, rooms, crowd, storage.

- [ ] **S06 — Dùng quyền bù SOL** · Phụ thuộc S05 · Test `arena-remedy`
  - **S06.1 · AD5,10** — Một quyền dùng đúng host, món, người trả, chọn vùng mới trước 7 ngày. Chỉ tiêu khi chạm đất.
  - **S06.2 · Biên và lỗi** — Sai host, hai tab, đúng hạn 7 ngày, hủy lần hai, bom hụt. Không gia hạn, cộng Hype hoặc nhân quyền. Hết hạn có hàng hỗ trợ.
  - **S06.3 · Bằng chứng** — Biên nhận gốc và lịch sử quyền bù, số dư không thay đổi.
  - Cùng host và món, vùng mới, 7 ngày. Chỉ tiêu quyền khi chạm đất. Không thu thêm hoặc cấp Hype lại. Hết hạn đưa vào hỗ trợ.
  - Phạm vi dự kiến gồm storage, remote, director, creatorstore.

- [ ] **Checkpoint S2** — Duyệt SOL thử từ thanh toán đến thả hoặc bù. Hồi quy đủ 4 gói, Gift và Bits.

## U · TapPlay USDC thử nghiệm

- [ ] **U01 — Mở phiên** · Phụ thuộc P03,S02,D01 · Test `tap-session`
  - **U01.1 · TP2,4,9** — Xác nhận trần 2 USDC, 20 lượt, 15 phút, không trừ trước. Ví ít tiền chọn giảm trần hoặc miễn phí.
  - **U01.2 · Biên và lỗi** — Chỉ kết nối ví, đổi host/trận, mở QR cũ, đổi chính sách. Không tự mở hoặc tái dùng quyền.
  - **U01.3 · Bằng chứng** — Video mở phiên và số dư ví trước/sau.
  - Hiện phạm vi, phí, trần 2 USDC/20 lượt/15 phút trước khi xác thực. Không đủ số dư có lựa chọn miễn phí. Đổi host hoặc trận buộc tạo quyền mới.
  - Phạm vi dự kiến gồm remote, ví thử, stream.ts, index.ts.

- [ ] **U02 — Giữ ngân sách** · Phụ thuộc U01 · Test `tap-budget`
  - **U02.1 · TP4,10** — Đã chi 160000 và giữ 50000 sau 3+1 lượt thì còn 1790000 và 16 lượt. Hủy trước thu trả lại phần giữ.
  - **U02.2 · Biên và lỗi** — Trần thấp 150000, hai tab cùng mua 100000, chỉ một thắng. Thử 100001/lượt, tapId cũ đổi nội dung và giá. Không vượt trần kể cả sau hoàn.
  - **U02.3 · Bằng chứng** — Snapshot tiền và lượt theo thứ tự commit, đối chiếu công thức độc lập.
  - Dùng số nguyên, thử 2 tab, ID lặp, giá sửa, 0,10 tối đa mỗi lượt, thời gian và lượt sát trần. Không cấp lại quyền chi khi hoàn sau thu.
  - Phạm vi dự kiến gồm storage, dịch vụ phiên, index.ts.

- [ ] **U03 — Dừng và thu hồi** · Phụ thuộc U02 · Test `tap-session`
  - **U03.1 · TP4,10** — Thử 899999 và 900000 ms, thu hồi khi có lệnh chờ, mở lại ở tab khác. Kiểm chứng quyền bị chặn ngoài UI.
  - **U03.2 · Biên và lỗi** — Mất mạng khi thu hồi, hết phí và đổi trận. Không tự đổi SOL hoặc thu phí viewer. Lệnh đã gửi vẫn đối soát được.
  - **U03.3 · Bằng chứng** — Video và trạng thái quyền tại ví/chương trình, log lệnh đang xử lý.
  - Dừng chặn ngay lệnh mới. Kiểm tra thu hồi thực tế, mất kết nối và hết quỹ phí. Lượt đã gửi vẫn tra được, không tự gia hạn.
  - Phạm vi dự kiến gồm remote, ví thử, dịch vụ phiên.

- [ ] **Checkpoint U1** — Kiểm chứng giới hạn ngoài giao diện. Nếu chưa có quyền an toàn, chỉ thử ký từng lượt và ghi phần còn thiếu.

- [ ] **U04 — Thanh toán pháo giấy** · Phụ thuộc U03,D02 · Test `tap-payment`
  - **U04.1 · TP3,4,5** — Một lần xác thực, 20 lần chạm 0,01 USDC, đúng 200000 đơn vị, lượt 21 bị chặn do số lượt.
  - **U04.2 · Biên và lỗi** — Double tap, RPC quá 5 giây, sai mạng/mint/người nhận. Không hỏi ký lần hai hay mất biên nhận. Ký từng lần không đạt mục tiêu này.
  - **U04.3 · Bằng chứng** — Video liên tục trên điện thoại thật, đếm popup và đối chiếu giao dịch test.
  - Kiểm tra mạng, mint, số tiền, người nhận, báo giá và xác nhận. Mất RPC giữ trạng thái. 20 lần 0,01 USDC với một lần xác thực, chặn lần 21.
  - Phạm vi dự kiến gồm chain USDC mới, storage, remote, director.

- [ ] **U05 — Chia hoặc hoàn** · Phụ thuộc U04 · Test `tap-settle`
  - **U05.1 · TP5,10** — Đối chiếu giữ tiền đến khi phát thành công, hoặc hoàn đúng ví đúng số nguyên khi hủy.
  - **U05.2 · Biên và lỗi** — Ngắt tại từng mốc trước gửi, sau gửi, sau thu, sau phát, sau gửi hoàn. Khởi động lại và đối chiếu. Thiếu xác nhận không tự gửi lại.
  - **U05.3 · Bằng chứng** — Bảng từng lỗi, trạng thái cuối, chữ ký thử và biến động số dư ngoài sổ ứng dụng.
  - Kiểm thử giữ tiền chưa chia, phát thành công rồi chia, hủy rồi hoàn, lỗi hoàn và restart. Không có khoản vừa chia vừa hoàn.
  - Phạm vi dự kiến gồm storage, chain USDC, dịch vụ đối soát.

- [ ] **U06 — Thả đồ bằng USDC** · Phụ thuộc U05,S01,A06 · Test `tap-arena`
  - **U06.1 · TP3,5,AD10** — Thử đủ ba món giá 100000 mỗi lượt qua nhiều trận, dùng lịch chung SOL. Nổ hụt vẫn tính một lần.
  - **U06.2 · Biên và lỗi** — Tranh suất với SOL, hủy trước chạm đất, sàn không hợp lệ. Trả đúng USDC nếu đã thu, không cấp quyền bù SOL.
  - **U06.3 · Bằng chứng** — Đối chiếu cùng dropId trên sân, biên nhận và số dư hai tài sản.
  - Thử 0,10 USDC cho ba món và cạnh tranh với SOL. Cùng lịch, hiệu ứng và kết quả. Hủy hoàn đúng tiền, không tạo quyền bù SOL.
  - Phạm vi dự kiến gồm remote, crowd, director, dịch vụ phiên.

- [ ] **Checkpoint U2** — Đối soát từng biên nhận và so số dư thử trước sau. Không mở tiền thật khi thiếu bằng chứng.

- [ ] **U07 — Góp nhóm** · Phụ thuộc U05,D03 · Test `tap-group`
  - **U07.1 · TP3,9,10** — 5 người × 2 phần × 50000. Một sự kiện, chia 350000/150000 hoặc hoàn 100000 mỗi người.
  - **U07.2 · Biên và lỗi** — Thử 9/10 hết giờ, hai người tranh vạch cuối, rút quyền trước gửi, một phần không hợp lệ. Không thu lẻ, không giữ tiền ở chế độ phiếu miễn phí.
  - **U07.3 · Bằng chứng** — Biên nhận nhóm, từng phần, xác nhận nguyên tử trên môi trường thử.
  - Thử 9/10, hai người tranh vạch cuối, rút quyền, 5 người đủ 10 vạch. Tổng 0,50 chia 0,35/0,15 hoặc hoàn theo từng người. Nếu thiếu nguyên tử chỉ mở miễn phí.
  - Phạm vi dự kiến gồm rooms, dịch vụ nhóm, chain USDC, remote.

- [ ] **U08 — Lịch sử cá nhân** · Phụ thuộc U06,U07 · Test `tap-history`
  - **U08.1 · TP1,2,9,10** — Tái hiện hành trình Mai với ba lượt 0,01 + 0,05 + 0,10 bằng USDC test khi đủ điều kiện góp và hết hồi chiêu. Kỳ vọng chi 0,16, còn 1,84 và 17 lượt. Xem lịch sử qua tải lại, đóng phiên, đổi trận và truy vấn sau 5 giây. So từng khoản đang giữ, hoàn và đã chi.
  - **U08.2 · Biên và lỗi** — Đổi ví hoặc dùng phiên khác tra biên nhận. Không cho đọc chéo hoặc hiển thị khóa và dữ liệu ký.
  - **U08.3 · Bằng chứng** — Ảnh hai tài khoản và log truy cập đã ẩn dữ liệu.
  - Thể hiện tiền giữ, đã chi, còn lại, hoàn và quyền đã đóng. Tải lại sau 5 giây đối soát. Kiểm tra ví khác không đọc được.
  - Phạm vi dự kiến gồm remote, storage, index.ts.

- [ ] **U09 — Báo cáo creator** · Phụ thuộc U08 · Test `creatorstore`
  - **U09.1 · TP6,10,11** — Đối chiếu 12000000 = 6300000 + 2700000 + 1500000 + 500000 + 1000000. Tách phí tài trợ.
  - **U09.2 · Biên và lỗi** — Thử 0 người mua, trùng ID, demo/test/live và SOL cùng host. Không chia cho 0, không gộp nhầm tài sản.
  - **U09.3 · Bằng chứng** — Xuất sổ độc lập và ảnh dashboard cùng kỳ.
  - Đối chiếu ví dụ 12 USDC tại TP6, phí riêng, tách từng tài sản và môi trường. Không đưa demo hoặc thông tin ví lên OBS.
  - Phạm vi dự kiến gồm creatorstore, Studio, overlay.

- [ ] **Checkpoint U3** — Duyệt lịch sử người trả và dashboard host trên cùng bộ giao dịch, phân biệt phần dùng dự phòng.

## R · Kiểm thử và bàn giao

- [ ] **R01 — Tải đồng thời** · Phụ thuộc S06,U09 · Test `stress`
  - **R01.1 · TP8,AD7** — 50 yêu cầu trong 5 giây và 50 người đồng thời. Đo từ chạm tới phản hồi cục bộ, p95 ≤200 ms. Ghi riêng server nhận, xác minh, chờ Director và OBS.
  - **R01.2 · Biên và lỗi** — Lặp ba lần có tải nền, ghi cả lượt từ chối, timeout, tick trễ và tốc độ thực so với 60 Hz. Không che nghẽn bằng phản hồi giả.
  - **R01.3 · Bằng chứng** — CSV từng lần, môi trường và phân vị theo thứ hạng làm tròn lên.
  - 50 yêu cầu trong 5 giây và 50 người cùng chạm. Đo phản hồi p95 trong 200 ms, nhịp server mục tiêu 60 Hz, độ trễ xác minh, Director và OBS riêng.
  - Phạm vi dự kiến gồm test tải server, remote.

- [ ] **R02 — Cân bằng và hiệu năng** · Phụ thuộc R01 · Test `chaos-gameplay`
  - **R02.1 · AD7,10** — 100 lượt đã xác minh liên tiếp có cả 3 món, 3 vùng và hai nguồn. ≥95 chạm đúng vùng, không thu trùng. So WebGPU/WebGL2 riêng.
  - **R02.2 · Biên và lỗi** — Ghi cả lần hủy và lỗi, không thay mẫu. So cùng camera, cảnh, preset và số Beast. Chênh đỉnh ≤10 draw calls, ≤10000 tam giác, không lỗi console/shader.
  - **R02.3 · Bằng chứng** — Danh sách 100 ID, ảnh trước/trong/sau, video né và tranh đồ, log GPU thực.
  - 100 lượt thả đã xác minh qua nhiều trận, ≥95 đúng vùng, không thu trùng. WebGPU và WebGL2 cùng camera, tăng ≤10 draw calls và ≤10.000 tam giác, không lỗi console/shader.
  - Phạm vi dự kiến gồm scene, HUD, kịch bản capture.

- [ ] **R03 — Diễn tập 90 giây** · Phụ thuộc R02,D03 · Test `stream-remote`
  - **R03.1 · TP7,8** — Một video liên tục 90 giây có QR, ví test, pháo giấy, góp, bom và dừng. Đồng bộ host, viewer và sân.
  - **R03.2 · Biên và lỗi** — Chạm lại sau dừng phải bị từ chối. Không ghép cảnh khác trận, không dùng số liệu mô phỏng làm bằng chứng ví.
  - **R03.3 · Bằng chứng** — Timecode 0/20/45/70/90 và ý kiến người dùng về trải nghiệm.
  - Ghi hình 0/20/45/70/90 giây theo TP §7, phiếu miễn phí và một máy dùng USDC test cùng trận. Đảm bảo hết hồi chiêu trước bom. Dừng và thử chạm lại.
  - Phạm vi dự kiến gồm remote, Studio, overlay.

- [ ] **Checkpoint R1** — Duyệt bằng chứng trình diễn thật, kết quả đo và mọi sai lệch so với spec.

- [ ] **R04 — Diễn tập tắt và khôi phục** · Phụ thuộc R03 · Test `stream-handoff`
  - **R04.1 · TP11,AD5** — Tắt từng cờ giữa lúc có khoản chờ, mở giao diện cũ và khởi động lại. Đọc lịch sử, hoàn và thu hồi còn hoạt động.
  - **R04.2 · Biên và lỗi** — Hồi quy bốn gói cũ, Blink, Gift, Bits, Hype, đổi trận và khóa vùng. Không bỏ qua test chậm hoặc lỗi lần đầu.
  - **R04.3 · Bằng chứng** — Nhật ký rollback, so DB trước/sau và kết quả từng suite.
  - Tắt riêng từng tính năng khi có tiền đang chờ. Chứng minh UI cũ chạy, vẫn hoàn, thu hồi và tra cứu được. Test DB sau khởi động lại.
  - Phạm vi dự kiến gồm cờ cấu hình, storage, director.

- [ ] **R05 — Pilot thử 3 buổi** · Phụ thuộc R04 · Test `creator-ws`
  - **R05.1 · TP11** — Ba buổi thử riêng có người tham gia. Đối chiếu phễu, người quay lại, phí, doanh thu/giờ, hoàn và người rời bước ví.
  - **R05.2 · Biên và lỗi** — Loại host, bản ghi trùng, tách môi trường, kiểm tra mẫu số 0. Không suy ra doanh thu thật từ demo.
  - **R05.3 · Bằng chứng** — Bảng từng buổi có mẫu số và phản hồi người tham gia, không chứa thông tin ví cá nhân.
  - Đo phễu QR, tỷ lệ quay lại, rời bước ví, chi phí tài trợ, doanh thu mô phỏng/giờ và tỷ lệ hoàn. Loại host, không trộn tiền thử với thật.
  - Phạm vi dự kiến gồm báo cáo creator, sự kiện phân tích.

- [ ] **R06 — Hồ sơ phát hành** · Phụ thuộc R05 · Test `donate`
  - **R06.1 · TP8,11,AD7** — Đối chiếu hai báo cáo với từng yêu cầu gốc, phiên bản và phản hồi mới nhất của người dùng.
  - **R06.2 · Biên và lỗi** — Cố bỏ một bằng chứng, thay phiên bản hoặc để một lỗi thu trùng. Kết luận phải chuyển về chưa đạt.
  - **R06.3 · Bằng chứng** — Danh sách thiếu, liên kết báo cáo, phạm vi được người dùng duyệt và quyết định hoãn/mở riêng.
  - Tổng hợp điểm theo hai spec, ảnh, lệnh, rủi ro và trạng thái từng nhánh. Ghi quyết định tiếp tục hoặc hoãn. Không tự bật mainnet.
  - Phạm vi dự kiến gồm docs/review/arena-drops, docs/review/tapplay.

- [ ] **Checkpoint R2** — Duyệt hai báo cáo, danh sách thiếu và quyết định riêng về tiền thật.
