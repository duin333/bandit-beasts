# DEMO 3 phút (hackathon)

Chuẩn bị (trước giờ demo):

- Server: `DEMO_FAST=1 MATCH_SECONDS=150 npm run dev:server` (hoặc bản đã deploy, `.env` đúng devnet)
- **Tab 1 – Người chơi:** Phantom ví A (devnet, ≥ 0.5 SOL), đã mua sẵn 1 skin để chắc chắn
- **Tab 2 – Khán giả:** ví B (devnet, ≥ 0.2 SOL)
- **Tab 3 – Solana Explorer** (devnet) mở sẵn trang Program ID của bb_vote
- **Tab 4 – Chế độ VN:** `npm run build` rồi chạy server thứ 2 `PROFILE=vn_demo PORT=2568 npm start -w @bb/server`, mở http://localhost:2568

| Thời gian | Màn hình | Nói |
|---|---|---|
| 0:00–0:20 | Tab 1 menu | "Bandit Beasts: party brawler 4 đội thú chơi ngay trên web, không cần cài. Gom xu, cướp két đội khác, và cả phòng cùng vote luật chơi giữa trận." |
| 0:20–0:40 | Kết nối ví → ký SIWS → shop skin | "Đăng nhập bằng ví Solana (SIWS). Skin là NFT Metaplex Core: **chỉ đổi màu**, không tăng chỉ số. Không pay-to-win." |
| 0:40–1:10 | Tạo phòng → Bắt đầu → vote Lõi (1–5) | "Mỗi giai đoạn 5 thẻ Lõi: thẻ Bản thân vote theo đội, thẻ Môi trường vote cả phòng. Bậc lõi được roll bằng seed đã commit hash từ đầu trận." Đấm 1 bot, nhặt xu, gửi két. |
| 1:10–1:40 | Tab 2: nhập mã → Xem → **+3 phiếu** | "Khán giả mua phiếu Sự kiện Hỗn loạn bằng SOL devnet, quadratic voting: phiếu thứ n giá n², trần 10 phiếu/ví. Người đang chơi chỉ có phiếu miễn phí." |
| 1:40–2:00 | Tab 3 Explorer → giao dịch cast_vote / finalize | "Phiếu nằm trong VoteRound PDA. Server đọc on-chain lúc chốt, ghi hash phiếu miễn phí, rút phí về kho bạc. Chain lỗi thì trận vẫn chạy bằng phiếu miễn phí." |
| 2:00–2:20 | Tab 1: sự kiện kích hoạt, cướp két, F3 | "Server authoritative 60Hz, snapshot nhị phân ~45 kbps, client prediction: ping 150ms vẫn mượt." |
| 2:20–2:40 | Màn kết thúc: ✅ commit–reveal + huy hiệu | "Hết trận: reveal seed để ai cũng kiểm được random công bằng. Đội thắng nhận huy hiệu soulbound (không chuyển nhượng được)." |
| 2:40–3:00 | Tab 4 VN mode | "Compliance by design: ở Việt Nam, NĐ 147/2024 và 174/2026 cấm mua bán vật phẩm ảo, nên cùng codebase có profile `vn_demo`: server tắt ví, shop, vote trả phí (trả 403), có log audit. Hackathon chạy devnet, không token, không hứa lợi nhuận." |

Nếu có sự cố: Phantom treo → dùng phiếu miễn phí (phím 7–9) và nói cơ chế fallback. Devnet chậm → mở link Explorer của lần chạy thử trước.
