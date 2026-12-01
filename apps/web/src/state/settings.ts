// Cài đặt người chơi (lưu localStorage): đồ hoạ, âm thanh, điều khiển, hiển thị.
export type Quality = "low" | "medium" | "high" | "ultra" | "custom";
export type ShadowQ = "off" | "low" | "medium" | "high";
export type WaterQ = "simple" | "standard" | "high";

export interface Settings {
  quality: Quality;       // preset (đổi bất kỳ mục nâng cao nào → "custom")
  renderScale: number;    // 0.5..1.5, nhân với pixel ratio của thiết bị
  dynamicRes: boolean;
  shadowQ: ShadowQ;
  water: WaterQ;
  bloom: boolean;         // phát sáng (xu, đèn, skin phát sáng)
  grading: boolean;       // vignette + chỉnh màu
  painterly: boolean;     // hậu kỳ tranh sơn dầu (Kuwahara + vân vải canvas, mặc định tắt để tối ưu FPS)
  rim: boolean;           // viền sáng cho thú/vật toon
  outline: boolean;       // viền đen
  particles: number;      // mật độ hạt 0.25..2
  ambient: boolean;       // bụi/đom đóm lơ lửng
  fpsCap: number;         // 0 = không giới hạn
  fov: number;            // 60..100
  viewDist: number;       // 0.5..1.5 (nhân độ dày sương: nhỏ = nhìn xa hơn)
  master: number; // 0..1
  music: number;
  sfx: number;
  sensitivity: number; // hệ số nhân độ nhạy chuột
  touchSensitivity: number;
  padDeadzone: number;
  showMinimap: boolean;
  invertY: boolean;
  showFps: boolean;
  motionBlur: boolean;    // mờ chuyển động nhẹ khi xoay camera / chạy
  motionBlurAmt: number;  // 0.1..1: cường độ (mặc định nhẹ)
  thermal: boolean;       // chế độ chống nóng máy: ép cấu hình nhẹ + 30 FPS (khôi phục khi tắt)
  showPings: boolean;     // hiện ping của đồng đội trên màn hình
  showBounty: boolean;    // hiện vương miện treo thưởng trên đầu người bị treo
  touchSocial: boolean;   // cảm ứng: hiện nút Ping và Chat nhanh
  killcam: boolean;       // phát lại 4s cuối từ góc kẻ tấn công khi bị rơi khỏi map
  telemetry: boolean;     // G3: gửi số liệu hiệu năng ẩn danh khi hết trận (mặc định tắt)
  reduceMotion: boolean;  // T8: tắt rung camera, dừng khung hình khi trúng đòn và nháy sáng
  teamSymbols: boolean;   // T8: thêm ký hiệu hình cho từng đội (người mù màu)
  uiScale: number;        // T8: cỡ giao diện 0.85..1.4
  oneHand: boolean;       // T7: chế độ một tay — cần gạt + nút gom về vùng ngón cái phải
  touchScale: number;     // T7: cỡ nút cảm ứng 0.8..1.5
  grabToggle: boolean;    // cảm ứng: chạm nút Chộp để giữ/thả (không cần giữ ngón)
}

const KEY = "bb.settings";
export const isMobilePlatform =
  (typeof matchMedia !== "undefined" && matchMedia("(pointer:coarse)").matches) ||
  (typeof window !== "undefined" && Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()));
const isTouch = isMobilePlatform;
type Gfx = Pick<Settings, "renderScale" | "shadowQ" | "water" | "bloom" | "grading" | "rim" | "outline" | "particles" | "ambient" | "viewDist">;
export const PRESETS: Record<Exclude<Quality, "custom">, Gfx> = {
  low:    { renderScale: 0.85, shadowQ: "off",    water: "simple",   bloom: false, grading: false, rim: false, outline: true,  particles: 0.5,  ambient: false, viewDist: 1.2 },
  medium: { renderScale: 1,    shadowQ: "low",    water: "standard", bloom: false, grading: true,  rim: true,  outline: true,  particles: 1,    ambient: true,  viewDist: 1 },
  high:   { renderScale: 1,    shadowQ: "medium", water: "high",     bloom: true,  grading: true,  rim: true,  outline: true,  particles: 1.25, ambient: true,  viewDist: 0.85 },
  ultra:  { renderScale: 1.25, shadowQ: "high",   water: "high",     bloom: true,  grading: true,  rim: true,  outline: true,  particles: 1.75, ambient: true,  viewDist: 0.7 },
};
export const DEFAULTS: Settings = {
  quality: isTouch ? "low" : "medium",
  ...PRESETS[isTouch ? "low" : "medium"],
  dynamicRes: true,
  painterly: false,
  fpsCap: 0,
  fov: 65,
  master: 0.8,
  music: 0.6,
  sfx: 0.9,
  sensitivity: 1,
  touchSensitivity: 1,
  padDeadzone: 0.18,
  showMinimap: true,
  invertY: false,
  showFps: false,
  motionBlur: !isTouch,
  motionBlurAmt: 0.35,
  thermal: false,
  killcam: true,
  showPings: true,
  showBounty: true,
  touchSocial: true,
  grabToggle: isTouch,
  reduceMotion: typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  telemetry: false,
  teamSymbols: false,
  uiScale: 1,
  touchScale: 1,
  oneHand: false,
};

function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (raw.shadows === false && !raw.shadowQ) raw.shadowQ = "off"; // di trú từ bản cũ
    delete raw.shadows;
    if (raw.quality && raw.quality !== "custom" && !(raw.quality in PRESETS)) raw.quality = DEFAULTS.quality;
    return { ...DEFAULTS, ...raw };
  } catch {
    return { ...DEFAULTS };
  }
}

export const settings: Settings = load();
const listeners: ((s: Settings) => void)[] = [];

export function saveSettings(patch: Partial<Settings>) {
  Object.assign(settings, patch);
  if (typeof document !== "undefined") applyA11y();
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* chế độ riêng tư */ }
  listeners.forEach((l) => l(settings));
}
/** Áp cài đặt trợ năng/cảm ứng vào CSS: cỡ giao diện, cỡ nút cảm ứng, ký hiệu đội */
export function applyA11y() {
  const r = document.documentElement;
  r.style.setProperty("--uiz", String(settings.uiScale));
  r.style.setProperty("--tz", String(settings.touchScale));
  r.classList.toggle("hide-minimap", !settings.showMinimap);
  r.classList.toggle("reduce-motion", settings.reduceMotion);
  r.classList.toggle("team-sym", settings.teamSymbols);
  r.classList.toggle("one-hand", settings.oneHand);
}
/** Ký hiệu hình cho từng đội (đỏ, xanh dương, vàng, xanh lá): hình khác nhau, không chỉ dựa vào màu */
export const TEAM_SYMBOLS = ["●", "▲", "■", "◆"] as const;
export function onSettings(l: (s: Settings) => void) { listeners.push(l); }

/** Chế độ chống nóng máy: nhớ cấu hình đồ hoạ hiện tại, ép cấu hình nhẹ nhất + 30 FPS; tắt thì trả lại như cũ */
export function setThermal(on: boolean) {
  const KEYP = "bb.thermalPrev";
  if (on) {
    const prev: Partial<Settings> = { quality: settings.quality, fpsCap: settings.fpsCap, dynamicRes: settings.dynamicRes, motionBlur: settings.motionBlur, ...Object.fromEntries((Object.keys(PRESETS.low) as (keyof Gfx)[]).map((f) => [f, settings[f]])) };
    try { localStorage.setItem(KEYP, JSON.stringify(prev)); } catch { /* riêng tư */ }
    saveSettings({ thermal: true, quality: "low", ...PRESETS.low, renderScale: 0.7, particles: 0.35, fpsCap: 30, dynamicRes: true, motionBlur: false, bloom: false });
  } else {
    let prev: Partial<Settings> = {};
    try { prev = JSON.parse(localStorage.getItem(KEYP) ?? "{}"); } catch { /* bỏ qua */ }
    saveSettings({ ...prev, thermal: false });
  }
}

/** Áp một preset (ghi đè các mục đồ hoạ nâng cao) */
export function applyPreset(q: Exclude<Quality, "custom">) { saveSettings({ quality: q, ...PRESETS[q] }); }
/** Đổi một mục nâng cao → preset thành "custom" nếu khác preset hiện tại */
export function saveGfx(patch: Partial<Gfx>) {
  const next = { ...settings, ...patch };
  const match = (Object.keys(PRESETS) as Exclude<Quality, "custom">[]).find((k) => (Object.keys(PRESETS[k]) as (keyof Gfx)[]).every((f) => PRESETS[k][f] === next[f]));
  saveSettings({ ...patch, quality: match ?? "custom" });
}
export const SHADOW_SIZE: Record<ShadowQ, number> = isMobilePlatform
  ? { off: 0, low: 512, medium: 1024, high: 2048 }
  : { off: 0, low: 1024, medium: 2048, high: 4096 };

if (typeof document !== "undefined") applyA11y();
