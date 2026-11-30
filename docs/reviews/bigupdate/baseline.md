# Baseline Big Update A0

Branch `bb/bigupdate-a`, HEAD `5de3971`. `git status --short` rỗng lúc bắt đầu. A phụ trách shared contracts, server, map definitions và test tương ứng. B phụ trách web renderer, prediction, UI và preview. Hai phần dùng cùng HEAD và fixture với ngày lập 30/11/2026.

Node `v24.13.0`, Rapier `0.21.0`, Three.js `0.170.0`. `npm run typecheck` và `npm run build` đều thoát mã 0 trước khi sửa. Build có cảnh báo `apps/web/public/assets/ui/panel.png` thiếu và bundle lớn. Asset thú đang có dạng `.abin`, `.json`, `.jpg`. Không phục hồi GLB cũ theo đường dẫn giả định.

`npm test` baseline thoát mã 1 với 49 file test lỗi khi khởi động. `tsx` gọi `os.userInfo()` và sandbox Windows trả `uv_os_get_passwd` / `ENOMEM`. Chạy kiểm chứng có thể dùng preload ngoài repo chỉ cung cấp username khi gặp đúng lỗi này. Kết quả có preload được ghi riêng với kết quả chạy nguyên lệnh.

Typecheck, web build và 13 test tập trung qua sau thay đổi. Test xác nhận codec cũ/mới, FFA trên Rapier, chuyển round Chaos Lab, consume loot Heist và 166 chuỗi server có đủ bản dịch. `rooms.test.ts` qua riêng với ca tạo phòng, đổi mode, join và ghép nhanh qua WebSocket.

Lượt `npm test` đầu tiên có preload hoàn tất 50/51 file test. File duy nhất lỗi là `i18n-coverage`, được chạy trước bản sửa dịch thuật. Lượt full suite tại A2 đã qua toàn bộ và thoát mã 0, đủ chốt H1 và H2.
