import { tr } from "../../i18n/i18n";
import { ANIMALS, SKINS, frameCss, MAP_IDS, MAPS, MODES, matchTeamCapacities, TEAM_NAMES, type C2S, type MapId, type S2C } from "@bb/shared";
import { modeNames, teamFormatLabel } from '../mode-options';
import { menuMusic } from "../../engine/audio";
import { animalThumb, mapThumb } from "../../engine/thumbs";
import { $, draft, DURS, esc, saveDraft, uiHost, type Lobby } from "../dom";
import { icon } from "../icons";
import { openRoomSettingsModal } from "../components/Modal";
import {isAnimalUnlocked} from '../../state/progression';
import '../../styles/lineup.css';

let lobby: Lobby | null = null;
let voteTimer: ReturnType<typeof setInterval> | undefined;
let myMapPick: MapId | null = null;
const MAP_VOTE_SECONDS = 40;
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
  if(target?.isContentEditable||target?.closest('input,textarea,select,dialog,[role="dialog"]')||document.querySelector('dialog[open]'))return;
  const me=lobby.players.find(player=>player.id===uiHost().myId());if(!me)return;
  const warm = !!lobby.room.lineupEndsAt;
  const prev = warm ? 'ArrowLeft' : 'KeyA', next = warm ? 'ArrowRight' : 'KeyD';
  if(event.code===prev||event.code===next){
    const animals=(Object.keys(ANIMALS) as (keyof typeof ANIMALS)[]).filter(isAnimalUnlocked);
    const index=animals.indexOf(me.animal),delta=event.code===prev?-1:1;
    const animal=animals[(index+delta+animals.length)%animals.length];if(animal){event.preventDefault();uiHost().send({t:'pickAnimal',animal});}
  }else if(warm ? event.code==='KeyZ'||event.code==='KeyX' : event.code==='KeyW'||event.code==='KeyS'){
    event.preventDefault();cycleLobbySkin(event.code===(warm?'KeyZ':'KeyW')?-1:1);
  }else if(event.code==='Space'&&!warm&&lobby.host!==me.id&&!(event.target as HTMLElement)?.closest('button,a')){event.preventDefault();uiHost().send({t:'ready',on:!me.ready});}
});

export const getLobby = () => lobby;
export function clearLobbyState() {
  stopLineupTimer();
  lobby = null;
  document.getElementById("crowdChip")?.classList.add("hidden");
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

  const dock = $('lineupDock');
  dock.hidden = !inLineup || !mine;
  $('warmTouch').hidden = !mine;
  if (m.room.lineupEndsAt) {
    const deadline = m.room.lineupEndsAt, element = $('lineupCountdown').querySelector('b')!;
    const update = () => { element.textContent = String(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))); };
    update();
    lineupTimer = setInterval(update, 200);
    const cap = (m.room.teamFormat && matchTeamCapacities(m.room.teamFormat))?.reduce((a,b)=>a+b,0)
      ?? MODES[m.mode].teamCount * MODES[m.mode].teamSize;
    $('lineupCount').innerHTML = `${humans.length}/${cap} ${tr('Người chơi')}<span> · ${tr('Đang khởi động')}</span>`;
  }
  if (inLineup && mine) {
    const scroll = dock.querySelector('#lineupAnimals')?.scrollLeft ?? 0;
    const last = dock.querySelector<HTMLElement>('[aria-pressed=true]')?.dataset.lineupAnimal;
    const occupied = new Set(m.players.filter(p=>p.id!==me).map(p=>p.animal));
    const animals = Object.keys(ANIMALS) as (keyof typeof ANIMALS)[];
    dock.innerHTML = `
      <div class="bb-lineup-bar">
        <button type="button" data-car-dir="-1" aria-label="${tr('Trước')}">${icon('arrow-left', 16)}</button>
        <div id="lineupAnimals">
          ${animals.map(animal => `<button type="button" data-lineup-animal="${animal}" aria-pressed="${animal === mine.animal}"
              class="${occupied.has(animal)?'taken':''}" ${isAnimalUnlocked(animal)?'':'disabled'}
              title="${esc(tr(ANIMALS[animal].name))}"><img src="${animalThumb(animal)}" alt="${esc(tr(ANIMALS[animal].name))}" draggable="false">${isAnimalUnlocked(animal)?'':icon('lock',11)}</button>`).join('')}
        </div>
        <button type="button" data-car-dir="1" aria-label="${tr('Sau')}">${icon('arrow-right', 16)}</button>
      </div>
      <div class="bb-lineup-actions">
        <div class="warm-help"><kbd>←</kbd><kbd>→</kbd> ${tr('Đổi thú')} <small>${tr('WASD Chạy · Space Nhảy · Click Đấm · E Nhặt')}</small></div>
        <button type="button" class="bb-lineup-pick ${mine.ready?'is-picked':''}" data-lineup-pick aria-pressed="${mine.ready}">
          ${mine.ready?icon('check',16):''} ${mine.ready?tr('Đã chọn'):tr('Sẵn sàng')} · ${lineupReadyCnt}/${humans.length}
        </button>
        <div class="warm-skin">
          <button type="button" data-skin-dir="-1" aria-label="${tr('Trước')}">Z</button>
          <button type="button" data-skin-dir="1" aria-label="${tr('Sau')}">X</button>
          <span>${tr('Đổi skin')}</span><small>${esc(tr(mine.skin ? SKINS[mine.skin].name : 'Mặc định'))}</small>
        </div>
      </div>`;
    const strip = dock.querySelector<HTMLElement>('#lineupAnimals')!;
    strip.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); strip.scrollLeft += e.deltaY; }
    }, { passive: false });
    let dragX = 0, dragScroll = 0, dragging = false, moved = false;
    strip.addEventListener('pointerdown', (e) => { dragging = e.pointerType !== 'touch'; moved = false; dragX = e.clientX; dragScroll = strip.scrollLeft; });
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
    strip.scrollLeft = scroll;
    if (last !== mine.animal) strip.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ inline:'nearest', block:'nearest' });
  }
  if (isHost && MAP_IDS.includes(m.map) && draft.map !== m.map) { draft.map = m.map; saveDraft(); }
  const ffa = m.room.teamFormat === 'ffa';
  const capacities = m.room.teamFormat && matchTeamCapacities(m.room.teamFormat);
  const teamIds = Array.from({ length: ffa ? 8 : capacities?.length ?? MODES[m.mode].teamCount }, (_, i) => i);
  const crowd = document.getElementById("crowdChip");
  if (crowd) {
    crowd.classList.toggle("hidden", !m.spectators);
    crowd.querySelector("[data-n]")!.textContent = String(m.spectators);
  }
  $("lobbyCode").textContent = m.code;
  $("lobbyName").textContent = inLineup && m.room.gameMode ? [m.room.name,tr(modeNames[m.room.gameMode])].filter(Boolean).join(' · ') : m.room.name;
  $("lobbyName").title = m.room.name;
  $("lobbyLock").innerHTML = m.locked ? icon("lock", 16) : "";

  $("teams4").dataset.teams = String(teamIds.length);
  $("lobbyBody").classList.toggle("guest", !isHost);
  $("teams4").innerHTML = teamIds.map((t) => {
    const size = ffa ? 1 : capacities?.[t] ?? MODES[m.mode].teamSize;
    const ps = ffa ? m.players.slice(t,t+1) : m.players.filter((p) => p.team === t);
    const slots = Array.from({ length: size }, (_, i) => ps[i]);
    return `<div class="tc t${t%4}"><div class="team-heading">${icon("flag", 14)}<b>${ffa ? 'FFA '+(t+1) : tr(TEAM_NAMES[t])}</b><span>${ps.length}/${size}</span></div>${slots.map((p) => p ? `<div class="slot">
        <img class="av" src="${esc(p.avatar || animalThumb(p.animal, t % 4))}" alt="" /><div class="nm"><b><span data-no-i18n title="${esc(p.name)}" style="${p.frame ? frameCss(p.frame) : ""}">${esc(p.name)}</span>${m.host === p.id ? icon("crown", 13) : ""}</b><small>${esc(tr(ANIMALS[p.animal].name))}</small></div>
        <span class="rd">${p.ready && m.host !== p.id ? icon("check", 18) : ""}</span>
        ${isHost && p.id !== me ? `<div class="hctl"><button data-kick="${p.id}" title="${tr("Kick")}" aria-label="${tr("Kick")} ${esc(p.name)}">${icon("x", 14)}</button>${(ffa?[]:teamIds.filter((x) => x !== t)).map((x) => `<button class="tdot t${x}" aria-label="${tr(TEAM_NAMES[x])}" data-mv="${p.id}" data-team="${x}"></button>`).join("")}</div>` : ""}</div>`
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

  const owner = m.players.find(p => p.id === m.host);
  $("roomPreview").innerHTML = `<img src="/assets/mode-thumbs/${m.room.gameMode ?? 'classic'}.jpg" alt="" />
    ${isHost ? "" : `<div><b>${tr("Chủ phòng")}: <span data-no-i18n>${esc(owner?.name ?? "")}</span></b>
      <span>${!mine ? tr("Khán giả") : mine.ready ? tr("Sẵn sàng") : tr("Đang chờ sẵn sàng…")}</span></div>`}`;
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
  startBtn.textContent = allReady ? tr("Bắt đầu") : `Chờ sẵn sàng (${readyCnt}/${others.length})`;
  startBtn.title = !hasSeats ? tr("Chưa đủ người hoặc đội để bắt đầu") : allReady ? "" : tr("Tất cả người chơi trong phòng phải bấm Sẵn sàng");
  $("btnReady").classList.toggle("hidden", !mine || isHost || inLineup);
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
      $("mvStatus").textContent = tr("Bình chọn bản đồ yêu thích — trận đấu bắt đầu ngay khi mọi người bầu xong hoặc hết giờ.");
      enterMapVote();
      host.setShowcase(true);
      menuMusic(true);
    }
    const grid = $("mvGrid");
    const modeNow = lobby?.mode ?? draft.mode;
    const humans = lobby?.players.filter(p => !p.bot) ?? [];
    const canVote = humans.some(p => p.id === host.myId());
    const votes = Object.values(m.tally).reduce((sum, count) => sum + count, 0);
    $("mvCount").textContent = `${votes}/${humans.length} ${tr("đã bầu")}`;
    grid.innerHTML = m.options.map((id) => {
      const cnt = m.tally[id] ?? 0;
      const sel = myMapPick === id;
      return `<button type="button" class="card3d mv-card ${sel ? "sel" : ""}" data-mv="${id}" aria-pressed="${sel}" ${canVote ? "" : "disabled"}>
        <div class="mv-thumb"><img src="${mapThumb(id, modeNow)}" alt="" draggable="false" />${cnt > 0 ? `<span class="mv-tally">${sel ? icon("check", 13) : ""} ${cnt} ${tr("phiếu")}</span>` : ""}</div>
        <b>${esc(tr(MAPS[id].name))}</b>
        <small title="${esc(tr(MAPS[id].tag))}">${esc(tr(MAPS[id].tag))}</small>
      </button>`;
    }).join("");
    grid.querySelectorAll<HTMLElement>("[data-mv]").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.mv as MapId;
        myMapPick = id;
        host.send({ t: "voteMap", map: id });
        $("mvStatus").textContent = tr('Đã chọn {map} — đủ người vote sẽ vào trận ngay!').replace('{map}',tr(MAPS[id].name));
        grid.querySelectorAll<HTMLElement>("[data-mv]").forEach(x => {
          x.classList.toggle("sel", x.dataset.mv === id);
          x.setAttribute("aria-pressed", String(x.dataset.mv === id));
        });
      }),
    );
    const end = performance.now() + m.endsAt * 1000;
    clearInterval(voteTimer);
    const paintClock = () => {
      const remMs = Math.max(0, end - performance.now());
      const left = Math.ceil(remMs / 1000);
      $("mvClock").textContent = `${left}s`;
      $("mvClock").classList.toggle("urgent", left <= 10);
      $("mvBarFill").style.width = `${Math.max(0, Math.min(100, (remMs / (MAP_VOTE_SECONDS * 1000)) * 100))}%`;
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
