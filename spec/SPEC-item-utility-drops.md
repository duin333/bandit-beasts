# Spec: `item-utility-drops` — In-Match 3D Item Utility, Serial Scarcity & Stream Drops — V1

## Objective
Hiện tại Bandit Beasts đã có 10 loại rương, 5 bậc chìa và 150 vật phẩm 3D/NFT trong kho đồ (`packages/shared/src/loot.ts`), nhưng vật phẩm khi bấm **Trang bị (`equipLoot`)** chưa hiển thị trực tiếp lên nhân vật trong trận đấu và chưa có nguồn gốc khan hiếm theo mùa/livestream.

Module `item-utility-drops` giải quyết 3 bài toán cốt lõi để tạo **giá trị thật** cho nền kinh tế reselling:
1. **Hiển thị 3D thực tế trong trận & sảnh:** Vật phẩm trang bị (`accessory`, `armor`, `relic`, `weapon_skin`) được gắn trực tiếp lên điểm neo (socket) trên nhân vật 3D (mũ/lưng/tay/vòng hào quang) và đồng bộ qua `RosterEntry` cho mọi người chơi & khán giả cùng thấy.
2. **Định danh khan hiếm (Provenance & Serial):** Mỗi vật phẩm mở ra có `serialNo` (VD: `#014/100`), `seasonId`, `origin` (`crate`, `wheel`, `stream_drop`), và `mintedByStreamer` (nếu rớt từ buổi stream của streamer X → tăng giá trị sưu tầm cho fan).
3. **Stream Drop Crate:** Khi thanh Hype của trận đạt 100% hoặc có gói Donate lớn (`bounty`, `now`, Gift TikTok/Bits Twitch đạt ngưỡng), server tự động phát **Stream Drop** (mã/nút nhận nhanh trong 30 giây trên OBS Overlay & HUD khán giả) để tặng rương/chìa giới hạn cho khán giả đang xem trực tuyến.

### User Stories
- **Người chơi:** "Tôi mở được cổ vật Huyền thoại `#007/100` và trang bị nó → khi vào trận, mọi người đều thấy vật phẩm 3D phát sáng trên lưng thú của tôi và trên màn hình MVP cuối trận."
- **Khán giả TikTok/Twitch:** "Tôi xem stream và thấy thanh Hype đầy → một hộp Stream Drop bật lên, tôi bấm nhận trong 30s và trúng Rương Độc Quyền của buổi stream có chữ ký streamer."
- **Nhà sưu tầm:** "Tôi kiểm tra nguồn gốc món đồ thấy `Serial #003/100 · Rớt từ Stream của @StreamerA · Mùa 1`, nên tôi sẵn sàng trả giá cao hơn trên Chợ."

## Tech Stack
- **Shared:** TypeScript (`@bb/shared`), `packages/shared/src/loot.ts`, `packages/shared/src/protocol.ts`.
- **Server:** Node.js + TypeScript (`@bb/server`), `node:sqlite` (`apps/server/src/data/`).
- **Client:** Three.js `^0.170.0` (`apps/web/src/engine/scene-kit.ts`, `apps/web/src/engine/scene.ts`).

## Commands
```powershell
# Typecheck toàn monorepo
npm run typecheck

# Build web production
npm --workspace=@bb/web run build

# Chạy server dev & web dev
npm run dev:server
npm run dev:web
```

## Project Structure
```
packages/shared/src/
  loot.ts                  → Định nghĩa 150 item, thêm socket gắn 3D & giới hạn serial theo mùa
  protocol.ts              → Thêm `equippedItem?: { itemId: string; serialNo?: number; rarity: LootRarity }` vào RosterEntry & C2S/S2C StreamDrop

apps/server/src/
  data/lootstore.ts        → Bảng SQLite mở rộng: serial_no, max_supply, season_id, origin, streamer_tag; bảng stream_drops & stream_drop_claims
  game/match.ts            → Gắn equippedItem từ kho đồ vào Player khi join/create/quick/practice; kích hoạt Stream Drop khi Hype đạt mốc

apps/web/src/
  engine/scene-kit.ts      → Socket gắn model .glb loot lên AnimalView (back / head / hand / aura) + hào quang theo rarity
  engine/scene.ts          → Đồng bộ & render equippedItem trong trận và phòng Cửa hàng
  ui/hud/spectator.ts      → Popup nhận Stream Drop trong 30s cho khán giả (và link claim nhanh cho viewer ngoài game)
```

## Code Style & Interface Contracts

```ts
// packages/shared/src/protocol.ts — Contract xuất cho resell-economy & stream-interact
export type LootSocket = "head" | "back" | "orbit" | "hand";

export interface EquippedLootVisual {
  itemId: string;
  rarity: LootRarity;
  socket: LootSocket;
  serialNo?: number;
  maxSupply?: number;
  streamerTag?: string; // VD: "milkywayyy" nếu rớt từ Stream Drop
}

export interface StreamDropEvent {
  dropId: string;
  crateId: string;
  rarity: LootRarity;
  totalSlots: number;     // VD: 10 người bấm nhanh nhất
  claimedCount: number;
  expiresAt: number;      // Unix ms (mặc định +30_000ms)
  triggeredBy: string;    // Tên donor hoặc "Hype 100%"
  streamerTag: string;
  claimUrl: string;       // Link web ngắn cho viewer quét QR / bấm từ chat
}
```

```sql
-- Mở rộng bảng owned_items trong SQLite (migration an toàn bằng ALTER TABLE có kiểm tra cột)
ALTER TABLE owned_items ADD COLUMN serial_no INTEGER;
ALTER TABLE owned_items ADD COLUMN max_supply INTEGER;
ALTER TABLE owned_items ADD COLUMN season_id TEXT DEFAULT 'S1';
ALTER TABLE owned_items ADD COLUMN origin TEXT DEFAULT 'crate'; -- 'crate' | 'wheel' | 'stream_drop'
ALTER TABLE owned_items ADD COLUMN streamer_tag TEXT;
```

## Testing Strategy
- **Unit tests (`packages/shared` & `apps/server`):**
  - Kiểm tra cấp `serial_no` tuần tự atomic trong SQLite (không trùng serial khi 20 request mở rương/nhận drop đồng thời).
  - Kiểm tra giới hạn `totalSlots` của `StreamDrop`: người thứ `N+1` nhận lỗi `DROP_EXHAUSTED`, cùng 1 `ownerKey` không thể claim 2 lần (`ALREADY_CLAIMED`).
- **Visual / Integration check:**
  - Trang bị từng nhóm `accessory`, `armor`, `relic`, `weapon_skin` → kiểm tra model `.glb` gắn đúng vị trí trên cả thú glTF (`v.model`) và thú fallback, không che khuất tầm nhìn camera, FPS không giảm quá 5%.

## Boundaries
- **Always do:** Giữ nguyên hiệu ứng thuần cosmetic (tuyệt đối không cộng chỉ số tốc độ/sát thương/máu cho item loot); kiểm tra tải `.glb` lazy-cache để không làm khựng khung hình khi vào trận; validate quyền sở hữu `instanceId` phía server trước khi gắn lên `Player`.
- **Ask first:** Thay đổi tỷ lệ rớt (`dropWeight`) hoặc `floorLamports` của 5 bậc rarity; giới hạn cứng `max_supply` của các item Mùa 1.
- **Never do:** Cho phép client tự gửi `equippedItem` tùy ý mà không kiểm tra `owned_items` trong SQLite; phát Stream Drop không giới hạn slot (gây lạm phát chợ).

## Success Criteria
1. 100% vật phẩm 3D thuộc `SOLANA_ITEMS` khi bấm "Trang bị" đều hiển thị rõ trên nhân vật trong cả phòng Cửa hàng lẫn trận đấu và mọi client trong phòng đều thấy.
2. Mỗi item mới tạo ra đều có `serial_no`, `season_id`, `origin` và hiển thị rõ trên thẻ Kho đồ + Chợ.
3. Khi Hype đạt 100% hoặc có Donate kích hoạt Stream Drop, 100% khán giả kết nối đều nhận được thông báo trong `< 500ms`, claim thành công ghi thẳng vào `owned_items` và tôn trọng đúng giới hạn `totalSlots` (0 trùng lặp, 0 vượt slot).
4. `npm run typecheck` và `npm --workspace=@bb/web run build` pass không lỗi.

## Out of Scope (Deferred — V2)
- Hệ thống **Crafting / Fusion** (ghép 5 món Thường thành 1 món Ít gặp) — dời sang V2 sau khi theo dõi tỷ lệ cung/cầu trên chợ.
- **Custom 3D Sticker / Chữ ký 3D của Streamer** dán trực tiếp lên model vật phẩm — V1 chỉ lưu metadata `streamer_tag` + badge trên UI.
- **Chế độ cho thuê vật phẩm (Item Rental)** theo ngày — dời sang V2.

## Open Questions (Resolved)
1. **Giới hạn nguồn cung Serial Mùa 1:** Đã chốt — chỉ áp dụng giới hạn cứng `max_supply` cho các vật phẩm từ bậc **Sử thi (`epic`), Huyền thoại (`legendary`) và `nft` trở lên** (VD: `epic = 250`, `legendary = 100`, `nft = 50`). Đồ `common`, `uncommon`, `rare` không giới hạn nguồn cung nhưng vẫn đánh số `serial_no` tăng dần.
2. **Claim Stream Drop không cần ví ngay:** Lưu tạm vào tài khoản ẩn danh (`fid`) và tự động gộp vào ví Solana (`w:<pubkey>`) ngay khi người xem kết nối ví để giảm ma sát trên TikTok/Twitch.

**Status:** Approved — Ready for Phase 2 (Plan)
