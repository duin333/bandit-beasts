# Phần B còn lại sau lượt 01/12/2026

Checklist chuẩn: `tasks/todo-bigupdate.md`; hiện17/19 task đóng. Đã tích hợp A Wave2 `6d686ea` qua `febd84a`, có12map/24memberships trong development catalog. B5 vẫn mở cho nghiệm thu runtime/performance cuối; không suy60fps từ số task.

## B4.1 — Micro và bạn bè

Đã hoàn thiện và commit `2a08ebd`: mic opt-in trong phòng qua WebRTC, hai browser có audio RTP/energy thật; master mute/leave/tắt dừng track. Friends SIWS request/accept/remove/presence từ SQLite và server. Hai viewport × năm locale/focus và sáu test social/i18n đạt. `b4-contacts/verification.json`; cấu hình ICE/TURN theo `contacts-contract.md`, NAT Internet chưa đo.

Người dùng đã chốt: voice chat trong phòng và bạn bè theo ví Solana đã xác thực. Tiếp tục triển khai signaling/state qua WebSocket hiện có và SIWS; chỉ mở microphone sau thao tác người chơi, không fake số online. Không phụ thuộc username/account stub.

## B5.1 — Wave2/H4 và full integration

Kiểm tra lại remote đã tìm được A mới `6d686ea` và tích hợp. Có đủ12map/24memberships, mỗi mode6map. Generator đã tạo830entries/813PNG, đủ12map,4mode,beast/skin,122shop,17achievement; không còn dependency asset Wave2.

Còn kiểm camera/telegraph trên map thật và full create/find/lobby/lineup/match/result/vote/rematch ở24cặp hợp lệ. Map indoor giữ indoorBounds/ceilingY/occluder/indoorLight theo shared types, clearance≥1.2m. Đã sửa lỗi disposal cache của ambient actors mới từ A:20 lần đổi map không dispose geometry/material dùng chung và không còn late actor ở map khác. Preview chờ actor assets tải xong, hash có nguồn/GLB ambient.

Đã có browser create/find, Back/Cancel, hai client, mode/format/pool/ready, keyboard/touch, host disconnect, skin/baVFX và reload resume. Proxy WS75ms mỗi chiều qua Cái Răng và Fansipan. Timeout Fansipan ban đầu vẫn lưu cùng diagnostic; lượt độc lập sau đạt, chưa xác định nguyên nhân lỗi cũ.

## B5.2 — Hiệu năng và thiết bị

`performance.json` chứa đủ6map Wave1 Medium/1080p trên IntelUHD/i5-13420H, warmup10s/sample30s:20.1–30.1fps. Chưa đạt60. Low Fansipan sample10s:30fps, GPU7.7ms; cần tách pacing môi trường khỏi GPU render. `b5-benchmark/frame-clock.json` là phép đo riêng, không dùng thay số game.

Runner đã dùng polling để không giữ Runtime.evaluate quá45s, hỗ trợ --maps/--sample-seconds/--quality và resume cùng quality/duration. Mặc định Wave1 sample60s. Không chạy benchmark song song tests/browser khác. Final vẫn cần worst-case8thú/mechanic/VFX, payload/tick/network, đủ map Wave2 và thiết bị thật. Không đổi preset/số shell để che số đo.

## Test và lấy code

Typecheck/build đạt; full suite lượt continuation đạt không retry. Xem `b-final-suite-continuation.log`, `b-final-build.log`, `local-test-guide.md` và từng JSON dưới b1/b4-shop/b5-flow. Nhánh `bb/bigupdate-b`; chỉ push commit, không merge/deploy vào main/A.
