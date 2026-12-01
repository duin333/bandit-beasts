import { tr } from '../../i18n/i18n';
import '../../styles/mode-wizard.css';
import { GAME_MODES, MAPS, type GameModeId, type TeamFormat } from '@bb/shared';
import { $, draft, esc, saveDraft, uiHost } from '../dom';
import { modeMaps, modeFormats,modeNames as names } from '../mode-options';
import { mapThumb } from '../../engine/thumbs';
import {staticPreview} from '../../engine/preview-manifest';
import { ensureName } from '../components/Modal';
import { go } from '../ui';
const tags: Record<GameModeId,string>={last_stand:'Sống sót',team_score:'Ghi điểm',heist_rush:'Cướp và thoát',chaos_lab:'Luật biến đổi'};
const rules: Record<GameModeId,string>={last_stand:'Sống sót và giành ba sao để thắng.',team_score:'Đưa vật ghi điểm vào mục tiêu của đội.',heist_rush:'Mang chiến lợi phẩm đến cổng thoát để ghi điểm.',chaos_lab:'Sống sót qua các vòng với luật biến đổi.'};
const mechanicBadge={tide_submerge:'Nước đang dâng',wind_gust:'Gió giật',break_floor:'Sàn sắp vỡ',ice_cycle:'Sàn đóng băng',floating_boats:'Ghe di động',score_ball:'Mục tiêu ghi điểm',escape_gate:'Cổng thoát'} as const;
const formatName=(f:TeamFormat)=>f==='squad'?'4v4':f==='duo'?'4×2':'8 FFA';
let step=1;
export const getPlayStep=()=>step;
export function resetPlayStep(){step=1;}
export function prevPlayStep(){if(step>1){step--;renderPlayStep();return true;}return false;}
export function renderPlayStep(){
  const body=$('stepBody'),next=$<HTMLButtonElement>('stepNext');body.classList.add('bb-mode-wizard');
  let actions=next.parentElement!.querySelector<HTMLElement>('.bb-wizard-actions');
  if(!actions){actions=document.createElement('div');actions.className='bb-wizard-actions';next.before(actions);}
  actions.hidden=step===1;
  actions.innerHTML=step===2?`<button type="button" data-cancel>${tr('Hủy')}</button><button type="button" data-find ${draft.mapPool.length?'':'disabled'}>${tr('Tìm phòng')}</button>`:'';
  $('stepHint').hidden=step===2&&draft.mapPool.length>0;
  $('stepDots').innerHTML=[1,2].map(i=>`<i class="${i===step?'on':i<step?'done':''}"></i>`).join('');
  $('stepTitle').textContent=tr(step===1?'Chọn chế độ':'Chọn bản đồ');
  next.textContent=tr(step===1?'Tiếp tục':'Tạo phòng');next.disabled=step===2&&!draft.mapPool.length;
  $('stepHint').textContent=tr(step===1?'Chọn chế độ và đội hình.':draft.mapPool.length?'Chọn bản đồ để tìm hoặc tạo phòng.':'Chọn ít nhất một bản đồ.');
  if(step===1){
    body.innerHTML=`<div class="bb-mode-cards">${(Object.keys(GAME_MODES) as GameModeId[]).map(mode=>`<button type="button" class="card3d bb-mode-card ${mode===draft.gameMode?'sel':''}" data-game-mode="${mode}" aria-pressed="${mode===draft.gameMode}"><img src="${staticPreview('mode',mode)??'/icon.svg'}" alt=""><b>${tr(names[mode])}</b><span class="bb-tip" data-tip="${esc(tr(rules[mode]))}" title="${tr(rules[mode])}">${tr(tags[mode])}</span></button>`).join('')}</div><div class="bb-format-row" role="group" aria-label="${tr('Đội hình')}">${modeFormats(draft.gameMode).map(f=>`<button type="button" data-format="${f}" aria-pressed="${f===draft.teamFormat}" class="${f===draft.teamFormat?'primary':''}">${formatName(f)}</button>`).join('')}</div>`;
    body.querySelectorAll<HTMLImageElement>('img').forEach(img=>img.onerror=()=>{img.onerror=null;img.src='/icon.svg';});
    body.querySelectorAll<HTMLButtonElement>('[data-game-mode]').forEach(b=>b.onclick=()=>{
      const mode=b.dataset.gameMode as GameModeId;
      if(mode!==draft.gameMode){draft.gameMode=mode;draft.teamFormat=GAME_MODES[mode].defaultFormat;draft.mapPool=modeMaps(mode);}saveDraft();renderPlayStep();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-format]').forEach(b=>b.onclick=()=>{draft.teamFormat=b.dataset.format as TeamFormat;saveDraft();renderPlayStep();});return;
  }
  const maps=modeMaps(draft.gameMode);
  body.innerHTML=`<div class="bb-pool-head"><b>${draft.mapPool.length} / ${maps.length}</b><button type="button" data-all>${tr('Tất cả')}</button><button type="button" data-none>${tr('Bỏ chọn')}</button></div><div class="bb-map-pool">${maps.map(id=>{
    const kind=MAPS[id].mechanics?.[0]?.kind,badge=kind?tr(mechanicBadge[kind]):MAPS[id].tag;
    return `<button type="button" class="bb-map-choice ${draft.mapPool.includes(id)?'sel':''}" data-map="${id}" aria-pressed="${draft.mapPool.includes(id)}"><img src="${mapThumb(id)}" alt="" loading="lazy"><b>${esc(tr(MAPS[id].name))}</b><small class="bb-tip" data-tip="${esc(tr(MAPS[id].tag))}" title="${esc(tr(MAPS[id].tag))}">${esc(badge)}</small></button>`;
  }).join('')}</div>${maps.length?'':`<p role="status">${tr('Chưa có bản đồ cho chế độ này.')}</p>`}`;
  body.querySelectorAll<HTMLButtonElement>('[data-map]').forEach(b=>b.onclick=()=>{const id=maps.find(id=>id===b.dataset.map)!;draft.mapPool=draft.mapPool.includes(id)?draft.mapPool.filter(v=>v!==id):[...draft.mapPool,id];saveDraft();renderPlayStep();});
  body.querySelector<HTMLButtonElement>('[data-all]')!.onclick=()=>{draft.mapPool=[...maps];saveDraft();renderPlayStep();};
  body.querySelector<HTMLButtonElement>('[data-none]')!.onclick=()=>{draft.mapPool=[];saveDraft();renderPlayStep();};
  actions.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick=()=>{resetPlayStep();go('title');};
  actions.querySelector<HTMLButtonElement>('[data-find]')!.onclick=()=>{void startQuick('quick');};
  body.querySelectorAll<HTMLImageElement>('img').forEach(img=>img.onerror=()=>{img.onerror=null;img.src='/icon.svg';});
}
export async function nextPlayStep(){
  if(step===1){step=2;renderPlayStep();return;}if(!draft.mapPool.length)return;
  const name=await ensureName('Vào phòng chờ');if(!name)return;
  const host=uiHost();host.setSpectator(false);draft.mode=draft.teamFormat==='squad'?'squad':'duo';saveDraft();
  host.send({t:'create',name,animal:draft.animal,mode:draft.mode,bots:draft.bots,map:draft.mapPool[0],gameMode:draft.gameMode,teamFormat:draft.teamFormat,mapPool:[...draft.mapPool],room:{name:draft.roomName.trim()||undefined,visibility:'public',night:draft.night,durationSec:draft.durationSec}});
}
export async function startQuick(kind:'quick'|'practice'){
  if(kind==='quick'&&!draft.mapPool.length){uiHost().toast(tr('Chọn ít nhất một bản đồ.'),'warn');return;}
  const name=await ensureName(kind==='quick'?'Vào trận':'Vào tập');if(!name)return;
  const host=uiHost();host.setSpectator(false);
  host.send(kind==='practice'?{t:kind,name,animal:draft.animal}:{t:kind,name,animal:draft.animal,gameMode:draft.gameMode,teamFormat:draft.teamFormat,mapPool:[...draft.mapPool]});
}
