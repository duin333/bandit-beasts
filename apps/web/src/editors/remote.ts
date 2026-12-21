import { CRATE_BY_ID, CROWD, DONATE, FREE_CHAOS, TEAM_NAMES, type C2S, type DonatePack, type S2C, type StreamDropEvent } from "@bb/shared";
import { getServerHttpUrl, getServerWsUrl } from "../services/mobile";
import { getLang, initI18n, setLang, tr } from "../i18n/i18n";
import { hydrateIcons } from "../ui/icons";
import "../styles/bb-tokens.css";
import "../styles/bb-motion.css";
import "../styles/bb-surfaces.css";
import "../styles/remote.css";

initI18n(false);
hydrateIcons();
const language = document.querySelector<HTMLSelectElement>("#remote-lang")!;
language.value = getLang() === "vi" ? "vi" : "en";
language.addEventListener("change", () => setLang(language.value === "vi" ? "vi" : "en"));

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const fid = (() => { try { let id = localStorage.getItem("bb_fid"); if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem("bb_fid", id); } return id; } catch { return crypto.randomUUID().replace(/-/g, ""); } })();
let ws: WebSocket | undefined, generation = 0, retry = 0, code = "", live = false, connected = false, busy = false;
let donateCfg: Extract<S2C, { t: "donateCfg" }> | undefined, walletAddress: string | null = null, pendingSignature = "";
let activeDrop: StreamDropEvent | undefined, claimPending = false, boostAt = 0;
const claimed = new Set<string>(), cheerAt = [0, 0, 0, 0];
const receipts = new Set<string>();
const pending = new Map<string, { resolve: (m: S2C) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
function say(message: string) { el("remote-message").textContent = tr(message); }
function send(message: C2S) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message)); }
function reply<K extends S2C["t"]>(type: K, message: C2S): Promise<Extract<S2C, { t: K }>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(type); reject(new Error("Máy chủ chưa phản hồi")); }, 8000);
    pending.set(type, { resolve: m => resolve(m as Extract<S2C, { t: K }>), reject, timer }); send(message);
  });
}
function rejectPending(message: string) { for (const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error(message)); } pending.clear(); }
function refresh() {
  const now = Date.now();
  document.querySelectorAll<HTMLButtonElement>("[data-cheer]").forEach(button => { button.disabled = !connected || !live || busy || now < cheerAt[Number(button.dataset.cheer)]; });
  el<HTMLButtonElement>("remote-boost").disabled = !connected || !live || busy || now < boostAt;
  el<HTMLButtonElement>("remote-donate").disabled = !connected || !live || busy || !!pendingSignature || !donateCfg?.open || !donateCfg.program;
  const action = new URL("/api/actions/donate", getServerHttpUrl()); action.searchParams.set("code", code); action.searchParams.set("pack", el<HTMLSelectElement>("remote-pack").value);
  const message = el<HTMLInputElement>("remote-donate-message").value.trim(); if (message) action.searchParams.set("msg", message.slice(0, DONATE.msgMax));
  el("remote-donate").dataset.action = action.href;
  const drop = activeDrop, seconds = drop ? Math.max(0, Math.ceil((drop.expiresAt - now) / 1000)) : 0;
  el("remote-drop").hidden = !drop || !seconds;
  if (drop) {
    const remaining = Math.max(0, drop.totalSlots - drop.claimedCount), didClaim = claimed.has(drop.dropId);
    el("remote-drop-title").textContent = `Stream Drop · ${tr(CRATE_BY_ID[drop.crateId]?.name ?? drop.crateId)}`;
    el("remote-drop-source").textContent = `${drop.triggeredBy} · @${drop.streamerTag}`;
    el("remote-drop-count").textContent = tr(`Còn ${remaining} suất · ${seconds}s`);
    const button = el<HTMLButtonElement>("remote-drop-button"); button.disabled = !connected || busy || didClaim || claimPending || remaining === 0 || seconds === 0;
    button.querySelector("span")!.textContent = didClaim ? "Đã nhận rương" : claimPending ? "Đang nhận…" : remaining ? tr("Nhận rương") : "Đã hết suất";
  }
}
for (let team = 0; team < TEAM_NAMES.length; team++) {
  const button = document.createElement("button"); button.type = "button"; button.classList.add("k-action"); button.dataset.cheer = String(team); button.textContent = tr(`Cổ vũ ${TEAM_NAMES[team]}`);
  button.onclick = () => { cheerAt[team] = Date.now() + CROWD.cheerCdSec * 1000; send({ t: "cheer", team }); refresh(); };
  el("remote-teams").append(button);
}
for (const [id, pack] of Object.entries(DONATE.packs)) {
  const option = document.createElement("option"); option.value = id;
  const updateLabel = () => { option.textContent = `${tr(pack.name)} · ${pack.lamports / 1e9} SOL`; };
  document.addEventListener("bb:lang", updateLabel); updateLabel();
  el("remote-pack").append(option);
}
el("remote-boost").onclick = () => { boostAt = Date.now() + FREE_CHAOS.hypeCdSec * 1000; send({ t: "specChaos", kind: "hype" }); refresh(); };
el("remote-drop-button").onclick = () => { if (activeDrop) { claimPending = true; send({ t: "claimStreamDrop", dropId: activeDrop.dropId, fid }); refresh(); } };
el("remote-donate").onclick = async () => {
  if (busy || pendingSignature || !donateCfg?.open) return;
  busy = true; refresh(); say("Đang kết nối ví…");
  try {
    const wallet = await import("../services/wallet");
    const saved = wallet.getSavedWallet(), address = await wallet.connectWallet();
    if (walletAddress !== address) {
      let resumed = false;
      if (saved?.address === address) {
        try {
          const ok = await reply("siwsOk", { t: "siwsResume", token: saved.token, fid }); resumed = ok.pubkey === address;
          if (resumed) try { localStorage.setItem("bb.token", ok.token); } catch { /* optional session persistence */ }
        } catch { /* sign a fresh nonce */ }
      }
      if (!resumed) {
        const nonce = await reply("siwsNonce", { t: "siwsNonce" }); const signed = await wallet.signSiws(nonce.message, address);
        const ok = await reply("siwsOk", { t: "siwsVerify", pubkey: address, ...signed, fid });
        if (ok.pubkey !== address) throw new Error("Không xác minh được ví");
        try { localStorage.setItem("bb.token", ok.token); } catch { /* optional session persistence */ }
      }
      walletAddress = address; el("remote-wallet").textContent = tr(`Ví: ${address.slice(0, 4)}…${address.slice(-4)}`);
    }
    refresh(); say("Xác nhận giao dịch Devnet trong ví của bạn");
    pendingSignature = await wallet.runSolanaAction(el("remote-donate").dataset.action!);
    if (receipts.has(pendingSignature)) confirmDonation();
    else say("Đã gửi giao dịch; đang chờ máy chủ xác nhận");
  } catch (error) { say(error instanceof Error ? error.message : "Không gửi được giao dịch"); }
  finally { busy = false; refresh(); }
};
function confirmDonation() { pendingSignature = ""; say("Máy chủ đã xác nhận donate. Cảm ơn bạn!"); }
function onMsg(message: S2C) {
  const waiter = pending.get(message.t);
  if (waiter) { clearTimeout(waiter.timer); pending.delete(message.t); waiter.resolve(message); }
  if (message.t === "welcome") {
    el("remote-payment").hidden = !message.profile.solana.enabled;
    el("remote-devnet").textContent = tr("DEVNET · Token thử nghiệm không có giá trị. Chọn mạng Devnet trong ví.");
    send({ t: "spectate", code, fid, remote: true });
  } else if (message.t === "start") { live = true; el("remote-state").textContent = tr(`Đã vào phòng ${code}`); }
  else if (message.t === "end") { live = false; el("remote-state").textContent = tr("Trận đấu đã kết thúc"); }
  else if (message.t === "fan") el("remote-fan").textContent = String(message.points);
  else if (message.t === "hype") { const pct = Math.max(0, Math.min(100, Math.round(message.v / message.max * 100))); el("remote-hype").textContent = `${pct}%`; el("remote-hype-fill").style.width = `${pct}%`; }
  else if (message.t === "crowd") document.querySelectorAll<HTMLButtonElement>("[data-cheer]").forEach((b, i) => { b.hidden = i >= message.cheers.length; });
  else if (message.t === "donateCfg") {
    donateCfg = message;
    el("remote-split").textContent = tr(message.hasHost ? `${message.hostPct}% cho chủ phòng · ${100 - message.hostPct}% cho dự án` : "Chủ phòng chưa gắn ví · 100% vào quỹ dự án");
  } else if (message.t === "streamDrop") { activeDrop = { ...message.drop }; claimPending = false; }
  else if (message.t === "streamDropUpdate" && activeDrop?.dropId === message.dropId) { activeDrop.claimedCount = message.claimedCount; activeDrop.totalSlots = message.totalSlots; }
  else if (message.t === "streamDropClaimed") { claimed.add(message.dropId); claimPending = false; say("Đã nhận rương vào Kho đồ của bạn"); }
  else if (message.t === "donated") {
    receipts.add(message.sig); if (receipts.size > 256) receipts.delete(receipts.values().next().value!);
    if (message.sig === pendingSignature) confirmDonation();
  }
  else if (message.t === "prediction") {
    el("remote-prediction").hidden = message.q.state !== "open";
    el("remote-question").textContent = tr(message.q.title); el("remote-options").replaceChildren();
    if (message.q.state === "open") message.q.options.forEach((name, index) => {
      const button = document.createElement("button"); button.type = "button"; button.classList.add("k-action"); button.textContent = tr(name);
      button.onclick = () => send({ t: "predict", qid: message.q.id, option: index, points: 10 }); el("remote-options").append(button);
    });
  } else if (message.t === "error") {
    const waiting = pending.size > 0; rejectPending(message.msg);
    if (!waiting) say(message.msg);
    claimPending = false;
    if (message.code === "ALREADY_CLAIMED" && activeDrop) claimed.add(activeDrop.dropId);
    if (message.code === "DROP_EXHAUSTED" && activeDrop) activeDrop.claimedCount = activeDrop.totalSlots;
  }
  refresh();
}
function connect(nextCode: string) {
  code = nextCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{3,12}$/.test(code)) { say("Mã phòng không hợp lệ"); return; }
  const current = ++generation; ws?.close(); live = false; connected = false; walletAddress = null; rejectPending("Đã đổi phòng");
  ws = new WebSocket(getServerWsUrl()); ws.binaryType = "arraybuffer";
  el("remote-state").textContent = tr(`Đang vào phòng ${code}…`);
  ws.onopen = () => { if (current === generation) { connected = true; retry = 0; refresh(); } };
  ws.onmessage = e => { if (current === generation && typeof e.data === "string") { try { onMsg(JSON.parse(e.data) as S2C); } catch { say("Không đọc được phản hồi máy chủ"); } } };
  ws.onclose = () => {
    if (current !== generation) return;
    connected = false; live = false; walletAddress = null; rejectPending("Mất kết nối máy chủ");
    el("remote-state").textContent = tr("Mất kết nối; đang thử lại…"); refresh();
    setTimeout(() => { if (current === generation) connect(code); }, Math.min(8000, 800 * ++retry));
  };
  ws.onerror = () => { if (current === generation) say("Không kết nối được máy chủ"); };
  const url = new URL(location.href); url.searchParams.set("code", code); history.replaceState(null, "", url);
  const game = new URL("/", location.origin); game.searchParams.set("room", code);
  const server = new URLSearchParams(location.search).get("server"); if (server) game.searchParams.set("server", server);
  el<HTMLAnchorElement>("remote-game").href = game.href; refresh();
}
el<HTMLFormElement>("remote-room-form").onsubmit = e => { e.preventDefault(); connect(el<HTMLInputElement>("remote-code").value); };
const initial = new URLSearchParams(location.search).get("code");
if (initial) { el<HTMLInputElement>("remote-code").value = initial; connect(initial); }
setInterval(refresh, 250); refresh();
