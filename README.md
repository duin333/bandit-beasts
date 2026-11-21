# 🐾 Bandit Beasts — MVP

Party brawler 4 đội thú: gom xu, cướp két, vote Lõi đổi luật giữa trận, vote Sự kiện Hỗn loạn (có bản on-chain devnet).
Đây là bản MVP rút gọn từ `KE_HOACH_GAME_WEB3_ANIMAL_BANDITS.md` cho team 2 người. Lý do cắt và đổi công nghệ xem `TECH_DECISIONS.md`.

## Chạy thử (5 phút)

Cần **Node 20+**.

```bash
npm install
npm run dev:server     # terminal 1 → http://localhost:2567 (WebSocket /ws)
npm run dev:web        # terminal 2 → http://localhost:5173
```

Mở http://localhost:5173 → nhập tên → chọn thú → **Tạo phòng** → **Bắt đầu** (có bot điền đủ 4 đội).
Chơi với bạn: gửi mã phòng 6 ký tự, hoặc link `?room=MÃ`. Cùng mạng LAN thì mở `http://<IP-máy-bạn>:5173`.

| Phím | Hành động |
|---|---|
| WASD · chuột | Di chuyển · xoay camera (bấm vào màn hình để khóa chuột) |
| Space · Shift | Nhảy (Thỏ nhảy đôi) · Chạy (tốn stamina) |
| Chuột trái / J | Đấm (3 cú trong 2s → choáng, rơi 60% xu) |
| Chuột phải / K | Giữ để tóm, thả để ném |
| Ctrl / C | Lặn (húc) |
| M | Bật/tắt âm thanh |
| Giữ E ở két địch | Đột nhập 3s, cướp 15% két |
| 1–5 · 7–9 | Vote Lõi · Vote Sự kiện |

Điện thoại: tự hiện joystick và nút cảm ứng, vuốt nửa phải để xoay camera.

### Lệnh khác

```bash
npm test               # smoke test: chạy nguyên 1 trận Duo bằng bot, headless (~5 giây)
npm run typecheck
npm run build          # build client vào apps/web/dist
npm start -w @bb/server   # server tự phục vụ luôn apps/web/dist → 1 service duy nhất khi deploy
```

Biến môi trường server:

| Biến | Ý nghĩa |
|---|---|
| `PROFILE` | `vn_demo` hoặc `hackathon_full`. Không đặt thì tự chọn: header `CF-IPCountry: VN` → `vn_demo`, còn lại → `hackathon_full` |
| `NET_LAG_MS` | Giả lập ping (vd `150`) để test độ mượt |
| `NET_JSON=1` | Gửi snapshot dạng JSON thay vì nhị phân (debug) |
| `MATCH_SECONDS` | Rút ngắn trận khi test (vd `90`) |
| `DEMO_FAST=1` | Dồn timeline cho demo: lõi ở 5s/25s/45s, Sự kiện Hỗn loạn ở 12s/35s/55s |
| `DEBUG_AUGS` | Bật sẵn lõi từ đầu trận để test, vd `M04,M13,S10` |
| `TREASURY_PUBKEY` | Ví devnet nhận phí "Phiếu Hỗn Loạn" (bắt buộc để bật vote trả phí) |
| `SOLANA_RPC` | RPC devnet (mặc định api.devnet.solana.com, server chặn mọi URL mainnet) |
| `AUTH_SECRET`, `PUBLIC_DOMAIN` | Ký token SIWS, domain trong message đăng nhập |
| `ALLOW_PLAYER_PAID_VOTE=1` | Chỉ dùng khi demo một mình (bình thường người đang chơi **không** được trả phí vote, luật chống P2W) |

## Cấu trúc

```
packages/shared/src/      ← "hợp đồng" chung, sửa cân bằng ở đây
  constants.ts            thông số luật & physics (mục 6.3, 14)
  animals.ts              4 thú + công thức quy đổi chỉ số
  augments.ts             30 lõi (Bạc 12, Vàng 10, Kim cương 8) + StatStack
  events.ts               6 Sự kiện Hỗn loạn
  map.ts                  2 map: Cảng Cá + Ngân Hàng Trên Mây (đảo + cầu, có nav graph cho bot)
  profiles.ts             vn_demo / hackathon_full + phí quadratic
  protocol.ts             message client ↔ server
apps/server/src/
  match.ts                vòng lặp 60Hz: Rapier, đấm/tóm/ném/lặn, xu/két/cướp, lõi, sự kiện, snapshot 20Hz
  bots.ts                 AI bot
  index.ts                HTTP + WebSocket, chọn profile, chặn API 403, log audit
  siws.ts                 Sign-In With Solana
  solana.ts               xác minh giao dịch vote trả phí trên devnet
apps/web/src/
  scene.ts                Three.js: map, thú dựng khối + toon + viền, nội suy snapshot, camera
  input.ts                bàn phím/chuột/cảm ứng → InputState
  main.ts                 menu, lobby, HUD, vote, màn kết thúc (kiểm chứng commit–reveal seed)
  wallet.ts               Phantom/Solflare/Backpack, SIWS, gửi phiếu trả phí, airdrop devnet
programs/bb_vote/         Anchor program vote quadratic (compile được, CHƯA deploy)
```

## Đã có ✅

- Server-authoritative: client chỉ gửi input, server chạy Rapier 60Hz, gửi snapshot 20Hz, client nội suy 100ms. Input được kẹp biên + rate-limit.
- Luật đầy đủ mục 6.3: mang xu chậm dần, choáng rơi 60%, rơi biển mất 100%, đột nhập két 3s/15% (tối đa 120), két nứt 20s, đánh dấu kẻ trộm 5s, catch-up đội cuối, Sudden Death khi hòa.
- Solo 4×1 / Duo 4×2, phòng bằng mã mời, bot điền chỗ trống, người thoát giữa trận thì bot thay.
- 4 thú có nội tại: Gấu (đấm mạnh khi đứng yên), Mèo (cướp nhanh 20%), Thỏ (nhảy đôi), Cá sấu (tóm lâu, ném xa).
- Lõi: 3 giai đoạn (0:05, 3:00, 6:00), roll bậc theo tỉ lệ mục 9.2 bằng seed trận, thẻ S vote theo đội, thẻ M vote toàn lobby (hòa thì ưu tiên đội thấp điểm). **Commit–reveal**: hash seed gửi lúc đầu trận, reveal cuối trận, client tự kiểm.
- Sự kiện Hỗn loạn lúc 2:00 / 5:00 / 8:00: phiếu miễn phí cho người chơi; khán giả (nút **Xem**) có ví thì mua thêm phiếu quadratic trên devnet, server tự xác minh tx.
- Feature profile + chặn ở server: ở `vn_demo`, `/api/shop/buy`, `/api/vote/paid`, `/api/nft/mint`, SIWS, paidVote đều trả `403 FEATURE_RESTRICTED_REGION`. Có banner theo profile.
- PWA cơ bản: manifest ngang/fullscreen, service worker, điều khiển cảm ứng.
- Smoke test chạy 1 trận Duo: tick trung bình ~0.15ms (mục tiêu ≤ 4ms).

## Chưa có / việc tiếp theo 🔜

| Việc | Gợi ý |
|---|---|
| **Deploy `bb_vote`** | Cài Solana CLI + Anchor → `anchor keys sync` → `anchor build` → `anchor deploy --provider.cluster devnet`. Sau đó đổi `solana.ts` + `wallet.ts` từ "transfer + memo" sang gọi `cast_vote` |
| **Mint NFT skin & huy hiệu** | Metaplex Core qua Umi (`@metaplex-foundation/mpl-core`), mint huy hiệu cho đội thắng ở màn `end`. Route `/api/nft/mint` đã có sẵn chỗ chặn theo profile |
| **Model thú thật** | Thay khối cơ bản trong `scene.ts › makeAnimal` bằng glTF (pack CC0 như Quaternius/Kenney, nhớ kiểm license) |
| Active ragdoll | Hiện là capsule ngã lăn khi choáng. Ragdoll nhiều khớp nên làm sau khi gameplay đã vui |
| Client prediction | Chưa có (ping < 80ms vẫn mượt). Thêm khi deploy xa |
| Thêm map, thú, lõi | Chỉ cần thêm data vào `packages/shared` |
| Âm thanh, VFX, đổi trang phục | |

## Deploy nhanh (1 service)

`Dockerfile` có sẵn. Fly.io / Railway / Render đều chạy được (cần hỗ trợ WebSocket). Chọn vùng Singapore cho người chơi VN.

```bash
docker build -t bandit-beasts .
docker run -p 2567:2567 -e PROFILE=hackathon_full -e TREASURY_PUBKEY=<ví devnet> bandit-beasts
```

## Chia việc cho 2 người

- **Người A (gameplay):** `apps/server/src/match.ts`, `bots.ts`, `apps/web/src/scene.ts`, `input.ts`. Ưu tiên cảm giác đấm/ném, model thú, âm thanh.
- **Người B (Web3 + UI):** `programs/bb_vote`, `wallet.ts`, `solana.ts`, `siws.ts`, phần UI trong `main.ts`/`style.css`, deploy, kịch bản demo.
- File chung `packages/shared/src/protocol.ts`: sửa thì báo nhau trước.

> ⚠️ Chỉ devnet. Không phát hành token, không nhận SOL/USDC thật từ người dùng VN (xem mục 18A trong kế hoạch).
