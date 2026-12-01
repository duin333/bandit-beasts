# Phần B còn lại sau lượt 01/12/2026

Checklist chuẩn: `tasks/todo-bigupdate.md`; hiện16/19 task đóng. B1–B4 đã có renderer/UI test tương ứng; điều đó không thay nghiệm thu map/content cuối tại B5. Không tick12map/24membership hoặc60fps khi chưa đạt.

## B4.1 — Micro và bạn bè

Bottom bar có coins/XP/avatar/name/keys/SOL RPC/mute thật và không che CTA. Micro/Friends vẫn disabled. Đã tìm trong web/server/shared: chưa có getUserMedia/WebRTC/signaling/friends-request/presence API; auth tài khoản username còn là client stub chờ backend. Không dùng local microphone capture để giả trò chuyện hoặc dùng danh sách phòng để giả bạn bè.

Người dùng đã chốt: voice chat trong phòng và bạn bè theo ví Solana đã xác thực. Tiếp tục triển khai signaling/state qua WebSocket hiện có và SIWS; chỉ mở microphone sau thao tác người chơi, không fake số online. Không phụ thuộc username/account stub.

## B5.1 — Wave2/H4 và full integration

Remote A `6c79d80`, main `5730d6c` khi kiểm lượt này; chỉ có6map Wave1/13memberships. Cần6map Wave2 và matrix12map/24memberships theo A4/H4; TeamScore hiện pool rỗng đúng dữ liệu. Không tạo alias/placeholder map để đủ số.

Khi có commit A4: tích hợp contract/data/GLB/bounds → generator/cache/coverage → camera/telegraph trên map thật → full create/find/lobby/lineup/match/result/vote/rematch ở24cặp hợp lệ. Map indoor phải có indoorBounds/ceilingY/occluder/indoorLight theo shared types. Camera giữ cách trần≥1.2m. Các fixture đã đạt chỉ chứng minh renderer, không chứng minh map chưa được bàn giao.

Đã có browser create/find, Back/Cancel, hai client, mode/format/pool/ready, keyboard/touch, host disconnect, skin/baVFX và reload resume. Proxy WS75ms mỗi chiều qua Cái Răng và Fansipan. Timeout Fansipan ban đầu vẫn lưu cùng diagnostic; lượt độc lập sau đạt, chưa xác định nguyên nhân lỗi cũ.

## B5.2 — Hiệu năng và thiết bị

`performance.json` chứa đủ6map Wave1 Medium/1080p trên IntelUHD/i5-13420H, warmup10s/sample30s:20.1–30.1fps. Chưa đạt60. Low Fansipan sample10s:30fps, GPU7.7ms; cần tách pacing môi trường khỏi GPU render. `b5-benchmark/frame-clock.json` là phép đo riêng, không dùng thay số game.

Runner đã dùng polling để không giữ Runtime.evaluate quá45s, hỗ trợ --maps/--sample-seconds/--quality và resume cùng quality/duration. Mặc định Wave1 sample60s. Không chạy benchmark song song tests/browser khác. Final vẫn cần worst-case8thú/mechanic/VFX, payload/tick/network, đủ map Wave2 và thiết bị thật. Không đổi preset/số shell để che số đo.

## Test và lấy code

Typecheck/build đạt; full suite lượt continuation đạt không retry. Xem `b-final-suite-continuation.log`, `b-final-build.log`, `local-test-guide.md` và từng JSON dưới b1/b4-shop/b5-flow. Nhánh `bb/bigupdate-b`; chỉ push commit, không merge/deploy vào main/A.
