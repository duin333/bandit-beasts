import { OBJECTIVE, TEAM_COLORS, TEAM_NAMES, type S2C, type Snapshot } from "@bb/shared";
import { PodiumStage, type PodiumEntry } from "../../engine/podium-stage";
import type { GameScene } from "../../engine/scene";
import { tr } from "../../i18n/i18n";
import { $, esc } from "../dom";
import { resultSlotName } from "../end-result";
import "../../styles/podium.css";

type End = Extract<S2C,{t:"end"}>;

export function setupPodium(gs:GameScene) {
  let entries:PodiumEntry[] = [];
  function syncStage() {
    gs.podium?.dispose();
    gs.podium = !$("end").classList.contains("hidden") && entries.length
      ? new PodiumStage(entries, $("endTitle").textContent ?? "") : null;
  }
  document.addEventListener("bb:screens",syncStage);
  const keys = {Space:"jump",Digit1:"cheer",Digit2:"five"} as const;
  window.addEventListener("keydown",e=>{
    if (!gs.podium || e.repeat || e.altKey || e.ctrlKey || e.metaKey || !(e.code in keys)) return;
    if ((e.target as HTMLElement)?.closest?.("input,textarea,[contenteditable],dialog,summary") ||
        (e.code==="Space" && (e.target as HTMLElement)?.closest?.("button"))) return;
    e.preventDefault();
    gs.podium.trigger(keys[e.code as keyof typeof keys]);
  });
  $("podiumActions").querySelectorAll<HTMLButtonElement>("button").forEach(btn=>{
    btn.onclick=()=>gs.podium?.trigger(btn.dataset.pose as Parameters<PodiumStage["trigger"]>[0]);
  });
  return (m:End,s:Snapshot|null,ffa:boolean,localId:string)=>{
    const mode=s?.modeState;
    const players=s?.players??[];
    const rows=m.banks.map((bank,i)=>{
      const team=players.filter(p=>ffa ? mode?.slots?.find(slot=>slot.id===p.id)?.group===i : p.team===i);
      const name=ffa ? resultSlotName(s,i) : tr("Đội")+" "+tr(TEAM_NAMES[i%4]);
      const score=gs.showSellVaults ? m.telemetry?.sold[i]??bank : bank;
      return {team,name,score,bank,win:i===m.winner,color:TEAM_COLORS[i%4],rank:0};
    }).sort((a,b)=>Number(b.win)-Number(a.win)||b.score-a.score);
    rows.forEach((row,i)=>{
      const prev=rows[i-1];
      row.rank=prev && prev.score===row.score && prev.win===row.win ? prev.rank : i+1;
    });
    const rounds=mode && mode.maxRounds>1 ? mode : null;
    const roundText=rounds ? tr("Trận")+" "+rounds.round+"/"+rounds.maxRounds : "";
    $("roundTrack").innerHTML=rounds
      ? `<b>${roundText}</b>`+Array.from({length:rounds.maxRounds},(_,i)=>
          `<i class="${i+1===rounds.round?"current":i<rounds.round?"done":""}">${i+1}</i>`).join("")
      : rows.slice(0,4).map(row=>`<span style="color:${row.color}">${esc(row.name)} ${row.score}</span>`).join(" · ");
    $("endBanks").innerHTML=`<h3>${tr("Bảng xếp hạng")} ${roundText?" · "+roundText:""}</h3>`+
      rows.map(row=>`<div class="standing ${row.win?"won":""}" style="--team:${row.color}">
        <b class="place">#${row.rank}</b><strong>${esc(row.name)}</strong>
        ${row.team.some(p=>p.id===localId)?`<small>${tr("BẠN")}</small>`:""}
        <span data-no-i18n>${ffa?"":row.team.map(p=>esc(p.name)).join(" · ")}</span>
        <b>${row.score}${gs.showSellVaults?` / ${OBJECTIVE.winCount}<sub>${tr("Két")} · ${row.bank}</sub>`:""}</b>
      </div>`).join("");
    // No individual placement is available. Two-team wins put the winners together.
    entries=[];
    if(rows.length===2 && !ffa && rows[0].win) {
      entries=rows[0].team.slice(0,4).map(player=>({player,label:player.name,color:rows[0].color,rank:1}));
    } else {
      for(const row of rows.slice(0,4)) {
        const player=row.team.find(p=>p.id===localId)??row.team[0];
        if(player) entries.push({player,label:row.name+" · "+row.score,color:row.color,rank:m.winner<0?undefined:row.rank});
      }
    }
    if(!entries.length) entries=players.slice(0,4).map(player=>({player,label:player.name,color:TEAM_COLORS[player.team%4]}));
    syncStage();
  };
}
