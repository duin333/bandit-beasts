// Bộ điều phối UI (Router & Event wiring) — từng màn hình và component đã tách riêng vào ui/screens/ & ui/components/.
import type { S2C } from "@bb/shared";
import { menuMusic, setVolumes, sfx } from "../engine/audio";
import { initPickFx } from "../engine/pickfx";
import {initGlobalBottomBar,refreshGlobalBottomBar} from './components/GlobalBottomBar';
import { capturingKey } from "../state/keybinds";
import { settings } from "../state/settings";
import { $, onDraftSaved, setUiHost, uiHost, type Host, type Lobby } from "./dom";
import { hydrateIcons } from "./icons";
import { openWalletPicker } from "./components/Modal";
import { refreshHub, setOnHubRefresh, setPing } from "./screens/HomeHub";
import { nextPlayStep, prevPlayStep, renderPlayStep, resetPlayStep, startQuick } from "./screens/PlayWizard";
import type { ProfileTab } from "./screens/ProfileScreen";
let profileMod: Promise<typeof import("./screens/ProfileScreen")> | null = null;
const loadProfile = () => (profileMod ??= import("./screens/ProfileScreen"));
import { fromLive, openFind, openLive, renderFind, renderLive, setFindTab, setFromLive, setLive as setLiveData, setLiveTab, setRooms as setRoomsData, stopRoomPolling, type FindTab } from "./screens/RoomsHub";
import { renderSettings, setSettingsTab, setSettingsTarget } from "./screens/SettingsScreen";
import { clearLobbyState, endVote, getLobby, nextMatchSoon, renderMapVote, setLobbyData } from "./screens/LobbyScreen";

export type { Host };
export { getDraft } from "./dom";
export { openWalletPicker, refreshHub, setPing, endVote, nextMatchSoon, fromLive };

let stack: string[] = ["title"];
let current = "title";
let lastHover: Element | null = null;

export const currentScreen = () => current;

export function go(id: string, push = true) {
  if (push && current !== id) stack.push(id);
  current = id;
  uiHost().only(id);
  stopRoomPolling();
  const menu = ["title", "play", "mapVoteScr", "profileScr", "find", "live", "shopScr", "chalScr", "invScr", "marketScr", "settings", "guide", "lobby"].includes(id);
  const menu2d = ["title", "play", "mapVoteScr", "find", "live", "chalScr", "invScr", "marketScr", "settings", "guide", "lobby"].includes(id);
  document.body.classList.toggle("bb-menu-2d-bg", menu2d);
  uiHost().setShowcase(menu);
  menuMusic(menu);
  document.dispatchEvent(new CustomEvent("bb:screen", { detail: id }));
  if (id === "title") { stack = ["title"]; refreshHub(); }
  if (id === "play") renderPlayStep();
  if (id === "profileScr") void loadProfile().then((m) => { if (current === "profileScr") m.renderProfile(); });
  if (id === "find") openFind();
  if (id === "live") openLive();
  if (id === "settings") renderSettings();
}

export function back() {
  if (current === "lobby" || current === "end" || current === "mapVoteScr") return;
  if (current === "play" && prevPlayStep()) return;
  stack.pop();
  go(stack[stack.length - 1] ?? "title", false);
}

export function setRooms(m: Extract<S2C, { t: "rooms" }>) { setRoomsData(m, current); }
export function setLive(m: Extract<S2C, { t: "live" }>) { setLiveData(m, current); }

export function showLobby(m: Lobby) {
  if ($("lobby").classList.contains("hidden") && $("mapVoteScr").classList.contains("hidden")) {
    stack = ["title"];
    current = "lobby";
    uiHost().only("lobby");
    uiHost().setShowcase(true);
    menuMusic(true);
    stopRoomPolling();
  }
  if (current === "lobby") document.body.classList.toggle("bb-menu-2d-bg", !m.room.lineupEndsAt);
  setLobbyData(m);
}

export function showMapVote(m: Extract<S2C, { t: "mapVote" }>) {
  if (!m.auto && m.options.length === 0 && current === "mapVoteScr") {
    endVote();
    go("lobby", false);
    return;
  }
  renderMapVote(m, current, () => {
    current = "mapVoteScr";
    document.body.classList.add("bb-menu-2d-bg");
    uiHost().only("mapVoteScr");
  });
}

export function initUI(h: Host) {
  setUiHost(h);
  initGlobalBottomBar();
  onDraftSaved(refreshGlobalBottomBar);
  onDraftSaved(refreshHub);
  setOnHubRefresh(() => { refreshGlobalBottomBar(); if (current === "profileScr") void loadProfile().then((m) => { if (current === "profileScr") m.renderProfile(); }); });
  setVolumes(settings.master, settings.sfx, settings.music);
  hydrateIcons();
  initPickFx();
  addEventListener("bb:loadout", refreshHub);
  addEventListener("bb:account", refreshHub);

  document.addEventListener("pointerover", (e) => {
    const b = (e.target as HTMLElement).closest("button, .card3d, .room");
    if (b && b !== lastHover) { lastHover = b; sfx.ui.hover(); }
  });
  document.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-back], #btnLeave, #mNo, #aCancel")) sfx.ui.back();
    else if (t.closest("button, .card3d")) sfx.ui.click();
    if (t.closest("[data-quick]")) { resetPlayStep(); go("play"); return; }
    if (t.closest("[data-practice]")) { void startQuick("practice"); return; }
    const goBtn = t.closest<HTMLElement>("[data-go]");
    if (goBtn) {
      const dest = goBtn.dataset.go!;
      if (dest === "profileScr" && goBtn.dataset.ptab) {
        const tab = goBtn.dataset.ptab as ProfileTab;
        void loadProfile().then((m) => { m.setProfileTab(tab); if (current === "profileScr") m.renderProfile(); });
      }
      go(dest, dest !== "title");
      return;
    }
    if (t.closest("[data-back]")) back();
  });

  $("profileTabs").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (b) void loadProfile().then((m) => { m.setProfileTab(b.dataset.tab as ProfileTab); m.renderProfile(); }); });
  $("findTabs").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (b) { setFindTab(b.dataset.tab as FindTab); renderFind(); } });
  document.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("#liveTabs [data-tab]"); if (b) { setLiveTab(b.dataset.tab as "all" | "don" | "end"); renderLive(); } });
  $("lobbyCode").addEventListener("click", () => {
    const code = $("lobbyCode").textContent?.trim();
    if (code) navigator.clipboard?.writeText(code).then(() => h.toast(`Đã sao chép mã phòng ${code}`, "good")).catch(() => {});
  });

  const mset = $("mset");
  const openM = () => { setSettingsTarget("mTabs", "mBody"); setSettingsTab("gfx"); renderSettings(); mset.classList.remove("hidden"); document.exitPointerLock?.(); dispatchEvent(new CustomEvent("bb:mset", { detail: true })); };
  const closeM = () => { mset.classList.add("hidden"); setSettingsTarget("setTabs", "setBody"); dispatchEvent(new CustomEvent("bb:mset", { detail: false })); };
  $("hudSet").addEventListener("click", (e) => { e.stopPropagation(); openM(); });
  $("msetClose").addEventListener("click", closeM);
  $("msetLeave").addEventListener("click", () => { closeM(); h.leaveRoom(); });
  $("mTabs").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (b) { setSettingsTab(b.dataset.tab!); renderSettings(); } });
  addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement;
    if (capturingKey || t.tagName === "INPUT" || t.tagName === "TEXTAREA") return;
    if (e.code === "KeyO" && !$("hud").classList.contains("hidden")) { e.preventDefault(); mset.classList.contains("hidden") ? openM() : closeM(); }
    if (e.code === "Escape" && !mset.classList.contains("hidden")) closeM();
  });
  $("setTabs").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (b) { setSettingsTab(b.dataset.tab!); renderSettings(); } });
  $("stepNext").addEventListener("click", () => void nextPlayStep());
  $("mvLeave").addEventListener("click", () => h.leaveRoom());
  $("btnStart").addEventListener("click", () => h.send({ t: "startMapVote" }));
  $("btnReady").addEventListener("click", () => { const me = getLobby()?.players.find((p) => p.id === h.myId()); h.send({ t: "ready", on: !me?.ready }); });
  $("btnLeave").addEventListener("click", () => h.leaveRoom());
  $("btnAgain").addEventListener("click", () => h.leaveRoom());
  addEventListener("keydown", (e) => {
    if (capturingKey || (e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA") return;
    if (!$("modal").classList.contains("hidden")) return;
    if (e.code === "Escape" && ["profileScr", "find", "live", "shopScr", "chalScr", "invScr", "marketScr", "settings", "guide"].includes(current)) { e.preventDefault(); back(); }
  });
  refreshHub();
  go("title", false);
}

export function prefillCode(code: string) {
  setFindTab("code");
  go("find");
  const i = document.getElementById("fCode") as HTMLInputElement | null;
  if (i) i.value = code.toUpperCase();
}

export function afterLeft() {
  clearLobbyState();
  if (fromLive) { setFromLive(false); stack = ["title", "live"]; go("live", false); return; }
  stack = ["title"];
  go("title", false);
}
