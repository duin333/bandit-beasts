// Trang overlay cho streamer (K8): mở trong OBS (Browser Source). Nền trong suốt: Hype, dự đoán, donate, top fan và Stream Drop.
// Kết nối bằng khoá do server cấp cho host; khoá sai thì server từ chối.
import { CRATE_BY_ID, DEFAULT_STREAMER_POLICY, DONATE, EVENTS, type C2S, type ChaosQueueView, type PredictionQ, type S2C, type StreamDropEvent } from "@bb/shared";
import QRCode from "qrcode";
import { OverlaySpeech } from "./overlay-speech";
import { getServerWsUrl } from "../services/mobile";
import { initI18n, tr } from "../i18n/i18n";
import { hydrateIcons, icon } from "../ui/icons";
import "../styles/bb-tokens.css";
import "../styles/bb-motion.css";
import "../styles/bb-surfaces.css";

initI18n(false);
hydrateIcons();

const $ = (id: string) => document.getElementById(id)!;
const params = new URLSearchParams(location.search);
const code = (params.get("code") ?? "").toUpperCase(), key = params.get("key") ?? "";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const qs = new Map<string, PredictionQ>();
let ws: WebSocket | null = null, retry = 0;
let activeDrop: StreamDropEvent | null = null;
const speech = new OverlaySpeech($("tts-toggle") as HTMLButtonElement);
let minAlertUsd = DEFAULT_STREAMER_POLICY.minAlertUsd;
const alertValues = new Map<string, number>();
let queue: ChaosQueueView = { items: [], paused: false, cooldownLeftSec: 0 };
const remoteUrl = new URL("/remote.html", location.origin);
remoteUrl.searchParams.set("code", code);
// Only explicit public server addresses may be shared. Never copy credentials or query tokens into QR.
try {
  const explicitServer = params.get("server");
  if (explicitServer) {
    const url = new URL(explicitServer);
    if (["ws:", "wss:"].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash) remoteUrl.searchParams.set("server", url.href);
  }
} catch { /* use the same public origin */ }
($("remote-link") as HTMLAnchorElement).href = remoteUrl.href;
void QRCode.toDataURL(remoteUrl.href, { width: 144, margin: 2, errorCorrectionLevel: "M" }).then(url => { ($("remote-qr") as HTMLImageElement).src = url; }).catch(() => { $("remote-qr").hidden = true; });

function renderQueue() {
  const root = $("chaos-queue"); root.replaceChildren();
  const title = document.createElement("h3"); title.textContent = tr(queue.paused ? "Đang giữ hàng đợi" : "Hàng đợi Chaos"); root.append(title);
  if (!queue.items.length) { const p = document.createElement("p"); p.textContent = tr("Đang chờ tương tác"); root.append(p); }
  for (const item of queue.items) {
    const row = document.createElement("p");
    row.textContent = `${item.senderName} · ${item.rawLabel}${item.count > 1 ? ` ×${item.count}` : ""} · ${item.readyInSec}s`;
    root.append(row);
  }
}
setInterval(() => { for (const item of queue.items) item.readyInSec = Math.max(0, item.readyInSec - 1); renderQueue(); }, 1000);

function renderDrop() {
  const drop = activeDrop;
  const seconds = drop ? Math.max(0, Math.ceil((drop.expiresAt - Date.now()) / 1000)) : 0;
  const slots = drop ? Math.max(0, drop.totalSlots - drop.claimedCount) : 0;
  $("stream-drop").hidden = !drop || seconds <= 0 || slots <= 0;
  if (!drop || seconds <= 0 || slots <= 0) return;
  $("drop-slots").textContent = tr(`Còn ${slots} suất`);
  $("drop-time").textContent = `${seconds}s`;
}
setInterval(renderDrop, 250);

function showDrop(drop: StreamDropEvent) {
  activeDrop = { ...drop };
  $("drop-title").textContent = `Stream Drop · ${tr(CRATE_BY_ID[drop.crateId]?.name ?? drop.crateId)}`;
  $("drop-source").textContent = `${drop.triggeredBy} · @${drop.streamerTag}`;
  const link = $("drop-link") as HTMLAnchorElement;
  link.removeAttribute("href");
  link.hidden = true;
  try {
    const url = new URL(drop.claimUrl, location.href);
    if (url.protocol === "http:" || url.protocol === "https:") {
      link.href = url.href;
      link.hidden = false;
    }
  } catch { /* URL không hợp lệ: vẫn hiển thị thông báo. */ }
  renderDrop();
}

function renderQs() {
  const open = [...qs.values()].filter((q) => q.state !== "void").slice(-2);
  $("qs").innerHTML = open.map((q) => {
    const tot = q.pool.reduce((a, b) => a + b, 0) || 1;
    return `<div class="q"><div class="t"><span>${esc(tr(q.title))}</span>${q.state === "open" ? ` · ${Math.ceil(q.lockIn)}s` : q.state === "locked" ? ` · <span>${tr("Đã khoá")}</span>` : ""}</div>${q.options.map((o, i) => `<div class="opt ${q.state === "resolved" && q.result === i ? "win" : ""}"><u style="width:${(q.pool[i] / tot) * 100}%"></u><span>${esc(tr(o))} · ${q.pool[i]}</span></div>`).join("")}</div>`;
  }).join("");
}
setInterval(() => { for (const q of qs.values()) if (q.state === "open") q.lockIn = Math.max(0, q.lockIn - 1); renderQs(); }, 1000);

function onMsg(m: S2C) {
  if (m.t === "chaosQueue") { queue = { ...m, items: m.items.map(i => ({ ...i })) }; renderQueue(); }
  else if (m.t === "streamVote") {
    const root = $("stream-vote"), vote = m.vote;
    root.hidden = !vote; root.replaceChildren();
    if (vote) for (const [i, id] of vote.options.entries()) {
      const item = document.createElement("p");
      item.textContent = `!vote ${i + 1} · ${tr(EVENTS[id].name)} (${vote.counts[i]})`;
      root.append(item);
    }
  }
  else if (m.t === "streamPolicy") { minAlertUsd = m.policy.minAlertUsd; speech.setPolicy(m.policy); }
  else if (m.t === "streamAlert") {
    alertValues.set(m.event.eventId, m.event.valueUsdEst);
    if (alertValues.size > 128) alertValues.delete(alertValues.keys().next().value!);
    speech.enqueue(`${m.event.platform}:${m.event.eventId}`, `${m.event.senderName}. ${m.event.message || m.event.rawLabel}`, m.event.valueUsdEst);
  }
  else if (m.t === "streamDrop") showDrop(m.drop);
  else if (m.t === "streamDropUpdate" || m.t === "streamDropClaimed") {
    if (activeDrop?.dropId === m.dropId) {
      activeDrop.claimedCount = m.claimedCount;
      activeDrop.totalSlots = m.totalSlots;
      renderDrop();
    }
  }
  else if (m.t === "hype") $("hype").style.width = `${(m.v / m.max) * 100}%`;
  else if (m.t === "crowd") $("crowd").innerHTML = `${icon("eye", 16)} ${esc(tr(`${m.n} khán giả`))}`;
  else if (m.t === "prediction") { qs.set(m.q.id, m.q); renderQs(); }
  else if (m.t === "topFans") $("fans").innerHTML = m.list.map((f, i) => `<div><span>${i + 1}. ${esc(f.who === "Khán giả" ? tr("Khán giả") : f.who)}</span><b>${f.points}</b></div>`).join("");
  else if (m.t === "donated") {
    const amount = alertValues.get(m.sig); if (amount !== undefined && amount < minAlertUsd) return;
    const el = document.createElement("div"); el.className = "don k-action";
    el.innerHTML = `<div class="don-copy">${esc(m.who)} · ${esc(tr(DONATE.packs[m.pack].name))}${m.msg ? `<small>${esc(m.msg)}</small>` : ""}</div>`;
    $("feed").prepend(el); setTimeout(() => el.remove(), 8000);
    while ($("feed").children.length > 4) $("feed").lastElementChild!.remove();
    void import("./overlay-model").then(model => model.showAlertModel(el)).catch(() => { /* text alerts remain available without WebGL */ });
  } else if (m.t === "error") $("msg").textContent = m.msg;
}
function connect() {
  ws = new WebSocket(getServerWsUrl());
  ws.onopen = () => { retry = 0; $("msg").textContent = ""; ws!.send(JSON.stringify({ t: "overlaySub", code, key } satisfies C2S)); };
  ws.onmessage = (e) => { if (typeof e.data === "string") try { onMsg(JSON.parse(e.data) as S2C); } catch { /* bỏ qua */ } };
  ws.onclose = () => { $("msg").textContent = tr("Mất kết nối, đang thử lại…"); setTimeout(connect, Math.min(8000, 800 * ++retry)); };
}
if (!code || !key) $("msg").textContent = tr("Thiếu ?code=…&key=…"); else connect();
