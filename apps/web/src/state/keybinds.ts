// Tuỳ chỉnh phím (lưu localStorage) + bộ dựng UI keycap thống nhất cho mọi phím bàn phím & chuột (không bao giờ lỗi ảnh).
import { key } from "../ui/icons";

export type KeyAction =
  | "up" | "down" | "left" | "right"
  | "jump" | "run" | "punch" | "grab" | "dive" | "interact" | "skill"
  | "ping" | "qc" | "emote" | "mute";

export type Keybinds = Record<KeyAction, string>;

export const DEFAULT_KEYBINDS: Keybinds = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  jump: "Space",
  run: "ShiftLeft",
  punch: "Mouse0",
  grab: "Mouse2",
  dive: "ControlLeft",
  interact: "KeyE",
  skill: "KeyF",
  ping: "KeyG",
  qc: "KeyQ",
  emote: "KeyV",
  mute: "KeyM",
};

export const KEYBIND_LIST: { action: KeyAction; label: string }[] = [
  { action: "up", label: "Di chuyển tiến" },
  { action: "down", label: "Di chuyển lùi" },
  { action: "left", label: "Di chuyển trái" },
  { action: "right", label: "Di chuyển phải" },
  { action: "jump", label: "Nhảy" },
  { action: "run", label: "Chạy nhanh" },
  { action: "punch", label: "Đấm" },
  { action: "grab", label: "Tóm / Chuyền rương" },
  { action: "dive", label: "Nhào lộn" },
  { action: "interact", label: "Bán / Cướp két" },
  { action: "skill", label: "Kỹ năng đặc trưng" },
  { action: "ping", label: "Ping cho đồng đội" },
  { action: "qc", label: "Mở chat nhanh" },
  { action: "emote", label: "Mở thanh emote" },
  { action: "mute", label: "Tắt / Bật tiếng" },
];

const STORAGE_KEY = "bb.keybinds";
const listeners: ((kb: Keybinds) => void)[] = [];

function loadKeybinds(): Keybinds {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const out: Keybinds = { ...DEFAULT_KEYBINDS };
    for (const k of Object.keys(DEFAULT_KEYBINDS) as KeyAction[]) {
      if (typeof raw[k] === "string" && raw[k].length > 0) out[k] = raw[k];
    }
    return out;
  } catch {
    return { ...DEFAULT_KEYBINDS };
  }
}

export const keybinds: Keybinds = loadKeybinds();

/** Đang ở chế độ chờ người chơi nhấn phím mới để gán → chặn tạm các phím tắt game */
export let capturingKey = false;
export function setCapturingKey(v: boolean) { capturingKey = v; }

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(keybinds)); } catch { /* riêng tư */ }
  listeners.forEach((fn) => fn(keybinds));
}

export function onKeybinds(fn: (kb: Keybinds) => void) { listeners.push(fn); }

/** Gán phím mới cho action; nếu trùng phím với action khác sẽ tự hoán đổi để tránh xung đột */
export function setKeybind(action: KeyAction, code: string): KeyAction | null {
  const prev = keybinds[action];
  let swapped: KeyAction | null = null;
  for (const k of Object.keys(keybinds) as KeyAction[]) {
    if (k !== action && keybinds[k] === code) {
      keybinds[k] = prev;
      swapped = k;
      break;
    }
  }
  keybinds[action] = code;
  persist();
  return swapped;
}

export function resetKeybinds() {
  Object.assign(keybinds, DEFAULT_KEYBINDS);
  persist();
}

export const mouseCode = (button: number) => `Mouse${button}`;

// Ánh xạ đúng các phím có sẵn ảnh PNG Kenney trong /assets/keys/
const KENNEY_KEY_PNG: Record<string, string> = {
  KeyW: "keyboard_w",
  KeyA: "keyboard_a",
  KeyS: "keyboard_s",
  KeyD: "keyboard_d",
  KeyE: "keyboard_e",
  KeyJ: "keyboard_j",
  KeyK: "keyboard_k",
  KeyC: "keyboard_c",
  KeyM: "keyboard_m",
  Space: "keyboard_space",
  ShiftLeft: "keyboard_shift",
  ShiftRight: "keyboard_shift",
  ControlLeft: "keyboard_ctrl",
  ControlRight: "keyboard_ctrl",
  Escape: "keyboard_escape",
  F3: "keyboard_f3",
  F4: "keyboard_f4",
  Digit1: "keyboard_1",
  Digit2: "keyboard_2",
  Digit3: "keyboard_3",
  Mouse0: "mouse_left",
  Mouse2: "mouse_right",
};

const SPECIAL_LABEL: Record<string, string> = {
  Mouse0: "Chuột trái",
  Mouse1: "Chuột giữa",
  Mouse2: "Chuột phải",
  Mouse3: "Chuột 4",
  Mouse4: "Chuột 5",
  Space: "Space",
  ShiftLeft: "Shift",
  ShiftRight: "R-Shift",
  ControlLeft: "Ctrl",
  ControlRight: "R-Ctrl",
  AltLeft: "Alt",
  AltRight: "R-Alt",
  Tab: "Tab",
  Enter: "Enter",
  Backspace: "Bksp",
  CapsLock: "Caps",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Backquote: "`",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
};

export function keyLabel(code: string): string {
  if (SPECIAL_LABEL[code]) return SPECIAL_LABEL[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return `Num ${code.slice(6)}`;
  return code;
}

/** Dựng UI phím thống nhất cho MỌI phím: ưu tiên ảnh Kenney PNG nếu có, còn lại dựng keycap Kenney CSS (không bao giờ vỡ ảnh). */
export function renderKeycap(code: string, size = 26): string {
  const png = KENNEY_KEY_PNG[code];
  if (png) return key(png, size);
  const lbl = keyLabel(code).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
  return `<kbd class="kc"><b>${lbl}</b></kbd>`;
}
