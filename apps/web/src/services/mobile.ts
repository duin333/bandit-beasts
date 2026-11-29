// Hỗ trợ PWA (iOS Safari Standalone + Android Chrome Install) và runtime native Android/iOS (Capacitor).
import { App } from "@capacitor/app";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Network } from "@capacitor/network";
import { ScreenOrientation } from "@capacitor/screen-orientation";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { tr } from "../i18n/i18n";
import { icon } from "../ui/icons";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface MobileLifecycleHooks {
  onPause?: () => void;
  onResume?: () => void;
  onReconnect?: () => void;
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

export function getNativePlatform(): "android" | "ios" | "web" {
  const cap = (window as unknown as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  const p = cap?.getPlatform?.();
  if (p === "android" || p === "ios") return p;
  return "web";
}

/** Rung phản hồi Haptics trên Android/iOS native (bỏ qua an toàn trên Web desktop) */
export function haptic(kind: "light" | "medium" | "heavy" | "success" = "light") {
  if (!isNativeApp()) return;
  if (kind === "success") {
    void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    return;
  }
  const style = kind === "heavy" ? ImpactStyle.Heavy : kind === "medium" ? ImpactStyle.Medium : ImpactStyle.Light;
  void Haptics.impact({ style }).catch(() => {});
}

/** Ẩn SplashScreen native sau khi WebGL sẵn sàng */
export function hideSplash() {
  if (!isNativeApp()) return;
  void SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {});
}

/** Đăng ký lắng nghe Deep Link / Universal Link (banditbeasts://...) trên Android & iOS */
export function onNativeAppUrl(cb: (url: string) => void) {
  if (!isNativeApp()) return;
  void App.addListener("appUrlOpen", (ev) => {
    if (ev?.url) cb(ev.url);
  });
}

export function isStandalonePwa(): boolean {
  return (
    isNativeApp() ||
    matchMedia("(display-mode: standalone)").matches ||
    matchMedia("(display-mode: fullscreen)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

/** Khởi tạo trải nghiệm Mobile: banner cài PWA (iOS/Android), khóa hướng ngang, Lifecycle & nút Back trên Android/iOS native */
export function initMobileRuntime(onBack: () => void, lifecycle?: MobileLifecycleHooks) {
  // Chặn cử chỉ vuốt cạnh trái/phải gây swipe-back vô tình trên iOS WKWebView khi kéo joystick
  document.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      if (!t) return;
      if ((t.clientX < 24 || t.clientX > window.innerWidth - 24) && !(e.target as HTMLElement)?.closest("input, textarea")) {
        e.preventDefault();
      }
    },
    { passive: false },
  );

  // 1. Native Android/iOS (Capacitor): ẩn StatusBar, khóa ngang, Lifecycle pause/resume & reconnect
  if (isNativeApp()) {
    void StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
    void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    void StatusBar.hide().catch(() => {});
    void ScreenOrientation.lock({ orientation: "landscape" }).catch(() => {});
    void App.addListener("backButton", onBack);
    void App.addListener("appStateChange", ({ isActive }) => {
      if (isActive) {
        lifecycle?.onResume?.();
        lifecycle?.onReconnect?.();
      } else {
        lifecycle?.onPause?.();
      }
    });
    void Network.addListener("networkStatusChange", ({ connected }) => {
      if (connected) lifecycle?.onReconnect?.();
    });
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
    banner.innerHTML = `<span>${tr("Để cài Bandit Beasts toàn màn hình, chọn Chia sẻ rồi chọn Thêm vào màn hình chính.")}</span><button type="button" class="pwa-x" aria-label="${tr("Đóng")}">${icon("x", 14)}</button>`;
    banner.classList.remove("hidden");
    banner.querySelector(".pwa-x")?.addEventListener("click", dismiss);
    return;
  }

  let deferred: BeforeInstallPromptEvent | null = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    banner.innerHTML = `<span>${tr("Cài Bandit Beasts làm ứng dụng toàn màn hình!")}</span><button type="button" class="ok pwa-act">${tr("Cài ứng dụng")}</button><button type="button" class="pwa-x" aria-label="${tr("Đóng")}">${icon("x", 14)}</button>`;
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
