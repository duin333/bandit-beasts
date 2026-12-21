import { tr } from "../../i18n/i18n";
import { ANIMALS, GAME_MODES, frameCss, isCustomMapId, MAP_IDS, MAPS, MODES, matchTeamCapacities, TEAM_NAMES, type GameModeId, type C2S, type MapId, type ModeId, type S2C } from "@bb/shared";
import { modeMaps, modeFormats, modeNames, teamFormatLabel } from '../mode-options';
import { menuMusic } from "../../engine/audio";
import { animalThumb, mapThumb } from "../../engine/thumbs";
import { $, draft, DURS, esc, saveDraft, uiHost, type Lobby } from "../dom";
import { icon } from "../icons";
import { openBeastPicker, openRoomSettingsModal } from "../components/Modal";
import {isAnimalUnlocked} from '../../state/progression';
import '../../styles/lineup.css';

let lobby: Lobby | null = null;
let voteTimer: ReturnType<typeof setInterval> | undefined;
let myMapPick: MapId | null = null;
let mvTotal = 40;
let lineupTimer:ReturnType<typeof setInterval>|undefined;
function stopLineupTimer(){clearInterval(lineupTimer);lineupTimer=undefined;}
function cycleLobbySkin(delta:number){
  const me=lobby?.players.find(player=>player.id===uiHost().myId());if(!me)return;
  const skins=[null,...(uiHost().lobbySkins?.()??[])];
  const index=Math.max(0,skins.findIndex(skin=>skin?.id===me.skin));
  uiHost().send({t:'pickSkin',skin:skins[(index+delta+skins.length)%skins.length]});
}
document.addEventListener('bb:screens',event=>{if(!(event as CustomEvent<string[]>).detail.includes('lobby'))stopLineupTimer();});
addEventListener('keydown',event=>{
  if(!lobby||document.getElementById('lobby')?.classList.contains('hidden')||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;
  const target=event.target as HTMLElement;
  if(target?.isContentEditable||target?.closest('input,textarea,select,dialog,[role="dialog"]'))return;
  const me=lobby.players.find(player=>player.id===uiHost().myId());if(!me)return;
  if(event.code==='KeyA'||event.code==='KeyD'){
    const animals=(Object.keys(ANIMALS) as (keyof typeof ANIMALS)[]).filter(isAnimalUnlocked);
    const index=animals.indexOf(me.animal),delta=event.code==='KeyA'?-1:1;
    const animal=animals[(index+delta+animals.length)%animals.length];if(animal){event.preventDefault();uiHost().send({t:'pickAnimal',animal});}
  }else if(event.code==='KeyW'||event.code==='KeyS'){
    event.preventDefault();cycleLobbySkin(event.code==='KeyW'?-1:1);
  }else if(event.code==='Space'&&(lobby.room.lineupEndsAt||lobby.host!==me.id)&&!(event.target as HTMLElement)?.closest('button,a')){event.preventDefault();uiHost().send({t:'ready',on:!me.ready});}
});

export const getLobby = () => lobby;
export function clearLobbyState() {
  stopLineupTimer();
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
  stopLineupTimer();
  $('lobby').classList.toggle('bb-lineup-active', !!m.room.lineupEndsAt);
  const mine = m.players.find((p) => p.id === me);
  const inLineup = !!m.room.lineupEndsAt;
  const humans = m.players.filter((p) => !p.bot);
  const lineupReadyCnt = humans.filter((p) => p.ready).length;

  // Countdown badge cleanly placed inside .lobby-head-mid (never overlaps room code!)
  let countdown = document.getElementById('lineupCountdown');
  if (!countdown) {
    countdown = document.createElement('span');
    countdown.id = 'lineupCountdown';
    document.querySelector('#lobby .lobby-head-mid')?.append(countdown);
  }
  countdown.hidden = !inLineup;
  if (m.room.lineupEndsAt) {
    const deadline = m.room.lineupEndsAt, element = countdown;
    const update = () => { element.textContent = `${Math.max(0, Math.ceil((deadline - Date.now()) / 1000))}s`; };
    update();
    lineupTimer = setInterval(update, 200);
  }

  // Right-side flex column: rectangular preview cards showing every player & their picked beast
  let roster = document.getElementById('lineupRoster');
  if (!roster) {
    roster = document.createElement('aside');
    roster.id = 'lineupRoster';
    roster.setAttribute('aria-label', tr('Người chơi'));
    $('lobby').append(roster);
  }
  roster.hidden = !inLineup;
  if (inLineup) {
    roster.innerHTML = m.players.map((p) => {
      const isMe = p.id === me;
      return `<div class="bb-pick-card ${p.ready ? 'is-picked' : ''} ${isMe ? 'is-me' : ''}">
        <div class="bb-pick-av"><img src="${animalThumb(p.animal, p.team % 4)}" alt="" draggable="false"></div>
        <div class="bb-pick-meta">
          <b data-no-i18n>${esc(p.name)}${isMe ? ` <em>(${tr('Bạn')})</em>` : ''}</b>
          <small>${esc(tr(ANIMALS[p.animal].name))}</small>
        </div>
        <span class="bb-pick-state">${p.ready ? icon('check', 16) : '…'}</span>
      </div>`;
    }).join('');
    roster.querySelectorAll<HTMLImageElement>('img').forEach(img => { img.onerror = () => { img.onerror = null; img.src = '/icon.svg'; }; });
  }

  // Bottom dock: beast carousel + skin switch + Pick button
  let dock = document.getElementById('lineupDock');
  if (!dock) {
    dock = document.createElement('div');
    dock.id = 'lineupDock';
    $('lobby').append(dock);
  }
  dock.hidden = !inLineup || !mine;
  if (inLineup && mine) {
    const unlocked = (Object.keys(ANIMALS) as (keyof typeof ANIMALS)[]).filter(isAnimalUnlocked);
    dock.innerHTML = `
      <div class="bb-lineup-bar">
        <button type="button" class="gstep-btn" data-car-dir="-1" aria-label="${tr('Trước')}">${icon('arrow-left', 16)}</button>
        <div id="lineupAnimals">
          ${unlocked.map(animal => `<button type="button" data-lineup-animal="${animal}" aria-pressed="${animal === mine.animal}" title="${esc(tr(ANIMALS[animal].name))}"><img src="${animalThumb(animal)}" alt="${esc(tr(ANIMALS[animal].name))}" draggable="false"></button>`).join('')}
        </div>
        <button type="button" class="gstep-btn" data-car-dir="1" aria-label="${tr('Sau')}">${icon('arrow-right', 16)}</button>
      </div>
      <div class="bb-lineup-actions">
        <button type="button" class="bb-lineup-skin" data-skin-dir="-1">${icon('arrow-left', 14)}${tr('Đổi skin')}</button>
        <button type="button" class="bb-lineup-pick ${mine.ready ? 'is-picked' : 'primary'}" data-lineup-pick>
          ${icon('check', 16)} ${mine.ready ? `${tr('Đã chọn')} (${lineupReadyCnt}/${humans.length})` : `${tr('Chọn thú')} (${lineupReadyCnt}/${humans.length})`}
        </button>
        <button type="button" class="bb-lineup-skin" data-skin-dir="1">${tr('Đổi skin')}${icon('arrow-right', 14)}</button>
      </div>`;
    const strip = dock.querySelector<HTMLElement>('#lineupAnimals')!;
    strip.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); strip.scrollLeft += e.deltaY; }
    }, { passive: false });
    let dragX = 0, dragScroll = 0, dragging = false, moved = false;
    strip.addEventListener('pointerdown', (e) => { dragging = true; moved = false; dragX = e.clientX; dragScroll = strip.scrollLeft; });
    strip.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragX;
      if (Math.abs(dx) > 5) moved = true;
      if (moved) strip.scrollLeft = dragScroll - dx;
    });
    const endDrag = () => { dragging = false; };
    strip.addEventListener('pointerup', endDrag);
    strip.addEventListener('pointercancel', endDrag);
    strip.addEventListener('pointerleave', endDrag);
    dock.querySelectorAll<HTMLButtonElement>('[data-car-dir]').forEach(btn => {
      btn.onclick = () => strip.scrollBy({ left: Number(btn.dataset.carDir) * 260, behavior: 'smooth' });
    });
    dock.querySelectorAll<HTMLButtonElement>('[data-lineup-animal]').forEach(button => {
      button.onclick = () => {
        if (moved) { moved = false; return; }
        const animal = button.dataset.lineupAnimal as keyof typeof ANIMALS;
        if (isAnimalUnlocked(animal)) host.send({ t: 'pickAnimal', animal });
      };
    });
    dock.querySelectorAll<HTMLButtonElement>('[data-skin-dir]').forEach(button => {
      button.onclick = () => cycleLobbySkin(Number(button.dataset.skinDir));
    });
    dock.querySelector<HTMLButtonElement>('[data-lineup-pick]')!.onclick = () => {
      host.send({ t: 'ready', on: !mine.ready });
    };
    dock.querySelectorAll<HTMLImageElement>('img').forEach(img => { img.onerror = () => { img.onerror = null; img.src = '/icon.svg'; }; });
    strip.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }
  if (isHost && MAP_IDS.includes(m.map) && draft.map !== m.map) { draft.map = m.map; saveDraft(); }
  const ffa = m.room.teamFormat === 'ffa';
  const capacities = m.room.teamFormat && matchTeamCapacities(m.room.teamFormat);
  const teamIds = Array.from({ length: ffa ? 8 : capacities?.length ?? MODES[m.mode].teamCount }, (_, i) => i);
  $("lobbyCode").textContent = m.code;
  const roomOwner = m.players.find((player) => player.id === m.host);
  const defaultRoomName = roomOwner ? `Phòng của ${roomOwner.name}`.slice(0, 24) : undefined;
  const roomLabel = roomOwner && m.room.name === defaultRoomName
    ? `${tr("Phòng của")} ${roomOwner.name}`
    : m.room.name;
  $("lobbyName").textContent = roomLabel;
  $("lobbyName").title = roomLabel;
  $("lobbyLock").innerHTML = m.locked ? icon("lock", 16) : "";

  $("teams4").innerHTML = teamIds.map((t) => {
    const size = ffa ? 1 : capacities?.[t] ?? MODES[m.mode].teamSize;
    const ps = ffa ? m.players.slice(t,t+1) : m.players.filter((p) => p.team === t);
    const slots = Array.from({ length: size }, (_, i) => ps[i]);
    return `<div class="tc t${t%4}"><div class="team-heading">${icon("flag", 14)}<b>${ffa ? 'FFA '+(t+1) : TEAM_NAMES[t]}</b><span>${ps.length}/${size}</span></div>${slots.map((p) => p ? `<div class="slot">
        <img class="av" src="${p.avatar || animalThumb(p.animal, t)}" alt="" /><div class="nm"><b><span data-no-i18n title="${esc(p.name)}" style="${p.frame ? frameCss(p.frame) : ""}">${esc(p.name)}</span>${m.host === p.id ? icon("crown", 13) : ""}</b><small>${esc(ANIMALS[p.animal].name)}</small></div>
        <span class="rd">${p.ready && m.host !== p.id ? icon("check", 18) : ""}</span>
        ${isHost && p.id !== me ? `<div class="hctl"><button data-kick="${p.id}" title="${tr("Kick")}">${icon("x", 14)}</button>${(ffa?[]:teamIds.filter((x) => x !== t)).map((x) => `<button class="tdot t${x}" aria-label="${TEAM_NAMES[x]}" data-mv="${p.id}" data-team="${x}"></button>`).join("")}</div>` : ""}</div>`
      : `<div class="slot empty">${m.room.bots ? icon("bot", 22) : ""}</div>`).join("")}</div>`;
  }).join("");

  const durLbl = DURS.find(([v]) => v === (m.room.durationSec ?? 600))?.[1] ?? "10 phút";
  const side = $("lobbySide");
  side.innerHTML = `
    <div class="lobby-panel">
      <div class="lobby-meta-row">
        ${m.room.gameMode ? `<span class="pill ok">${icon("trophy", 13)} ${tr(modeNames[m.room.gameMode])}</span>` : ""}
        <span class="pill ok">${icon("users", 13)} ${tr(teamFormatLabel(m.room.teamFormat ?? m.mode))}</span>
        ${(!m.room.gameMode || m.room.gameMode === "classic") ? `<span class="pill">${icon("clock", 13)} ${tr(durLbl)}</span>` : ""}
        <span class="pill">${icon(m.room.visibility === "public" ? "globe" : "lock", 13)} ${m.room.visibility === "public" ? tr("Công khai") : tr("Riêng tư")}</span>
        ${m.room.bots ? `<span class="pill">${icon("bot", 13)} ${tr("Bot")}</span>` : ""}
        ${m.room.night ? `<span class="pill">${icon("star", 13)} ${tr("Đêm")}</span>` : ""}
      </div>
    </div>

    ${isHost ? `<button type="button" id="lbRoomCfg" class="lobby-full-btn">${icon("gear", 16)}${tr("Cài đặt phòng & Donate")}</button><button type="button" id="lbStudio" class="lobby-full-btn">${icon("star", 16)}${tr("Studio streamer")}</button>` : ""}`;

  const s = (t: C2S) => host.send(t);
  const body = $("lobbyBody");
  body.querySelectorAll<HTMLElement>("[data-kick]").forEach((b) => b.addEventListener("click", () => s({ t: "kick", playerId: b.dataset.kick! })));
  body.querySelectorAll<HTMLElement>("[data-mv]").forEach((b) => b.addEventListener("click", () => s({ t: "setTeam", playerId: b.dataset.mv!, team: Number(b.dataset.team) })));
  side.querySelector("#lbRoomCfg")?.addEventListener("click", () => openRoomSettingsModal(m));
  side.querySelector("#lbStudio")?.addEventListener("click", () => document.getElementById("creator-open")?.click());

  const startBtn = $("btnStart") as HTMLButtonElement;
  const others = humans.filter((p) => p.id !== m.host);
  const readyCnt = others.filter((p) => p.ready).length;
  const allReady = others.length === 0 || readyCnt === others.length;
  const hasSeats = !capacities || m.room.bots || humans.length === capacities.reduce((total, seats) => total + seats, 0);
  startBtn.classList.toggle("hidden", !isHost || inLineup);
  startBtn.disabled = !allReady || !hasSeats;
  startBtn.textContent = allReady ? tr("Bắt đầu") : `${tr("Chờ sẵn sàng")} (${readyCnt}/${others.length})`;
  startBtn.title = !hasSeats ? tr("Chưa đủ người hoặc đội để bắt đầu") : allReady ? "" : tr("Tất cả người chơi trong phòng phải bấm Sẵn sàng");
  $("btnReady").classList.toggle("hidden", isHost || inLineup);
  $("btnReady").textContent = mine?.ready ? tr("Huỷ sẵn sàng") : tr("Sẵn sàng");
  $("btnReady").classList.toggle("on", !!mine?.ready);
}

export function setLobbyData(m: Lobby) {
  lobby = m;
  renderLobby();
}

export function renderMapVote(m: Extract<S2C, { t: "mapVote" }>, activeScreen: string, enterMapVote: () => void) {
  const host = uiHost();
  if (!m.auto && m.options.length > 0) {
    if (activeScreen !== "mapVoteScr") {
      myMapPick = null;
      mvTotal = Math.max(1, m.endsAt);
      $("mvStatus").textContent = tr("Chọn bản đồ bạn muốn chơi — đủ phiếu sẽ vào trận ngay, hết 40s chọn bản đồ nhiều phiếu nhất.");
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
        <div class="mv-thumb"><img src="${mapThumb(id, modeNow)}" alt="" draggable="false" />${cnt > 0 ? `<span class="mv-tally">${icon("check", 13)} ${tr(`${cnt} phiếu`)}</span>` : ""}</div>
        <b>${esc(tr(MAPS[id].name))}</b>
        <small>${esc(tr(MAPS[id].tag))}</small>
      </button>`;
    }).join("");
    grid.querySelectorAll<HTMLElement>("[data-mv]").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.mv as MapId;
        myMapPick = id;
        host.send({ t: "voteMap", map: id });
        $("mvStatus").textContent = tr('Đã chọn {map} — đủ người vote sẽ vào trận ngay!').replace('{map}',tr(MAPS[id].name));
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

  if (!m.auto) return;
  const box = $("mapVote");
  box.classList.remove("hidden");
  const end = performance.now() + m.endsAt * 1000;
  clearInterval(voteTimer);
  const paint = () => {
    const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
    box.innerHTML = `<h3>${tr("Trận kế tiếp")} <b>${left}s</b></h3>`;
  };
  paint();
  voteTimer = setInterval(paint, 500);
}

export function endVote() { clearInterval(voteTimer); myMapPick = null; }
export function nextMatchSoon() { $("mapVote").innerHTML = `<h3>…</h3>`; clearInterval(voteTimer); }
