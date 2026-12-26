import {paintHazardEdge} from './hazard-edge';
import {TEAM_COLORS,TEAM_NAMES,type Snapshot} from '@bb/shared';
import {tr} from '../../i18n/i18n';
import {esc} from '../dom';
import {resultSlotName} from '../end-result';
import '../../styles/mode-hud.css';
import '../../styles/player-hud.css';
import {icon} from '../icons';
import { playExposureCue } from '../../engine/audio';
const mechanicNames={tide_submerge:'Nước đang dâng',wind_gust:'Gió giật',break_floor:'Sàn sắp vỡ',ice_cycle:'Sàn đóng băng',floating_boats:'Ghe đang dịch chuyển',score_ball:'Mục tiêu ghi điểm',escape_gate:'Cổng thoát'} as const;
const mutatorNames={low_gravity:'Trọng lực thấp',big_head:'Đầu lớn',weapon_rain:'Mưa vũ khí',slippery_floor:'Sàn trơn',turbo_speed:'Tăng tốc',double_knockback:'Đẩy lùi gấp đôi'} as const;
const mutatorDetails={low_gravity:'Trọng lực còn 55%, nhảy và rơi chậm hơn',big_head:'Kích thước nhân vật tăng 20%',weapon_rain:'Vũ khí rơi thêm trong vòng này',slippery_floor:'Sàn giảm bám khi đổi hướng và dừng',turbo_speed:'Tốc độ di chuyển tăng 30%',double_knockback:'Lực đẩy lùi tăng gấp đôi'} as const;
export function modeScoreMarkup(snapshot:Snapshot, freeForAll:boolean, localId?:string){
  const mode=snapshot.modeState;if(!mode)return '';
  const group=freeForAll ? mode.slots?.find(slot=>slot.id===localId)?.group : snapshot.players.find(p=>p.id===localId)?.team;
  return mode.scores.map((score,index)=>{
    const label=freeForAll?resultSlotName(snapshot,index):tr(TEAM_NAMES[index%TEAM_NAMES.length]);
    const value=mode.mode==='last_stand'?'★'.repeat(Math.max(0,Math.min(3,score)))+'☆'.repeat(Math.max(0,3-Math.min(3,score))):String(score)+(mode.mode==='team_score'?' / '+mode.target:'');
    const out=mode.eliminatedTeams.includes(index);
    return `<div class="score ${out?'bb-eliminated':''} ${index===group?'me':''}" style="--c:${TEAM_COLORS[index%TEAM_COLORS.length]}">
      <b><span>${esc(label)}</span>${out?`<small>${tr("LOẠI")}</small>`:index===group?`<small>${tr("BẠN")}</small>`:''}</b>
      <span class="n">${esc(value)}</span></div>`;
  }).join('');
}
export function renderModeStatus(snapshot:Snapshot,localPlayerId?:string,staticFx=false){
  const hud=document.getElementById('hud');if(!hud)return;
  let node=document.getElementById('modeStatus');
  if(!node){node=document.createElement('div');node.id='modeStatus';hud.append(node);}
  let ring=document.getElementById('drownRing');
  if(!ring){ring=document.createElement('div');ring.id='drownRing';ring.hidden=true;hud.append(ring);}
  const me=localPlayerId?snapshot.players.find(p=>p.id===localPlayerId):undefined;
  const boundary = snapshot.mechanics?.find(state => state.kind === 'survival');
  const exposure = me && !me.dead && boundary ? me.exposure ?? 0 : 0;
  let edge = document.getElementById('hazardEdge');
  if (!edge) {
    edge = document.createElement('div');
    edge.id = 'hazardEdge';
    edge.setAttribute('aria-hidden','true');
    hud.prepend(edge);
  }
  edge.hidden = !exposure;
  if (boundary && exposure) {
    if (edge.dataset.hazard !== boundary.hazard) paintHazardEdge(edge, boundary.hazard);
    edge.dataset.hazard = boundary.hazard;
    edge.classList.toggle('static', staticFx);
    edge.style.opacity = String(0.2 + 0.8 * exposure);
    edge.style.setProperty('--clear', (78 - exposure * 38) + '%');
    const stage = Math.floor(exposure * 4);
    if (stage > Number(edge.dataset.stage ?? -1)) playExposureCue(boundary.hazard, exposure);
    edge.dataset.stage = String(stage);
  } else delete edge.dataset.stage;
  const sub=me&&!me.dead&&snapshot.modeState?.mode!=='last_stand'?Math.max(0,Math.min(1,me.submergeRatio??0)):0;
  if(sub>0.01){
    const rem=Math.max(0,(1-sub)*2.5);
    const circ=163.36;
    const off=circ*sub;
    const html=`<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="bb-dr-bg" cx="32" cy="32" r="26"/><circle class="bb-dr-fg" cx="32" cy="32" r="26" stroke-dasharray="${circ}" stroke-dashoffset="${off.toFixed(1)}"/></svg><div class="bb-dr-text"><b>${rem.toFixed(1)}s</b><span>${esc(tr('Sắp ngạt nước!'))}</span></div>`;
    ring.hidden=false;
    ring.classList.toggle('bb-dr-crit',sub>=0.6);
    if(ring.innerHTML!==html)ring.innerHTML=html;
  }else{
    ring.hidden=true;
    if(ring.innerHTML)ring.innerHTML='';
  }
  const mode=snapshot.modeState;node.hidden=!mode;if(!mode)return;
  const alive=(mode.aliveMask>>>0).toString(2).replaceAll('0','').length;
  const gate=snapshot.mechanics?.find(state=>state.kind==='escape_gate');
  const pills:string[]=[];
  if(mode.maxRounds>1)pills.push(`${tr('Vòng')} ${mode.round}/${mode.maxRounds}`);
  if(mode.mode==='last_stand')pills.push(`${tr('Còn sống')}: ${alive}`);
  node.classList.toggle('bb-overtime',mode.phase==='overtime');
  if(mode.phase==='overtime' && mode.mode!=='last_stand')pills.push(tr('Hiệp phụ')+' · '+Math.max(0,Math.ceil(mode.phaseLeft))+'s');
  if(mode.mode==='heist_rush'){
    const open=mode.extractOpen??(gate?.kind==='escape_gate'&&gate.open);
    pills.push(tr(open?'Cổng thoát đang mở':'Cổng thoát đang đóng')+(gate?' · '+Math.max(0,Math.ceil(gate.phaseLeft))+'s':''));
  }
  const mutators=mode.mode==='chaos_lab'?mode.mutators.map(mutator=>`<span class="bb-tip bb-mutator" tabindex="0" data-tip="${esc(tr(mutatorDetails[mutator]))}">${esc(tr(mutatorNames[mutator]))}</span>`).join(''):'';
  const warnings=snapshot.mechanics?.filter(state=>state.kind!=='survival').filter(state=>state.phase==='warning'||((state.kind==='tide_submerge'||state.kind==='wind_gust'||state.kind==='ice_cycle')&&state.phase==='active')||(state.kind==='escape_gate'&&state.open&&state.phaseLeft<=2)).map(state=>{
    const isDanger=state.phase==='active'&&(state.kind==='tide_submerge'||state.kind==='wind_gust'||state.kind==='ice_cycle');
    const label=state.kind==='escape_gate'&&state.open?'Cổng sắp đóng':state.kind==='tide_submerge'&&state.phase==='active'?'Lên vùng cao ngay!':mechanicNames[state.kind];
    const time = mode.mode === 'last_stand' ? '' : ' · ' + Math.max(0,Math.ceil(state.phaseLeft)) + 's';
    return `<span class="bb-mechanic-alert${isDanger?' bb-mechanic-danger':''}">${icon('bolt',13)} ${esc(tr(label))}${time}</span>`;
  }).join('')??'';
  const markup=pills.map(pill=>`<span>${esc(pill)}</span>`).join('')+mutators+warnings;
  if(node.innerHTML!==markup)node.innerHTML=markup;
}
