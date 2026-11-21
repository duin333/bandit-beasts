# 🐾 Bandit Beasts

Party brawler 4 đội thú trên web: gom xu, cướp két, vote **Lõi** đổi luật giữa trận, khán giả vote **Sự kiện Hỗn loạn** on-chain (Solana devnet). Có skin NFT và huy hiệu vô địch (Metaplex Core), **không pay-to-win**.

Kế hoạch gốc nằm trong `docs/`. Những chỗ khác kế hoạch và lý do: `TECH_DECISIONS.md`. Danh sách việc cần kiểm tra trên máy thật: **`TESTING.md`**. Kịch bản demo 3 phút: **`DEMO.md`**.

## Chạy nhanh (chỉ phần game, không cần Solana)

Cần **Node 20+**.

```bash
npm install
npm run dev:server     # terminal 1 → http://localhost:2567
npm run dev:web        # terminal 2 → http://localhost:5173
```

Mở http://localhost:5173 → nhập tên → chọn thú, chọn map → **Tạo phòng** → **Bắt đầu** (bot tự điền đủ 4 đội). Chơi với bạn: gửi mã phòng hoặc link `?room=MÃ`. Cùng mạng LAN thì mở `http://<IP-máy>:5173`.

| Phím | Hành động |
|---|---|
| WASD · chuột | Di chuyển · xoay camera (bấm vào màn hình để khóa chuột) |
| Space · Shift | Nhảy (Thỏ nhảy đôi) · Chạy |
| Chuột trái / J | Đấm (dồn đủ lực trong 2s → đối thủ choáng, rơi 60% xu) |
| Chuột phải / K | Giữ để tóm, thả để ném |
| Ctrl / C | Lặn (húc) |
| Giữ E ở két địch | Đột nhập 3s, cướp 15% két |
| 1–5 · 7–9 | Vote Lõi · Vote Sự kiện |
| M · F3 · F4 | Tắt tiếng · Thông số mạng · Bật/tắt client prediction |
| Tab (khi xem) | Đổi người được theo dõi |

Điện thoại: tự hiện joystick + nút cảm ứng, vuốt nửa phải màn hình để xoay camera.

## Bật phần Solana (devnet)

Cần Solana CLI 2.x (`solana`, `solana-keygen`, `cargo-build-sbf`).

```bash
bash scripts/deploy-devnet.sh   # tạo ví, xin SOL devnet, build + deploy bb_vote, ghi .env
npm run dev:server              # server tự nạp .env
```

Ví Phantom/Solflare/Backpack nhớ **chuyển sang Devnet**. Chi tiết từng bước kiểm tra: `TESTING.md`.

## Lệnh

```bash
npm test                 # test headless: cả trận bằng bot, 30 lõi, 2 map, codec, client prediction (~30s)
npm run test:chain       # test on-chain thật trên solana-test-validator: bb_vote + NFT (cần Solana CLI)
npm run typecheck
npm run build            # build client → apps/web/dist (server tự phục vụ luôn khi deploy 1 service)
```

## Biến môi trường server (`.env`, xem `.env.example`)

| Biến | Ý nghĩa |
|---|---|
| `PROFILE` | `vn_demo` hoặc `hackathon_full`. Bỏ trống: header `CF-IPCountry: VN` → `vn_demo`, còn lại → `hackathon_full` |
| `SOLANA_RPC`, `SOLANA_CLUSTER` | RPC (mặc định devnet; server từ chối mọi URL mainnet) |
| `BB_VOTE_PROGRAM_ID` | Program ID của bb_vote. Không có → vote trả phí dùng chế độ dự phòng "chuyển SOL + memo" |
| `SERVER_KEYPAIR` | Ví server (đường dẫn .json): authority của VoteRound, trả phí mint NFT |
| `TREASURY_PUBKEY` | Ví kho bạc nhận phí vote/skin |
| `PUBLIC_URL` | URL công khai của server (metadata NFT trỏ về `/meta/...`) |
| `AUTH_SECRET` | Ký token đăng nhập ví (SIWS) |
| `DEMO_FAST=1` | Dồn timeline cho demo: lõi ở 5s/25s/45s, Sự kiện ở 12s/35s/55s |
| `DEBUG_AUGS` | Bật sẵn lõi từ đầu trận để test, vd `M04,M13,S10` |
| `MATCH_SECONDS` | Rút ngắn trận (vd `90`) |
| `NET_LAG_MS` | Giả lập ping (vd `150`) |
| `NET_JSON=1` | Gửi snapshot JSON thay vì nhị phân (debug) |
| `ALLOW_PLAYER_PAID_VOTE=1` | Chỉ khi demo một mình: bình thường người đang chơi **không** được trả phí vote |

Client: `VITE_SOLANA_RPC=http://127.0.0.1:8899` khi test web với validator local.

## Cấu trúc

```
packages/shared/src/       "hợp đồng" chung client–server — sửa cân bằng ở đây
  constants.ts             thông số luật & physics (mục 6.3, 14)
  animals.ts               8 thú, tổng chỉ số = 30 (có assert)
  augments.ts              30 lõi (Bạc 12 · Vàng 10 · Kim cương 8) + StatStack
  events.ts · map.ts       6 Sự kiện Hỗn loạn · 2 map đối xứng 90° (có nav graph cho bot)
  skins.ts · profiles.ts   4 skin (chỉ màu) · vn_demo / hackathon_full
  protocol.ts · codec.ts   message + snapshot nhị phân
  sim.ts                   công thức di chuyển dùng chung server/client
  bbvote.ts                client TS cho program bb_vote
apps/server/src/
  match.ts                 vòng lặp 60Hz: Rapier, đấm/tóm/ném/lặn, xu–két–cướp, lõi, sự kiện, snapshot 20Hz
  bots.ts                  AI bot + tìm đường BFS
  index.ts                 HTTP + WebSocket, chọn profile, chặn 403, metadata NFT, log audit
  chain.ts · nft.ts        VoteRound on-chain · mint Metaplex Core
  siws.ts · solana.ts      đăng nhập ví · xác minh giao dịch thanh toán
apps/web/src/
  scene.ts · vfx.ts        Three.js toon, ragdoll hình ảnh, particle, camera
  predict.ts · net.ts      client prediction · WebSocket + giải mã nhị phân
  main.ts · input.ts       menu/lobby/HUD/shop · bàn phím/chuột/cảm ứng
  audio.ts · models.ts     âm thanh tổng hợp · nạp model glTF tùy chọn (public/models)
  wallet.ts                Phantom/Solflare/Backpack: SIWS, cast_vote, thanh toán
programs/bb_vote/          Anchor: vote quadratic, trần 10 phiếu/ví, finalize, rút phí
scripts/                   deploy-devnet · test-localnet · sync-program-id · fetch-mpl-core
```

## Trạng thái

| Hạng mục | Trạng thái |
|---|---|
| Gameplay đầy đủ mục 6 (cướp két, choáng, ring-out, sudden death) | ✅ có test |
| 8/15 thú · 30/30 lõi · 2/6 map · 6 sự kiện | ✅ có test (thêm thú/map chỉ cần thêm data) |
| Server-authoritative 60Hz, snapshot nhị phân 20Hz (~45 kbps/người), client prediction | ✅ có test |
| Âm thanh, particle, ragdoll hình ảnh, model glTF tùy chọn | ✅ (model thật: bạn chọn pack, xem `apps/web/public/models/README.md`) |
| bb_vote on-chain, skin NFT, huy hiệu soulbound, SIWS | ✅ test trên localnet + E2E trình duyệt với ví giả lập · ⏳ **cần bạn chạy trên devnet** (TESTING.md) |
| Feature profile VN / Hackathon + chặn 403 + log audit | ✅ |
| PWA cơ bản (manifest, service worker, cảm ứng) | ✅ · ⏳ cần thử trên điện thoại thật |
| Active ragdoll vật lý nhiều khớp, matchmaking toàn cầu, tài khoản/DB, Season Pass, audit | ❌ ngoài phạm vi MVP |

## Chia việc cho 2 người

- **Gameplay:** `match.ts`, `bots.ts`, `scene.ts`, `input.ts`, `packages/shared` (cân bằng).
- **Web3 + UI:** `programs/`, `chain.ts`, `nft.ts`, `wallet.ts`, phần UI trong `main.ts`, deploy, demo.
- `packages/shared/src/protocol.ts` là file chung: sửa thì báo nhau trước.

> ⚠️ Chỉ devnet. Không phát hành token, không nhận SOL/USDC thật từ người dùng VN (mục 18A kế hoạch).
