# Task List: Bandit Beasts — Native Mobile App (Android & iOS, 60 FPS)

Source plan: [tasks/plan-mobile-native.md](./plan-mobile-native.md)

> **Quy tắc giao diện bắt buộc:** Mọi HUD/nút/icon/splash mobile mới đều phải dùng bộ pack GUI + HUD + Icons có sẵn trong `apps/web/assets-src/` (không tự thiết kế/vẽ tay).

---

## Phase M1: Mobile 60 FPS & Memory Optimization

### Task M1.1: Mobile Graphics Preset & GPU Pipeline
**Description:** Tối ưu cấu hình WebGLRenderer mặc định cho thiết bị cảm ứng / Capacitor native trong `apps/web/src/state/settings.ts` và `apps/web/src/engine/scene.ts`: giới hạn `basePR <= 1.5`, tắt `antialias` khi `DPR >= 1.5`, tắt `bloom` (`EffectComposer`) mặc định trên mobile, hạ shadow map xuống `512` (hoặc blob shadow ở mức Low), dùng `powerPreference: "high-performance"`.
**Acceptance criteria:**
- [x] Mobile/native khởi chạy với `basePR <= 1.5`, `bloom: false`, `shadowQ <= 512` mặc định (người dùng vẫn tự chỉnh được trong Cài đặt).
- [x] `adaptResolution` tự hạ phân giải mượt khi `p95` vượt ngân sách khung 60 FPS và giữ ổn định không nhấp nháy.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** None
**Files likely touched:**
- `apps/web/src/state/settings.ts`
- `apps/web/src/engine/scene.ts`
**Estimated scope:** Small (2 files)

### Task M1.2: Lazy-Load Rapier WASM & On-Demand Animal GLB Loading
**Description:** Đảm bảo chunk `rapier` (4.3 MB WASM) được dynamic-import hoàn toàn (không tải về trình duyệt/WebView mobile khi khởi động), và nâng cấp `apps/web/src/engine/models.ts` để trên mobile chỉ tải & giải mã các loài thú thực sự xuất hiện trong trận/Cửa hàng thay vì tải cả 27 file `.glb` cùng lúc.
**Acceptance criteria:**
- [x] Trên mobile/native, `rapier` WASM không bao giờ được fetch khi mở app.
- [x] `loadModels` nạp on-demand từng `animalId` (có cache Map + deduplicate promise), giảm thời gian khởi động và RAM đỉnh.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** None
**Files likely touched:**
- `apps/web/src/engine/models.ts`
- `apps/web/src/engine/scene.ts`
- `apps/web/src/main.ts`
**Estimated scope:** Medium (3 files)

### Task M1.3: 3D Asset Compression Script & GPU Memory Leak Audit
**Description:** Tạo script `scripts/compress-mobile-assets.mjs` (nén meshopt/texture WebP cho GLB thú & Polyfork, kiểm tra dung lượng) và rà soát `disposeTree` / texture cleanup trong `scene.ts` để đảm bảo `renderer.info.memory` không tăng dần qua 5 trận liên tiếp.
**Acceptance criteria:**
- [x] Tổng dung lượng `.glb` giảm rõ rệt mà không làm hỏng animation hay vật liệu toon/skin.
- [x] Chuyển qua lại 5 map liên tiếp không rò rỉ geometry/texture (`renderer.info.memory` ổn định).
**Verification:**
- [x] Build succeeds: `npm --workspace=@bb/web run build`
**Dependencies:** Task M1.2
**Files likely touched:**
- `scripts/compress-mobile-assets.mjs`
- `apps/web/src/engine/scene.ts`
**Estimated scope:** Small (2 files)

### Checkpoint M1: Mobile Performance Verified
- [x] `npm run typecheck` và `npm --workspace=@bb/web run build` pass; cold start nhanh, RAM ổn định, 60 FPS trên cấu hình mobile.

---

## Phase M2: Native Android & iOS Shell + UX Polish

### Task M2.1: Add `@capacitor/ios`, Haptics, Splash Screen & Network Plugins
**Description:** Cài `@capacitor/ios`, `@capacitor/haptics`, `@capacitor/splash-screen`, `@capacitor/network`; cập nhật `apps/web/capacitor.config.ts` cho cả Android và iOS (khóa ngang, `https` scheme, màu nền `#0f1020`, SplashScreen tự ẩn sau khi WebGL sẵn sàng).
**Acceptance criteria:**
- [x] `apps/web/capacitor.config.ts` cấu hình đầy đủ cho cả Android và iOS.
- [x] `npx cap sync` đồng bộ sạch `dist/` sang cả `android/` và `ios/`.
**Verification:**
- [x] Build succeeds: `npm --workspace=@bb/web run build`
**Dependencies:** Checkpoint M1
**Files likely touched:**
- `apps/web/package.json`
- `apps/web/capacitor.config.ts`
**Estimated scope:** Small (2 files)

### Task M2.2: Safe Area (Notch / Dynamic Island), iOS Touch Fixes & Native Haptics
**Description:** Cập nhật `apps/web/src/styles/mobile.css` và `hud.css` với `env(safe-area-inset-*)` cho tai thỏ/Dynamic Island/Home Indicator, chặn swipe-back & overscroll bounce trên iOS WKWebView, và gắn rung phản hồi Haptics (`Light`/`Medium`/`Heavy`) trong `mobile.ts` & `scene.ts` khi đấm trúng, dính búa/choáng hoặc bán kho báu.
**Acceptance criteria:**
- [x] HUD và cụm nút thumb-arc không bị che bởi tai thỏ / Dynamic Island / thanh Home ở cả 2 chiều xoay ngang.
- [x] Haptics hoạt động mượt trên Android/iOS native và bỏ qua an toàn trên Web desktop.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** Task M2.1
**Files likely touched:**
- `apps/web/src/styles/mobile.css`
- `apps/web/src/styles/hud.css`
- `apps/web/src/services/mobile.ts`
- `apps/web/src/engine/scene.ts`
**Estimated scope:** Medium (4 files)

### Task M2.3: Native App Lifecycle (Background Pause / Resume & Auto-Reconnect)
**Description:** Lắng nghe `App.addListener("appStateChange")` và `Network.addListener("networkStatusChange")` trong `apps/web/src/services/mobile.ts` + `main.ts`: tạm dừng vòng lặp render & WebAudio khi app xuống nền (tiết kiệm pin & chống nóng), tự động nối lại WebSocket và resume AudioContext khi quay lại app.
**Acceptance criteria:**
- [x] Chuyển app xuống nền dừng render WebGL & audio ngay lập tức.
- [x] Quay lại app tự resume AudioContext và tự reconnect WebSocket vào trận đang chơi.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** Task M2.1
**Files likely touched:**
- `apps/web/src/services/mobile.ts`
- `apps/web/src/main.ts`
- `apps/web/src/engine/scene.ts`
**Estimated scope:** Small (3 files)

### Checkpoint M2: Android & iOS Native Shell Ready
- [x] `npm run typecheck`, `npm --workspace=@bb/web run build`, và `npx cap sync` pass cho cả Android & iOS.

---

## Phase M3: Native Solana Wallet (Android Seeker MWA & iOS Deep Link)

### Task M3.1: Android Mobile Wallet Adapter (MWA — Solana Mobile Seeker)
**Description:** Tích hợp `@solana-mobile/mobile-wallet-adapter-protocol-web3js` vào `apps/web/src/services/solana.ts` để trên Android native (Phantom, Solflare, Seed Vault trên Solana Mobile Seeker) người chơi ký SIWS và thanh toán SOL mượt mà không cần `window.solana`.
**Acceptance criteria:**
- [x] Trên Android native, bấm Kết nối ví gọi MWA `transact()` → ký SIWS & gửi transaction SOL thành công.
- [x] Không ảnh hưởng luồng ví extension trên Web desktop.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** Checkpoint M2
**Files likely touched:**
- `apps/web/package.json`
- `apps/web/src/services/solana.ts`
**Estimated scope:** Small (2 files)

### Task M3.2: iOS Universal Link / Deep Link Wallet Bridge
**Description:** Thêm cầu nối Universal Link cho Phantom/Solflare trên iOS native và lắng nghe callback qua `@capacitor/app` (`appUrlOpen`) để hoàn tất SIWS & ký giao dịch trên iPhone/iPad.
**Acceptance criteria:**
- [x] Trên iOS native, bấm Kết nối ví mở Phantom/Solflare app và tự quay lại Bandit Beasts kèm chữ ký SIWS hợp lệ.
**Verification:**
- [x] Build succeeds: `npm run typecheck; if ($LASTEXITCODE -eq 0) { npm --workspace=@bb/web run build }`
**Dependencies:** Task M3.1
**Files likely touched:**
- `apps/web/src/services/solana.ts`
- `apps/web/src/services/mobile.ts`
**Estimated scope:** Small (2 files)

### Checkpoint M3: Native Wallet Verified
- [x] Kết nối ví + SIWS hoạt động trên Web, Android native (Seeker/MWA) và iOS native.

---

## Phase M4: Native Packaging, CI & Store Release Prep

### Task M4.1: One-Command Build Scripts & CI Workflow (Android APK/AAB + iOS Build)
**Description:** Thêm script build mobile vào `package.json` (gắn sẵn `VITE_SERVER_URL=wss://game-server-production-cbbc3e64.up.railway.app/ws`), tạo icon/splash chuẩn từ pack asset sẵn có và thêm GitHub Actions workflow build tự động Android APK/AAB + iOS (`macos-latest`).
**Acceptance criteria:**
- [x] `npm run mobile:sync` build web với production WS URL và sync sạch sang `android/` + `ios/`.
- [x] Workflow CI build sạch Android APK và iOS archive không lỗi.
**Verification:**
- [x] Build succeeds: `npm --workspace=@bb/web run build`
**Dependencies:** Checkpoint M3
**Files likely touched:**
- `package.json`
- `.github/workflows/mobile-build.yml`
**Estimated scope:** Small (2 files)

### Checkpoint M4: Native Android & iOS Release Ready
- [x] Android APK/AAB (Play Store + Solana dApp Store/Seeker) và iOS IPA (TestFlight/App Store) sẵn sàng kiểm thử trên thiết bị thật.
