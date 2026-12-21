# Bandit Beasts — Kế hoạch TapPlay và Arena Drops

**Đề xuất để duyệt · Chưa triển khai** · [Checklist thực thi](todo-tapplay.md) · [TapPlay](../spec/SPEC-tapplay.md) · [Arena Drops](../spec/SPEC-arena-drops.md)

Mục tiêu đầu tiên là chạy được một trận Mỹ Đình nơi người xem quét QR, chọn vùng và thấy Beast né bom trên OBS. Sau đó chứng minh cùng thao tác hoạt động với SOL thử nghiệm và phiên micro-USDC. Giữ nguyên kế hoạch V2 và SH29 trong các file hiện có.

## Các mốc bàn giao

| Mốc | Việc | Đầu ra người dùng kiểm tra được | Nguồn |
|---|---|---|---|
| P · Rà soát khả thi | P01–03 | Xác định mode chơi được, ví hỗ trợ đến đâu và phương án hoàn tiền có thể thử | AD §4, TP §4, §10 |
| A · Chơi thử | A01–06 | Ba món dùng được trên Mỹ Đình, chơi qua QR, OBS hiển thị đúng cảnh báo và kết quả | AD §1–4, §8 |
| D · Khán đài | D01–03 | Demo 90 giây bằng điểm thử và phiếu miễn phí, có nút dừng của host | TP §1–3, §7, §9, AD §6 |
| S · Donate SOL | S01–06 | Nhánh call dùng SOL thử, đối soát khi ngắt kết nối và dùng lại quyền bù | AD §5, §9–10 |
| U · TapPlay | U01–09 | Phiên USDC test, chi từng lượt, nhóm góp, hoàn và báo cáo doanh thu | TP §2–6, §9–10 |
| R · Nghiệm thu | R01–06 | Demo đầy đủ, kiểm thử tải, hồi quy và hồ sơ quyết định pilot | AD §7, TP §7–8, §11 |

**Đường triển khai** — P01 → A → D cho demo không ví. P02–03 xác minh sớm rủi ro thanh toán, kết quả không hỗ trợ vẫn phải ghi rõ để chọn nhánh dự phòng. S01–02 tạo bộ giữ chỗ dùng chung. S03–06 và U dùng chung phần này nhưng nghiệm thu độc lập. Không chờ SOL thật để thử USDC. R tổng hợp bằng chứng. Mỗi checkpoint cần người duyệt trước khi chuyển mốc tương ứng.

## Quyết định kiến trúc đề xuất

1. **Một nơi quyết định hiệu ứng.** Remote, HUD và OBS nhận cùng trạng thái từ server. Mở rộng `packages/shared/src/stream.ts`, `apps/server/src/game/crowd.ts` và `stream/director.ts`. Giữ `arena_drop` tách khỏi quà kho đồ, sự kiện toàn sân và thùng tài nguyên. Mỗi nguồn thanh toán chỉ xác nhận quyền kích hoạt, không tự tính lực.
2. **Giữ suất theo trận.** `paystore.ts` đang giữ nonce 10 phút, `donatechain.ts` lưu lựa chọn trong Map, `director.ts` chuyển hàng đợi sang trận mới. Tách lịch giữ 12 giây, lưu lựa chọn vào SQLite, ràng buộc trận và hiệp, kiểm tra lại trước khi thả. Giữ hành vi chuyển quà cũ bằng test hồi quy.
3. **Tách dữ liệu tài sản.** Giữ thứ tự 4 gói SOL và mức giá call. Lưu biên nhận, trạng thái hiệu ứng và quyền bù riêng. USDC dùng bộ xác minh, sổ và cơ chế hoàn riêng. Không sửa chương trình SOL chỉ để thêm món. Nếu cần chương trình mới cho ủy quyền, giữ tiền hoặc hoàn nhóm, lập thiết kế và bộ kiểm thử riêng sau P03 trước khi tích hợp. Không giả định SDK đáp ứng đủ.
4. **Dữ liệu bền vững.** Thêm bảng theo phiên bản, tạo khóa duy nhất, thử migration trên bản sao dữ liệu và DB trống. Ghi biên nhận cùng lệnh chưa phát trong một giao dịch cục bộ. Với sổ creator riêng, ghi theo ID nguồn để có thể thử lại. Nếu crash giữa vật lý và ghi kết quả, đối chiếu nhật ký hoặc đánh dấu cần kiểm tra. Không tự chạy lại vụ nổ.
5. **Phát hành có kiểm soát.** Cờ đề xuất độc lập cho demo, thả đồ SOL, USDC test, quyền phiên và góp trả phí. Mặc định đóng. Áp dụng kiểm tra profile ở mọi đường vào. Để người không có ví dùng Hype. Không đổi giá, bật tiền thật hoặc triển khai lên mạng chính trong kế hoạch thử nghiệm này.

## Rủi ro và tiêu chí quyết định

| Vấn đề | Quyết định khi gặp |
|---|---|
| Mode Mỹ Đình cấm dùng vũ khí hoặc thiếu điểm rơi | Chỉ mở món đã kiểm chứng trong phòng tập. Báo thiếu coverage, không tự nới luật mode. |
| Ví chưa cưỡng chế giới hạn hoặc chưa thu hồi được | Chỉ ký từng lượt trên môi trường test, ghi mục tiêu 20 lần chạm chưa đạt. |
| Không thể thu nguyên tử 10 phần góp | Cho góp phiếu miễn phí. Không công bố đã hoàn thành góp trả phí. |
| Xung đột giữa hai demo | D03 dùng điểm và phiếu. R03 thêm điện thoại USDC test trong phòng test với luồng phiếu miễn phí riêng. Không trộn sổ hoặc ghép hai trận khác nhau. |
| Thông lượng không đủ cho 100 lượt | Chạy nhiều trận, tuân thủ 8 sự kiện/trận và 2 lượt/ví. Không tăng hạn mức để đạt mẫu. |
| Sai tiền, hoàn lỗi hoặc lệch trận | Dừng nhận tiền và cô lập lệnh chưa thực hiện. Giữ xem lịch sử, thu hồi, đối soát và hoàn. Quay lại UI cũ bằng cờ. Không xóa dữ liệu đang xử lý. |

## Điều kiện nghiệm thu

Dùng [quy trình kiểm chứng từng việc](todo-tapplay.md). Các báo cáo theo ID là bằng chứng gốc. Hai báo cáo tổng hợp tại `docs/review/arena-drops/report.md` và `docs/review/tapplay/report.md` liên kết về từng ca. Phân biệt rõ số đo thực với mục tiêu. Mốc demo đạt không đồng nghĩa đủ điều kiện vận hành tiền thật.

Trước pilot thật cần phê duyệt riêng tỷ lệ chia và giá, hạn thay thế SOL, nguồn phí, phương án hoàn, quyền theo vùng, chủ sở hữu hỗ trợ và kết quả rà soát chương trình thanh toán. Một tính năng có đường dự phòng chỉ được mở trong phạm vi đã chứng minh. Không đánh dấu phần bị chặn là hoàn thành.

## Quy trình kiểm chứng và duyệt

### Thế nào là đạt mong muốn của người dùng

| Mong muốn cần chứng minh | Bằng chứng bắt buộc | Mốc xem lại |
|---|---|---|
| Quét QR rồi tác động vào đúng trận từ điện thoại | Quay liên tục từ QR đến kết quả trên sân và OBS. Một người mới thực hiện mà không cần chỉ từng bước. | A2, D, R1 |
| Người chơi thấy bom, có thể né và thấy thùng để tranh | Cùng vị trí, quay một lượt đứng yên, một lượt chạy ngay và một lượt hai người cùng nhặt. Đổi góc camera và thử tắt âm. | A1, A2, R1 |
| Một lần xác thực cho nhiều khoản micro-USDC | Video thiết bị thật và biên nhận mạng test cho 20 lượt. Kiểm tra lần 21, nút dừng và trần thấp riêng. | U1, U2, R1 |
| Streamer có thể tin được báo cáo | Người dùng đối chiếu một lượt đã chia, một lượt hoàn, một lượt SOL bù và báo cáo tổng mà không cần đọc code. | S2, U3, R2 |
| Demo cả phòng cùng chơi có thể dùng trước khán giả | Video không cắt ghép đúng một trận, đủ các mốc 90 giây, phản hồi về độ rõ, vui, công bằng và nhịp chờ. | D, R1, R2 |

**Quyền quyết định** — kết quả kiểm thử tự động chỉ xác nhận hành vi kỹ thuật trong phạm vi đã thử. Chỉ người dùng xác nhận cảm giác chơi, hình ảnh, khả năng hiểu và mức phù hợp với ý tưởng. Không tự ghi “đẹp”, “vui”, “đã duyệt” hoặc thay phản hồi thật bằng ý kiến của người lập trình. Không coi im lặng, thời gian chờ hay việc yêu cầu làm tiếp là duyệt kết quả.

### Vòng lặp cho mỗi task

1. Trước khi sửa, tách từng điều kiện của spec và checklist thành dòng kiểm chứng riêng trong [mẫu báo cáo](review-template-tapplay.md). Ghi mục tiêu, dữ liệu vào, kết quả dự kiến, đơn vị, dung sai nếu cần, cách đo và bằng chứng. Cố định tiêu chí trước khi chạy. Nếu yêu cầu mâu thuẫn hoặc chưa rõ, nêu rõ điểm cần quyết định, không tự giảm chuẩn.
2. Ghi bản code, cấu hình, seed, trạng thái DB và thiết bị ban đầu. Dùng DB cô lập, ví thử và mạng thử. Với hành vi mới, viết ca tái hiện thiếu sót trước, xác nhận thất bại đúng nguyên nhân. Với hồi quy, giữ lại kết quả trước sửa. Không tính lỗi môi trường là lỗi logic.
3. Dùng nguồn kiểm chứng độc lập. Tính kết quả kỳ vọng từ số liệu spec thay vì gọi lại hàm đang kiểm tra. Đối chiếu client với log server, sổ ứng dụng với giao dịch thử, video với tick trận. Đảo thứ tự sự kiện, thử trùng, biên ngay trước/đúng/sau hạn, ngắt kết nối và khởi động lại. Với ca ngẫu nhiên lưu seed và chuỗi thao tác để chạy lại.
4. Khi sai, lưu bằng chứng trước sửa, tìm nguyên nhân, sửa đúng nơi phát sinh, chạy lại ca lỗi, ca đối chứng, ca lân cận rồi toàn bộ lệnh bắt buộc. Lặp đến khi đạt hoặc ghi chính xác phụ thuộc bên ngoài đang chặn. Không bỏ mẫu xấu, đổi điều kiện để qua, vô hiệu hóa assertion hoặc thay đường thật bằng mock trong báo cáo tích hợp.
5. Ghi từng dòng **Đạt / Sai / Bị chặn / Chưa chạy / Chờ người dùng**. Điểm kỹ thuật = 100 × số điều kiện kỹ thuật có bằng chứng đạt chia cho toàn bộ điều kiện kỹ thuật đã định trước. Thiếu bằng chứng, bị chặn, bỏ qua và chưa chạy đều tính 0. Không làm tròn để vượt 80%. Nếu chưa có mẫu, ghi chưa đánh giá. Không lấy trung bình các task để bù lỗi.
6. Chỉ chấp nhận kỹ thuật khi trên 80%, mục tiêu 95–100%, toàn bộ điều kiện bắt buộc đạt, không còn lỗi chưa xử lý trong phạm vi yêu cầu. Ví dụ 19/20 nhưng sai người nhận vẫn trượt. Mọi khác biệt muốn chấp nhận phải ghi rõ để người dùng quyết định. Task có tiêu chí cảm nhận giữ mở khi chờ duyệt. Có thể gom các ảnh và ca liên quan thành một lần trình duyệt tại mốc tương ứng, không tự đánh dấu checkpoint.
7. Ở mỗi checkpoint, trình bằng chứng kèm điểm còn chưa đạt và câu hỏi cụ thể về trải nghiệm. Ghi lại phản hồi nguyên ý, phiên bản được xem và phạm vi duyệt. Nếu người dùng chưa hài lòng, chuyển phản hồi thành ca tái hiện có ID, mở lại các việc liên quan, sửa, kiểm tra lại luồng phụ thuộc và trình bản mới. Chỉ đóng mốc khi có xác nhận rõ ràng. Mở lại mốc đã duyệt nếu thay đổi sau đó làm mất hiệu lực bằng chứng.

### Kiểm tra bộ test có thực sự bắt được lỗi

- Với từng cơ chế quan trọng, chạy đối chứng trên bản thử cô lập. Ví dụ lệch một tick cảnh báo, nhân đôi một biên nhận, đổi matchId, sai một đơn vị tiền, hoặc phát ảnh cũ sau đổi hiệp. Bộ kiểm tra phải báo lỗi đúng lý do. Nếu vẫn xanh thì sửa test trước. Không đưa lỗi mô phỏng vào bản bàn giao.
- Bộ chạy hiện tại có thể chạy lại khi test hỏng. Giữ log cả hai lần. Nếu chỉ qua khi chạy lại, điều tra và chứng minh chạy ổn định trước khi tính đạt. Không dùng một lần chạy thành công để xóa kết quả thất bại chưa giải thích được.
- Phân biệt test đơn vị, server thật qua WebSocket/HTTP, tích hợp ví/mạng thử, trình duyệt, thiết bị thật và kiểm tra do người dùng thực hiện. Test mock không chứng minh được trình duyệt, quyền ví hay kết quả vật lý. Tên test ở checklist là điểm bắt đầu. Thêm assertion mới và xác nhận runner thực sự chạy từng test.
- Với phần có hình ảnh, chụp remote dọc/ngang, HUD và OBS ở cùng thời điểm. Ghi kích thước màn hình, mức đồ họa, GPU, backend thực tế và camera. Đo sau khi tải xong, giữ cùng thời lượng và cảnh nền. Đối chiếu chỉ số đỉnh trước/trong/sau riêng từng backend. Nếu WebGPU chuyển sang WebGL2 thì ghi WebGPU chưa chạy.
- Phân tách thử tải với đo tỷ lệ thả thành công. Mẫu R02 là 100 lượt đã xác minh liên tiếp trong các trận có cấu hình bình thường, gồm cả lỗi sau khi thu. Lưu riêng lượt từ chối trước thu và nhóm chủ động gây lỗi. Tối thiểu 13 trận nếu mỗi trận dùng đủ 8 suất, ít nhất 4 ví đủ điều kiện để dùng 8 suất. Không loại lượt vì trượt mục tiêu. Bom đã nổ ở đúng vùng nhưng người chơi né được vẫn tính đúng.
- Điều kiện chặn tuyệt đối gồm thu sai/trùng, mất tiền hoặc quyền bù, giao dịch sau thu hồi, lộ dữ liệu riêng, tác động sai trận, lỗi shader/console chưa giải thích, thiếu ca bắt buộc và trải nghiệm người dùng đã từ chối. Khi SDK không hỗ trợ, báo phần chính chưa đạt và kiểm chứng riêng phần dự phòng. Không hạ chuẩn để mở tiếp nhánh phụ thuộc.

### Lệnh và mức bao phủ

Chạy từ root, ghi exit code, số ca thực chạy, skip, lỗi và đường dẫn log. Sáu test cũ bên dưới dùng làm mốc. Mỗi task còn phải chạy test riêng theo checklist và bộ chung.

```powershell
node --import tsx apps/server/test/director.test.ts
node --import tsx apps/server/test/donate.test.ts
node --import tsx apps/server/test/stream-remote.test.ts
node --import tsx apps/server/test/stream-handoff.test.ts
node --import tsx apps/server/test/creatorstore.test.ts
node --import tsx apps/server/test/chaos-gameplay.test.ts
npm run typecheck
npm test
npm run build
```

- Ở S2, U3 và R2 chạy thêm `npm run test:slow -w @bb/server` và `npm run test:chain`. Script chain hiện kiểm tra bb_vote trên local validator, yêu cầu Bash và Solana CLI. Script đó chưa chứng minh USDC, passkey hay thu hồi. P02–03 phải ghi lệnh hoặc quy trình thiết bị thật cho nhà cung cấp đã chọn. Nếu thiếu công cụ thì ghi bị chặn cho phần tương ứng.
- Ở R01 chạy thêm `npm run test:stress -w @bb/server`. Bổ sung ca tải TapPlay vào harness trước khi lấy số liệu. Ở R04 chạy lại các suite trên sau rollback. Đối chiếu danh sách test mới với `apps/server/test/run-all.mjs` và chạy riêng tên chưa có trong runner.
- Khi bổ sung test tích hợp phụ thuộc mạng thử, tách rõ cách chạy có thiết bị và cách chạy offline. Báo cáo cuối ghi cả hai, danh sách ca chưa chạy và ảnh/video gốc đã che thông tin riêng.
