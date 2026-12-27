/* Presentation only: decorate existing v3 elements without changing their actions or data. */
(() => {
  'use strict';
  const view=document.getElementById('view');
  if(!view)return;
  let amountsHidden=false;
  const originalAmounts=new WeakMap();
  function applyPrivacy(){
    const nodes=view.querySelectorAll('.mystic-hero .total,.mystic-hero .delta,.mystic-funds .big-a,.mystic-allocation .pl-a,.goal .g-name small,.goal .g-pct,.goal .g-bot');
    nodes.forEach(node=>{
      if(amountsHidden){if(!originalAmounts.has(node))originalAmounts.set(node,node.innerHTML);node.textContent=node.matches('.mystic-hero .total')?'Скільки є — все моє 😎':'••••';node.classList.toggle('hidden-balance-caption',node.matches('.mystic-hero .total'));}
      else if(originalAmounts.has(node)){node.innerHTML=originalAmounts.get(node);originalAmounts.delete(node);node.classList.remove('hidden-balance-caption');}
    });
    const eye=view.querySelector('.balance-eye');
    if(eye){
      eye.setAttribute('aria-label',amountsHidden?'Показати суми':'Приховати суми');eye.setAttribute('aria-pressed',String(amountsHidden));
      if(!eye.querySelector('.eye-slash')){const slash=document.createElementNS('http://www.w3.org/2000/svg','path');slash.setAttribute('d','M4 4 20 20');slash.setAttribute('class','eye-slash');slash.setAttribute('stroke','currentColor');slash.setAttribute('stroke-width','1.8');slash.setAttribute('stroke-linecap','round');eye.querySelector('svg')?.append(slash);}
    }
  }
  view.addEventListener('click',event=>{if(!event.target.closest('.balance-eye'))return;amountsHidden=!amountsHidden;observer.disconnect();applyPrivacy();observer.observe(view,{childList:true});});
  const glyphs={funds:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v5c0 4 14 4 14 0V6M5 11v5c0 4 14 4 14 0v-5"/>',goal:'<circle cx="11" cy="13" r="8"/><circle cx="11" cy="13" r="4"/><path d="m11 13 9-9M16 4h4v4"/>'};
  function fundIcon(name){
    const span=document.createElement('span');span.className='mystic-fund-icon';span.setAttribute('aria-hidden','true');
    span.innerHTML=name==='funds'?ic('account-coins',23):ic('tabGoal',23);
    return span;
  }
  // Round displayed shares to whole percentages that still add up to 100.
  function allocationPercents(parts){
    const weights=parts.map(n=>Number.isFinite(n)?Math.max(0,n):0),sum=weights.reduce((a,b)=>a+b,0);
    if(!sum)return weights.map(()=>0);
    const exact=weights.map(n=>n/sum*100),result=exact.map(Math.floor);
    const order=exact.map((n,i)=>({i,remainder:n-result[i]})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
    for(let left=100-result.reduce((a,b)=>a+b,0),i=0;i<left;i++)result[order[i].i]++;
    return result;
  }
  function decorate(){
    observer.disconnect();
    view.classList.remove('mystic-home','mystic-accounts','mystic-goals');
    const overview=view.querySelector(':scope > .hamzi-overview')||view;
    const tools=overview.querySelector('.hamzi-overview-tools');
    const hero=overview.querySelector(':scope > div > .hero-row')?.parentElement;
    if(hero){
      view.classList.add('mystic-home');hero.classList.add('mystic-hero');
      if(!overview.querySelector('.balance-eye')){
        const eye=document.createElement('button');eye.type='button';eye.className='balance-eye';
        eye.innerHTML=ic('system-eye',21);
        if(tools)tools.prepend(eye);
        else hero.querySelector('.total')?.after(eye);
      }

      const delta=hero.querySelector('.delta');if(delta)delta.classList.toggle('is-negative',delta.textContent.includes('−'));

      overview.querySelectorAll('.curctl .menu [data-id]').forEach(button=>{const label=button.querySelector('span');if(label&&label.textContent!==button.dataset.id)label.textContent=button.dataset.id;});
      const following=hero.nextElementSibling;
      if(following?.classList.contains('card')&&following.querySelector('.big-a')){
        following.classList.add('mystic-funds');
        const cells=following.querySelectorAll(':scope > .two > div');
        cells.forEach((cell,index)=>{if(!cell.querySelector('.mystic-fund-icon'))cell.prepend(fundIcon(index?'goal':'funds'));});
      }
      for(const card of overview.querySelectorAll(':scope > .card'))if(card.querySelector('.pl-a')){
        card.classList.add('mystic-allocation');
        if(!card.querySelector('.mystic-allocation-title')){
          const title=document.createElement('h2');title.className='mystic-allocation-title';title.textContent='Де мої гроші';card.prepend(title);
        }
        const categories={
          'Готівка':'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
          'Банки':'<path d="m3 8 9-5 9 5H3Zm2 3v7m7-7v7m7-7v7M3 21h18"/>',
          'Депозити':'<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
          'ФОП':'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V4h8v3M3 12h18"/>',
          'Крипта':'<circle cx="12" cy="12" r="9"/><path d="m9 7 6 5-6 5V7Z"/>',
          'Інвестиції':'<path d="M4 4v16h16M8 15l4-5 4 2 4-6"/>'
        };
        const legend=card.querySelector(':scope > .two');
        if(legend){legend.tabIndex=0;legend.setAttribute('role','region');legend.setAttribute('aria-label','Розподіл грошей за типом рахунку.');}
        const rows=[...card.querySelectorAll(':scope > .two > div')];
        const segments=[...card.querySelectorAll(':scope > .bar > span')];
        const shares=allocationPercents(segments.map(segment=>parseFloat(segment.style.width)));
        rows.forEach((row,index)=>{
          if(!row.querySelector('.mystic-share')){
            const share=document.createElement('span');share.className='mystic-share';
            share.innerHTML=String(shares[index]||0)+'<small>%</small>';
            row.prepend(share);
          }
          row.style.setProperty('--allocation-color',segments[index]?.style.background||'var(--accent)');
        });
        for(const label of card.querySelectorAll('.pl-n'))if(!label.querySelector('.mystic-category-icon')){
          const symbol=document.createElement('span');symbol.className='mystic-category-icon';symbol.setAttribute('aria-hidden','true');
          symbol.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(categories[label.textContent.trim()]||'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 10h18m-6 5h2"/>')+'</svg>';
          label.prepend(symbol);
        }
      }
    }
    const title=view.querySelector(':scope > .hdr h1')?.textContent;
    if(view.querySelector(':scope > .accounts-overview'))view.classList.add('mystic-accounts');
    if(title==='Рахунки'){
      view.classList.add('mystic-accounts');view.querySelector(':scope > .card')?.classList.add('mystic-account-summary');
    }
    if(title==='Цілі'){
      view.classList.add('mystic-goals');view.querySelector(':scope > .card')?.classList.add('mystic-goal-summary');
    }
    applyPrivacy();
    observer.observe(view,{childList:true});
  }
  const observer=new MutationObserver(decorate);
  decorate();
})();
