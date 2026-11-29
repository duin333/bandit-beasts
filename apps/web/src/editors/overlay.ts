// Trang overlay cho streamer (K8): mở trong OBS (Browser Source). Nền trong suốt, chỉ HIỂN THỊ: Hype, dự đoán, donate, top fan.
// Kết nối bằng khoá do server cấp cho host; khoá sai thì server từ chối.
import { CRATE_BY_ID, DONATE, type C2S, type PredictionQ, type S2C, type StreamDropEvent } from "@bb/shared";

const $ = (id: string) => document.getElementById(id)!;
const params = new URLSearchParams(location.search);
const code = (params.get("code") ?? "").toUpperCase(), key = params.get("key") ?? "";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const qs = new Map<string, PredictionQ>();
let ws: WebSocket | null = null, retry = 0;

let activeDrop: StreamDropEvent | null = null;
function renderDrop() {
  const drop = activeDrop;
  const seconds = drop ? Math.max(0, Math.ceil((drop.expiresAt - Date.now()) / 1000)) : 0;
  const slots = drop ? Math.max(0, drop.totalSlots - drop.claimedCount) : 0;
  $("stream-drop").hidden = !drop || seconds <= 0 || slots <= 0;
  if (!drop || seconds <= 0 || slots <= 0) return;
  $("drop-slots").textContent = `Còn ${slots} suất`;
  $("drop-time").textContent = `${seconds}s`;
}
setInterval(renderDrop, 250);

function showDrop(drop: StreamDropEvent) {
  activeDrop = { ...drop };
  $("drop-title").textContent = `Stream Drop · ${CRATE_BY_ID[drop.crateId]?.name ?? drop.crateId}`;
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
    return `<div class="q"><div class="t">${esc(q.title)}${q.state === "open" ? ` · ${Math.ceil(q.lockIn)}s` : q.state === "locked" ? " · Đã khoá" : ""}</div>${q.options.map((o, i) => `<div class="opt ${q.state === "resolved" && q.result === i ? "win" : ""}"><u style="width:${(q.pool[i] / tot) * 100}%"></u><span>${esc(o)} · ${q.pool[i]}</span></div>`).join("")}</div>`;
  }).join("");
}
setInterval(() => { for (const q of qs.values()) if (q.state === "open") q.lockIn = Math.max(0, q.lockIn - 1); renderQs(); }, 1000);

function onMsg(m: S2C) {
  if (m.t === "streamDrop") showDrop(m.drop);
  else if (m.t === "streamDropUpdate" || m.t === "streamDropClaimed") {
    if (activeDrop?.dropId === m.dropId) {
      activeDrop.claimedCount = m.claimedCount;
      activeDrop.totalSlots = m.totalSlots;
      renderDrop();
    }
  }
  else if (m.t === "hype") $("hype").style.width = `${(m.v / m.max) * 100}%`;
  else if (m.t === "crowd") $("crowd").textContent = `👀 ${m.n} khán giả`;
  else if (m.t === "prediction") { qs.set(m.q.id, m.q); renderQs(); }
  else if (m.t === "topFans") $("fans").innerHTML = m.list.map((f, i) => `<div><span>${i + 1}. ${esc(f.who)}</span><b>${f.points}</b></div>`).join("");
  else if (m.t === "donated") {
    const el = document.createElement("div"); el.className = "don";
    el.innerHTML = `${esc(m.who)} · ${DONATE.packs[m.pack].name}${m.msg ? `<small>${esc(m.msg)}</small>` : ""}`;
    $("feed").prepend(el); setTimeout(() => el.remove(), 8000);
    while ($("feed").children.length > 4) $("feed").lastElementChild!.remove();
  } else if (m.t === "error") $("msg").textContent = m.msg;
}
function connect() {
  const envUrl = import.meta.env.VITE_SERVER_URL as string | undefined;
  const url = envUrl || `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
  ws = new WebSocket(url);
  ws.onopen = () => { retry = 0; $("msg").textContent = ""; ws!.send(JSON.stringify({ t: "overlaySub", code, key } satisfies C2S)); };
  ws.onmessage = (e) => { if (typeof e.data === "string") try { onMsg(JSON.parse(e.data) as S2C); } catch { /* bỏ qua */ } };
  ws.onclose = () => { $("msg").textContent = "Mất kết nối, đang thử lại…"; setTimeout(connect, Math.min(8000, 800 * ++retry)); };
}
if (!code || !key) $("msg").textContent = "Thiếu ?code=…&key=…"; else connect();
