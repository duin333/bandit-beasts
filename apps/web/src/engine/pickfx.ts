// Hiệu ứng xác nhận khi chọn (map, thú, chế độ, đội, skin, thẻ lõi/sự kiện): nảy + vòng sáng + tia sáng + âm "select".
// Phần tử thường bị render lại ngay sau khi chọn (innerHTML), nên ghi nhớ khoá của phần tử vừa bấm rồi phát lại hiệu ứng lên bản mới.
import { settings } from "../state/settings";
import { sfx } from "./audio";

const SEL = ".card3d:not(.locked), .seg button, .tdot, .skin, .card[data-id]";
const COLORS = ["#1e9bd7", "#ffd23f", "#ff7a7a", "#5be08a", "#ffffff"];
let pending: { sel: string; at: number } | null = null;

function keyOf(el: HTMLElement): string | null {
  for (const [k, v] of Object.entries(el.dataset)) if (k !== "icon" && v !== undefined) return `[data-${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}="${CSS.escape(v)}"]`;
  return null;
}
function pop(el: HTMLElement) {
  el.classList.remove("fx-pop"); void el.offsetWidth; el.classList.add("fx-pop");
  const ring = document.createElement("span"); ring.className = "pk-ring"; el.append(ring);
  setTimeout(() => { ring.remove(); el.classList.remove("fx-pop"); }, 520);
}
function burst(x: number, y: number) {
  const b = document.createElement("div"); b.className = "pk-burst"; b.style.left = x + "px"; b.style.top = y + "px";
  for (let i = 0; i < 10; i++) {
    const s = document.createElement("i"), a = (i / 10) * Math.PI * 2 + Math.random() * 0.5, d = 34 + Math.random() * 30;
    s.style.setProperty("--dx", Math.cos(a) * d + "px"); s.style.setProperty("--dy", Math.sin(a) * d + "px"); s.style.background = COLORS[i % COLORS.length];
    b.append(s);
  }
  document.body.append(b); setTimeout(() => b.remove(), 650);
}

export function initPickFx() {
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>(SEL);
    if (!el || el.classList.contains("locked")) return;
    sfx.ui.select();
    if (settings.reduceMotion) return;
    burst(e.clientX, e.clientY);
    pop(el);
    const k = keyOf(el);
    pending = k ? { sel: k, at: performance.now() } : null;
  }, true);
  new MutationObserver(() => {
    if (!pending) return;
    if (performance.now() - pending.at > 450) { pending = null; return; }
    const el = document.querySelector<HTMLElement>(`${SEL.split(",")[0]}${pending.sel}, .seg button${pending.sel}, .tdot${pending.sel}, .skin${pending.sel}`);
    if (el && !el.classList.contains("fx-pop")) { pop(el); pending = null; }
  }).observe(document.body, { childList: true, subtree: true });
}
