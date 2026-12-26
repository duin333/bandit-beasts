import { tr } from "../../i18n/i18n";
import { GAME_MODES, MAPS, TEAM_COLORS, modeForTeamFormat, type LiveInfo, type RoomInfo, type S2C } from "@bb/shared";
import { mapThumb } from "../../engine/thumbs";
import { $, draft, esc, saveDraft, uiHost } from "../dom";
import { icon } from "../icons";
import { askPassword, ensureName } from "../components/Modal";
import { renderRoomSetup } from "../components/RoomSetup";
import { modeFormats, modeMaps, modeNames, shortFormat, teamFormatLabel } from "../mode-options";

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
  const maps = modeMaps(draft.gameMode);
  draft.mode = modeForTeamFormat(draft.teamFormat);
  draft.mapPool = [...maps];
  saveDraft();
  host.setSpectator(false);
  host.send({
    t: "create",
    name,
    animal: draft.animal,
    mode: draft.mode,
    bots: draft.bots,
    map: maps[0] ?? draft.map,
    gameMode: draft.gameMode,
    teamFormat: draft.teamFormat,
    mapPool: [...maps],
    room: {
      name: draft.roomName.trim() || undefined,
      visibility: draft.visibility,
      password: draft.visibility === "private" ? draft.password : undefined,
      night: draft.night,
      durationSec: draft.gameMode === "classic" ? draft.durationSec : undefined,
    },
  });
}

export function renderFind() {
  $("findTabs").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  const body = $("findBody");
  const foot = $("findFoot");
  foot.classList.toggle("hidden", tab === "code");
  body.dataset.view = tab;
  if (tab === "create") {
    if (!modeFormats(draft.gameMode).includes(draft.teamFormat)) {
      draft.teamFormat = GAME_MODES[draft.gameMode].defaultFormat;
      saveDraft();
    }
    foot.innerHTML = `<span class="setup-summary">${tr("Tóm tắt")}: <span></span></span>
      <button type="button" id="btnDoCreate" class="primary">${icon("home", 18)}${tr("Tạo phòng ngay")}</button>`;
    renderRoomSetup(body, foot.querySelector<HTMLElement>(".setup-summary span")!, draft);
    foot.querySelector("#btnDoCreate")!.addEventListener("click", () => void createRoomFromDraft());
    return;
  }

  if (tab === "code") {
    foot.replaceChildren();
    body.innerHTML = `
      <div class="room-code-panel">
        ${icon("key", 22)}
        <h3 id="codeLabel">${tr("Nhập mã phòng 6 ký tự")}</h3>
        <p>${tr("Xin mã từ chủ phòng để vào chơi cùng hoặc xem trực tiếp.")}</p>
        <div class="room-digits" dir="ltr">
          ${'<span aria-hidden="true"></span>'.repeat(6)}
          <input id="fCode" aria-labelledby="codeLabel" autocomplete="off" autocapitalize="characters" spellcheck="false" />
        </div>
        <div class="room-code-actions">
          <button id="fJoin" class="primary">${icon("play", 16)}${tr("Vào phòng ngay")}</button>
          <button id="fSpec">${icon("eye", 16)}${tr("Xem trực tiếp")}</button>
        </div>
        <small>${tr("Mẹo: Bạn có thể dán nhanh mã 6 ký tự từ khay nhớ tạm.")}</small>
      </div>`;
    const ci = body.querySelector<HTMLInputElement>("#fCode")!;
    const slots = body.querySelectorAll<HTMLElement>(".room-digits span");
    const paint = () => {
      const at = Math.min(ci.selectionStart ?? 0, 5);
      slots.forEach((el, index) => {
        el.textContent = ci.value[index] ?? "";
        el.classList.toggle("current", index === at);
      });
    };
    ci.oninput = () => {
      const value = ci.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      if (ci.value !== value) ci.value = value;
      paint();
    };
    ci.onkeyup = ci.onclick = ci.onselect = paint;
    ci.focus({ preventScroll: true });
    paint();
    const submit = (watch: boolean) => {
      const code = ci.value;
      if (code.length !== 6) { ci.focus(); uiHost().toast(tr("Nhập mã phòng 6 ký tự"), "warn"); return; }
      if (watch) { uiHost().setSpectator(true); uiHost().send({ t: "spectate", code }); return; }
      const known = [...rooms.public, ...rooms.lan].find(r => r.code === code);
      void joinRoom(code, known?.locked ?? true);
    };
    ci.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing) submit(false); });
    body.querySelector("#fJoin")!.addEventListener("click", () => submit(false));
    body.querySelector("#fSpec")!.addEventListener("click", () => submit(true));
    return;
  }

  const list = rooms[roomScope];
  const previous = body.querySelector(".room-results")?.scrollTop ?? 0;
  body.innerHTML = `
    <div class="room-scopes">
      <button type="button" data-scope="public" aria-pressed="${roomScope === "public"}">${icon("globe", 15)} ${tr("Công khai")} (${rooms.public.length})</button>
      <button type="button" data-scope="lan" aria-pressed="${roomScope === "lan"}">${icon("wifi", 15)} ${tr("Cùng mạng LAN")} (${rooms.lan.length})</button>
      <small>${tr("Tự cập nhật mỗi 3 giây")}</small>
      <button type="button" id="refreshRooms">${icon("ed-redo",14)}${tr("Làm mới")}</button>
    </div>
    <div class="room-results">
      ${list.length ? list.map(r => `<div class="room" title="${esc(tr("Chủ phòng") + ": " + r.host)}">
        ${r.map === "random" ? `<div class="mini dice">${icon("dice", 24)}</div>` : `<img class="mini" src="${mapThumb(r.map, r.mode)}" alt="" />`}
        <div class="rinfo">
          <b>${r.locked ? icon("lock", 14) : ""}<span data-no-i18n>${esc(r.name)}</span><em data-no-i18n>${esc(r.code)}</em></b>
          <small><strong>${tr(modeNames[r.gameMode ?? "classic"])} · ${shortFormat(r.teamFormat ?? r.mode)}</strong> · ${r.map === "random" ? tr("Ngẫu nhiên") : esc(tr(MAPS[r.map].name))} · <span>${r.state === "lobby" ? tr("Đang chờ") : tr("Đang chơi")}</span></small>
        </div>
        <span class="cnt">${icon("users", 14)}${r.humans}/${r.maxHumans}</span>
        <button data-spec="${esc(r.code)}" aria-label="${tr("Xem trận")}">${icon("eye", 16)}<span>${tr("Xem")}</span></button>
        <button class="primary" data-join="${esc(r.code)}" data-locked="${r.locked ? 1 : 0}" ${r.state !== "lobby" || r.humans >= r.maxHumans ? "disabled" : ""}>${icon("play", 14)}${tr("Vào phòng")}</button>
      </div>`).join("") : `<div class="empty-box"><p class="empty">${roomScope === "public" ? tr("Chưa có phòng nào đang mở") : tr("Không tìm thấy phòng cùng mạng LAN")}</p><button type="button" id="emptyCreate" class="primary">${icon("plus", 16)} ${tr("Tạo phòng đầu tiên")}</button></div>`}
    </div>`;
  body.querySelector(".room-results")!.scrollTop = previous;
  body.querySelector("#refreshRooms")!.addEventListener("click", () => uiHost().send({ t: "listRooms" }));
  foot.innerHTML = `<span>${tr("Chưa tìm thấy phòng phù hợp? Tạo phòng mới và mời bạn bè bằng mã 6 ký tự!")}</span>
    <button type="button" id="goCreateShortcut" class="ok">${icon("plus", 16)} ${tr("Tạo phòng mới")}</button>`;
  body.querySelectorAll<HTMLElement>("[data-scope]").forEach((b) => b.addEventListener("click", () => { body.querySelector(".room-results")!.scrollTop = 0; roomScope = b.dataset.scope as "public" | "lan"; renderFind(); }));
  foot.querySelector("#goCreateShortcut")?.addEventListener("click", () => { tab = "create"; renderFind(); });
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
      <small class="lmeta">${tr("Host")}: ${esc(r.host)} · ${tr(teamFormatLabel(r.teamFormat ?? r.mode))} · ${esc(MAPS[r.map].name)}</small>
      <div class="lscore">${r.banks.map((b, t) => `<span style="--c:${TEAM_COLORS[t]}">${b}</span>`).join("")}</div>
      <div class="lhype ${hype >= 75 ? "hot" : ""}" title="${tr("Hype")}"><i style="width:${hype}%"></i></div>
      <div class="lfoot"><span class="cnt">${icon("eye", 14)} ${r.viewers}</span><span class="lstate ${r.donate ? "enabled" : ""}">${r.donate ? tr("Có donate") : tr("Không donate")}</span><button class="primary" data-watch="${r.code}">${tr("Xem")}</button></div>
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
    : `<p class="empty">${liveTab === "all" ? tr("Chưa có trận nào đang diễn ra") : tr("Không có trận phù hợp")}</p>`;
  body.querySelectorAll<HTMLElement>("[data-watch]").forEach((b) =>
    b.addEventListener("click", () => { fromLive = true; uiHost().setSpectator(true); uiHost().send({ t: "spectate", code: b.dataset.watch! }); }),
  );
}
