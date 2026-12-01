import {tr} from '../../i18n/i18n';
import {renderChallenges} from './challenges';
let filter='all',sort='progress';
let observer:MutationObserver|undefined;
export function stopProfileAchievements(){observer?.disconnect();observer=undefined;}
export function renderProfileAchievements(body:HTMLElement){
  stopProfileAchievements();
  body.innerHTML=`<div class="row"><label>${tr('Lọc')} <select data-ach-filter><option value="all">${tr('Tất cả')}</option><option value="done">${tr('Hoàn thành')}</option><option value="pending">${tr('Chưa hoàn thành')}</option></select></label><label>${tr('Sắp xếp')} <select data-ach-sort><option value="progress">${tr('Tiến độ')}</option><option value="name">${tr('Tên')}</option></select></label></div><div data-ach-list></div>`;
  const list=body.querySelector<HTMLElement>('[data-ach-list]')!;
  const filterSelect=body.querySelector<HTMLSelectElement>('[data-ach-filter]')!,sortSelect=body.querySelector<HTMLSelectElement>('[data-ach-sort]')!;
  filterSelect.value=filter;sortSelect.value=sort;renderChallenges(list);
  const update=()=>{
    for(const block of list.querySelectorAll<HTMLElement>('.chblk')){
      const rows=Array.from(block.querySelectorAll<HTMLElement>('.chrow'));
      for(const row of rows){const done=row.classList.contains('done')||row.classList.contains('claimed');row.hidden=filter==='done'?!done:filter==='pending'?done:false;}
      rows.sort((a,b)=>sort==='name'?(a.querySelector('.chl')?.textContent??'').localeCompare(b.querySelector('.chl')?.textContent??''):parseInt(b.querySelector('.ch-pct')?.textContent??'0')-parseInt(a.querySelector('.ch-pct')?.textContent??'0'));
      rows.forEach((row,index)=>{if(block.querySelectorAll('.chrow')[index]!==row)block.append(row);});
    }
  };
  filterSelect.onchange=()=>{filter=filterSelect.value;update();};sortSelect.onchange=()=>{sort=sortSelect.value;update();};
  update();observer=new MutationObserver(update);observer.observe(list,{childList:true,subtree:true});
}
