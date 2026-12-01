import {tr} from '../../i18n/i18n';
import {animalThumb} from '../../engine/thumbs';
import {toggleMute} from '../../engine/audio';
import {getLevelInfo,getUserAvatar,prog} from '../../state/progression';
import {getInventoryData} from '../screens/InventoryScreen';
import {draft,esc,uiHost} from '../dom';
import '../../styles/bottom-bar.css';
import {readWalletBalance} from '../../services/wallet';

const screens=new Set(['title','play','profileScr','invScr','shopScr','lobby']);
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
  const keys=Object.values(getInventoryData().keys).reduce((sum,n)=>sum+n,0);
  const social=uiHost().socialState?.();
  bar.innerHTML=`<div class="bb-bottom-left">
    <button type="button" data-go="shopScr">${tr('Cửa hàng')}</button><span aria-hidden="true">•</span>
    <span class="bb-bottom-pill">${prog.coins.toLocaleString()} ${tr('Xu')}</span>
    <button type="button" data-bottom-wallet title="${esc(wallet?.address??tr('Ví Solana'))}">SOL ${wallet?.address?esc(wallet.address.slice(0,4)+'…'+wallet.address.slice(-4)):'—'}</button>
    <button type="button" data-go="invScr">${tr('Chìa khóa')} ${keys}</button>
    </div><div class="bb-bottom-right">
    <button type="button" class="bb-bottom-player" data-go="profileScr"><img src="${getUserAvatar()||animalThumb(draft.animal)}" alt=""><span><b>${esc(draft.name||tr('Người chơi mới'))}</b><small>Lv.${level.level} · ${level.xpInLevel}/${level.xpNeed} XP</small><progress value="${level.xpInLevel}" max="${level.xpNeed}"></progress></span></button>
    <button type="button" data-bottom-audio aria-pressed="${localStorage.getItem('bb.mute')==='1'}" aria-label="${tr('Âm thanh')}">${localStorage.getItem('bb.mute')==='1'?'🔇':'🔊'}</button>
    <button type="button" data-bottom-mic ${uiHost().voiceAction?'':'disabled'} title="${tr('Micro')} · ${social?.voicePeers??0}" aria-label="${tr('Micro')}" aria-pressed="${social?.voiceActive??false}" aria-busy="${social?.voicePending??false}">${social?.voiceActive?'🔴':'🎙'}</button>
    <button type="button" data-bottom-friends ${uiHost().friendsAction?'':'disabled'}>${tr('Bạn bè')} ${social?.friendsOnline??0}${social?.friendRequests?` <b class="bb-friend-badge">${social.friendRequests}</b>`:''}</button>
    </div>`;
  const walletButton=bar.querySelector<HTMLButtonElement>('[data-bottom-wallet]')!;
  walletButton.disabled=!address&&!wallet?.enabled;
  walletButton.textContent=`${balance===null?'—':balance.toLocaleString(undefined,{maximumFractionDigits:4})} SOL`;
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
