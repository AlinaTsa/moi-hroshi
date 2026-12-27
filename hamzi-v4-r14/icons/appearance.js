/* Pure appearance compatibility for prototype v4. Never reads or writes storage. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MoneyAppearance = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
  const aliases = Object.freeze({home:'goal-house',laptop:'goal-laptop',plane:'goal-flight',car:'goal-car'});
  const goalColors = {home:1,laptop:2,phone:5,plane:3,shield:6,car:4,shoes:7};
  const accountIcons = {cash:'account-wallet',bank:'account-bank',dep:'account-safe',savings:'account-coins',other:'account-wallet'};
  const sampleIds = ['goal-house','goal-laptop','goal-flight','goal-car','account-wallet','account-coins','account-bank','account-safe','system-transfer','system-eye','system-settings','system-search','system-goals','system-forecast','system-more'];
  const legacyIds = ['home','laptop','plane','car','phone','shield','shoes','cash','bank','dep','savings','biz','investment','crypto','other'];
  const importedIds=Object.freeze(['travel','house','car','education','health','gift','wedding','family','devices','shopping','restaurant','entertainment','savings','investment','goal','wallet','cash','banknotes','coins','card','bank','deposit','vault','income','contactless','online-banking','uah','usd','eur','gbp','briefcase','crypto'].map(id=>'pack-'+id));
  const validIcons = new Set(sampleIds.concat(legacyIds,importedIds));
  const tones = Object.freeze({
    violet:Object.freeze({label:'Фіолетовий',ink:'#D6BBEF',tint:'#362344',fill:'#241831'}),
    mint:Object.freeze({label:'М’ятний',ink:'#A1E5D1',tint:'#254A40',fill:'#18342F'}),
    rose:Object.freeze({label:'Рожевий',ink:'#E6B0DE',tint:'#573049',fill:'#35203A'}),
    gold:Object.freeze({label:'Золотий',ink:'#E6BF76',tint:'#4A3825',fill:'#30251B',renderFill:'#352B1C'}),
    blue:Object.freeze({label:'Блакитний',ink:'#AEC8F4',tint:'#293D58',fill:'#1B293D',renderInk:'#ADCAF0',renderFill:'#1D2A3D'}),
    'lavender':Object.freeze({label:'Лавандовий',ink:'#C5A5F0',tint:'#33253F',fill:'#241B30'}),
    'orchid':Object.freeze({label:'Орхідейний',ink:'#E6A0DF',tint:'#40253F',fill:'#2D1C2F'}),
    'mint-2026':Object.freeze({label:'М’ятний',ink:'#82DFC0',tint:'#203B35',fill:'#172E29'}),
    'sapphire':Object.freeze({label:'Сапфіровий',ink:'#8FB9F4',tint:'#24344D',fill:'#1B283B'}),
    'gold-2026':Object.freeze({label:'Золотий',ink:'#E5C17F',tint:'#3D3324',fill:'#2D261C'}),
    'coral':Object.freeze({label:'Кораловий',ink:'#EBA08D',tint:'#422C2B',fill:'#30201F'}),
    'sage':Object.freeze({label:'Шавлієвий',ink:'#A8CF8D',tint:'#2C3927',fill:'#212B1D'}),
    'turquoise':Object.freeze({label:'Бірюзовий',ink:'#8ACDD9',tint:'#23383E',fill:'#1B2A30'}),
    'rose-2026':Object.freeze({label:'Рожевий',ink:'#E4A2BC',tint:'#3F2935',fill:'#2D1E28'}),
    'iris':Object.freeze({label:'Ірисовий',ink:'#A49CE8',tint:'#2F2B43',fill:'#231F33'}),
    'silver':Object.freeze({label:'Срібний',ink:'#C4C9D6',tint:'#32343D',fill:'#252730'}),
    'copper':Object.freeze({label:'Мідний',ink:'#D7AB8B',tint:'#3A2D27',fill:'#2A221F'})
  });
  const pickerTones=Object.freeze(Object.fromEntries(['lavender','orchid','mint-2026','sapphire','gold-2026','coral','sage','turquoise','rose-2026','iris','silver','copper'].map(id=>[id,tones[id]])));
  const legacyTone = id => /^legacy-[1-8]$/.test(id || '');
  const canonical = id => aliases[id] || id;
  function toneFor(id) {
    if (own(tones,id)) return tones[id];
    if (legacyTone(id)) {
      const n=id.slice(-1);
      return {label:'Поточний колір',ink:'var(--g'+n+')',tint:'var(--t'+n+')',fill:'var(--t'+n+')'};
    }
    return tones.violet;
  }
  const emojiPattern=/^(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*(?:[\u{E0020}-\u{E007E}]+\u{E007F})?)$/u;
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('uk',{granularity:'grapheme'}):null;
  function validateEmoji(value){
    if(typeof value!=='string'||!value||value.length>64||!emojiPattern.test(value))return false;
    return !segmenter||Array.from(segmenter.segment(value)).length===1;
  }
  function validateAppearance(value) {
    if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.colorId!=='string'||!(own(tones,value.colorId)||legacyTone(value.colorId)))return false;
    const type=value.symbolType||'icon';
    return type==='emoji'?validateEmoji(value.emoji):type==='icon'&&typeof value.iconId==='string'&&validIcons.has(value.iconId);
  }
  function normalizeAppearance(value){
    if(!validateAppearance(value))throw new Error('Виберіть одну іконку або один емодзі та колір із палітри.');
    return value.symbolType==='emoji'?{symbolType:'emoji',emoji:value.emoji,colorId:value.colorId}:{symbolType:'icon',iconId:value.iconId,colorId:value.colorId};
  }
  function legacyColor(n) { return 'legacy-'+(Number.isInteger(n)&&n>=1&&n<=8?n:1); }
  function resolve(entity, fallback) {
    const appearance=entity && entity.appearance;
    // Preserve unknown identifiers for forward compatibility; renderer owns its safe fallback.
    return {iconId:typeof appearance?.iconId==='string'?appearance.iconId:fallback.iconId,
      colorId:typeof appearance?.colorId==='string'?appearance.colorId:fallback.colorId};
  }
  function resolveGoal(goal) {
    const g=goal || {};
    return resolve(g,{iconId:canonical(g.icon || 'home'),colorId:legacyColor(goalColors[g.icon] || 1)});
  }
  function resolveAccount(account) {
    const a=account || {},type=a.type || 'other';
    const appearance=a.appearance;
    if(appearance?.symbolType==='emoji')return {symbolType:'emoji',emoji:appearance.emoji,colorId:appearance.colorId};
    return {symbolType:'icon',...resolve(a,{iconId:accountIcons[type] || type,colorId:legacyColor(a.color)})};
  }
  function migrateLegacy(store) {
    if (!store || ![1,2].includes(store.schemaVersion) || !store.base ||
      !Array.isArray(store.base.accounts) || !Array.isArray(store.base.goals) || !Array.isArray(store.events)) {
      throw new Error('Непідтримуваний формат даних прототипу.');
    }
    const next=clone(store);
    if (next.schemaVersion===2) return next;
    const accountState=new Map(),goalState=new Map();
    next.base.accounts.forEach(account=>{
      if (!own(account,'appearance')) account.appearance=resolveAccount(account);
      accountState.set(account.id,clone(account));
    });
    next.base.goals.forEach(goal=>{
      if (!own(goal,'appearance')) goal.appearance=resolveGoal(goal);
      goalState.set(goal.id,clone(goal));
    });
    next.events.forEach(event=>{
      if(event.type==='account-create' && event.accountData) {
        if(!own(event.accountData,'appearance')) event.accountData.appearance=resolveAccount(event.accountData);
        if(!event.void) accountState.set(event.accountData.id,clone(event.accountData));
      }
      if(event.type==='goal-create' && event.goal) {
        if(!own(event.goal,'appearance')) event.goal.appearance=resolveGoal(event.goal);
        if(!event.void) goalState.set(event.goal.id,clone(event.goal));
      }
      if(event.type==='goal-settings' && event.changes) {
        const changes=event.changes,previous=goalState.get(event.goalId)||{};
        // In v1 a changed icon also changed its palette. Unrelated settings must not reset it.
        if(own(changes,'icon') && !own(changes,'appearance')) changes.appearance=resolveGoal({icon:changes.icon});
        if(!event.void) goalState.set(event.goalId,Object.assign({},previous,changes));
      }
      if(event.type==='account-settings' && event.changes) {
        const changes=event.changes,previous=accountState.get(event.account)||{};
        if((own(changes,'type')||own(changes,'color')) && !own(changes,'appearance')) {
          const oldAppearance=resolveAccount(previous),legacy=resolveAccount(Object.assign({},previous,changes,{appearance:undefined}));
          changes.appearance={iconId:own(changes,'type')?legacy.iconId:oldAppearance.iconId,
            colorId:own(changes,'color')?legacy.colorId:oldAppearance.colorId};
        }
        if(!event.void) accountState.set(event.account,Object.assign({},previous,changes));
      }
    });
    next.schemaVersion=2;
    return next;
  }
  function migrate(store){
    if(!store||![1,2,3].includes(store.schemaVersion)||!store.base||!Array.isArray(store.base.accounts)||!Array.isArray(store.base.goals)||!Array.isArray(store.events))throw new Error('Непідтримуваний формат даних прототипу.');
    if(store.schemaVersion===3)return clone(store);
    const next=migrateLegacy(store);
    const upgrade=appearance=>appearance&&typeof appearance==='object'&&!Array.isArray(appearance)?{symbolType:'icon',...appearance}:appearance;
    for(const account of next.base.accounts)account.appearance=upgrade(account.appearance||resolveAccount(account));
    for(const event of next.events){
      if(event.type==='account-create'&&event.accountData)event.accountData.appearance=upgrade(event.accountData.appearance||resolveAccount(event.accountData));
      if(event.type==='account-settings'&&event.changes&&own(event.changes,'appearance'))event.changes.appearance=upgrade(event.changes.appearance);
    }
    next.schemaVersion=3;
    return next;
  }
  return Object.freeze({migrate,validateAppearance,validateEmoji,normalizeAppearance,resolveGoal,resolveAccount,tones,pickerTones,toneFor,aliases,importedIds});
});
