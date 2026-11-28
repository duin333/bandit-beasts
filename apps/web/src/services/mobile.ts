// Hỗ trợ PWA (iOS Safari Standalone + Android Chrome Install) và runtime native Android (Capacitor).

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "bb.pwa.dismissed";
const SERVER_KEY = "bb.serverUrl";

/** Cho phép ghi đè địa chỉ WebSocket server qua ?server=wss://... hoặc localStorage (hữu ích khi chạy Android APK nối về server LAN/cloud) */
export function getServerWsUrl(): string {
  try {
    const q = new URLSearchParams(location.search).get("server");
    if (q && /^wss?:\/\//.test(q)) {
      localStorage.setItem(SERVER_KEY, q);
      return q;
    }
    const saved = localStorage.getItem(SERVER_KEY);
    if (saved && /^wss?:\/\//.test(saved)) return saved;
  } catch { /* bỏ qua */ }
  if (import.meta.env.VITE_SERVER_URL) return String(import.meta.env.VITE_SERVER_URL);
  return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
}

export function getServerHttpUrl(): string {
  const ws = getServerWsUrl();
  if (/^wss?:\/\//.test(ws)) return ws.replace(/^ws/, "http").replace(/\/ws$/, "");
  return location.origin;
}

export function isNativeApp(): boolean {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.();
}

export function isStandalonePwa(): boolean {
  return (
    isNativeApp() ||
    matchMedia("(display-mode: standalone)").matches ||
    matchMedia("(display-mode: fullscreen)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

/** Khởi tạo trải nghiệm Mobile: banner cài PWA (iOS/Android), khóa hướng ngang & nút Back trên Android APK */
export function initMobileRuntime(onBack: () => void) {
  // 1. Native Android (Capacitor): ẩn StatusBar, khóa ngang, xử lý nút Back vật lý
  if (isNativeApp()) {
    const plugins = (window as unknown as {
      Capacitor?: {
        Plugins?: {
          StatusBar?: { hide?: () => Promise<void>; setOverlaysWebView?: (o: { overlay: boolean }) => Promise<void> };
          ScreenOrientation?: { lock?: (o: { orientation: string }) => Promise<void> };
          App?: { addListener?: (ev: string, cb: () => void) => void };
        };
      };
    }).Capacitor?.Plugins;
    void plugins?.StatusBar?.setOverlaysWebView?.({ overlay: true }).catch(() => {});
    void plugins?.StatusBar?.hide?.().catch(() => {});
    void plugins?.ScreenOrientation?.lock?.({ orientation: "landscape" }).catch(() => {});
    plugins?.App?.addListener?.("backButton", onBack);
    return;
  }

  // 2. Chống double-tap zoom & giữ màn hình không bị bật thanh địa chỉ trên iOS Safari
  let lastTap = 0;
  document.addEventListener(
    "touchend",
    (e) => {
      const now = Date.now();
      if (now - lastTap < 280 && !(e.target as HTMLElement)?.closest("input, textarea, button")) {
        e.preventDefault();
      }
      lastTap = now;
    },
    { passive: false },
  );

  // 3. Banner cài PWA cho iOS Safari & Android Chrome (chỉ hiện 1 lần nếu chưa cài)
  if (isStandalonePwa()) return;
  try { if (localStorage.getItem(DISMISS_KEY)) return; } catch { /* bỏ qua */ }

  const banner = document.getElementById("pwaBanner");
  if (!banner) return;

  const dismiss = () => {
    banner.classList.add("hidden");
    try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* bỏ qua */ }
  };

  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);

  if (isIos && isSafari) {
    banner.innerHTML = `<span>Cài <b>Bandit Beasts</b> toàn màn hình: bấm <b>Chia sẻ ⎋</b> → <b>Thêm vào MH chính</b></span><button type="button" class="pwa-x" aria-label="Đóng">✕</button>`;
    banner.classList.remove("hidden");
    banner.querySelector(".pwa-x")?.addEventListener("click", dismiss);
    return;
  }

  let deferred: BeforeInstallPromptEvent | null = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    banner.innerHTML = `<span>Cài <b>Bandit Beasts</b> làm ứng dụng toàn màn hình!</span><button type="button" class="ok pwa-act">Cài đặt</button><button type="button" class="pwa-x" aria-label="Đóng">✕</button>`;
    banner.classList.remove("hidden");
    banner.querySelector(".pwa-act")?.addEventListener("click", async () => {
      if (!deferred) return;
      await deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      dismiss();
    });
    banner.querySelector(".pwa-x")?.addEventListener("click", dismiss);
  });
}
