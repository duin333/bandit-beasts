# B4.1 — Room voice và wallet friends

Người dùng chốt voice chat trong phòng, friends theo ví SIWS. Không dùng tài khoản username stub, không tạo WebSocket thứ hai.

- `friendsGet`, `friendRequest/Accept/Remove {wallet}`: owner lấy từ SIWS của session, client chỉ gửi ví đích. Một cặp có một row SQLite; recipient mới được accept, remove cũng dùng để từ chối yêu cầu. Tối đa100 quan hệ/chờ mỗi ví,12 mutation/phút/session. Presence chỉ gửi cho ví và friends đã chấp nhận; nhiều thiết bị vẫn online tới khi session cuối ngắt.
- `siwsLogout`: bỏ SIWS trên session hiện tại và cập nhật presence; không tự xóa quan hệ đã lưu. Không thu hồi token của các thiết bị khác.
- `voiceJoin {on}`, `voiceSignal {to,signal}`: cả hai peer phải opt-in và còn là người chơi thật trong cùng room. Guest được voice, friendship vẫn bắt buộc SIWS. Server tự gắn sender ID, không tin from/wallet/room tự khai; giới hạn80 message/s/session, SDP16KB/audio-only, candidate2KB. Không relay video/data channel, không lưu media/SDP.
- Leave/disconnect dọn membership ngay; sweep1s dự phòng cho kick/đổi room. Client phải dừng track/PC/audio khi rời room, reload/disconnect hoặc người chơi tắt mic. Chỉ gọi getUserMedia từ hành động bật mic; lỗi quyền phải hiện và không gửi voiceJoin on.
- Signaling dùng socket game, media là WebRTC P2P. Thương lượng theo [MDN perfect negotiation](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Perfect_negotiation), xử lý glare và ICE chờ remote description.
- ICE mặc định STUN công khai; operator có thể cấu hình `VOICE_ICE_SERVERS` là JSON array theo RTCIceServer (urls/username/credential). Đừng commit credentials. NAT chặt cần TURN của môi trường triển khai; test LAN không chứng nhận mọi NAT/Internet.

Kiểm tra: friends-store, contacts-hub và contacts-ws đã có consent/auth/spoof/cross-room/leave/logout/presence. UI/media hai browser được nghiệm thu riêng, không suy việc relay SDP thành âm thanh nghe được.
