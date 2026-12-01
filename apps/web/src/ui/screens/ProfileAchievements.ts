import {tr} from '../../i18n/i18n';
import {renderChallenges} from './challenges';
let filter='all',sort='progress';
let observer:MutationObserver|undefined;
export function stopProfileAchievements(){observer?.disconnect();observer=undefined;}
export function renderProfileAchievements(body:HTMLElement){
  stopProfileAchievements();
  const filters={all:'Tất cả',done:'Hoàn thành',pending:'Chưa hoàn thành'},sorts={progress:'Tiến độ',name:'Tên'};
  body.innerHTML=`<header class="bb-achievement-tools"><h3>${tr('Thành tựu')} <span data-ach-total></span></h3><div role="group" aria-label="${tr('Lọc')}">${Object.entries(filters).map(([value,label])=>`<button type="button" data-ach-filter="${value}" aria-pressed="${filter===value}">${tr(label)}</button>`).join('')}</div><div role="group" aria-label="${tr('Sắp xếp')}">${Object.entries(sorts).map(([value,label])=>`<button type="button" data-ach-sort="${value}" aria-pressed="${sort===value}">${tr(label)}</button>`).join('')}</div></header><div data-ach-list></div>`;
  const list=body.querySelector<HTMLElement>('[data-ach-list]')!;
  renderChallenges(list);
  const update=()=>{
    const allRows=Array.from(list.querySelectorAll<HTMLElement>('.chrow'));
    body.querySelector('[data-ach-total]')!.textContent=`${allRows.filter(row=>row.classList.contains('done')||row.classList.contains('claimed')).length}/${allRows.length}`;
    body.querySelectorAll<HTMLButtonElement>('[data-ach-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.achFilter===filter)));
    body.querySelectorAll<HTMLButtonElement>('[data-ach-sort]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.achSort===sort)));
    for(const block of list.querySelectorAll<HTMLElement>('.chblk')){
      const rows=Array.from(block.querySelectorAll<HTMLElement>('.chrow'));
      for(const row of rows){const done=row.classList.contains('done')||row.classList.contains('claimed');row.hidden=filter==='done'?!done:filter==='pending'?done:false;}
      rows.sort((a,b)=>sort==='name'?(a.querySelector('.chl')?.textContent??'').localeCompare(b.querySelector('.chl')?.textContent??'',document.documentElement.lang||undefined):parseInt(b.querySelector('.ch-pct')?.textContent??'0')-parseInt(a.querySelector('.ch-pct')?.textContent??'0'));
      rows.forEach((row,index)=>{if(block.querySelectorAll('.chrow')[index]!==row)block.append(row);});
    }
  };
  body.querySelectorAll<HTMLButtonElement>('[data-ach-filter]').forEach(button=>button.onclick=()=>{filter=button.dataset.achFilter!;update();});
  body.querySelectorAll<HTMLButtonElement>('[data-ach-sort]').forEach(button=>button.onclick=()=>{sort=button.dataset.achSort!;update();});
  update();observer=new MutationObserver(update);observer.observe(list,{childList:true,subtree:true});
}
