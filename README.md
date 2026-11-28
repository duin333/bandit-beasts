# 🐾 Bandit Beasts — Sổ Tay Hướng Dẫn Toàn Tập

## Native Android Captain (Dev3pack)

[Native Android source and setup](mobile-native/README.md): Kotlin + Jetpack Compose,
scaffolded from the official Solana Mobile template, with Seeker Connect / Mobile
Wallet Adapter, server-verified devnet message signing, a native live tactical
arena, beast commands, core votes, shake-to-rally and score haptics. This is a
separate native Captain mode; the older `apps/web/android` Capacitor APK is the
web edition. APK and demo downloads: https://bandit-beasts.vercel.app/download.html.

The native module and transport-independent mobile SIWS endpoints were added on
November 29, 2026. Existing web gameplay and earlier Solana features predate this
native module; see Git history for their individual dates.

**Bandit Beasts** là game hành động đối kháng đồng đội 3D thời gian thực trên trình duyệt (**Three.js + Rapier3D**), tích hợp hệ sinh thái vật phẩm số **Solana Devnet (Metaplex Core)**. Người chơi hóa thân thành một trong **27 loài thú** với kỹ năng riêng, tranh giành Kho Báu, đột nhập cướp két, vote **Lõi nâng cấp** xoay chuyển cục diện, mở **10 loại Rương (150 vật phẩm & NFT độc quyền)**, quay **Vòng Quay May Mắn** và giao dịch/đấu giá P2P trên **Chợ Solana**.

> 🛡️ **Cam kết cân bằng**: Toàn bộ Skin, Khung tên, Hiệu ứng, Vật phẩm & NFT đều **100% thuần trang trí — tuyệt đối không pay-to-win**.

---

## 📑 Mục lục

1. [Luật chơi & Các chế độ đấu](#-1-luật-chơi--các-chế-độ-đấu)
2. [Điều khiển & Cơ chế chiến đấu](#-2-điều-khiển--cơ-chế-chiến-đấu)
3. [27 Thú, 27 Kỹ năng & 8 Vũ khí 3D](#-3-27-thú-27-kỹ-năng--8-vũ-khí-3d)
4. [50 Lõi Nâng Cấp (Augments) & 12 Bản Đồ](#-4-50-lõi-nâng-cấp-augments--12-bản-đồ)
5. [Hệ sinh thái Solana Devnet: Rương, Vòng Quay, NFT & Chợ P2P](#-5-hệ-sinh-thái-solana-devnet-rương-vòng-quay-nft--chợ-p2p)
6. [Cửa hàng, Mỹ phẩm, Tiến trình & Khán giả](#-6-cửa-hàng-mỹ-phẩm-tiến-trình--khán-giả)
7. [Hướng dẫn Cài đặt, Chạy Local & Chế độ Test `?admin`](#-7-hướng-dẫn-cài-đặt-chạy-local--chế-độ-test-admin)
8. [Triển khai Solana Devnet & Cấu hình `.env`](#-8-triển-khai-solana-devnet--cấu-hình-env)
9. [Kiến trúc hệ thống, SQLite 21 bảng & Kiểm thử](#-9-kiến-trúc-hệ-thống-sqlite-21-bảng--kiểm-thử)
10. [Xử lý sự cố thường gặp (FAQ)](#-10-xử-lý-sự-cố-thường-gặp-faq)

---

## 🏆 1. Luật chơi & Các chế độ đấu

### 1.1. Mục tiêu trận đấu
- Mỗi lượt, máy bay thả dù **1 Kho Báu** xuống đấu trường (có cột sáng vàng và vòng tròn định vị mặt đất).
- **Nhặt & Nộp Kho Báu**: Chạm vào Kho Báu để ôm, mang về **vòng bán** tại két của đội mình để ghi **+1 điểm Kho Báu**.
- **Ba loại Kho Báu**:
  - **Kho Báu Thường** *(vàng)*: tốc độ mang tiêu chuẩn, +1 điểm khi bán xong.
  - **Kho Báu Nặng** *(lớn, tối màu)*: nặng hơn, làm chậm người ôm nhưng rất dễ bị đối thủ nhắm tới.
  - **Kho Báu Nguyền** *(phát sáng tím)*: gây hiệu ứng bất lợi cho người cầm, đòi hỏi đồng đội bảo kê hoặc chuyền nhanh.
- **Đột nhập cướp két địch**: Áp sát két của đội đối thủ và **giữ phím `E`** để phá khóa, cướp thẳng Kho Báu trong két về cho đội mình (hệ thống sẽ phát còi báo động cho cả đấu trường).
- **Đánh choáng & Ring-out**: Đấm dồn sát thương khiến đối thủ **choáng (ragdoll mềm)** và làm rơi Kho Báu; hất đối thủ văng khỏi rìa bản đồ (**Ring-out**) để loại khỏi giao tranh tạm thời.

### 1.2. Điều kiện thắng, Sudden Death & Xử Hòa
- Đội đầu tiên đạt **mốc điểm thắng** (hoặc dẫn điểm khi hết giờ) sẽ chiến thắng.
- Nếu hết giờ mà các đội dẫn đầu **bằng điểm Kho Báu**, trận đấu bước vào hiệp phụ **Sudden Death** — đội đầu tiên ghi thêm điểm sẽ thắng ngay.
- Nếu kết thúc Sudden Death mà vẫn bằng điểm, hệ thống xét chỉ số phụ minh bạch theo thứ tự: **Kho Báu đã bán → Số lần cướp két → Số lần hạ gục/choáng**. Nếu mọi chỉ số vẫn hoàn toàn bằng nhau, trận đấu được xử **Hòa trận**.

### 1.3. Các chế độ chơi
| Chế độ | Mô tả |
|---|---|
| **Squad 4v4** | 2 đội × 4 người (tối đa 8 người, bot tự điền chỗ trống nếu bật Bot). |
| **Duo 4×2** | 4 đội × 2 người — hỗn chiến 4 phe kịch tính. |
| **Đại tiệc (Party)** | Chỉ có ở Duo 4×2: đấu 3 hiệp liên tiếp, đội thấp điểm nhất bị loại sau mỗi hiệp và lên ghế khán giả cổ vũ. |
| **Tập luyện (Practice)** | Trận ngắn 3 phút solo với bot kèm hướng dẫn tương tác cho người mới. |
| **Phòng Private / LAN** | Đặt mật khẩu 4–20 ký tự, chia sẻ mã phòng 6 ký tự hoặc link `?room=MÃ`. |
| **Xem trận (Spectate)** | Theo dõi trực tiếp trận đang diễn ra, bấm `Tab` đổi góc nhìn, tích Điểm Fan, dự đoán & Donate. |

> 💡 **Quy tắc phòng chờ**: Khi có từ 2 người chơi thật trở lên trong phòng, **tất cả thành viên (trừ chủ phòng) phải bấm `Sẵn sàng`** thì nút **Bắt đầu** của chủ phòng mới mở khóa.

---

## ⌨️ 2. Điều khiển & Cơ chế chiến đấu

### 2.1. Phím điều khiển trên PC
| Phím | Chức năng |
|---|---|
| `W` `A` `S` `D` | Di chuyển theo hướng camera |
| Chuột | Xoay góc nhìn 360° (bấm vào giữa màn hình để khóa chuột) |
| `Space` | Nhảy (một số loài như Thỏ có thể nhảy đôi; bám mép bục khi rơi) |
| `Shift` | Chạy nhanh (tiêu hao Thể lực) |
| `Chuột trái` / `J` | Đấm hoặc vung vũ khí 3D đang cầm (đánh trúng nhiều lần làm choáng) |
| `Chuột phải` / `K` | Giữ để **tóm** đối thủ / vật thể, thả để **ném**; hoặc **chuyền Kho Báu** cho đồng đội |
| `Ctrl` / `C` | **Lặn / Húc** lao nhanh về phía trước để né đòn hoặc húc văng địch |
| `F` | Kích hoạt **Kỹ năng đặc trưng** của loài thú đang chọn |
| Giữ `E` | Nộp Kho Báu tại két nhà / Đột nhập cướp két đối thủ |
| `1` · `2` · `3` | Vote nhanh chọn **1 trong 3 thẻ Lõi nâng cấp** giữa trận |
| `Enter` / `T` | Mở khung chat nhanh trong trận |
| `B` | Mở thanh **Emote nhanh** (tối đa 10 emote tùy chỉnh) |
| `G` | Gửi **Ping** chỉ điểm (Kho Báu / Nguy hiểm / Di chuyển tới) |
| `O` | Mở bảng **Cài đặt nhanh** ngay trong trận |
| `M` | Bật / Tắt âm thanh |
| `F3` · `F4` | Hiện thông số FPS & mạng · Bật/tắt Client Prediction |
| `Tab` | Đổi người chơi đang theo dõi (khi ở chế độ Khán giả) |

*(Người chơi có thể đổi lại toàn bộ phím tắt trong **Cài đặt → Điều khiển**).*

### 2.2. Điều khiển trên Điện thoại / Tablet
- Tự động chuyển sang giao diện `ui-mobile` khi phát hiện màn hình cảm ứng.
- **Nửa trái màn hình**: Joystick ảo di chuyển.
- **Nửa phải màn hình**: Vuốt để xoay camera + cụm nút tròn cảm ứng (Nhảy, Đấm, Tóm/Ném, Lặn, Kỹ năng `F`, Tương tác `E`).

---

## 🦁 3. 27 Thú, 27 Kỹ năng & 8 Vũ khí 3D

### 3.1. Hệ thống 27 Loài Thú
- **5 Thú mở sẵn miễn phí** khi mới vào game; **22 Thú còn lại** mở khóa bằng **Xu** kiếm được từ chơi trận, lên cấp và hoàn thành Thử thách.
- Mỗi thú được cân bằng theo 5 chỉ số (**Tốc độ · Nhảy · Tóm · Nặng · Bền**), đi kèm **1 Nội tại** và **1 Kỹ năng chủ động (`F`)** có thời gian hồi chiêu riêng:
  - **Nhóm Dậm chấn / Gầm đẩy lùi (`slam`, `roar`)**: Gấu, Voi, Hà Mã, Tê Giác, Sư Tử, Hổ... tạo sóng xung kích hất tung đối thủ quanh bán kính lớn, cực mạnh khi thủ vòng bán.
  - **Nhóm Lướt / Vồ nhanh (`dash`, `leap`)**: Mèo, Cáo, Sói, Báo, Thỏ, Chuột Túi... áp sát cướp Kho Báu hoặc thoát vòng vây tức thì.
  - **Nhóm Khiên / Chống chịu (`shield`)**: Rùa, Nhím, Cá Sấu, Gấu Trúc... bật khiên cầu 3D giảm đẩy lùi và miễn choáng tạm thời.
  - **Nhóm Tàng hình / Gây nhiễu (`stealth`)**: Tắc Kè, Cú, Chồn, Bạch Tuộc... ẩn thân đột kích két địch bất ngờ.
  - **Nhóm Hỗ trợ / Hồi phục (`heal`)**: Hươu, Thiên Nga, Cá Heo... tạo vòng hào quang hồi thể lực & giải choáng cho đồng đội xung quanh.

### 3.2. 8 Vũ khí cận chiến 3D
Nhặt ngẫu nhiên tại các điểm tiếp tế trên bản đồ để tăng lực đẩy lùi và tầm đánh:
1. **Cá Khô** · 2. **Gậy Bóng Chày** · 3. **Chảo Rán** · 4. **Bóng Bay** · 5. **Xẻng** · 6. **Búa Tạ** · 7. **Kẹo Mút Khổng Lồ** · 8. **Cây Thụt Bồn Cầu**.

---

## 🃏 4. 50 Lõi Nâng Cấp (Augments) & 12 Bản Đồ

### 4.1. Cơ chế Vote Lõi Nâng Cấp
- Giữa trận sẽ mở các vòng **Vote Lõi**: mỗi lần hiển thị **3 thẻ ngẫu nhiên** (chọn bằng chuột hoặc phím `1`, `2`, `3`).
- Phân thành **3 bậc độ hiếm**: **Bạc** (tăng chỉ số cơ bản), **Vàng** (thay đổi chiến thuật mạnh), **Kim cương** (bẻ luật đấu trường).
- Gồm **Lõi Đội** (áp dụng cho cả đội của bạn) và **Lõi Bản Đồ** (áp dụng toàn đấu trường như Sương mù, Trọng lực thấp, Sàn trơn...).
- **Công bằng tuyệt đối**: Khi hòa phiếu ở vòng 1, hệ thống quay ngẫu nhiên không thiên vị bất kỳ đội nào; cuối trận hiển thị **Seed Commit–Reveal SHA-256** để người chơi tự kiểm chứng tính ngẫu nhiên công bằng.

### 4.2. 12 Bản Đồ & Custom Map Editor
- **12 đấu trường đối xứng** với cơ chế địa hình riêng: băng chuyền, cầu sập theo chu kỳ, cần gạt cơ học, bệ đẩy lò xo, nước xoáy, lốc xoáy, vùng bo thu hẹp...
- **Biến thể Đêm (`Night`)**: bầu trời đêm sao kết hợp đèn màu chiếu sáng quanh từng két đội.
- **Trình tạo Bản đồ Tùy chỉnh**: vào phần **Tạo bản đồ** để tự thiết kế đấu trường 1/4 đối xứng, lưu và chia sẻ để cộng đồng bình chọn (**Like Map**).

---

## 🪙 5. Hệ sinh thái Solana Devnet: Rương, Vòng Quay, NFT & Chợ P2P

### 5.1. Kết nối ví Solana (Devnet)
1. Cài ví **Phantom**, **Solflare** hoặc **Backpack** trên trình duyệt.
2. Mở cài đặt ví → bật **Testnet Mode / Developer Settings** → chuyển mạng sang **Solana Devnet**.
3. Trong game, bấm **Kết nối ví** → ký tin nhắn đăng nhập **SIWS (Sign-In With Solana)**.
   - Phiên đăng nhập được lưu bền **7 ngày** (khóa bí mật lưu trong SQLite nên restart server không bị văng phiên).
4. Bấm **Nhận SOL devnet** ngay trên thanh công cụ để xin SOL thử nghiệm miễn phí (hoặc dùng [faucet.solana.com](https://faucet.solana.com)).

### 5.2. 10 Loại Rương × 15 Vật phẩm độc quyền = 150 Vật phẩm & NFT
- **Thắng mỗi trận đấu** → rớt ngẫu nhiên **1 trong 10 loại Rương** vào Kho đồ:
  - *Thường*: **Rương Cổ Điển**, **Rương Rừng Rậm**
  - *Ít gặp*: **Rương Hải Tặc**, **Rương Băng Giá**
  - *Hiếm*: **Rương Dung Nham**, **Rương Cổ Đại**
  - *Sử thi*: **Rương Pha Lê**, **Rương Ma Thuật**
  - *Huyền thoại*: **Rương Hoàng Gia**, **Rương Hư Không**
- Mỗi rương chứa đúng **15 vật phẩm độc quyền riêng biệt** (gồm **13 vật phẩm 3D `.glb`** và **2 NFT siêu hiếm**), tổng cộng **150 vật phẩm độc nhất** không trùng lặp.
- **5 Bậc Chìa khóa** khớp với 5 bậc độ hiếm của Rương:

| Bậc độ hiếm | Chìa khóa | Giá mua (SOL Devnet) | Cách nhận miễn phí | Giá sàn vật phẩm (Floor Price) |
|---|---|---|---|---|
| **Thường (Common)** | Chìa Sắt | `0.005 SOL` | Hoàn thành 1 Thử thách Ngày | `0.004 SOL` |
| **Ít gặp (Uncommon)** | Chìa Đồng | `0.012 SOL` | Hoàn thành 2 Thử thách Ngày | `0.010 SOL` |
| **Hiếm (Rare)** | Chìa Cổ Ngữ | `0.025 SOL` | Hoàn thành 1 Thử thách Tuần | `0.025 SOL` |
| **Sử thi (Epic)** | Chìa Bạc Thánh | `0.050 SOL` | Hoàn thành 2 Thử thách Tuần | `0.060 SOL` |
| **Huyền thoại (Legendary)** | Chìa Hoàng Kim | `0.100 SOL` | Vòng Quay May Mắn / Mua SOL | `0.150 SOL` |

- **Tỉ lệ rớt công bằng**: Ở cả rớt rương sau trận, mở rương và vòng quay, tổng tỉ lệ **Common + Uncommon luôn ≥ 80%** (`80%–86%`), phần còn lại (`14%–20%`) dành cho Rare / Epic / Legendary để giữ độ hiếm cho vật phẩm bậc cao.
- **Mở Rương kiểu CS:GO**: bấm vào rương để **Xem 15 vật phẩm bên trong**, hoặc bấm **Mở rương** (tốn 1 Rương + 1 Chìa cùng bậc) để chạy hoạt ảnh trượt cuộn CS:GO và có cơ hội nhận thêm **1–3 Vé Vòng Quay May Mắn**.

### 5.3. Vòng Quay May Mắn (Lucky Wheel)
- Mở tab **Vòng quay** trong Kho đồ → tốn **1 Vé quay** cho mỗi lượt.
- Vòng tròn 10 múi xen kẽ các phần thưởng: **+250 Xu**, **+500 Xu**, **Chìa Sắt / Đồng / Cổ Ngữ / Bạc Thánh**, **Rương Hư Không**, và các vật phẩm/NFT hiếm (**Pyroxa**, **Solprism #07**, **Solvoid #X**).
- Quay mượt **9 vòng trong 7.2 giây** kèm tiếng tíc chậm dần và hiện **bảng thông báo Chúc mừng trúng thưởng** khi dừng.

### 5.4. Mint NFT (Metaplex Core) & Chợ P2P Reselling / Đấu giá
- **Mint NFT on-chain**: Tại tab **Vật phẩm** trong Kho đồ, bấm **Mint** trên bất kỳ vật phẩm nào (kể cả vật phẩm 3D `.glb` hay NFT nghệ thuật) để đúc trực tiếp thành **Metaplex Core Asset** gửi về ví Solana của bạn kèm link kiểm tra trên Solana Explorer.
- **Bán cố định & Đấu giá P2P**:
  1. Bấm **Bán** trên vật phẩm đang sở hữu trong Kho đồ.
  2. Chọn hình thức **Bán ngay (Fixed Price)** hoặc **Đấu giá (Auction)** với thời hạn `5 phút / 30 phút / 2 giờ / 24 giờ`.
  3. Nhập giá bán (bắt buộc **≥ Giá sàn tối thiểu** theo độ hiếm để chống phá giá).
  4. Người mua vào màn hình **Chợ Solana** để mua ngay bằng giao dịch SOL Devnet xác minh on-chain, hoặc đặt giá đấu giá (mỗi lần đặt tối thiểu cao hơn giá hiện tại **+5%**).
  5. Khi phiên đấu giá hết giờ, server tự động chốt chuyển vật phẩm cho người trả giá cao nhất. Vật phẩm sau khi mua hoàn toàn có thể **đeo trưng bày hoặc đăng bán lại (Resell)** nhiều vòng.

---

## 🎨 6. Cửa hàng, Mỹ phẩm, Tiến trình & Khán giả

- **24 Skin Shader 3D**: xử lý trực tiếp trên GPU (ánh kim quét, sao lấp lánh, cực quang đổi sắc, dung nham thở, tinh thể băng...) áp dụng chuẩn cho cả 27 loài thú.
- **18 Khung tên 3D động**: có shader lướt sáng kim loại, nhịp hào quang, cầu vồng 7 sắc chảy mượt và quét năng lượng cyber — hiển thị sống động cả khi xem trước trong Cửa hàng lẫn trên đầu nhân vật trong trận.
- **18 Hiệu ứng di chuyển & hào quang**: sử dụng hệ thống **billboard sprite GPU-instanced (1 draw call)** với **16 hình thù riêng sắc nét** (Trái Tim, Bong Bóng, Lá Rơi, Cánh Anh Đào, Tuyết Rơi, Sao Lấp Lánh, Lửa Cháy, Tia Sét, Khói Độc, Bóng Ma, Tinh Thể Băng, Ký Tự Cyber `01`, Trăng Lưỡi Liềm, Hào Quang, Vòng Xoáy Hư Không, Nhật Thực) kèm vòng hào quang 3D phát sáng dưới chân.
- **Hồ sơ & Tiến trình**: tích **EXP / Cấp độ / Xu**, lịch sử 20 trận gần nhất, **Ảnh đại diện cá nhân** (tự nén `96×96` hiển thị ngay trên bảng tên trong trận), **Danh hiệu**, **Thử thách Ngày/Tuần** và **Album Thú**.
- **Replay & Killcam**: tự động quay lại 4 giây cuối khi bị hất rơi (Killcam) và lưu file Replay nén để xem lại toàn bộ trận đấu.
- **Đa ngôn ngữ 5 thứ tiếng**: chuyển đổi tức thì trong Cài đặt giữa **Tiếng Việt · English · 中文 · 日本語 · 한국어**.
- **Khán giả & OBS Overlay**: chủ phòng có thể lấy link **OBS Overlay** (`/overlay.html?code=...&key=...`) để gắn trực tiếp lên livestream, nhận **Donate qua Solana Blinks** với tỉ lệ chia doanh thu tùy chỉnh.

---

## 💻 7. Hướng dẫn Cài đặt, Chạy Local & Chế độ Test `?admin`

### 7.1. Yêu cầu môi trường
- **Node.js 22+** (đã tích hợp sẵn `node:sqlite`, không cần cài thêm SQLite bên ngoài).
- **npm 10+**.

### 7.2. Cài đặt & Khởi chạy
```bash
# 1. Cài đặt toàn bộ dependencies cho monorepo
npm install

# 2. Mở Terminal 1 — Chạy Backend Game Server (HTTP + WebSocket)
npm run dev:server
# → Server chạy tại http://localhost:2567 (WS: ws://localhost:2567/ws)

# 3. Mở Terminal 2 — Chạy Frontend Web Client (Vite)
npm run dev:web
# → Client chạy tại http://localhost:5173
```

### 7.3. Chế độ Test nhanh `?admin`
Để kiểm thử nhanh toàn bộ tính năng mà không cần cày cuốc hay tốn SOL Devnet, chỉ cần thêm `?admin` vào URL:

```text
http://localhost:5173/?admin
```

Khi truy cập với `?admin`, hệ thống tự động cấp:
- Toàn bộ **27 Loài Thú**, **99.999 Xu**, cấp độ cao & toàn bộ **Danh hiệu**.
- Toàn bộ **24 Skin**, **18 Khung tên**, **18 Hiệu ứng** & **Emote** (bỏ qua kiểm tra sở hữu on-chain để xem ngay trong phòng chờ & trận đấu).
- **100 Rương** (10 mỗi loại), **250 Chìa khóa** (50 mỗi bậc), **50 Vé Vòng Quay May Mắn** và **đủ 150 Vật phẩm / NFT** trong Kho đồ.
- Nếu kết nối ví Solana khi đang bật `?admin`, server tự đồng bộ kho đồ test sang ví đó để bạn test luôn **Mint NFT**, **Đăng bán** và **Đấu giá** trên Chợ P2P.

### 7.4. Các URL công cụ ẩn khác
- `http://localhost:5173/?room=ABCDEF` — Tự điền mã phòng để vào nhanh.
- `http://localhost:5173/?viewer=animals` — Trình xem trước toàn bộ 27 model thú 3D & hoạt ảnh.
- `http://localhost:5173/?menuedit` — Trình chỉnh sửa bố cục cảnh nền 3D của màn hình chính.

---

## ⛓️ 8. Triển khai Solana Devnet & Cấu hình `.env`

Để bật tính năng **Mint Metaplex Core NFT**, **Mua Chìa/Skin bằng SOL** và **Chợ P2P** trên mạng Solana Devnet:

1. Cài **Solana CLI 2.x** (`solana`, `solana-keygen`, `cargo-build-sbf`).
2. Chạy script tự động tạo ví server, xin SOL Devnet, build + deploy program `bb_vote` và sinh file `.env`:
   ```bash
   bash scripts/deploy-devnet.sh
   ```
3. Khởi động lại server:
   ```bash
   npm run dev:server
   ```

### Bảng biến môi trường (`.env`)
| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `2567` | Cổng chạy HTTP & WebSocket server |
| `PROFILE` | `auto` | `hackathon_full` hoặc `vn_demo` (bỏ trống: tự chọn theo `CF-IPCountry`) |
| `SOLANA_RPC` | Devnet RPC | Endpoint RPC Solana (server chặn mọi URL mainnet để đảm bảo an toàn) |
| `SOLANA_CLUSTER` | `devnet` | Cluster dùng cho link Solana Explorer |
| `BB_VOTE_PROGRAM_ID` | — | Program ID smart contract `bb_vote` (thiếu → dùng chế độ memo dự phòng) |
| `SERVER_KEYPAIR` | — | Đường dẫn file `.json` ví server (trả phí gas mint NFT & authority) |
| `TREASURY_PUBKEY` | — | Địa chỉ ví kho bạc nhận thanh toán Chìa khóa / Skin / Donate |
| `PUBLIC_URL` | `http://localhost:2567` | Origin công khai dùng cho metadata NFT và làm dự phòng cho SEO lúc build web. `SEO_SITE_URL` của web được ưu tiên, bản production dùng `https://bandit-beasts.vercel.app`. Sau khi đổi cần build lại web để cập nhật canonical, sitemap và link chia sẻ. Vercel Preview sẽ noindex. |
| `AUTH_SECRET` | *(tự sinh lưu SQLite)* | Khóa HMAC ký token SIWS |
| `DEMO_FAST` | `0` | Đặt `1` để rút ngắn thời gian xuất hiện vòng vote Lõi (5s / 25s / 45s) |
| `MATCH_SECONDS` | `600` | Thời lượng trận mặc định (giây) |
| `NET_LAG_MS` | `0` | Giả lập ping (ms) để kiểm thử Client Prediction & nội suy |
| `MAX_ROOMS` | `40` | Giới hạn số phòng đồng thời trên 1 instance server |

---

## 🏗️ 9. Kiến trúc hệ thống, SQLite 21 bảng & Kiểm thử

### 9.1. Kiến trúc mạng & Đồ họa
- **Server-Authoritative 60Hz**: vật lý **Rapier3D** chạy trực tiếp trên server; client chỉ gửi chuỗi input (60Hz batch) và nhận **Snapshot nhị phân 20Hz** (~45 kbps/người chơi).
- **Client Prediction & Interpolation**: dự đoán di chuyển tức thời cho nhân vật của mình + nội suy mượt 100ms cho các người chơi khác.
- **Đồ họa tối ưu**: tự động điều chỉnh độ phân giải động (Dynamic Resolution) theo p95 frame time, hỗ trợ chế độ chống nóng (Thermal mode) cho điện thoại, render thumbnail `.glb` bằng `RoomEnvironment` + `PMREMGenerator` + `ACESFilmicToneMapping`.

### 9.2. Cơ sở dữ liệu SQLite (21 bảng)
Lưu trữ bền trong `apps/server/src/data/bandit.sqlite` (quản lý schema tại `apps/server/src/storage/schema.sql`, `SCHEMA_VERSION = 2`), gồm:
- Hệ thống tài khoản, chỉ số, ELO, Điểm Fan, Thử thách, Album thú, Mỹ phẩm đã mở, Thanh toán chống replay (`pay_nonces`, `pay_sigs`), Bản đồ cộng đồng.
- Hệ thống Kho đồ & Chợ Solana: `player_crates`, `player_keys`, `player_spin_tickets`, `player_nft_items`, `market_listings` (partial unique index cho phép bán lại nhiều vòng), `market_bids`.

### 9.3. Cấu trúc Monorepo
```text
bandit-beasts/
├── packages/shared/src/       # Hợp đồng & logic dùng chung client–server
│   ├── animals.ts · skills.ts # 27 thú & 27 kỹ năng
│   ├── augments.ts            # 50 lõi nâng cấp (3 thẻ/vòng) + StatStack
│   ├── loot.ts                # 10 rương × 15 món = 150 items/NFT, 5 chìa, vòng quay, giá sàn
│   ├── skins.ts · cosmetics.ts# 24 skin shader, 18 khung tên, 18 hiệu ứng, emote
│   ├── map.ts · maps/         # 12 bản đồ đối xứng + trình xác thực Custom Map
│   ├── protocol.ts · codec.ts # Định nghĩa gói tin C2S/S2C & nén nhị phân
│   └── sim.ts                 # Vật lý di chuyển dùng chung cho prediction
├── apps/server/src/           # Node.js Game Server + Solana Backend
│   ├── index.ts               # HTTP + WebSocket, SIWS, Blinks, metadata NFT
│   ├── game/                  # Match loop 60Hz (Rapier3D), AI bots, replay, spectator
│   ├── storage/               # SQLite 21 bảng (schema.sql, lootstore.ts, cosstore.ts...)
│   └── chain/                 # Metaplex Core NFT, Solana payment verifier, SIWS, Blinks
├── apps/web/src/              # Three.js + Vite Web Client
│   ├── engine/                # Scene, 16-shape sprite VFX, GLB thumbs, ragdoll, audio
│   ├── ui/screens/            # Hub, Lobby, Shop, Inventory, Market, Profile, Challenges
│   ├── state/                 # Input, keybinds, progression, loadout, settings
│   ├── i18n/                  # Từ điển 5 ngôn ngữ & Sách hướng dẫn trong game
│   └── services/wallet.ts     # Tích hợp Phantom / Solflare / Backpack
├── programs/bb_vote/          # Anchor Smart Contract (Solana)
└── scripts/                   # Script deploy Devnet & test Localnet
```

### 9.4. Lệnh kiểm thử & Build
```bash
npm run typecheck        # Kiểm tra TypeScript cho cả @bb/server và @bb/web
npm run build            # Build bản production client → apps/web/dist
npm test                 # Chạy bộ unit/integration test (gameplay, 50 lõi, SQLite 21 bảng, rương & chợ P2P)
npm run test:chain       # Test smart contract & mint NFT thật trên solana-test-validator
```

---

## ❓ 10. Xử lý sự cố thường gặp (FAQ)

| Vấn đề | Cách khắc phục |
|---|---|
| **Báo "Hãy kết nối ví Solana..." dù góc trên đã hiện địa chỉ ví** | Phiên SIWS cũ đã hết hạn hoặc bị lệch sau khi xóa DB. Hãy bấm **Kết nối ví** để ký lại SIWS 1 lần; từ các lần sau phiên sẽ tự giữ bền kể cả khi restart server. |
| **Chủ phòng không bấm được nút `Bắt đầu`** | Kiểm tra xem tất cả người chơi thật khác trong phòng đã bấm **Sẵn sàng** (dấu tick xanh) chưa. |
| **Không mint được NFT / lỗi giao dịch SOL** | Kiểm tra ví trình duyệt đã chuyển sang mạng **Devnet** chưa, và đã chạy `bash scripts/deploy-devnet.sh` để cấu hình `SERVER_KEYPAIR` + `TREASURY_PUBKEY` trong `.env` chưa. |
| **Game bị giật hoặc nóng máy trên laptop/điện thoại** | Vào **Cài đặt → Đồ họa**, hạ mức chất lượng xuống **Thấp / Trung bình**, bật **Độ phân giải động** hoặc **Chế độ chống nóng**. |
| **Không khóa được chuột khi vào trận** | Bấm chuột trái trực tiếp vào giữa màn hình đấu trường (nhấn `Esc` khi muốn hiện lại con trỏ chuột). |

---

> ⚠️ **Lưu ý**: Dự án chỉ vận hành trên **Solana Devnet** cho mục đích trình diễn và phát triển. Không phát hành token và không thu phí bằng tài sản thật.
