import type {C2S,S2C,FriendsSnapshot} from '@bb/shared';import {tr} from '../../i18n/i18n';import {esc} from '../dom';import {modal} from './Modal';
export class FriendsPanel{
  private state:FriendsSnapshot={friends:[],incoming:[],outgoing:[]};private root:HTMLElement|null=null;
  constructor(private send:(message:C2S)=>void,private wallet:()=>string|null,private connect:()=>void,private changed:()=>void,private toast:(message:string)=>void){}
  get online(){return this.state.friends.filter(friend=>friend.online).length;}
  get requests(){return this.state.incoming.length;}
  clear(){this.state={friends:[],incoming:[],outgoing:[]};this.paint();this.changed();}
  receive(message:S2C){
    if(message.t==='friendsState'){if(message.wallet!==this.wallet())return true;this.state=message.state;this.paint();this.changed();return true;}
    if(message.t==='error'&&message.code.startsWith('FRIEND_')){this.toast(tr(message.code==='FRIEND_AUTH_REQUIRED'?'Kết nối và xác thực ví trước.':'Yêu cầu bạn bè không hợp lệ.'));return true;}
    return false;
  }
  open(){
    if(!this.wallet()){this.toast(tr('Kết nối và xác thực ví trước.'));this.connect();return;}
    this.send({t:'friendsGet'});let activeRoot:HTMLElement;const origin=document.activeElement as HTMLElement|null;
    void modal<void>(`<div class="modal-head"><h3>${tr('Bạn bè')}</h3><button type="button" data-friends-close aria-label="${tr('Đóng')}">×</button></div><section data-friends-panel><label class="bb-friend-lbl" for="friendWalletInp">${tr('Địa chỉ ví bạn bè')}</label><div class="bb-friend-add-row"><input id="friendWalletInp" data-friend-wallet maxlength="44" autocomplete="off" spellcheck="false" placeholder="Solana wallet…"><button type="button" class="primary" data-friend-send>${tr('Gửi lời mời')}</button></div><div data-friends-list></div></section>`,(close,root)=>{
      activeRoot=root;this.root=root;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',tr('Bạn bè'));this.paint();root.querySelector<HTMLInputElement>('[data-friend-wallet]')!.focus();root.querySelector('[data-friends-close]')!.addEventListener('click',()=>close());
      root.addEventListener('keydown',event=>{
        if(event.key==='Escape'){event.stopPropagation();close();return;}
        if(event.key!=='Tab')return;
        const focusable=[...root.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')],first=focusable[0],last=focusable.at(-1);
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
      });
      root.querySelector('[data-friend-send]')!.addEventListener('click',()=>{
        const input=root.querySelector<HTMLInputElement>('[data-friend-wallet]')!,wallet=input.value.trim();
        if(!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet)){this.toast(tr('Yêu cầu bạn bè không hợp lệ.'));return;}
        this.send({t:'friendRequest',wallet});input.value='';
      });
      root.addEventListener('click',event=>{const button=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-friend-action]');if(!button)return;const action=button.dataset.friendAction;if(action==='friendAccept'||action==='friendRemove')this.send({t:action,wallet:button.dataset.wallet!});});
    }).then(()=>{if(this.root===activeRoot){this.root=null;if(origin?.isConnected)origin.focus();else document.querySelector<HTMLElement>('[data-bottom-friends]')?.focus();}});
  }
  private paint(){
    const list=this.root?.isConnected?this.root.querySelector<HTMLElement>('[data-friends-list]'):null;if(!list)return;
    const address=(wallet:string)=>`<span title="${esc(wallet)}">${esc(wallet.slice(0,6)+'…'+wallet.slice(-4))}</span>`;
    const action=(wallet:string,t:'friendAccept'|'friendRemove',label:string)=>`<button type="button" data-friend-action="${t}" data-wallet="${esc(wallet)}">${tr(label)}</button>`;
    list.innerHTML=`<h4>${tr('Bạn bè')} · ${this.online}/${this.state.friends.length}</h4>${this.state.friends.length?this.state.friends.map(friend=>`<div class="bb-friend-row">${address(friend.wallet)}<small>${tr(friend.online?'Đã kết nối':'Mất kết nối')}</small>${action(friend.wallet,'friendRemove','Xóa')}</div>`).join(''):`<p>${tr('Chưa có bạn bè.')}</p>`}<h4>${tr('Lời mời kết bạn')}</h4>${this.state.incoming.map(wallet=>`<div class="bb-friend-row">${address(wallet)}${action(wallet,'friendAccept','Chấp nhận')}${action(wallet,'friendRemove','Từ chối')}</div>`).join('')}${this.state.outgoing.map(wallet=>`<div class="bb-friend-row">${address(wallet)}<small>${tr('Đang chờ')}</small>${action(wallet,'friendRemove','Hủy')}</div>`).join('')}`;
  }
}
