// Bespoke Bandit Beasts UI Icon, Keycap & Medal API — 100% powered by /assets/bb-ui/
import { installLiveKeycaps } from "./motion";

export type IconAnim = "none" | "spin" | "lunge" | "shake" | "glint" | "stamp";

const SPRITE_URL = "/assets/bb-ui/icons/bb-icons.svg";
let spriteLoaded = false;

/** Injects the inline SVG sprite once into document.body so <use href="#bb-ic-..."> inherits currentColor cleanly. */
export function ensureIconSprite() {
  if (spriteLoaded || typeof document === "undefined") return;
  if (document.getElementById("bb-ui-sprite")) { spriteLoaded = true; return; }
  spriteLoaded = true;
  void fetch(SPRITE_URL)
    .then((r) => (r.ok ? r.text() : ""))
    .then((svg) => {
      if (!svg || document.getElementById("bb-ui-sprite")) return;
      const host = document.createElement("div");
      host.id = "bb-ui-sprite";
      host.setAttribute("aria-hidden", "true");
      host.style.display = "none";
      host.innerHTML = svg;
      document.body.prepend(host);
    })
    .catch(() => { /* ignore offline preview */ });
}

const DEFAULT_ANIM: Partial<Record<string, IconAnim>> = {
  gear: "spin",
  wrench: "spin",
  play: "lunge",
  next: "lunge",
  "arrow-right": "lunge",
  fist: "shake",
  warn: "shake",
  bolt: "shake",
  coin: "glint",
  crown: "glint",
  trophy: "glint",
  diamond: "glint",
  chest: "glint",
  star: "glint",
};

const SAFE_FALLBACK: Record<string, string> = {
  arrow: "next",
};

export function icon(name: string, size = 20, anim?: IconAnim): string {
  ensureIconSprite();
  const id = SAFE_FALLBACK[name] ?? name;
  const resolvedAnim = anim ?? DEFAULT_ANIM[id] ?? "none";
  const animCls = resolvedAnim !== "none" ? ` bb-ic--${resolvedAnim}` : "";
  return `<span class="ic bb-ic${animCls}" aria-hidden="true" style="width:${size}px;height:${size}px"><svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><use href="#bb-ic-${id}"></use></svg></span>`;
}

const SKILL_ICONS: Record<string, string> = {
  slam: "skill-slam",
  leap: "skill-leap",
  dash: "skill-dash",
  stealth: "skill-stealth",
  shield: "skill-shield",
  roar: "skill-roar",
  heal: "skill-heal",
};

export function skillIcon(kind: string, size = 32): string {
  return icon(SKILL_ICONS[kind] ?? "bolt", size, "lunge");
}

const KEY_TOKEN_MAP: Record<string, { label: string; code: string; mouse?: "left" | "right" | "move" }> = {
  keyboard_w: { label: "W", code: "KeyW" },
  keyboard_a: { label: "A", code: "KeyA" },
  keyboard_s: { label: "S", code: "KeyS" },
  keyboard_d: { label: "D", code: "KeyD" },
  keyboard_e: { label: "E", code: "KeyE" },
  keyboard_f: { label: "F", code: "KeyF" },
  keyboard_g: { label: "G", code: "KeyG" },
  keyboard_j: { label: "J", code: "KeyJ" },
  keyboard_k: { label: "K", code: "KeyK" },
  keyboard_c: { label: "C", code: "KeyC" },
  keyboard_m: { label: "M", code: "KeyM" },
  keyboard_q: { label: "Q", code: "KeyQ" },
  keyboard_v: { label: "V", code: "KeyV" },
  keyboard_o: { label: "O", code: "KeyO" },
  keyboard_space: { label: "SPACE", code: "Space" },
  keyboard_shift: { label: "SHIFT", code: "ShiftLeft" },
  keyboard_ctrl: { label: "CTRL", code: "ControlLeft" },
  keyboard_tab: { label: "TAB", code: "Tab" },
  keyboard_escape: { label: "ESC", code: "Escape" },
  keyboard_f3: { label: "F3", code: "F3" },
  keyboard_f4: { label: "F4", code: "F4" },
  keyboard_1: { label: "1", code: "Digit1" },
  keyboard_2: { label: "2", code: "Digit2" },
  keyboard_3: { label: "3", code: "Digit3" },
  mouse_left: { label: "LMB", code: "Mouse0", mouse: "left" },
  mouse_right: { label: "RMB", code: "Mouse2", mouse: "right" },
  mouse_move: { label: "MOUSE", code: "MouseMove", mouse: "move" },
};

function mouseGlyph(kind: "left" | "right" | "move"): string {
  const hl = kind === "left"
    ? `<path d="M7 9V7a5 5 0 0 1 5-4.8V9H7Z" fill="#F59E0B"/>`
    : kind === "right"
      ? `<path d="M12 2.2A5 5 0 0 1 17 7v2h-5V2.2Z" fill="#38BDF8"/>`
      : `<circle cx="12" cy="7" r="1.4" fill="#10B981"/>`;
  return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="6" stroke="currentColor" stroke-width="2"/>${hl}<path d="M12 2.5V9M6 9h12" stroke="currentColor" stroke-width="1.6"/></svg>`;
}

/** 3D Mechanical Keycap (never clips text, auto-depresses on real keydown/keyup). */
export function key(name: string, h = 26): string {
  installLiveKeycaps();
  const tok = KEY_TOKEN_MAP[name];
  const label = tok ? tok.label : name.replace(/^keyboard_/i, "").toUpperCase();
  const code = tok ? tok.code : name;
  const fontSize = Math.max(10, Math.round(h * 0.44));
  const style = `height:${h}px;min-width:${h}px;font-size:${fontSize}px`;
  if (tok?.mouse) {
    return `<kbd class="bb-key bb-key--mouse" data-bb-key="${code}" style="${style}">${mouseGlyph(tok.mouse)}<span>${label}</span></kbd>`;
  }
  return `<kbd class="bb-key" data-bb-key="${code}" style="${style}">${label}</kbd>`;
}

/** Bespoke Bandit Beasts medal SVG (1..9). */
export const medal = (n: number, h = 72) => {
  const idx = Math.max(1, Math.min(9, Math.round(n)));
  return `<img class="medal bb-medal" src="/assets/bb-ui/medals/medal${idx}.svg" height="${h}" style="height:${h}px;width:auto" alt="" draggable="false" />`;
};

/** Hydrate all elements with [data-icon] (idempotent). */
export function hydrateIcons(root: ParentNode = document) {
  ensureIconSprite();
  installLiveKeycaps();
  root.querySelectorAll<HTMLElement>("[data-icon]").forEach((el) => {
    if (el.querySelector(":scope > .bb-ic")) return;
    el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon!, Number(el.dataset.iconSize) || 20));
  });
}
