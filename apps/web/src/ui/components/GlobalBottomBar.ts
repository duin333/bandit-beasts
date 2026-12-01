import {tr} from '../../i18n/i18n';
import {animalThumb} from '../../engine/thumbs';
import {toggleMute} from '../../engine/audio';
import {getLevelInfo,getUserAvatar,prog} from '../../state/progression';
import {getInventoryData} from '../screens/InventoryScreen';
import {draft,esc,uiHost} from '../dom';
import '../../styles/bottom-bar.css';

const screens=new Set(['title','play','profileScr','invScr','shopScr','lobby']);
let bar:HTMLElement|undefined,screen='title';
function render(){
  if(!bar)return;
  const visible=screens.has(screen);bar.hidden=!visible;document.body.classList.toggle('bb-has-bottom-bar',visible);
  if(!visible)return;
  const level=getLevelInfo(),wallet=uiHost().walletState?.();
  const keys=Object.values(getInventoryData().keys).reduce((sum,n)=>sum+n,0);
  bar.innerHTML=`<div class="bb-bottom-left"><button type="button" data-go="shopScr">${tr('Cửa hàng')}</button><span class="bb-bottom-pill">${prog.coins.toLocaleString()} ${tr('Xu')}</span><button type="button" data-bottom-wallet title="${esc(wallet?.address??tr('Ví Solana'))}">SOL ${wallet?.address?esc(wallet.address.slice(0,4)+'…'+wallet.address.slice(-4)):'—'}</button><button type="button" data-go="invScr">${tr('Chìa khóa')} ${keys}</button></div><div class="bb-bottom-right"><button type="button" class="bb-bottom-player" data-go="profileScr"><img src="${getUserAvatar()||animalThumb(draft.animal)}" alt=""><span><b>${esc(draft.name||tr('Người chơi mới'))}</b><small>Lv.${level.level} · ${level.xpInLevel}/${level.xpNeed} XP</small><progress value="${level.xpInLevel}" max="${level.xpNeed}"></progress></span></button><button type="button" data-bottom-audio aria-pressed="${localStorage.getItem('bb.mute')==='1'}" aria-label="${tr('Âm thanh')}">${localStorage.getItem('bb.mute')==='1'?'🔇':'🔊'}</button><button type="button" disabled title="${tr('Micro')}" aria-label="${tr('Micro')}">🎙</button><button type="button" disabled>${tr('Bạn bè')}</button></div>`;
  bar.querySelector('[data-bottom-wallet]')!.addEventListener('click',()=>document.getElementById('btnWallet')?.click());
  bar.querySelector('[data-bottom-audio]')!.addEventListener('click',()=>{toggleMute();render();});
  const image=bar.querySelector<HTMLImageElement>('img')!;
  image.onerror=()=>{image.onerror=null;image.src='/icon.svg';};
}
export function initGlobalBottomBar(){
  if(bar)return;
  bar=document.createElement('nav');bar.id='globalBottomBar';bar.className='bb-global-bottom-bar';bar.setAttribute('aria-label',tr('Menu'));document.body.append(bar);
  document.addEventListener('bb:screens',event=>{screen=(event as CustomEvent<string[]>).detail[0]??'';render();});
  document.addEventListener('bb:inventory',render);
  document.addEventListener('bb:lang',render);
  for(const event of ['bb:prog','bb:account','bb:loadout'])addEventListener(event,render);
  render();
}
export {render as refreshGlobalBottomBar};
