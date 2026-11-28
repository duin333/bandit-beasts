import { ANIMALS, frameCss, isCustomMapId, MAP_IDS, MAPS, MODES, TEAM_NAMES, type C2S, type MapId, type ModeId, type S2C } from "@bb/shared";
import { menuMusic } from "../../engine/audio";
import { animalThumb, mapThumb } from "../../engine/thumbs";
import { $, draft, DURS, esc, saveDraft, uiHost, type Lobby } from "../dom";
import { icon } from "../icons";
import { openBeastPicker, openMapPicker, openRoomSettingsModal } from "../components/Modal";

let lobby: Lobby | null = null;
let voteTimer: ReturnType<typeof setInterval> | undefined;
let myMapPick: MapId | null = null;
let mvTotal = 60;

export const getLobby = () => lobby;
export function clearLobbyState() {
  lobby = null;
  clearInterval(voteTimer);
  myMapPick = null;
  $("mapVote").classList.add("hidden");
}

export function renderLobby() {
  const m = lobby;
  if (!m) return;
  const host = uiHost();
  const me = host.myId();
  const isHost = m.host === me;
  const mine = m.players.find((p) => p.id === me);
  if (isHost && MAP_IDS.includes(m.map) && draft.map !== m.map) { draft.map = m.map; saveDraft(); }
  const size = MODES[m.mode].teamSize;
  const teamIds = Array.from({ length: MODES[m.mode].teamCount }, (_, i) => i);
  $("lobbyCode").textContent = m.code;
  $("lobbyName").textContent = m.room.name;
  $("lobbyLock").innerHTML = m.locked ? icon("lock", 16) : "";

  $("teams4").innerHTML = teamIds.map((t) => {
    const ps = m.players.filter((p) => p.team === t);
    const slots = Array.from({ length: size }, (_, i) => ps[i]);
    return `<div class="tc t${t}"><div class="team-heading">${icon("flag", 14)}<b>${TEAM_NAMES[t]}</b><span>${ps.length}/${size}</span></div>${slots.map((p) => p ? `<div class="slot">
        <img class="av" src="${p.avatar || animalThumb(p.animal, t)}" alt="" /><div class="nm"><b><span style="${p.frame ? frameCss(p.frame) : ""}">${esc(p.name)}</span>${m.host === p.id ? icon("crown", 13) : ""}</b><small>${esc(ANIMALS[p.animal].name)}</small></div>
        <span class="rd">${p.ready && m.host !== p.id ? icon("check", 18) : ""}</span>
        ${isHost && p.id !== me ? `<div class="hctl"><button data-kick="${p.id}" title="Kick">${icon("x", 14)}</button>${teamIds.filter((x) => x !== t).map((x) => `<button class="tdot t${x}" aria-label="${TEAM_NAMES[x]}" data-mv="${p.id}" data-team="${x}"></button>`).join("")}</div>` : ""}</div>`
      : `<div class="slot empty">${m.room.bots ? icon("bot", 22) : ""}</div>`).join("")}</div>`;
  }).join("");

  const maps = [...(isCustomMapId(m.room.map) ? [m.room.map] : []), ...MAP_IDS];
  const arena = MAPS[m.map];
  const durLbl = DURS.find(([v]) => v === (m.room.durationSec ?? 600))?.[1] ?? "10 phút";
  const myAnimal = mine?.animal ?? draft.animal;

  const side = $("lobbySide");
  side.innerHTML = `
    <div class="lobby-arena-card">
      <div class="la-thumb"><img src="${mapThumb(m.map, m.mode)}" alt="" /><span class="la-badge">${m.mode === "squad" ? "4v4" : "Duo 4×2"} · ${durLbl}</span></div>
      <div class="la-info">
        <b>${esc(arena.name)}</b>
        <small>${esc(arena.tag)}</small>
        ${isHost ? `<button type="button" id="lbPickMap" class="primary">${icon("map", 16)}Đổi bản đồ</button>` : ""}
      </div>
    </div>

    ${isHost ? `<div class="seg wide2" data-seg="mode">${(["squad", "duo"] as ModeId[]).map((x) => `<button type="button" data-mode="${x}" class="${m.mode === x ? "on" : ""}">${x === "squad" ? "4v4" : "Duo 4×2"}</button>`).join("")}</div>` : ""}

    ${m.mode === "duo" ? (isHost
      ? `<label class="partybox ${m.room.party ? "on" : ""}"><input type="checkbox" data-party ${m.room.party ? "checked" : ""} /><span><b>Chế độ Đại tiệc</b><small>3 hiệp loại dần đội thấp điểm nhất.</small></span></label>`
      : m.room.party ? `<div class="partybox on"><span><b>Chế độ Đại tiệc</b><small>3 hiệp loại dần đội thấp điểm nhất.</small></span></div>` : "") : ""}

    <div class="lobby-my-beast">
      <img src="${animalThumb(myAnimal, mine?.team ?? 0)}" alt="" />
      <div><small>Thú của bạn</small><b>${esc(ANIMALS[myAnimal].name)}</b></div>
      <button type="button" id="lbPickBeast">${icon("skin", 16)}Đổi Thú</button>
    </div>

    <div class="lobby-meta-row">
      <span class="pill">${icon(m.room.visibility === "public" ? "globe" : "lock", 13)} ${m.room.visibility === "public" ? "Public" : "Private"}</span>
      ${m.room.bots ? `<span class="pill">${icon("bot", 13)} Bot</span>` : ""}
      ${m.room.night ? `<span class="pill">${icon("star", 13)} Đêm</span>` : ""}
    </div>
    ${isHost ? `<button type="button" id="lbRoomCfg">${icon("gear", 16)}Cài đặt phòng & Donate</button>` : ""}`;

  const s = (t: C2S) => host.send(t);
  const body = $("lobbyBody");
  body.querySelectorAll<HTMLElement>("[data-kick]").forEach((b) => b.addEventListener("click", () => s({ t: "kick", playerId: b.dataset.kick! })));
  body.querySelectorAll<HTMLElement>("[data-mv]").forEach((b) => b.addEventListener("click", () => s({ t: "setTeam", playerId: b.dataset.mv!, team: Number(b.dataset.team) })));
  side.querySelectorAll<HTMLElement>("[data-mode]").forEach((b) => b.addEventListener("click", () => s({ t: "setRoom", patch: { mode: b.dataset.mode as ModeId } })));
  side.querySelector<HTMLInputElement>("[data-party]")?.addEventListener("change", (e) => s({ t: "setRoom", patch: { party: (e.target as HTMLInputElement).checked } }));
  side.querySelector("#lbPickMap")?.addEventListener("click", () => openMapPicker(m.map, m.mode, maps, (id) => s({ t: "setRoom", patch: { map: id } })));
  side.querySelector("#lbPickBeast")?.addEventListener("click", () => openBeastPicker(myAnimal, (id) => { draft.animal = id; saveDraft(); s({ t: "pickAnimal", animal: id }); }));
  side.querySelector("#lbRoomCfg")?.addEventListener("click", () => openRoomSettingsModal(m));

  const startBtn = $("btnStart") as HTMLButtonElement;
  const others = m.players.filter((p) => !p.bot && p.id !== m.host);
  const readyCnt = others.filter((p) => p.ready).length;
  const allReady = others.length === 0 || readyCnt === others.length;
  startBtn.classList.toggle("hidden", !isHost);
  startBtn.disabled = !allReady;
  startBtn.textContent = allReady ? "Bắt đầu" : `Chờ sẵn sàng (${readyCnt}/${others.length})`;
  startBtn.title = allReady ? "" : "Tất cả người chơi trong phòng phải bấm Sẵn sàng";
  $("btnReady").classList.toggle("hidden", isHost);
  $("btnReady").textContent = mine?.ready ? "Huỷ sẵn sàng" : "Sẵn sàng";
  $("btnReady").classList.toggle("on", !!mine?.ready);
}

export function setLobbyData(m: Lobby) {
  lobby = m;
  if (MAPS[m.map]) uiHost().applyMap(m.map, m.mode);
  renderLobby();
}

export function renderMapVote(m: Extract<S2C, { t: "mapVote" }>, activeScreen: string, enterMapVote: () => void) {
  const host = uiHost();
  if (!m.auto && m.options.length > 0) {
    if (activeScreen !== "mapVoteScr") {
      myMapPick = null;
      mvTotal = Math.max(1, m.endsAt);
      enterMapVote();
      host.setShowcase(true);
      menuMusic(true);
    }
    const grid = $("mvGrid");
    const modeNow = lobby?.mode ?? draft.mode;
    grid.innerHTML = m.options.map((id) => {
      const cnt = m.tally[id] ?? 0;
      const sel = myMapPick === id;
      return `<button type="button" class="card3d mv-card ${sel ? "sel" : ""}" data-mv="${id}">
        <div class="mv-thumb"><img src="${mapThumb(id, modeNow)}" alt="" draggable="false" />${cnt > 0 ? `<span class="mv-tally">${icon("check", 13)} ${cnt} phiếu</span>` : ""}</div>
        <b>${esc(MAPS[id].name)}</b>
        <small>${esc(MAPS[id].tag)}</small>
      </button>`;
    }).join("");
    grid.querySelectorAll<HTMLElement>("[data-mv]").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.mv as MapId;
        myMapPick = id;
        host.send({ t: "voteMap", map: id });
        $("mvStatus").textContent = `Đã chọn ${MAPS[id].name} — đủ người vote sẽ vào trận ngay!`;
        grid.querySelectorAll<HTMLElement>("[data-mv]").forEach((x) => x.classList.toggle("sel", x.dataset.mv === id));
      }),
    );
    const end = performance.now() + m.endsAt * 1000;
    clearInterval(voteTimer);
    const paintClock = () => {
      const remMs = Math.max(0, end - performance.now());
      const left = Math.ceil(remMs / 1000);
      $("mvClock").textContent = `${left}s`;
      $("mvClock").classList.toggle("urgent", left <= 10);
      $("mvBarFill").style.width = `${Math.max(0, Math.min(100, (remMs / (mvTotal * 1000)) * 100))}%`;
    };
    paintClock();
    voteTimer = setInterval(paintClock, 200);
    return;
  }

  const box = $("mapVote");
  box.classList.remove("hidden");
  const end = performance.now() + m.endsAt * 1000;
  clearInterval(voteTimer);
  const paint = () => {
    const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
    box.innerHTML = `<h3>Trận kế tiếp <b>${left}s</b></h3>`;
  };
  paint();
  voteTimer = setInterval(paint, 500);
}

export function endVote() { clearInterval(voteTimer); myMapPick = null; }
export function nextMatchSoon() { $("mapVote").innerHTML = `<h3>…</h3>`; clearInterval(voteTimer); }
