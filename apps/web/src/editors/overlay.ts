// Trang overlay cho streamer (K8): mở trong OBS (Browser Source). Nền trong suốt, chỉ HIỂN THỊ: Hype, dự đoán, donate, top fan.
// Kết nối bằng khoá do server cấp cho host; khoá sai thì server từ chối.
import { DONATE, type C2S, type PredictionQ, type S2C } from "@bb/shared";

const $ = (id: string) => document.getElementById(id)!;
const params = new URLSearchParams(location.search);
const code = (params.get("code") ?? "").toUpperCase(), key = params.get("key") ?? "";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const qs = new Map<string, PredictionQ>();
let ws: WebSocket | null = null, retry = 0;

function renderQs() {
  const open = [...qs.values()].filter((q) => q.state !== "void").slice(-2);
  $("qs").innerHTML = open.map((q) => {
    const tot = q.pool.reduce((a, b) => a + b, 0) || 1;
    return `<div class="q"><div class="t">${esc(q.title)}${q.state === "open" ? ` · ${Math.ceil(q.lockIn)}s` : q.state === "locked" ? " · Đã khoá" : ""}</div>${q.options.map((o, i) => `<div class="opt ${q.state === "resolved" && q.result === i ? "win" : ""}"><u style="width:${(q.pool[i] / tot) * 100}%"></u><span>${esc(o)} · ${q.pool[i]}</span></div>`).join("")}</div>`;
  }).join("");
}
setInterval(() => { for (const q of qs.values()) if (q.state === "open") q.lockIn = Math.max(0, q.lockIn - 1); renderQs(); }, 1000);

function onMsg(m: S2C) {
  if (m.t === "hype") $("hype").style.width = `${(m.v / m.max) * 100}%`;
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
