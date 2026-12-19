# Bandit Beasts — Khán giả thả đồ xuống sàn đấu

**Bản đề xuất · Mở rộng [stream-interact](SPEC-stream-interact.md) · Chưa triển khai**

## 1. Khoảnh khắc muốn tạo ra

Hai Beast đang giằng co giữa sân Mỹ Đình. Linh quét QR trên stream, chọn **Bom bật nảy → Giữa sân**. Một vòng sọc nhấp nháy chậm dưới chân cả hai, kèm tiếng còi và đồng hồ 3 giây. Một Beast buông tay chạy, con còn lại cố giữ vị trí rồi bị hất văng. Trên OBS hiện **“Linh thả bom · Hất tung 1 Beast”**. Lần sau Linh có thể thả súng thổi để cả hai chạy tới tranh.

Khán giả chọn **món gì, ở đâu**. Người chơi quyết định **né, tranh hay tận dụng**. Streamer có thêm lý do để trò chuyện với khán giả và nhận donate nhiều lần trong buổi live. Mỗi lượt có giá và tác dụng rõ ràng, không có đặt cược, thưởng tiền theo kết quả hay vật phẩm bán lại.

## 2. Luồng trên điện thoại và OBS

1. QR trên OBS mở Web Remote đúng phòng. Hiện tên streamer, bản đồ, thời gian còn lại và hai lựa chọn **Cổ vũ miễn phí** theo luồng Hype hiện có hoặc **Thả đồ**. Chỉ yêu cầu kết nối ví khi chọn donate.
2. Chọn thẻ vật phẩm có hình, tác dụng, giá và thời gian báo trước. Sơ đồ sân nhìn từ trên xuống dùng cùng ký hiệu A/B/C với OBS. Bấm vùng để xem trước, không điều khiển bằng tọa độ trên video vì stream có độ trễ.
3. Màn xác nhận ghi rõ **“Thả súng thổi · B giữa sân · 0,005 SOL + phí mạng”**, tên hiển thị hoặc ẩn danh, thời gian chờ dự kiến và chính sách khi không thả được. Chỉ mở ví sau khi server giữ chỗ. Khóa nút trong lúc ký, hủy ký thì trả chỗ.
4. Điện thoại hiện lần lượt **Đang xác minh → Đã nhận donate → Chờ thả → Đang rơi → Kết quả**. Cho xem biên nhận và khôi phục trạng thái sau khi tải lại. OBS chỉ đếm ngược khi server thực sự bắt đầu thả.
5. Khi kết thúc, hiển thị một dòng trong 3 giây, ví dụ **“Bông nhặt súng của Linh”**, **“Cả sân né được!”** hoặc **“Không ai nhặt”**. Ẩn danh áp dụng trên mọi màn hình. Lọc tên và lời nhắn theo quy tắc stream hiện tại.

## 3. Ba món thử nghiệm

Các thông số dưới đây dùng cho playtest. Khoảng cách tính theo đơn vị thế giới của game. Mọi món đều báo trước 3 giây, bóng rơi và vòng đếm ngược cùng chỉ một điểm cố định.

| Món | Khi chạm sàn | Cách đối phó |
|---|---|---|
| **Bom bật nảy** | Nổ một lần trong bán kính 3. Lực đẩy ngang giảm tuyến tính từ 60% lực nổ rocket ở tâm về 0 tại mép. Không trừ máu trực tiếp, không gán mạng hạ cho người donate. | Rời vòng hoặc núp sau vật cản đặc. Vẫn có thể rơi khỏi sàn. |
| **Thùng súng thổi** | Tạo một điểm nhặt `blower` dùng một lần, hết hạn sau 10 giây. Dùng cơ số đạn và luật bắn sẵn có. | Ai cũng có thể tranh, kể cả đối thủ của streamer. |
| **Thùng bom chuyền tay** | Tạo điểm nhặt `hot_potato` trong 10 giây. Người nhặt phải bắn trúng mới bắt đầu cơ chế chuyền bom hiện có. | Tránh đường bắn hoặc chuyền lại trước khi nổ. |

Bom rơi chỉ gây xung lực lúc chạm sàn. Thùng không có va chạm khi rơi. Dùng luật nhặt vũ khí hiện có, không ghi đè vũ khí đang cầm. Nếu nhiều người hợp lệ cùng tick, chọn người gần nhất rồi phân xử bằng ID ổn định. Xóa điểm ngay khi nhặt, không hồi sinh. Khi hết vòng, xóa toàn bộ vật thể tạm. Không tạo NFT, rương kho đồ, `stream_drop` hay `spawn_crate` thưởng tài nguyên.

## 4. Quyền điều khiển và cân bằng

- **Host** bật theo phòng giải trí riêng, mặc định tắt. Cho phép tắt từng món, tạm dừng ngay và thử miễn phí trong phòng tập với nhãn **Thử**. Không mở ở phòng tính hạng, giải thưởng hay chế độ chưa xác nhận tương thích. Bản đầu chỉ hỗ trợ trận có đồng hồ và luật vũ khí tương thích.
- **Bản đồ** thử nghiệm đầu tiên là `my_dinh_arena`. Đánh dấu A, B, C theo sơ đồ cố định của sân. Mỗi vùng có điểm rơi do tác giả map duyệt. Server kiểm tra sàn còn tồn tại, khoảng trống phía trên, đường tiếp cận, khoảng cách tới mép tối thiểu 3 và loại vùng hồi sinh, điểm ghi bàn, vùng nguy hiểm. Ẩn vùng không hợp lệ. Không nhận ID mục tiêu, không bám theo người chơi.
- **Điều phối** dùng chung Chaos Director. Gói thả tính là một sự kiện lớn. Giữ giới hạn hàng đợi 12, khoảng cách sự kiện lớn 18 giây, hồi chiêu donate sự kiện 25 giây, tối đa 8 lượt sự kiện donate/trận, tính chung với `call` và `now`. Chỉ giữ một suất thả đang chờ mỗi phòng. Một ví tối đa 2 lần thả/trận. Không cho mua ưu tiên.
- **Cuối trận** chỉ báo giá khi lịch dự kiến đủ chỗ cho thời hạn ký, chờ, cảnh báo và thời gian tồn tại trên sàn trước 30 giây cuối. Kiểm tra lại khi xác minh, xuất hàng đợi và chạm đất. Nếu host dừng, vùng mất an toàn hoặc hết thời gian, hủy hiệu ứng chưa xảy ra. Vũ khí đã nhặt tuân theo luật trận bình thường.
- **Hiển thị** dùng vòng sọc và biểu tượng bom, vòng nét đứt và biểu tượng thùng, kèm số giây. Không phụ thuộc màu hay âm thanh. Tắt rung camera khi giảm chuyển động. Bản tin OBS không che tâm sân hay đồng hồ trận.

## 5. Nâng cấp donate SOL

Giữ nguyên bốn gói và thứ tự mã hóa on-chain. Trong **Gọi Hỗn Loạn** (`call`) thêm nhánh **Thả đồ** bên cạnh **Gọi sự kiện**. Cả hai cùng giá 5.000.000 lamport và +30 Hype một lần. Tách lựa chọn trong ý định donate phía server, không thêm chỉ số gói mới. Giữ `donateSplit` và [sổ doanh thu](SPEC-creator-revenue.md) hiện tại. Với host mặc định 70%, một lượt chia 3.500.000 cho host và 1.500.000 cho treasury.

Ví dụ phần dữ liệu bổ sung trong yêu cầu báo giá TypeScript, theo kiểu chuỗi định danh hiện có ở shared

```ts
type ArenaDrop = {
  kind: "bounce_bomb" | "blower" | "hot_potato";
  zone: "A" | "B" | "C";
};

const choice = { pack: "call", drop: { kind: "blower", zone: "B" } } as const;
```

- Chỉ khán giả có ví hợp lệ ngoài danh sách thi đấu được mua. Từ chối `drop` đi kèm `event`, gói khác, vùng sai hoặc món bị khóa. Client cũ không gửi `drop` giữ nguyên hành vi. Blink, Gift và Bits chưa có giao diện chọn vùng giữ luồng cũ.
- Khi báo giá, giữ nguyên tử suất, hạn mức và lịch với các yêu cầu cạnh tranh. Lưu bền vững `nonce`, ví, trận, gói, giá, món, vùng, điểm đã duyệt và hạn ký. Hết hạn thì nhả suất nhưng giữ bản ghi đối soát. Chỉ lấy lựa chọn từ bản ghi này sau khi xác minh giao dịch. Không cho đổi vùng lúc gửi chữ ký.
- Một biên nhận hợp lệ chỉ cộng doanh thu, Hype và tạo lệnh thả một lần. Dùng khóa duy nhất cho chữ ký và nonce, lưu trạng thái qua restart. Director nhận hành động riêng `arena_drop`, không chạy thêm `trigger_event`. Gửi cùng `dropId`, vị trí, loại, thời điểm chạm đất theo đồng hồ trận và trạng thái tới game, remote, OBS. Client kết nối lại dựng phần còn lại từ snapshot, không phát lại vụ nổ.
- Chưa xác minh được thì hiện **Đang đối soát**, không mời ký lần hai. Giao dịch thất bại không kích hoạt gì. Nếu tiền đã chuyển mà hiệu ứng không thể thực hiện, ghi **Đã nhận donate · Không thả được** kèm lý do và biên nhận. Không tự đổi sang sự kiện khác, không tự trừ thêm tiền.
- **Chính sách đề xuất cần duyệt trước khi mở tiền thật** — do SOL đã chia, cấp một lượt thay thế cùng món tại phòng của cùng host, người xem chủ động chọn lại vùng trong 7 ngày. Lượt thay thế chịu giới hạn trận như lượt thường, không cộng lại tiền hay Hype, chỉ tiêu hao khi chạm đất. Nếu host không mở lại, đưa vào danh sách hỗ trợ xử lý. Nêu rõ trước khi ký rằng đây không phải hoàn SOL tự động. Bom nổ hụt hoặc thùng không ai nhặt vẫn là lượt đã thực hiện.

## 6. Kết nối với TapPlay

Xem [spec sản phẩm TapPlay](SPEC-tapplay.md) cho luồng QR, phiên passkey, micro-USDC, doanh thu streamer và kịch bản Demo Day. Quy tắc thanh toán SOL tại mục 5 chỉ áp dụng cho nhánh SOL.

**Demo không cần ví** — chiếu QR phòng tập, mỗi điện thoại có một phiếu chọn món trong 10 giây. Server thả món thắng ở giữa sân, hòa thì ưu tiên món ít xuất hiện nhất trong phiên. OBS hiện số phiếu và kết quả. Tách hoàn toàn dữ liệu demo khỏi doanh thu và bảng donor.

**Micro-USDC** — thử nghiệm riêng trên môi trường test với giá giả định 0,10 USDC/lượt. Khảo sát LazorKit hoặc ví hỗ trợ passkey, tài trợ phí và quyền theo phiên. Chỉ bật thao tác một chạm nếu có thể giới hạn đúng chương trình, token, người nhận, số tiền và thời hạn. Ví dụ tối đa 2 USDC, 20 lượt hoặc 15 phút, dừng ngay khi chạm bất kỳ giới hạn nào. Hiện số còn lại và nút thu hồi. Không tự gia hạn. Nếu thiếu điều kiện thì ký từng lượt. Cần luồng xác minh và sổ USDC riêng, không cộng đơn vị USDC vào lamport. Chưa giả định nhà cung cấp hỗ trợ đủ các điều kiện này.

**Ý tưởng mở rộng** — đệm lò xo cứu người ở mép sân, quạt gió đổi hướng đường chạy, hoặc thùng đôi ở hai đầu sân khi cả phòng đạt mốc Hype. Chỉ thử sau khi đo được mức độ ảnh hưởng của ba món đầu.

## 7. Nghiệm thu khi triển khai

Xem [kế hoạch chung](../tasks/plan-tapplay.md) và [checklist](../tasks/todo-tapplay.md). Các mục 8–10 dưới đây là điều kiện bổ sung cho từng ca thử tương ứng.


| Ca thử | Kết quả bắt buộc |
|---|---|
| Quét QR, chọn từng món, xác nhận, xem OBS | Đúng phòng, giá, vùng và kết quả. Từ lúc Director phát lệnh đến khi chạm đất có đủ 3 giây cảnh báo theo đồng hồ trận. |
| Bom ở tâm, mép, sau tường và ngoài vòng | Lực hữu hạn đúng quy tắc, chỉ áp dụng một lần. Không xuyên tường, không gây sát thương trực tiếp. |
| Hai người nhặt cùng tick, thùng bỏ trống, đổi vòng | Chỉ một người nhận đúng món, thùng tự biến mất sau 10 giây hoặc khi kết thúc vòng. |
| Ví người chơi, phòng khóa, vùng sai, hai báo giá đồng thời tranh suất cuối | Từ chối trước khi mở ví. Tối đa một báo giá giữ được suất cuối. |
| Hủy ký, xác minh muộn, host dừng lúc đếm ngược, server khởi động lại | Nhả chỗ, đối soát đúng biên nhận. Không thả muộn, không mất hoặc cấp trùng quyền thay thế. |
| Gửi lại cùng chữ ký 10 lần, tải lại OBS và remote | Một bản ghi doanh thu, một lần +30 Hype, tối đa một lần chạm đất. Bốn gói cũ vẫn hoạt động. |
| 50 yêu cầu trong 5 giây, kiểm tra WebGPU và WebGL2 | Không vượt hạn mức, giữ mục tiêu server 60 Hz. Không lỗi console/shader. So cùng góc máy trước và trong khi thả, mục tiêu tăng tối đa 10 draw calls và 10.000 tam giác. |

**Chỉ số pilot** — đo số lượt mở QR → chọn món → ký → xác minh → chạm đất, tỷ lệ người quay lại thả lần hai, số lượt phải thay thế và doanh thu host/giờ. Mục tiêu ít nhất 95% lượt đã xác minh chạm đất đúng vùng trong 100 lượt thử, không có giao dịch ghi trùng. Tách thời gian xác minh ví khỏi thời gian chờ Director.

**Điểm tích hợp** — kiểu và giới hạn ở `packages/shared/src/{stream,constants}.ts`. Báo giá và điều phối ở `apps/server/src/{chain/donatechain,game/crowd,stream/director}.ts`, vật lý ở `game/chaos-gameplay.ts`. Giao diện ở `apps/web/src/ui/hud/spectator.ts` và `apps/web/src/editors/{remote,overlay}.ts`. Bổ sung ca kiểm thử vào `apps/server/test/donate.test.ts` và bộ test gameplay.

Chạy từ thư mục gốc sau khi triển khai

```sh
npm run typecheck
npm test
npm run build
```

Lưu ảnh remote, OBS, cảnh báo và kết quả trên sân cùng số đo hiệu năng, kết quả lệnh và điểm nghiệm thu vào `docs/review/arena-drops/report.md`. Chỉ đánh dấu hoàn thành khi đạt trên 80% và không còn lỗi tính tiền trùng hay kích hoạt sai trận.

## 8. Thiết kế một lượt thả ở Mỹ Đình

### AD1 · Đọc sân trước khi quyết định

**Tình huống** — Đội Đỏ đang dồn cả hai người về phía bóng. Khán giả muốn tạo một pha tranh chấp mới. Chọn bom để buộc họ tản ra, chọn súng thổi để kéo một người về cánh trống, hoặc thả bom chuyền tay giữa sân để hai đội cân nhắc có đáng bỏ bóng đi nhặt hay không. Không cho biết trước ai sẽ trúng. Nếu luật của mode không cho phép dùng một món, server loại món đó khỏi danh sách trước khi mở ví.

Mẫu màn hình dọc, nội dung và giá được lấy từ báo giá của đúng phòng

```text
MỸ ĐÌNH · Hiệp 1       02:06     Trực tiếp
Chọn món
[Bom bật nảy]   [Súng thổi]   [Bom chuyền]
Chọn nơi rơi                     ↑ Khán đài
┌────────────────────────────────────────┐
│     A            B             C       │
│  Cánh trái    Giữa sân     Cánh phải   │
└────────────────────────────────────────┘
B · Cảnh báo 3 giây · Cả hai đội đều bị đẩy
Có thể trượt nếu mọi người chạy khỏi vòng.
[ Thả bom ở B · 0,005 SOL + phí mạng     ]
[ Ẩn tên ]                    Lịch sử
```

- A/B/C cố định theo sơ đồ truyền hình, không đảo theo camera người chơi. Vẽ thêm đường giữa sân và hai khung thành. Người dùng bàn phím chọn bằng ba nút có tên vùng đầy đủ, vùng chạm đề xuất tối thiểu 44 × 44 CSS px. Vùng khóa vẫn hiện lý do bằng chữ.
- Mỗi điểm gồm mã vùng, vị trí thế giới, mặt sàn hỗ trợ và tập món được phép. Chọn tọa độ sau khi kiểm tra collider thực tế ở Mỹ Đình. Không giả định tâm hình học của map là mặt sân an toàn. B không được trùng vị trí giao bóng đang được bảo vệ.
- Máy chủ gửi phiên bản sơ đồ. Đổi map, hiệp hay phiên bản thì xóa lựa chọn cũ. Nếu B bị khóa sau khi chọn, giữ nguyên món, yêu cầu chọn lại vùng. Không tự chuyển qua C. Khi mất kết nối, khóa nút trả phí cho đến khi có snapshot mới.
- Sơ đồ không hiển thị điểm ngắm bám người. Khi video trễ, ưu tiên thời gian server và cảnh báo “Vị trí trên stream có thể đã thay đổi”. OBS khoanh vùng đã chọn trên sơ đồ nhỏ khi bắt đầu báo rơi.

### AD2 · Nhịp hình ảnh và phản ứng

| Mốc theo đồng hồ trận | Người trên sân | Điện thoại và OBS |
|---|---|---|
| Chờ Director | Chưa có vật thể | “Đã nhận · Đang chờ sân trống”. Thời gian chờ chỉ là ước tính. |
| T−3 giây | Vòng rìa cố định thể hiện bán kính thật, số 3 và biểu tượng trên cao. Chỉ báo cạnh màn hình nếu người chơi trong vùng nhưng tâm ở ngoài camera. | “Linh → Bom · B”. Rung điện thoại nếu người xem đã cho phép. |
| T−2 đến T−1 | Bóng vật thể lớn dần. Vòng phụ thu về tâm, rìa nguy hiểm không co. Tiếng còi ngắn mỗi giây, luôn có số đếm. | Đếm theo thời điểm chạm đất do server phát. Không chạy lại từ 3 nếu kết nối muộn. |
| T | Bom bung vòng xung lực sát mặt đất hoặc thùng mở để lộ món. Chỉ server áp dụng vật lý. | Điện thoại báo “Đã nổ” hoặc “Đã mở thùng”. Không tính người đứng gần là người trúng. |
| Sau T | Khói tan trong 0,5 giây. Thùng hiện thời gian còn lại trên đầu, mờ dần ở giây cuối. | Một dòng kết quả 3 giây sau khi biết số Beast bị đẩy, người nhặt hoặc hết hạn. |

Thử phong cách đồ chơi của Bandit Beasts với bom cao su có kíp lớn, dù vải sọc kéo thùng gỗ, biểu tượng quạt trên súng và găng tay chuyền bom. Không che bóng, thanh điểm hay cảnh báo hiểm họa. Tùy chọn giảm chuyển động bỏ rung, vệt dài và nhấp nháy, giữ vị trí, số giây và âm báo theo cài đặt. Không để hiệu ứng mỹ thuật tác động collider.

### AD3 · Luật vật lý đề xuất để thử

- **Bom** — lấy khoảng cách ngang d từ tâm tới thân Beast, chỉ xét nhân vật còn sống cùng tầng sân, chênh cao tối đa 2 đơn vị và không bị tường đặc che. Hệ số k = max(0, 1 − d/3). Xung lực ngang bằng 0,6 × `POWER_WEAPONS.rocket.impulse` × k, xung lực lên bằng 0,4 × `rocket.up` × k. Với cấu hình hiện tại, tại tâm là 9,6 ngang và 3 lên, tại d = 1,5 là 4,8 và 1,5, ở mép đều bằng 0. Nếu hai tâm trùng, dùng hướng nhìn ngang của Beast, dự phòng trục +X. Không thêm choáng, tự ép rơi bóng hay gọi toàn bộ logic nổ rocket. Kiểm tra luật miễn nhiễm trước khi đếm người trúng.
- **Súng thổi** — dùng `POWER_PAD_RADIUS` hiện là 1,3 và cấu hình `blower` hiện là 3 lần bắn. Người giữ vũ khí hoặc đang bị loại không chiếm lượt nhặt. Không cấp đạn vô hạn. Dùng luồng tấn công và quy tắc mang bóng của mode. Nếu không có người đủ điều kiện thì thùng tiếp tục chờ.
- **Bom chuyền** — thùng cấp 1 phát `hot_potato`. Bắn trượt thì mất đạn, không chọn mục tiêu thay thế. Nếu trúng, dùng kíp 2,8 giây và hồi chuyền 0,45 giây theo cấu hình hiện tại. Chuyền không đặt lại kíp. Không gắn thêm bom lên người đã mang bom. Tách tên người tặng khỏi người sử dụng trong lịch sử trận.
- **Tranh chấp** — xét ở tick đầu có người đủ điều kiện, sắp theo bình phương khoảng cách rồi theo ID. Chỉ công nhận nhặt trong khoảng từ T đến trước T+10. Nếu thời điểm hết hạn và nhặt cùng tick, hết hạn thắng. Kết thúc hiệp hoặc dừng tính năng trước khi chạm đất được xử lý trước hiệu ứng. Chạm đất đã ghi nhận thì không cấp bù do người chơi bỏ qua thùng.

## 9. Hợp đồng giữa Remote, Director và trận đấu

### AD4 · Lịch giữ chỗ

Đề xuất tách thời gian giữ suất 12 giây khỏi thời hạn nonce thanh toán hiện là 10 phút. 12 giây là cấu hình thử cho ví, cần đo tỷ lệ hết hạn khi ký trên điện thoại. Chỉ giữ suất sau thao tác xác nhận, không giữ khi duyệt thẻ.

1. Kiểm tra profile khu vực, quyền spectator, ví, cấu hình phòng, danh sách món và vùng cùng lúc với giới hạn ở mục 4. Cả SOL, USDC và quyền thả lại dùng chung bộ đếm tác động. Tính cả suất đang giữ khi xét lượt cuối. Hủy trước khi trả tiền thì nhả suất, không mất lượt.
2. Tính thời gian sớm nhất để bắt đầu cảnh báo trong trường hợp ký sát hạn. Lấy mốc muộn nhất giữa hết hạn giữ suất, hồi chiêu donate và lịch các sự kiện lớn đi trước. Nếu không xác định được lịch an toàn, tạm khóa đặt mới. Yêu cầu thời gian còn lại **lớn hơn** thời gian chờ này + 3 giây + thời gian trên sàn (0 hoặc 10) + 30 giây.
3. Ví dụ còn 55 giây, phải đợi 14 giây. Bom cần hơn 47 giây nên mở. Thùng cần hơn 57 giây nên khóa. Khi còn đúng 47 giây, bom cũng khóa. Không kéo dài đồng hồ trận để đợi thanh toán.
4. Quá hạn ký thì giải phóng lịch, vẫn theo dõi biên nhận. Nếu tiền đến sau khi mất suất thì xử lý bù theo loại tiền. Không lấy suất của lượt khác. Khi chuyển trận, lọc lệnh gắn trận trước khi `ChaosDirector.carryTo` chuyển các quà cũ.

### AD5 · Trạng thái và dữ liệu

| Bản tin dự kiến | Trường bắt buộc | Ai được nhận |
|---|---|---|
| `arenaOffer` | roomId, matchId, roundId, mapRevision, zones, allowedKinds, cooldown, reason | Remote và spectator |
| `arenaQuote` | quoteId, nonce, payer, choice, currency, amountAtomic, expiresAt, estimatedWait | Chỉ kết nối đã xác thực của người trả |
| `arenaDrop` | dropId, revision, matchId, roundId, kind, zone, pos, state, impactAt, expiresAt, displayName | Game, OBS và remote |
| `arenaResult` | dropId, revision, outcome, affectedCount hoặc pickupDisplayName | Kênh công khai đã lọc |
| `arenaReceipt` | quoteId, paymentState, effectState, remedyState, reason, receiptRef | Người trả và nhân sự hỗ trợ có quyền |

Bỏ bản tin có revision cũ, sai trận hoặc sai hiệp. Snapshot có các cảnh báo đang chạy và điểm nhặt còn sống. Client không tự tái tạo sát thương từ bản tin kết quả. Thời gian giữ ví dùng đồng hồ thực, vật lý và hết hạn thùng dùng đồng hồ mô phỏng. Không đưa ví, chữ ký, nonce hay số dư lên OBS.

## 10. Khi lượt thả gặp lỗi

| Tình huống | Phản hồi và cách khôi phục |
|---|---|
| Người xem đóng ví hoặc chủ động hủy | “Chưa thanh toán”. Nhả lịch nếu chưa gửi giao dịch. Đã gửi thì tra cứu trước khi cho phép thanh toán lại. |
| Watcher và client báo cùng giao dịch | Đọc cùng biên nhận. Chỉ một thay đổi số dư, một lần cộng Hype theo gói SOL, một lệnh gameplay. |
| Server khởi động lại sau khi đã ghi nhận tiền | Đọc lựa chọn bền vững và lệnh chưa giao. Nếu trận mất, chuyển sang xử lý bù. Không dùng nhánh chọn sự kiện ngẫu nhiên của gói call. |
| Host nhấn dừng khi còn 1 giây | Hủy cảnh báo trên mọi màn hình, không gây lực. SOL tạo quyền thay thế theo mục 5, USDC chuyển sang chờ hoàn theo [TapPlay](SPEC-tapplay.md), demo trả điểm. |
| Mất xác nhận ở đúng tick chạm đất | Đối chiếu nhật ký trận theo dropId. Nếu chưa thể kết luận, treo để kiểm tra, không tự phát lại hoặc cấp quyền lần hai. |
| Dùng quyền thay thế SOL | Hiện host, món và hạn dùng. Cho chọn vùng hợp lệ mới. Giữ quyền khi đang xếp lịch, đánh dấu đã dùng khi chạm đất, không tạo chuỗi quyền mới hoặc gia hạn sau mỗi lần hủy. |

**Kịch bản cân bằng** — chơi thử cùng đội hình trên Mỹ Đình khi tắt và bật thả đồ. Ghi tỷ lệ né, thời gian tới lúc nhặt, số lần người cầm bóng bị đẩy và số lần mất quyền kiểm soát ngay sau cảnh báo. Nếu người chơi không thấy vòng vì góc camera hoặc không thể ra khỏi vùng dù chạy ngay từ giây thứ ba, điều chỉnh cảnh báo, bán kính hoặc điểm rơi rồi chụp lại trước khi mở trả phí.
