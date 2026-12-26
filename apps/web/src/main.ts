import { stepperHtml, wireStepper } from "./ui/components/Stepper";
import { FX_SLOTS, type FxSlot } from "@bb/shared";
import {staticPreview} from './engine/preview-manifest';
import {RoomVoice} from './services/room-voice';
import {resultWon,resultSlotName} from './ui/end-result';
import {setupPodium} from './ui/screens/Podium';
import {FriendsPanel} from './ui/components/FriendsPanel';
import {getLobby} from './ui/screens/LobbyScreen';
import { FX_SLOT_INFO } from "./ui/components/FxSlots";
import { initRagdoll } from "./engine/ragdoll";
import { initI18n } from "./i18n/i18n";
import { MOBILE_EVENT_HINTS } from "./i18n/mobile-copy";
import { MAPS as MAPS_DBG_X } from "@bb/shared";
import "./styles/index.css";
import { CreatorPanel } from "./ui/screens/CreatorPanel";
import { setCapturingKey } from "./state/keybinds";

// Tách chế độ giao diện Desktop (body.ui-desktop) và Mobile (body.ui-mobile) hoàn toàn độc lập
function syncDeviceUi() {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const mobile = coarse || (innerHeight <= 540 && innerWidth <= 980);
  document.body.classList.toggle("ui-mobile", mobile);
  document.body.classList.toggle("ui-desktop", !mobile);
  const hudOn = !document.getElementById("hud")?.classList.contains("hidden");
  if (hudOn) {
    document.getElementById("touch")?.classList.toggle("hidden", !mobile || spectator);
    input.syncPointerLockHint();
  }
}
// Chặn bôi đen & sao chép ngoài ô nhập liệu (tránh bôi đen nhầm khi kéo xoay thú / chơi game)
document.addEventListener("selectstart", (e) => {
  const el = e.target as HTMLElement | null;
  if (el?.closest("input,textarea,[contenteditable='true']")) return;
  e.preventDefault();
});
document.addEventListener("copy", (e) => {
  const el = document.activeElement as HTMLElement | null;
  if (el?.closest("input,textarea,[contenteditable='true']")) return;
  e.preventDefault();
});

// Chạy animation cho các emote chuỗi nhiều khung hình (vd: dots1 → dots2 → dots3) trong Cửa hàng & Thanh emote
let emoteAnimTick = 0;
setInterval(() => {
  emoteAnimTick++;
  document.querySelectorAll<HTMLImageElement>("img[data-eframes]").forEach((img) => {
    const fr = img.dataset.eframes!.split(",");
    img.src = `/assets/emotes/${fr[emoteAnimTick % fr.length]}.png`;
  });
}, 420);
import { addStat, grantAdminCosmetics, grantOwned, mergeServerStats, isUnlocked, unlockText, loadout, setFrame, setFx, toggleEmote, emoteAvail, probeEmotes } from "./state/loadout";
import { awardMatch, buyAnimalWithCoins, getLevelInfo, getUserAvatar, grantAdminProgress, grantReward, isAnimalUnlocked, prog } from "./state/progression";
import { initChat, addChat, clearChat, toggleEmoteBar } from "./ui/hud/chat";
import { mountGuide } from "./i18n/guide/guide";
import { tr } from "./i18n/i18n";
import { fetchReplay, openReplay, startKillcam } from "./net/replay";
import { Spectator } from "./ui/hud/spectator";
import { isLegacyRendererRequested, mountR3fGameCanvas } from "./r3f/GameCanvas";
import {modeScoreMarkup,renderModeStatus} from './ui/hud/mode-hud';
import {englishName} from './i18n/i18n';
import './styles/shop-showcase.css';
import { ANIMAL_SKILLS, DONATE, regionOfTz, donateMemo, donateSplit, registerCustomMap, type DonatePack, type Snapshot } from "@bb/shared";
import { mountCustomMapPanel } from "./ui/hud/custommap-ui";
import { applyMatchStats, mergeServerProg, renderAlbum, renderChallenges } from "./ui/screens/challenges";
import { cancelWheelSpin, initInventory, playCsgoUnbox, playWheelSpin, renderInventory, setInvTab, setInventoryData, type InventoryTab } from "./ui/screens/InventoryScreen";
import { initMarket, renderMarket, setMarketHistory, setMarketListings, setMarketMount, setMarketOffers, setMarketTab } from "./ui/screens/MarketScreen";
import { renderFunAwards } from "./ui/screens/FunAwards";
import { addPing, clearBounty, clearPings, drawBounty, drawPings, initPing, qcText, setBounty } from "./ui/hud/ping";
import {
  PRACTICE_MAP, activeEscapeGate, mapForMode, withMatchSweepers, ANIMALS, ANIMAL_PRICES, AUGMENTS, CRATE_BY_ID, ITEM_BY_ID, RARITY_META, SOLANA_KEYS, itemSocket, keyBuyMemo, marketBuyMemo, cosUnlock, cosMemo, type CosKind, EMOTES, EMOTE_EXTRA, emoteFrames, EVENTS, FRAMES, FX, frameCss, type FrameId, type FxId, type EmoteId, type EquippedLootVisual, type LootRarity, MAPS, OBJECTIVE, SKINS, skinMemo, type EquipSkin, type SkinId, TEAM_COLORS, TEAM_NAMES, quadraticCost,
  type AnimalId, type CardView, type EventId, type FeatureProfile, type MapId, type ModeId, type S2C, type TeamFormat,
} from "@bb/shared";
import { GameScene } from "./engine/scene";
import { animalThumb } from "./engine/thumbs";
import { Input } from "./state/input";
import { Net } from "./net/net";
import { sfx, toggleMute, menuMusic, setAudioPaused } from "./engine/audio";
import { loadModels } from "./engine/models";
import { VaultStage } from "./engine/vault-stage";
import { modeNames, shortFormat } from "./ui/mode-options";
import { getMissingMapModels, loadAssets } from "./engine/assets";
import { icon, key, medal, skillIcon } from "./ui/icons";
import { capturingKey, keybinds, keyLabel, onKeybinds, renderKeycap } from "./state/keybinds";
import { Tutorial } from "./ui/hud/tutorial";
import { initLayout } from "./ui/hud/layout";
import { Predictor } from "./net/predict";
import * as ui from "./ui/ui";
import { draft, esc, saveDraft } from "./ui/dom";
import { onSettings, saveSettings, setThermal, settings, TEAM_SYMBOLS } from "./state/settings";
import { getServerHttpUrl, hideSplash, initMobileRuntime } from "./services/mobile";
import { airdropDevnet, castVoteOnchain, connectWallet, disconnectWallet, explorerUrl, getSavedWallet, donateOnchain, payDonation, payWithMemo, sendPaidVote, signSiws, trySilentConnect } from "./services/wallet";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const show = (id: string, on = true) => $(id).classList.toggle("hidden", !on);
const screens = ["title", "play", "mapVoteScr", "profileScr", "find", "live", "shopScr", "chalScr", "invScr", "marketScr", "settings", "guide", "lobby", "hud", "end", "touch"];
let endRevealTimer = 0;
const only = (...ids: string[]) => {
  if (ids.includes("hud")) document.body.classList.remove("bb-menu-2d-bg");
  window.clearTimeout(endRevealTimer);
  if (ids.includes("hud") !== !$("hud").classList.contains("hidden")) $("toasts").replaceChildren();
  screens.forEach((s) => show(s, ids.includes(s)));
  if(!ids.includes('lobby'))gs.setLobbyPlayers(null);
  if (!ids.includes('hud')) finishMatchLoad?.();
  document.dispatchEvent(new CustomEvent('bb:screens',{detail:ids}));
};

const useLegacyRenderer = isLegacyRendererRequested();
const gameCanvasEl = $("game") as HTMLCanvasElement;
const gs = new GameScene(gameCanvasEl, !useLegacyRenderer);
const renderPodium = setupPodium(gs);
if (useLegacyRenderer) {
  window.__BB_RENDER_INFO = { backend: "legacy", reactRenders: 0, contextSwitches: 0, ready: true };
} else {
  mountR3fGameCanvas(gameCanvasEl, gs);
}
if (location.search.includes("menuedit")) void gs.loadMenu();
(window as any).__gs = gs; (window as any).__MAPS = MAPS_DBG_X; (window as any).__getMissingMapModels = getMissingMapModels;
const input = new Input($("game"), gs, (on) => show("clickToPlay", on));
function syncMatchInput() {
  input.enabled = playing && !spectator && !aug && !creatorPanel.isOpen && $("mset").classList.contains("hidden");
}
addEventListener("bb:mset", syncMatchInput);
$("clickToPlay").addEventListener("click", () => void input.requestLook());
addEventListener("orientationchange", () => input.clearTouch());
$("skillBtn").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); input.triggerSkill(); });
const net = new Net();
const creatorPanel = new CreatorPanel(m => net.send(m), syncMatchInput, () => { if (wallet) net.send({ t: "siwsNonce" }); else void walletAction(); });
const pred = new Predictor();
document.addEventListener("visibilitychange", () => { // tab ẩn: dừng âm thanh; quay lại: bỏ bộ đệm cũ để không giật
  setAudioPaused(document.hidden);
  if (document.hidden) input.clearTouch();
  else { gs.flushSnapshots(); pred.resync(); }
});
document.addEventListener("bb:ctx", (e) => toast((e as CustomEvent<string>).detail === "lost" ? "Mất kết nối đồ hoạ, đang thử khôi phục…" : "Đồ hoạ đã khôi phục", (e as CustomEvent<string>).detail === "lost" ? "warn" : "good"));
function showOverlayLink(code: string, key: string) {
  const url = `${location.origin}/overlay.html?code=${code}&key=${key}`;
  navigator.clipboard?.writeText(url).then(() => toast(tr("Đã chép link overlay OBS"), "good"), () => void prompt(tr("Link overlay OBS"), url));
  if (!navigator.clipboard) void prompt(tr("Link overlay OBS"), url);
}
// T7: máy nóng/quá tải kéo dài → tự bật chế độ chống nóng (một lần mỗi phiên) + dùng Compute Pressure API nếu trình duyệt có
{
  let hotAsked = false;
  const hot = () => {
    if (hotAsked || settings.thermal || !matchMedia("(pointer:coarse)").matches) return;
    hotAsked = true;
    setThermal(true);
    const notify = () => toast(tr("Máy có vẻ đang nóng hoặc quá tải: đã bật Chế độ chống nóng (có thể tắt trong Cài đặt)"), "warn");
    if ($("loadbar").classList.contains("done")) notify();
    else document.addEventListener("bb:vault-closed", notify, { once: true });
  };
  gs.onHot = hot;
  const PO = (globalThis as unknown as { PressureObserver?: new (cb: (r: { state: string }[]) => void) => { observe(src: string): Promise<void> } }).PressureObserver;
  try { if (PO) void new PO((rs) => { if (rs.some((r) => r.state === "serious" || r.state === "critical")) hot(); }).observe("cpu").catch(() => {}); } catch { /* không hỗ trợ */ }
}
const tut = new Tutorial($("tutor"), () => input.isTouch, () => toast(tr("Hoàn thành hướng dẫn!"), "good"));
const spec = new Spectator(gs, (m) => net.send(m), () => (gs.mapDef.vaults as [number, number, number][]));
spec.walletOk = () => !!wallet;
document.addEventListener("bb:donate", (e) => void doDonate((e as CustomEvent).detail));
async function doDonate(d: { pack: DonatePack; msg: string; event?: EventId; cfg: { matchId: string; open: boolean; hostPct: number; hasHost: boolean; host: string | null; treasury: string | null; program: string | null; cdLeft?: number } | null }) {
  if (!wallet) return void walletAction();
  const c = d.cfg;
  if (!c?.open || !c.treasury) return toast(tr("Phòng đang không nhận donate"), "warn");
  if (!profile?.shop.paid) return toast(tr("Donate không khả dụng ở chế độ này"), "warn");
  if ((d.pack === "call" || d.pack === "now") && (c.cdLeft ?? 0) > 0) return toast(`Sự kiện Donate đang hồi chiêu (${c.cdLeft}s nữa)`, "warn");
  spec.setDonateBusy(true);
  let nonce: string | undefined;
  try {
    const total = DONATE.packs[d.pack].lamports, sp = donateSplit(total, c.hostPct, c.hasHost && c.host !== wallet);
    nonce = await getDonateQuote(c.matchId, d);
    toast(tr("Đang ký giao dịch…"), "info");
    if (c.program) { // K9: chương trình chia tiền + phát sự kiện, đồng thời gửi chữ ký fallback phòng khi onLogs rớt
      const signature = await donateOnchain({ program: c.program, treasury: c.treasury, host: c.host, matchId: c.matchId, pack: d.pack, nonce, hostPct: c.hostPct });
      toast(tr("Đã xác nhận trên chain, đang kích hoạt…"), "info");
      net.send({ t: "donate", pack: d.pack, nonce, signature, msg: d.msg.slice(0, DONATE.msgMax), event: d.event, onchain: true });
      return;
    }
    const signature = await payDonation({ treasury: c.treasury, host: c.host, treasuryLamports: sp.treasury, hostLamports: sp.host, memo: donateMemo(c.matchId, d.pack, nonce) });
    toast(tr("Đang xác minh…"), "info");
    net.send({ t: "donate", pack: d.pack, nonce, signature, msg: d.msg.slice(0, DONATE.msgMax), event: d.event });
  } catch (err) {
    // Phantom reports an explicit user rejection before submitting a transaction.
    if (nonce && (err as { code?: number } | null)?.code === 4001) net.send({ t: "donateQuoteCancel", nonce, pack: d.pack });
    toast((err as Error).message, "warn");
  }
  finally { spec.setDonateBusy(false); }
}
setInterval(() => spec.tickSecond(), 1000);
const fid = (() => { try { let f = localStorage.getItem("bb_fid"); if (!f) { f = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem("bb_fid", f); } return f; } catch { return ""; } })();
spec.getFid = () => fid;
const explicitRef = (new URLSearchParams(location.search).get("ref") ?? "").trim().toUpperCase();
try {
  if (/^[A-Z0-9_]{3,16}$/.test(explicitRef)) { localStorage.setItem("bb.ref", explicitRef); localStorage.setItem("bb.refAt", String(Date.now())); }
} catch { /* storage can be disabled */ }
function bindSavedReferral() {
  try {
    const code = localStorage.getItem("bb.ref"), at = Number(localStorage.getItem("bb.refAt"));
    if (code && /^[A-Z0-9_]{3,16}$/.test(code) && at > 0 && Date.now() - at < 30 * 86_400_000) net.send({ t: "creatorBindRef", code, fid, renew: explicitRef === code });
    else { localStorage.removeItem("bb.ref"); localStorage.removeItem("bb.refAt"); }
  } catch { /* optional referral */ }
}
let pendingDropId: string | null = new URLSearchParams(location.search).get("drop")?.trim() || null;
function syncRoomEquipped(items: { itemId: string; rarity: LootRarity; equipped: boolean; serialNo?: number | null; maxSupply?: number | null; streamerTag?: string | null }[]) {
  const eq = items.find((x) => x.equipped);
  const vis: EquippedLootVisual | null = eq
    ? { itemId: eq.itemId, rarity: eq.rarity, socket: itemSocket(eq.itemId), serialNo: eq.serialNo, maxSupply: eq.maxSupply, streamerTag: eq.streamerTag }
    : null;
  gs.roomEquipped = vis;
}
gs.override = () => {
  const pos = pred.renderPos();
  return pos ? { pos, yaw: input.bodyYawNow() } : null;
};

let myId = "";
let lastFoamAmmo = -1;
let skillReadyAt = 0;
let skillCdDur = 10;
let skillAnimal: AnimalId | "" = "";
let lastMatchAnimal: AnimalId | "" = "";
let lastMatchSteals = 0;
let lastMatchDazes = 0;
let resumeInfo: { code: string; token: string } | null = (() => {
  try { const r = JSON.parse(sessionStorage.getItem("bb.resume") ?? "null"); return r?.code && r?.token ? r : null; } catch { return null; }
})();
const saveResume = (r: { code: string; token: string } | null) => {
  resumeInfo = r;
  try { r ? sessionStorage.setItem("bb.resume", JSON.stringify(r)) : sessionStorage.removeItem("bb.resume"); } catch { /* bỏ qua */ }
};
let profile: FeatureProfile | null = null;
let wallet: string | null = getSavedWallet()?.address ?? null;
let treasury: string | null = null;
let cluster = "devnet";
let spectator = false;
const serverHttp = () => getServerHttpUrl();
let lobbyIsHost = false;
let lastCustomId = "";
$("btnLike").addEventListener("click", () => { if (lastCustomId) { net.send({ t: "likeMap", id: lastCustomId }); $("btnLike").classList.add("hidden"); } });
const cmap = mountCustomMapPanel($("cmapPanel"), {
  send: (m) => net.send(m), isHost: () => lobbyIsHost,
  fetchTop: async () => (await fetch(`${serverHttp()}/api/custommaps`)).json(),
});
// ---- Killcam + replay ----
const kcBuf: Snapshot[] = [];
let wasDead = false, kcStop: (() => void) | null = null;
let killerHint = ""; // server báo ai đã đánh cú cuối trước khi mình rơi
function beginKillcam(at: [number, number, number], now: number) {
  // Kẻ tấn công = kẻ địch tiến sát mình nhất trong ~1.5s cuối (không chỉ khung hình cuối, vì kẻ đó có thể đã lùi/đã chết)
  const last = kcBuf[kcBuf.length - 1];
  const mine = last?.players.find((p) => p.id === myId);
  const best0: Record<string, number> = {};
  for (const s of kcBuf) {
    if (now - s.time > 1.5) continue;
    const me = s.players.find((p) => p.id === myId);
    const mx = me?.p[0] ?? at[0], mz = me?.p[2] ?? at[2];
    for (const p of s.players) {
      if (p.team === (mine?.team ?? myTeam) || p.id.startsWith("decoy") || p.id === myId) continue;
      const d = Math.hypot(p.p[0] - mx, p.p[2] - mz);
      if (best0[p.id] === undefined || d < best0[p.id]) best0[p.id] = d;
    }
  }
  let best: { id: string; d: number } | null = null;
  if (killerHint && kcBuf.some((s) => s.players.some((p) => p.id === killerHint))) best = { id: killerHint, d: 0 }; // server biết người đánh thật
  else for (const [id, d] of Object.entries(best0)) if (!best || d < best.d) best = { id, d };
  if (!best || best.d > 9) return; // không có kẻ địch gần: rơi tự nhiên, không phát lại
  const frames = kcBuf.filter((s) => now - s.time <= 4.2);
  if (frames.length < 8) return;
  kcStop = startKillcam(gs, frames, best.id, () => { kcStop = null; });
}
let replayExit: (() => void) | null = null;
let lastReplayId = "";
let replayGen = 0; // tăng mỗi khi trận mới bắt đầu: replay đang tải dở sẽ bị bỏ
/** Đóng replay/killcam đang mở (hiệp mới, trận mới) */
function closePlayers() {
  replayGen++;
  const r = replayExit; replayExit = null; r?.();
  const k = kcStop; kcStop = null; k?.();
  kcBuf.length = 0; wasDead = false;
}
$("btnReplay").addEventListener("click", async () => {
  if (!lastReplayId || replayExit) return;
  const b = $("btnReplay"); b.setAttribute("disabled", "");
  const gen = replayGen;
  try {
    const data = await fetchReplay(lastReplayId);
    if (gen !== replayGen || playing) { b.removeAttribute("disabled"); return; } // hiệp mới đã bắt đầu trong lúc tải
    only(); // ẩn mọi màn, chỉ còn thanh replay
    if (data.truncated) toast(tr("Replay quá dài nên một phần đã bị lược bớt"), "warn");
    replayExit = openReplay(gs, data, () => { replayExit = null; only("end"); });
  } catch (e) { console.warn("replay", e); only("end"); toast(`Không mở được replay: ${(e as Error).message}`, "warn"); }
  b.removeAttribute("disabled");
});
let playing = false;
let target = 1000;
let duration = 600;
let matchTeamFormat: TeamFormat = "squad";
let seedCommit = "";
let myTeam = 0;
let aug: { cards: CardView[]; endsAt: number; totalMs: number; phase: number; tier: string; pick?: string; tally: Record<string, number> } | null = null;
let ev: { options: EventId[]; endsAt: number; totalMs: number; pick?: EventId; matchId: string; window: number; treasury: string | null; program: string | null; round: string | null } | null = null;
const activeEffects = new Map<string, { name: string; icon: string; tier?: string }>();

/** Bỏ emoji/ký hiệu hình ảnh khỏi chuỗi (server cũ còn gửi kèm) → giao diện chỉ có chữ + icon SVG */
const plain = (s: string) => s.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s{2,}/g, " ").trim();

// ---------- Toast & Livestream Donate Alert ----------
function showDonateAlert(who: string, title: string, msg?: string) {
  document.getElementById("donateAlert")?.remove();
  const el = document.createElement("div");
  el.id = "donateAlert";
  el.className = "donate-alert";
  el.innerHTML = `<div class="da-top">${icon("star", 18)} <b>${plain(who)}</b> <span>${plain(title)}</span></div>${msg ? `<div class="da-msg">“${plain(msg)}”</div>` : ""}`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("out"), 4200);
  setTimeout(() => el.remove(), 4700);
}
// ---- Hiệu ứng viền màn hình + banner nhận diện trực quan Sự kiện Hỗn loạn đang hoạt động ----
const EV_BADGE: Record<EventId, { icon: string; cls: string }> = {
  wind:           { icon: "bars", cls: "ev-wind" },
  quake:          { icon: "warn", cls: "ev-quake" },
  ice_floor:      { icon: "star", cls: "ev-ice" },
  low_grav:       { icon: "globe", cls: "ev-grav" },
  turbo_rush:     { icon: "power", cls: "ev-turbo" },
  mega_knockback: { icon: "fist", cls: "ev-kb" },
  fog:            { icon: "eye", cls: "ev-fog" },
  big_head:       { icon: "user", cls: "ev-big" },
  foam_drop:      { icon: "target", cls: "ev-foam" },
  treasure_rush:  { icon: "diamond", cls: "ev-gold" },
  coin_rain:      { icon: "coin", cls: "ev-gold" },
};
const liveEvents = new Map<EventId, number>(); // EventId -> timestamp kết thúc (ms)
let evFxRoot: HTMLElement | null = null;
function ensureEvFxRoot(): HTMLElement {
  if (!evFxRoot) {
    evFxRoot = document.createElement("div");
    evFxRoot.id = "eventFxOverlay";
    evFxRoot.className = "hidden";
    evFxRoot.innerHTML = `<div class="evfx-vignette"></div><div class="evfx-streaks"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="evfx-banners"></div>`;
    document.body.appendChild(evFxRoot);
  }
  return evFxRoot;
}
function syncEventOverlay() {
  const root = ensureEvFxRoot();
  const now = performance.now();
  for (const [id, until] of liveEvents) if (now >= until) liveEvents.delete(id);
  if (!playing || liveEvents.size === 0) {
    root.className = "hidden";
    return;
  }
  const activeIds = [...liveEvents.keys()];
  const classes = activeIds.map((id) => EV_BADGE[id]?.cls).filter(Boolean);
  root.className = classes.join(" ");
  const banners = root.querySelector<HTMLElement>(".evfx-banners")!;
  banners.innerHTML = activeIds.map((id) => {
    const def = EVENTS[id];
    const b = EV_BADGE[id];
    const left = Math.max(1, Math.ceil(((liveEvents.get(id) ?? now) - now) / 1000));
    return `<div class="evfx-pill ${b.cls}"><span class="evfx-emo">${icon(b.icon, 15)}</span><b>${tr(def.name)}</b><span class="evfx-desc">${tr(def.desc)}</span><em class="evfx-sec">${left}s</em></div>`;
  }).join("");
}
function startEventFx(id: EventId) {
  const dur = Math.max(3, EVENTS[id]?.durationSec ?? 20);
  liveEvents.set(id, performance.now() + dur * 1000);
  if (id === "ice_floor") pred.iceFloor = true;
  if (id === "turbo_rush") pred.turboRush = true;
  if (id === "low_grav") pred.lowGrav = true;
  gs.setEvent(id, true);
  syncEventOverlay();
}
function stopEventFx(id: EventId) {
  liveEvents.delete(id);
  if (id === "ice_floor") pred.iceFloor = false;
  if (id === "turbo_rush") pred.turboRush = false;
  if (id === "low_grav") pred.lowGrav = false;
  gs.setEvent(id, false);
  syncEventOverlay();
}
function clearEventFx() {
  liveEvents.clear();
  pred.iceFloor = false;
  pred.turboRush = false;
  pred.lowGrav = false;
  syncEventOverlay();
}
setInterval(() => { if (liveEvents.size > 0) syncEventOverlay(); }, 500);
function toast(msg: string, kind: "info" | "warn" | "good" = "info") {
  const lane = $("toasts");
  const text = plain(msg);
  const inMatch = !$("hud").classList.contains("hidden");
  if (inMatch && (lane.firstElementChild?.textContent === text ||
    (kind !== "warn" && lane.firstElementChild?.classList.contains("warn")))) return;
  const el = document.createElement("div");
  el.className = `toast ${kind}${inMatch ? " k-panel" : ""}`;
  el.textContent = text;
  if (kind === "warn" && msg.includes("🚨")) sfx.alarm();
  if (inMatch) lane.replaceChildren(el);
  else lane.prepend(el);
  setTimeout(() => el.remove(), inMatch ? 2600 : 3500);
  while (lane.children.length > 5) lane.lastChild!.remove();
}

let connectionNoticeTimer: number | undefined;
let awaitingMatchResume = false;
function showReconnecting() {
  if (connectionNoticeTimer !== undefined || !$("connectionStatus").classList.contains("hidden")) return;
  connectionNoticeTimer = window.setTimeout(() => {
    connectionNoticeTimer = undefined;
    $("connectionText").textContent = tr("Đang kết nối lại…");
    show("connectionStatus");
  }, 650);
}
function clearReconnecting() {
  window.clearTimeout(connectionNoticeTimer);
  connectionNoticeTimer = undefined;
  show("connectionStatus", false);
  $("connectionText").textContent = "";
}

// ---------- Skin NFT & Chế độ ?admin test ----------
if (new URLSearchParams(location.search).has("admin")) {
  try { sessionStorage.setItem("bb.admin", "1"); } catch { /* ignore */ }
}
const isAdminMode = new URLSearchParams(location.search).has("admin") || (() => {
  try { return sessionStorage.getItem("bb.admin") === "1"; } catch { return false; }
})();
if (isAdminMode) {
  grantAdminProgress();
  grantAdminCosmetics();
}
const ownedKey = () => `bb.skins.${wallet}`;
const owned = (): EquipSkin[] => {
  if (isAdminMode) return (Object.keys(SKINS) as SkinId[]).map((id) => ({ id, asset: "admin-test" }));
  try { return JSON.parse(localStorage.getItem(ownedKey()) ?? "[]"); } catch { return []; }
};
let equipped: SkinId | null = (localStorage.getItem("bb.equip") as SkinId) || null;
const equipSkin = (): EquipSkin | undefined => ((isAdminMode || wallet) && equipped ? owned().find((o) => o.id === equipped) : undefined);
let shopAnimal: AnimalId = ((localStorage.getItem("bb.animal") as AnimalId | null) ?? "bear");
let shopPreview: SkinId | undefined;
let shopTab: "beast" | "skin" | "emote" | "frame" | "trail" = "beast";
const RAR: Record<string, string> = { "Thường": "#9fb2c8", "Hiếm": "#4db3ff", "Sử thi": "#c06bff", "Huyền thoại": "#ffb020" };
/** Vật phẩm đang xem thử trong tab hiện tại (bấm thẻ = xem thử; nút trong thẻ = dùng / mua) */
let cosSel: string | undefined;
const kindOf = (): CosKind => (shopTab === "frame" ? "frame" : shopTab === "trail" ? "fx" : "emote");
let shopFxSlot: FxSlot = "body_hand";
/** Dòng trạng thái ngắn: "Có sẵn" / "Thắng 3 trận · 0/3" / "0.05 SOL" */
const stText = (k: CosKind, id: string) => unlockText(k, id).replace(" (", " · ").replace(")", "");
/** Nút duy nhất của thẻ: Dùng / Đang dùng / Mua / (ẩn nếu khóa theo nhiệm vụ) */
function cosBtn(kind: CosKind, id: string, on: boolean, onLabel = "Đang dùng", offLabel = "Dùng"): string {
  if (isUnlocked(kind, id)) return `<button data-use="${kind}:${id}" ${on && kind !== "emote" ? "disabled" : ""}>${on ? onLabel : offLabel}</button>`;
  const u = cosUnlock(kind, id);
  return u?.kind === "sol" ? `<button data-cbuy="${kind}:${id}">${icon("coin", 14)} ${u.lamports / 1e9} SOL</button>` : "";
}
/** Hàng nút của thẻ: Xem thử + hành động chính */
const cosRow = (kind: CosKind, id: string, on: boolean) => `<div class="brow"><button class="pv sq" data-pv="${kind}:${id}" title="${tr("Xem thử")}" aria-label="${tr("Xem thử")}">${icon("eye", 16)}</button>${cosBtn(kind, id, on)}</div>`;
const cosCard = (kind: CosKind, id: string, on: boolean, prev: string, name: string, rar: string, extra = "") => {
  const image = kind === "emote" ? staticPreview('shop', kind + '-' + id) : undefined;
  return `<div class="skin ${on ? "on" : ""} ${cosSel === id ? "prev" : ""} ${isUnlocked(kind, id) ? "" : "lockedc"}" data-${kind}="${id}"><div class="sw cosprev" ${extra}>${image ? `<img class="bb-shop-thumb" src="${image}" alt="" loading="lazy">` : prev}</div><b><i class="rd" style="background:${RAR[rar] ?? "#9fb2c8"}"></i>${name}</b><small>${stText(kind, id)}</small>${cosRow(kind, id, on)}</div>`;
};
/** Nội dung các tab mỹ phẩm (khung tên / hiệu ứng / emote) */
function cosHtml(): string {
  if (shopTab === "frame") return `<div class="skin ${!loadout.frame ? "on" : ""} ${cosSel === "" ? "prev" : ""}" data-frame=""><div class="sw cosprev"></div><b>${tr("Không khung")}</b><small>${tr("Mặc định")}</small><div class="brow"><button class="pv sq" data-pv="frame:" title="${tr("Xem thử")}" aria-label="${tr("Xem thử")}">${icon("eye", 16)}</button><button data-use="frame:" ${!loadout.frame ? "disabled" : ""}>${!loadout.frame ? "Đang dùng" : "Dùng"}</button></div></div>` + Object.values(FRAMES).map((f) => cosCard("frame", f.id, loadout.frame === f.id, `<span style="${frameCss(f.id)};color:#fff;font-weight:800">Bandit</span>`, f.name, f.rarity)).join("");
  if (shopTab === "trail") {
    const selected = loadout.fxSlots[shopFxSlot];
    const tabs = FX_SLOTS.map(slot => `<button type="button" class="${slot === shopFxSlot ? "on" : ""}" data-fxslot="${slot}">${icon(FX_SLOT_INFO[slot].icon, 15)} <span>${tr(FX_SLOT_INFO[slot].label)}</span>${loadout.fxSlots[slot] ? '<i class="fx-active-dot" aria-hidden="true"></i>' : ""}</button>`).join("");
    const cards = Object.values(FX).filter(f => f.slot === shopFxSlot).map(f => {
      const th = f.theme ? SKINS[f.theme] : undefined;
      const c0 = f.colors[0], c1 = f.colors[1] ?? c0, c2 = f.colors[2] ?? c1;
      const badge = th ? `<span class="fx-theme-pill" style="border-color:${th.rim}">${tr(th.name)}</span>` : "";
      const style = `style="background:radial-gradient(circle at 28% 32%,${c1}dd 0%,transparent 52%),radial-gradient(circle at 76% 72%,${c2}cc 0%,transparent 55%),linear-gradient(135deg,${c0},${c1} 55%,${c2});box-shadow:inset 0 0 14px ${c1}aa"`;
      return cosCard("fx", f.id, selected === f.id, `<span class="fx-ic-wrap">${icon(FX_SLOT_INFO[f.slot].icon, 20)}</span>${badge}`, tr(f.name), f.rarity, style);
    }).join("");
    return `<div class="seg" style="grid-column:1/-1">${tabs}</div>
      <div class="skin ${!selected ? "on" : ""}" data-fx=""><div class="sw cosprev"></div><b>${tr("Không hiệu ứng")}</b>
      <div class="brow"><button type="button" data-use="fx:" ${!selected ? "disabled" : ""}>${tr("Bỏ hiệu ứng")}</button></div></div>${cards}`;
  }
  const all = [...EMOTES, ...EMOTE_EXTRA] as string[];
  const tiles = all.map((id) => {
    const ok = emoteAvail.has(id), on = (loadout.emotes as string[]).includes(id), un = isUnlocked("emote", id) && ok;
    const fr = emoteFrames(id);
    const fAttr = fr.length > 1 ? ` data-eframes="${fr.join(",")}"` : "";
    return `<button class="etile ${on ? "on" : ""} ${un ? "" : "lk"} ${cosSel === id ? "prev" : ""}" data-emote="${id}" title="${id}">${ok ? `<img src="/assets/emotes/${fr[0]}.png"${fAttr} alt="" draggable="false" />` : "?"}${un ? "" : `<span class="lkb">${icon("lock", 11)}</span>`}</button>`;
  }).join("");
  const sel = cosSel && all.includes(cosSel) ? cosSel : undefined;
  const emoteLabel = (id: string) =>
    id.startsWith("bunny") ? `Thỏ #${id.slice(5)}` : id.startsWith("fox") ? `Cáo #${id.slice(3)}` : id.startsWith("viral") ? `Viral #${id.slice(5)}` : ({ dots: "Suy nghĩ…", drop: "Mồ hôi", sleep: "Buồn ngủ" }[id] ?? id);
  const preview=sel?staticPreview('shop','emote-'+sel):undefined;
  const info = sel ? `<div class="emsel">${preview?`<img class="bb-shop-thumb" src="${preview}" alt="">`:''}<b>${emoteLabel(sel)}</b><small>${stText("emote", sel)}</small><button class="pv" data-pv="emote:${sel}">${icon("eye", 14)} ${tr("Xem thử")}</button>${cosBtn("emote", sel, (loadout.emotes as string[]).includes(sel), "Bỏ khỏi thanh", "Thêm vào thanh")}</div>` : `<div class="emsel"><small>${tr("Chạm một emote để xem thử")}</small></div>`;
  return `<div class="small" style="grid-column:1/-1">${tr("Thanh nhanh:")} ${loadout.emotes.length}/10</div><div class="emgrid">${tiles}</div>${info}`;
}
function previewCos(kind: CosKind, id: string) {
  cosSel = id;
  if (kind === "frame") gs.setRoomFrame((id || undefined) as FrameId | undefined);
  else if (kind === "fx") gs.roomFxSlots = id ? { [shopFxSlot]: id as FxId } : {};
  else gs.previewEmote(id as EmoteId);
  renderShop();
}
function bindCos() {
  const grid = $("skins");
  grid.querySelectorAll<HTMLImageElement>('.bb-shop-thumb').forEach(image=>image.onerror=()=>{image.onerror=null;image.src='/icon.svg';});
  grid.querySelectorAll<HTMLButtonElement>("[data-fxslot]").forEach(b => b.onclick = () => { shopFxSlot = b.dataset.fxslot as FxSlot; cosSel = undefined; gs.roomFxSlots = loadout.fxSlots; renderShop(); });
  grid.querySelectorAll<HTMLElement>("[data-frame],[data-fx],[data-emote]").forEach((c) => c.onclick = () => { const k = c.hasAttribute("data-frame") ? "frame" : c.hasAttribute("data-fx") ? "fx" : "emote"; previewCos(k, c.getAttribute(`data-${k}`) ?? ""); });
  grid.querySelectorAll<HTMLButtonElement>("[data-pv]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); const [k, id] = b.dataset.pv!.split(":") as [CosKind, string]; previewCos(k, id); });
  grid.querySelectorAll<HTMLButtonElement>("[data-use]").forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const [kind, id] = b.dataset.use!.split(":") as [CosKind, string];
    if (id && !isUnlocked(kind, id)) return;
    if (kind === "frame") { setFrame((id || undefined) as FrameId | undefined); gs.setRoomFrame((id || undefined) as FrameId | undefined); }
    else if (kind === "fx") { setFx(shopFxSlot, (id || undefined) as FxId | undefined); gs.roomFxSlots = loadout.fxSlots; }
    else if (!toggleEmote(id as EmoteId)) toast(tr("Thanh nhanh có 1–10 emote"), "warn");
    cosSel = id; renderShop();
  });
  grid.querySelectorAll<HTMLButtonElement>("[data-cbuy]").forEach((b) => b.onclick = async (e) => {
    e.stopPropagation();
    const [kind, id] = b.dataset.cbuy!.split(":") as [CosKind, string]; const u = cosUnlock(kind, id);
    if (u?.kind !== "sol") return;
    if (!wallet) return void walletAction();
    if (!treasury) return toast(tr("Server chưa cấu hình kho bạc (TREASURY_PUBKEY)"), "warn");
    if (!profile?.shop.paid) return toast(tr("Cửa hàng trả phí không khả dụng ở chế độ này"), "warn");
    try {
      b.textContent = tr("Đang ký…");
      const nonce = await getPayNonce();
      const signature = await payWithMemo(treasury, u.lamports, cosMemo(kind, id, nonce));
      b.textContent = tr("Đang xác minh…");
      net.send({ t: "buyCos", kind, id, nonce, signature });
    } catch (err) { b.textContent = tr("Lỗi"); toast((err as Error).message, "warn"); }
  });
}
$("shopTabs").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (!b) return;
  shopTab = b.dataset.tab as typeof shopTab; cosSel = undefined;
  const bar = document.querySelector<HTMLElement>(".shop-animal-bar");
  if (bar) bar.style.display = shopTab === "skin" ? "" : "none";
  $("shopTabs").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
  gs.roomFxSlots = shopTab === "trail" ? loadout.fxSlots : undefined; gs.setRoomFrame(shopTab === "frame" ? loadout.frame : undefined); renderShop();
  if (shopTab === "frame") gs.setRoomFrame(loadout.frame);
});
$("saPrev")?.addEventListener("click", () => $("shopAnimals").scrollBy({ left: -240, behavior: "smooth" }));
$("saNext")?.addEventListener("click", () => $("shopAnimals").scrollBy({ left: 240, behavior: "smooth" }));
function renderShopBeastInfo() {
  const box = document.getElementById("shopBeastInfo");
  if (!box) return;
  const a = ANIMALS[shopAnimal];
  const sk = ANIMAL_SKILLS[shopAnimal];
  const un = isAnimalUnlocked(shopAnimal);
  const price = ANIMAL_PRICES[shopAnimal] ?? 0;
  const rows = [
    ["Tốc độ", a.speed],
    ["Nhảy", a.jump],
    ["Tóm", a.grip],
    ["Nặng", a.mass],
    ["Bền", a.stamina],
  ] as const;
  box.innerHTML = `
    <div class="sbi-head">
      <div><b>${a.name}</b><span class="sbi-role">${a.role}</span></div>
      <span class="sbi-st ${un ? "ok" : ""}">${un ? (price === 0 ? "Mặc định" : "Đã sở hữu") : `${icon("coin", 12)} ${tr(`${price} Xu`)}`}</span>
    </div>
    <div class="sbi-stats">${rows.map(([l, v]) => `<div class="sbi-s"><span>${l}</span><div class="sbi-bar"><i style="width:${v * 10}%"></i></div><b>${v}</b></div>`).join("")}</div>
    <details class="sbi-compact">
      <summary><span class="sbi-skic" style="background:${sk.color}">${skillIcon(sk.kind, 12)}</span><span><b>${tr(sk.name)} (${sk.cd}s)</b><br>${tr(a.passive)}</span></summary>
      <div class="sbi-sec"><small>${tr("Kỹ năng đặc trưng")}</small><p>${skillDetails(sk)}</p></div>
    </details>
    <div class="sbi-sec"><small>${tr("Nội tại")}</small><p>${a.passive}</p></div>
    <div class="sbi-sec sbi-sk"><small>${tr("Kỹ năng đặc trưng")} · ${sk.cd}s</small><p><span class="sbi-skic" style="background:${sk.color}">${skillIcon(sk.kind, 15)}</span><b>${tr(sk.name)}:</b> ${skillDetails(sk)}</p></div>`;
}
function renderShop() {
  document.getElementById('shopScr')?.classList.toggle('bb-shop-featured',shopTab==='beast');
  renderShopBeastInfo();
  const mine = owned();
  const canBuy = !!profile?.shop.paid;
  const sc = document.getElementById("shopCoins");
  if (sc) sc.innerHTML = `${icon("coin", 15)} <b>${prog.coins}</b> ${tr("Xu")}`;
  const bar = document.querySelector<HTMLElement>(".shop-animal-bar");
  if (bar) bar.style.display = shopTab === "skin" ? "" : "none";
  if (shopTab === "beast") {
    $("skins").innerHTML = (Object.keys(ANIMALS) as AnimalId[]).sort((a,b)=>Number(b===shopAnimal)-Number(a===shopAnimal)).map((id) => {
      const a = ANIMALS[id];
      const un = isAnimalUnlocked(id);
      const on = draft.animal === id;
      const price = ANIMAL_PRICES[id] ?? 0;
      const btn = un
        ? `<button data-pickbeast="${id}" ${on ? "disabled" : ""}>${on ? "Đang dùng" : "Chọn thú"}</button>`
        : `<button data-buybeast="${id}" class="${prog.coins >= price ? "primary" : ""}">${icon("coin", 14)} ${tr(`${price} Xu`)}</button>`;
      return `<div class="skin ${on ? "on" : ""} ${shopAnimal === id ? "prev" : ""} ${un ? "" : "lockedc"}" data-pbeast="${id}">
        <div class="sw cosprev beast-sw"><img src="${animalThumb(id)}" alt="${a.name}" draggable="false" /></div>
        <b>${a.name}</b>
        <small>${tr(un ? `${a.role} · ${price === 0 ? "Mặc định" : "Đã sở hữu"}` : `${a.role} · Mở khóa ${price} Xu`)}</small>
        <div class="brow">${btn}</div>
      </div>`;
    }).join("");
    $("skins").querySelectorAll<HTMLElement>("[data-pbeast]").forEach((c) => c.onclick = () => {
      shopAnimal = c.dataset.pbeast as AnimalId;
      gs.setRoom(true, shopAnimal, shopPreview ?? equipped ?? undefined);
      renderShop();
    });
    $("skins").querySelectorAll<HTMLButtonElement>("[data-pickbeast]").forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const id = b.dataset.pickbeast as AnimalId;
      draft.animal = id; saveDraft(); shopAnimal = id;
      gs.setRoom(true, id, equipped ?? undefined);
      toast(`Đã chọn ${ANIMALS[id].name}`, "good");
      renderShop();
    });
    $("skins").querySelectorAll<HTMLButtonElement>("[data-buybeast]").forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const id = b.dataset.buybeast as AnimalId;
      const res = buyAnimalWithCoins(id);
      toast(res.msg, res.ok ? "good" : "warn");
      if (res.ok) { draft.animal = id; saveDraft(); shopAnimal = id; gs.setRoom(true, id, equipped ?? undefined); ui.refreshHub(); }
      renderShop();
    });
    $("btnWallet2").textContent = wallet ? tr("Nhận SOL devnet") : tr("Kết nối ví");
    $("walletInfo2").textContent = wallet ? `Ví: ${wallet.slice(0, 4)}…${wallet.slice(-4)}` : tr("Chưa liên kết ví Solana");
    return;
  }
  const skinSwatchStyle = (s: (typeof SKINS)[SkinId]) => {
    const [lo, mid, hi] = s.ramp;
    const base = `linear-gradient(135deg,${lo} 0%,${mid} 52%,${hi} 100%)`;
    const overlay: Record<string, string> = {
      blossom: `radial-gradient(circle at 24% 34%,${s.accent}cc 0 11%,transparent 16%),radial-gradient(circle at 72% 66%,${s.accent}bb 0 13%,transparent 18%),radial-gradient(circle at 60% 24%,${hi}aa 0 8%,transparent 13%)`,
      nebula:  `radial-gradient(ellipse at 32% 38%,${s.rim}cc 0%,transparent 55%),radial-gradient(circle at 74% 62%,${s.accent}dd 0 4%,transparent 10%),radial-gradient(circle at 25% 70%,${hi}ee 0 3%,transparent 7%)`,
      veins:   `repeating-linear-gradient(125deg,transparent 0 14px,${s.accent}cc 14px 17px,transparent 17px 30px)`,
      crystal: `linear-gradient(60deg,${hi}88 25%,transparent 25% 50%,${s.rim}77 50% 75%,transparent 75%),linear-gradient(-60deg,${s.accent}66 25%,transparent 25%)`,
      circuit: `repeating-linear-gradient(180deg,transparent 0 10px,${s.accent}aa 10px 12px,transparent 12px 22px),radial-gradient(circle at 78% 35%,${s.rim}dd 0%,transparent 48%)`,
      wave:    `radial-gradient(ellipse at 25% 85%,${s.accent}bb 0%,transparent 55%),radial-gradient(ellipse at 80% 20%,${hi}aa 0%,transparent 52%)`,
      brushed: `linear-gradient(115deg,transparent 22%,${hi}dd 48%,transparent 68%)`,
      swirl:   `repeating-linear-gradient(-35deg,transparent 0 10px,${s.accent}99 10px 18px,transparent 18px 28px)`,
      aurora:  `linear-gradient(100deg,transparent 10%,${s.rim}bb 42%,${s.accent}aa 68%,transparent 92%)`,
    };
    const pat = overlay[s.pattern] ?? overlay.wave;
    const sp = s.sparkle ? `,radial-gradient(circle at 82% 24%,#fff 0 2px,transparent 5px),radial-gradient(circle at 22% 72%,#fff 0 2px,transparent 5px)` : "";
    return `background:${pat}${sp},${base};box-shadow:inset 0 0 12px ${s.rim}99`;
  };
  $("skins").innerHTML = shopTab !== "skin" ? cosHtml() : (Object.keys(SKINS) as SkinId[]).map((id) => {
    const s = SKINS[id], has = mine.find((o) => o.id === id);
    const act = has ? `<button data-equip="${id}">${equipped === id ? tr("Đang dùng") : tr("Dùng")}</button>`
      : !wallet ? `<button data-conn>${s.priceLamports / 1e9} SOL</button>` : canBuy ? `<button data-buy="${id}">${s.priceLamports / 1e9} SOL</button>` : `<button disabled>—</button>`;
    return `<div class="skin ${equipped === id && has ? "on" : ""} ${shopPreview === id ? "prev" : ""}" data-skin="${id}"><div class="sw skin-sw" style="${skinSwatchStyle(s)}"></div><b>${tr(s.name)}</b><div class="small">${tr(s.rarity)}</div>${act}</div>`;
  }).join("");
  $("shopAnimals").innerHTML = (Object.keys(ANIMALS) as AnimalId[]).map((id) => `<button data-sa="${id}" class="${id === shopAnimal ? "on" : ""}" title="${ANIMALS[id].name}"><img src="${animalThumb(id, 0)}" alt="${ANIMALS[id].name}" /></button>`).join("");
  if (shopTab !== "skin") bindCos();
  $("btnWallet2").textContent = wallet ? tr("Nhận SOL devnet") : tr("Kết nối ví");
  $("walletInfo2").textContent = wallet ? `Ví: ${wallet.slice(0, 4)}…${wallet.slice(-4)}` : tr("Chưa liên kết ví Solana");
  $("skins").querySelectorAll<HTMLButtonElement>("[data-equip]").forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    equipped = equipped === b.dataset.equip ? null : (b.dataset.equip as SkinId);
    shopPreview = equipped ?? undefined;
    localStorage.setItem("bb.equip", equipped ?? "");
    gs.setRoom(true, shopAnimal, equipped ?? undefined);
    renderShop();
  });
  $("skins").querySelectorAll<HTMLButtonElement>("[data-conn]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); void walletAction(); });
  $("skins").querySelectorAll<HTMLButtonElement>("[data-buy]").forEach((b) => b.onclick = async (e) => {
    e.stopPropagation();
    const id = b.dataset.buy as SkinId;
    if (!treasury) return toast(tr("Server chưa cấu hình kho bạc (TREASURY_PUBKEY)"), "warn");
    try {
      b.textContent = tr("Đang ký…");
      const nonce = await getPayNonce();
      const signature = await payWithMemo(treasury, SKINS[id].priceLamports, skinMemo(id, nonce));
      b.textContent = tr("Đang mint…");
      net.send({ t: "buySkin", skin: id, nonce, signature });
    } catch (err) { b.textContent = tr("Lỗi"); toast((err as Error).message, "warn"); }
  });
  $("skins").querySelectorAll<HTMLElement>(shopTab === "skin" ? ".skin" : ".none").forEach((c) => c.onclick = () => { shopPreview = c.dataset.skin as SkinId; gs.setRoom(true, shopAnimal, shopPreview); renderShop(); });
  $("shopAnimals").querySelectorAll<HTMLElement>("[data-sa]").forEach((b) => b.onclick = () => { shopAnimal = b.dataset.sa as AnimalId; gs.setRoom(true, shopAnimal, shopPreview ?? equipped ?? undefined); renderShop(); });
  const badges: string[] = JSON.parse(localStorage.getItem(`bb.badges.${wallet}`) ?? "[]");
  $("collection").innerHTML = badges.length ? `Huy hiệu vô địch: ${badges.map((a, i) => `<a href="${explorerUrl("address", a, cluster)}" target="_blank">#${i + 1}</a>`).join(" ")}` : "";
}
// vào/rời màn Cửa hàng: nền phòng trong nhà, thú đứng trên thảm mặc skin đang xem
let chalTab: "ch" | "album" = "ch";
function renderChal() {
  $("chalTabs").querySelectorAll<HTMLElement>("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === chalTab));
  (chalTab === "ch" ? renderChallenges : renderAlbum)($("chalBody"));
}
$("chalTabs").querySelectorAll<HTMLElement>("button").forEach((b) => b.addEventListener("click", () => { chalTab = b.dataset.tab as "ch" | "album"; renderChal(); }));
$("invTabs")?.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.addEventListener("click", () => setInvTab(b.dataset.itab as InventoryTab)));
$("marketTabs")?.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.addEventListener("click", () => setMarketTab(b.dataset.mtab as "fixed" | "auction" | "offers" | "mine")));
$("shopMarketTabs")?.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.addEventListener("click", () => setMarketTab(b.dataset.mtab as "fixed" | "auction" | "offers" | "mine")));

initInventory({
  onGoFx: () => { ui.go("shopScr"); $("shopTabs").querySelector<HTMLButtonElement>('[data-tab="trail"]')?.click(); },
  getWallet: () => wallet,
  getCluster: () => "devnet",
  onRefresh: () => net.send({ t: "getInv", fid }),
  onBuyKey: async (rarity: LootRarity) => {
    if (!wallet) { toast(tr("Hãy kết nối ví Solana để mua chìa khóa!"), "warn"); return; }
    if (!treasury) { toast(tr("Chưa cấu hình ví kho bạc (TREASURY_PUBKEY)"), "warn"); return; }
    try {
      const kdef = SOLANA_KEYS[rarity];
      toast(`Đang ký giao dịch mua ${kdef.name}…`);
      const nonce = await getPayNonce();
      const signature = await payWithMemo(treasury, kdef.lamports, keyBuyMemo(rarity, nonce));
      net.send({ t: "buyKey", rarity, nonce, signature });
    } catch (e) { toast((e as Error).message, "warn"); }
  },
  onOpenCrate: (crateId) => net.send({ t: "openCrate", crateId, fid }),
  onSpinWheel: () => net.send({ t: "spinWheel", fid }),
  onEquip: (instanceId) => net.send({ t: "equipLoot", instanceId, fid }),
  onMint: (instanceId) => {
    if (!wallet) { toast(tr("Hãy kết nối ví Solana để Mint NFT!"), "warn"); return; }
    toast(tr("Đang mint vật phẩm lên Solana Devnet…"));
    net.send({ t: "mintLoot", instanceId });
  },
  onCreateListing: (instanceId, kind, priceLamports, durationSec) => {
    if (!wallet) { toast(tr("Hãy kết nối ví Solana để đăng bán / đấu giá!"), "warn"); return; }
    net.send({ t: "marketList", instanceId, kind, priceLamports, durationSec, sellerName: draft.name || undefined });
  },
  onGoMarket: () => ui.go("marketScr"),
});

initMarket({
  getWallet: () => wallet,
  onRefresh: () => net.send({ t: "getMarket" }),
  onBuyFixed: async (listing) => {
    if (!wallet) { toast(tr("Hãy kết nối ví Solana để mua!"), "warn"); return; }
    if (!treasury) { toast(tr("Chưa cấu hình ví kho bạc (TREASURY_PUBKEY)"), "warn"); return; }
    try {
      toast(tr("Đang ký giao dịch mua trên Solana Devnet…"));
      if (listing.mintAddress) {
        const { buyMarketOnchain } = await import("./services/wallet");
        const txSig = await buyMarketOnchain({ mintAddress: listing.mintAddress, sellerWallet: listing.sellerWallet, treasury });
        net.send({ t: "marketBuy", listingId: listing.listingId, txSig });
      } else {
        const nonce = await getPayNonce();
        const signature = await payWithMemo(treasury, listing.priceLamports, marketBuyMemo(listing.listingId, nonce));
        net.send({ t: "marketBuy", listingId: listing.listingId, nonce, signature });
      }
    } catch (e) { toast((e as Error).message, "warn"); }
  },
  onPlaceBid: async (listing, bidLamports) => {
    if (!wallet) { toast(tr("Hãy kết nối ví Solana để đặt giá!"), "warn"); return; }
    try {
      let txSig: string | undefined;
      if (listing.mintAddress) {
        toast(tr("Đang ký lệnh đấu giá trên Solana Devnet…"));
        const { bidMarketOnchain } = await import("./services/wallet");
        txSig = await bidMarketOnchain({
          mintAddress: listing.mintAddress,
          amountLamports: bidLamports,
          previousBidderWallet: listing.highestBidderWallet,
        });
      }
      net.send({ t: "marketBid", listingId: listing.listingId, bidLamports, bidderName: draft.name || undefined, txSig });
    } catch (e) { toast((e as Error).message, "warn"); }
  },
  onCancel: (listingId) => net.send({ t: "marketCancel", listingId }),
  onMakeOffer: async (listing, priceLamports) => {
    if (!wallet) { toast(tr("Hãy kết nối ví Solana để gửi Offer!"), "warn"); return; }
    try {
      let txSig: string | undefined;
      const expiresAtSec = Math.floor(Date.now() / 1000) + 86400;
      if (listing.mintAddress) {
        toast(tr("Đang ký Offer trên Solana Devnet…"));
        const { makeOfferOnchain } = await import("./services/wallet");
        txSig = await makeOfferOnchain({ mintAddress: listing.mintAddress, priceLamports, expiresAtSec });
      }
      net.send({ t: "marketOffer", itemId: listing.itemId, instanceId: listing.instanceId, mintAddress: listing.mintAddress ?? undefined, priceLamports, expiresInSec: 86400, txSig });
    } catch (e) { toast((e as Error).message, "warn"); }
  },
  onAcceptOffer: async (offer) => {
    if (!wallet || !treasury) { toast(tr("Cần kết nối ví Solana!"), "warn"); return; }
    try {
      let txSig: string | undefined;
      if (offer.mintAddress) {
        toast(tr("Đang chấp nhận Offer trên Solana Devnet…"));
        const { acceptOfferOnchain } = await import("./services/wallet");
        txSig = await acceptOfferOnchain({ mintAddress: offer.mintAddress, buyerWallet: offer.buyerWallet, treasury });
      }
      net.send({ t: "marketAcceptOffer", offerId: offer.offerId, txSig });
    } catch (e) { toast((e as Error).message, "warn"); }
  },
  onCancelOffer: async (offer) => {
    if (!wallet) return;
    try {
      let txSig: string | undefined;
      if (offer.mintAddress) {
        const { cancelOfferOnchain } = await import("./services/wallet");
        txSig = await cancelOfferOnchain({ mintAddress: offer.mintAddress });
      }
      net.send({ t: "marketCancelOffer", offerId: offer.offerId, txSig });
    } catch (e) { toast((e as Error).message, "warn"); }
  },
  onRequestHistory: (itemId) => net.send({ t: "marketHistory", itemId }),
  onGoInv: () => { setInvTab("items"); ui.go("invScr"); },
});

document.addEventListener("bb:questKey", (e) => {
  const { rarity, questKey } = (e as CustomEvent<{ rarity: LootRarity; questKey: string }>).detail;
  net.send({ t: "claimQuestKey", rarity, questKey, fid });
});

document.addEventListener("bb:screen", (e) => {
  const id = (e as CustomEvent<string>).detail;
  if (id !== "profileScr") gs.roomCentered = false;
  if (id === "chalScr") renderChal();
  if (id === "invScr") { renderInventory(); net.send({ t: "getInv", fid }); }
  if (id === "marketScr") { setMarketMount("marketBody", "marketTabs"); renderMarket(); net.send({ t: "getMarket" }); }
  if (id === "shopScr") {
    gs.roomSide = "right";
    shopAnimal = ((localStorage.getItem("bb.animal") as AnimalId | null) ?? "bear");
    shopPreview = equipped ?? undefined;
    renderShop();
    gs.setRoom(true, shopAnimal, shopPreview);
    net.send({ t: "getInv", fid });
  } else if (id === "profileScr") {
    gs.roomSide = "left";
    gs.roomCentered = false;
    gs.roomFxSlots = loadout.fxSlots;
    gs.setRoom(true, draft.animal, equipped ?? undefined);
  } else {
    gs.roomSide = "right";
    gs.roomFxSlots = undefined;
    gs.setRoom(false);
  }
});
document.addEventListener('bb:profile-tab', () => {
  if (ui.currentScreen() !== 'profileScr') return;
  gs.roomSide = "left";
  gs.roomCentered = false;
  gs.roomFxSlots = loadout.fxSlots;
  gs.setRoom(true, draft.animal, equipped ?? undefined);
});
document.addEventListener("bb:animal-loaded", (e) => {
  const loadedId = (e as CustomEvent<string>).detail as AnimalId;
  const scr = ui.currentScreen();
  if (scr === "shopScr" && loadedId === shopAnimal) gs.setRoom(true, shopAnimal, shopPreview ?? equipped ?? undefined);
  else if (scr === "profileScr" && loadedId === draft.animal) gs.setRoom(true, draft.animal, equipped ?? undefined);
});
document.addEventListener('bb:open-emotes',()=>{ui.go('shopScr');document.querySelector<HTMLButtonElement>('#shopTabs [data-tab="emote"]')?.click();});

const walletAction = async () => {
  try {
    if (!wallet) {
      const picked = await ui.openWalletPicker();
      if (!picked) return;
      wallet = await connectWallet(picked);
      net.send({ t: "siwsNonce" });
    } else {
      $("walletInfo").textContent = tr("Đang xin SOL devnet…");
      const sig = await airdropDevnet(wallet);
      $("walletInfo").textContent = sig ? tr("Đã nhận 1 SOL devnet") : tr("Faucet bận, mở faucet.solana.com");
    }
  } catch (e) {
    toast((e as Error).message, "warn");
  }
};
const walletDisconnect = async () => {
  await disconnectWallet();
  net.send({t:'siwsLogout'});friendsPanel.clear();
  wallet = null;
  localStorage.removeItem("bb.token");
  const wi = document.getElementById("walletInfo"); if (wi) wi.textContent = "";
  const bw = document.getElementById("btnWallet"); if (bw) bw.textContent = tr("Ví Solana");
  renderShop();
  ui.refreshHub();
  toast(tr("Đã ngắt kết nối ví — bạn có thể chọn ví khác"), "info");
};

const btnWalletEl = document.getElementById("btnWallet");
if (btnWalletEl) btnWalletEl.onclick = walletAction;
$("btnWallet2").onclick = walletAction;

// ---------- Network ----------
let nonceWaiters: ((n: string) => void)[] = [];
/** Xin nonce thanh toán do server cấp (một lần dùng, gắn với ví) */
function getPayNonce(): Promise<string> {
  return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("Server không cấp được nonce thanh toán")), 8000); nonceWaiters.push((n) => { clearTimeout(t); res(n); }); net.send({ t: "payNonce" }); });
}
const donateQuotes = new Map<string, (nonce: string | null, error?: string) => void>();
let donateQuoteSequence = 0;
function getDonateQuote(matchId: string, d: { pack: DonatePack; msg: string; event?: EventId }): Promise<string> {
  const requestId = String(++donateQuoteSequence);
  return new Promise((resolve, reject) => {
    const settle = (nonce: string | null, error?: string) => {
      clearTimeout(timer); donateQuotes.delete(requestId);
      if (nonce) resolve(nonce);
      else reject(new Error(error ?? "Server không cấp được báo giá donate"));
    };
    const timer = setTimeout(() => settle(null), 8000);
    donateQuotes.set(requestId, settle);
    net.send({ t: "donateQuote", requestId, matchId, pack: d.pack, msg: d.msg.slice(0, DONATE.msgMax), event: d.event });
  });
}
const socialChanged=()=>document.dispatchEvent(new Event('bb:social'));
const roomVoice=new RoomVoice(message=>net.send(message),socialChanged,message=>toast(tr(message),'warn'),()=>net.open&&!spectator&&Boolean(getLobby()?.players.some(player=>player.id===myId)));
const friendsPanel=new FriendsPanel(message=>net.send(message),()=>wallet,()=>{void walletAction();},socialChanged,message=>toast(message,'info'));
document.addEventListener('bb:connection',()=>{if(!net.open){roomVoice.stop(false);friendsPanel.clear();}});
net.on(async (m: S2C) => {
  if(m.t==='left')roomVoice.stop(false);
  if(roomVoice.receive(m)||friendsPanel.receive(m))return;
  creatorPanel.onMsg(m);
  switch (m.t) {
    case "resumeToken": saveResume({ code: m.code, token: m.token }); break;
    case "resumed":
      myId = m.id;
      gs.myId = m.id;
      awaitingMatchResume = false;
      clearReconnecting();
      break;
    case "welcome": {
      bindSavedReferral();
      myId = m.id;
      gs.myId = m.id;
      profile = m.profile;
      treasury = m.treasury;
      cluster = m.explorerCluster;
      const wb = document.getElementById("walletBox");
      if (wb) wb.classList.toggle("hidden", !m.profile.wallet.connect);
      awaitingMatchResume = !!resumeInfo;
      if (!awaitingMatchResume) clearReconnecting();
      // Tự khôi phục phiên ví đã lưu trên máy (không cần ký lại SIWS mỗi lần F5)
      const saved = getSavedWallet();
      if (saved && m.profile.wallet.siws) {
        wallet = saved.address;
        const wi = document.getElementById("walletInfo"); if (wi) wi.textContent = `${saved.address.slice(0, 4)}…${saved.address.slice(-4)}`;
        const bw = document.getElementById("btnWallet"); if (bw) bw.textContent = tr("Nhận SOL devnet");
        void trySilentConnect();
        net.send({ t: "siwsResume", token: saved.token, fid: fid || undefined });
      }
      net.send({ t: "getInv", fid: fid || undefined });
      if (resumeInfo) net.send({ t: "resume", code: resumeInfo.code, token: resumeInfo.token }); // N5: tự vào lại trận đang chơi kể cả sau khi F5
      if (isAdminMode) net.send({ t: "adminGrant", fid });
      if (pendingDropId) {
        const dropId = pendingDropId;
        pendingDropId = null;
        net.send({ t: "claimStreamDrop", dropId, fid: fid || undefined });
        const sp = new URLSearchParams(location.search);
        sp.delete("drop");
        const nextSearch = sp.toString();
        history.replaceState(null, "", nextSearch ? `?${nextSearch}` : location.pathname);
      }
      break;
    }
    case "lobby": {
      awaitingMatchResume = false;
      clearReconnecting();
      if (ui.currentScreen() === "end") gs.reset();
      playing = false;
      syncMatchInput();
      if (m.room.customMap) { registerCustomMap(m.room.customMap); cmap.show(m.room.customMap); }
      lobbyIsHost = m.host === myId;
      creatorPanel.setHost(lobbyIsHost);
      spectator = !m.players.some((p) => p.id === myId); // người bị loại ở Đại tiệc (hoặc khán giả) không nằm trong danh sách người chơi
      myTeam = m.players.find((p) => p.id === myId)?.team ?? 0;
      pred.animal = m.players.find((p) => p.id === myId)?.animal ?? pred.animal;
      const lobbyMe=m.players.find(player=>player.id===myId);
      if(lobbyMe){equipped=lobbyMe.skin??null;localStorage.setItem('bb.equip',equipped??'');}
      gs.myTeam = myTeam;
      ui.showLobby(m);
      gs.setLobbyPlayers(m.room.lineupEndsAt?m.players:null,myId,m.room.bots);
      const roomUrl = new URL(location.href);
      roomUrl.searchParams.set("room", m.code);
      history.replaceState(null, "", roomUrl);
      break;
    }
    case "rooms": ui.setRooms(m); break;
    case "live": ui.setLive(m); break;
    case "kicked": toast(tr("Bạn đã bị chủ phòng mời ra khỏi phòng"), "warn"); saveResume(null); resetToTitle(); break;
    case "left": saveResume(null); resetToTitle(); break;
    case "mapVote": ui.showMapVote(m); break;
    case "chat": addChat(m); gs.showChat(m.from, m.text); break;
    case "emote": gs.showEmote(m.from, m.id); break;
    case "bounty": setBounty(m.ids); break;
    case "party": {
      const out = m.out !== undefined ? m.out : -1;
      const line = m.champion !== undefined
        ? `Đại tiệc kết thúc — Đội ${TEAM_NAMES[m.champion]} vô địch!`
        : `Hiệp ${m.round}/${m.rounds} xong · Đội ${TEAM_NAMES[out]} bị loại · Hiệp ${m.round + 1}: ${m.next ? MAPS[m.next].name : ""}`;
      $("endParty").textContent = line;
      toast(line, m.champion !== undefined ? "good" : "warn");
      break;
    }
    case "hype": case "fan": case "prediction": case "predResult": case "crowd": case "donateCfg": case "streamDrop": case "streamDropUpdate": spec.onMessage(m); break;
    case "streamDropClaimed": {
      spec.onMessage(m);
      const crate = CRATE_BY_ID[m.crateId];
      toast(`Đã nhận Stream Drop: ${crate?.name ?? m.crateId} (@${m.streamerTag})!`, "good");
      net.send({ t: "getInv", fid: fid || undefined });
      break;
    }
    case "donated": {
      const nm = DONATE.packs[m.pack].name;
      const evNames = (m.evs?.length ? m.evs : m.ev ? [m.ev] : []).map((e) => EVENTS[e]?.name ?? e);
      const evTag = evNames.length ? ` · ${evNames.join(" + ")}` : "";
      showDonateAlert(m.who, `${nm}${evTag}`, m.msg);
      gs.donateFx();
      sfx.win();
      break;
    }
    case "overlayKey": showOverlayLink(m.code, m.key); break;
    case "crowdEvent": {
      const evDef = EVENTS[m.option];
      toast(`Khán giả gọi "${evDef.name}" — ${evDef.desc}!`, "warn");
      activeEffects.set(`ev-${m.option}`, { name: evDef.name, icon: "bolt", tier: "event" });
      startEventFx(m.option);
      if (m.option === "low_grav") pred.lowGrav = true;
      break;
    }
    case "ping": addPing(m); break;
    case "qc": { const text = qcText(m.code); addChat({ t: "chat", from: m.from, name: m.name, team: m.team, text }); gs.showChat(m.from, text); break; }
    case "nextMatch": ui.nextMatchSoon(); $("btnReplay").classList.add("hidden"); break;
    case "foam": {
      gs.setFoam(m.guns, m.proj, m.held);
      const mine = m.held.find((h) => h.id === myId);
      const ch = $("crosshair");
      ch.classList.toggle("hidden", !mine);
      let el = document.getElementById("foamHud");
      if (mine) {
        if (lastFoamAmmo > 0 && mine.ammo < lastFoamAmmo) {
          ch.classList.remove("fire");
          void ch.offsetWidth;
          ch.classList.add("fire");
          setTimeout(() => ch.classList.remove("fire"), 95);
        }
        lastFoamAmmo = mine.ammo;
        if (!el) { el = document.createElement("div"); el.id = "foamHud"; $("hudCenter").appendChild(el); }
        el.innerHTML = `${icon("target", 18)} <b>${tr("Súng xốp")}</b> <span class="foam-ammo">${"●".repeat(mine.ammo)}${"○".repeat(Math.max(0, 6 - mine.ammo))}</span> ${input.isTouch ? "" : key("mouse_left", 20)}`;
      } else {
        lastFoamAmmo = -1;
        el?.remove();
      }
      break;
    }
    case "levers": gs.setLevers(m.mask); pred.leverMask = m.mask; break;
    case "skillCd": skillReadyAt = m.readyAt; skillCdDur = Math.max(0.1, m.cd); break;
    case "skillFx": gs.playSkillFx(m.id, m.animal, m.at, m.dir); break;
    case "treasureEvent": gs.treasureEvent(m.e); break;
    case "start":
      $("endParty").textContent = "";
      $("hud").classList.remove("player-hud","is-out","has-vaults");
      closePlayers();
      ui.endVote();
      gs.setShowcase(false); menuMusic(false);
      gs.reset();
      $("crosshair").classList.add("hidden");
      lastFoamAmmo = -1;
      skillReadyAt = 0;
      skillAnimal = "";
      document.getElementById("foamHud")?.remove();
      if (m.customMap) registerCustomMap(m.customMap);
      lastCustomId = m.customMap ? m.mapId : "";
      const practice = m.mapId === PRACTICE_MAP.id;
      if (practice) MAPS[m.mapId] = PRACTICE_MAP;
      show("practicePanel", practice && !spectator);
      practiceInitialized = false;
      const baseArena = mapForMode(MAPS[m.mapId], m.mode);
      const matchArena = m.sweeperSeed !== undefined ? withMatchSweepers(baseArena, m.sweeperSeed) : baseArena;
      gs.buildMap(matchArena, m.gameMode);
      gs.setNight(!!m.night);
      pred.reset(); input.clearLocks();
      pred.mapId = m.mapId;
      awaitingMatchResume = false;
      clearReconnecting();
      setCapturingKey(false);
      if (!$("mset").classList.contains("hidden")) $("msetClose").click();
      playing = true;
      aug = null;
      show("vote", false);
      spec.setActive(spectator);
      tut.stop();
      syncMatchInput();
      if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
      target = m.target;
      duration = m.durationSec;
      matchTeamFormat = m.teamFormat ?? m.mode;
      seedCommit = m.seedCommit;
      only("hud", ...(input.isTouch && !spectator ? ["touch"] : []));
      if (!practice && !spectator) {
        finishMatchLoad?.();
        // Avoid flashing the loading screen on cached maps. Never obscure a live round.
        let close: (() => void) | undefined;
        const delay = setTimeout(() => {
          const title = [m.gameMode && tr(modeNames[m.gameMode]), tr(matchArena.name)].filter(Boolean).join(' · ');
          close = startVault(title, true).close;
        }, 120);
        const finish = () => {
          clearTimeout(delay);
          close?.();
          if (finishMatchLoad === finish) finishMatchLoad = undefined;
        };
        finishMatchLoad = finish;
        void gs.mapAssetsReady.then(finish, finish);
        setTimeout(finish, 1500);
      }
      input.syncPointerLockHint();
      const base = gs.mapDef.vaults[myTeam] ?? gs.mapDef.vaults[0];
      gs.camYaw = Math.atan2(-base[0], -base[2]); // nhìn từ két về tâm map
      if (!input.isTouch && spectator) toast("Bạn đang xem trận. Có thể vote Sự kiện Hỗn loạn!", "good");
      if (!input.isTouch && !spectator && gs.showSellVaults) toast("Gom xu → mang về két. Giữ E ở két địch để cướp!", "good");
      break;
    case "snap": {
      finishMatchLoad?.();
      if (!practiceInitialized && gs.mapDef.id === PRACTICE_MAP.id) {
        const local = m.players.find(p => p.id === myId);
        if (local) {
          initPracticeOptions(local.animal, local.skin);
          practiceInitialized = true;
        }
      }
      if (!spectator) { pred.onSnapshot(m, myId); tut.onSnapshot(m, myId, myTeam); } else spec.onSnapshot(m);
      // Killcam: giữ ~6s snapshot gần nhất; khi mình rơi khỏi map thì phát lại 4s cuối từ góc kẻ tấn công (không cần server)
      kcBuf.push(m); while (kcBuf.length && m.time - kcBuf[0].time > 6) kcBuf.shift();
      const meS = m.players.find((p) => p.id === myId);
      for (const f of m.fx) if (f.k === "ringout" && f.id === myId) killerHint = f.by ?? "";
      if (!spectator && meS && meS.dead && !wasDead && !kcStop && settings.killcam) beginKillcam(meS.p, m.time);
      if (meS && !meS.dead && kcStop) { kcStop(); kcStop = null; }
      wasDead = !!meS?.dead;
      if (!kcStop && !replayExit) gs.pushSnapshot(m);
      renderHud();
      break;
    }
    case "augVote":
      aug = { cards: m.cards, endsAt: performance.now() + m.endsAt * 1000, totalMs: Math.max(1000, m.endsAt * 1000), phase: m.phase, tier: m.tier, tally: { ...(m.tally ?? {}) } };
      if (!spectator) {
        syncMatchInput();
        if (document.pointerLockElement) try { document.exitPointerLock(); } catch { /* bỏ qua */ }
      }
      sfx.ui.open();
      renderVote();
      break;
    case "augTally":
      if (aug) {
        aug.tally = { ...m.tally };
        updateTallies();
      }
      break;
    case "augResult": {
      aug = null;
      show("vote", false);
      syncMatchInput();
      const mine = m.teamPicks[myTeam];
      const all = [mine, m.mapPick].filter((x): x is string => !!x);
      const findA = (id: string | null) => AUGMENTS.find((a) => a.id === id);
      if (!spectator && mine) toast(`Đội bạn nhận lõi ${findA(mine)?.name ?? mine}`, "good");
      if (m.mapPick) toast(`Lõi bản đồ: ${findA(m.mapPick)?.name ?? m.mapPick}`, "info");
      for (const id of all) {
        const a = findA(id);
        activeEffects.set(`aug-${id}`, { name: a?.name ?? id, icon: a?.icon ?? "diamond", tier: a?.tier });
      }
      if (m.mapPick === "MP04") gs.setFog(true);
      if (mine === "GD09") gs.xray = true;
      pred.teamMods.push(...(findA(mine)?.modifiers ?? []));
      pred.mapMods.push(...(findA(m.mapPick)?.modifiers ?? []));
      break;
    }
    case "eventVote":
      spec.voteOptions = m.options; spec.renderDonate();
      ev = { options: m.options, endsAt: performance.now() + m.endsAt * 1000, totalMs: Math.max(1000, m.endsAt * 1000), matchId: m.matchId, window: m.window, treasury: m.treasury, program: m.program, round: m.round };
      sfx.ui.open();
      if (!input.isTouch) toast(tr("Vote Sự kiện Hỗn loạn! (Phím 7 · 8 · 9)"), "info");
      renderEventVote();
      break;
    case "eventResult":
      ev = null; spec.voteOptions = []; spec.renderDonate();
      show("eventVote", false);
      if (!input.isTouch) toast(`Sự kiện: ${EVENTS[m.option].name}!`, "warn");
      console.info("[event] kết quả", m.option, JSON.stringify(m.tally));
      activeEffects.set(`ev-${m.option}`, { name: EVENTS[m.option].name, icon: "warn", tier: "event" });
      startEventFx(m.option);
      if (m.option === "low_grav") pred.lowGrav = true;
      break;
    case "eventEnd":
      activeEffects.delete(`ev-${m.option}`);
      stopEventFx(m.option);
      if (m.option === "fog" && activeEffects.has("aug-MP04")) gs.setFog(true);
      if (m.option === "low_grav") pred.lowGrav = false;
      break;
    case "toast":
      toast(m.msg, m.kind);
      break;
    case "end": {
      tut.stop(); sendTelemetry();
      playing = false;
      aug = null;
      show("vote", false);
      if (!$("mset").classList.contains("hidden")) $("msetClose").click();
      clearEventFx();
      input.enabled = false;
      spec.setActive(false);
      document.exitPointerLock?.();
      gs.setShowcase(false); menuMusic(false);
      const finishDelay = gs.photoFinishRemaining();
      if (finishDelay > 0) {
        only();
        endRevealTimer = window.setTimeout(() => only("end"), finishDelay);
      } else only("end");
      $("mapVote").classList.add("hidden");
      $("endBody").scrollTop = 0;
      const isDraw = m.winner < 0;
      const win = resultWon(m,myId,myTeam,spectator);
      const isFfa=matchTeamFormat==='ffa'||Boolean(m.winnerId);
      let rewardHtml = "";
      if (!spectator && !m.partyMid) {
        addStat("matches");
        if (win) addStat("wins");
        const soldCnt = m.telemetry?.sold?.[myTeam] ?? 0;
        addStat("sold", soldCnt);
        const rw = awardMatch({
          map: gs.mapDef.id,
          animal: lastMatchAnimal || draft.animal,
          win,
          sold: soldCnt,
          steals: lastMatchSteals,
          dazes: lastMatchDazes,
        });
        const lvInfo = getLevelInfo();
        rewardHtml = `<div class="end-reward">
          <span class="rw-pill xp">${icon("star", 16)} +${rw.xp} EXP</span>
          <span class="rw-pill coin">${icon("coin", 16)} ${tr(`+${rw.coins} Xu`)}</span>
          ${rw.levelUps > 0 ? `<span class="rw-pill lvup">${icon("trophy", 16)} ${tr(`Lên Cấp ${rw.newLevel}! (+${rw.levelBonusCoins} Xu)`)}</span>` : `<span class="rw-pill lv">${tr(`Cấp ${lvInfo.level}`)} · ${lvInfo.xpInLevel}/${lvInfo.xpNeed} EXP</span>`}
        </div>`;
        if (rw.levelUps > 0 && !input.isTouch) toast(`Lên Cấp ${rw.newLevel}! Thưởng +${rw.levelBonusCoins} Xu!`, "good");
        ui.refreshHub();
      }
      (win ? sfx.win : sfx.lose)();
      $("btnLike").classList.toggle("hidden", !lastCustomId);
      lastReplayId = m.replayId ?? ""; $("btnReplay").classList.toggle("hidden", !lastReplayId);
      const title = isDraw ? "Hòa trận!" : isFfa?tr('{name} thắng').replace('{name}',gs.latest?.players.find(player=>player.id===m.winnerId)?.name??m.winnerId??resultSlotName(gs.latest,m.winner)):win ? "Đội bạn thắng" : `Đội ${TEAM_NAMES[m.winner]} thắng`;
      $("endTitle").innerHTML = medal(isDraw ? 2 : win ? 1 : 3, 84) + `<span>${esc(tr(title))}</span>`;
      $("endRewards").innerHTML = rewardHtml;
      if (rewardHtml) {
        const lv = getLevelInfo();
        $("endRewards").innerHTML += `<progress value="${lv.xpInLevel}" max="${lv.xpNeed}"></progress>`;
      }
      renderPodium(m,gs.latest,isFfa,spectator ? "" : myId);
      $("endCheck").textContent = "";
      renderFunAwards(m.awards);
      ($("endVerification") as HTMLDetailsElement).open = false;
      $("endSeed").replaceChildren();
      const expectedSeed = seedCommit;
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(m.seedReveal)))).map((x) => x.toString(16).padStart(2, "0")).join("");
      if (seedCommit === expectedSeed) {
        $("endCheck").textContent = tr(hash === expectedSeed ? "Mã xác minh khớp" : "Mã xác minh không khớp");
        $("endCheck").classList.toggle("mismatch", hash !== expectedSeed);
        $("endSeed").innerHTML = `<span>${tr(hash === expectedSeed ? "Mã xác minh khớp" : "Mã xác minh không khớp")}</span>
          <code data-no-i18n>${esc(expectedSeed.slice(0, 12))}…</code>${m.telemetry ?
          `<div>${m.telemetry.drops} <span>${tr("lần thả rương")}</span> · ${m.telemetry.stolen} <span>${tr("lần cướp két")}</span></div>` : ""}`;
      }
      break;
    }
    case "siwsNonce": {
      if (!wallet) return;
      try {
        const { message, signature } = await signSiws(m.message, wallet);
        net.send({ t: "siwsVerify", pubkey: wallet, message, signature, fid: fid || undefined });
      } catch (e) { toast((e as Error).message, "warn"); }
      break;
    }
    case "siwsOk":
      net.send({t:'friendsGet'});
      bindSavedReferral();
      wallet = m.pubkey;
      { const wi = document.getElementById("walletInfo"); if (wi) wi.textContent = `${m.pubkey.slice(0, 4)}…${m.pubkey.slice(-4)}`; }
      { const bw = document.getElementById("btnWallet"); if (bw) bw.textContent = tr("Nhận SOL devnet"); }
      localStorage.setItem("bb.token", m.token);
      localStorage.setItem("bb.wallet", m.pubkey);
      renderShop();
      spec.renderDonate();
      ui.refreshHub();
      break;
    case "payNonce": { nonceWaiters.shift()?.(m.nonce); break; }
    case "donateQuote": { donateQuotes.get(m.requestId)?.(m.nonce, m.error); break; }
    case "cosOwned": { grantOwned(m.kind, m.id); toast(tr("Đã mở khóa vật phẩm!"), "good"); if (!$("shopScr").classList.contains("hidden")) renderShop(); break; }
    case "stats": mergeServerStats(m.stats); break;
    case "mstats": {
      lastMatchAnimal = m.animal;
      lastMatchSteals = m.s.steals ?? 0;
      lastMatchDazes = m.s.dazes ?? 0;
      const done = applyMatchStats(m.animal, m.s);
      if (done) toast(`Hoàn thành ${done} thử thách!`, "good");
      break;
    }
    case "prog": mergeServerProg(m.prog, m.album); break;
    case "skinsOwned": {
      const have = owned(), merged = [...have];
      for (const it of m.items) if (!have.some((o) => o.id === it.skin)) merged.push({ id: it.skin, asset: it.asset });
      if (merged.length !== have.length) { localStorage.setItem(ownedKey(), JSON.stringify(merged)); toast(tr("Đã đồng bộ skin NFT từ ví"), "good"); renderShop(); }
      break;
    }
    case "nftMinted": {
      const link = explorerUrl("address", m.asset, m.cluster);
      if (m.kind === "skin" && m.skin) {
        localStorage.setItem(ownedKey(), JSON.stringify([...owned().filter((o) => o.id !== m.skin), { id: m.skin, asset: m.asset }]));
        equipped = m.skin;
        localStorage.setItem("bb.equip", m.skin);
        toast(`Đã mint skin ${SKINS[m.skin].name}! Vào phòng mới để dùng`, "good");
      } else if (m.kind === "loot") {
        toast(tr("Đã Mint vật phẩm thành NFT trên Solana Devnet!"), "good");
        net.send({ t: "getInv", fid });
      } else {
        const k = `bb.badges.${wallet}`;
        localStorage.setItem(k, JSON.stringify([...JSON.parse(localStorage.getItem(k) ?? "[]"), m.asset]));
        toast(tr("Đã mint huy hiệu vô địch vào ví của bạn!"), "good");
        $("endSeed").insertAdjacentHTML("afterend", `<p class="small">${tr("Huy hiệu NFT:")} <a href="${link}" target="_blank">${tr("xem trên Explorer")}</a></p>`);
      }
      console.info("[nft]", m.kind, link);
      renderShop();
      break;
    }
    case "crateDrop": {
      const c = CRATE_BY_ID[m.crateId];
      const rm = RARITY_META[m.rarity];
      toast(`Thắng trận! Rớt 1 ${c?.name ?? m.crateId} (${rm.name}) vào Kho đồ!`, "good");
      const eb = document.getElementById("endBanks");
      if (eb && c) {
        eb.insertAdjacentHTML("afterbegin", `<div class="end-crate-drop">${icon("chest", 18)} ${tr("Thắng trận nhận:")} <b style="color:${rm.color}">${c.name} (${rm.name})</b> ${tr("— Mở trong Kho đồ!")}</div>`);
      }
      break;
    }
    case "invState":
      syncRoomEquipped(m.items);
      setInventoryData({ crates: m.crates, keys: m.keys, spinTickets: m.spinTickets, items: m.items });
      break;
    case "crateOpened":
      playCsgoUnbox(m.crateId, m.instance, m.bonusSpins);
      break;
    case "wheelResult":
      if (m.coins) { grantReward(m.coins, 0); ui.refreshHub(); }
      playWheelSpin(m.slotIndex, m.rewardLabel, m.rarity, m.instance);
      break;
    case "marketState":
      setMarketListings(m.listings);
      break;
    case "marketOffers":
      setMarketOffers(m.offers);
      break;
    case "marketHistory":
      setMarketHistory({ itemId: m.itemId, floorPrice: m.floorPrice, lastSale: m.lastSale, history: m.history });
      break;
    case "error":
      if (m.code === "DISCONNECTED") {
        awaitingMatchResume = !!resumeInfo;
        input.clearTouch();
        showReconnecting();
        break;
      }
      if (m.code === "CREATOR_NOT_REGISTERED" && creatorPanel.isOpen) break;
      spec.onDropError(m.code);
      if (m.code === "SPIN_FAILED") cancelWheelSpin();
      if (m.code === "RESUME_FAILED") {
        awaitingMatchResume = false;
        clearReconnecting();
        resetToTitle();
      }
      if (m.code === "SIWS_EXPIRED" || (m.code === "NEED_WALLET" && wallet)) {
        friendsPanel.clear();
        wallet = null;
        localStorage.removeItem("bb.token");
        localStorage.removeItem("bb.wallet");
        { const wi = document.getElementById("walletInfo"); if (wi) wi.textContent = tr("Chưa liên kết ví"); }
        { const bw = document.getElementById("btnWallet"); if (bw) bw.textContent = tr("Kết nối ví"); }
        ui.refreshHub();
        renderShop();
        spec.renderDonate();
      }
      if (!playing) spectator = false;
      toast(`${m.msg}`, "warn");
      break;
  }
});

// ---------- HUD ----------
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const hudCache = { scores: "", effects: "", sell: "", carry: "", mini: 0 };
const powerNames = { rocket: "Súng tên lửa", hot_potato: "Bom chuyền tay", blower: "Máy thổi gió" } as const;

/** Nền minimap vẽ một lần cho mỗi map; mỗi lần cập nhật chỉ vẽ chấm người/kho */
let miniBg: HTMLCanvasElement | null = null, miniMap = "";
function drawMinimap(s: NonNullable<typeof gs.latest>) {
  if (!settings.showMinimap) return;
  const cv = $("minimap") as HTMLCanvasElement;
  const now = performance.now();
  if (now - hudCache.mini < 90) return;
  hudCache.mini = now;
  const def = gs.mapDef, W = cv.width, k = W / (def.half * 2 + 4), c = (v: number) => W / 2 + v * k;
  const miniKey = [def.id, def.vaults.length, gs.showSellVaults].join(':');
  if (miniMap !== miniKey || !miniBg) {
    miniMap = miniKey;
    miniBg = document.createElement("canvas"); miniBg.width = miniBg.height = W;
    const g = miniBg.getContext("2d")!;
    g.fillStyle = def.theme.water ?? "#bfe3ff"; g.globalAlpha = 0.55; g.fillRect(0, 0, W, W); g.globalAlpha = 1;
    const col = def.theme.colors as Record<string, string>;
    for (const b of def.boxes) { if (b.hidden && !b.terrain) continue; g.fillStyle = col[b.kind] ?? "#999"; g.globalAlpha = b.kind === "dock" || b.kind === "island" ? 0.8 : 1; g.fillRect(c(b.pos[0] - b.size[0] / 2), c(b.pos[2] - b.size[2] / 2), b.size[0] * k, b.size[2] * k); }
    g.globalAlpha = 1;
    if (gs.showSellVaults) def.vaults.forEach((v, t) => { g.fillStyle = TEAM_COLORS[t]; g.fillRect(c(v[0]) - 5, c(v[2]) - 5, 10, 10); g.strokeStyle = "#000"; g.strokeRect(c(v[0]) - 5, c(v[2]) - 5, 10, 10); });
  }
  const g = cv.getContext("2d")!;
  g.clearRect(0, 0, W, W);
  g.drawImage(miniBg, 0, 0);
  const gate = activeEscapeGate(def, s.mechanics ?? []);
  if (gate) {
    g.strokeStyle = "#62f7aa";
    g.beginPath(); g.arc(c(gate.pos[0]), c(gate.pos[2]), Math.max(4, gate.radius * k), 0, Math.PI * 2); g.stroke();
  }
  for (const t of s.treasures) {
    g.fillStyle = t.state === "incoming" ? "#ff3344" : "#ffd23f";
    g.beginPath(); g.moveTo(c(t.p[0]), c(t.p[2]) - 6); g.lineTo(c(t.p[0]) + 6, c(t.p[2])); g.lineTo(c(t.p[0]), c(t.p[2]) + 6); g.lineTo(c(t.p[0]) - 6, c(t.p[2])); g.fill();
    g.strokeStyle = "#000"; g.stroke();
  }
  for (const p of s.players) {
    if (p.dead || (p.invis && p.team !== myTeam)) continue;
    g.fillStyle = TEAM_COLORS[p.team];
    g.beginPath(); g.arc(c(p.p[0]), c(p.p[2]), p.id === myId ? 4.5 : 3, 0, 7); g.fill();
    if (p.id === myId) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); g.lineWidth = 1; }
    if (p.treasure) { g.strokeStyle = "#ffd23f"; g.beginPath(); g.arc(c(p.p[0]), c(p.p[2]), 6, 0, 7); g.stroke(); }
  }
}

/** Mũi tên mép màn hình chỉ tới Kho Báu khi nó nằm ngoài tầm nhìn */
const arrowEls = new Map<number, HTMLElement>();
function drawArrows(s: NonNullable<typeof gs.latest>) {
  const root = $("arrows");
  const seen = new Set<number>();
  const meSnap = s.players.find((p) => p.id === myId);
  type Tgt = { id: number; p: [number, number, number]; color: string };
  const tg: Tgt[] = [];
  for (const t of s.treasures) if (t.state !== "thrown") tg.push({ id: t.id, p: t.p, color: t.state === "incoming" ? "#ff5a5f" : t.kind === "cursed" ? "#b05aff" : t.stolenFrom >= 0 ? "#4cd97b" : "#ffd23f" }); // quy ước màu T3: nguy hiểm đỏ cam, phần thưởng vàng, rương nguyền tím
  // C5: đang ôm rương → mũi tên chỉ về két của đội mình
  const gate = activeEscapeGate(gs.mapDef, s.mechanics ?? []);
  const destination = gs.showSellVaults && meSnap?.treasure ? gs.mapDef.vaults[meSnap.team] : gate?.pos;
  if (destination && meSnap?.treasure) tg.push({ id: -1, p: destination, color: gate ? "#62f7aa" : "#6fd3ff" });
  for (const t of tg) {
    seen.add(t.id);
    const st = gs.project(t.p[0], t.p[1] + 1, t.p[2]);
    const onScreen = !st.behind && st.x > 40 && st.x < innerWidth - 40 && st.y > 40 && st.y < innerHeight - 40;
    let el = arrowEls.get(t.id);
    if (!el) { el = document.createElement("div"); el.className = "arrow"; el.innerHTML = `<i>${icon("arrow", 26)}</i><small></small>`; root.appendChild(el); arrowEls.set(t.id, el); }
    el.style.display = onScreen ? "none" : "grid";
    if (onScreen) continue;
    const cx = innerWidth / 2, cy = innerHeight / 2;
    let dx = st.x - cx, dy = st.y - cy;
    if (st.behind) { dx = -dx; dy = -dy; }
    const ang = Math.atan2(dy, dx);
    const k = Math.min((cx - 50) / Math.max(1, Math.abs(Math.cos(ang))), (cy - 70) / Math.max(1, Math.abs(Math.sin(ang))));
    el.style.left = `${cx + Math.cos(ang) * k}px`;
    el.style.top = `${cy + Math.sin(ang) * k}px`;
    (el.firstChild as HTMLElement).style.transform = `rotate(${ang}rad)`;
    (el.firstChild as HTMLElement).style.color = t.color;
    const d = meSnap ? Math.round(Math.hypot(meSnap.p[0] - t.p[0], meSnap.p[2] - t.p[2])) : 0;
    (el.lastChild as HTMLElement).textContent = `${d}m`;
  }
  for (const [id, el] of arrowEls) if (!seen.has(id)) { el.remove(); arrowEls.delete(id); }
}

function renderHud() {
  const s = gs.latest;
  if (!s) return;
  renderModeStatus(s, spectator ? undefined : myId, settings.quality === 'low' || settings.reduceMotion);
  const mode = s.modeState;
  const leftSec = mode?.phaseLeft ?? (duration > 0 ? Math.max(0, duration - s.time) : s.time);
  const timerEl = $("timer");
  timerEl.classList.toggle("hidden", mode?.mode === "last_stand" && (spectator || !leftSec));
  timerEl.textContent = mode || duration > 0 ? fmt(leftSec) : `∞ ${fmt(s.time)}`;
  timerEl.classList.toggle("urgent", duration > 0 && leftSec <= 30 && leftSec > 0);
  const scoresHtml = mode ? modeScoreMarkup(s, matchTeamFormat === "ffa", spectator ? undefined : myId) : s.vaults.map((v) =>
    `<div class="score ${v.team === myTeam && !spectator ? "me" : ""} ${v.cracked ? "cracked" : ""}" style="--c:${TEAM_COLORS[v.team]}">
      <b>${settings.teamSymbols ? `<i class="sym">${TEAM_SYMBOLS[v.team]}</i> ` : ""}<span>${TEAM_NAMES[v.team]}</span>${v.team === myTeam && !spectator ? `<small>${tr("BẠN")}</small>` : ""}</b><span class="n">${icon("coin", 16)}${v.bank} / ${OBJECTIVE.winCount}</span>
      <div class="bar"><i style="width:${Math.min(100, (v.bank / OBJECTIVE.winCount) * 100)}%;background:${TEAM_COLORS[v.team]}"></i></div></div>`).join("");
  if (scoresHtml !== hudCache.scores) { hudCache.scores = scoresHtml; $("scores").innerHTML = scoresHtml; } // P8: chỉ ghi DOM khi đổi
  const me = s.players.find((p) => p.id === myId);
  const carryEl = $("carry");
  const playerHud = !!me && !spectator && gs.mapDef.id !== PRACTICE_MAP.id;
  const eliminated = playerHud && me.dead && (gs.gameMode === "last_stand" || gs.gameMode === "chaos_lab");
  $("hud").classList.toggle("player-hud", playerHud);
  $("hud").classList.toggle("is-out", eliminated);
  $("hud").classList.toggle("has-vaults", gs.showSellVaults);
  if (me) {
    carryEl.classList.remove("hidden");
    const mineT = s.treasures.find((t) => t.carrier === myId);
    const carryMode = me.dead || me.dazed || me.bombT !== undefined ? "warn" : mineT ? "gold" : "";
    carryEl.dataset.state = carryMode;
    const watched = eliminated && s.players.find(p => p.id === gs.watchedPlayerId && !p.dead);
    const carryHtml = eliminated ? `<b>${icon("warn", 14)} ${tr("Đang xem")}</b> <span>${watched ? tr("Đang theo dõi") + " " + esc(watched.name) + " · " : ""}${tr("Chờ vòng tiếp theo")}</span>`
      : me.dead ? `${icon("warn", 16)} ${tr("Đang hồi sinh…")}`
      : me.bombT !== undefined ? `${icon("warn", 16)} <b>${me.bombT.toFixed(1)}s</b> · ${tr("Chạm hoặc đấm để chuyền bom")}`
      : me.dazed ? `${icon("warn", 16)} Choáng!`
      : gs.gameMode === "heist_rush" ? icon("chest", 16) + " " + tr(mineT
        ? activeEscapeGate(gs.mapDef, s.mechanics ?? []) ? "Mang rương tới bến đang mở" : "Chờ bến thoát mở"
        : "Nhặt rương để đưa tới bến")
      : gs.gameMode === "last_stand" || gs.gameMode === "chaos_lab" ? tr("Sống sót để thắng vòng")
      : gs.gameMode === "team_score" ? tr("Đưa vật ghi điểm vào mục tiêu")
      : mineT ? (mineT.state === "selling" ? `${icon("coin", 16)} Đang bán… ${Math.round(mineT.sellProgress * 100)}% · giữ trong vòng bán` : mineT.sellProgress > 0 ? `${icon("coin", 16)} Đã bán ${Math.round(mineT.sellProgress * 100)}% · về vòng bán tiếp` : `${icon("chest", 16)} Mang về vòng bán · ${renderKeycap(keybinds.grab, 22)} chuyền`)
      : me.pw ? `${icon(me.pw.kind === "rocket" ? "target" : "power", 16)} <b>${tr(powerNames[me.pw.kind])} · ×${me.pw.ammo}</b>${me.pw.kind === "rocket" ? ` · ${tr("Ngắm xuống để bật lên")}` : ""}`
      : input.isTouch ? `${icon("chest", 16)} ${tr("Giành Kho Báu")}`
      : `${icon("chest", 16)} Giành Kho Báu · giữ ${renderKeycap(keybinds.interact, 22)} ở két địch để cướp`;
    if (carryHtml !== hudCache.carry) { hudCache.carry = carryHtml; carryEl.innerHTML = carryHtml; }
    show("steal", gs.showSellVaults && me.stealing > 0);
    (($("steal").querySelector("i")) as HTMLElement).style.width = `${me.stealing * 100}%`;
  } else {
    carryEl.dataset.state = "";
    carryEl.classList.add("hidden");
    hudCache.carry = "";
  }
  // thanh bán kho báu cho mọi người thấy → lao vào phá
  const sell = gs.showSellVaults ? s.treasures.filter((t) => t.sellTeam >= 0).sort((a, b) => b.sellProgress - a.sellProgress)[0] : undefined;
  const sellHtml = sell ? `${tr("Đội")} ${tr(TEAM_NAMES[sell.sellTeam])} ${tr(sell.state === "selling" ? "đang bán" : "bán dở")} ${tr("Kho Báu")} · ${Math.round(sell.sellProgress * 100)}%<div class="bar"><i style="width:${sell.sellProgress * 100}%;background:${TEAM_COLORS[sell.sellTeam]}"></i></div>` : "";
  if (sellHtml !== hudCache.sell) { hudCache.sell = sellHtml; $("sellbar").innerHTML = sellHtml; show("sellbar", !!sell); }
  const fxList = [...activeEffects.values()];
  const shown = fxList.slice(-5);
  const extra = fxList.length - shown.length;
  const fxHtml = shown.map((e) => `<span class="fx-chip tier-${e.tier ?? "silver"}" title="${e.name}">${icon(e.icon, 13)}<b>${e.name}</b></span>`).join("")
    + (extra > 0 ? `<span class="fx-chip fx-more" title="${fxList.map((x) => x.name).join(" · ")}">+${extra}</span>` : "");
  if (fxHtml !== hudCache.effects) { hudCache.effects = fxHtml; $("effects").innerHTML = fxHtml; }
  const nowMs = performance.now();
  if (ev) {
    const rem = Math.max(0, ev.endsAt - nowMs);
    const cdE = $("eventVote").querySelector(".cd");
    const barE = $("eventVote").querySelector<HTMLElement>(".vbar i");
    if (cdE) cdE.textContent = `${Math.ceil(rem / 1000)}s`;
    if (barE) barE.style.width = `${Math.max(0, Math.min(100, (rem / ev.totalMs) * 100))}%`;
    $("eventVote").classList.toggle("urgent", rem <= 4000 && !ev.pick);
  }
  drawMinimap(s);
  drawArrows(s);
  drawPings(gs, s.players.find((p) => p.id === myId)?.p ?? null);
  drawBounty(gs, s.players, new Set(s.players.filter((p) => p.team === myTeam).map((p) => p.id)));
  // Nút kỹ năng tròn có hồi chiêu (luôn hiện trong trận cho người chơi)
  const skBtn = $("skillBtn");
  const meSk = !spectator ? s.players.find((p) => p.id === myId) : null;
  if (meSk && playing) {
    skBtn.classList.remove("hidden");
    const sk = ANIMAL_SKILLS[meSk.animal];
    (skBtn as HTMLButtonElement).disabled = meSk.dead;
    const skillLabel = eliminated ? tr("Đã loại") : meSk.invis ? tr("Đang ẩn thân") : tr(sk.name);
    if ($("skName").textContent !== skillLabel) $("skName").textContent = skillLabel;
    if (skillAnimal !== meSk.animal) {
      skillAnimal = meSk.animal;
      skBtn.style.setProperty("--sk-c", sk.color);
      skBtn.title = `${tr(sk.name)}: ${skillDetails(sk)} (${sk.cd}s)`;
      $("skIcon").innerHTML = skillIcon(sk.kind, 34);

    }
    $("skKey").textContent = keyLabel(keybinds.skill);
    const rem = Math.max(0, skillReadyAt - s.time);
    const onCd = rem > 0.05;
    skBtn.classList.toggle("on-cd", onCd);
    if (onCd) {
      const deg = Math.min(360, (rem / Math.max(0.1, skillCdDur)) * 360);
      skBtn.style.setProperty("--cd-deg", `${deg.toFixed(1)}deg`);
      $("skCd").textContent = rem >= 1 ? `${Math.ceil(rem)}` : rem.toFixed(1);
    } else {
      skBtn.style.setProperty("--cd-deg", "0deg");
    }
  } else {
    skBtn.classList.add("hidden");
  }
}

function skillDetails(sk: (typeof ANIMAL_SKILLS)[AnimalId]) {
  const details = [tr(sk.desc)];
  if (sk.radius && !sk.inner) {
    const label = sk.force && sk.dashSpeed ? tr("Vùng va chạm") : tr("Tầm");
    details.push(label + " " + sk.radius + " m");
  }
  if (sk.daze) details.push(tr("Choáng") + " " + sk.daze + "s");
  if (sk.kind === "heal") details.push(tr("Miễn choáng") + " " + sk.dur + "s");
  return details.join(" · ");
}

// The simulation can stop sending snapshots during a core vote.
function tickCoreVote(now: number) {
  if (!aug || spectator) return;
  const rem = Math.max(0, aug.endsAt - now);
  const clock = $("vote").querySelector(".cd");
  const bar = $("vote").querySelector<HTMLElement>(".vbar i");
  const time = `${Math.ceil(rem / 1000)}s`;
  if (clock && clock.textContent !== time) clock.textContent = time;
  if (bar) bar.style.width = `${Math.min(100, rem / aug.totalMs * 100)}%`;
  $("vote").classList.toggle("urgent", rem <= 5000 && !aug.pick);
}

function updateTallies() {
  if (!aug) return;
  const counts = aug.cards.slice(0, 3).map(card => aug!.tally[card.id] ?? 0);
  const high = Math.max(...counts);
  const unique = high > 0 && counts.filter(n => n === high).length === 1;
  $("vote").querySelectorAll<HTMLElement>(".vcard").forEach((card, index) => {
    const count = counts[index];
    const lead = unique && count === high;
    card.classList.toggle("leading", lead);
    const chip = card.querySelector<HTMLElement>(".vcount")!;
    chip.classList.toggle("has", count > 0);
    chip.innerHTML = `${icon("users", 12)}<b>${count}${lead ? " · " + tr("Dẫn đầu") : ""}</b>`;
  });
}

function renderVote() {
  if (!aug || spectator) return;
  show("vote");
  const tierName: Record<string, string> = { map: "Lõi Bản Đồ", silver: "Lõi Bạc", gold: "Lõi Vàng", diamond: "Lõi Kim Cương" };
  const tierIcon: Record<string, string> = { map: "globe", silver: "star", gold: "trophy", diamond: "diamond" };
  const picked = !!aug.pick;
  const rem = Math.max(0, Math.ceil((aug.endsAt - performance.now()) / 1000));
  $("vote").className = `vote-wrap tier-${aug.tier} ${picked ? "picked" : ""}`;
  $("vote").innerHTML = `
    <div class="vpanel">
      <div class="vhead">
        <span class="vtitle">${icon(tierIcon[aug.tier] ?? "diamond", 20)} <b>${tr("CHỌN LÕI")} <span class="vround">${aug.phase}</span></b> <em class="vtier-pill">${tr(tierName[aug.tier] ?? aug.tier)}</em></span>
        <span class="vhead-r">
          ${picked ? `<span class="vpick-st">${icon("check", 14)} ${tr("Đã chọn")}</span>` : tr("Chọn 1/3 lõi")}
          <span class="cd">${rem}s</span>
        </span>
      </div>
      <div class="vbar"><i style="width:${Math.max(0, Math.min(100, ((aug.endsAt - performance.now()) / aug.totalMs) * 100))}%"></i></div>
      <div class="vcards">` +
      aug.cards.slice(0, 3).map((c, i) => {
        const on = aug!.pick === c.id;
        return `<button type="button" class="card vcard tier-${c.tier} ${on ? "on" : ""}" data-id="${c.id}" aria-pressed="${on}">
          <span class="vc-crest">${icon(c.icon || "diamond", 46)}</span>
          <b class="vc-title">${esc(tr(c.name))}</b>
          ${englishName(c.name) !== tr(c.name) ? `<small data-no-i18n>${esc(englishName(c.name))}</small>` : ""}
          <span class="desc">${esc(tr(c.desc))}</span>
          <span class="vc-foot">
            <kbd class="vk-num">${i + 1}</kbd>
            <span class="vcount"></span>
          </span>
          ${on ? `<span class="vpicked-tag">${icon("check", 13)} ${tr("Đã chọn")}</span>` : ""}
        </button>`;
      }).join("") + `</div>
    </div>`;
  updateTallies();
  $("vote").querySelectorAll<HTMLElement>(".card").forEach((el) => el.onclick = () => voteCard(el.dataset.id!));
}
function voteCard(id?: string) {
  if (!aug || !id) return;
  const c = aug.cards.find((x) => x.id === id);
  if (!c) return;
  aug.pick = id;
  net.send({ t: "voteAug", cardId: id });
  sfx.vote();
  renderVote();
}

function renderEventVote() {
  if (!ev) return;
  show("eventVote");
  const paid = spectator && profile?.chaosVote.paid && (ev.treasury || ev.program) && wallet;
  const rem = Math.max(0, Math.ceil((ev.endsAt - performance.now()) / 1000));
  $("eventVote").innerHTML = `
    <div class="vhead"><span>${icon("warn", 16)} <b>${tr(input.isTouch ? "Sự kiện" : "Sự kiện Hỗn loạn")}</b></span><span class="cd">${rem}s</span></div>
    <div class="vbar"><i style="width:${Math.max(0, Math.min(100, ((ev.endsAt - performance.now()) / ev.totalMs) * 100))}%"></i></div>
    <div class="small"><span class="vote-key">${tr("Chọn nhanh phím 7 · 8 · 9")}</span>${paid ? ` <span>${tr("Khán giả mua thêm phiếu (devnet)")}</span>` : ""}</div>` +
    ev.options.map((o, i) => `<div class="card evcard ${ev!.pick === o ? "on" : ""}" data-id="${o}" title="${esc(tr(EVENTS[o].desc))}"><kbd>${7 + i}</kbd><div><b>${esc(tr(EVENTS[o].name))}</b><div class="small">${esc(tr(input.isTouch && !spectator ? MOBILE_EVENT_HINTS[o] : EVENTS[o].desc))}</div>
      ${paid ? `<button class="buy" data-id="${o}">${tr(`+3 phiếu · ${(quadraticCost(3) / 1e9).toFixed(3)} SOL`)}</button>` : ""}</div></div>`).join("");
  $("eventVote").querySelectorAll<HTMLElement>(".card").forEach((el) => el.onclick = () => voteEvent(el.dataset.id as EventId));
  $("eventVote").querySelectorAll<HTMLButtonElement>(".buy").forEach((b) => b.onclick = async (e) => {
    e.stopPropagation();
    if (!ev || !(ev.treasury || ev.program)) return;
    try {
      b.textContent = tr("Đang ký…");
      const signature = ev.program && ev.round
        ? await castVoteOnchain({ program: ev.program, round: ev.round, optionIndex: ev.options.indexOf(b.dataset.id as EventId), qty: 3 })
        : await sendPaidVote({ treasury: ev.treasury!, matchId: ev.matchId, window: ev.window, option: b.dataset.id!, qty: 3 });
      net.send({ t: "paidVote", signature, option: b.dataset.id as EventId, qty: 3 });
      b.textContent = tr("Đã gửi");
    } catch (err) { b.textContent = tr("Lỗi"); toast((err as Error).message, "warn"); }
  });
}
function voteEvent(o: EventId) {
  if (!ev) return;
  ev.pick = o;
  net.send({ t: "voteEvent", option: o });
  renderEventVote();
}

initChat((m) => net.send(m), () => ({ inMatch: playing }));
initPing((m) => net.send(m), gs, () => ({ inMatch: playing, team: myTeam, spectator }));
onKeybinds(() => { hudCache.carry = ""; });
addEventListener("keydown", (e) => {
  if (capturingKey) return;
  if (e.code === keybinds.mute && (e.target as HTMLElement)?.tagName !== "INPUT") toast(toggleMute() ? "Tắt tiếng" : "Bật tiếng");
  if (!playing) return;
  const n = Number(e.key);
  if (aug && n >= 1 && n <= 3) voteCard(aug.cards[n - 1]?.id);
  if (ev && n >= 7 && n <= 9 && ev.options[n - 7]) voteEvent(ev.options[n - 7]);
});

// ---------- Vòng lặp ----------
let last = performance.now();
let inputAcc = 0;
let netStatsOn = settings.showFps, netLast = 0, netBytes = 0, netFrames = 0, pingAt = 0;
show("netstats", netStatsOn);
onSettings((st) => { netStatsOn = st.showFps; show("netstats", netStatsOn); });
addEventListener("keydown", (e) => {
  if (e.code === "Tab" && spectator && playing) { e.preventDefault(); spec.next(); }
  if (e.code === "F3") { e.preventDefault(); saveSettings({showFps: !netStatsOn}); }
  if (e.code === "F4") { e.preventDefault(); pred.enabled = !pred.enabled; localStorage.setItem("bb.predict", pred.enabled ? "1" : "0"); toast(`Client prediction: ${pred.enabled ? "BẬT" : "TẮT"}`); }
});
let appPaused = false;
function frame(now: number) {
  if (appPaused) return;
  requestAnimationFrame(frame);
  if (aug) tickCoreVote(now);
  if (settings.fpsCap > 0 && now - last < 1000 / settings.fpsCap - 1.5) return;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  try {
    if (playing && input.enabled && net.open && !awaitingMatchResume) {
      // mỗi bước 1/60s: đọc input, dự đoán, rồi gửi cả lô bước của frame này (server tiêu thụ 1 bước/tick → hai bên mô phỏng cùng chuỗi input)
      const steps = pred.step(dt, () => { const i = input.read(); const vt = gs.serverTime(); if (vt > 0) i.vt = +vt.toFixed(3); tut.onInput(i); return i; }); // vt: thời điểm server mà client đang nhìn thấy (lag compensation)
      if (steps.length) net.send({ t: "inputs", l: steps });
    }
    // F3: thông số mạng để kiểm tra
    if (netStatsOn) {
      netFrames++;
      if (now - netLast > 1000) {
        $("netstats").textContent = `FPS ${netFrames} · ${gs.stats()} · ping ~${Math.round(pred.rtt)}ms · tải xuống ${((net.bytesIn - netBytes) * 8 / 1000).toFixed(0)} kbps · dự đoán ${pred.enabled ? (pred.active ? "BẬT" : "chờ") : "TẮT"} (lệch ${pred.lastError.toFixed(2)}m)`;
        netBytes = net.bytesIn; netLast = now; netFrames = 0;
      }
    }
    if (playing && !spectator) { telN++; telSum += dt; telMax = Math.max(telMax, dt); }
    if (now - pingAt > 1000) { pingAt = now; ui.setPing(pred.rtt); }
    if (useLegacyRenderer) gs.render(dt);
  } catch (err) {
    console.error("[frame]", err);
  }
}
requestAnimationFrame(frame);

// ---------- Khởi động ----------
/** G3: số liệu hiệu năng ẩn danh, chỉ gửi khi người chơi bật trong Cài đặt → Hiển thị */
let telN = 0, telSum = 0, telMax = 0;
function sendTelemetry() {
  if (!settings.telemetry || telN < 120) { telN = telSum = telMax = 0; return; }
  const body = { fps: Math.round(telN / telSum), worstMs: Math.round(telMax * 1000), ping: Math.round(pred.rtt), quality: settings.quality, touch: input.isTouch, w: innerWidth, h: innerHeight, pr: +devicePixelRatio.toFixed(2), mapId: gs.mapDef.id, calls: (gs.renderer as { info?: { render?: { calls?: number } } } | null)?.info?.render?.calls ?? 0 };
  telN = telSum = telMax = 0;
  try { void fetch("/api/telemetry", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true }); } catch { /* bỏ qua */ }
}
let practiceInitialized = false;
function initPracticeOptions(animal: AnimalId, skin?: SkinId) {
  const root = $("practiceOptions");
  const animals = Object.keys(ANIMALS).map(id => [id, tr(ANIMALS[id as AnimalId].name)] as [AnimalId, string]);
  const skins: [SkinId | undefined, string][] = [[undefined, tr("Mặc định")]];
  for (const item of Object.values(SKINS)) skins.push([item.id, tr(item.name)]);
  root.innerHTML = stepperHtml("practiceAnimal", tr("Thú"), tr(ANIMALS[animal].name))
    + stepperHtml("practiceSkin", tr("Skin"), skin ? tr(SKINS[skin].name) : skins[0][1]);
  let pending: number | undefined;
  function apply(reset = false) {
    window.clearTimeout(pending);
    pending = window.setTimeout(() => {
      if (!playing || gs.mapDef.id !== PRACTICE_MAP.id) return;
      net.send({ t: "practiceLook", animal, skin, reset });
      if (reset) gs.camYaw = 0;
    }, 160);
  }
  wireStepper(root, "practiceAnimal", animals, animal, value => { animal = value; apply(); });
  wireStepper(root, "practiceSkin", skins, skin, value => { skin = value; apply(); });
  $("practiceReset").onclick = () => apply(true);
}

function resetToTitle() {
  show("practicePanel", false);
  saveResume(null);
  awaitingMatchResume = false;
  tut.stop();
  playing = false;
  aug = null;
  show("vote", false);
  if (!$("mset").classList.contains("hidden")) $("msetClose").click();
  creatorPanel.setHost(false);
  clearEventFx();
  spec.setActive(false); gs.setCrowd(0, [0, 0, 0, 0]);
  spectator = false;
  input.enabled = false;
  document.exitPointerLock?.();
  gs.reset(); clearChat(); clearPings(); clearBounty(); toggleEmoteBar(false);
  const roomUrl = new URL(location.href);
  roomUrl.searchParams.delete("room");
  history.replaceState(null, "", roomUrl);
  ui.afterLeft();
}

probeEmotes();
let finishMatchLoad: (() => void) | undefined;
function startVault(mode: string, match = false) {
  finishMatchLoad?.();
  const bar = $("loadbar");
  $("vaultServer").textContent = match ? tr("Máy chủ · Đã kết nối") : tr("Máy chủ · Đang khởi động");
  $("vaultMode").textContent = mode;
  $("vaultCaption").textContent = tr("Đội thú đang lao về Két Kho Báu");
  const light = settings.reduceMotion || settings.quality === "low" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stage = light ? null : new VaultStage();
  gs.loadingStage = stage;
  const prepared = stage?.prepare().catch(e => console.warn("[vault]", e));
  bar.classList.remove("done");
  const progress = (fraction: number) => {
    const value = Math.round(fraction * 100) + "%";
    bar.style.setProperty("--loaded", value);
    $("vaultPct").textContent = value;
  };
  const tick = (e: Event) => progress((e as CustomEvent<number>).detail * (stage ? .9 : 1));
  bar.classList.toggle("waiting-snap", match);
  progress(0);
  if (!match) document.addEventListener("bb:load", tick);
  let closed = false;
  const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
  const intro = stage && !match ? Promise.race([wait(1800), prepared!.then(async () => {
    if (stage.ready) await wait(1050);
  })]) : Promise.resolve();
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener("bb:load", tick);
    progress(1);
    bar.classList.add("done");
    bar.classList.remove("vault-live");
    gs.loadingStage = null;
    stage?.dispose();
    document.dispatchEvent(new Event("bb:vault-closed"));
  };
  return { close, intro };
}
const boot = startVault([tr(modeNames[draft.gameMode]), shortFormat(draft.teamFormat), tr(MAPS[draft.map]?.name ?? "")].join(" · "));
await Promise.all([loadAssets(), boot.intro]);
boot.close();
// Rapier phía client (~1.6 MB gzip) chỉ để ragdoll hình ảnh: bỏ qua trên mạng tiết kiệm dữ liệu, điện thoại và mức đồ hoạ Thấp (dùng ragdoll lò xo sẵn có)
const lowData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
const wantRapier = () => !lowData && !matchMedia("(pointer:coarse)").matches && settings.quality !== "low";
if (wantRapier()) (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500)))(() => initRagdoll().catch((e) => console.warn("ragdoll Rapier không khởi tạo được, dùng lò xo mềm", e)));
gs.buildMap(gs.mapDef); // dựng lại map để có props 3D vừa nạp
mountGuide();
document.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("[data-tut-exit]")) { tut.stop(); net.send({ t: "leaveRoom" }); resetToTitle(); } });
document.addEventListener("bb:layout-end", () => { hudCache.scores = ""; hudCache.carry = ""; hudCache.sell = ""; hudCache.effects = ""; });
document.addEventListener("bb:lang", () => { skillAnimal = ""; });
// F5 / đóng tab khi đang ở phòng chờ: gửi leaveRoom ngay để không bị kẹt ghost player trong phòng của Host
const leaveLobbyOnUnload = () => {
  if (!playing && ui.currentScreen() === "lobby") {
    saveResume(null);
    net.send({ t: "leaveRoom" });
  }
};
addEventListener("pagehide", leaveLobbyOnUnload);
addEventListener("beforeunload", leaveLobbyOnUnload);
initLayout();
ui.initUI({
  send: (m) => {
    // skin NFT đã xác minh gắn kèm khi tạo/vào phòng
    if (m.t === "spectate" || m.t === "quick" || m.t === "create" || m.t === "join" || m.t === "practice") (m as { fid?: string }).fid = fid;
    if (m.t === "quick") (m as { region?: string }).region = regionOfTz(Intl.DateTimeFormat().resolvedOptions().timeZone);

    if (m.t === "create" || m.t === "join" || m.t === "quick" || m.t === "practice") { m.skin = equipSkin(); m.frame = loadout.frame; m.fxSlots = loadout.fxSlots; m.fx = Object.values(loadout.fxSlots)[0]; m.avatar = getUserAvatar(); }
    net.send(m);
  },
  toast,
  only,
  myId: () => myId,
  setSpectator: (v) => { spectator = v; },
  setShowcase: (on) => gs.setShowcase(on),
  leaveRoom: () => { net.send({ t: "leaveRoom" }); resetToTitle(); },
  connected:()=>net.open,
  voiceAction:()=>{void roomVoice.start();},friendsAction:()=>{if(net.open)friendsPanel.open();else toast(tr('Mất kết nối'),'warn');},
  socialState:()=>({voiceActive:roomVoice.active,voicePending:roomVoice.pending,voicePeers:roomVoice.connected,friendsOnline:friendsPanel.online,friendRequests:friendsPanel.requests}),
  walletState: () => ({ address: wallet, enabled: !!profile?.wallet.connect, cluster }),
  lobbySkins:()=>{const items=(isAdminMode||wallet)?owned():[];return Array.isArray(items)?items.filter(skin=>skin&&typeof skin.asset==='string'&&Object.hasOwn(SKINS,skin.id)):[];},
  walletAction: () => { void walletAction(); },
  walletDisconnect: () => { void walletDisconnect(); },
});
syncDeviceUi();
addEventListener("resize", syncDeviceUi);
addEventListener("orientationchange", syncDeviceUi);
gs.setShowcase(true);
show("hud", false);
initI18n(false);
initMobileRuntime(
  () => {
    const modal = $("modal");
    if (modal && !modal.classList.contains("hidden")) { modal.classList.add("hidden"); return; }
    const mset = $("mset");
    if (mset && !mset.classList.contains("hidden")) { $("msetClose").click(); return; }
    if (!$("end").classList.contains("hidden")) { $("btnAgain").click(); return; }
    if (!playing && ui.currentScreen() !== "title") ui.back();
  },
  {
    onPause: () => { appPaused = true; input.clearTouch(); setAudioPaused(true); },
    onResume: () => {
      if (appPaused) { appPaused = false; last = performance.now(); requestAnimationFrame(frame); }
      setAudioPaused(false);
    },
    onReconnect: () => { if (!appPaused) void net.connect().catch(showReconnecting); },
  },
);
if (new URLSearchParams(location.search).has("menuedit")) import("./editors/menueditor").then((m) => m.startMenuEditor(gs)); // trang chỉnh nền menu
if (new URLSearchParams(location.search).get("viewer") === "animals") import("./editors/viewer").then((v) => v.startAnimalViewer(gs)); // trang xem thú
document.body.classList.add("ready");
hideSplash();

(async () => {
  void loadModels(); // model glTF tùy chọn (public/models/manifest.json)
  try {
    await net.connect();
    if (!net.open) showReconnecting();
  } catch {
    showReconnecting();
  }
  const room = new URLSearchParams(location.search).get("room");
  const watchPath = /^\/watch\/([A-Za-z0-9]+)/.exec(location.pathname)?.[1];
  const watchCode = (watchPath ?? new URLSearchParams(location.search).get("watch") ?? "").trim().toUpperCase();
  const watchFollow = (new URLSearchParams(location.search).get("follow") ?? "").trim();
  if (watchCode) {
    // Chế độ xem 3D chỉ đọc nhúng iframe cho Byte AI Streamer (cô lập hoàn toàn, tự chạy không cần click/cookie)
    spectator = true;
    gs.followName = watchFollow || null;
    gs.setShowcase(false);
    only("hud");
    net.send({ t: "spectate", code: watchCode, fid });
  } else if (room) {
    ui.prefillCode(room);
  }
  if (navigator.serviceWorker && import.meta.env.PROD) navigator.serviceWorker.register("/sw.js").catch(() => {});
})();
