import {emoteFrames,type EmoteId} from '@bb/shared';
import {tr} from '../../i18n/i18n';
import {getAccount} from '../../services/auth';
import {loadout,isUnlocked,toggleEmote} from '../../state/loadout';
import {esc,uiHost} from '../dom';

function refreshStatus(){
  const status=document.querySelector<HTMLElement>('[data-profile-status]');
  if(status){const online=uiHost().connected?.()??false;status.textContent=tr(online?'Đã kết nối':'Mất kết nối');status.dataset.online=String(online);}
}
document.addEventListener('bb:connection',refreshStatus);
/** Identity is masked; emotes are the existing equipped quick bar, never invented inventory. */
export function renderProfileIdentity(target:HTMLElement){
  const host=uiHost(),account=getAccount(),id=host.walletState?.().address??host.myId();
  const edge=id.length>12?4:2,masked=id.length>4?id.slice(0,edge)+'…'+id.slice(-edge):id||'—';
  const emotes=loadout.emotes.filter(id=>isUnlocked('emote',id));
  target.className='bb-profile-identity';
  target.innerHTML=`<div class="bb-profile-banner"><b>${esc(account.username?'@'+account.username:tr('Hồ sơ người chơi'))}</b><span>ID ${esc(masked)}</span><span data-profile-status role="status"></span></div><div class="bb-profile-emotes"><b>${tr('Emote nhanh')}</b><div>${emotes.map(id=>`<button type="button" data-profile-emote="${id}" class="bb-tip" data-tip="${tr('Bỏ emote')}" title="${tr('Bỏ emote')}" aria-label="${esc(tr('Bỏ emote')+' '+id)}"><img src="/assets/emotes/${emoteFrames(id)[0]}.png" alt="${esc(id)}" loading="lazy"></button>`).join('')}<button type="button" data-profile-select-emotes class="bb-tip" data-tip="${tr('Chọn emote')}" title="${tr('Chọn emote')}" aria-label="${tr('Chọn emote')}">+</button></div></div>`;
  target.querySelector('[data-profile-select-emotes]')!.addEventListener('click',()=>document.dispatchEvent(new Event('bb:open-emotes')));
  target.querySelectorAll<HTMLButtonElement>('[data-profile-emote]').forEach(button=>button.onclick=()=>{
    if(!toggleEmote(button.dataset.profileEmote as EmoteId)){host.toast(tr('Thanh nhanh có 1–10 emote'),'warn');return;}
    renderProfileIdentity(target);
  });
  target.querySelectorAll<HTMLImageElement>('img').forEach(img=>img.onerror=()=>{img.onerror=null;img.src='/icon.svg';});
  refreshStatus();
}
