import {TEAM_COLORS,TEAM_NAMES,type Snapshot} from '@bb/shared';
import {tr} from '../../i18n/i18n';
import {esc} from '../dom';
import '../../styles/mode-hud.css';
const mechanicNames={tide_submerge:'Nước đang dâng',wind_gust:'Gió giật',break_floor:'Sàn sắp vỡ',ice_cycle:'Sàn đóng băng',floating_boats:'Ghe đang dịch chuyển',score_ball:'Mục tiêu ghi điểm',escape_gate:'Cổng thoát'} as const;
const mutatorNames={low_gravity:'Trọng lực thấp',big_head:'Đầu lớn',weapon_rain:'Mưa vũ khí',slippery_floor:'Sàn trơn',turbo_speed:'Tăng tốc',double_knockback:'Đẩy lùi gấp đôi'} as const;
const mutatorDetails={low_gravity:'Trọng lực còn 55%, nhảy và rơi chậm hơn',big_head:'Kích thước nhân vật tăng 20%',weapon_rain:'Vũ khí rơi thêm trong vòng này',slippery_floor:'Sàn giảm bám khi đổi hướng và dừng',turbo_speed:'Tốc độ di chuyển tăng 30%',double_knockback:'Lực đẩy lùi tăng gấp đôi'} as const;
export function modeScoreMarkup(snapshot:Snapshot){
  const mode=snapshot.modeState;if(!mode)return '';
  return mode.scores.map((score,index)=>{
    const slot=mode.slots?.find(slot=>slot.group===index),player=slot?snapshot.players.find(player=>player.id===slot.id):undefined;
    const label=mode.scores.length>4?(player?.name??slot?.id??String(index+1)):tr(TEAM_NAMES[index%TEAM_NAMES.length]);
    const value=mode.mode==='last_stand'?'★'.repeat(Math.max(0,Math.min(3,score)))+'☆'.repeat(Math.max(0,3-Math.min(3,score))):String(score)+(mode.mode==='team_score'?' / '+mode.target:'');
    return `<div class="score ${mode.eliminatedTeams.includes(index)?'bb-eliminated':''}" style="--c:${TEAM_COLORS[index%TEAM_COLORS.length]};background:var(--c)"><b>${esc(label)}</b><span class="n">${esc(value)}</span></div>`;
  }).join('');
}
export function renderModeStatus(snapshot:Snapshot){
  const hud=document.getElementById('hud');if(!hud)return;
  let node=document.getElementById('modeStatus');
  if(!node){node=document.createElement('div');node.id='modeStatus';hud.append(node);}
  const mode=snapshot.modeState;node.hidden=!mode;if(!mode)return;
  const alive=(mode.aliveMask>>>0).toString(2).replaceAll('0','').length;
  const gate=snapshot.mechanics?.find(state=>state.kind==='escape_gate');
  const pills:string[]=[];
  if(mode.maxRounds>1)pills.push(`${tr('Vòng')} ${mode.round}/${mode.maxRounds}`);
  if(mode.mode==='last_stand'){pills.push(`${tr('Còn sống')}: ${alive}`);if(mode.fogLeft!==undefined)pills.push(`${tr('Sương độc')}: ${Math.max(0,Math.ceil(mode.fogLeft))}s`);}
  node.classList.toggle('bb-overtime',mode.phase==='overtime');
  if(mode.phase==='overtime')pills.push(tr('Hiệp phụ')+' · '+Math.max(0,Math.ceil(mode.phaseLeft))+'s');
  if(mode.mode==='heist_rush'){
    const open=mode.extractOpen??(gate?.kind==='escape_gate'&&gate.open);
    pills.push(tr(open?'Cổng thoát đang mở':'Cổng thoát đang đóng')+(gate?' · '+Math.max(0,Math.ceil(gate.phaseLeft))+'s':''));
  }
  const mutators=mode.mode==='chaos_lab'?mode.mutators.map(mutator=>`<span class="bb-tip bb-mutator" tabindex="0" data-tip="${esc(tr(mutatorDetails[mutator]))}">${esc(tr(mutatorNames[mutator]))}</span>`).join(''):'';
  const warnings=snapshot.mechanics?.filter(state=>state.phase==='warning'||(state.kind==='escape_gate'&&state.open&&state.phaseLeft<=2)).map(state=>`<span class="bb-mechanic-alert">${esc(tr(state.kind==='escape_gate'&&state.open?'Cổng sắp đóng':mechanicNames[state.kind]))} · ${Math.max(0,Math.ceil(state.phaseLeft))}s</span>`).join('')??'';
  const markup=pills.map(pill=>`<span>${esc(pill)}</span>`).join('')+mutators+warnings;
  if(node.innerHTML!==markup)node.innerHTML=markup;
}
