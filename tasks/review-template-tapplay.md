# Mẫu kiểm chứng TapPlay và Arena Drops

Sao chép sang `docs/review/tapplay-<ID>/report.md` khi thực hiện. Đây là mẫu trống. Chưa có kết luận nghiệm thu.

## Phạm vi và bản thử

- ID, mục spec, yêu cầu gốc và phản hồi mới nhất của người dùng
- Phiên bản code, thay đổi chưa commit, seed, thời gian, thiết bị, trình duyệt, mạng, DB thử
- Map, mode, số người, backend đồ họa thực tế, cờ bật/tắt, phiên bản SDK
- Cách tái hiện từ trạng thái ban đầu và điều kiện dừng

## Kiểm tra từng yêu cầu

Mỗi dòng chỉ ghi một điều kiện. Tách thêm dòng nếu có nhiều kết quả có thể đúng hoặc sai độc lập.

| ID và nguồn | Đầu vào và thao tác | Kỳ vọng chốt trước | Thực tế và đơn vị | Trạng thái | Bằng chứng |
|---|---|---|---|---|---|
| … | … | … | Chưa đo | Chưa chạy | … |

## Lệnh và đối chứng

| Lệnh hoặc thao tác thật | Lần chạy | Exit code, số ca chạy, bỏ qua | Log hoặc video |
|---|---|---|---|
| … | … | Chưa chạy | … |

- Ca phải thất bại khi cố tình đưa sai dữ liệu, lý do thất bại thực tế
- Lỗi lần đầu, nguyên nhân, thay đổi sửa lỗi, test hồi quy và kết quả chạy lại
- Số liệu đối chiếu từ nguồn độc lập, điều kiện chưa thể xác minh

## Hình ảnh và hiệu năng

Nhúng ảnh thật bằng Markdown với đường dẫn tương đối. Ghi timecode cho video liên tục, chú thích cùng ID và tick trên ba màn hình. Che khóa, dữ liệu ký và thông tin cá nhân. Nếu không liên quan, nêu lý do.

| Thiết bị và cảnh | Backend | Draw calls | Tam giác | Tick/s, p95 | Console và shader | Ảnh hoặc log |
|---|---|---|---|---|---|---|
| Trước | … | … | … | … | … | … |
| Trong | … | … | … | … | … | … |
| Sau | … | … | … | … | … | … |

## Kết luận kỹ thuật và ý kiến người dùng

- Số đạt / tổng điều kiện đã chốt, điểm chưa làm tròn, điều kiện bắt buộc chưa đạt, lỗi còn lại và ghi chú tinh chỉnh
- Phần đã chứng minh, phần mô phỏng, phần bị chặn và ảnh hưởng tới việc phụ thuộc
- Phiên bản gửi người dùng xem, câu hỏi cụ thể, đường dẫn bằng chứng
- Phản hồi nguyên ý, thay đổi cần làm, ID ca hồi quy, bản kiểm tra lại
- **Trạng thái duyệt của người dùng — Chưa có xác nhận.** Chỉ cập nhật theo phản hồi thực tế, ghi rõ phạm vi và phiên bản.
