# TapPlay — Một lần xác thực, cả khán đài cùng chơi

**Đề xuất sản phẩm cho Bandit Beasts · Thử nghiệm bằng USDC test trước khi mở tiền thật**

## 1. Ý tưởng chính

Biến điện thoại của mỗi khán giả thành tay điều khiển cho trận đấu trên livestream. Quét QR, chọn ngân sách, xác thực bằng passkey một lần rồi chạm để cổ vũ, góp sức gọi sự kiện hoặc thả đồ. Mỗi thao tác trả phí là một khoản micro-USDC có giá hiện ngay trên nút. Streamer kiếm doanh thu từ những lần khán giả quay lại tương tác trong suốt buổi live. Không cần phát hành token riêng cho streamer.

**Ví dụ trong một trận** — Mai quét QR trên OBS, chọn giới hạn 2 USDC trong 15 phút và xác thực bằng Face ID trên thiết bị hỗ trợ. Mai chạm 0,01 USDC để bắn pháo giấy, góp 0,05 USDC mở đợt trọng lực thấp, rồi chọn vùng B và chạm 0,10 USDC để thả bom. Điện thoại hiện **Đã chi 0,16 / 2 USDC · Còn 17 lượt**. Mai kết thúc phiên. Phần 1,84 USDC chưa dùng vẫn ở ví.

## 2. Trải nghiệm trên điện thoại

| Màn hình | Người xem thấy và làm gì |
|---|---|
| Quét QR | Mở Web Remote đúng kênh và trận, xem tên host, sơ đồ sân, độ trễ dự kiến. Có thể cổ vũ miễn phí ngay. QR công khai không chứa quyền chi tiền. |
| Bật TapPlay | Chọn ví passkey, xem số dư USDC, phí được tài trợ hay tự trả, địa chỉ nhận rút gọn và hạn mức. Nếu chưa có USDC, mời chơi miễn phí hoặc vào phòng demo. |
| Cho phép phiên | Chọn trần chi, số lượt và thời hạn. Nút **Cho phép tối đa 2 USDC · 20 lượt · 15 phút** mở xác thực. Nêu rõ đây là quyền chi theo từng chạm, không thu trước 2 USDC. |
| Đang chơi | Luôn hiện tiền đã chi, tiền đang giữ, số lượt, thời gian còn lại và **Dừng phiên**. Chọn món hay vùng chỉ để xem trước. Nút có giá là hành động trả tiền duy nhất. Không mua khi giữ tay hoặc vuốt. |
| Theo dõi | Mỗi lượt có trạng thái riêng, biên nhận và kết quả trên OBS. Có thể tắt hiển thị tên. Khi kết thúc, hiển thị lịch sử, tổng đã chi và trạng thái thu hồi quyền. |

## 3. Những gì một cú chạm có thể làm

Giá thử nghiệm, chưa phải giá bán. Mỗi nút ghi rõ người xem đang mua hiệu ứng cá nhân hay góp một phần vào mục tiêu chung.

| Nút trên điện thoại | Giá USDC | Phản hồi trên sân và OBS |
|---|---:|---|
| **Vỗ tay** | Miễn phí | Cộng Hype theo giới hạn hiện có. Người chưa có ví vẫn tham gia được. |
| **Pháo giấy** | 0,01 | Pháo giấy mang màu đội đã chọn. OBS gộp nhiều lượt gần nhau thành một đợt và hiện tổng số người. |
| **Góp trọng lực thấp** | 0,05 | Một lượt thêm một vạch vào thanh 10 vạch của phòng. Đủ 10 mở một sự kiện `low_grav` qua Director. |
| **Thả bom / vũ khí** | 0,10 | Chọn A/B/C, báo trước 3 giây, rồi thực hiện đúng [luật thả đồ](SPEC-arena-drops.md). |

**Mục tiêu chung** chỉ mở khi map hỗ trợ và Director đã giữ được suất. Trong cửa sổ 20 giây, mỗi người góp tối đa 2 vạch. Chỉ giữ hạn mức nội bộ khi bấm, chưa chuyển tiền. Hết giờ thiếu người thì giải phóng toàn bộ. Khi đủ 10, khóa thanh, xác minh lại quyền từng người và chỉ thu nếu có thể xử lý cả nhóm theo nguyên tắc tất cả cùng thành công hoặc cùng hủy. Nếu chưa hỗ trợ điều kiện này, chạy thanh góp bằng phiếu miễn phí và ẩn giá.

**20 lượt** là trần cho cả phiên, không phải 20 quả bom liên tiếp. Pháo giấy có thể chạy trong lúc bom hồi chiêu. SOL và USDC dùng chung hạn mức tác động gameplay, không có ưu tiên cho người chi nhiều hơn. Host có thể tắt từng món, khóa mọi tương tác trả tiền hoặc chỉ bật cổ vũ. Người đang thi đấu không được mua tác động vào trận của mình.

## 4. Phiên passkey và micro-USDC

Đề xuất thử **LazorKit trên Solana** cho ví passkey, tài trợ phí mạng và quyền ký giới hạn theo phiên. Đây là yêu cầu cần kiểm chứng bằng bản thử tích hợp. Không coi khả năng cụ thể của nhà cung cấp là đã xác nhận.

- Quyền chỉ dành cho đúng mạng, chương trình thanh toán, mint USDC, ví người xem, host, treasury, phòng, trận và danh mục giá đã duyệt. Không cấp quyền chuyển tùy ý. Không đưa khóa phiên vào QR, OBS, log hay URL.
- Mặc định thử tối đa 100.000 đơn vị USDC nhỏ nhất mỗi lượt, 2.000.000 mỗi phiên, 20 lượt hoặc 15 phút. Tính số nguyên với mint thử nghiệm có 6 chữ số thập phân. Dừng khi chạm bất kỳ trần nào, đổi host, đổi trận hoặc người dùng thu hồi. Không tự gia hạn hay tự đổi sang SOL.
- Chương trình hoặc ví phải cưỡng chế được giới hạn chi và người nhận độc lập với giao diện. Nếu không đáp ứng, ẩn chế độ một chạm, cho ký từng lượt với nhãn rõ ràng. Khi hết quỹ tài trợ phí, dừng báo giá mới, không âm thầm chuyển phí sang viewer.
- **Dừng phiên** khóa thao tác mới ngay, yêu cầu thu hồi quyền và hiển thị trạng thái đến khi xác nhận. Giao dịch đã gửi tiếp tục đối soát. Mở lại trang không tạo phiên chi thứ hai.

## 5. Từ cú chạm đến trận đấu

1. Server kiểm tra người xem, chính sách host, thời gian trận, giá, vùng và sức chứa Director. Giữ nguyên tử ngân sách, lượt và suất cần thiết trước khi gửi thanh toán. Tổng đã chi cộng đang giữ không vượt trần kể cả khi mở hai tab.
2. Mỗi lần chạm có một `tapId` duy nhất, gắn với phiên, trận, hành động, số tiền và hạn báo giá. Gửi lại cùng ID trả về biên nhận cũ. Mẫu dữ liệu TypeScript dự kiến cho Web Remote

   ```ts
   const tap = {
     tapId: "tap_042", sessionId: "session_07", matchId: "match_12",
     action: "arena_drop", kind: "bounce_bomb", zone: "B",
     quoteId: "quote_18",
   } as const;
   ```

3. Server xác minh giao dịch USDC theo báo giá. Chưa rõ kết quả thì hiện **Đang đối soát**, không yêu cầu chạm trả tiền lại. Thất bại thì nhả chỗ và hạn mức. Sau xác nhận, ghi sổ và phát lệnh đúng một lần, kể cả khi dịch vụ khởi động lại.
4. Nếu đã thu nhưng không thể phát hiệu ứng, ghi nghĩa vụ hoàn đúng số USDC cho người mua, không tự chuyển sang donate thường. Giữ tiền chưa phân chia đến khi thực hiện thành công. Hoàn có mã đối soát riêng, lỗi hoàn phải hiện trong bảng xử lý của host. Với lượt góp, áp dụng cho toàn nhóm. Bom đã nổ nhưng mọi người né được vẫn là thành công.
5. **Ranh giới với SOL** — dùng chung gameplay và OBS. Thanh toán, hoàn tiền và sổ USDC độc lập với gói SOL `call`. Chính sách lượt thay thế trong spec thả đồ chỉ dành cho SOL. Không mở USDC thật trước khi kiểm thử được luồng hoàn và thu hồi quyền.

## 6. Doanh thu streamer

[Dashboard creator](SPEC-creator-revenue.md) tách SOL và USDC. Theo từng buổi live, hiển thị người trả tiền duy nhất, lượt theo món, người quay lại, tổng thu, chờ thực hiện, đã hoàn, phần host, phần treasury và phí tài trợ. Không ghi giao dịch demo vào doanh thu. Không trả thưởng cho khán giả theo kết quả trận.

**Ví dụ minh họa** — 100 người, mỗi người mua 5 lượt pháo giấy và 1 lần thả đồ thành công trong cả buổi qua nhiều trận. Tổng 15 USDC. Với tỷ lệ đề xuất 70/30, host nhận 10,50 USDC và treasury nhận 4,50 USDC trước chi phí tài trợ. Đo chi phí thực tế mỗi lượt trước khi chốt giá 0,01 USDC.

## 7. Demo Day trong 90 giây

- **0–20 giây** — chiếu trận Mỹ Đình và QR. Cả phòng mở remote, nhận điểm thử miễn phí có nhãn **Demo · Không có giá trị tiền**. Một điện thoại trình diễn riêng luồng passkey và USDC test.
- **20–45 giây** — cả phòng chạm pháo giấy, OBS hiện số người tham gia. Người trình diễn chạm liên tiếp và cho thấy hạn mức giảm mà không mở lại ví.
- **45–70 giây** — cả phòng góp phiếu bật trọng lực thấp. Hai Beast bật nhảy trên sân. Máy chiếu hiện thanh tiến độ và tên người góp cuối.
- **70–90 giây** — khi hết hồi chiêu, người trình diễn thả bom ở B. Cả phòng xem đếm ngược, kết quả né bom và bảng doanh thu mô phỏng. Bấm dừng phiên và chứng minh lượt tiếp theo bị chặn.

## 8. Nghiệm thu và quyết định mở thử nghiệm

| Kiểm thử | Điều kiện đạt |
|---|---|
| Phiên có tài trợ phí | Một lần xác thực khởi tạo, 20 lượt pháo giấy hợp lệ không hiện lại ví. Lượt 21 bị chặn dù còn tiền. Thử riêng trần tiền, hết 15 phút và thu hồi giữa phiên. |
| Hai tab, gửi lại, mất mạng, khởi động lại | Không vượt hạn mức, không ghi trùng tiền hay hiệu ứng. Biên nhận khôi phục đúng trạng thái. |
| Phòng đổi trận, host tắt, thanh góp dừng ở 9/10 | Không thu lượt chưa gửi. Khoản đã thu nhưng chưa thực hiện được hoàn một lần. Không có giao dịch sang trận sau. |
| 50 người cùng chạm | Phản hồi trạng thái đang xử lý trên điện thoại trong 200 ms ở p95. Đo riêng độ trễ xác minh, hàng đợi và OBS. Không vượt giới hạn Director. |
| Đối soát | Tổng đã thu bằng tổng đã chia cộng số dư chưa chia, số chờ hoàn và số đã hoàn. Chi phí tài trợ ghi riêng. SOL, USDC test, điểm demo và USDC thật không trộn lẫn. |

**Đo giá trị sản phẩm** trong ít nhất 3 buổi thử bằng tỷ lệ quét QR → chạm lần đầu → trả tiền lần hai, doanh thu host mỗi giờ, phí tài trợ trên mỗi lượt và tỷ lệ hoàn. Báo cáo riêng nhóm chưa có USDC để biết bao nhiêu người dừng ở bước ví.

**Vị trí tích hợp** — luồng viewer tại `apps/web/src/editors/remote.ts`, OBS tại `apps/web/src/editors/overlay.ts`, kiểu sự kiện tại `packages/shared/src/stream.ts`, điều phối tại `apps/server/src/stream/director.ts`. Tách xác minh USDC khỏi `apps/server/src/chain/donatechain.ts`. Bổ sung test phiên, đối soát và hồi quy SOL tại `apps/server/test/`.

Sau khi triển khai, chạy `npm run typecheck`, `npm test`, `npm run build`. Lưu ảnh điện thoại, OBS, sân đấu, số đo draw calls, tam giác, lỗi console/shader và báo cáo nghiệm thu vào `docs/review/tapplay/`. Mục tiêu trên 80% và mọi ca kiểm soát chi, thu hồi, hoàn tiền phải đạt trước thử nghiệm tiền thật.

## 9. Thiết kế trải nghiệm một buổi live

### TP1 · Trước giờ lên sóng

Streamer vào Studio, chọn phòng riêng, bật **Khán đài tương tác**, chọn nguồn thu được phép và xem trước QR. Bảng điều khiển có ba chế độ độc lập về dữ liệu, mỗi phòng chỉ chạy một môi trường tại một thời điểm.

| Chế độ | Ai dùng | Điều người xem phải thấy |
|---|---|---|
| Tập thử | Host thử hiệu ứng và khán giả bỏ phiếu | Nhãn “Demo” trên từng màn hình, điểm thử không chuyển nhượng, không có nút rút. |
| Thử tích hợp | Nhóm kiểm thử dùng ví và USDC thử nghiệm | Mạng, token thử, trạng thái tài trợ phí. Từ chối địa chỉ nhận hoặc token của môi trường thật. |
| Live | Chỉ phòng đủ điều kiện sau nghiệm thu | Đơn vị tiền trên từng nút, ngân sách phiên, quy tắc hoàn, liên kết biên nhận. |

Host có thể chọn **Chỉ cổ vũ**, **Khán đài cùng góp** hoặc **Mở thả đồ**. Mỗi mức bật thêm nhóm thao tác tương ứng. Trước khi bật, hiển thị món bị khóa do luật map, ví nhận doanh thu và chế độ cuối trận. Nút **Ngừng nhận tiền** chặn báo giá mới, giữ đối soát cho lệnh đã gửi. Nút **Dừng hiệu ứng** hủy cả lượt chưa thực hiện và kích hoạt xử lý bù. Không xóa lịch sử khi tắt.

### TP2 · Màn hình khi đang xem

```text
MỸ ĐÌNH   •   LIVE               Hiệp 1   02:06
Ngân sách 2,00 USDC                 [Dừng phiên]
Đã chi 0,16    Đang giữ 0,05    Có thể dùng 1,79
16 lượt còn trống                     Còn 12:40

[ Vỗ tay miễn phí ]   [ Pháo giấy · 0,01 USDC ]

Cùng bật trọng lực thấp       8/10     còn 07s
■■■■■■■■□□     Bạn đã góp 1/2
[ Góp 1 vạch · 0,05 USDC nếu đủ 10 ]

Thả xuống sân                  Hồi chiêu 08s
[ Bom ]   [ Súng thổi ]   [ Bom chuyền tay ]
[ Xem vị trí và giá ]              [ Lịch sử ]
```

- **Lần đầu** — mở thẳng trận từ QR, bật sẵn lối miễn phí. Cho xem thử phản hồi mẫu có nhãn trước khi kết nối ví. Không tự bật phiên khi người xem chỉ kết nối ví. Nếu ví không đủ số dư, cho giảm trần chi hoặc tiếp tục miễn phí.
- **Chạm nhanh** — sau khi cấp quyền, pháo giấy cần một chạm. Thả đồ cần chọn món và vùng rồi một lần chạm vào nút có giá. Chặn double tap trên cùng nút khi yêu cầu trước chưa được server nhận. Không tự gửi lại thao tác người dùng đã hủy. Rời tab thì không tự phát sinh lượt.
- **Phản hồi** — cập nhật “Đã gửi” ngay tại nút, hiện tiền đang giữ khi server chấp nhận. Chỉ hiện “Đã thanh toán” khi xác minh xong. Nếu quá 5 giây chưa rõ, hiện dòng đối soát có ID ngắn và nút xem trạng thái. Không yêu cầu trả lại. OBS không phải nguồn xác nhận tiền.
- **Cuối trận** — đóng phiên chi, tiếp tục cập nhật biên nhận chờ hoàn. QR cũ có thể dẫn đến trang phòng mới của host nhưng yêu cầu xác thực quyền mới cho trận mới. Màn tổng kết tách “Bạn đã tham gia” và “Bạn đã chi”, không xếp hạng theo số người bị loại.

### TP3 · Đạo diễn khoảnh khắc trên stream

**Pháo giấy** — gộp hiệu ứng theo đội trong cửa sổ đề xuất 500 ms, ví dụ 14 lượt của 9 người tạo một đợt pháo ghi “9 người cổ vũ · 14 lượt”. Mỗi lượt có biên nhận riêng. Tên ẩn danh vẫn tính vào số người nhưng không lộ ví. Không cộng 30 Hype như gói SOL. Giữ nhịp hiệu ứng mỹ thuật độc lập với các sự kiện lớn.

**Cùng góp** — mở thanh khi Director có thể giữ lịch cho toàn bộ 20 giây và thời lượng sự kiện trước vùng an toàn. Mỗi người tối đa hai vạch nên cần ít nhất năm người. Ở 8/10, OBS hiện “Còn hai lượt!”. Nếu hai người tranh vạch cuối, chỉ một yêu cầu giữ được tiền. Vạch đang giữ dùng sọc, đủ 10 chuyển sang “Đang xác minh”. Nếu một người rút quyền trước khi gửi nhóm, bỏ vạch đó và mở lại nếu còn giờ. Khi giao dịch đã gửi, đợi kết quả cuối cùng. Không tách một nhóm thất bại thành các lệnh thu riêng lẻ.

**Ví dụ nhóm** — 5 người cùng góp mỗi người 2 vạch. Tổng 0,50 USDC. Khi trọng lực thấp bắt đầu thành công, phần host là 0,35 và treasury là 0,15 theo tỷ lệ thử. Nếu server hủy trước khi bắt đầu sau khi đã thu, từng người nhận lại đúng 0,10. Nếu chưa hỗ trợ giao dịch nhóm nguyên tử, thay toàn bộ nút bằng “Góp phiếu miễn phí”, không giữ tiền.

**Thả đồ** — chỉ chi một lần cho hành động được chọn. Gọi cùng dịch vụ đặt chỗ với SOL. Gửi món, vùng và mã báo giá tới server, không cho client chỉ định lực, người trúng hay giá. Trên OBS, ưu tiên cảnh báo sàn đấu hơn bản tin pháo giấy. Xem [nhịp cảnh báo và luật vật lý](SPEC-arena-drops.md).

## 10. Quyền chi, biên nhận và đối soát

### TP4 · Phạm vi thử nghiệm ví

Kiểm chứng trên điện thoại thật theo từng mục. Ghi mạng, phiên bản SDK, ví và kết quả vào báo cáo. Kết quả chưa xác minh được tính là chưa hỗ trợ.

| Chứng minh cần có | Nếu thiếu |
|---|---|
| Đăng ký, xác thực passkey, khôi phục kết nối trên thiết bị được hỗ trợ | Giữ QR và demo miễn phí. Không quảng bá một lần xác thực cho thiết bị chưa thử. |
| Giới hạn người nhận, chương trình, mint, giá, tổng tiền, lượt và thời gian được cưỡng chế ở ví hoặc chương trình | Tắt ủy quyền theo phiên, chỉ hiển thị giao dịch ký từng lượt nếu có đường xác minh an toàn. |
| Tài trợ phí có ngân sách và ngừng được | Hiện hết quỹ và chặn lượt mới. Để riêng năng lực xử lý hoàn tiền. |
| Thu hồi quyền độc lập với đóng tab, xác thực được trạng thái thu hồi | Không mở phiên một chạm cho người dùng thật. |
| Giữ tiền chưa chia, hoàn và chia đúng một lần sau khi có kết quả | Chỉ thử mô phỏng hoặc mạng test. Không nhận USDC thật. |

### TP5 · Mô hình dữ liệu đề xuất

| Bản ghi | Trường lõi | Bất biến |
|---|---|---|
| Phiên | sessionId, wallet, roomId, matchId, host, environment, limits, expiresAt, policyVersion, status | Một quyền đang hoạt động cho một ví trong trận. Không sao chép khóa bí mật vào DB ứng dụng. |
| Lượt | tapId, sessionId, quoteId, action, amountAtomic, groupId hoặc dropId, sequence | Cùng ID và nội dung trả cùng kết quả. Đổi nội dung với ID cũ bị từ chối. |
| Biên nhận | network, mint, signature, instructionIndex, tapId, amountAtomic, paymentState | Một giao dịch nhóm có thể chứa nhiều phần góp. Mỗi phần có định danh riêng và tổng khớp tuyệt đối. |
| Lệnh hiệu ứng | effectId, matchId, roundId, dueAt, deadline, status, outcome | Mỗi lượt cá nhân hoặc nhóm thành công sinh đúng một lệnh. Không chuyển sang trận khác. |
| Bút toán | entryId, receiptId, asset, kind, amountAtomic, externalRef | Ghi nối tiếp, sửa sai bằng bút toán đối ứng. Hoàn và chia loại trừ lẫn nhau. |

Số tiền khả dụng bằng trần phiên trừ tiền đã xác minh chi và tiền đang giữ. Số lượt trống tính tương tự. Cập nhật cả hai trong cùng giao dịch lưu trữ. Đề xuất tính trần theo tổng chi gộp để hoàn tiền sau đó không tự khôi phục quyền chi. Hủy trước khi thu trả cả hạn mức tiền lẫn lượt. Số dư ví thực tế được kiểm tra lại trước khi gửi.

### TP6 · Xử lý lỗi theo từng mốc

| Mốc | Sự kiện | Kết quả quan sát được |
|---|---|---|
| Trước khi gửi | Hết hạn, thiếu tiền, đổi giá, đổi trận, host tắt | Hủy giữ chỗ, nêu lý do cụ thể, không có giao dịch. Không tự nâng giá. |
| Đã gửi | Mất mạng, RPC trễ, mở lại ở tab khác | Giữ trạng thái đang đối soát, tra bằng tapId. Chưa có chứng cứ thất bại thì không giải phóng để chi lần hai. |
| Đã thu | Tiến trình dừng trước khi phát hiệu ứng | Ghi biên nhận và lệnh cần phát trong cùng giao dịch DB. Khi hoạt động lại, kiểm tra trận, hạn và nhật ký thực thi trước khi xử lý. |
| Đang thực hiện | Không rõ đã phát hay chưa | Đối chiếu theo effectId, không tự phát lại. Đưa vào danh sách cần kiểm tra nếu thiếu bằng chứng. |
| Hoàn thành | Pháo được phát, sự kiện bắt đầu hoặc món chạm sàn | Chia theo tỷ lệ đã chốt lúc báo giá. Người xem nhìn thấy kết quả, kể cả bom trượt. |
| Không thực hiện được | Mất trận hoặc món bị hủy sau khi thu | Chuyển toàn bộ khoản liên quan sang chờ hoàn. Nếu gửi hoàn lỗi, tra giao dịch trước khi thử lại. Người xem theo dõi bằng biên nhận kể cả sau khi phiên đóng. |

Ví dụ đối soát cuối buổi, đơn vị USDC. Thu 12,00 gồm 9,00 đã chia (6,30 host và 2,70 treasury), 1,50 chờ kết quả, 0,50 chờ hoàn và 1,00 đã hoàn. Tổng bằng 12,00. Chi phí tài trợ nằm ở dòng riêng theo tài sản thực trả. Không cộng gộp SOL và USDC theo tỷ giá tự đặt.

## 11. Tiêu chí pilot và quyết định tiếp tục

- Thu sự kiện mở QR, chọn miễn phí, cấp quyền, chạm, xác nhận, bắt đầu hiệu ứng, kết quả, hoàn và thu hồi. Dùng ID giả danh theo phiên, không ghi dữ liệu sinh trắc, khóa hoặc nội dung ký vào phân tích.
- Báo cáo theo từng buổi, tách demo, test và live. Tỷ lệ mua lại bằng số người có ít nhất hai lượt trả phí đã thực hiện chia cho số người có ít nhất một lượt đã thực hiện. Tách lượt của chính host và dữ liệu thử. Không tính tỷ lệ nếu mẫu số bằng 0.
- Dừng nhận lượt mới nếu sai người nhận, vượt trần, trùng thu, mất cân đối hoặc phát hiện quyền đã thu hồi vẫn chi được. Giữ đường đọc biên nhận, hoàn và hỗ trợ hoạt động. Chỉ mở lại sau khi tái hiện, sửa và chạy lại ca lỗi.
- Trước live cần quyết định nguồn tiền tài trợ, phương án giữ và hoàn USDC, người chịu trách nhiệm xử lý lỗi và chính sách theo khu vực. [Kế hoạch](../tasks/plan-tapplay.md) và [checklist](../tasks/todo-tapplay.md) tách các quyết định này khỏi demo.
