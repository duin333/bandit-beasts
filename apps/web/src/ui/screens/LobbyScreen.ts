import { tr } from "../../i18n/i18n";
import { ANIMALS, GAME_MODES, frameCss, isCustomMapId, MAP_IDS, MAPS, MODES, TEAM_NAMES, type GameModeId, type C2S, type MapId, type ModeId, type S2C } from "@bb/shared";
import { modeMaps, modeFormats,modeNames } from '../mode-options';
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
let mvTotal = 60;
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
  }else if(event.code==='Space'&&lobby.host!==me.id&&!(event.target as HTMLElement)?.closest('button,a')){event.preventDefault();uiHost().send({t:'ready',on:!me.ready});}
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
  $('lobby').classList.toggle('bb-lineup-active',!!m.room.lineupEndsAt);
  let countdown=document.getElementById('lineupCountdown');
  if(!countdown){countdown=document.createElement('div');countdown.id='lineupCountdown';$('lobby').append(countdown);}
  countdown.hidden=!m.room.lineupEndsAt;
  if(m.room.lineupEndsAt){
    const deadline=m.room.lineupEndsAt,element=countdown;
    const update=()=>{element.textContent=String(Math.max(0,Math.ceil((deadline-Date.now())/1000)));};
    update();lineupTimer=setInterval(update,200);
  }
  const mine = m.players.find((p) => p.id === me);
  let carousel=document.getElementById('lineupAnimals');
  if(!carousel){carousel=document.createElement('div');carousel.id='lineupAnimals';$('lobby').append(carousel);}
  carousel.hidden=!m.room.lineupEndsAt||!mine;
  if(m.room.lineupEndsAt&&mine){
    carousel.innerHTML=(Object.keys(ANIMALS) as (keyof typeof ANIMALS)[]).filter(isAnimalUnlocked).map(animal=>`<button type="button" data-lineup-animal="${animal}" aria-pressed="${animal===mine.animal}" title="${esc(tr(ANIMALS[animal].name))}"><img src="${animalThumb(animal)}" alt="${esc(tr(ANIMALS[animal].name))}"></button>`).join('');
    carousel.querySelectorAll<HTMLButtonElement>('[data-lineup-animal]').forEach(button=>button.onclick=()=>{const animal=button.dataset.lineupAnimal as keyof typeof ANIMALS;if(isAnimalUnlocked(animal))host.send({t:'pickAnimal',animal});});
    for(const delta of [-1,1]){
      const button=document.createElement('button');button.type='button';button.className='bb-lineup-skin bb-tip';
      button.title=tr('Đổi skin');button.setAttribute('aria-label',tr('Đổi skin')+' '+(delta<0?'←':'→'));
      button.textContent=(delta<0?'← ':'')+tr('Đổi skin')+(delta>0?' →':'');
      button.onclick=()=>cycleLobbySkin(delta);carousel.append(button);
    }
    carousel.querySelectorAll<HTMLImageElement>('img').forEach(img=>img.onerror=()=>{img.onerror=null;img.src='/icon.svg';});
  }
  if (isHost && MAP_IDS.includes(m.map) && draft.map !== m.map) { draft.map = m.map; saveDraft(); }
  const ffa = m.room.teamFormat === 'ffa';
  const size = ffa ? 1 : MODES[m.mode].teamSize;
  const teamIds = Array.from({ length: ffa ? 8 : MODES[m.mode].teamCount }, (_, i) => i);
  $("lobbyCode").textContent = m.code;
  $("lobbyName").textContent = m.room.name;
  $("lobbyName").title = m.room.name;
  $("lobbyLock").innerHTML = m.locked ? icon("lock", 16) : "";

  $("teams4").innerHTML = teamIds.map((t) => {
    const ps = ffa ? m.players.slice(t,t+1) : m.players.filter((p) => p.team === t);
    const slots = Array.from({ length: size }, (_, i) => ps[i]);
    return `<div class="tc t${t%4}"><div class="team-heading">${icon("flag", 14)}<b>${ffa ? 'FFA '+(t+1) : TEAM_NAMES[t]}</b><span>${ps.length}/${size}</span></div>${slots.map((p) => p ? `<div class="slot">
        <img class="av" src="${p.avatar || animalThumb(p.animal, t)}" alt="" /><div class="nm"><b><span data-no-i18n title="${esc(p.name)}" style="${p.frame ? frameCss(p.frame) : ""}">${esc(p.name)}</span>${m.host === p.id ? icon("crown", 13) : ""}</b><small>${esc(ANIMALS[p.animal].name)}</small></div>
        <span class="rd">${p.ready && m.host !== p.id ? icon("check", 18) : ""}</span>
        ${isHost && p.id !== me ? `<div class="hctl"><button data-kick="${p.id}" title="${tr("Kick")}">${icon("x", 14)}</button>${(ffa?[]:teamIds.filter((x) => x !== t)).map((x) => `<button class="tdot t${x}" aria-label="${TEAM_NAMES[x]}" data-mv="${p.id}" data-team="${x}"></button>`).join("")}</div>` : ""}</div>`
      : `<div class="slot empty">${m.room.bots ? icon("bot", 22) : ""}</div>`).join("")}</div>`;
  }).join("");

  const durLbl = DURS.find(([v]) => v === (m.room.durationSec ?? 600))?.[1] ?? "10 phút";
  const myAnimal = mine?.animal ?? draft.animal;
  const myDef = ANIMALS[myAnimal];

  const side = $("lobbySide");
  side.innerHTML = `
    <div class="lobby-panel">
      <div class="lobby-meta-row">
        <span class="pill ok">${icon("users", 13)} ${ffa ? '8 FFA' : m.mode === "squad" ? "4v4" : "Duo 4×2"}</span>
        <span class="pill">${icon("clock", 13)} ${durLbl}</span>
        <span class="pill">${icon(m.room.visibility === "public" ? "globe" : "lock", 13)} ${m.room.visibility === "public" ? "Public" : "Private"}</span>
        ${m.room.bots ? `<span class="pill">${icon("bot", 13)} ${tr("Bot")}</span>` : ""}
        ${m.room.night ? `<span class="pill">${icon("star", 13)} ${tr("Đêm")}</span>` : ""}
      </div>

      ${isHost ? `<div class="seg wide2" data-seg="mode">${(["squad", "duo"] as ModeId[]).map((x) => `<button type="button" data-mode="${x}" class="${m.mode === x ? "on" : ""}">${x === "squad" ? "4v4" : "Duo 4×2"}</button>`).join("")}</div>` : ""}

      ${m.mode === "duo" ? (isHost
        ? `<label class="partybox ${m.room.party ? "on" : ""}"><input type="checkbox" data-party ${m.room.party ? "checked" : ""} /><span><b>${tr("Chế độ Đại tiệc")}</b><small>${tr("3 hiệp loại dần đội thấp điểm nhất.")}</small></span></label>`
        : m.room.party ? `<div class="partybox on"><span><b>${tr("Chế độ Đại tiệc")}</b><small>${tr("3 hiệp loại dần đội thấp điểm nhất.")}</small></span></div>` : "") : ""}

      <div class="lobby-map-strip">
        ${icon("map", 15)}
        <span>${isCustomMapId(m.map) ? esc(MAPS[m.map]?.name ?? "Bản đồ tự tạo") : "Bản đồ sẽ được bình chọn khi vào trận"}</span>
      </div>
    </div>

    <div class="lobby-my-beast">
      <img src="${animalThumb(myAnimal, mine?.team ?? 0)}" alt="" />
      <div><small>${tr("Thú của bạn")}</small><b>${esc(myDef.name)}</b> <span class="small">· ${esc(myDef.role)}</span></div>
      <button type="button" id="lbPickBeast">${icon("skin", 16)}${tr("Đổi Thú")}</button>
    </div>

    ${isHost ? `<button type="button" id="lbRoomCfg" class="lobby-full-btn">${icon("gear", 16)}${tr("Cài đặt phòng & Donate")}</button><button type="button" id="lbStudio" class="lobby-full-btn">${icon("star", 16)}${tr("Studio streamer")}</button>` : ""}`;

  const s = (t: C2S) => host.send(t);
  if (m.room.gameMode) {
    const mode = m.room.gameMode, locked = !isHost || !!m.room.lineupEndsAt;
    const controls = document.createElement('div'); controls.className = 'lobby-panel bb-mode-wizard';
    controls.innerHTML = `<b>${tr('Chọn chế độ')}</b><div class="bb-lobby-modes" role="group" aria-label="${tr('Chọn chế độ')}">${(Object.keys(GAME_MODES) as GameModeId[]).map(id=>`<button type="button" data-lobby-mode="${id}" aria-pressed="${id===mode}" ${locked||!modeMaps(id).length?'disabled':''}>${tr(modeNames[id])}</button>`).join('')}</div><div class="bb-format-row">${modeFormats(mode).map(format=>`<button type="button" data-lobby-format="${format}" aria-pressed="${format===m.room.teamFormat}" ${locked?'disabled':''}>${format==='squad'?'4v4':format==='duo'?'4×2':'8 FFA'}</button>`).join('')}</div><b>${tr('Chọn bản đồ')} · ${m.room.mapPool?.length??0}</b>${modeMaps(mode).map(id=>`<label class="chk"><input type="checkbox" data-lobby-map="${id}" ${(m.room.mapPool??[]).includes(id)?'checked':''} ${locked?'disabled':''}>${esc(tr(MAPS[id].name))}</label>`).join('')}`;
    side.prepend(controls);
    controls.querySelectorAll<HTMLButtonElement>('[data-lobby-mode]').forEach(button=>button.onclick=()=>{
      const gameMode=button.dataset.lobbyMode as GameModeId;
      s({t:'setRoom',patch:{gameMode,teamFormat:GAME_MODES[gameMode].defaultFormat,mapPool:modeMaps(gameMode)}});
    });
    controls.querySelectorAll<HTMLButtonElement>('[data-lobby-format]').forEach(button=>button.onclick=()=>{
      const format=modeFormats(mode).find(format=>format===button.dataset.lobbyFormat)!;
      s({t:'setRoom',patch:{teamFormat:format}});
    });
    controls.querySelectorAll<HTMLInputElement>('[data-lobby-map]').forEach(input=>input.onchange=()=>{
      const pool=Array.from(controls.querySelectorAll<HTMLInputElement>('[data-lobby-map]:checked')).map(input=>modeMaps(mode).find(id=>id===input.dataset.lobbyMap)!);
      if(!pool.length){input.checked=true;host.toast(tr('Chọn ít nhất một bản đồ.'),'warn');return;}
      s({t:'setRoom',patch:{mapPool:pool}});
    });
    side.querySelector('[data-seg="mode"]')?.remove();
    side.querySelector('[data-party]')?.closest('.partybox')?.remove();
  }
  const body = $("lobbyBody");
  body.querySelectorAll<HTMLElement>("[data-kick]").forEach((b) => b.addEventListener("click", () => s({ t: "kick", playerId: b.dataset.kick! })));
  body.querySelectorAll<HTMLElement>("[data-mv]").forEach((b) => b.addEventListener("click", () => s({ t: "setTeam", playerId: b.dataset.mv!, team: Number(b.dataset.team) })));
  side.querySelectorAll<HTMLElement>("[data-mode]").forEach((b) => b.addEventListener("click", () => s({ t: "setRoom", patch: { mode: b.dataset.mode as ModeId } })));
  side.querySelector<HTMLInputElement>("[data-party]")?.addEventListener("change", (e) => s({ t: "setRoom", patch: { party: (e.target as HTMLInputElement).checked } }));
  side.querySelector("#lbPickBeast")?.addEventListener("click", () => openBeastPicker(myAnimal, (id) => { draft.animal = id; saveDraft(); s({ t: "pickAnimal", animal: id }); }));
  side.querySelector("#lbRoomCfg")?.addEventListener("click", () => openRoomSettingsModal(m));
  side.querySelector("#lbStudio")?.addEventListener("click", () => document.getElementById("creator-open")?.click());

  const startBtn = $("btnStart") as HTMLButtonElement;
  const others = m.players.filter((p) => !p.bot && p.id !== m.host);
  const readyCnt = others.filter((p) => p.ready).length;
  const allReady = others.length === 0 || readyCnt === others.length;
  startBtn.classList.toggle("hidden", !isHost);
  startBtn.disabled = !allReady;
  startBtn.textContent = allReady ? tr("Bắt đầu") : `Chờ sẵn sàng (${readyCnt}/${others.length})`;
  startBtn.title = allReady ? "" : tr("Tất cả người chơi trong phòng phải bấm Sẵn sàng");
  $("btnReady").classList.toggle("hidden", isHost);
  $("btnReady").textContent = mine?.ready ? tr("Huỷ sẵn sàng") : tr("Sẵn sàng");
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
