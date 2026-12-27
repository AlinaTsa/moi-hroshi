/* Shared SVG component for v4; local catalogue only. */
window.MoneyIcons=(()=>{
 const aliases={home:'goal-house',laptop:'goal-laptop',plane:'goal-flight',car:'goal-car',cash:'account-wallet',bank:'account-bank',dep:'account-safe',savings:'account-coins',swap:'system-transfer',eye:'system-eye',search:'system-search',settings:'system-settings',tabHome:'goal-house',tabAcc:'account-wallet',tabGoal:'system-goals',tabFc:'system-forecast',tabMore:'system-more'};
 function palette(){return Object.fromEntries(Object.entries(window.MoneyAppearance?.tones||{}).map(([id,tone])=>[id,[tone.renderInk||tone.ink,tone.renderFill||tone.fill]]));}
 function find(id){return MoneyIconSamples.concat(window.MoneyImportedIcons||[]).find(x=>x.id===(aliases[id]||id));}
 function render(id,size=24,colorId){const item=find(id);if(!item)return null;const px=Number.isFinite(Number(size))?Math.max(12,Math.min(64,Number(size))):24;const appearance=window.MoneyAppearance;const rawTone=colorId&&appearance?appearance.toneFor(colorId):null;const tone=rawTone?[rawTone.renderInk||rawTone.ink,rawTone.renderFill||rawTone.fill]:null;return '<svg class="money-icon" width="'+px+'" height="'+px+'" viewBox="'+(item.viewBox||'0 0 24 24')+'" fill="none" aria-hidden="true"'+(tone?' style="--icon-stroke:'+tone[0]+';--icon-fill:'+tone[1]+';color:'+tone[0]+'"':'')+'>'+item.paths+'</svg>';}
 function renderAppearance(value,size=24){
   const appearance=value&&typeof value==='object'?value:{iconId:'account-wallet',colorId:'lavender'},px=Math.max(12,Math.min(64,Number(size)||24));
   if(appearance.symbolType==='emoji'&&window.MoneyAppearance.validateEmoji(appearance.emoji)){
     const text=appearance.emoji.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
     return '<span class="money-emoji" aria-hidden="true" style="width:'+px+'px;height:'+px+'px;font-size:'+px*.9+'px">'+text+'</span>';
   }
   return render(appearance.iconId,px,appearance.colorId)||render('account-wallet',px,appearance.colorId);
 }
 return {render,renderAppearance,find,aliases,get tones(){return palette();}};
})();
