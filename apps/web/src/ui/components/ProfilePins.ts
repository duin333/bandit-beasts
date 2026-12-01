import {TITLES} from '@bb/shared';
import {isTitleUnlocked} from '../../state/progression';
import {tr} from '../../i18n/i18n';
import {esc} from '../dom';
const key='bb.profile.pins.v1';
export function renderProfilePins(host:HTMLElement){
  let saved:unknown;try{saved=JSON.parse(localStorage.getItem(key)??'[]');}catch{saved=[];}
  const available=TITLES.filter(title=>isTitleUnlocked(title.id));
  const pins=Array.isArray(saved)?[...new Set(saved.filter((id):id is string=>typeof id==='string'&&available.some(title=>title.id===id)))].slice(0,3):[];
  host.innerHTML=`<h4>${tr('Trưng bày thành tựu')}</h4><div class="bb-profile-pins">${[0,1,2].map(index=>{
    const title=available.find(title=>title.id===pins[index]);
    return `<button type="button" data-pin-remove="${index}" ${title?'':'disabled'} title="${esc(title?tr(title.cond):tr('Chưa ghim'))}">${title?esc(tr(title.name)):tr('Chưa ghim')}</button>`;
  }).join('')}</div><div class="row"><select data-pin-choice aria-label="${tr('Ghim thành tựu')}">${available.filter(title=>!pins.includes(title.id)).map(title=>`<option value="${title.id}">${esc(tr(title.name))}</option>`).join('')}</select><button type="button" data-pin-add ${pins.length>=3||available.every(title=>pins.includes(title.id))?'disabled':''}>${tr('Ghim')}</button></div>`;
  const save=(next:string[])=>{try{localStorage.setItem(key,JSON.stringify(next));}catch{}renderProfilePins(host);};
  host.querySelectorAll<HTMLButtonElement>('[data-pin-remove]').forEach(button=>button.onclick=()=>save(pins.filter((_,index)=>index!==Number(button.dataset.pinRemove))));
  host.querySelector<HTMLButtonElement>('[data-pin-add]')!.onclick=()=>{
    const selected=host.querySelector<HTMLSelectElement>('[data-pin-choice]')!.value;
    if(pins.length<3&&!pins.includes(selected)&&available.some(title=>title.id===selected))save([...pins,selected]);
  };
}
