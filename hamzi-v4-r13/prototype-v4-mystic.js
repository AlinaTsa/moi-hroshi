/* Presentation only: decorate existing v3 elements without changing their actions or data. */
(() => {
  'use strict';
  const view=document.getElementById('view');
  if(!view)return;
  let amountsHidden=false;
  const originalAmounts=new WeakMap();
  function applyPrivacy(){
    view.classList.toggle('balances-hidden',amountsHidden);
    const nodes=view.querySelectorAll('.total,.mystic-hero .delta,.big-a,.mystic-allocation .pl-a,.acc-t,.acc .cc,.goal .g-name small,.goal .g-pct,.goal .g-bot,.pv .r2 b');
    nodes.forEach(node=>{
      if(amountsHidden){if(!originalAmounts.has(node))originalAmounts.set(node,node.innerHTML);node.textContent=node.matches('.mystic-hero .total')?'Суму приховано':'••••';node.classList.toggle('hidden-balance-caption',node.matches('.mystic-hero .total'));}
      else if(originalAmounts.has(node)){node.innerHTML=originalAmounts.get(node);originalAmounts.delete(node);node.classList.remove('hidden-balance-caption');}
    });
    const eye=view.querySelector('.balance-eye');
    if(eye){
      eye.setAttribute('aria-label',amountsHidden?'Показати суми':'Приховати суми');eye.setAttribute('aria-pressed',String(amountsHidden));
      if(!eye.querySelector('.eye-slash')){const slash=document.createElementNS('http://www.w3.org/2000/svg','path');slash.setAttribute('d','M4 4 20 20');slash.setAttribute('class','eye-slash');slash.setAttribute('stroke','currentColor');slash.setAttribute('stroke-width','1.8');slash.setAttribute('stroke-linecap','round');eye.querySelector('svg')?.append(slash);}
    }
  }
  view.addEventListener('click',event=>{if(!event.target.closest('.balance-eye'))return;amountsHidden=!amountsHidden;observer.disconnect();applyPrivacy();observer.observe(view,{childList:true});});
  let scrollHeader=null;
  let lastScroll=0;
  view.addEventListener('scroll',()=>{
    if(!scrollHeader)return;
    const maxScroll=Math.max(0,view.scrollHeight-view.clientHeight);
    const top=Math.max(0,Math.min(maxScroll,view.scrollTop));
    const distance=top-lastScroll;
    if(top<8||scrollHeader.querySelector('details[open], :focus-visible')){
      scrollHeader.classList.remove('header-slid-away');
      lastScroll=top;
      return;
    }
    if(distance>=4||distance<=-4){
      scrollHeader.classList.toggle('header-slid-away',distance>0);
      lastScroll=top;
    }
  },{passive:true});
  view.addEventListener('focusin',event=>{
    if(scrollHeader?.contains(event.target)&&event.target.matches(':focus-visible')){
      scrollHeader.classList.remove('header-slid-away');
    }
  });
  function fundIcon(name){
    const span=document.createElement('span');span.className='mystic-fund-icon';span.setAttribute('aria-hidden','true');
    span.innerHTML=name==='funds'?ic('account-coins',23):ic('tabGoal',23);
    return span;
  }
  function decorate(){
    observer.disconnect();
    view.classList.remove('mystic-home','mystic-accounts','mystic-goals');
    const overview=view.querySelector(':scope > .hamzi-overview')||view;
    const header=view.querySelector('.hamzi-header');
    if(header!==scrollHeader){
      scrollHeader=header;
      lastScroll=Math.max(0,view.scrollTop);
    }
    const tools=header?.querySelector('.hamzi-overview-tools');
    const hero=overview.querySelector(':scope > div > .hero-row')?.parentElement;
    if((tools||hero)&&!view.querySelector('.balance-eye')){
      const eye=document.createElement('button');eye.type='button';eye.className='balance-eye';
      eye.innerHTML=ic('system-eye',21);
      if(tools)tools.prepend(eye);
      else hero.querySelector('.total')?.after(eye);
    }
    if(hero){
      view.classList.add('mystic-home');hero.classList.add('mystic-hero');
      const delta=hero.querySelector('.delta');if(delta)delta.classList.toggle('is-negative',delta.textContent.includes('−'));

      overview.querySelectorAll('.curctl .menu [data-id]').forEach(button=>{const label=button.querySelector('span');if(label&&label.textContent!==button.dataset.id)label.textContent=button.dataset.id;});
      const following=hero.nextElementSibling;
      if(following?.classList.contains('card')&&following.querySelector('.big-a')){
        following.classList.add('mystic-funds');
        const cells=following.querySelectorAll(':scope > .two > div');
        cells.forEach((cell,index)=>{if(!cell.querySelector('.mystic-fund-icon'))cell.prepend(fundIcon(index?'goal':'funds'));});
      }
    }
    const title=view.querySelector(':scope > .hdr h1, :scope > .goals-page-title')?.textContent;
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
