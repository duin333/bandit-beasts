// Giao diện: Title → Vào chơi (4 bước) → Phòng chờ; Tìm phòng; Cài đặt; Thoát.
// Vanilla TS, mỗi màn là một hàm render vào #id tương ứng. Mọi chuỗi từ người chơi khác đều qua esc() (chống chèn HTML).
import { openLayoutEditor } from "./layout";
import type { RoomSettings } from "@bb/shared";
import { frameCss, isCustomMapId, ANIMALS, MAPS, MAX_MAP_POOL, MODES, TEAM_COLORS, TEAM_NAMES, type AnimalId, type C2S, type MapId, type ModeId, type LiveInfo, type RoomInfo, type S2C, type Visibility } from "@bb/shared";
import { animalFrames, animalThumb, mapThumb } from "./thumbs";
import { applyPreset, saveGfx, saveSettings, setThermal, settings, type Quality } from "./settings";
import { setVolumes, sfx, menuMusic } from "./audio";
import { initPickFx } from "./pickfx";
import { icon, hydrateIcons, key } from "./icons";

type Lobby = Extract<S2C, { t: "lobby" }>;
export interface Host {
  send(m: C2S): void;
  toast(msg: string, kind?: "info" | "warn" | "good"): void;
  only(...ids: string[]): void;
  myId(): string;
  applyMap(id: MapId): void;
  setSpectator(v: boolean): void;
  setShowcase(on: boolean): void;
  leaveRoom(): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const cleanName = (s: string) => s.replace(/[^\p{L}\p{N} _.\-]/gu, "").slice(0, 16);

// ---------- Dữ liệu nháp (nhớ qua localStorage) ----------
interface Draft { name: string; mode: ModeId; animal: AnimalId; maps: MapId[]; roomName: string; visibility: Visibility; password: string; bots: boolean; postVote: boolean; night: boolean; durationSec: number }
const DURS: [number, string][] = [[300, "5 phút"], [600, "10 phút (mặc định)"], [900, "15 phút"], [1200, "20 phút"], [1800, "30 phút"], [0, "Không giới hạn — đến khi có đội thắng"]];
const durSel = (cur: number, attr: string) => `<select ${attr}>${DURS.map(([v, l]) => `<option value="${v}" ${v === cur ? "selected" : ""}>${l}</option>`).join("")}</select>`;
const KEY = "bb.draft";
const draft: Draft = (() => {
  const d: Draft = { name: localStorage.getItem("bb.name") ?? "", mode: "solo", animal: (localStorage.getItem("bb.animal") as AnimalId) || "bear", maps: ["harbor_sunset"], roomName: "", visibility: "public", password: "", bots: true, postVote: true, night: false, durationSec: 600 };
  try { Object.assign(d, JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch { /* bỏ qua */ }
  if (!ANIMALS[d.animal]) d.animal = "bear";
  const old = (d as unknown as { map?: MapId }).map;
  d.maps = (Array.isArray(d.maps) ? d.maps : old ? [old] : []).filter((x) => !!MAPS[x]).slice(0, MAX_MAP_POOL);
  if (!d.maps.length) d.maps = ["harbor_sunset"];
  d.password = ""; // không lưu mật khẩu
  return d;
})();
const saveDraft = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...draft, password: "" })); localStorage.setItem("bb.name", draft.name); localStorage.setItem("bb.animal", draft.animal); } catch { /* riêng tư */ } };
export const getDraft = () => draft;


// ---------- Modal ----------
function modal<T>(html: string, wire: (close: (v: T) => void, root: HTMLElement) => void): Promise<T> {
  const m = $("modal");
  return new Promise((resolve) => {
    m.innerHTML = `<div class="modal-box">${html}</div>`;
    m.classList.remove("hidden");
    const close = (v: T) => { m.classList.add("hidden"); m.innerHTML = ""; resolve(v); };
    wire(close, m);
  });
}
const askPassword = (title: string) => modal<string | null>(`<h3>${esc(title)}</h3><input id="mPw" type="password" maxlength="20" placeholder="4–20 ký tự" autocomplete="off" /><div class="row"><button id="mOk" class="primary">OK</button><button id="mNo">Huỷ</button></div>`, (close, r) => {
  const i = r.querySelector<HTMLInputElement>("#mPw")!;
  i.focus();
  const ok = () => close(i.value);
  r.querySelector("#mOk")!.addEventListener("click", ok);
  r.querySelector("#mNo")!.addEventListener("click", () => close(null));
  i.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") ok(); if (e.key === "Escape") close(null); });
});
const confirmBox = (title: string, text: string) => modal<boolean>(`<h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row"><button id="mOk" class="primary">Đồng ý</button><button id="mNo">Huỷ</button></div>`, (close, r) => {
  r.querySelector("#mOk")!.addEventListener("click", () => close(true));
  r.querySelector("#mNo")!.addEventListener("click", () => close(false));
});

// ---------- Card ----------
const bars = (a: (typeof ANIMALS)[AnimalId]) => ([["Tốc độ", a.speed], ["Nhảy", a.jump], ["Tóm", a.grip], ["Nặng", a.mass], ["Bền", a.stamina]] as const)
  .map(([n, v]) => `<div class="st"><span>${n}</span><i><b style="width:${v * 10}%"></b></i></div>`).join("");
const animalCard = (id: AnimalId, sel: boolean, mini = false) => {
  const a = ANIMALS[id];
  return `<div class="card3d ${sel ? "sel" : ""} ${mini ? "mini" : ""}" data-animal="${id}"><img class="thumb" src="${animalThumb(id, 0)}" alt="${esc(a.name)}" draggable="false" /><b>${esc(a.name)}</b><small>${esc(a.role)}</small>${mini ? "" : `<div class="stats">${bars(a)}</div><p class="passive">${esc(a.passive)}</p>`}</div>`;
};
/** Card bản đồ rời; `no` = thứ tự đã chọn (1–3), undefined = chưa chọn */
const mapCard = (id: MapId, no?: number, locked = false, pk = false) =>
  `<div class="card3d map ${no ? "sel" : ""} ${locked ? "locked" : ""} ${pk ? "pk" : ""}" data-map="${id}"><img class="thumb" src="${mapThumb(id)}" alt="" draggable="false" />${no ? `<i class="no">${no}</i>` : ""}<b>${esc(MAPS[id].name)}</b></div>`;
/** Bật/tắt một map trong nhóm: tối đa MAX_MAP_POOL, luôn còn ít nhất 1 */
const togglePool = (pool: MapId[], id: MapId): MapId[] =>
  pool.includes(id) ? (pool.length > 1 ? pool.filter((x) => x !== id) : pool) : pool.length < MAX_MAP_POOL ? [...pool, id] : pool;
/** Card thú xoay 360° khi rê chuột (12 khung dựng sẵn) */
function wireSpin(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>(".card3d[data-animal]").forEach((el) => {
    const img = el.querySelector<HTMLImageElement>("img.thumb")!;
    const id = el.dataset.animal as AnimalId;
    let timer: ReturnType<typeof setInterval> | undefined;
    el.addEventListener("mouseenter", () => {
      const fr = animalFrames(id, 0);
      let i = 0;
      timer = setInterval(() => { i = (i + 1) % fr.length; img.src = fr[i]; }, 90);
    });
    el.addEventListener("mouseleave", () => { clearInterval(timer); img.src = animalThumb(id, 0); });
  });
}

// ---------- Router ----------
let host!: Host;
let stack: string[] = ["title"];
let current = "title";
let lastHover: Element | null = null;
let findTimer: ReturnType<typeof setInterval> | undefined;
const ALL = ["title", "play", "find", "live", "shopScr", "chalScr", "settings", "guide", "exit", "lobby", "end"];

export function go(id: string, push = true) {
  if (push && current !== id) stack.push(id);
  current = id;
  host.only(id);
  clearInterval(findTimer);
  const menu = id === "title" || id === "play" || id === "find" || id === "live" || id === "shopScr" || id === "chalScr" || id === "settings" || id === "guide" || id === "lobby";
  host.setShowcase(menu);
  menuMusic(menu || id === "exit");
  document.dispatchEvent(new CustomEvent("bb:screen", { detail: id }));
  if (id === "play") renderStep();
  if (id === "find") { openFind(); }
  if (id === "live") openLive();
  if (id === "settings") renderSettings();
  if (id === "title") { stack = ["title"]; $("titleMenu").querySelector<HTMLElement>("button")?.focus(); }
  if (id === "exit") { try { if (matchMedia("(display-mode: standalone)").matches) window.close(); } catch { /* bỏ qua */ } }
}
export function back() {
  if (current === "lobby" || current === "end") return;
  if (current === "play" && step > 1) { step--; renderStep(); return; } // bước 2 → quay về bước 1
  stack.pop();
  go(stack[stack.length - 1] ?? "title", false);
}
export const currentScreen = () => current;

// ---------- VÀO CHƠI ----------
let step = 1;
const STEP_TITLES = ["Bạn", "Phòng"];
function renderStep() {
  $("stepDots").innerHTML = STEP_TITLES.map((_, i) => `<i class="${i + 1 === step ? "on" : i + 1 < step ? "done" : ""}"></i>`).join("");
  $("stepTitle").textContent = `${step}/2 · ${STEP_TITLES[step - 1]}`;
  $("stepNext").innerHTML = step === 2 ? `${icon("home", 18)}Tạo phòng` : `Tiếp tục${icon("next", 18)}`;
  const b = $("stepBody");
  if (step === 1) {
    b.innerHTML = `<div class="quickrow"><button data-quick class="primary">${icon("play", 18)}Chơi ngay</button><button data-practice>${icon("fist", 18)}Luyện tập</button></div>
      <div class="field"><label>Tên của bạn</label><input id="pName" maxlength="16" placeholder="2–16 ký tự" value="${esc(draft.name)}" /></div>
      <div class="cards sm pick">${(Object.keys(ANIMALS) as AnimalId[]).map((id) => animalCard(id, id === draft.animal, true)).join("")}</div>`;
    const inp = b.querySelector<HTMLInputElement>("#pName")!;
    inp.addEventListener("input", () => { const c = cleanName(inp.value); if (c !== inp.value) inp.value = c; draft.name = c; saveDraft(); });
    inp.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") next(); });
    wireSpin(b);
    b.querySelectorAll<HTMLElement>("[data-animal]").forEach((el) => el.addEventListener("click", () => { draft.animal = el.dataset.animal as AnimalId; saveDraft(); b.querySelectorAll(".card3d").forEach((c) => c.classList.toggle("sel", (c as HTMLElement).dataset.animal === draft.animal)); }));
  } else {
    b.innerHTML = `<div class="field"><label>Tên phòng</label><input id="rName" maxlength="24" placeholder="Phòng của ${esc(draft.name || "bạn")}" value="${esc(draft.roomName)}" /></div>
      <div class="seg wide2" data-seg="mode">${(["solo", "duo"] as ModeId[]).map((m) => `<button data-mode="${m}" class="${draft.mode === m ? "on" : ""}">${icon("user", 16).repeat(MODES[m].teamSize)} ${m === "solo" ? "Solo 4×1" : "Duo 4×2"}</button>`).join("")}</div>
      <div class="seg wide2">${(["public", "private"] as Visibility[]).map((v) => `<button data-vis="${v}" class="${draft.visibility === v ? "on" : ""}">${icon(v === "public" ? "globe" : "lock", 16)} ${v === "public" ? "Public" : "Private"}</button>`).join("")}</div>
      <div class="field ${draft.visibility === "private" ? "" : "hidden"}"><label>Mật khẩu (4–20 ký tự)</label><input id="rPw" type="password" maxlength="20" autocomplete="off" value="${esc(draft.password)}" /></div>
      <details class="adv"><summary>Tuỳ chọn thêm</summary>
        <label class="chk"><input type="checkbox" id="rBots" ${draft.bots ? "checked" : ""} /> Bot</label>
        <label class="chk"><input type="checkbox" id="rVote" ${draft.postVote ? "checked" : ""} /> Vote map</label>
        <label class="chk"><input type="checkbox" id="rNight" ${draft.night ? "checked" : ""} /> Đêm</label>
        <div class="field"><label>Thời gian trận</label>${durSel(draft.durationSec, "id=\"rDur\"")}</div>
      </details>
      <p class="small">Bản đồ chọn trong phòng chờ.</p>`;
    b.querySelectorAll<HTMLElement>("[data-mode]").forEach((el) => el.addEventListener("click", () => { draft.mode = el.dataset.mode as ModeId; saveDraft(); renderStep(); }));
    b.querySelector<HTMLInputElement>("#rName")!.addEventListener("input", (e) => { draft.roomName = (e.target as HTMLInputElement).value; saveDraft(); });
    b.querySelector<HTMLInputElement>("#rPw")!.addEventListener("input", (e) => { draft.password = (e.target as HTMLInputElement).value; });
    b.querySelector<HTMLInputElement>("#rBots")!.addEventListener("change", (e) => { draft.bots = (e.target as HTMLInputElement).checked; saveDraft(); });
    b.querySelector<HTMLSelectElement>("#rDur")!.addEventListener("change", (e) => { draft.durationSec = Number((e.target as HTMLSelectElement).value); saveDraft(); });
    b.querySelector<HTMLInputElement>("#rNight")!.addEventListener("change", (e) => { draft.night = (e.target as HTMLInputElement).checked; saveDraft(); });
    b.querySelector<HTMLInputElement>("#rVote")!.addEventListener("change", (e) => { draft.postVote = (e.target as HTMLInputElement).checked; saveDraft(); });
    b.querySelectorAll<HTMLElement>("[data-vis]").forEach((el) => el.addEventListener("click", () => { draft.visibility = el.dataset.vis as Visibility; saveDraft(); renderStep(); }));
    b.querySelectorAll("input").forEach((i) => i.addEventListener("keydown", (e) => e.stopPropagation()));
  }
}
function next() {
  if (step === 1) {
    const n = cleanName(draft.name).trim();
    if (n.length < 2) return host.toast("Tên cần 2–16 ký tự", "warn");
    draft.name = n; saveDraft();
  }
  if (step === 2) {
    if (draft.visibility === "private" && (draft.password.length < 4 || draft.password.length > 20)) return host.toast("Phòng private cần mật khẩu 4–20 ký tự", "warn");
    host.setSpectator(false);
    host.send({
      t: "create", name: draft.name, animal: draft.animal, mode: draft.mode, bots: draft.bots, map: draft.maps[0],
      room: { name: draft.roomName.trim() || undefined, visibility: draft.visibility, password: draft.visibility === "private" ? draft.password : undefined, mapMode: "pick", maps: draft.maps, postMatchVote: draft.postVote, night: draft.night, durationSec: draft.durationSec },
    });
    return;
  }
  step++;
  renderStep();
}

/** T2/T1: vào nhanh / luyện tập — chỉ cần tên (hỏi một lần rồi nhớ) */
async function startQuick(kind: "quick" | "practice") {
  if (cleanName(draft.name).trim().length < 2) {
    const n = await modal<string | null>(`<h3>Tên của bạn</h3><input id="mName" maxlength="16" placeholder="2–16 ký tự" autocomplete="off" /><div class="row"><button id="mOk" class="primary">Vào chơi</button><button id="mNo">Huỷ</button></div>`, (close, r) => {
      const i = r.querySelector<HTMLInputElement>("#mName")!; i.focus();
      const ok = () => close(cleanName(i.value).trim().length >= 2 ? cleanName(i.value).trim() : null);
      r.querySelector("#mOk")!.addEventListener("click", ok);
      r.querySelector("#mNo")!.addEventListener("click", () => close(null));
      i.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") ok(); if (e.key === "Escape") close(null); });
    });
    if (!n) return;
    draft.name = n; saveDraft();
  }
  host.setSpectator(false);
  host.send({ t: kind, name: draft.name, animal: draft.animal });
}

// ---------- TÌM PHÒNG ----------
let tab: "public" | "lan" | "code" = "public";
let rooms: { public: RoomInfo[]; lan: RoomInfo[] } = { public: [], lan: [] };
function openFind() {
  const n = $<HTMLInputElement>("fName");
  n.value = draft.name;
  $("fAnimal").textContent = ANIMALS[draft.animal].name;
  host.send({ t: "listRooms" });
  findTimer = setInterval(() => host.send({ t: "listRooms" }), 3000);
  renderFind();
}
document.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("#liveTabs [data-tab]"); if (b) { liveTab = b.dataset.tab as typeof liveTab; renderLive(); } });
export function setRooms(m: Extract<S2C, { t: "rooms" }>) { rooms = { public: m.public, lan: m.lan }; if (current === "find") renderFind(); }
function validName() {
  const n = cleanName($<HTMLInputElement>("fName").value).trim();
  if (n.length < 2) { host.toast("Nhập tên 2–16 ký tự trước khi vào phòng", "warn"); return null; }
  draft.name = n; saveDraft();
  return n;
}
async function joinRoom(code: string, locked: boolean) {
  const name = validName();
  if (!name) return;
  let password: string | undefined;
  if (locked) { const pw = await askPassword("Phòng có mật khẩu"); if (pw === null) return; password = pw; }
  host.setSpectator(false);
  host.send({ t: "join", code, name, animal: draft.animal, password });
}
function renderFind() {
  $("findTabs").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  const body = $("findBody");
  if (tab === "code") {
    body.innerHTML = `<div class="codebox"><input id="fCode" maxlength="6" placeholder="MÃ PHÒNG" /><button id="fJoin" class="primary">Vào phòng</button><button id="fSpec">${icon("eye", 18)}Xem</button></div><p class="small">Phòng private chỉ vào được khi biết mã và mật khẩu.</p>`;
    const ci = body.querySelector<HTMLInputElement>("#fCode")!;
    ci.addEventListener("keydown", (e) => e.stopPropagation());
    body.querySelector("#fJoin")!.addEventListener("click", () => ci.value.trim() && void joinRoom(ci.value.trim().toUpperCase(), true));
    body.querySelector("#fSpec")!.addEventListener("click", () => { if (ci.value.trim()) { host.setSpectator(true); host.send({ t: "spectate", code: ci.value.trim().toUpperCase() }); } });
    return;
  }
  const list = rooms[tab];
  body.innerHTML = list.length ? list.map((r) => `<div class="room">
      ${r.map === "random" ? `<div class="mini dice">${icon("dice", 24)}</div>` : `<img class="mini" src="${mapThumb(r.map)}" alt="" />`}
      <div class="rinfo"><b>${esc(r.name)}${r.locked ? icon("lock", 14) : ""}</b><small>Host: ${esc(r.host)} · ${r.mode === "solo" ? "Solo 4×1" : "Duo 4×2"} · ${r.map === "random" ? "Ngẫu nhiên" : esc(MAPS[r.map].name)}</small></div>
      <span class="cnt">${r.humans}/${r.maxHumans}</span><span class="state ${r.state}">${r.state === "lobby" ? "Đang chờ" : "Đang chơi"}</span>
      ${r.state === "lobby" ? `<button data-join="${r.code}" data-locked="${r.locked ? 1 : 0}" ${r.humans >= r.maxHumans ? "disabled" : ""}>Vào</button>` : `<button data-spec="${r.code}">Xem</button>`}</div>`).join("")
    : `<p class="empty">${tab === "public" ? "Chưa có phòng" : "Không có phòng cùng mạng"}</p>`;
  body.querySelectorAll<HTMLElement>("[data-join]").forEach((b) => b.addEventListener("click", () => void joinRoom(b.dataset.join!, b.dataset.locked === "1")));
  body.querySelectorAll<HTMLElement>("[data-spec]").forEach((b) => b.addEventListener("click", () => { host.setSpectator(true); host.send({ t: "spectate", code: b.dataset.spec! }); }));
}

// ---------- XEM TRẬN ----------
let live: LiveInfo[] = [];
let liveTab: "all" | "don" | "end" = "all";
export let fromLive = false; // vào xem từ màn này → thoát trận quay về đây
function openLive() {
  host.send({ t: "listLive" });
  findTimer = setInterval(() => host.send({ t: "listLive" }), 3000);
  renderLive();
}
export function setLive(m: Extract<S2C, { t: "live" }>) { live = m.matches; if (current === "live") renderLive(); }
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
function liveCard(r: LiveInfo, featured: boolean) {
  const hype = Math.min(100, Math.round((r.hype / Math.max(1, r.hypeMax)) * 100));
  return `<article class="lcard ${featured ? "feat" : ""}">
    <div class="lthumb"><img src="${mapThumb(r.map)}" alt="" /><span class="ltime">${icon("clock", 12)} ${mmss(r.timeLeft)}</span>${featured ? `<span class="lbadge">${icon("star", 12)}Nổi bật</span>` : ""}</div>
    <div class="lbody">
      <b class="lname">${esc(r.name)}${r.locked ? icon("lock", 14) : ""}</b>
      <small class="lmeta">Host: ${esc(r.host)} · ${r.mode === "solo" ? "Solo 4×1" : "Duo 4×2"} · ${esc(MAPS[r.map].name)}</small>
      <div class="lscore">${r.banks.map((b, t) => `<span style="--c:${TEAM_COLORS[t]}">${icon("coin", 12)}${b}</span>`).join("")}</div>
      <div class="lhype" title="Hype"><i style="width:${hype}%"></i></div>
      <div class="lfoot"><span class="cnt">${icon("eye", 14)} ${r.viewers}</span><span class="state ${r.donate ? "lobby" : "playing"}">${r.donate ? "Có donate" : "Không donate"}</span><button class="primary" data-watch="${r.code}">Xem</button></div>
    </div></article>`;
}
function renderLive() {
  $("liveTabs").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === liveTab));
  const body = $("liveBody");
  const list = live.filter((r) => liveTab === "all" || (liveTab === "don" ? r.donate : r.timeLeft <= 60));
  const viewers = live.reduce((n, r) => n + r.viewers, 0);
  body.innerHTML = list.length
    ? `<div class="lsum"><span>${icon("play", 14)} ${live.length} trận</span><span>${icon("eye", 14)} ${viewers} khán giả</span></div>
       <div class="lgrid">${list.map((r, i) => liveCard(r, i === 0 && liveTab === "all" && list.length > 1)).join("")}</div>`
    : `<p class="empty">${liveTab === "all" ? "Chưa có trận nào đang diễn ra" : "Không có trận phù hợp"}</p>`;
  body.querySelectorAll<HTMLElement>("[data-watch]").forEach((b) => b.addEventListener("click", () => { fromLive = true; host.setSpectator(true); host.send({ t: "spectate", code: b.dataset.watch! }); }));
}

// ---------- CÀI ĐẶT ----------
const kc = (t: string) => `<kbd class="kc"><b>${t}</b></kbd>`;
let setTab = "audio";
let setIds = { tabs: "setTabs", body: "setBody" };
function renderSettings() {
  $(setIds.tabs).querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === setTab));
  const b = $(setIds.body);
  const slider = (k: "master" | "music" | "sfx", label: string) => `<label class="row2">${label}<input type="range" min="0" max="1" step="0.05" data-k="${k}" value="${settings[k]}" style="--p:${settings[k] * 100}%" /><span>${Math.round(settings[k] * 100)}%</span></label>`;
  const chk = (k: "oneHand" | "dynamicRes" | "invertY" | "showFps" | "bloom" | "grading" | "rim" | "outline" | "ambient" | "motionBlur" | "thermal" | "grabToggle" | "killcam" | "showPings" | "showBounty" | "touchSocial" | "reduceMotion" | "teamSymbols" | "telemetry", label: string) => `<label class="chk"><input type="checkbox" data-k="${k}" ${settings[k] ? "checked" : ""} /> ${label}</label>`;
  const FMT: Record<string, (v: number) => string> = { pct: (v) => `${Math.round(v * 100)}%`, x: (v) => `${v.toFixed(2)}×`, deg: (v) => `${Math.round(v)}°`, raw: (v) => String(v) };
  const rng = (k: "renderScale" | "particles" | "fov" | "viewDist" | "motionBlurAmt" | "uiScale" | "touchScale", label: string, min: number, max: number, step: number, fmt: string) => `<label class="row2">${label}<input type="range" min="${min}" max="${max}" step="${step}" data-k="${k}" data-fmt="${fmt}" value="${settings[k]}" style="--p:${((settings[k] - min) / (max - min)) * 100}%" /><span>${FMT[fmt](settings[k])}</span></label>`;
  const sel = (k: string, label: string, opts: [string, string][], cur: string | number) => `<label class="row2">${label}<select data-k="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(cur) === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>`;
  if (setTab === "audio") b.innerHTML = slider("master", "Tổng") + slider("music", "Nhạc") + slider("sfx", "Âm hiệu");
  else if (setTab === "gfx") b.innerHTML = `
    ${sel("quality", "Chất lượng", [["low", "Thấp"], ["medium", "Vừa"], ["high", "Cao"], ["ultra", "Cực cao"], ...(settings.quality === "custom" ? [["custom", "Tùy chỉnh"] as [string, string]] : [])], settings.quality)}
    <h4 class="gh">Hình ảnh</h4>
    ${rng("renderScale", "Độ phân giải", 0.5, 1.5, 0.05, "x")}
    ${chk("dynamicRes", "Tự giảm độ phân giải")}
    ${rng("fov", "Góc nhìn", 60, 100, 1, "deg")}
    ${rng("viewDist", "Tầm nhìn", 0.4, 1.6, 0.05, "x")}
    ${sel("fpsCap", "Giới hạn FPS", [["0", "Không giới hạn"], ["30", "30"], ["60", "60"], ["120", "120"]], settings.fpsCap)}
    <h4 class="gh">Ánh sáng & bóng</h4>
    ${sel("shadowQ", "Bóng đổ", [["off", "Tắt"], ["low", "Thấp"], ["medium", "Vừa"], ["high", "Cao"]], settings.shadowQ)}
    ${chk("rim", "Viền sáng")}${chk("outline", "Viền đen")}
    <h4 class="gh">Hiệu ứng</h4>
    ${sel("water", "Nước biển", [["simple", "Đơn giản"], ["standard", "Tiêu chuẩn"], ["high", "Cao"]], settings.water)}
    ${chk("motionBlur", "Mờ chuyển động")}${settings.motionBlur ? rng("motionBlurAmt", "Độ mờ", 0.05, 1, 0.05, "pct") : ""}${chk("bloom", "Phát sáng")}${chk("grading", "Chỉnh màu & vignette")}${chk("ambient", "Bụi / đom đóm trong không khí")}
    ${rng("particles", "Hạt", 0.25, 2, 0.05, "x")}
    ${chk("thermal", "Chế độ chống nóng máy (nhẹ + 30 FPS)")}`;
  else if (setTab === "ctrl") b.innerHTML = `<label class="row2">Độ nhạy chuột<input type="range" min="0.3" max="2.5" step="0.1" data-k="sensitivity" value="${settings.sensitivity}" style="--p:${((settings.sensitivity - 0.3) / 2.2) * 100}%" /><span>${settings.sensitivity.toFixed(1)}×</span></label>${chk("invertY", "Đảo trục dọc")}${matchMedia("(pointer:coarse)").matches ? chk("grabToggle", "Nút Chộp: chạm để giữ / chạm lại để thả") : ""}
    ${matchMedia("(pointer:coarse)").matches ? `<table class="keys">${([
      [icon("gamepad", 30), "Di chuyển: cần trái"],
      [icon("eye", 30), "Xoay camera: vuốt nửa phải màn hình"],
      [icon("fist", 30), "Đấm"],
      [icon("ed-move", 30), "Tóm / chuyền rương"],
      [`<span style="display:inline-block;transform:rotate(180deg)">${icon("ed-under", 30)}</span>`, "Nhảy"],
      [icon("ed-under", 30), "Lặn"],
      [icon("coin", 30), "Bán / cướp Kho Báu"],
      [icon("star", 30), "Emote"],
      [icon("list", 30), "Chat"],
      [icon("flag", 30), "Ping cho đồng đội"],
      [icon("question", 30), "Chat nhanh"],
    ] as const).map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join("")}</table>` : `    <table class="keys">${([
      [key("keyboard_w", 28) + key("keyboard_a", 28) + key("keyboard_s", 28) + key("keyboard_d", 28), "Di chuyển"],
      [key("mouse_move", 28), "Xoay camera"],
      [key("keyboard_space", 28), "Nhảy"],
      [key("keyboard_shift", 28), "Chạy"],
      [key("mouse_left", 28) + key("keyboard_j", 28), "Đấm"],
      [key("mouse_right", 28) + key("keyboard_k", 28), "Tóm / chuyền"],
      [key("keyboard_ctrl", 28) + key("keyboard_c", 28), "Lặn"],
      [key("keyboard_e", 28), "Bán / cướp"],
      [kc("G") + kc("Chuột giữa"), "Ping cho đồng đội"],
      [kc("Q"), "Giữ để mở chat nhanh, bấm 1 đến 8 để gửi"],
      [kc("V"), "Giữ để mở emote"],
      [kc("Enter"), "Chat"],
      [kc("O"), "Cài đặt trong trận"],
      [key("keyboard_m", 28), "Tắt tiếng"],
      [key("keyboard_f3", 28) + key("keyboard_f4", 28), "Thông số mạng và bật/tắt dự đoán"],
    ] as const).map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join("")}</table>
    <h4 class="gh">Tay cầm ${navigator.getGamepads?.().some((g) => g) ? "(đang kết nối)" : "(chưa phát hiện)"}</h4>
    <table class="keys">${([
      [kc("Cần trái"), "Di chuyển"], [kc("Cần phải"), "Xoay camera"], [kc("A / ✕"), "Nhảy"], [kc("X / □"), "Đấm"], [kc("Y / △"), "Tóm"], [kc("B / ○"), "Lặn"], [kc("RB / R1"), "Chạy"], [kc("Start"), "Cài đặt trong trận"],
    ] as const).map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join("")}</table>`}`;
  else b.innerHTML = `<h4 class="gh">Thông tin</h4>${chk("showFps", "Hiện FPS và ping mạng")}${chk("telemetry", "Gửi số liệu hiệu năng ẩn danh khi hết trận (giúp tối ưu game)")}
    <h4 class="gh">Phối hợp đội</h4>${chk("showPings", "Hiện ping của đồng đội")}${matchMedia("(pointer:coarse)").matches ? chk("touchSocial", "Hiện nút Ping và Chat nhanh") : ""}
    <h4 class="gh">Trong trận</h4>${chk("showBounty", "Hiện vương miện treo thưởng")}${chk("killcam", "Killcam sau khi rơi khỏi bản đồ")}
    <h4 class="gh">Bố cục</h4><button id="openLayout">Chỉnh vị trí và cỡ từng nút (máy tính và điện thoại)</button>${setIds.body === "mBody" && lobby?.host === host.myId() ? `<h4 class="gh">Công cụ chủ phòng</h4><div class="row-chk"><button id="hPause">Tạm dừng donate</button><button id="hResume">Mở lại donate</button><button id="hCancel">Huỷ dự đoán (hoàn điểm)</button><button id="hOverlay">Lấy link overlay OBS</button></div>` : ""}
    <h4 class="gh">Trợ năng</h4>${chk("reduceMotion", "Giảm rung và nháy (tắt rung camera, dừng khung hình)")}${chk("teamSymbols", "Ký hiệu hình cho từng đội (người mù màu)")}${rng("uiScale", "Cỡ giao diện", 0.85, 1.4, 0.05, "x")}${matchMedia("(pointer:coarse)").matches ? rng("touchScale", "Cỡ nút cảm ứng", 0.8, 1.5, 0.05, "x") + chk("oneHand", "Chế độ một tay (cần gạt và nút gom về phía ngón cái phải)") : ""}
    <p class="small">Replay trận đấu mở từ màn hình kết thúc. Camera tự do dùng WASD, Q và E, giữ Shift để di chuyển nhanh.</p>`;
  b.querySelector("#openLayout")?.addEventListener("click", () => openLayoutEditor());
  for (const [id, cmd] of [["hPause", "pauseDonate"], ["hResume", "resumeDonate"], ["hCancel", "cancelPredict"], ["hOverlay", "overlayLink"]] as const) b.querySelector(`#${id}`)?.addEventListener("click", () => host.send({ t: "hostCmd", cmd }));
  const GFX = new Set(["renderScale", "shadowQ", "water", "bloom", "grading", "rim", "outline", "particles", "ambient", "viewDist"]);
  b.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-k]").forEach((el) => {
    el.addEventListener("input", () => {
      const k = el.dataset.k as string;
      let v: string | number | boolean = el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : el instanceof HTMLInputElement && el.type === "range" ? Number(el.value) : el.value;
      if (k === "fpsCap") v = Number(v);
      if (k === "quality") { if (v !== "custom") applyPreset(v as Exclude<Quality, "custom">); }
      else if (k === "thermal") { setThermal(v as boolean); renderSettings(); }
      else if (GFX.has(k)) saveGfx({ [k]: v } as never);
      else saveSettings({ [k]: v } as never);
      if (el instanceof HTMLInputElement && el.type === "range") el.style.setProperty("--p", `${((Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100}%`);
      setVolumes(settings.master, settings.sfx, settings.music);
      const out = el.parentElement?.querySelector("span");
      if (out && typeof v === "number") out.textContent = k === "sensitivity" ? `${v.toFixed(1)}×` : FMT[el.dataset.fmt ?? "pct"](v);
    });
    if (setTab === "gfx") el.addEventListener("change", () => renderSettings()); // đồng bộ lại ô Chất lượng/giá trị sau khi đổi preset
  });
}

// ---------- PHÒNG CHỜ ----------
type LobbyTab = "match" | "room" | "beast";
let lobbyTab: LobbyTab = "match";
let lobby: Lobby | null = null;
export function showLobby(m: Lobby) {
  const first = current !== "lobby";
  lobby = m;
  if (first) { stack = ["title"]; current = "lobby"; host.only("lobby"); host.setShowcase(true); menuMusic(true); clearInterval(findTimer); }
  if (MAPS[m.map]) host.applyMap(m.map);
  renderLobby();
}
function renderLobby() {
  const m = lobby;
  if (!m) return;
  const me = host.myId();
  const isHost = m.host === me;
  const mine = m.players.find((p) => p.id === me);
  const size = MODES[m.mode].teamSize;
  const pool = m.room.maps?.length ? m.room.maps : [m.map];
  $("lobbyCode").textContent = m.code;
  $("lobbyName").textContent = m.room.name;
  $("lobbyLock").innerHTML = m.locked ? icon("lock", 16) : "";
  // Card đội: nền = màu đội, chỉ avatar + tên + thú
  const teams = [0, 1, 2, 3].map((t) => {
    const ps = m.players.filter((p) => p.team === t);
    const slots = Array.from({ length: size }, (_, i) => ps[i]);
    return `<div class="tc t${t}">${slots.map((p) => p ? `<div class="slot">
        <img class="av" src="${animalThumb(p.animal, t)}" alt="" /><div class="nm"><b><span style="${p.frame ? frameCss(p.frame) : ""}">${esc(p.name)}</span>${m.host === p.id ? icon("crown", 13) : ""}</b><small>${esc(ANIMALS[p.animal].name)}</small></div>
        <span class="rd">${p.ready && m.host !== p.id ? icon("check", 18) : ""}</span>
        ${isHost && p.id !== me ? `<div class="hctl"><button data-kick="${p.id}" title="Kick">${icon("x", 14)}</button>${[0, 1, 2, 3].filter((x) => x !== t).map((x) => `<button class="tdot t${x}" data-mv="${p.id}" data-team="${x}"></button>`).join("")}</div>` : ""}</div>`
      : `<div class="slot empty">${m.room.bots ? icon("bot", 22) : ""}</div>`).join("")}</div>`;
  }).join("");
  $("teams4").innerHTML = teams;

  const maps = [...(isCustomMapId(m.room.map) ? [m.room.map] : []), ...(Object.keys(MAPS) as MapId[])];
  const modeSec = isHost
    ? `<div class="seg" data-seg="mode">${(["solo", "duo"] as ModeId[]).map((x) => `<button data-mode="${x}" class="${m.mode === x ? "on" : ""}">${x === "solo" ? "Solo 4×1" : "Duo 4×2"}</button>`).join("")}</div>`
    : `<b>${m.mode === "solo" ? "Solo 4×1" : "Duo 4×2"}</b>`;
  const partySec = isHost
    ? `<label class="partybox ${m.room.party ? "on" : ""}"><input type="checkbox" data-party ${m.room.party ? "checked" : ""} /><span><b>Đại tiệc</b><small>Ba hiệp, mỗi hiệp ba phút. Đội thấp điểm nhất bị loại sau hiệp một và hai, đội thắng hiệp cuối là nhà vô địch.</small></span></label>`
    : m.room.party ? `<div class="partybox on"><span><b>Đại tiệc</b><small>Ba hiệp, đội thấp điểm nhất bị loại sau hiệp một và hai.</small></span></div>` : "";
  const mapSec = `<div class="cards maps">${(isHost ? maps : pool).map((id) => mapCard(id, pool.indexOf(id) + 1 || undefined, !isHost, isHost)).join("")}</div>`;
  const roomSec = isHost
    ? `<div class="seg"><button data-vis="public" class="${m.room.visibility === "public" ? "on" : ""}">${icon("globe", 16)}Public</button><button data-vis="private" class="${m.room.visibility === "private" ? "on" : ""}">${icon("lock", 16)}Private</button>${m.room.visibility === "private" ? `<button data-pw title="Mật khẩu">${icon("key", 16)}</button>` : ""}</div>
       <div class="row-chk"><label class="chk"><input type="checkbox" data-bots ${m.room.bots ? "checked" : ""} /> Bot</label><label class="chk"><input type="checkbox" data-pv ${m.room.postMatchVote ? "checked" : ""} /> Vote map</label><label class="chk"><input type="checkbox" data-night ${m.room.night ? "checked" : ""} /> Đêm</label></div>
       <div class="field"><label>Thời gian trận</label>${durSel(m.room.durationSec ?? 600, "data-dur")}</div>
       <h4>Donate và streamer</h4>
       <div class="row-chk"><label class="chk"><input type="checkbox" data-don ${m.room.donate !== false ? "checked" : ""} /> Nhận donate</label><label class="chk"><input type="checkbox" data-donname ${m.room.donateName !== false ? "checked" : ""} /> Hiện tên</label><label class="chk"><input type="checkbox" data-donmsg ${m.room.donateMsg !== false ? "checked" : ""} /> Hiện tin nhắn</label></div>
       <div class="field"><label>Chủ phòng nhận <b>${m.room.donatePct ?? 70}</b>%</label><input type="range" data-donpct min="0" max="100" step="5" value="${m.room.donatePct ?? 70}" /></div>
       <button data-ovl>Lấy link overlay OBS</button>`
    : `<b>${m.room.visibility === "public" ? "Public" : "Private"}${m.room.bots ? " · Bot" : ""} · ${(m.room.durationSec ?? 600) > 0 ? Math.round((m.room.durationSec ?? 600) / 60) + " phút" : "Không giới hạn"}</b>`;
  const secs: Record<LobbyTab, string> = {
    match: modeSec + partySec + `<h4>Map</h4>` + mapSec,
    room: roomSec,
    beast: `<div class="cards sm">${(Object.keys(ANIMALS) as AnimalId[]).map((id) => animalCard(id, id === mine?.animal, true)).join("")}</div>`,
  };
  const TAB_NAMES: Record<LobbyTab, string> = { match: "Trận đấu", room: "Phòng", beast: "Thú" };
  const side = $("lobbySide");
  side.innerHTML = `<div class="tabs lobby-tabs">${(Object.keys(secs) as LobbyTab[]).map((k) => `<button data-ltab="${k}" class="${k === lobbyTab ? "on" : ""}">${TAB_NAMES[k]}</button>`).join("")}</div><section class="sec">${secs[lobbyTab]}</section>`;
  side.querySelectorAll<HTMLElement>("[data-ltab]").forEach((b) => b.addEventListener("click", () => { lobbyTab = b.dataset.ltab as LobbyTab; renderLobby(); }));
  wireSpin(side);
  const s = (t: C2S) => host.send(t);
  const body = $("lobbyBody");
  body.querySelectorAll<HTMLElement>("[data-kick]").forEach((b) => b.addEventListener("click", () => s({ t: "kick", playerId: b.dataset.kick! })));
  body.querySelectorAll<HTMLElement>("[data-mv]").forEach((b) => b.addEventListener("click", () => s({ t: "setTeam", playerId: b.dataset.mv!, team: Number(b.dataset.team) })));
  body.querySelectorAll<HTMLElement>("[data-mode]").forEach((b) => b.addEventListener("click", () => s({ t: "setRoom", patch: { mode: b.dataset.mode as ModeId } })));
  if (isHost) side.querySelectorAll<HTMLElement>(".cards.maps [data-map]").forEach((b) => b.addEventListener("click", () => {
    const next = togglePool(pool, b.dataset.map as MapId);
    if (next.length !== pool.length || next[0] !== pool[0]) s({ t: "setRoom", patch: { maps: next } });
  }));
  body.querySelectorAll<HTMLElement>("[data-vis]").forEach((b) => b.addEventListener("click", async () => {
    const v = b.dataset.vis as Visibility;
    if (v === "private") { const pw = await askPassword("Đặt mật khẩu (4–20 ký tự)"); if (!pw) return; s({ t: "setRoom", patch: { visibility: "private", password: pw } }); }
    else s({ t: "setRoom", patch: { visibility: "public", password: null } });
  }));
  body.querySelector("[data-pw]")?.addEventListener("click", async () => { const pw = await askPassword("Mật khẩu mới"); if (pw) s({ t: "setRoom", patch: { password: pw } }); });
  body.querySelector<HTMLInputElement>("[data-bots]")?.addEventListener("change", (e) => s({ t: "setRoom", patch: { bots: (e.target as HTMLInputElement).checked } }));
  body.querySelector<HTMLSelectElement>("[data-dur]")?.addEventListener("change", (e) => s({ t: "setRoom", patch: { durationSec: Number((e.target as HTMLSelectElement).value) } }));
  body.querySelector<HTMLInputElement>("[data-party]")?.addEventListener("change", (e) => s({ t: "setRoom", patch: { party: (e.target as HTMLInputElement).checked } }));
  body.querySelector<HTMLInputElement>("[data-night]")?.addEventListener("change", (e) => s({ t: "setRoom", patch: { night: (e.target as HTMLInputElement).checked } }));
  const setR = (patch: Partial<RoomSettings>) => s({ t: "setRoom", patch });
  body.querySelector<HTMLInputElement>("[data-don]")?.addEventListener("change", (e) => setR({ donate: (e.target as HTMLInputElement).checked }));
  body.querySelector<HTMLInputElement>("[data-donname]")?.addEventListener("change", (e) => setR({ donateName: (e.target as HTMLInputElement).checked }));
  body.querySelector<HTMLInputElement>("[data-donmsg]")?.addEventListener("change", (e) => setR({ donateMsg: (e.target as HTMLInputElement).checked }));
  body.querySelector<HTMLInputElement>("[data-donpct]")?.addEventListener("change", (e) => setR({ donatePct: Number((e.target as HTMLInputElement).value) }));
  body.querySelector<HTMLElement>("[data-ovl]")?.addEventListener("click", () => s({ t: "hostCmd", cmd: "overlayLink" }));
  body.querySelector<HTMLInputElement>("[data-pv]")?.addEventListener("change", (e) => s({ t: "setRoom", patch: { postMatchVote: (e.target as HTMLInputElement).checked } }));
  side.querySelectorAll<HTMLElement>(".card3d[data-animal]").forEach((b) => b.addEventListener("click", () => { draft.animal = b.dataset.animal as AnimalId; saveDraft(); s({ t: "pickAnimal", animal: draft.animal }); }));
  $("btnStart").classList.toggle("hidden", !isHost);
  $("btnReady").classList.toggle("hidden", isHost);
  $("btnReady").textContent = mine?.ready ? "Huỷ sẵn sàng" : "Sẵn sàng";
  $("btnReady").classList.toggle("on", !!mine?.ready);
}

// ---------- KẾT THÚC: vote map ----------
let voteEnd = 0, voteTimer: ReturnType<typeof setInterval> | undefined, myVote: string | null = null;
export function showMapVote(m: Extract<S2C, { t: "mapVote" }>) {
  const box = $("mapVote");
  box.classList.remove("hidden");
  if (m.endsAt > 0) { voteEnd = performance.now() + m.endsAt * 1000; myVote = null; }
  clearInterval(voteTimer);
  const paint = () => {
    const left = Math.max(0, Math.ceil((voteEnd - performance.now()) / 1000));
    if (m.auto || !m.options.length) { box.innerHTML = `<h3>Trận kế tiếp <b>${left}s</b></h3>`; return; }
    box.innerHTML = `<h3>Vote map <b>${left}s</b></h3><div class="cards maps">${m.options.map((o) => {
      const n = m.tally[o] ?? 0;
      return `<div class="vwrap">${mapCard(o).replace('class="card3d map', `class="card3d map ${myVote === o ? "sel" : ""}`)}<span class="tally">${n || ""}</span></div>`;
    }).join("")}</div>`;
    box.querySelectorAll<HTMLElement>("[data-map]").forEach((el) => el.addEventListener("click", () => { myVote = el.dataset.map!; host.send({ t: "voteMap", map: myVote as MapId }); paint(); }));
  };
  paint();
  voteTimer = setInterval(paint, 500);
}
export function endVote() { clearInterval(voteTimer); }
export function nextMatchSoon() { $("mapVote").innerHTML = `<h3>…</h3>`; clearInterval(voteTimer); }

// ---------- Khởi tạo ----------
export function initUI(h: Host) {
  host = h;
  setVolumes(settings.master, settings.sfx, settings.music);
  hydrateIcons();
  initPickFx();
  document.addEventListener("pointerover", (e) => { const b = (e.target as HTMLElement).closest("button, .card3d, .room"); if (b && b !== lastHover) { lastHover = b; sfx.ui.hover(); } });
  document.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-back], #btnLeave, #mNo")) sfx.ui.back(); else if (t.closest("button, .card3d")) sfx.ui.click();
    if (t.closest("[data-quick]")) { void startQuick("quick"); return; }
    if (t.closest("[data-practice]")) { void startQuick("practice"); return; }
    const goBtn = t.closest<HTMLElement>("[data-go]");
    if (goBtn) {
      const dest = goBtn.dataset.go!;
      if (dest === "exit") { if (await confirmBox("Thoát game?", "Bạn có chắc muốn thoát không?")) go("exit"); return; }
      if (dest === "play") step = 1;
      go(dest, dest !== "title");
      return;
    }
    if (t.closest("[data-back]")) back();
  });
  $("stepNext").addEventListener("click", next);
  $("findTabs").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (b) { tab = b.dataset.tab as typeof tab; renderFind(); } });
  const mset = $("mset");
  const openM = () => { setIds = { tabs: "mTabs", body: "mBody" }; setTab = "gfx"; renderSettings(); mset.classList.remove("hidden"); document.exitPointerLock?.(); dispatchEvent(new CustomEvent("bb:mset", { detail: true })); };
  const closeM = () => { mset.classList.add("hidden"); setIds = { tabs: "setTabs", body: "setBody" }; dispatchEvent(new CustomEvent("bb:mset", { detail: false })); };
  $("hudSet").addEventListener("click", (e) => { e.stopPropagation(); openM(); });
  $("msetClose").addEventListener("click", closeM);
  $("mTabs").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (b) { setTab = b.dataset.tab!; renderSettings(); } });
  addEventListener("keydown", (e) => { const t = e.target as HTMLElement; if (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA") return; if (e.code === "KeyO" && !$("hud").classList.contains("hidden")) { e.preventDefault(); mset.classList.contains("hidden") ? openM() : closeM(); } if (e.code === "Escape" && !mset.classList.contains("hidden")) closeM(); });
  $("setTabs").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (b) { setTab = b.dataset.tab!; renderSettings(); } });
  $<HTMLInputElement>("fName").addEventListener("input", (e) => { const i = e.target as HTMLInputElement; const c = cleanName(i.value); if (c !== i.value) i.value = c; });
  $<HTMLInputElement>("fName").addEventListener("keydown", (e) => e.stopPropagation());
  $("btnStart").addEventListener("click", () => host.send({ t: "start" }));
  $("btnReady").addEventListener("click", () => { const me = lobby?.players.find((p) => p.id === host.myId()); host.send({ t: "ready", on: !me?.ready }); });
  $("btnLeave").addEventListener("click", () => host.leaveRoom());
  $("btnAgain").addEventListener("click", () => host.leaveRoom());
  addEventListener("keydown", (e) => {
    if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "SELECT") return;
    if (!$("modal").classList.contains("hidden")) return;
    if (e.code === "Escape" && ["play", "find", "live", "settings", "guide", "exit"].includes(current)) { e.preventDefault(); back(); }
    if (current === "title" && (e.code === "ArrowDown" || e.code === "ArrowUp")) {
      e.preventDefault();
      const bs = [...$("titleMenu").querySelectorAll<HTMLElement>("button")];
      const i = bs.indexOf(document.activeElement as HTMLElement);
      bs[(i + (e.code === "ArrowDown" ? 1 : -1) + bs.length) % bs.length].focus();
    }
  });
  void ALL;
  go("title", false);
}
export function prefillCode(code: string) { tab = "code"; go("find"); const i = document.getElementById("fCode") as HTMLInputElement | null; if (i) i.value = code.toUpperCase(); }
export function afterLeft() {
  lobby = null; clearInterval(voteTimer); $("mapVote").classList.add("hidden");
  if (fromLive) { fromLive = false; stack = ["title", "live"]; go("live", false); return; }
  stack = ["title"]; go("title", false);
}
export function setPing(ms: number) { const e = document.getElementById("pingLbl"); if (e) e.textContent = ms ? `${Math.round(ms)}ms` : "–"; }
