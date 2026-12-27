/* Reusable account appearance editor. Only Done applies the temporary selection. */
window.MoneyAppearanceEditor=(()=>{
  'use strict';
  const copy=value=>JSON.parse(JSON.stringify(value));
  const esc=value=>String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const emojis=['💰','🏦','💳','🐈‍⬛','❤️','🏠','✈️','🎁','🚗','☕','🌴','🏳️‍🌈'];
  const recommendations={
    cash:['wallet','coins','cash','vault','card','savings'],
    bank:['bank','card','contactless','online-banking','wallet','vault'],
    biz:['briefcase','online-banking','income','banknotes','card','bank'],
    dep:['deposit','vault','coins','savings','bank','card'],
    savings:['savings','coins','wallet','deposit','vault','investment'],
    investment:['investment','coins','savings','vault','usd','bank'],
    crypto:['crypto','usd','coins','investment','wallet','vault'],
    other:['wallet','card','bank','coins','savings','vault']
  };
  let dialog=null,session=null,sequence=0,pendingCleanup=false,pendingOpen=null,drag=null,resizeAnimation=null;
  function catalogue(){return Array.isArray(window.MoneyImportedIcons)?window.MoneyImportedIcons:[];}
  function symbol(value,size=26){
    if(session?.options.renderSymbol)return session.options.renderSymbol(value,size);
    if(value.symbolType==='emoji')return '<span class="mae-emoji" aria-hidden="true" style="font-size:'+size+'px">'+esc(value.emoji||'')+'</span>';
    return window.MoneyIcons?.renderAppearance?.(value,size)||window.MoneyIcons?.render(value.iconId,size,value.colorId)||'';
  }
  function el(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;}
  function glyph(name){
    const paths={back:'<path d="m14 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',smile:'<circle cx="11" cy="13" r="8"/><path d="M7 15c2 3 6 3 8 0M18 2v6m-3-3h6"/><circle cx="8.5" cy="11" r=".6"/><circle cx="13.5" cy="11" r=".6"/>'};
    return '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';
  }
  function button(label,className,action,html){const b=el('button',className);b.type='button';b.setAttribute('aria-label',label);if(html!==undefined)b.innerHTML=html;else b.textContent=label;b.addEventListener('click',action);return b;}
  function ensureDialog(){
    if(dialog)return;
    dialog=el('dialog','mae-sheet');dialog.id='money-appearance-editor';dialog.setAttribute('aria-labelledby','mae-title');
    document.body.append(dialog);
    dialog.addEventListener('cancel',event=>{event.preventDefault();back();});
    dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientY<r.top||event.clientY>r.bottom||event.clientX<r.left||event.clientX>r.right)finish(false);});
    dialog.addEventListener('close',()=>{if(session&&!dialog.open)finish(false);});
    dialog.addEventListener('pointerdown',event=>{
      if(!event.target.closest('.mae-drag-zone')||event.button!==0)return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY};
      event.target.setPointerCapture?.(event.pointerId);
    });
    dialog.addEventListener('pointerup',event=>{if(!drag||drag.id!==event.pointerId)return;const {x,y}=drag;drag=null;if(event.clientY-y>70&&Math.abs(event.clientX-x)<70)finish(false);});
    dialog.addEventListener('pointercancel',()=>{drag=null;});
  }
  function defaultValue(value){
    const result=copy(value||{iconId:'pack-wallet',colorId:'lavender'});
    result.symbolType=result.symbolType==='emoji'?'emoji':'icon';
    if(!result.colorId)result.colorId='lavender';
    if(result.symbolType==='icon'&&!result.iconId)result.iconId='pack-wallet';
    return result;
  }
  function open(options={}){
    if(pendingCleanup){pendingOpen=options;return;}
    if(session){session.options=options;session.draft=defaultValue(options.value);session.view='main';render();dialog.querySelector('.mae-close')?.focus({preventScroll:true});return;}
    ensureDialog();
    const token='appearance-'+(++sequence);
    session={options,draft:defaultValue(options.value),view:'main',token,historyOwned:false};
    try{history.pushState({moneyAppearanceEditor:token},'',location.href);session.historyOwned=true;}catch(_){}
    render();dialog.showModal();dialog.classList.add('mae-visible');
    dialog.querySelector('.mae-close')?.focus({preventScroll:true});
  }
  function finish(apply,flags={}){
    const old=session;if(!old)return;
    if(apply){
      if(!window.MoneyAppearance?.validateAppearance(old.draft)){showError('Виберіть іконку або один емодзі та колір.');return;}
      try{const result=old.options.onApply?.(copy(old.draft));if(result===false)return;}
      catch(error){showError(error.message||'Не вдалося застосувати оформлення.');return;}
    }
    session=null;drag=null;dialog.classList.remove('mae-visible');if(dialog.open)dialog.close();
    if(old.historyOwned&&!flags.fromHistory&&!flags.keepHistory&&history.state?.moneyAppearanceEditor===old.token){pendingCleanup=true;try{history.back();}catch(_){pendingCleanup=false;}}
    if(flags.restoreFocus!==false&&old.options.trigger?.isConnected)old.options.trigger.focus({preventScroll:true});
  }
  function back(){if(!session)return;if(session.view!=='main'){session.view='main';render();dialog.querySelector('.mae-all-icons')?.focus({preventScroll:true});}else finish(false);}
  window.addEventListener('popstate',()=>{
    if(pendingCleanup){pendingCleanup=false;if(pendingOpen){const next=pendingOpen;pendingOpen=null;open(next);}return;}
    if(!session)return;
    if(session.view!=='main'){
      session.view='main';
      try{history.pushState({moneyAppearanceEditor:session.token},'',location.href);session.historyOwned=true;}catch(_){session.historyOwned=false;}
      render();
    }else finish(false,{fromHistory:true});
  });
  function selectedIds(){
    const all=catalogue();
    const source=session.options.recommendedIds||recommendations[session.options.accountType]||recommendations.other;
    const ids=source.map(id=>id.startsWith('pack-')?id:'pack-'+id).filter(id=>all.some(icon=>icon.id===id));
    for(const icon of all)if(ids.length<6&&!ids.includes(icon.id))ids.push(icon.id);
    const result=ids.slice(0,6).map(id=>({id}));
    const current=session.draft;
    if(current.symbolType==='emoji')result[result.length-1]={emoji:current.emoji};
    else if(!result.some(item=>item.id===current.iconId))result[result.length-1]={id:current.iconId};
    return result;
  }
  function showError(message){const box=dialog.querySelector('.mae-error');if(box)box.textContent=message;}
  function selectIcon(id){session.draft={...session.draft,symbolType:'icon',iconId:id};delete session.draft.emoji;session.view='main';render();dialog.querySelector('.mae-recommended .mae-icon-choice[aria-pressed="true"]')?.focus({preventScroll:true});}
  function selectEmoji(emoji){
    if(!window.MoneyAppearance?.validateEmoji(emoji)){showError('Вкажіть один емодзі, наприклад 🐈‍⬛.');return;}
    session.draft={...session.draft,symbolType:'emoji',emoji};session.view='main';render();dialog.querySelector('.mae-recommended .mae-icon-choice[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  function iconChoice(item,library=false){
    const draft=session.draft,value=item.emoji?{...draft,symbolType:'emoji',emoji:item.emoji}:{...draft,symbolType:'icon',iconId:item.id};
    const label=item.emoji?'Емодзі '+item.emoji:catalogue().find(icon=>icon.id===item.id)?.label||'Поточна іконка';
    const b=button(label,'mae-icon-choice',()=>item.emoji?selectEmoji(item.emoji):selectIcon(item.id),symbol(value,26));
    b.setAttribute('aria-pressed',String(item.emoji?draft.symbolType==='emoji'&&draft.emoji===item.emoji:draft.symbolType!=='emoji'&&draft.iconId===item.id));
    if(item.id)b.dataset.iconId=item.id;
    if(library)b.title=label;
    return b;
  }
  function header(){
    const top=el('div','mae-header');
    const preview=el('span','mae-preview');preview.innerHTML=symbol(session.draft,28);preview.setAttribute('aria-hidden','true');top.append(preview);
    const titles=el('div','mae-titles');const h=el('h2',null,session.view==='library'?'Усі іконки':session.view==='emoji'?'Вибрати емодзі':'Оформлення');h.id='mae-title';titles.append(h);
    if(session.view==='main')titles.append(el('p',null,'Іконка та колір'));top.append(titles);
    if(session.view!=='main')top.prepend(button('Назад до оформлення','mae-back',back,glyph('back')));
    top.append(button('Скасувати оформлення','mae-close',()=>finish(false),'×'));return top;
  }
  function renderMain(content){
    const row=el('div','mae-section-heading');row.append(el('h3',null,'Іконка'));
    const all=button('Усі іконки','mae-text-action mae-all-icons',()=>{session.view='library';render();dialog.querySelector('.mae-back')?.focus({preventScroll:true});});all.append(el('span',null,'›'));row.append(all);content.append(row);
    const recommended=el('div','mae-recommended');recommended.setAttribute('role','group');recommended.setAttribute('aria-label','Рекомендовані іконки');for(const item of selectedIds())recommended.append(iconChoice(item));content.append(recommended);
    const useEmoji=button('Використати емодзі','mae-emoji-action',()=>{session.view='emoji';render();dialog.querySelector('.mae-back')?.focus({preventScroll:true});},glyph('smile')+'<span>Використати емодзі</span>'+glyph('right'));content.append(useEmoji);
    const colorHeading=el('div','mae-section-heading');colorHeading.append(el('h3',null,'Колір'));content.append(colorHeading);
    const colors=el('div','mae-colors');colors.setAttribute('role','group');colors.setAttribute('aria-label','Колір оформлення');
    for(const [id,tone] of Object.entries(MoneyAppearance.pickerTones)){
      const b=button(tone.label,'mae-color',()=>{session.draft.colorId=id;render();dialog.querySelector('.mae-color[data-color-id="'+id+'"]').focus({preventScroll:true});});
      b.textContent='';b.dataset.colorId=id;b.setAttribute('aria-pressed',String(session.draft.colorId===id));
      const dot=el('span','mae-color-dot');dot.style.backgroundColor=tone.ink;dot.setAttribute('aria-hidden','true');if(session.draft.colorId===id)dot.textContent='✓';b.append(dot);colors.append(b);
    }
    content.append(colors);
    const error=el('p','mae-error');error.setAttribute('role','alert');content.append(error);
    content.append(button('Готово','primary mae-done',()=>finish(true)));
  }
  function renderLibrary(content){
    const grid=el('div','mae-library');grid.setAttribute('role','group');grid.setAttribute('aria-label','Бібліотека іконок');
    for(const icon of catalogue())grid.append(iconChoice({id:icon.id},true));content.append(grid);
  }
  function renderEmoji(content){
    content.append(el('p','mae-help','Виберіть емодзі або введіть свій із клавіатури.'));
    const grid=el('div','mae-emojis');for(const emoji of emojis)grid.append(iconChoice({emoji}));content.append(grid);
    const label=el('label','mae-emoji-label','Свій емодзі');label.htmlFor='mae-custom-emoji';content.append(label);
    const input=el('input','inp mae-custom-emoji');input.id='mae-custom-emoji';input.type='text';input.autocomplete='off';input.spellcheck=false;input.placeholder='Наприклад, 🐈‍⬛';input.setAttribute('aria-describedby','mae-emoji-error');
    let composing=false;
    const validate=()=>{if(composing)return;const valid=MoneyAppearance.validateEmoji(input.value);input.setAttribute('aria-invalid',String(Boolean(input.value)&&!valid));error.textContent=input.value&&!valid?'Вкажіть лише один емодзі без тексту.':'';use.disabled=!valid;};
    input.addEventListener('compositionstart',()=>{composing=true;});input.addEventListener('compositionend',()=>{composing=false;validate();});input.addEventListener('input',validate);
    input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing&&!composing){event.preventDefault();if(MoneyAppearance.validateEmoji(input.value))selectEmoji(input.value);else validate();}});
    const error=el('p','mae-error');error.id='mae-emoji-error';error.setAttribute('role','alert');
    const use=button('Використати емодзі','primary mae-use-emoji',()=>selectEmoji(input.value));use.disabled=true;
    content.append(input,error,use);
  }
  function render(){
    if(!session)return;
    const previousView=dialog.dataset.view,previousHeight=dialog.open?dialog.getBoundingClientRect().height:0;
    resizeAnimation?.cancel();resizeAnimation=null;
    const tone=MoneyAppearance.toneFor(session.draft.colorId);dialog.style.setProperty('--mae-tone',tone.ink);
    const dragZone=el('div','mae-drag-zone');dragZone.setAttribute('aria-hidden','true');dragZone.append(el('span','mae-handle'));
    const content=el('div','mae-content');content.append(header());
    if(session.view==='main')renderMain(content);else if(session.view==='library')renderLibrary(content);else renderEmoji(content);
    dialog.dataset.view=session.view;dialog.replaceChildren(dragZone,content);dialog.scrollTop=0;
    if(previousHeight&&previousView!==session.view&&dialog.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){const nextHeight=dialog.getBoundingClientRect().height;resizeAnimation=dialog.animate([{height:previousHeight+'px'},{height:nextHeight+'px'}],{duration:180,easing:'ease-out'});}
  }
  return Object.freeze({open,close:()=>finish(false),isOpen:()=>!!session});
})();
