import {tr} from '../../i18n/i18n';
import {animalThumb} from '../../engine/thumbs';
import {toggleMute} from '../../engine/audio';
import {getLevelInfo,getUserAvatar,prog} from '../../state/progression';
import {draft,esc,uiHost} from '../dom';
import {icon} from '../icons';
import '../../styles/bottom-bar.css';
import {readWalletBalance} from '../../services/wallet';

const screens=new Set(['title','play','profileScr','invScr','shopScr','marketScr','lobby','find','live','settings']);
let bar:HTMLElement|undefined,screen='title';
let balanceAddress='',balance:number|null=null,balanceAt=0,balanceLoading=false;
function render(){
  if(!bar)return;
  const visible=screens.has(screen);bar.hidden=!visible;document.body.classList.toggle('bb-has-bottom-bar',visible);
  if(!visible)return;
  const level=getLevelInfo(),wallet=uiHost().walletState?.();
  const address=wallet?.address??'';
  if(address!==balanceAddress){balanceAddress=address;balance=null;balanceAt=0;balanceLoading=false;}
  if(address&&!balanceLoading&&Date.now()>=balanceAt){
    balanceLoading=true;const owner=address;
    void readWalletBalance(owner).then(value=>{if(balanceAddress===owner)balance=Number.isFinite(value)?value:null;}).catch(()=>{if(balanceAddress===owner)balance=null;}).finally(()=>{
      if(balanceAddress===owner){balanceLoading=false;balanceAt=Date.now()+30000;render();}
    });
  }
  const social=uiHost().socialState?.();
  const muted=localStorage.getItem('bb.mute')==='1';
  const micSvg=social?.voiceActive
    ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11z"/></svg>`
    : `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-3 0h6"/></svg>`;
  bar.innerHTML=`<div class="bb-bottom-left">
    <button type="button" class="bb-bar-item bb-bar-shop" data-go="shopScr">${icon('shirt',16)}<span>${tr('Cửa hàng')}</span></button>
    <button type="button" class="bb-bar-item bb-bar-market" data-go="marketScr">${icon('diamond',16)}<span>${tr('Chợ Solana')}</span></button>
    <div class="bb-bar-item bb-bottom-pill" role="status">${icon('coin',16)}<b>${prog.coins.toLocaleString()}</b><span>${tr('Xu')}</span></div>
    <button type="button" class="bb-bar-item bb-bar-wallet" data-bottom-wallet title="${esc(wallet?.address??tr('Ví Solana'))}">${icon('wallet',16)}<span>${balance===null?'—':balance.toLocaleString(undefined,{maximumFractionDigits:4})} SOL</span></button>
    </div><div class="bb-bottom-right">
    <button type="button" class="bb-bar-item bb-bottom-player" data-go="profileScr"><img src="${getUserAvatar()||animalThumb(draft.animal)}" alt=""><span class="bb-bp-txt"><b>${esc(draft.name||tr('Người chơi mới'))}</b><small>Lv.${level.level} · ${level.xpInLevel}/${level.xpNeed}</small><progress value="${level.xpInLevel}" max="${level.xpNeed}"></progress></span></button>
    <button type="button" class="bb-bar-item bb-bar-sq ${muted?'is-muted':''}" data-bottom-audio aria-pressed="${muted}" aria-label="${tr('Âm thanh')}">${icon('volume',18)}</button>
    <button type="button" class="bb-bar-item bb-bar-sq ${social?.voiceActive?'is-live':''}" data-bottom-mic ${uiHost().voiceAction?'':'disabled'} title="${tr('Micro')} · ${social?.voicePeers??0}" aria-label="${tr('Micro')}" aria-pressed="${social?.voiceActive??false}" aria-busy="${social?.voicePending??false}">${micSvg}</button>
    <button type="button" class="bb-bar-item" data-bottom-friends ${uiHost().friendsAction?'':'disabled'}>${icon('users',16)}<span>${tr('Bạn bè')} ${social?.friendsOnline??0}</span>${social?.friendRequests?`<b class="bb-friend-badge">${social.friendRequests}</b>`:''}</button>
    </div>`;
  const walletButton=bar.querySelector<HTMLButtonElement>('[data-bottom-wallet]')!;
  walletButton.disabled=!address&&!wallet?.enabled;
  walletButton.addEventListener('click',()=>{
    if(!address){uiHost().walletAction?.();return;}
    void import('../screens/ProfileScreen').then(async({setProfileTab})=>{setProfileTab('account');const {go}=await import('../ui');go('profileScr');});
  });
  bar.querySelector('[data-bottom-audio]')!.addEventListener('click',()=>{toggleMute();render();});
  bar.querySelector('[data-bottom-mic]')!.addEventListener('click',()=>uiHost().voiceAction?.());
  bar.querySelector('[data-bottom-friends]')!.addEventListener('click',()=>uiHost().friendsAction?.());
  const image=bar.querySelector<HTMLImageElement>('img')!;
  image.onerror=()=>{image.onerror=null;image.src='/icon.svg';};
}
export function initGlobalBottomBar(){
  if(bar)return;
  bar=document.createElement('nav');bar.id='globalBottomBar';bar.className='bb-global-bottom-bar';bar.setAttribute('aria-label',tr('Menu'));document.body.append(bar);
  new ResizeObserver(()=>{if(bar&&!bar.hidden)document.body.style.setProperty('--bb-bottom-height',Math.ceil(bar.getBoundingClientRect().height)+'px');}).observe(bar);
  document.addEventListener('bb:screens',event=>{screen=(event as CustomEvent<string[]>).detail[0]??'';render();});
  document.addEventListener('bb:inventory',render);
  document.addEventListener('bb:social',render);
  document.addEventListener('bb:lang',render);
  for(const event of ['bb:prog','bb:account','bb:loadout'])addEventListener(event,render);
  render();
}
export {render as refreshGlobalBottomBar};
