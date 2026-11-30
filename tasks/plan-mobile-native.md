# Implementation Plan: Bandit Beasts — Native Mobile App (Android & iOS, 60 FPS)

Checklist triển khai đã đóng với 30 mục được đánh dấu hoàn tất. Kế hoạch này còn mục M4.2 để đo FPS, RAM và kiểm tra chuyển mạng trên iPhone và Android thật.
*(Giữ nguyên `tasks/plan.md`, `tasks/todo.md`.)*

## Overview
Đóng gói và tối ưu **Bandit Beasts** thành ứng dụng native hoàn chỉnh cho **cả Android (Play Store + Solana Mobile Seeker dApp Store) và iOS (TestFlight / App Store)** trên nền **Capacitor 8** (đã có sẵn `@capacitor/android` trong `apps/web`), đạt hiệu năng ổn định **60 FPS**, tải nhanh, không nóng máy, không bị iOS WKWebView Jetsam kill RAM, và hỗ trợ kết nối ví Solana native (MWA / Deep Link) + rung phản hồi (Haptics).

## Architecture Decisions
1. **Capacitor 8 Native Shell + Optimized WebGL2 Engine (1 Codebase — 3 Nền tảng):**
   - Dùng chung 100% gameplay, `@bb/shared`, 11 map Polyfork, Three.js renderer và server Railway (`wss://game-server-production-cbbc3e64.up.railway.app/ws`) cho Web, Android APK/AAB và iOS IPA.
   - Đảm bảo **zero duplicate logic** và tận dụng ngay cấu trúc Capacitor 8 đã cài sẵn trong `apps/web/capacitor.config.ts`.
   - *(Ghi chú: Nếu V2 cần port thuần C++/C# sang Godot/Unity, toàn bộ binary protocol `@bb/shared` và server vẫn giữ nguyên 100% không phải viết lại).*
2. **Mobile-First GPU & Memory Budget (Chống giật & chống crash RAM trên iOS/Android tầm trung):**
   - **Fill-rate:** Giới hạn `basePR <= 1.5` trên mobile, tắt `antialias` khi `DPR >= 1.5`, tắt `UnrealBloomPass` / `EffectComposer` mặc định trên mobile (tiết kiệm 2–3 full-screen passes), hạ shadow map xuống `512` (hoặc blob shadow cho máy yếu).
   - **VRAM & Bundle Size:** Nén toàn bộ `.glb` (27 thú + Polyfork map assets) bằng **Meshopt / Draco + texture resize/WebP** → giảm 60–75% dung lượng APK/IPA và giảm ~50% VRAM.
   - **Lazy-load Animal GLBs & Rapier WASM:** Tách `rapier` (4.3 MB) hoàn toàn khỏi chunk khởi động trên mobile (chỉ dynamic import trên desktop) và chỉ giải mã GLB của những loài thú thực sự xuất hiện trong trận thay vì nạp cả 27 thú lúc mở app.
   - **Strict GPU Cleanup:** Kiểm soát `renderer.info.memory` (geometries/textures) sau mỗi trận để WKWebView trên iOS không bao giờ vượt ngưỡng RAM Jetsam (~400 MB) khi chơi liên tục 5–10 trận.
3. **Native Platform Polish (Android & iOS):**
   - **iOS (`@capacitor/ios`):** Cấu hình Xcode project, khóa ngang (`UIInterfaceOrientationLandscapeLeft/Right`), `viewport-fit=cover` + CSS `env(safe-area-inset-*)` né tai thỏ / Dynamic Island / thanh Home, `allowsInlineMediaPlayback`, `WKWebView` gesture fix (chặn swipe-back vô tình khi kéo joystick).
   - **Lifecycle & Battery:** Lắng nghe `App.addListener("appStateChange")` để dừng `requestAnimationFrame` + tắt WebAudio khi xuống nền và tự động reconnect WebSocket + resume trận khi quay lại.
   - **Haptics & Splash:** Cài `@capacitor/haptics` (rung nhẹ khi đấm trúng, rung mạnh khi dính búa tạ/choáng/bán kho báu) và `@capacitor/splash-screen` (màn hình chờ mượt không chớp trắng).
   - **Solana Native Wallet:** Tích hợp **Solana Mobile Wallet Adapter (MWA)** trên Android (chuẩn **Solana Mobile Seeker**) và **Phantom/Solflare Universal Link** trên iOS để SIWS/Shop/Market hoạt động mượt bên trong app native.
   - **Strict UI Asset Rule:** Mọi HUD/nút/icon mobile mới phải dùng pack GUI + HUD + Icons có sẵn trong `apps/web/assets-src/` (không tự vẽ tay).

## Dependency Graph & Build Order

```
Phase M1: Mobile Performance & Memory Optimization (WebGL2 + Lazy Assets + Compression)
    │
    ├──► Phase M2: Native Shell & Lifecycle (iOS Setup + Safe Area + Haptics + Splash + Reconnect)
    │
    ├──► Phase M3: Native Solana Wallet (Android MWA Seeker + iOS Phantom/Solflare Deep Link)
    │
    └──► Phase M4: Android APK/AAB + iOS IPA Build, Profiling & Store Readiness
```

## Các mốc triển khai và kiểm thử

### Phase M1: Mobile 60 FPS & Memory Optimization
- [ ] Task M1.1: Mobile Graphics Preset & GPU Pipeline (`basePR <= 1.5`, tắt post-processing bloom mặc định trên mobile, shadow `512`/blob shadow, `powerPreference: "high-performance"`)
- [ ] Task M1.2: Tách lazy-import `rapier` (4.3 MB) khỏi mobile bundle & nạp GLB thú theo nhu cầu (on-demand per match thay vì nạp cả 27 thú lúc mở app)
- [ ] Task M1.3: Script nén asset 3D (`scripts/compress-mobile-assets.mjs` dùng `gltf-transform` meshopt/webp) + kiểm tra rò rỉ VRAM (`renderer.info.memory`) qua 5 trận liên tiếp
- **Checkpoint M1:** Cold start `< 2.5s`, bộ nhớ JS/GPU ổn định qua 5 trận, duy trì 55–60 FPS trên cấu hình giả lập mobile mid-range.

### Phase M2: Native Android & iOS Shell + UX Polish
- [ ] Task M2.1: Cài `@capacitor/ios`, `@capacitor/haptics`, `@capacitor/splash-screen`, `@capacitor/network`; cập nhật `capacitor.config.ts` cho cả Android & iOS (khóa ngang, `https` scheme, splash screen)
- [ ] Task M2.2: Xử lý Safe Area (tai thỏ / Dynamic Island / Home Indicator) trên `mobile.css` & `hud.css`, chặn swipe-back vô tình trên iOS WKWebView, thêm Haptics cho đòn đánh / choáng / bán kho báu
- [ ] Task M2.3: App Lifecycle (`appStateChange` pause/resume WebGL + WebAudio + auto-reconnect WS) và tích hợp cấu hình server production (`VITE_SERVER_URL=wss://game-server-production-cbbc3e64.up.railway.app/ws`)
- **Checkpoint M2:** Build & sync sạch cả `android/` và `ios/` qua `npx cap sync`, kiểm tra lifecycle + haptics + safe-area.

### Phase M3: Native Solana Wallet (Android Seeker MWA & iOS Deep Link)
- [ ] Task M3.1: Tích hợp **Solana Mobile Wallet Adapter (MWA)** cho Android native (tương thích Phantom/Solflare/Seed Vault trên Solana Mobile Seeker) trong `apps/web/src/services/solana.ts`
- [ ] Task M3.2: Tích hợp **Universal Link / Deep Link** cho iOS (kết nối Phantom/Solflare app, nhận callback qua `@capacitor/app` `appUrlOpen`) để ký SIWS và thanh toán
- **Checkpoint M3:** Kết nối ví + SIWS hoạt động trên cả Web, Android native và iOS native mà không lỗi khi thiếu `window.solana`.

### Phase M4: Native Packaging, Profiling & Release Prep
- [ ] Task M4.1: Tạo bộ script build 1 lệnh (`npm run mobile:android`, `npm run mobile:ios`), cấu hình icon/splash từ pack asset sẵn có và ký release APK/AAB cho Android (Play Store + Solana dApp Store)
- [ ] Task M4.2: Checklist profiling thực tế trên thiết bị thật (Android Studio GPU Profiler & Xcode Instruments Metal/Memory) — xác nhận 60 FPS, RAM `< 300MB`, không rớt kết nối khi đổi Wi-Fi/4G
- **Checkpoint M4 (Complete):** Sẵn sàng xuất bản Android APK/AAB (Play Store / Solana Seeker) và iOS IPA (TestFlight / App Store).

## Risks and Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Build iOS (`.ipa` / Xcode) yêu cầu macOS | High | Trên Windows vẫn tạo & sync đầy đủ thư mục `ios/` + cấu hình chuẩn; build `.ipa` cuối cùng chạy qua GitHub Actions `macos-latest` (CI miễn phí) hoặc máy Mac. |
| iOS WKWebView Jetsam kill app do tràn RAM (~400MB) | High | Nén GLB bằng `gltf-transform`, nạp thú on-demand (không nạp cả 27 thú cùng lúc), tắt Rapier WASM trên mobile và kiểm tra `disposeTree` sau mỗi trận. |
| WebAudio bị tắt tiếng trên iOS sau khi khóa màn hình / chuyển app | Med | Tự động gọi `AudioContext.resume()` trên sự kiện `appStateChange (active)` và lần chạm đầu tiên sau khi quay lại. |
| Màn hình tai thỏ / Dynamic Island che mất HUD điểm số hoặc nút kỹ năng | Med | Dùng `env(safe-area-inset-left/right/top/bottom)` trên toàn bộ thanh HUD và cụm nút thumb-arc. |

## Open Questions
1. Bạn có máy **Mac** để build thử iOS trực tiếp, hay muốn mình thêm luôn **GitHub Actions workflow (`macos-latest`)** để tự động build file iOS (`.xcarchive` / TestFlight) và Android (`.apk` / `.aab`) mỗi khi push tag?
2. Bạn ưu tiên làm **Phase M1 (Tối ưu 60 FPS & nén asset + lazy-load)** trước (có lợi ngay lập tức cho cả Web mobile, Android APK và iOS) rồi mới sang **M2–M3** nhé?
