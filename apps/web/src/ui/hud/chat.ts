import { tr } from "../../i18n/i18n";
// Chat + emote nhanh. Một nguồn tin nhắn, hiển thị ở 2 nơi: phòng chờ (#lobbyChat) và HUD (#chat).
// Mọi chuỗi người khác gửi chỉ đi qua textContent → không chèn được HTML.
import { addStat, loadout } from "../../state/loadout";
import { CHAT_MAX, EMOTES, emoteFrames, TEAM_COLORS, type C2S, type EmoteId, type S2C } from "@bb/shared";
import { sfx } from "../../engine/audio";
import { capturingKey, keybinds } from "../../state/keybinds";

type ChatMsg = Extract<S2C, { t: "chat" }>;
let send: (m: C2S) => void = () => {};
const lines: ChatMsg[] = [];
let hudOpen = false;

const $ = (id: string) => document.getElementById(id) as HTMLElement | null;
export const emoteSrc = (id: EmoteId) => {
  const fr = emoteFrames(id);
  return `/assets/emotes/${fr[fr.length - 1]}.png`;
};

function paintLog(box: HTMLElement | null, fade: boolean) {
  if (!box) return;
  const log = box.querySelector<HTMLElement>(".log");
  if (!log) return;
  log.replaceChildren(...lines.slice(-(fade ? 6 : 40)).map((m) => {
    const d = document.createElement("div");
    d.className = "ln";
    const n = document.createElement("b");
    n.textContent = m.name;
    n.style.color = TEAM_COLORS[m.team] ?? "#fff";
    d.append(n, document.createTextNode(" " + m.text));
    if (fade) { d.dataset.t = String(performance.now()); }
    return d;
  }));
  log.scrollTop = log.scrollHeight;
}
function paintAll() { paintLog($("lobbyChat"), false); paintLog($("chat"), true); }

export function addChat(m: ChatMsg) {
  lines.push(m); if (lines.length > 60) lines.shift();
  paintAll();
  sfx.ui.hover();
  const hud = $("chat");
  if (hud) { hud.classList.add("live"); clearTimeout((hud as any)._t); (hud as any)._t = setTimeout(() => { if (!hudOpen) hud.classList.remove("live"); }, 7000); }
}
export function clearChat() { lines.length = 0; paintAll(); }

let lastSentText = "";
let lastSentAt = 0;
function submit(input: HTMLInputElement) {
  const text = input.value.trim().slice(0, CHAT_MAX);
  input.value = "";
  if (!text) return;
  const now = performance.now();
  if (text === lastSentText && now - lastSentAt < 250) return;
  lastSentText = text;
  lastSentAt = now;
  send({ t: "chat", text });
}

export function sendEmote(id: EmoteId) { send({ t: "emote", id }); addStat("emotes"); }

// ----- bảng emote nhanh: giữ V (hoặc nút cảm ứng) rồi bấm 1–9, 0 -----
let barOpen = false;
export const emoteBarOpen = () => barOpen;
export function toggleEmoteBar(on: boolean) {
  barOpen = on;
  $("emoteBar")?.classList.toggle("hidden", !on);
}

export function initChat(s: (m: C2S) => void, getCtx: () => { inMatch: boolean }) {
  send = s;
  // phòng chờ
  const lc = $("lobbyChat");
  if (lc) {
    lc.innerHTML = `<label for="lobbyMessage">${tr("Trò chuyện phòng chờ")}</label><div class="log"></div><input id="lobbyMessage" maxlength="${CHAT_MAX}" placeholder="${tr("Chat")}" autocomplete="off" />`;
    const i = lc.querySelector("input")!;
    i.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.isComposing || e.keyCode === 229 || e.repeat) return;
      if (e.key === "Enter") { e.preventDefault(); submit(i); }
    });
  }
  // HUD: Enter mở ô nhập
  const hud = $("chat");
  if (hud) {
    hud.innerHTML = `<div class="log"></div><input maxlength="${CHAT_MAX}" autocomplete="off" class="hidden" />`;
    const i = hud.querySelector("input")!;
    const close = () => { hudOpen = false; i.classList.add("hidden"); i.blur(); hud.classList.remove("open"); setTimeout(() => { if (!hudOpen) hud.classList.remove("live"); }, 3000); };
    i.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.isComposing || e.keyCode === 229 || e.repeat) return;
      if (e.key === "Enter") { e.preventDefault(); submit(i); close(); }
      if (e.key === "Escape") close();
    });
    i.addEventListener("blur", () => { if (hudOpen) close(); });
    addEventListener("keydown", (e) => {
      if (!getCtx().inMatch || (e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.code === "Enter") {
        e.preventDefault();
        hudOpen = true; hud.classList.add("live", "open"); i.classList.remove("hidden");
        if (document.pointerLockElement) document.exitPointerLock();
        i.focus();
      }
    });
  }
  // thanh emote
  const bar = $("emoteBar");
  if (bar) {
    const build = () => {
      bar.innerHTML = loadout.emotes.map((id, n) => {
        const fr = emoteFrames(id);
        const fAttr = fr.length > 1 ? ` data-eframes="${fr.join(",")}"` : "";
        return `<button data-e="${id}" title="${(n + 1) % 10}"><img src="${emoteSrc(id)}"${fAttr} alt="" draggable="false" /><kbd>${(n + 1) % 10}</kbd></button>`;
      }).join("");
      bar.querySelectorAll<HTMLElement>("[data-e]").forEach((b) => b.addEventListener("click", () => { sendEmote(b.dataset.e as EmoteId); if (matchMedia("(pointer: coarse)").matches) toggleEmoteBar(false); }));
    };
    build(); addEventListener("bb:loadout", build);
  }
  addEventListener("keydown", (e) => {
    if (capturingKey || !getCtx().inMatch || (e.target as HTMLElement)?.tagName === "INPUT") return;
    if (e.code === keybinds.emote && !e.repeat) toggleEmoteBar(true);
    else if (barOpen && /^(Digit|Numpad)\d$/.test(e.code)) {
      const n = Number(e.code.slice(-1));
      const id = loadout.emotes[(n + 9) % 10];
      if (id) { sendEmote(id); e.stopImmediatePropagation(); }
    }
  }, true);
  $("tbEmote")?.addEventListener("touchstart", () => toggleEmoteBar(!barOpen));
  // cảm ứng không có phím Enter: nút chat mở ô nhập
  $("tbChat")?.addEventListener("touchstart", (e) => { e.preventDefault(); if (!getCtx().inMatch) return; const hud = $("chat"), i = hud?.querySelector("input"); if (hud && i) { hudOpen = true; hud.classList.add("live", "open"); i.classList.remove("hidden"); i.focus(); } });
  addEventListener("keyup", (e) => { if (e.code === keybinds.emote) toggleEmoteBar(false); });
  addEventListener("blur", () => toggleEmoteBar(false));
}
