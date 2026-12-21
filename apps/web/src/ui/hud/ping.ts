// Ping chiến thuật (G / chuột giữa / nút cảm ứng) + vòng câu chat nhanh (giữ Q rồi bấm 1–8, hoặc chạm).
// Ping chỉ đồng đội thấy; câu chat nhanh gửi theo MÃ và mỗi người tự dịch theo ngôn ngữ của mình.
import { PING_LIFE_SEC, PING_STYLE, QUICK_CHAT, QUICK_CHAT_TEXT, type C2S, type PingKind, type QuickChatId, type S2C } from "@bb/shared";
import { icon } from "../icons";
import { onSettings, settings } from "../../state/settings";
import { getLang } from "../../i18n/i18n";
import { sfx } from "../../engine/audio";
import type { GameScene } from "../../engine/scene";
import { capturingKey, keybinds, mouseCode } from "../../state/keybinds";

type PingMsg = Extract<S2C, { t: "ping" }>;
interface Live { el: HTMLElement; k: PingKind; p: [number, number, number]; until: number; from: string }
const live: Live[] = [];
let send: (m: C2S) => void = () => {};
let wheelOpen = false;
const $ = (id: string) => document.getElementById(id);
const LANG_IDX = { vi: 0, en: 1, zh: 2, ja: 3, ko: 4 } as const;
export const qcText = (c: QuickChatId) => QUICK_CHAT_TEXT[c][LANG_IDX[getLang()]];

export function addPing(m: PingMsg) {
  const root = $("pings"); if (!root) return;
  for (let i = live.length - 1; i >= 0; i--) if (live[i].from === m.from) { live[i].el.remove(); live.splice(i, 1); } // mỗi người chỉ 1 ping cùng lúc
  const st = PING_STYLE[m.k];
  const el = document.createElement("div");
  el.className = "ping";
  el.style.setProperty("--c", st.color);
  el.innerHTML = `<i class="pi">${icon(st.icon, 26)}</i><small></small>`;
  (el.lastChild as HTMLElement).textContent = m.name;
  root.appendChild(el);
  live.push({ el, k: m.k, p: m.p, until: performance.now() + PING_LIFE_SEC * 1000, from: m.from });
  if (settings.showPings) sfx.ui.select(); // tắt hiện ping thì cũng tắt tiếng
}
export function clearPings() { for (const l of live) l.el.remove(); live.length = 0; }

/** Gọi mỗi frame: đặt icon theo vị trí chiếu của điểm ping; ngoài màn hình thì dán vào mép */
export function drawPings(gs: GameScene, me: [number, number, number] | null) {
  const now = performance.now(), vis = settings.showPings ? "" : "none";
  for (let i = live.length - 1; i >= 0; i--) {
    const l = live[i];
    if (now > l.until) { l.el.remove(); live.splice(i, 1); continue; }
    const s = gs.project(l.p[0], l.p[1] + 1.2, l.p[2]);
    const pad = 36;
    let x = s.x, y = s.y;
    if (s.behind) { x = innerWidth - x; y = innerHeight - 40; }
    x = Math.max(pad, Math.min(innerWidth - pad, x)); y = Math.max(pad + 40, Math.min(innerHeight - 80, y));
    l.el.style.display = vis;
    l.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    l.el.style.opacity = String(Math.min(1, (l.until - now) / 800));
    const d = me ? Math.round(Math.hypot(me[0] - l.p[0], me[2] - l.p[2])) : 0;
    l.el.dataset.d = `${d}m`;
  }
}

// ---- Treo thưởng (V4 §3.3): vương miện 👑 trên đầu người bị treo thưởng ----
let bountyIds = new Set<string>();
const crowns = new Map<string, HTMLElement>();
export function setBounty(ids: string[]) { bountyIds = new Set(ids); }
export function clearBounty() { bountyIds.clear(); for (const el of crowns.values()) el.remove(); crowns.clear(); }
export function drawBounty(gs: GameScene, players: { id: string; p: [number, number, number]; dead?: boolean; invis?: boolean }[], myTeamIds: Set<string>) {
  const root = $("pings"); if (!root) return;
  for (const [id, el] of crowns) if (!bountyIds.has(id)) { el.remove(); crowns.delete(id); }
  for (const pl of players) {
    if (!bountyIds.has(pl.id) || pl.dead || (pl.invis && !myTeamIds.has(pl.id))) { crowns.get(pl.id)?.remove(); crowns.delete(pl.id); continue; }
    let el = crowns.get(pl.id);
    if (!el) { el = document.createElement("div"); el.className = "crown"; el.innerHTML = icon("crown", 20); root.appendChild(el); crowns.set(pl.id, el); }
    el.dataset.foe = myTeamIds.has(pl.id) ? "0" : "1"; // kẻ địch bị treo thưởng → viền đỏ hơn
    const s = gs.project(pl.p[0], pl.p[1] + 3.1, pl.p[2]);
    el.style.display = s.behind || !settings.showBounty ? "none" : "";
    el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
  }
}

function buildWheel() {
  let w = $("qcWheel");
  if (!w) { w = document.createElement("div"); w.id = "qcWheel"; w.className = "hidden"; document.body.appendChild(w); }
  w.innerHTML = QUICK_CHAT.map((c, i) => `<button data-qc="${c}"><kbd>${i + 1}</kbd><span></span></button>`).join("");
  w.querySelectorAll<HTMLElement>("button").forEach((b) => {
    (b.lastChild as HTMLElement).textContent = qcText(b.dataset.qc as QuickChatId);
    const go = (e: Event) => { e.preventDefault(); e.stopPropagation(); sendQc(b.dataset.qc as QuickChatId); toggleWheel(false); };
    b.addEventListener("click", go); b.addEventListener("touchstart", go, { passive: false });
  });
}
export function sendQc(c: QuickChatId) { send({ t: "qc", code: c }); }
export function toggleWheel(on: boolean) {
  wheelOpen = on;
  if (on) buildWheel(); // dựng lại để theo ngôn ngữ hiện tại
  $("qcWheel")?.classList.toggle("hidden", !on);
}

export function initPing(s: (m: C2S) => void, gs: GameScene, ctx: () => { inMatch: boolean; team: number; spectator: boolean }) {
  send = s;
  const doPing = () => { const c = ctx(); if (!c.inMatch || c.spectator) return; const a = gs.pingAim(c.team); if (a) send({ t: "ping", k: a.k, p: a.p }); };
  const typing = (e: Event) => (e.target as HTMLElement)?.tagName === "INPUT";
  addEventListener("keydown", (e) => {
    const c = ctx(); if (capturingKey || !c.inMatch || c.spectator || typing(e)) return;
    if (e.code === keybinds.ping && !e.repeat) doPing();
    else if (e.code === keybinds.qc && !e.repeat) toggleWheel(true);
    else if (wheelOpen && /^(Digit|Numpad)[1-8]$/.test(e.code)) { sendQc(QUICK_CHAT[Number(e.code.slice(-1)) - 1]); toggleWheel(false); e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  addEventListener("keyup", (e) => { if (e.code === keybinds.qc) toggleWheel(false); });
  addEventListener("blur", () => toggleWheel(false));
  addEventListener("mousedown", (e) => { if (!capturingKey && (e.button === 1 || mouseCode(e.button) === keybinds.ping) && ctx().inMatch) { e.preventDefault(); doPing(); } });
  const syncTouch = () => { for (const id of ["tbPing", "tbQc"]) $(id)?.classList.toggle("hidden", !settings.touchSocial); };
  syncTouch(); onSettings(syncTouch);
  $("tbPing")?.addEventListener("touchstart", (e) => { e.preventDefault(); doPing(); });
  $("tbQc")?.addEventListener("touchstart", (e) => { e.preventDefault(); toggleWheel(!wheelOpen); });
}
