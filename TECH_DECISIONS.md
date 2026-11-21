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

## Cập nhật netcode

- **Snapshot nhị phân** (`packages/shared/src/codec.ts`): vị trí int16 (±128m, sai số < 4mm), quaternion 4×int16, cờ bitfield; danh tính gửi riêng 1 lần qua message `roster`; phần hiếm (fx, hazards…) JSON ở đuôi. Đo trên trận Duo 8 người: **374 kbps → 45 kbps** mỗi người xem (12%), dưới mục tiêu 135 kbps.
- **Client prediction** (`apps/web/src/predict.ts` + `packages/shared/src/sim.ts`): client tự mô phỏng chuyển động của mình bằng bộ va chạm trụ–hộp nhẹ (không cần Rapier WASM ở client, bundle không tăng). Công thức tốc độ/nhảy/bám đường dùng chung với server. Sửa lệch mềm (25%/snapshot), lệch > 2.5m thì nhảy về server. Tắt khi bị choáng/bị tóm/chết. Test với ping giả 150ms: lệch hiển thị **1.82m → 0.11m**.
- Server: collider người chơi ma sát 0, damping 0 khi điều khiển (để khớp công thức dự đoán); khi choáng bật damping 1.5 để dừng trượt.
