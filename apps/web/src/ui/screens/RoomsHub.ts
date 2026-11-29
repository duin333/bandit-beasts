import { tr } from "../../i18n/i18n";
import { ANIMALS, MAPS, TEAM_COLORS, type LiveInfo, type ModeId, type RoomInfo, type S2C, type Visibility } from "@bb/shared";
import { animalThumb, mapThumb } from "../../engine/thumbs";
import { $, draft, DURS, esc, saveDraft, uiHost } from "../dom";
import { icon } from "../icons";
import { askPassword, ensureName, openBeastPicker } from "../components/Modal";
import { stepperHtml, wireStepper } from "../components/Stepper";

export type FindTab = "public" | "create" | "code";
let tab: FindTab = "public";
let roomScope: "public" | "lan" = "public";
let rooms: { public: RoomInfo[]; lan: RoomInfo[] } = { public: [], lan: [] };
let pollTimer: ReturnType<typeof setInterval> | undefined;

let live: LiveInfo[] = [];
let liveTab: "all" | "don" | "end" = "all";
export let fromLive = false;
export function setFromLive(v: boolean) { fromLive = v; }
export function setFindTab(t: FindTab) { tab = t; }
export function setLiveTab(t: "all" | "don" | "end") { liveTab = t; }
export function stopRoomPolling() { clearInterval(pollTimer); }

export function openFind() {
  uiHost().send({ t: "listRooms" });
  clearInterval(pollTimer);
  pollTimer = setInterval(() => uiHost().send({ t: "listRooms" }), 3000);
  renderFind();
}

export function setRooms(m: Extract<S2C, { t: "rooms" }>, activeScreen: string) {
  rooms = { public: m.public, lan: m.lan };
  if (activeScreen === "find" && tab === "public") renderFind();
}

async function joinRoom(code: string, locked: boolean) {
  const name = await ensureName("Vào phòng");
  if (!name) return;
  let password: string | undefined;
  if (locked) { const pw = await askPassword("Phòng có mật khẩu"); if (pw === null) return; password = pw; }
  const host = uiHost();
  host.setSpectator(false);
  host.send({ t: "join", code, name, animal: draft.animal, password });
}

async function createRoomFromDraft() {
  const name = await ensureName("Tạo phòng");
  if (!name) return;
  const host = uiHost();
  if (draft.visibility === "private" && (draft.password.length < 4 || draft.password.length > 20)) {
    return host.toast(tr("Phòng private cần mật khẩu 4–20 ký tự"), "warn");
  }
  host.setSpectator(false);
  host.send({
    t: "create", name, animal: draft.animal, mode: draft.mode, bots: draft.bots, map: draft.map,
    room: {
      name: draft.roomName.trim() || undefined,
      visibility: draft.visibility,
      password: draft.visibility === "private" ? draft.password : undefined,
      night: draft.night,
      durationSec: draft.durationSec,
    },
  });
}

export function renderFind() {
  $("findTabs").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  const body = $("findBody");
  const foot = $("findFoot");
  foot.classList.toggle("hidden", tab !== "create");

  if (tab === "create") {
    const durLabel = DURS.find(([v]) => v === draft.durationSec)?.[1] ?? "10 phút";
    const curAnimal = ANIMALS[draft.animal];
    body.innerHTML = `
      <div class="create-grid">
        <div class="create-col create-card">
          <h4 class="create-card-h">${icon("home", 16)}<span>${tr("Thông tin phòng")}</span></h4>
          <div class="field"><label>${tr("Tên phòng")}</label><input id="rName" maxlength="24" placeholder="${esc(tr("Phòng của") + " " + (draft.name || tr("bạn")))}" value="${esc(draft.roomName)}" /></div>
          <div class="field"><label>${tr("Chế độ đấu")}</label>
            <div class="seg wide2" data-seg="mode">${(["squad", "duo"] as ModeId[]).map((m) => `<button type="button" data-mode="${m}" class="${draft.mode === m ? "on" : ""}">${icon("users", 16)} ${m === "squad" ? "4v4 (2 đội)" : "Duo 4×2 (4 đội)"}</button>`).join("")}</div>
          </div>
          <div class="field"><label>${tr("Quyền riêng tư")}</label>
            <div class="seg wide2">${(["public", "private"] as Visibility[]).map((v) => `<button type="button" data-vis="${v}" class="${draft.visibility === v ? "on" : ""}">${icon(v === "public" ? "globe" : "lock", 16)} ${v === "public" ? "Công khai" : "Riêng tư"}</button>`).join("")}</div>
          </div>
          <div class="field ${draft.visibility === "private" ? "" : "hidden"}"><label>${tr("Mật khẩu phòng (4–20 ký tự)")}</label><input id="rPw" type="password" maxlength="20" autocomplete="off" placeholder="${tr("Nhập mật khẩu…")}" value="${esc(draft.password)}" /></div>
        </div>
        <div class="create-col create-card">
          <h4 class="create-card-h">${icon("gear", 16)}<span>${tr("Luật chơi & Nhân vật")}</span></h4>
          <div class="create-beast-card">
            <img class="create-beast-av" src="${animalThumb(draft.animal, 0)}" alt="" draggable="false" />
            <div class="create-beast-meta">
              <small>${tr("Thú đang chọn")}</small>
              <b>${esc(curAnimal.name)}</b>
              <span class="small">${esc(curAnimal.role)}</span>
            </div>
            <button type="button" id="rPickBeast">${icon("skin", 15)}${tr("Đổi Thú")}</button>
          </div>
          ${stepperHtml("createDur", "Thời gian trận", durLabel)}
          <div class="toggle-row">
            <label class="chk"><input type="checkbox" id="rBots" ${draft.bots ? "checked" : ""} /> ${tr("Tự điền Bot")}</label>
            <label class="chk"><input type="checkbox" id="rNight" ${draft.night ? "checked" : ""} /> ${tr("Ban đêm")}</label>
          </div>
          <div class="create-map-note">${icon("map", 15)}<span>${tr("Bản đồ sẽ được chọn & bình chọn trong phòng chờ")}</span></div>
        </div>
      </div>`;
    foot.innerHTML = `<button type="button" id="btnDoCreate" class="primary create-go-btn">${icon("home", 18)}${tr("Tạo phòng ngay")}</button>`;
    body.querySelector<HTMLInputElement>("#rName")!.addEventListener("input", (e) => { draft.roomName = (e.target as HTMLInputElement).value; saveDraft(); });
    body.querySelector<HTMLInputElement>("#rPw")!.addEventListener("input", (e) => { draft.password = (e.target as HTMLInputElement).value; });
    body.querySelector<HTMLInputElement>("#rBots")!.addEventListener("change", (e) => { draft.bots = (e.target as HTMLInputElement).checked; saveDraft(); });
    body.querySelector<HTMLInputElement>("#rNight")!.addEventListener("change", (e) => { draft.night = (e.target as HTMLInputElement).checked; saveDraft(); });
    body.querySelectorAll<HTMLElement>("[data-mode]").forEach((el) => el.addEventListener("click", () => { draft.mode = el.dataset.mode as ModeId; saveDraft(); renderFind(); }));
    body.querySelectorAll<HTMLElement>("[data-vis]").forEach((el) => el.addEventListener("click", () => { draft.visibility = el.dataset.vis as Visibility; saveDraft(); renderFind(); }));
    body.querySelector("#rPickBeast")!.addEventListener("click", () => openBeastPicker(draft.animal, (id) => { draft.animal = id; saveDraft(); renderFind(); }));
    wireStepper(body, "createDur", DURS, draft.durationSec, (v) => { draft.durationSec = v; saveDraft(); renderFind(); });
    body.querySelectorAll("input").forEach((i) => i.addEventListener("keydown", (e) => e.stopPropagation()));
    foot.querySelector("#btnDoCreate")!.addEventListener("click", () => void createRoomFromDraft());
    return;
  }

  if (tab === "code") {
    body.innerHTML = `
      <div class="code-panel">
        <h3>${tr("Nhập mã phòng 6 ký tự")}</h3>
        <p class="small">${tr("Xin mã từ chủ phòng để vào chơi cùng hoặc xem trực tiếp.")}</p>
        <div class="codebox">
          <input id="fCode" maxlength="6" placeholder="${tr("VD: A1B2C3")}" />
          <button id="fJoin" class="primary">${icon("play", 16)}${tr("Vào phòng")}</button>
          <button id="fSpec">${icon("eye", 16)}${tr("Xem trận")}</button>
        </div>
      </div>`;
    const ci = body.querySelector<HTMLInputElement>("#fCode")!;
    ci.focus();
    ci.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && ci.value.trim()) void joinRoom(ci.value.trim().toUpperCase(), true); });
    body.querySelector("#fJoin")!.addEventListener("click", () => ci.value.trim() && void joinRoom(ci.value.trim().toUpperCase(), true));
    body.querySelector("#fSpec")!.addEventListener("click", () => { if (ci.value.trim()) { uiHost().setSpectator(true); uiHost().send({ t: "spectate", code: ci.value.trim().toUpperCase() }); } });
    return;
  }

  const list = rooms[roomScope];
  body.innerHTML = `
    <div class="scope-bar">
      <div class="seg scope-seg">
        <button type="button" data-scope="public" class="${roomScope === "public" ? "on" : ""}">${icon("globe", 15)}${tr("Công khai")} (${rooms.public.length})</button>
        <button type="button" data-scope="lan" class="${roomScope === "lan" ? "on" : ""}">${icon("wifi", 15)}${tr("Cùng mạng LAN")} (${rooms.lan.length})</button>
      </div>
      <button type="button" id="goCreateShortcut" class="primary">${icon("plus", 16)}${tr("Tạo phòng")}</button>
    </div>
    ${list.length ? list.map((r) => `<div class="room">
        ${r.map === "random" ? `<div class="mini dice">${icon("dice", 24)}</div>` : `<img class="mini" src="${mapThumb(r.map)}" alt="" />`}
        <div class="rinfo"><b>${esc(r.name)}${r.locked ? icon("lock", 14) : ""}</b><small>${tr("Host")}: ${esc(r.host)} · ${r.mode === "squad" ? "4v4" : "Duo 4×2"} · ${r.map === "random" ? "Ngẫu nhiên" : esc(MAPS[r.map].name)}</small></div>
        <span class="cnt">${r.humans}/${r.maxHumans}</span><span class="state ${r.state}">${r.state === "lobby" ? "Đang chờ" : "Đang chơi"}</span>
        ${r.state === "lobby" ? `<button class="primary" data-join="${r.code}" data-locked="${r.locked ? 1 : 0}" ${r.humans >= r.maxHumans ? "disabled" : ""}>${tr("Vào")}</button>` : `<button data-spec="${r.code}">${tr("Xem")}</button>`}</div>`).join("")
      : `<div class="empty-box"><p class="empty">${roomScope === "public" ? "Chưa có phòng nào đang mở" : "Không tìm thấy phòng cùng mạng LAN"}</p><button type="button" id="emptyCreate" class="primary">${icon("plus", 16)}${tr("Tạo phòng đầu tiên")}</button></div>`}`;
  body.querySelectorAll<HTMLElement>("[data-scope]").forEach((b) => b.addEventListener("click", () => { roomScope = b.dataset.scope as "public" | "lan"; renderFind(); }));
  body.querySelector("#goCreateShortcut")?.addEventListener("click", () => { tab = "create"; renderFind(); });
  body.querySelector("#emptyCreate")?.addEventListener("click", () => { tab = "create"; renderFind(); });
  body.querySelectorAll<HTMLElement>("[data-join]").forEach((b) => b.addEventListener("click", () => void joinRoom(b.dataset.join!, b.dataset.locked === "1")));
  body.querySelectorAll<HTMLElement>("[data-spec]").forEach((b) => b.addEventListener("click", () => { uiHost().setSpectator(true); uiHost().send({ t: "spectate", code: b.dataset.spec! }); }));
}

export function openLive() {
  uiHost().send({ t: "listLive" });
  clearInterval(pollTimer);
  pollTimer = setInterval(() => uiHost().send({ t: "listLive" }), 3000);
  renderLive();
}

export function setLive(m: Extract<S2C, { t: "live" }>, activeScreen: string) {
  live = m.matches;
  if (activeScreen === "live") renderLive();
}

const mmss = (s: number) => s < 0 ? "∞" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function liveCard(r: LiveInfo, featured: boolean) {
  const hype = Math.min(100, Math.round((r.hype / Math.max(1, r.hypeMax)) * 100));
  return `<article class="lcard ${featured ? "feat" : ""}">
    <div class="lthumb"><img src="${mapThumb(r.map)}" alt="" /><span class="ltime">${icon("clock", 12)} ${mmss(r.timeLeft)}</span>${featured ? `<span class="lbadge">${icon("star", 12)}${tr("Nổi bật")}</span>` : ""}</div>
    <div class="lbody">
      <b class="lname">${esc(r.name)}${r.locked ? icon("lock", 14) : ""}</b>
      <small class="lmeta">${tr("Host")}: ${esc(r.host)} · ${r.mode === "squad" ? "4v4" : "Duo 4×2"} · ${esc(MAPS[r.map].name)}</small>
      <div class="lscore">${r.banks.map((b, t) => `<span style="--c:${TEAM_COLORS[t]}">${icon("coin", 12)}${b}</span>`).join("")}</div>
      <div class="lhype" title="${tr("Hype")}"><i style="width:${hype}%"></i></div>
      <div class="lfoot"><span class="cnt">${icon("eye", 14)} ${r.viewers}</span><span class="state ${r.donate ? "lobby" : "playing"}">${r.donate ? "Có donate" : "Không donate"}</span><button class="primary" data-watch="${r.code}">${tr("Xem")}</button></div>
    </div></article>`;
}

export function renderLive() {
  $("liveTabs").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === liveTab));
  const body = $("liveBody");
  const list = live.filter((r) => liveTab === "all" || (liveTab === "don" ? r.donate : r.timeLeft >= 0 && r.timeLeft <= 60));
  const viewers = live.reduce((n, r) => n + r.viewers, 0);
  body.innerHTML = list.length
    ? `<div class="lsum"><span>${icon("play", 14)} ${tr(`${live.length} trận`)}</span><span>${icon("eye", 14)} ${tr(`${viewers} khán giả`)}</span></div>
       <div class="lgrid">${list.map((r, i) => liveCard(r, i === 0 && liveTab === "all" && list.length > 1)).join("")}</div>`
    : `<p class="empty">${liveTab === "all" ? "Chưa có trận nào đang diễn ra" : "Không có trận phù hợp"}</p>`;
  body.querySelectorAll<HTMLElement>("[data-watch]").forEach((b) =>
    b.addEventListener("click", () => { fromLive = true; uiHost().setSpectator(true); uiHost().send({ t: "spectate", code: b.dataset.watch! }); }),
  );
}
