# 🐾 BANDIT BEASTS — Kế hoạch phát triển chi tiết

> **Tên tạm:** Bandit Beasts (đổi tùy ý)
> **Thể loại:** Party brawler vật lý (ragdoll) + cướp tiền nhiều đội + hệ thống Lõi kiểu ARAM Hỗn Loạn
> **Nền tảng:** Web (desktop) → Mobile qua PWA
> **Blockchain:** Solana (đăng nhập bằng ví, NFT skin/phần thưởng, vote sự kiện không pay-to-win)
> **Kiến trúc mạng:** Server-Authoritative Physics
> **Tài liệu:** v1.0 — 19/11/2026

---

## Mục lục

1. [Tầm nhìn & trụ cột thiết kế](#1-tầm-nhìn--trụ-cột-thiết-kế)
2. [Bước 1 — Lựa chọn phương án công nghệ](#2-bước-1--lựa-chọn-phương-án-công-nghệ)
3. [Bước 2 — Bộ công cụ (toolchain)](#3-bước-2--bộ-công-cụ-toolchain)
4. [Kiến trúc hệ thống tổng thể](#4-kiến-trúc-hệ-thống-tổng-thể)
5. [Server-Authoritative Physics & Ragdoll qua mạng](#5-server-authoritative-physics--ragdoll-qua-mạng)
6. [Game design: chế độ, luật, vòng trận](#6-game-design-chế-độ-luật-vòng-trận)
7. [15 Animal — chỉ số & nội tại](#7-15-animal--chỉ-số--nội-tại)
8. [6 Bản đồ](#8-6-bản-đồ)
9. [Hệ thống Lõi (30 lõi, 3 bậc, 3 giai đoạn, vote)](#9-hệ-thống-lõi-30-lõi-3-bậc-3-giai-đoạn-vote)
10. [Tích hợp Solana (không pay-to-win)](#10-tích-hợp-solana-không-pay-to-win)
11. [Kinh tế & mô hình kiếm tiền](#11-kinh-tế--mô-hình-kiếm-tiền)
12. [Tài khoản & liên kết ví](#12-tài-khoản--liên-kết-ví)
13. [Pipeline 3D & render/shader](#13-pipeline-3d--rendershader)
14. [Bảng thông số kỹ thuật (budget)](#14-bảng-thông-số-kỹ-thuật-budget)
15. [Bước 3 — Workflow build & lộ trình](#15-bước-3--workflow-build--lộ-trình)
16. [Kiểm thử, vận hành, chống gian lận](#16-kiểm-thử-vận-hành-chống-gian-lận)
17. [Bước cuối — Kế hoạch port lên mobile bằng PWA](#17-bước-cuối--kế-hoạch-port-lên-mobile-bằng-pwa)
18. [Rủi ro & pháp lý](#18-rủi-ro--pháp-lý)
    - [18A. Khung pháp lý Việt Nam & 2 chế độ demo (VN hạn chế / Hackathon full)](#18a-khung-pháp-lý-việt-nam--2-chế-độ-demo)
19. [Phụ lục: checklist](#19-phụ-lục-checklist)

---

## 1. Tầm nhìn & trụ cột thiết kế

**Một câu:** 4 đội thú vật ragdoll lao vào bản đồ hỗn loạn, gom tiền, cướp két đối thủ, và cả lobby cùng vote những "Lõi" làm thay đổi luật chơi giữa trận.

| Trụ cột | Ý nghĩa | Hệ quả kỹ thuật |
|---|---|---|
| **Hỗn loạn vui nhộn** | Ragdoll, ném, vật nhau kiểu Party Animals | Active ragdoll, physics-driven animation |
| **Cướp & phản công** | Kiểu Rubber Bandits: tiền rơi khi bị hạ, đột nhập két đối thủ | Hệ thống tiền vật lý + két + túi tiền |
| **Mỗi trận một khác** | Lõi kiểu ARAM Hỗn Loạn + sự kiện vote | Data-driven modifiers, rule engine |
| **Công bằng tuyệt đối** | Web3 nhưng **không pay-to-win** | Mọi thứ trả phí = cosmetic hoặc đối xứng |
| **Vào chơi trong 10 giây** | Web, không cài đặt, guest login | Bundle nhỏ, streaming asset, PWA |

---

## 2. Bước 1 — Lựa chọn phương án công nghệ

### 2.1 Engine render phía client

| Tiêu chí | **Three.js** | Babylon.js | PlayCanvas | Unity WebGL | Godot Web |
|---|---|---|---|---|---|
| Bundle size | ⭐⭐⭐ nhỏ (~170KB gz core) | ⭐⭐ lớn hơn | ⭐⭐⭐ | ⭐ rất nặng (10–30MB) | ⭐ nặng, wasm lớn |
| WebGPU + fallback WebGL2 | ✅ WebGPURenderer + TSL | ✅ | ✅ | Thử nghiệm | Hạn chế |
| Hệ sinh thái / tuyển dụng | Rất lớn | Lớn | Trung bình | Lớn nhưng web là hạng 2 | Nhỏ |
| Mobile web (iOS Safari) | Tốt | Tốt | Tốt | Kém (RAM, khởi động lâu) | Kém |
| Tích hợp ví Solana (JS) | Native | Native | Native | Qua bridge | Qua bridge |
| Tự do kiến trúc netcode | Toàn quyền | Toàn quyền | Tốt | Bị ràng buộc | Bị ràng buộc |

**✅ Chọn: Three.js (WebGPURenderer, tự fallback WebGL2) + TypeScript + Vite.**
Lý do: nhẹ nhất cho PWA, shader viết bằng TSL chạy được cả WebGPU lẫn WebGL2, tích hợp Solana JS trực tiếp.
*Phương án B:* Babylon.js nếu team muốn nhiều thứ "có sẵn" (inspector, particle editor, physics plugin).

### 2.2 Physics

| Tiêu chí | **Rapier** | Jolt (WASM) | PhysX (Unity) | Ammo/Bullet |
|---|---|---|---|---|
| Chạy native trên server Rust | ✅ `rapier3d` | C++ (bind được) | ❌ | C++ |
| Chạy WASM trên client | ✅ `@dimforge/rapier3d-compat` | ✅ | ❌ | ✅ (cũ) |
| **Cùng 1 thư viện 2 phía** | ✅ → client prediction khớp server | Một phần | ❌ | Một phần |
| Determinism | Tính năng `enhanced-determinism` | Có | Không | Không |
| Joints/motors cho active ragdoll | ✅ | ✅ | ✅ | ✅ |

**✅ Chọn: Rapier** — server dùng `rapier3d` (Rust native, nhanh), client dùng bản WASM cùng phiên bản để predict chuyển động của chính mình.

### 2.3 Game server (authoritative)

| Phương án | Ưu | Nhược | Quyết định |
|---|---|---|---|
| **Rust + Tokio + Rapier + bevy_ecs** | Nhanh, rẻ CPU, không GC, nhiều trận/1 vCPU | Đường cong học cao | ✅ **Chọn** |
| Node.js + Colyseus + Rapier WASM | Nhanh làm prototype, chung TS với client | GC spike, ít trận/CPU | Dùng cho **prototype 2 tuần đầu** nếu team mạnh TS |
| Nakama (Go) | Có sẵn account/matchmaking/leaderboard | Physics nặng phải tự viết module | Có thể dùng cho **meta-backend** |

### 2.4 Transport mạng

- **Baseline: WebSocket (binary)** — chạy mọi trình duyệt, kể cả iOS PWA.
- **Nâng cấp: WebTransport (datagram, không head-of-line blocking)** — bật khi trình duyệt hỗ trợ, tự fallback.
- Serialization: **bit-packing tự viết** (quantize) cho snapshot; `bincode`/`postcard` cho message hiếm.

### 2.5 Meta-backend (tài khoản, shop, matchmaking)

- **TypeScript + Fastify** (hoặc NestJS) — chung ngôn ngữ với client, dễ làm Solana SDK.
- **PostgreSQL** (dữ liệu chính), **Redis** (hàng đợi matchmaking, presence, rate-limit, pub/sub).
- **Orchestration game server:** Agones trên Kubernetes (tự quản) *hoặc* Edgegap (edge hosting theo vùng, ít ops). Khuyến nghị: **Edgegap giai đoạn đầu → Agones khi scale**.

### 2.6 Solana stack

| Mục | Công cụ |
|---|---|
| Smart contract | **Anchor** (Rust) |
| SDK client | `@solana/kit` (web3.js v2) + Wallet Standard / `@solana/wallet-adapter` |
| NFT skin (giao dịch được, royalty) | **Metaplex Core** |
| NFT phần thưởng số lượng lớn (rẻ) | **Compressed NFT – Bubblegum** |
| Huy hiệu không chuyển nhượng | Metaplex Core + plugin Permanent Freeze / Token‑2022 Non‑Transferable |
| Thanh toán | **Solana Pay** (SOL/USDC), giá niêm yết bằng USDC |
| Random kiểm chứng được | Switchboard / ORAO VRF |
| RPC, webhook, indexing | Helius (hoặc Triton) |
| Kho bạc | **Squads** multisig |
| Ví nhúng cho người mới | Privy / Web3Auth / Dynamic (chọn 1) |

> ⚠️ Các thư viện Web3 thay đổi nhanh — chốt phiên bản cụ thể ở tuần 1 của pre-production và ghi vào `TECH_DECISIONS.md`.

---

## 3. Bước 2 — Bộ công cụ (toolchain)

| Nhóm | Công cụ |
|---|---|
| Repo | Monorepo **pnpm + Turborepo** (TS) + **Cargo workspace** (Rust) |
| Client | Vite, TypeScript, Three.js, Rapier WASM, React (UI ngoài canvas) + Zustand, Howler.js / WebAudio |
| Shared | Package `@bb/protocol` (định nghĩa message, sinh code TS + Rust từ schema), `@bb/gamedata` (JSON lõi/animal/map) |
| Server | Rust, Tokio, rapier3d, bevy_ecs, tokio-tungstenite / wtransport |
| 3D | **Blender** (model/rig/anim), Substance Painter hoặc Blender texture paint, **gltf-transform** (nén), **KTX-Software** (`toktx`), Meshoptimizer |
| Level design | Blender + custom glTF extras (đánh dấu spawn, két, collider) → exporter → JSON map |
| Shader | Three.js **TSL** (Node materials), test bằng sandbox riêng |
| VFX | three.quarks hoặc particle system tự viết GPU-instanced |
| Blockchain | Anchor CLI, Solana CLI, solana-test-validator, Metaplex Umi, Bankrun (test) |
| CI/CD | GitHub Actions, Docker, Terraform, Edgegap/Agones |
| Quan sát | Sentry (client+server), Prometheus + Grafana, Loki, OpenTelemetry |
| Test | Vitest, Playwright (E2E + kiểm tra PWA), headless bot clients (Rust) cho load test |
| Quản lý | Linear/Jira, Notion/Docs cho GDD, Figma cho UI |
| Balancing | Google Sheets/Notebook phân tích telemetry, file `gamedata` hot-reload |

---

## 4. Kiến trúc hệ thống tổng thể

```mermaid
flowchart LR
  subgraph Client["Client (Browser / PWA)"]
    R[Three.js Renderer\nWebGPU→WebGL2]
    P[Rapier WASM\nprediction]
    UI[React UI\nShop/Lobby/Vote]
    W[Wallet Adapter\n+ Embedded wallet]
  end

  subgraph Meta["Meta Backend (TS/Fastify)"]
    AUTH[Auth + SIWS]
    MM[Matchmaker\nRedis queues]
    SHOP[Shop / Inventory]
    VOTE[Event Vote Service]
    DB[(PostgreSQL)]
    RD[(Redis)]
  end

  subgraph GS["Game Servers (Rust) — Edgegap/Agones"]
    G1[Match instance\nRapier 60Hz]
    G2[Match instance]
  end

  subgraph SOL["Solana"]
    PRG[Anchor Programs\nvote / shop / rewards]
    NFT[Metaplex Core + cNFT]
    VRF[VRF]
  end

  UI --> AUTH
  UI --> MM
  MM -->|allocate| G1
  R <-->|WS / WebTransport\ninput ↑ snapshot ↓| G1
  W --> PRG
  SHOP --> NFT
  VOTE --> PRG
  PRG -->|webhook Helius| VOTE
  VOTE -->|kết quả event| G1
  G1 -->|match result ký| Meta
  Meta --> DB
  Meta --> RD
  PRG --> VRF
```

**Nguyên tắc vàng:**
1. **Không có gì realtime nằm trên chain.** Chain chỉ dùng cho: sở hữu (NFT), thanh toán, vote sự kiện, ghi hash kết quả trận.
2. Game server **không giữ private key ví người chơi** — chỉ có 1 khóa ký kết quả (lưu trong KMS/HSM).
3. Mọi dữ liệu gameplay (lõi, animal, map) là **JSON data-driven**, server load khi khởi động → cân bằng không cần build lại.

---

## 5. Server-Authoritative Physics & Ragdoll qua mạng

### 5.1 Vòng lặp

| Thông số | Giá trị |
|---|---|
| Tick physics server | **60 Hz** (16.67 ms) |
| Gửi snapshot | **20 Hz** (squad 16 người) / **30 Hz** (solo, duo) |
| Gửi input client → server | 60 Hz, gộp 2–3 input/packet kèm redundancy (3 input gần nhất) |
| Interpolation delay client | 100 ms (2 snapshot @20Hz) — tự điều chỉnh theo jitter |
| Lag compensation (đấm/tóm) | Rewind tối đa 200 ms |
| Ping mục tiêu | < 80 ms (chơi tốt), < 150 ms (chấp nhận) |

### 5.2 Mô hình nhân vật — Active Ragdoll

Mỗi animal = **11 rigid body** nối joint có motor (giống Party Animals):
`pelvis, chest, head, upperArm L/R, foreArm L/R, thigh L/R, shin L/R`

- **Animation lái physics:** một skeleton "đích" chạy animation (đi, chạy, đấm, tóm). Joint motor cố kéo ragdoll theo pose đích với lực = `muscleStrength`.
- **Bị đấm/choáng (daze):** giảm `muscleStrength` → 0 trong N giây → ragdoll mềm hoàn toàn.
- **Thăng bằng:** lực PD giữ pelvis+chest thẳng đứng; mất thăng bằng khi stamina = 0.

### 5.3 Đồng bộ ragdoll tiết kiệm băng thông

Không gửi đủ 11 body. Chiến lược **"key bones + local reconstruction"**:

| Gửi lên mạng | Cách tái tạo trên client |
|---|---|
| Pelvis (pos + rot đầy đủ) | Interpolate |
| Chest, Head, 2 tay (rot, pos tương đối) | Interpolate |
| State flags (grabbing, dazed, carrying, emote) | Áp trực tiếp |
| Tay/chân còn lại | **Client tự chạy ragdoll cục bộ** nối vào key bones (chỉ để nhìn, không ảnh hưởng gameplay) |

**Quantization:**
- Position: 16 bit/trục trong biên map (map 128m → độ chính xác ~2mm)
- Rotation: quaternion "smallest-three", 9–10 bit/thành phần ≈ 29–32 bit
- Velocity: chỉ gửi pelvis, 10 bit/trục
- **Delta compression** so với snapshot client đã ACK; **interest management** (xa > 60m giảm còn 5Hz).

**Ước tính băng thông (squad 16 người @20Hz):**
`16 × (~10 B pelvis + 4 × ~6 B bones + 2 B flags) ≈ 580 B` + vật thể động (túi tiền, thùng, bẫy) ≈ 250 B → **~830 B/snapshot → ~17 KB/s ≈ 135 kbps xuống**. Sau delta compression thực tế ~70–100 kbps. Lên: ~10 kbps.

### 5.4 Client prediction & reconciliation

- **Chỉ predict nhân vật của mình** (pelvis + locomotion) bằng Rapier WASM cùng tham số với server.
- Khi snapshot về: so sánh với lịch sử dự đoán → nếu lệch > 5cm thì **rewind & replay** input; lệch nhỏ thì **smooth correction** trong 100ms.
- Tương tác va chạm giữa người chơi (đấm, tóm, ném) **luôn do server quyết** — client chỉ phát hiệu ứng "dự đoán" (âm thanh, particle) rồi xác nhận.

### 5.5 Hiệu năng server (mục tiêu)

| Chỉ số | Mục tiêu |
|---|---|
| Thời gian 1 tick (16 người, ~400 body động) | ≤ 4 ms |
| Trận / 1 vCPU | 3–4 trận squad, 6–8 trận solo |
| RAM / trận | ≤ 150 MB |
| Khởi tạo trận | ≤ 2 s |

---

## 6. Game design: chế độ, luật, vòng trận

### 6.1 Chế độ — luôn 4 đội

| Chế độ | Cấu hình | Tổng người | Mốc thắng | Thời gian tối đa |
|---|---|---|---|---|
| **Solo** | 4 × 1 | 4 | 600 xu | 8 phút |
| **Duo** | 4 × 2 | 8 | 1.000 xu | 10 phút |
| **Squad** | 4 × 4 | 16 | 1.500 xu | 12 phút |

Hết giờ → đội nhiều xu nhất trong két thắng. Hòa → **Sudden Death 60s**: két mở hoàn toàn, mọi lần cướp ×2.

### 6.2 Vào trận
- **Mã mời (private lobby):** mã 6 ký tự, host chọn chế độ/map/bật tắt sự kiện vote; có thể điền bot.
- **Tìm toàn cầu:** matchmaking theo vùng (ping), MMR ẩn, ghép party nhỏ vào đội.
- **Backfill:** người thoát → bot thay trong 10s; người cũ có 60s để reconnect.

### 6.3 Vòng lặp lõi (Rubber Bandits × chiếm cờ)

```
Nhặt xu rơi trên map ─┐
Phá máy ATM/thùng ────┼─► Mang túi tiền (chậm dần theo số xu)
Hạ đối thủ đang mang ─┘          │
                                 ▼
                    Gửi vào KÉT đội mình = ĐIỂM
                                 │
         Đối thủ đột nhập két ◄──┘  (giữ tương tác 3s, lấy tối đa 15% két/lần)
```

**Thông số chính:**

| Thông số | Giá trị |
|---|---|
| Xu tối đa mang theo | 150 (mặc định, đổi theo animal/lõi) |
| Giảm tốc khi mang | −1% tốc độ / 5 xu, tối đa −30% |
| Bị hạ (daze) khi đang mang | Rơi **60%** xu đang mang ra đất |
| Bị đẩy rơi khỏi map | Rơi **100%** xu, respawn sau 5s |
| Đột nhập két | Giữ 3s, lấy **15% két** (tối đa 120 xu/lần), két "nứt" cooldown 20s |
| Cảnh báo | Toàn đội chủ két nhận cảnh báo + đánh dấu kẻ trộm 5s |
| Nguồn xu trung lập | Spawn theo đợt mỗi 30s tại điểm ngẫu nhiên đối xứng 4 đội |
| Catch-up | Đội cuối bảng: két đột nhập nhanh hơn 20% (không buff chiến đấu) |
| Respawn | 4s + 0.5s mỗi lần chết liên tiếp, tối đa 8s |

**Điều khiển (desktop):** WASD di chuyển · Space nhảy · Shift chạy · Chuột trái/phải đấm/tóm tay trái/phải · Ctrl lặn (dive) · E tương tác két · Q ném · F emote.

### 6.4 Timeline 1 trận Duo (10 phút)

| Thời điểm | Sự kiện |
|---|---|
| −0:45 | Pick animal (30s) + chọn skin |
| −0:15 | **Lõi giai đoạn 1** (vote 15s, trong lúc đếm ngược) |
| 0:00 | Bắt đầu |
| 2:00 | **Sự kiện Hỗn loạn #1** (vote cộng đồng) |
| 3:00 | **Lõi giai đoạn 2** (vote 15s, trận không dừng, HUD góc màn hình) |
| 5:00 | Sự kiện Hỗn loạn #2 |
| 6:00 | **Lõi giai đoạn 3** |
| 8:00 | Sự kiện Hỗn loạn #3 |
| 10:00 | Kết thúc / Sudden Death |

---

## 7. 15 Animal — chỉ số & nội tại

**Nguyên tắc cân bằng:** tổng 5 chỉ số luôn = **30** (thang 1–10). Không animal nào mua bằng tiền thật mạnh hơn: **cả 15 con mở khóa miễn phí** (mở dần bằng chơi, hoặc toàn bộ ngay từ đầu — khuyến nghị: 8 con mặc định, 7 con mở bằng XP trong ~10 giờ chơi).

**Công thức quy đổi:**
- Khối lượng (kg) = 30 + 10 × Mass
- Tốc độ chạy (m/s) = 4.0 + 0.35 × Speed
- Lực nhảy (N·s) = 220 + 25 × Jump
- Lực tóm (N) = 600 + 90 × Grip
- Stamina = 60 + 8 × Stamina

| # | Animal | Vai trò | Mass | Speed | Jump | Grip | Stamina | Nội tại (passive) |
|---|---|---|---|---|---|---|---|---|
| 1 | Gấu | Tank | 9 | 4 | 4 | 7 | 6 | Gầm: đấm lực mạnh hơn 10% khi đứng yên |
| 2 | Hà mã | Tank | 10 | 3 | 3 | 6 | 8 | Không bị đẩy lùi khi đang mang tiền dưới 50 xu |
| 3 | Gấu trúc | Tank/Hỗ trợ | 8 | 4 | 4 | 6 | 8 | Ăn tre (hồi stamina nhanh 25% khi ngồi) |
| 4 | Heo | Bruiser | 7 | 5 | 5 | 5 | 8 | Lăn tròn: dive xa hơn 30% |
| 5 | Cá sấu | Grappler | 7 | 5 | 3 | 9 | 6 | Ngàm: đối thủ bị tóm tốn stamina 2× khi giãy |
| 6 | Dê | Bruiser | 6 | 6 | 7 | 6 | 5 | Húc đầu: dive gây daze ngắn 0.8s |
| 7 | Chó Shiba | Cân bằng | 6 | 6 | 6 | 6 | 6 | Đánh hơi: thấy túi tiền rơi trong 25m |
| 8 | Khỉ | Grappler | 4 | 7 | 7 | 8 | 4 | Leo trèo tường thẳng 2s |
| 9 | Rái cá | Trộm | 4 | 8 | 5 | 7 | 6 | Bơi nhanh 2×, không mất xu khi rơi xuống nước |
| 10 | Mèo | Trộm | 3 | 8 | 8 | 6 | 5 | Đột nhập két nhanh hơn 20% |
| 11 | Cáo | Trộm | 4 | 9 | 6 | 5 | 6 | Mang tiền không phát tiếng động / không hiện minimap |
| 12 | Thỏ | Runner | 3 | 8 | 10 | 4 | 5 | Nhảy đôi |
| 13 | Gà | Runner | 2 | 7 | 9 | 4 | 8 | Lượn (glide) khi giữ Space trên không |
| 14 | Vịt | Hỗ trợ | 4 | 6 | 6 | 5 | 9 | Quạc: đồng đội trong 8m hồi daze nhanh 30% |
| 15 | Chim cánh cụt | Runner | 5 | 7 | 3 | 6 | 9 | Trượt bụng: tốc độ ×1.6 trên băng/nước/dốc |

**Rig dùng chung:** cả 15 con dùng **1 skeleton chuẩn "bean body" 22 xương** (11 xương vật lý + xương phụ tai/đuôi/tai chạy spring bone thuần hình ảnh). Collider khác nhau theo tỉ lệ (scale từng capsule) → 1 bộ animation dùng cho tất cả, skin chỉ đổi mesh/texture.

---

## 8. 6 Bản đồ

Mọi map **đối xứng xoay 90°** cho 4 két ở 4 hướng → công bằng tuyệt đối.

| # | Bản đồ | Kích thước | Đặc trưng | Hazard cố định | Thời tiết/sự kiện phù hợp |
|---|---|---|---|---|---|
| 1 | **Cảng Cá Hoàng Hôn** | 96×96 m | Cầu tàu, cần cẩu xoay, container | Rơi xuống biển = ring-out | Bão, sương mù, sóng thần nhẹ |
| 2 | **Nhà Máy Kẹo** | 80×80 m, 3 tầng | Băng chuyền, máy dập, ống trượt | Máy dập theo nhịp | Mưa kẹo (xu), sàn dính |
| 3 | **Tàu Hỏa Sa Mạc** | 120×64 m | 4 toa tàu chạy vòng, ga trung tâm | Rơi khỏi tàu, hầm tối | Bão cát, nắng gắt (stamina) |
| 4 | **Ngân Hàng Trên Mây** | 100×100 m | Đảo bay, cầu dây, ngân hàng trung tâm | Gió đẩy, rơi xuống trời | Lốc, sét, trọng lực thấp |
| 5 | **Lâu Đài Băng** | 88×88 m | Sàn băng trơn, tháp, cầu treo | Băng nứt sụp theo chu kỳ | Bão tuyết, đóng băng |
| 6 | **Rừng Núi Lửa** | 110×110 m | Dây leo, đền cổ, sông dung nham | Dung nham (ring-out) | Mưa thiên thạch, động đất |

**Cấu trúc file map (JSON xuất từ Blender):**
```json
{
  "id": "harbor_sunset",
  "bounds": [-48, -10, -48, 48, 40, 48],
  "teamVaults": [{"team":0,"pos":[-36,0,-36]}, "..."],
  "spawns": {"0": [[...]], "1": [[...]]},
  "coinSpawnPoints": [[...]],
  "hazards": [{"type":"crane","period":12,"phase":0}],
  "allowedEvents": ["storm","fog","tsunami_lite","airdrop"],
  "colliders": "harbor_sunset.col.bin",
  "visual": "harbor_sunset.glb",
  "lighting": {"sunDir":[0.4,0.8,0.3], "hdri":"sunset_2k.ktx2"}
}
```

---

## 9. Hệ thống Lõi (30 lõi, 3 bậc, 3 giai đoạn, vote)

### 9.1 Luật vote (đề xuất)

Mỗi giai đoạn hiện **5 thẻ lõi cùng bậc**, **giống nhau cho cả 4 đội**. 5 thẻ luôn gồm **3 thẻ Bản thân (S)** + **2 thẻ Môi trường (M)**.

Mỗi người chơi có **2 phiếu**:
- **1 phiếu S → quyết định trong nội bộ đội.** Thẻ S nhiều phiếu nhất của đội được áp cho cả đội đó. (Các đội có thể chọn khác nhau từ cùng bộ 3 thẻ → chiến thuật, đối xứng về lựa chọn.)
- **1 phiếu M → quyết định toàn lobby.** Thẻ M nhiều phiếu nhất được áp lên bản đồ cho mọi người.

Hòa phiếu: ưu tiên ý của **đội đang có điểm thấp nhất** (catch-up mềm), rồi mới random. Không vote → hệ thống chọn ngẫu nhiên giữa các thẻ hòa.

### 9.2 Bậc lõi theo giai đoạn

| Giai đoạn | Bạc | Vàng | Kim cương |
|---|---|---|---|
| 1 (đầu trận) | 70% | 30% | 0% |
| 2 (phút 3) | 25% | 60% | 15% |
| 3 (phút 6) | 0% | 45% | 55% |

Bậc được **roll 1 lần cho cả lobby** (bằng seed của trận, server-side; tùy chọn ghi seed lên chain để kiểm chứng).
Lõi đã ra ở giai đoạn trước không xuất hiện lại. Lõi S cộng dồn với nhau tối đa 3 (mỗi giai đoạn 1).

### 9.3 Danh sách 30 lõi

**🥈 BẠC (12)**

| ID | Tên | Loại | Hiệu ứng | Thông số |
|---|---|---|---|---|
| S01 | Chân Lò Xo | S | Nhảy cao hơn | Jump +25% |
| S02 | Nắm Đấm Sắt | S | Đấm đẩy lùi mạnh hơn | Knockback +15% |
| S03 | Phổi Thép | S | Stamina tối đa cao hơn | Stamina +20% |
| S04 | Túi Rộng | S | Mang nhiều xu hơn | Sức chứa +40 xu |
| S05 | Đứng Dậy Nhanh | S | Hồi từ daze nhanh | Thời gian daze −30% |
| S06 | Lướt Gió | S | Dive xa hơn | Dive +30% |
| S07 | Giác Quan Thú | S | Thấy kẻ địch mang tiền xuyên tường | Bán kính 15 m |
| M01 | Sương Mù Nhẹ | M | Giảm tầm nhìn, tắt minimap | 45s mỗi 90s |
| M02 | Mưa Xu | M | Xu trung lập spawn nhiều hơn | +30% |
| M03 | Sàn Trơn | M | Vài khu vực ma sát thấp | Friction ×0.7 |
| M04 | Bóng Bay Hỗn Loạn | M | Bóng bay trôi, tóm vào sẽ bay lên | 6 bóng / 30s |
| M05 | Thùng Gỗ Rơi | M | Thùng chứa vũ khí đùa (gậy, cá, chảo) | 4 thùng / 40s, vị trí đối xứng |

**🥇 VÀNG (10)**

| ID | Tên | Loại | Hiệu ứng | Thông số |
|---|---|---|---|---|
| S08 | Ôm Chặt | S | Tóm chắc, ném xa | Grip +40%, ném +25% |
| S09 | Khóa Két | S | Két đội mình khó phá | Thời gian đột nhập +50% |
| S10 | Bóng Đêm | S | Tàng hình sau khi cướp két | 3 s, bị lộ nếu đấm |
| S11 | Hồi Sinh Nhanh | S | Respawn nhanh | −40% |
| S12 | Đàn Trâu | S | Buff khi đứng gần đồng đội | ≥2 người trong 6 m: tốc +15% |
| S13 | Nam Châm Xu | S | Tự hút xu rơi | Bán kính 4 m |
| M06 | Gió Lốc | M | Cơn gió đẩy theo hướng ngẫu nhiên | Mỗi 25s, lực 600 N, 4s |
| M07 | Trọng Lực Thấp | M | Cả map nhẹ đi | g × 0.6 |
| M08 | Cầu Sập | M | Cầu/sàn yếu sụp theo chu kỳ | Mỗi 40s |
| M09 | Sét Đánh Kẻ Giàu | M | Sét đánh người mang >100 xu | Báo trước 1.5s, daze 2s |

**💎 KIM CƯƠNG (8)**

| ID | Tên | Loại | Hiệu ứng | Thông số / Counterplay |
|---|---|---|---|---|
| S14 | Khổng Lồ | S | To ra, nặng gấp đôi | Scale ×1.4, mass ×2, tốc −15% · *Counter:* hitbox lớn, dễ bị tóm |
| S15 | Vua Cướp Biển | S | Cướp két lời gấp đôi | Lấy 30% két, nhưng mang tiền chậm thêm −20% |
| S16 | Khiên Bất Khuất | S | Lần daze đầu mỗi mạng bị chặn | 1 lần/mạng · *Counter:* ring-out vẫn chết |
| S17 | Phân Thân | S | Tạo bản sao giả chạy về két | Hồi chiêu 30s, bản sao 6s |
| M10 | Đảo Ngược Trọng Lực | M | Trọng lực đảo ngược | 8s mỗi 60s, báo trước 3s |
| M11 | Núi Lửa Thức Giấc | M | Dung nham dâng, thu hẹp map | Mức nước dâng 3 bậc |
| M12 | Ngân Hàng Trung Ương | M | Két trung tâm xuất hiện, đứng giữ để nhận xu | 5 xu/s cho đội đang chiếm |
| M13 | Lốc Xoáy Kép | M | 2 cơn lốc đi lang thang hút người | Tốc 3 m/s, hất tung |

> Ghi chú cân bằng: S‑lõi Kim cương phải có **nhược điểm rõ ràng**. Thu telemetry win-rate theo lõi; lõi nào lệch > ±4% so với trung bình sau 5.000 trận thì chỉnh.

### 9.4 Định dạng data lõi (rule engine)

```json
{
  "id": "S15",
  "name": "Vua Cướp Biển",
  "tier": "diamond",
  "scope": "team",
  "modifiers": [
    {"stat": "vaultStealPct", "op": "set", "value": 0.30},
    {"stat": "carrySpeedPenaltyMul", "op": "mul", "value": 1.2}
  ],
  "vfx": "aug_pirate_king",
  "icon": "aug_s15.ktx2",
  "tags": ["thief", "economy"]
}
```
Server áp modifier qua hệ thống **StatStack** (base → add → mul → set), client chỉ hiển thị.

---

## 10. Tích hợp Solana (không pay-to-win)

### 10.1 Nguyên tắc chống pay-to-win (bất di bất dịch)

1. **Không bán chỉ số.** Skin, emote, hiệu ứng = thuần cosmetic, hitbox không đổi.
2. **Thứ gì trả tiền mà ảnh hưởng trận phải đối xứng** — tác động lên **cả map/mọi đội như nhau**, chọn từ pool đã cân bằng sẵn.
3. **Người đang chơi trong trận không thể trả tiền để vote sự kiện trong chính trận đó** (chỉ có phiếu miễn phí như mọi người).
4. **Giới hạn ảnh hưởng:** tối đa 1 sự kiện/cửa sổ; trần phiếu trả phí/ví; dùng **quadratic voting** (chi phí phiếu thứ n = n² đơn vị) để cá voi không áp đảo.
5. **Không token đầu cơ** ở giai đoạn đầu. Thanh toán bằng SOL/USDC, giá niêm yết USDC.

### 10.2 Sự kiện Hỗn loạn — vote bằng Solana

**Ai vote?**
- **Người chơi trong trận:** 1 phiếu miễn phí/người/cửa sổ (off-chain, ký bằng session key).
- **Khán giả (spectate/stream)** & người đang chờ queue: phiếu miễn phí 1 lần + có thể mua **"Phiếu Hỗn Loạn"** (on-chain, micro‑fee).

**Pool sự kiện (đều đối xứng):**

| Nhóm | Sự kiện | Tác động |
|---|---|---|
| Thời tiết | Mưa, Bão tuyết, Bão cát, Sương mù, Nắng gắt | Ma sát/tầm nhìn/stamina toàn map |
| Thảm họa | Động đất, Mưa thiên thạch, Sóng thần nhẹ, Mất điện (tối map) | Hazard toàn map, báo trước 3s |
| Thả đồ | Airdrop vũ khí đùa, Mưa xu vàng, Hòm bí ẩn | Rơi tại **4 điểm cách đều 4 két** |
| Luật vui | Đầu to, Đổi màu đội 10s, Ném gấp đôi | Áp cho tất cả |

Mỗi map chỉ cho phép các sự kiện trong `allowedEvents`. Mỗi cửa sổ hiện **3 sự kiện** (random bằng seed trận/VRF).

**Luồng kỹ thuật:**

```mermaid
sequenceDiagram
  participant GS as Game Server
  participant VS as Vote Service
  participant SOL as Anchor Program (vote)
  participant SP as Spectator Wallet
  GS->>VS: open_window(matchId, 3 options, endsAt +20s)
  VS->>SOL: init VoteRound PDA (matchId, window, options hash)
  SP->>SOL: cast_vote(option, qty) + phí (quadratic)
  SOL-->>VS: Helius webhook (vote tx confirmed)
  Note over VS: Gộp phiếu free (off-chain, có chữ ký) + phiếu on-chain
  VS->>SOL: finalize(round) — ghi kết quả + hash phiếu free
  VS->>GS: result(option)
  GS->>GS: Kích hoạt sự kiện cho mọi đội
```

- Cửa sổ vote 20s; Solana xác nhận dưới ~1s nên đủ dư.
- Phí vote chia: **50% quỹ giải thưởng mùa**, 30% kho bạc, 20% chia cho streamer đang phát trận đó (nếu có).
- Nếu chain/RPC lỗi → fallback chỉ dùng phiếu miễn phí (trận không bao giờ bị kẹt vì chain).

### 10.3 Lõi + Solana (cách áp dụng hợp lý)

- **Seed roll lõi** được commit hash lên chain trước trận, reveal sau trận → người chơi kiểm chứng việc random là công bằng.
- **"Lõi Cộng Đồng" mỗi tuần:** holder Season Pass/khán giả vote **lõi nào được thêm vào pool tuần tới** (chọn trong danh sách đã cân bằng). Ảnh hưởng mọi người như nhau → không P2W.
- **Bộ sưu tập thẻ lõi (cosmetic):** khi lõi được áp lần đầu cho bạn, nhận cNFT "thẻ lõi" artwork — thuần sưu tầm, có hiệu ứng card-flip đẹp hơn trong UI vote.

### 10.4 Smart contract (Anchor) — danh sách program

| Program | Chức năng |
|---|---|
| `bb_shop` | Mua skin (SOL/USDC), mint Metaplex Core, chia doanh thu tới Squads |
| `bb_vote` | VoteRound PDA, cast_vote (quadratic), finalize, rút phí |
| `bb_season` | Season pass on-chain, claim phần thưởng theo tier (merkle proof do server ký) |
| `bb_results` | Ghi hash kết quả trận / leaderboard mùa (batch mỗi giờ để rẻ) |
| `bb_tournament` | Quỹ giải tài trợ, trả thưởng theo kết quả được ký |

Audit bắt buộc trước mainnet (OtterSec / Neodyme / Sec3 hoặc tương đương).

---

## 11. Kinh tế & mô hình kiếm tiền

### 11.1 Nguồn thu

| Nguồn | Mô tả | Giá đề xuất (USDC) | P2W? |
|---|---|---|---|
| **Skin animal** | 4 cấp: Thường / Hiếm / Sử thi / Huyền thoại (số lượng giới hạn, NFT Core) | 2 / 5 / 10 / 20–50 | ❌ |
| **Season Pass** | 50 cấp, thưởng skin, emote, khung, cNFT huy hiệu | 8 / mùa (10 tuần) | ❌ |
| **Phiếu Hỗn Loạn** | Vote sự kiện cho khán giả | 0.05–0.5 (quadratic) | ❌ đối xứng |
| **Royalty marketplace** | Skin NFT bán lại trên Magic Eden/Tensor | 5% royalty (Core enforce) | ❌ |
| **Giải đấu tài trợ** | Nhà tài trợ góp quỹ, người chơi tham gia **miễn phí** | Phí tài trợ | ❌ |
| **Creator/streamer program** | Skin co-branded, chia doanh thu | 70/30 | ❌ |
| **Thanh toán thẻ** | Mua skin bằng thẻ (Stripe/onramp), mint sau nếu muốn | Như trên | ❌ |

> 🚫 Không làm: bán hòm ngẫu nhiên trả tiền (loot box) và **cá cược phí vào cửa ăn thưởng** — rủi ro pháp lý cờ bạc cao ở nhiều nước.

### 11.2 Phần thưởng NFT

| Loại | Chuẩn | Chuyển nhượng | Cách nhận |
|---|---|---|---|
| Huy hiệu rank mùa (Đồng→Huyền thoại) | cNFT + freeze | ❌ (soulbound) | Hết mùa |
| Cúp giải đấu | Metaplex Core | ❌ | Top giải |
| Skin thưởng mùa | Metaplex Core | ✅ sau 30 ngày | Season Pass cấp 50 |
| Thẻ lõi sưu tầm | cNFT | ✅ | Lần đầu được áp lõi |
| "Khoảnh khắc" (highlight replay) | cNFT, metadata trỏ replay | ✅ | Tự mint với phí nhỏ |

### 11.3 Phân bổ doanh thu (ví dụ)

```
Doanh thu bán hàng
├── 55% Vận hành & phát triển (Squads multisig – ví Ops)
├── 20% Quỹ giải thưởng mùa / giải đấu cộng đồng
├── 15% Marketing & creator program
└── 10% Dự phòng (audit, pháp lý, sự cố)
```

### 11.4 Chỉ số theo dõi
DAU/MAU, D1/D7/D30 retention, % ví đã liên kết, ARPPU, conversion guest → account → wallet, thời gian vào trận (< 45s), tỉ lệ bỏ trận, win‑rate theo animal/lõi/map.

---

## 12. Tài khoản & liên kết ví

### 12.1 Luồng đăng nhập (giảm ma sát tối đa)

```mermaid
flowchart TD
  A[Mở web] --> B[Chơi ngay - Guest\nUUID trong IndexedDB]
  B --> C{Muốn lưu tiến trình?}
  C -->|Email / Google / Apple / Discord| D[Tạo tài khoản\n+ ví nhúng tự động]
  C -->|Có ví Solana| E[Connect Phantom/Solflare/Backpack\nSign-In With Solana - SIWS]
  D --> F[Có thể liên kết thêm ví ngoài sau]
  E --> F
  F --> G[Tài khoản thống nhất\nuserId ↔ nhiều ví]
```

- **SIWS:** server tạo nonce → ví ký message chuẩn (domain, nonce, thời hạn) → server verify chữ ký ed25519 → JWT (access 15 phút, refresh 30 ngày, httpOnly cookie).
- **Session key cho trong game:** không bắt ký ví khi vote/khi chơi; dùng khóa phiên do server cấp. Chỉ ký ví khi **chuyển tiền/mua hàng**.
- **Liên kết nhiều ví:** bảng `wallet_links(user_id, pubkey, verified_at)`; inventory = NFT trên mọi ví đã liên kết + đồ off-chain.
- **Guest → account:** merge dữ liệu guest khi đăng ký.

### 12.2 Mô hình dữ liệu (rút gọn)

```sql
users(id, display_name, created_at, mmr_solo, mmr_duo, mmr_squad, region)
auth_identities(user_id, provider, provider_uid)
wallet_links(user_id, pubkey, is_embedded, verified_at)
inventory_offchain(user_id, item_id, source, acquired_at)
nft_cache(mint, owner_pubkey, item_id, updated_at)      -- đồng bộ qua Helius webhook
matches(id, mode, map_id, seed_commit, started_at, ended_at, result_hash, onchain_sig)
match_players(match_id, user_id, team, animal_id, skin_id, coins_banked, steals, kos)
augment_votes(match_id, phase, user_id, card_id, scope)
purchases(id, user_id, item_id, price_usdc, tx_sig, status)
```

---

## 13. Pipeline 3D & render/shader

### 13.1 Phong cách
**Stylized toon-PBR** (màu bão hòa, rim light, viền nhẹ) — đẹp trên mobile, rẻ hơn photoreal, hợp tinh thần party game.

### 13.2 Pipeline asset

```
Blender (model + rig chuẩn 22 xương + anim)
   │  export glTF 2.0 (.glb), apply transforms, +Y up
   ▼
gltf-transform CLI (CI tự chạy)
   ├─ dedup, prune, weld
   ├─ simplify → LOD1 (50%), LOD2 (20%)
   ├─ meshopt compression (EXT_meshopt_compression)
   ├─ textures → KTX2: UASTC (normal, hero) / ETC1S (albedo, môi trường)
   └─ resize theo budget (2048 desktop / 1024 mobile)
   ▼
Asset manifest (hash + kích thước) → CDN (Cloudflare R2/CloudFront)
   ▼
Client load theo ưu tiên: UI → map collider → map visual LOD2 → nhân vật → LOD cao
```

**Kiểm định tự động (CI):** quá tri budget, texture > giới hạn, thiếu LOD, sai tên xương → fail build.

### 13.3 Shader & hậu kỳ (viết bằng TSL — chạy WebGPU & WebGL2)

| Hiệu ứng | Kỹ thuật | Desktop High | Mobile |
|---|---|---|---|
| Toon lighting | Ramp 3 bậc + specular stylized | ✅ | ✅ |
| Rim light | Fresnel theo màu đội | ✅ | ✅ |
| Viền nhân vật | Inverted hull (mesh nở theo normal) | ✅ | ✅ (chỉ LOD0) |
| **Lông thú** | Shell texturing 8–16 lớp | 16 lớp | 0–4 lớp hoặc tắt |
| Bóng | Cascaded shadow map 2 tầng | 2048² | 1 tầng 1024² hoặc blob shadow |
| SSAO | GTAO nửa độ phân giải | ✅ | ❌ (baked AO) |
| Bloom | Mip-chain bloom | ✅ | ✅ nhẹ |
| Color grading | LUT 3D theo map/thời tiết | ✅ | ✅ |
| Nước | Normal map cuộn + depth fade + foam | ✅ | Bản đơn giản |
| Cây cỏ gió | Vertex shader sin + noise | ✅ | ✅ |
| Thời tiết | GPU particles (mưa/tuyết/cát) instanced | 20k hạt | 3k hạt |
| Trúng đòn | Hit-flash + squash/stretch + screen shake nhẹ | ✅ | ✅ |
| Antialias | TAA hoặc SMAA | TAA | FXAA/không |
| Độ phân giải động | Theo frame time | 0.75–1.0 | 0.6–0.85 |

### 13.4 Tối ưu render
- **Instancing** cho xu, thùng, cỏ, đạo cụ; **texture atlas** cho skin (1 material/nhân vật).
- **Baked lighting** (lightmap) cho môi trường tĩnh + 1 đèn mặt trời động.
- **Frustum + distance culling**, occlusion theo vùng (portal đơn giản cho map nhiều tầng).
- Shader **pre-warm** khi loading để tránh giật lần đầu.

---

## 14. Bảng thông số kỹ thuật (budget)

| Hạng mục | Desktop (High) | Desktop (Low) | Mobile PWA |
|---|---|---|---|
| FPS mục tiêu | 60 (hỗ trợ 120/144) | 60 | 30 (cho phép 60 trên máy mạnh) |
| Draw calls / frame | ≤ 400 | ≤ 250 | ≤ 150 |
| Tam giác / frame | ≤ 1.5 M | ≤ 800 K | ≤ 300 K |
| Nhân vật LOD0 | 12K tris | 8K | 4K (LOD1) |
| Nhân vật LOD2 | 1.5K tris | 1.5K | 1K |
| Map visual | ≤ 600K tris | ≤ 400K | ≤ 150K |
| Texture nhân vật | 2048² atlas | 1024² | 512–1024² |
| VRAM | ≤ 1 GB | ≤ 600 MB | ≤ 300 MB |
| RAM tab | ≤ 1.5 GB | ≤ 1 GB | **≤ 600 MB** (iOS dễ bị kill) |
| Tải lần đầu (đến menu) | ≤ 8 MB | ≤ 8 MB | ≤ 5 MB |
| Tải 1 map | ≤ 25 MB | ≤ 15 MB | ≤ 10 MB |
| Thời gian đến menu (4G) | < 3 s | < 3 s | < 5 s |
| Băng thông xuống / trận | 70–135 kbps | — | — |
| Ping chấp nhận | < 150 ms | — | — |

**Thông số physics mặc định:**

| Tham số | Giá trị |
|---|---|
| Gravity | −20 m/s² (cao hơn thực để đỡ "bồng bềnh") |
| Solver iterations | 4 (velocity) / 1 (stabilization) |
| Muscle strength (bình thường) | 1.0 |
| Muscle khi daze | 0.0 trong 2.5s, phục hồi tuyến tính 0.8s |
| Ngưỡng daze | Tổng lực đấm vào đầu > 900 N·s trong 2s, hoặc stamina = 0 |
| Stamina tiêu hao | Chạy 6/s · Tóm giữ 10/s · Giãy thoát 15/lần |
| Lực đấm cơ bản | 450 N·s (đầu ×1.5, thân ×1.0) |
| Ném | Vận tốc ra = 9 m/s × (Grip/6) |

---

## 15. Bước 3 — Workflow build & lộ trình

### 15.1 Đội ngũ tối thiểu (core)

| Vai trò | SL |
|---|---|
| Game designer / producer | 1 |
| Gameplay + netcode engineer (Rust) | 2 |
| Client engineer (Three.js/TS, shader) | 2 |
| Backend + Solana engineer (TS/Anchor) | 1–2 |
| 3D artist (character + rig) | 1–2 |
| 3D artist (environment) / tech artist | 1 |
| Animator | 1 (hoặc thuê ngoài) |
| UI/UX | 1 |
| QA + Community | 1 |

### 15.2 Lộ trình (ước tính ~13–14 tháng đến launch web + PWA)

| Giai đoạn | Thời gian | Mục tiêu đầu ra (gate) |
|---|---|---|
| **0. Pre-production** | Tuần 1–4 | GDD, `TECH_DECISIONS.md`, art bible, chốt phiên bản lib, repo + CI |
| **1. Prototype "Ragdoll Fun"** | Tuần 5–10 | 1 map xám, 2 animal, active ragdoll, đấm/tóm/ném **chạy offline** → test "có vui không?" |
| **2. Netcode slice** | Tuần 11–18 | Server Rust authoritative, 16 bot + 4 người thật, prediction, đo băng thông; ping giả 150ms vẫn chơi được |
| **3. Vertical slice** | Tuần 19–28 | 1 map hoàn thiện đẹp, 4 animal, luật cướp két, 10 lõi, vote lõi, lobby mã mời, guest login, shader toon |
| **4. Alpha** | Tuần 29–40 | 4 map, 10 animal, 30 lõi, matchmaking toàn cầu, account + SIWS + ví nhúng, shop off-chain, telemetry. **Closed alpha** 200–500 người |
| **5. Web3 integration** | Tuần 36–46 (song song) | Programs Anchor trên devnet, NFT skin Core, cNFT huy hiệu, vote sự kiện, Season Pass; **audit** |
| **6. Beta** | Tuần 41–50 | 6 map, 15 animal, cân bằng theo data, load test 5.000 CCU, open beta web, mainnet shop giới hạn |
| **7. Launch Web** | Tuần 51–52 | Season 1, giải đấu tài trợ đầu tiên |
| **8. Port PWA Mobile** | Tuần 45–58 (bắt đầu song song từ beta) | Xem mục 17 |

### 15.3 Workflow hằng ngày

```
Ticket (Linear) → nhánh feature/* → PR
   ├─ CI: lint, typecheck, unit test (Vitest/cargo test)
   ├─ CI: asset validation (gltf budget)
   ├─ CI: build client + server Docker image
   ├─ CI: bot match 2 phút headless (không crash, không desync)
   └─ Preview deploy (URL riêng mỗi PR + game server tạm)
→ Review → merge main → staging (tự động) → playtest nội bộ thứ 3 & thứ 6
→ Release tag → production (canary 10% → 100%)
```

- **Playtest 2 lần/tuần** từ prototype — với game party, "cảm giác vui" quan trọng hơn mọi spec.
- **Game data hot-reload:** designer sửa JSON lõi/animal → staging cập nhật không cần build.
- **Feature flags** cho mọi tính năng Web3 (bật/tắt theo vùng).

### 15.4 Cấu trúc repo

```
bandit-beasts/
├── apps/
│   ├── web/              # client Three.js + React UI + PWA
│   ├── meta-api/         # Fastify: auth, shop, matchmaking, vote
│   └── admin/            # dashboard vận hành, cân bằng
├── crates/
│   ├── game-server/      # Rust authoritative server
│   ├── sim-core/         # luật game + physics dùng chung (có thể build WASM)
│   ├── protocol/         # định nghĩa message, bit-packing
│   └── bot-client/       # bot headless cho test tải
├── programs/             # Anchor: bb_shop, bb_vote, bb_season, bb_results, bb_tournament
├── packages/
│   ├── gamedata/         # JSON: animals, augments, maps, events
│   ├── protocol-ts/      # sinh từ crates/protocol
│   └── ui-kit/
├── assets-src/           # file Blender gốc (Git LFS)
├── tools/                # exporter map, asset pipeline scripts
└── infra/                # Terraform, Helm/Agones, Docker
```

> 💡 **Mẹo lớn:** đặt luật game trong `sim-core` (Rust) và build ra **cả native (server) lẫn WASM (client)** → client predict bằng đúng code server, giảm desync.

---

## 16. Kiểm thử, vận hành, chống gian lận

**Kiểm thử**
- Unit test luật (cướp két, lõi, vote), property test cho bit-packing.
- **Desync test:** chạy 1.000 trận bot, so sánh prediction vs server.
- **Network chaos:** giả lập ping 50–250ms, jitter 30ms, mất gói 5%.
- **Load test:** 5.000 CCU bot trước beta; đo p99 tick time.
- Smart contract: Bankrun/LiteSVM test, fuzz (Trident), audit bên ngoài.

**Chống gian lận**
- Server-authoritative: client chỉ gửi **input** (hướng, nút) → không thể tele/tăng tốc.
- Rate-limit & validate input (biên độ vector, tần suất).
- Không gửi vị trí kẻ địch ngoài tầm cho client (chống wallhack một phần) — trừ khi lõi cho phép.
- Vote: chữ ký session key, chống sybil cho phiếu miễn phí (tài khoản ≥ cấp 5 hoặc đã chơi ≥ 3 trận).
- Kết quả trận ký bằng khóa server trong KMS; phần thưởng on-chain chỉ claim bằng proof được ký.

**Vận hành**
- Dashboard: CCU, thời gian chờ queue theo vùng, tick time, packet loss, crash rate, doanh thu, lỗi giao dịch.
- Vùng server ban đầu: Singapore, Tokyo, Frankfurt, US-East, US-West (+ Việt Nam/HK nếu provider có).
- Runbook sự cố: RPC Solana chậm → tắt vote on-chain (feature flag), game vẫn chạy.

---

## 17. Bước cuối — Kế hoạch port lên mobile bằng PWA

> Mục tiêu: **cùng một codebase web**, cài được lên màn hình chính iOS/Android, chơi toàn màn hình ngang, 30–60 FPS, không qua App Store (tránh phí 15–30% và giới hạn NFT/crypto của store).

### 17.1 Chuẩn bị từ sớm (để port không đau)

Áp dụng **ngay từ giai đoạn Vertical Slice**:
- Mọi asset đã có **LOD + texture 1024/512** (pipeline mục 13.2 sinh sẵn).
- **Quality tiers** (High/Medium/Low/Mobile) tách thành config; tự chọn khi khởi động bằng benchmark 3 giây.
- Input trừu tượng hóa: `InputAction` (Move, Jump, Grab L/R, Punch, Dive, Interact) → map sang bàn phím, gamepad, cảm ứng.
- UI responsive (React), hit-area ≥ 44×44 pt.

### 17.2 PWA kỹ thuật

| Hạng mục | Triển khai |
|---|---|
| `manifest.webmanifest` | `display: "fullscreen"` (fallback `standalone`), `orientation: "landscape"`, icon 192/512 + maskable, `theme_color`, splash |
| Service Worker | **Workbox**: precache shell (≤ 5 MB), runtime cache map/nhân vật theo **cache-first + versioned hash**, network-only cho API/game socket |
| Lưu asset lớn | Cache Storage + kiểm `navigator.storage.estimate()`; xin `persist()` |
| Cài đặt | Android: bắt `beforeinstallprompt` → nút "Cài game". iOS: hướng dẫn "Chia sẻ → Thêm vào MH chính" bằng overlay |
| Cập nhật | SW mới → thông báo "Có bản mới" ở menu, **không** reload giữa trận |
| Offline | Menu, tùy chỉnh skin, chế độ luyện tập với bot **chạy offline** (sim-core WASM) |
| Fullscreen & khóa ngang | Fullscreen API + `screen.orientation.lock("landscape")` (Android); iOS dùng manifest + overlay "xoay ngang" |
| Âm thanh | Unlock AudioContext ở lần chạm đầu |
| Thông báo | Web Push (Android, iOS 16.4+ khi đã cài): mời chơi, bắt đầu mùa |
| Rung | Vibration API (Android) khi bị đấm |

### 17.3 Điều khiển cảm ứng

```
┌──────────────────────────────────────────────────────┐
│  [≡]                 💰 1240 / 1500          [🗳 Vote] │
│                                                      │
│                                              (Tóm T) │
│   ◯ Joystick ảo                     (Đấm)    (Tóm P) │
│   (nửa trái, nổi theo ngón)       (Lặn)  (Nhảy)      │
│                                       [E Két]        │
└──────────────────────────────────────────────────────┘
```
- Joystick động (xuất hiện nơi chạm), chạy = đẩy hết biên.
- **Auto-grab:** giữ nút Tóm → tự nhắm vật/đối thủ gần nhất trong cone 60°.
- Camera: vuốt nửa phải để xoay; tùy chọn **gyro** để ngắm.
- Hỗ trợ **gamepad Bluetooth** qua Gamepad API.
- Tùy chỉnh vị trí/kích thước nút; chế độ thuận tay trái.

### 17.4 Tối ưu hiệu năng mobile

| Kỹ thuật | Chi tiết |
|---|---|
| Renderer | WebGPU nếu có (Chrome Android, Safari iOS bản mới), fallback WebGL2 |
| Độ phân giải | Render 0.6–0.85× + upscale; dynamic resolution theo frame time |
| Khóa FPS | 30 mặc định; 60 tùy chọn trên máy mạnh |
| Shader | Tắt SSAO, TAA, shell fur; bóng 1 tầng hoặc blob; bloom nhẹ |
| Ragdoll client | Phần tay/chân "local ragdoll" giảm cập nhật còn 30Hz, đối thủ xa > 30m dùng animation thay ragdoll |
| Nhiệt độ/pin | Theo dõi frame time kéo dài → tự hạ tier ("thermal mode") |
| RAM | Giữ ≤ 600 MB; giải phóng map cũ (`dispose` geometry/texture), không giữ 2 map cùng lúc |
| Mạng | Hỗ trợ đổi WiFi ↔ 4G: reconnect token trong 30s không mất chỗ |
| Background | `visibilitychange` → tạm ngắt render, giữ socket; quá 30s → bot thay |

### 17.5 Ví Solana trên mobile PWA

| Nền tảng | Cách kết nối |
|---|---|
| Android (Chrome) | **Mobile Wallet Adapter** (Phantom, Solflare…) — chạy trong PWA |
| iOS (Safari/PWA) | Không có MWA → **deeplink/universal link** sang Phantom/Solflare rồi quay về; hoặc **ví nhúng** (khuyến nghị cho người mới) |
| Mọi nơi | Ví nhúng (Privy/Web3Auth/Dynamic) đăng nhập bằng email/Google/Apple — không cần app ví |
| Trong app ví | Mở game trong **in-app browser** của Phantom/Solflare cũng là 1 kênh phân phối |

Lưu ý UX: mọi giao dịch hiển thị giá USDC + SOL, nút "Mua bằng thẻ" cho người không có crypto.

### 17.6 Ma trận thiết bị kiểm thử

| Hạng | Android | iOS |
|---|---|---|
| Thấp (mục tiêu 30 FPS Low) | Chip tầm trung 2022, 4 GB RAM | iPhone đời 3–4 năm trước |
| Trung | Tầm trung 2024–2025 | iPhone 2–3 năm trước |
| Cao (60 FPS) | Flagship 2025–2026 | iPhone mới nhất |
| Tablet | Tablet Android tầm trung | iPad Air |

Kiểm: thời gian đến menu, FPS p5, nhiệt độ sau 3 trận liên tiếp, % pin/trận, crash do RAM (đặc biệt iOS).

### 17.7 Lộ trình port PWA (song song từ Beta)

| Tuần | Việc |
|---|---|
| 45–46 | Manifest, Service Worker, cache chiến lược, install flow, đo Lighthouse PWA |
| 47–49 | Touch controls + auto-grab, UI responsive ngang, gamepad |
| 50–52 | Quality tier Mobile, dynamic resolution, thermal mode, profiling trên ma trận thiết bị |
| 53–54 | Ví mobile: MWA (Android), deeplink + ví nhúng (iOS), test mua skin end-to-end |
| 55–56 | Closed beta mobile 500 người, sửa crash/RAM |
| 57–58 | **Launch PWA**, chiến dịch "Thêm vào màn hình chính", QR trong game desktop để chơi tiếp trên điện thoại |

**Tiêu chí ra mắt mobile (gate):** crash-free ≥ 99%, FPS p5 ≥ 25 trên máy hạng Thấp, đến menu < 5s trên 4G, tỉ lệ cài đặt ≥ 15% người truy cập mobile quay lại lần 2.

> Về sau, nếu muốn có mặt trên store: bọc PWA bằng **TWA (Android/Google Play)** hoặc **Capacitor**, hoặc phân phối qua **Solana dApp Store** — nhưng phải tuân thủ chính sách thanh toán/NFT của từng store.

---

## 18. Rủi ro & pháp lý

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Ragdoll qua mạng giật/desync | Cao | Prototype netcode sớm (tuần 11), key-bone sync, sim-core chung |
| Game không vui | Cao | Playtest 2 lần/tuần từ tuần 5; dừng/chỉnh trước khi làm content |
| Cộng đồng chê "web3 cash grab" | Cao | Chơi miễn phí đầy đủ, không token, minh bạch không P2W, crypto là tùy chọn |
| Hiệu năng mobile (iOS RAM) | Trung | Budget nghiêm ngặt từ đầu, quality tier, test thiết bị thật |
| Lỗ hổng smart contract | Trung | Audit, giới hạn rủi ro (cap giao dịch), Squads multisig, bug bounty |
| Phí server physics | Trung | Rust, đo tick time, autoscale theo giờ cao điểm |
| **Pháp lý crypto/NFT/cờ bạc** | Cao | **Tư vấn luật sư** tại các thị trường mục tiêu (bao gồm Việt Nam) về: bán NFT, vote trả phí, quỹ giải thưởng, thuế, KYC; geo-block tính năng ở nơi bị cấm; không loot box trả tiền, không cược phí vào cửa |

> ⚖️ Tài liệu này không phải tư vấn pháp lý hay tài chính.

---

## 18A. Khung pháp lý Việt Nam & 2 chế độ demo

> Cập nhật theo các văn bản đang có hiệu lực tính đến **19/11/2026**. Pháp luật về tài sản số ở VN đang thay đổi nhanh (đang thí điểm, nhiều nghị định hướng dẫn mới), nên **phải rà lại với luật sư trước mỗi lần demo công khai**.

### 18A.1 Các văn bản liên quan trực tiếp đến dự án

| Văn bản | Hiệu lực | Nội dung chính liên quan đến game | Tác động tới Bandit Beasts |
|---|---|---|---|
| **Luật Công nghiệp công nghệ số** số 71/2025/QH15 | 01/01/2026 | Lần đầu công nhận **tài sản số** (gồm tài sản ảo và tài sản mã hóa). Chính phủ quy định chi tiết điều kiện kinh doanh. Tài sản số/crypto **không phải tiền tệ hợp pháp, không được dùng làm phương tiện thanh toán** hàng hóa, dịch vụ. Luật cũng có cơ chế **sandbox** | ❌ Không nhận SOL/USDC để bán skin, vote, Season Pass **cho người dùng VN** |
| **Nghị quyết 05/2025/NQ-CP** (thí điểm thị trường tài sản mã hóa, 5 năm) | 09/09/2025 | Tài sản mã hóa phát hành **chỉ được chào bán cho nhà đầu tư nước ngoài**. Giao dịch phải đi qua tổ chức được Bộ Tài chính cấp phép, **thanh toán bằng VND**. Sàn cần vốn điều lệ tối thiểu 10.000 tỷ đồng. Thuế áp như chứng khoán | ❌ Không phát hành token. ❌ Không tự vận hành marketplace NFT cho người VN |
| **Nghị định 284/2026/NĐ-CP** (xử phạt hành chính về tài sản mã hóa) | 01/09/2026 | Cá nhân giao dịch qua nền tảng không phép: phạt tới **50 triệu**, tới **100 triệu** nếu giao dịch tài sản chỉ dành cho NĐT nước ngoài. Tổ chức cung cấp dịch vụ không phép: tới **200 triệu**. **Quảng cáo dịch vụ crypto không phép: tới 200 triệu** | ❌ Marketing tại VN không quảng bá phần mua/bán/vote bằng crypto. ⚠️ Không đẩy người chơi VN sang các sàn chưa được cấp phép |
| **Nghị định 147/2024/NĐ-CP** (Internet & trò chơi điện tử) | 25/12/2024 | Game nhiều người chơi tương tác qua server là **G1**, cần **giấy phép G1 + quyết định phát hành**. Vật phẩm ảo **không được quy đổi ra tiền**, **cấm mua bán giữa người chơi**, không gắn khuyến mãi có thưởng thật. Tài khoản phải xác thực bằng **số điện thoại VN**. Người dưới 16 tuổi đăng ký qua phụ huynh. Có giới hạn thời gian chơi cho trẻ vị thành niên | ❌ Skin NFT giao dịch được thì vi phạm. ⚠️ Phát hành công khai tại VN cần giấy phép G1 |
| **Nghị định 174/2026/NĐ-CP** (xử phạt lĩnh vực game) | 01/07/2026 | Doanh nghiệp **cho phép mua bán vật phẩm ảo** giữa người chơi: phạt **60–80 triệu**. **Quy đổi vật phẩm ảo ra tiền/hàng có giá trị thật**: phạt **170–200 triệu**, mức cao nhất trong lĩnh vực game. Không xác thực số điện thoại với game G1: phạt **40–60 triệu**. Người chơi mua bán vật phẩm: phạt **2–3 triệu** | ❌ Tắt marketplace, royalty, quỹ thưởng bằng crypto ở VN |
| **Luật Bảo vệ dữ liệu cá nhân** + Nghị định 356/2025/NĐ-CP | 2026 | Thu thập, xử lý dữ liệu cá nhân phải có đồng ý, mục đích rõ ràng, bảo mật | Địa chỉ ví gắn với email/SĐT là dữ liệu cá nhân, cần consent và chính sách riêng tư |
| **Luật Quảng cáo sửa đổi** (75/2025/QH15) | 01/01/2026 | Siết quảng cáo trên mạng | Kết hợp với NĐ 284: không quảng cáo tính năng crypto trên kênh VN |
| **Trung tâm Tài chính Quốc tế (VIFC Đà Nẵng)** | 2026 | Sản phẩm tài sản số dự kiến phải qua **thử nghiệm sandbox** trước khi thương mại hóa rộng | Hướng đi dài hạn nếu muốn hợp pháp hóa phần Web3 tại VN |

**Kết luận thực tế:**
- **Phần game** (chơi, lõi, animal, map, vote lõi miễn phí) **demo được ở VN** dưới dạng thử nghiệm kín. Phát hành chính thức thì cần giấy phép G1.
- **Phần blockchain có giá trị thật** (mua bằng SOL/USDC, NFT giao dịch được, vote trả phí, quỹ thưởng crypto, marketplace) **không bật cho người dùng tại VN**.
- **Testnet (devnet)** không có giá trị kinh tế nên **phù hợp để trình diễn công nghệ** ở hackathon, miễn là không quy đổi được ra tiền.

### 18A.2 Hai chế độ demo (và chế độ Global sau này)

| Tính năng | 🇻🇳 **VN Demo (hạn chế)** | 🏆 **Hackathon (full)** | 🌍 Global Launch (ngoài VN) |
|---|---|---|---|
| Gameplay đầy đủ (6 map, 15 animal, 30 lõi) | ✅ | ✅ | ✅ |
| Vote lõi trong trận (miễn phí) | ✅ | ✅ | ✅ |
| Vote Sự kiện Hỗn loạn | ✅ chỉ **phiếu miễn phí, off-chain** | ✅ **on-chain devnet**, quadratic, mô phỏng phí | ✅ mainnet |
| Đăng nhập | Guest / email / Google + **xác thực SĐT VN** | Guest / email / **ví Solana (SIWS)** / ví nhúng | Đầy đủ |
| Kết nối ví | ❌ ẩn nút (hoặc chỉ "xem trước", không ký giao dịch) | ✅ Phantom, Solflare, Backpack, MWA (devnet) | ✅ |
| Skin | ✅ **mở khóa miễn phí** bằng XP, off-chain, **không chuyển nhượng** | ✅ **Mint NFT Metaplex Core trên devnet**, mua bằng SOL devnet | ✅ NFT mainnet, mua bằng SOL/USDC |
| Shop trả tiền | ❌ tắt hoàn toàn (không thu tiền ở bản demo) | ✅ devnet + Solana Pay QR demo | ✅ |
| Marketplace / bán lại / royalty | ❌ | ✅ devnet | ✅ (trừ khu vực bị geo-block) |
| Huy hiệu / phần thưởng | ✅ huy hiệu **off-chain** trong hồ sơ | ✅ cNFT soulbound devnet | ✅ |
| Quỹ thưởng, giải đấu thưởng crypto | ❌ (nếu cần: giải thưởng **hiện vật/VND** do BTC tài trợ, đúng luật khuyến mãi, tách khỏi game) | ✅ mô phỏng bằng SOL devnet | ✅ tài trợ, miễn phí tham gia |
| Commit-reveal seed lõi trên chain | ⚙️ chỉ hiển thị hash off-chain | ✅ devnet | ✅ |
| Explorer link, dashboard on-chain | ❌ | ✅ (Solana Explorer/Solscan devnet) | ✅ |
| Watermark | "Bản thử nghiệm – không giao dịch tài sản số" | "**DEVNET – Token không có giá trị**" | — |
| Giới hạn người chơi | Kín: whitelist / mã mời, ≤ vài trăm tester, có điều khoản thử nghiệm | Ban giám khảo + người tham dự | Công khai |
| Thời gian chơi trẻ vị thành niên | ✅ bật giới hạn + nhắc nghỉ, chặn <16 tuổi nếu thiếu đồng ý của phụ huynh | Không áp dụng (người tham dự là người lớn) | Theo luật từng nước |

> 💡 **Mẹo pitch hackathon:** chạy song song 2 tab, **"VN Compliance Mode"** và **"Full Web3 Mode"**, để giám khảo thấy sản phẩm đã tính đến pháp lý thật. Đây thường là điểm cộng lớn.

### 18A.3 Cách triển khai kỹ thuật: Feature Profile + Geo-fencing

Tất cả quyết định bật/tắt nằm ở **một file cấu hình profile**. Server là nơi quyết định cuối cùng, client chỉ ẩn/hiện UI.

```jsonc
// packages/gamedata/profiles/vn_demo.json
{
  "profile": "vn_demo",
  "solana": { "enabled": false, "cluster": null },
  "wallet": { "connect": false, "siws": false },
  "shop": { "paid": false, "currencies": [] },
  "skins": { "source": "offchain", "transferable": false },
  "nft": { "mint": false, "marketplace": false },
  "chaosVote": { "free": true, "paid": false, "onchain": false },
  "prizes": { "crypto": false },
  "auth": { "requireVnPhone": true, "minorPlaytimeLimit": true },
  "banner": "Bản thử nghiệm – không giao dịch tài sản số",
  "marketing": { "mentionCrypto": false }
}
```

```jsonc
// packages/gamedata/profiles/hackathon_full.json
{
  "profile": "hackathon_full",
  "solana": { "enabled": true, "cluster": "devnet", "rpc": "<devnet RPC>" },
  "wallet": { "connect": true, "siws": true, "embedded": true, "mwa": true },
  "shop": { "paid": true, "currencies": ["SOL_DEVNET", "USDC_DEVNET"] },
  "skins": { "source": "metaplex_core", "transferable": true },
  "nft": { "mint": true, "marketplace": true, "cnftBadges": true },
  "chaosVote": { "free": true, "paid": true, "onchain": true, "quadratic": true },
  "prizes": { "crypto": "simulated" },
  "auth": { "requireVnPhone": false },
  "banner": "DEVNET – Token không có giá trị",
  "access": { "inviteOnly": true }
}
```

**Chọn profile thế nào:**

```
Request đến meta-api
 ├─ Domain/ENV: hackathon.bb.gg → hackathon_full (có mã mời/allowlist)
 ├─ Domain/ENV: demo.bb.vn      → vn_demo
 └─ Domain chính (global):
      ├─ Geo-IP (header quốc gia từ CDN, ví dụ CF-IPCountry) = VN → ép vn_demo
      ├─ SĐT xác thực là +84 → ép vn_demo (kể cả khi dùng VPN)
      └─ Còn lại → global (+ danh sách quốc gia geo-block khác)
```

**Quy tắc bắt buộc trong code:**
1. **Server-side enforcement:** API `shop`, `vote/paid`, `nft/mint` kiểm tra profile. Nếu bị chặn thì trả `403 FEATURE_RESTRICTED_REGION`, không chỉ dựa vào việc ẩn nút.
2. **Không mainnet trong vn_demo và hackathon:** build-time assert `cluster !== "mainnet-beta"` cho 2 profile này.
3. **Faucet devnet** cho hackathon được tích hợp sẵn (nút "Nhận SOL devnet") để giám khảo thử ngay.
4. **Log audit:** ghi lại profile áp cho từng phiên để chứng minh tuân thủ khi cần.
5. **Dữ liệu ở vn_demo:** không lưu địa chỉ ví, có consent dữ liệu cá nhân, có chính sách riêng tư tiếng Việt.

### 18A.4 Checklist trước khi demo

**🇻🇳 Demo tại Việt Nam (hạn chế)**
- [ ] Profile `vn_demo` bật, kiểm tra không còn nút ví / shop / marketplace
- [ ] Test API: gọi trực tiếp `/shop/buy`, `/vote/paid`, `/nft/mint` đều trả 403
- [ ] Banner "Bản thử nghiệm – không giao dịch tài sản số"
- [ ] Thử nghiệm **kín** (mã mời/whitelist), có điều khoản tester, **không thu tiền**
- [ ] Xác thực SĐT VN, luồng phụ huynh cho người dưới 16 tuổi, giới hạn giờ chơi trẻ em
- [ ] Không có giải thưởng quy đổi được ra tiền từ vật phẩm trong game
- [ ] Nội dung truyền thông tại VN **không nhắc** mua/bán/vote bằng crypto
- [ ] Chính sách quyền riêng tư + consent dữ liệu cá nhân
- [ ] Nếu chuẩn bị ra mắt công khai: bắt đầu hồ sơ **giấy phép G1 + quyết định phát hành**
- [ ] Luật sư rà lại (đặc biệt nếu có nghị định hướng dẫn mới về tài sản số)

**🏆 Hackathon (full Web3)**
- [ ] Profile `hackathon_full`, cluster **devnet**, watermark rõ ràng
- [ ] Anchor programs deploy devnet, có link Explorer cho từng giao dịch demo
- [ ] Ví demo cho giám khảo (ví nhúng sẵn SOL devnet) + hỗ trợ Phantom/Solflare
- [ ] Kịch bản 3 phút: đăng nhập ví → pick animal → vote lõi → khán giả vote Sự kiện bằng SOL devnet → thắng → mint cNFT huy hiệu → mua skin NFT → bán lại trên marketplace devnet
- [ ] Slide "Compliance by design": bảng 18A.2 + giải thích feature profile
- [ ] Không chuyển devnet sang mainnet, không hứa lợi nhuận, không phát hành token
- [ ] Nếu hackathon tổ chức tại VN: vẫn chỉ devnet, giải thưởng hackathon do BTC trao (tách khỏi game)

### 18A.5 Lộ trình pháp lý dài hạn tại VN

| Giai đoạn | Việc |
|---|---|
| Ngắn hạn | Pháp nhân phát hành phần Web3 đặt **ngoài VN** (ví dụ Singapore). Geo-block VN cho mọi tính năng tài sản số. Pháp nhân VN chỉ phát triển công nghệ (outsourcing/R&D) |
| Trung hạn | Xin **giấy phép G1** cho bản game "thuần" tại VN (cosmetic mua bằng VND qua cổng thanh toán nội địa, không chuyển nhượng) |
| Dài hạn | Theo dõi nghị định hướng dẫn tài sản số theo Luật CN CNS và **sandbox (VIFC Đà Nẵng / sandbox của Luật CN CNS)**. Nếu được phép, mở dần NFT skin cho người dùng VN qua đối tác được cấp phép |

> ⚖️ Phần này tổng hợp từ các văn bản và bài phân tích công khai, **không thay thế tư vấn pháp lý**. Trước khi demo công khai hoặc thu tiền, cần luật sư chuyên về công nghệ, tài chính tại VN xác nhận.

---

## 19. Phụ lục: checklist

**Pre-production**
- [ ] Chốt engine (Three.js), physics (Rapier), server (Rust), transport (WS + WebTransport)
- [ ] Chốt phiên bản lib Solana, provider ví nhúng, hosting game server
- [ ] Art bible: style toon-PBR, palette 4 màu đội, rig chuẩn 22 xương
- [ ] GDD: luật cướp két, 30 lõi, 15 animal, 6 map, pool sự kiện

**Prototype → Vertical slice**
- [ ] Active ragdoll vui (đấm, tóm, ném, daze)
- [ ] Server authoritative 60Hz, snapshot 20–30Hz, prediction
- [ ] Băng thông ≤ 135 kbps squad
- [ ] Lobby mã mời + guest
- [ ] Vote lõi 3 giai đoạn

**Alpha → Beta**
- [ ] Matchmaking toàn cầu theo vùng + MMR
- [ ] SIWS + ví nhúng + liên kết nhiều ví
- [ ] Anchor programs devnet → audit → mainnet
- [ ] Skin NFT Core, cNFT huy hiệu, Season Pass
- [ ] Vote sự kiện Hỗn loạn (quadratic, khán giả)
- [ ] Load test 5.000 CCU

**PWA**
- [ ] Manifest + SW + cache + install flow
- [ ] Touch controls + auto-grab + gamepad
- [ ] Mobile quality tier + thermal mode
- [ ] MWA (Android) + deeplink/ví nhúng (iOS)
- [ ] Đạt gate ra mắt mobile
