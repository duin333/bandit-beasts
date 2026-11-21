# TECH_DECISIONS — MVP 2 người

| Hạng mục | Kế hoạch gốc | MVP đang dùng | Vì sao | Khi nào nâng cấp |
|---|---|---|---|---|
| Game server | Rust + Tokio + bevy_ecs | Node 20 + `ws` + `@dimforge/rapier3d-compat` 0.21 | Toàn repo một ngôn ngữ TS, hai người làm nhanh hơn. Tick đo được ~0.15ms/trận 8 người | Khi > ~50 trận/server hoặc cần squad 16 người |
| Transport | WebSocket + WebTransport, bit-packing | WebSocket JSON, snapshot 20Hz, input 30Hz | Đơn giản, debug dễ | Khi băng thông > 150 kbps/người: chuyển snapshot sang binary + delta |
| Nhân vật | Active ragdoll 11 body | 1 capsule; choáng = mở khóa xoay cho ngã lăn | Ragdoll qua mạng là rủi ro số 1 của dự án | Sau khi playtest xác nhận game vui |
| Prediction | Rewind & replay | Chỉ nội suy 100ms | Đủ cho LAN / server cùng vùng | Khi deploy xa người chơi |
| Matchmaking | Global theo vùng + MMR | Phòng mã mời 6 ký tự | Đủ cho demo | Beta |
| DB | PostgreSQL + Redis | Không có (state trong RAM) | MVP chưa cần lưu tiến trình | Khi có tài khoản/kho đồ |
| Renderer | Three.js WebGPU + TSL | Three.js 0.170 WebGLRenderer + MeshToonMaterial | Chạy mọi trình duyệt, ít bug | Khi cần shader nặng (lông, nước) |
| Vote trả phí | Anchor `bb_vote` | Giao dịch chuyển SOL + Memo, server đọc qua RPC; `bb_vote` đã viết và compile được, chưa deploy | Demo được ngay không cần deploy program | Khi người B deploy `bb_vote` lên devnet |
| Phiên bản chốt | | three 0.170, rapier3d-compat 0.21, ws 8, vite 6.4, @solana/web3.js 1.99, anchor-lang 0.30.1 | | |
