# Capability Map: Bandit Beasts — Stream-to-Economy Ecosystem (V1)

> **Tầm nhìn:** Biến **Bandit Beasts** thành một tựa game party 3D "xem là muốn phá, phá là rớt đồ, rớt đồ là giao dịch kiếm lời" — kết nối trực tiếp khán giả **TikTok Live & Twitch** vào trận đấu theo thời gian thực và tạo vòng lặp kinh tế reselling vật phẩm có giá trị sưu tầm thật trên **Solana**.

## Vòng lặp cốt lõi (Core Flywheel)

```
Streamer mở phòng (TikTok / Twitch + OBS Overlay)
        │
        ▼
Viewer tương tác (Gift TikTok / Bits Twitch / Quét QR SOL)
        │
        ├──► Kích hoạt Chaos Director trong trận (hiệu ứng 3D + TTS + vật thể rơi)
        │
        ▼
Hype đạt mốc / Donate lớn ──► Rớt Stream Drop Crate (vật phẩm có Serial #001/100)
        │
        ▼
Viewer / Player đeo vật phẩm 3D flex trong trận & sảnh
        │
        ▼
Đăng bán / Đấu giá Escrow trên Chợ P2P (Royalty 5% + Affiliate cho Streamer)
        │
        └──► Streamer có thêm doanh thu ──► Tiếp tục stream & kéo thêm Viewer
```

## Bảng phân rã Module

| Module ID | Trách nhiệm chính | Phụ thuộc | Spec File |
|---|---|---|---|
| `item-utility-drops` | Đeo & hiển thị vật phẩm 3D từ rương lên nhân vật trong trận/sảnh, cấp số Serial khan hiếm (`#001/100`, mùa, nguồn gốc trận/streamer), và cơ chế **Stream Drop** rớt rương/vật phẩm giới hạn cho khán giả khi đạt mốc Hype hoặc Donate lớn. | — | [SPEC-item-utility-drops.md](./SPEC-item-utility-drops.md) |
| `resell-economy` | Chợ Reselling & Đấu giá P2P có **Escrow/Settlement** tự động (chống bùng kèo, tự hoàn tiền khi bị vượt giá), **Anti-snipe** (+60s phút chót), phí sàn + **Royalty 5%**, biểu đồ lịch sử giá & Floor Price, và cơ chế **Offer/Bid** trực tiếp lên vật phẩm người khác đang giữ. | `item-utility-drops` | [SPEC-resell-economy.md](./SPEC-resell-economy.md) |
| `stream-interact` | Cầu nối tương tác Livestream 2 chiều cho **TikTok Live** & **Twitch** (cộng thêm Web-remote/QR/Solana Blink độc lập nền tảng): đọc Gift/Bits/Chat/Donate, **Chaos Director Queue** chống spam phá game, 3D In-Arena Alert + TTS, và OBS Overlay v2 đồng bộ realtime. | `item-utility-drops` | [SPEC-stream-interact.md](./SPEC-stream-interact.md) |
| `creator-revenue` | Hệ thống chia doanh thu & giữ chân Streamer: tự động chia Donate (`hostPct` 70/30), **Creator Affiliate Code** nhận % phí chợ khi viewer mở rương/resell, **VIP Donor Leaderboard & Danh hiệu** trong trận/overlay, và **Streamer Control Panel** kiểm soát gói tương tác, cooldown & báo cáo doanh thu. | `resell-economy`, `stream-interact` | [SPEC-creator-revenue.md](./SPEC-creator-revenue.md) |

## Thứ tự xây dựng (Build Order)

```
item-utility-drops ──┬──► resell-economy ──┐
                     │                     ├──► creator-revenue
                     └──► stream-interact ─┘
```

1. **Giai đoạn 1:** `item-utility-drops` (tạo giá trị sử dụng & độ khan hiếm thật cho vật phẩm).
2. **Giai đoạn 2 (song song):** `resell-economy` và `stream-interact`.
3. **Giai đoạn 3:** `creator-revenue` (kết nối doanh thu, affiliate và bảng điều khiển cho streamer).
