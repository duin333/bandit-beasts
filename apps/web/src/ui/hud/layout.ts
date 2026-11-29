import { tr } from "../../i18n/i18n";
// Trang "Bố cục giao diện": kéo thả và chỉnh cỡ từng phần tử HUD/nút cảm ứng, lưu riêng cho máy tính ("desk") và điện thoại ("touch").
// Áp bằng thuộc tính CSS `translate` + `scale` (cộng dồn với `transform` sẵn có, không đụng vào bố cục gốc).
export interface LayoutItem { id: string; label: string; sel: string; touch?: boolean }
export const ITEMS: LayoutItem[] = [
  { id: "scores", label: "Điểm đội", sel: "#scores" },
  { id: "timer", label: "Đồng hồ", sel: "#timer" },
  { id: "minimap", label: "Bản đồ nhỏ", sel: "#minimap" },
  { id: "hudSet", label: "Nút cài đặt", sel: "#hudSet" },
  { id: "carry", label: "Gợi ý hành động", sel: "#carry" },
  { id: "effects", label: "Lõi đang có", sel: "#effects" },
  { id: "skillBtn", label: "Kỹ năng thú", sel: "#skillBtn" },
  { id: "stick", label: "Cần di chuyển", sel: "#stick", touch: true },
  { id: "punch", label: "Nút Đấm", sel: ".tb[data-k=punch]", touch: true },
  { id: "grab", label: "Nút Tóm", sel: ".tb[data-k=grab]", touch: true },
  { id: "jump", label: "Nút Nhảy", sel: ".tb[data-k=jump]", touch: true },
  { id: "dive", label: "Nút Nhào lộn", sel: ".tb[data-k=dive]", touch: true },
  { id: "interact", label: "Nút Két", sel: ".tb[data-k=interact]", touch: true },
  { id: "emote", label: "Nút Emote", sel: "#tbEmote", touch: true },
  { id: "ping", label: "Nút Ping", sel: "#tbPing", touch: true },
  { id: "qc", label: "Nút Chat nhanh", sel: "#tbQc", touch: true },
  { id: "chat", label: "Nút Chat", sel: "#tbChat", touch: true },
];
export type Kind = "desk" | "touch";
interface Xf { x: number; y: number; s: number }
type Store = Record<Kind, Record<string, Xf>>;
const KEY = "bb.layout";
export const runtimeKind = (): Kind => (matchMedia("(pointer:coarse)").matches ? "touch" : "desk");
const load = (): Store => { try { const j = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return { desk: j.desk ?? {}, touch: j.touch ?? {} }; } catch { return { desk: {}, touch: {} }; } };
let store = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* riêng tư */ } };
const q = (it: LayoutItem) => document.querySelector<HTMLElement>(it.sel);
const itemsFor = (k: Kind) => ITEMS.filter((it) => (k === "touch" ? true : !it.touch));

/** Áp bố cục của `kind` lên các phần tử (phần tử không có trong kho → về mặc định) */
export function applyLayout(kind: Kind = runtimeKind()) {
  for (const it of ITEMS) {
    const el = q(it); if (!el) continue;
    const t = itemsFor(kind).includes(it) ? store[kind][it.id] : undefined;
    el.style.translate = t ? `${t.x}px ${t.y}px` : ""; el.style.scale = t && t.s !== 1 ? String(t.s) : "";
  }
}

// ---------- Trình chỉnh ----------
let editing = false, kind: Kind = runtimeKind(), sel: LayoutItem | null = null;
let restore: [HTMLElement, boolean][] = [];
let filledSample: HTMLElement[] = [];
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const zoomOf = (el: HTMLElement) => parseFloat(getComputedStyle(el).zoom) || 1;
const xfOf = (id: string): Xf => (store[kind][id] ??= { x: 0, y: 0, s: 1 });

function fillSample() {
  const put = (id: string, html: string) => { const e = $(id); if (!e.innerHTML.trim()) { e.innerHTML = html; filledSample.push(e); } };
  put("scores", ["#ee2746", "#1e9bd7", "#ffcd00", "#1bb976"].map((c, i) => `<div class="score ${i === 0 ? "me" : ""}" style="--c:${c}"><b>${["Đỏ", "Xanh", "Vàng", "Lục"][i]}</b><span class="n">0 / 5</span><div class="bar"><i style="width:${20 * i}%;background:${c}"></i></div></div>`).join(""));
  if ($("timer").textContent === "0:00") { $("timer").textContent = "5:00"; filledSample.push($("timer")); }
  put("carry", "Giành Kho Báu");
  put("effects", `<span>${tr("Lõi mẫu")}</span><span>${tr("Lõi mẫu")}</span>`);
  const mm = $<HTMLCanvasElement>("minimap"), g = mm.getContext("2d"); if (g) { g.fillStyle = "#8a6a3a"; g.fillRect(0, 0, mm.width, mm.height); g.fillStyle = "#ffd23f"; g.fillRect(mm.width / 2 - 8, mm.height / 2 - 8, 16, 16); }
}
function clearSample() { for (const e of filledSample) { if (e.id === "timer") e.textContent = "0:00"; else e.innerHTML = ""; } filledSample = []; }

function markAll() {
  for (const it of itemsFor(kind)) { const el = q(it); if (!el) continue; el.classList.add("lay-edit"); el.dataset.layLabel = it.label; }
}
function unmarkAll() { document.querySelectorAll(".lay-edit,.lay-sel").forEach((e) => { e.classList.remove("lay-edit", "lay-sel"); delete (e as HTMLElement).dataset.layLabel; }); }
function select(it: LayoutItem | null) {
  sel = it;
  document.querySelectorAll(".lay-sel").forEach((e) => e.classList.remove("lay-sel"));
  const el = it && q(it); el?.classList.add("lay-sel");
  $("layName").textContent = it ? it.label : tr("Chạm vào một phần tử để chọn");
  const sc = $<HTMLInputElement>("layScale"); sc.disabled = !it; sc.value = String(it ? xfOf(it.id).s : 1);
  $("layScaleV").textContent = it ? `${Math.round(xfOf(it.id).s * 100)}%` : "";
  ($("layOne") as HTMLButtonElement).disabled = !it;
}
function paint() {
  document.querySelectorAll<HTMLElement>("#layKinds button").forEach((b) => b.classList.toggle("on", b.dataset.kind === kind));
  const touchEl = $("touch"); touchEl.classList.toggle("hidden", kind !== "touch");
  unmarkAll(); applyLayout(kind); markAll(); select(sel && itemsFor(kind).includes(sel) ? sel : null);
}
function hit(target: EventTarget | null): LayoutItem | null {
  const el = (target as HTMLElement | null)?.closest?.(".lay-edit") as HTMLElement | null;
  return el ? itemsFor(kind).find((it) => q(it) === el) ?? null : null;
}
let drag: { it: LayoutItem; px: number; py: number; x0: number; y0: number; z: number } | null = null;
function onDown(e: PointerEvent) {
  if (!editing) return;
  const it = hit(e.target); if (!it) return;
  e.preventDefault(); e.stopPropagation(); select(it);
  const t = xfOf(it.id), z = zoomOf(q(it)!);
  drag = { it, px: e.clientX, py: e.clientY, x0: t.x, y0: t.y, z };
  (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
}
function onMove(e: PointerEvent) {
  if (!editing || !drag) return;
  e.preventDefault();
  const t = xfOf(drag.it.id), el = q(drag.it)!;
  t.x = Math.round(drag.x0 + (e.clientX - drag.px) / drag.z); t.y = Math.round(drag.y0 + (e.clientY - drag.py) / drag.z);
  applyOne(drag.it);
  // giữ phần tử trong màn hình
  const r = el.getBoundingClientRect(); let dx = 0, dy = 0;
  if (r.left < 0) dx = -r.left; if (r.right > innerWidth) dx = innerWidth - r.right; if (r.top < 0) dy = -r.top; if (r.bottom > innerHeight) dy = innerHeight - r.bottom;
  if (dx || dy) { t.x += Math.round(dx / drag.z); t.y += Math.round(dy / drag.z); applyOne(drag.it); }
}
function onUp() { if (drag) { drag = null; save(); } }
function applyOne(it: LayoutItem) { const el = q(it)!, t = xfOf(it.id); el.style.translate = `${t.x}px ${t.y}px`; el.style.scale = t.s !== 1 ? String(t.s) : ""; }

/** Mở trang bố cục: ẩn mọi màn đang hiện, hiện HUD (+ nút cảm ứng nếu chỉnh bộ điện thoại) và thanh công cụ */
export function openLayoutEditor() {
  if (editing) return;
  editing = true; kind = runtimeKind(); sel = null;
  const secs = [...document.querySelectorAll<HTMLElement>(".screen, #hud, #touch, #mset, #modal, #layoutEd")];
  restore = secs.map((e) => [e, e.classList.contains("hidden")]);
  secs.forEach((e) => e.classList.add("hidden"));
  $("hud").classList.remove("hidden"); $("layoutEd").classList.remove("hidden");
  document.body.classList.add("lay-editing");
  document.exitPointerLock?.(); dispatchEvent(new CustomEvent("bb:mset", { detail: true }));
  fillSample(); paint();
}
export function closeLayoutEditor() {
  if (!editing) return;
  editing = false; drag = null; unmarkAll(); clearSample();
  document.body.classList.remove("lay-editing");
  for (const [e, h] of restore) e.classList.toggle("hidden", h);
  $("layoutEd").classList.add("hidden");
  restore = []; applyLayout(runtimeKind());
  dispatchEvent(new CustomEvent("bb:mset", { detail: false }));
  document.dispatchEvent(new CustomEvent("bb:layout-end"));
}
export function initLayout() {
  applyLayout(runtimeKind());
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("pointermove", onMove, true);
  document.addEventListener("pointerup", onUp, true); document.addEventListener("pointercancel", onUp, true);
  $("layKinds").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-kind]"); if (b) { kind = b.dataset.kind as Kind; paint(); } });
  $<HTMLInputElement>("layScale").addEventListener("input", (e) => {
    if (!sel) return; const t = xfOf(sel.id); t.s = Number((e.target as HTMLInputElement).value); applyOne(sel); $("layScaleV").textContent = `${Math.round(t.s * 100)}%`; save();
  });
  $("layOne").addEventListener("click", () => { if (!sel) return; delete store[kind][sel.id]; save(); const it = sel; paint(); select(it); });
  $("layAll").addEventListener("click", () => { store[kind] = {}; save(); paint(); });
  $("layDone").addEventListener("click", closeLayoutEditor);
  addEventListener("keydown", (e) => { if (editing && e.code === "Escape") { e.preventDefault(); closeLayoutEditor(); } }, true);
  addEventListener("resize", () => { if (editing) paint(); });
}
