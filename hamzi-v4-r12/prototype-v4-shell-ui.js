/* Local interactive design experiment. No access to the production storage key. */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
(function () {
  'use strict';
  const E = MoneyV3, query=new URLSearchParams(location.search), readyDemo=query.has('demo-ready'), KEY = readyDemo?'money-prototype-v4-ready-demo':query.has('demo-icons')?'money-prototype-v4-icons-demo':query.has('demo-six') ? 'money-prototype-v4-six-demo' : 'money-prototype-v4-shell';
  const $ = id => document.getElementById(id);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
  const demoMode=readyDemo||query.has('demo-icons')||query.has('demo-six');
  const seed=E.seed(false,today());
  if(!demoMode){
    seed.base={accounts:[],goals:[],salary:null,cats:[]};
    seed.onboarding='welcome';
    seed.currency='UAH';
  }
  let store = E.migrate(MoneyAppearance.migrate(seed));
  if(readyDemo){
    store=E.append(store,{type:'income',account:'wise',currency:'USD',amount:75000,note:'Оплата проєкту'});
    store=E.append(store,{type:'expense',account:'wise',currency:'USD',amount:12500,note:'Продукти'});
    store=E.append(store,{type:'expense',account:'cash',currency:'USD',amount:2400,note:'Транспорт'});
  }
  let p, storageWarning = '', appearanceWriteBlocked=false, storedRaw=null;
  try {
    const raw=storedRaw=localStorage.getItem(KEY);
    if(raw){
      const parsed=JSON.parse(raw);
      if(![1,2,3].includes(parsed.schemaVersion)||!parsed.base||!Array.isArray(parsed.events))throw new Error('Непідтримувані дані');
      E.project(parsed);
      store=E.migrate(MoneyAppearance.migrate(parsed));
      if(!parsed.nominalGoals||parsed.schemaVersion<3){
        try{let backupKey=KEY+'-before-hamzi';const existing=localStorage.getItem(backupKey);if(existing&&existing!==raw)backupKey+='-'+Date.now();if(localStorage.getItem(backupKey)!==raw)localStorage.setItem(backupKey,raw);if(localStorage.getItem(backupKey)!==raw)throw new Error('Резервування недоступне');store.migrationBackup=backupKey;}
        catch(_){appearanceWriteBlocked=true;storageWarning='Не вдалося зберегти резервну копію. Зміни доступні лише у цій вкладці; початкові дані не перезаписуються.';}
      }
    }
  } catch (_) { appearanceWriteBlocked=true;storageWarning='Не вдалося прочитати збережені дані. Початкові дані не перезаписуватимуться.'; }

  if(!['b','d','e','f','g'].includes(store.look))store={...store,look:'b'};
  let route = 'home', params = {}, toast = '', period = 12, overlay = null;
  let lastTab = 'home';
  let toastTimer;
  const accountForms = ['income','quick','transfer','edit-balance','account-new','purchase','debt-payment','goal-new','income-schedule'];
  const VIEW_KEY = KEY+'-view';
  let openSwipeId = null, swipe = null, suppressSwipeClickUntil = 0, deleteAccountId = null;
  const cryptoNames={USDT:'Tether',USDC:'USD Coin',BTC:'Bitcoin',ETH:'Ethereum',SOL:'Solana',BNB:'BNB',XRP:'XRP',TON:'Toncoin'};
  const cryptoCodes=Object.keys(cryptoNames);
  const symbols = {USD:'$',EUR:'€',UAH:'₴',GBP:'£',PLN:'zł',JPY:'¥',CHF:'CHF',CZK:'Kč',SEK:'kr',NOK:'kr',DKK:'kr',CAD:'CA$',AUD:'A$'};
  function currencyMark(code) {
    if(!code)return '';
    if(Object.hasOwn(cryptoNames,code))return code;
    if(!Object.hasOwn(symbols,code)){
      const parts=new Intl.NumberFormat('uk-UA',{style:'currency',currency:code,currencyDisplay:'narrowSymbol'}).formatToParts(0);
      symbols[code]=parts.find(part=>part.type==='currency')?.value||code;
    }
    return symbols[code];
  }
  const currencyNames = new Intl.DisplayNames(['uk'], {type:'currency'});
  const englishCurrencyNames = new Intl.DisplayNames(['en'], {type:'currency'});
  const currencyName = code => (cryptoNames[code]||(code==='USD'?'долар США':currencyNames.of(code)));
  const currencyLabel = code => {
    const name = currencyName(code);
    return name[0].toLocaleUpperCase('uk-UA')+name.slice(1)+' ('+code+')';
  };
  function matchesCurrency(code, query) {
    const english = cryptoNames[code]||englishCurrencyNames.of(code);
    const words = (currencyName(code)+' '+english+' '+code).toLocaleLowerCase('uk-UA').split(/[^\p{L}\p{N}]+/u);
    return query.trim().toLocaleLowerCase('uk-UA').split(/\s+/).every(term=>words.some(word=>word.startsWith(term)));
  }
  store.rates = {...E.seed().rates,...store.rates};
  const names = {cash:'Готівка',bank:'Банківський рахунок',dep:'Депозит',savings:'Ощадний рахунок',biz:'Бізнес / ФОП',investment:'Інвестиційний рахунок',crypto:'Криптовалюта',other:'Інше'};
  const types = Object.keys(names);
  const currencies = Object.keys(store.rates);
  const currenciesForType = type => type==='crypto'?cryptoCodes:currencies.filter(code=>!cryptoCodes.includes(code));
  const money = (n,c) => MoneyHomeMetrics.formatMinor(n,c,currencyMark(c));
  const shown = (n,currency=store.currency) => money(Math.round(n/store.rates[currency]),currency);
  const homeMoney=(n,c)=>MoneyHomeMetrics.formatHomeMinor(n,c,currencyMark(c));
  const homeShown=(n,currency=store.currency)=>homeMoney(n/store.rates[currency],currency);
  const val = id => {
    const field = $(id);
    return field?.value || '';
  };
  const amount = value => { const text=String(value).trim().replace(/\s/g,'').replace(',','.'); if (!/^\d+(\.\d{0,2})?$/.test(text)) throw new Error('Введіть суму цифрами, наприклад 1500 або 1500,50.'); const n=Math.round(Number(text)*100); if (!Number.isSafeInteger(n) || n > 1e13) throw new Error('Сума завелика для прототипу.'); return n; };
  const dateLabel = d => new Date(d+'T12:00:00').toLocaleDateString('uk-UA',{day:'numeric',month:'short',year:'numeric'});
  const monthLabel = d => new Date(d.slice(0,7)+'-01T12:00:00').toLocaleDateString('uk-UA',{month:'long',year:'numeric'});
  const aBy = id => p.accounts.find(a=>a.id===id);
  const gBy = id => p.goals.find(g=>g.id===id);
  const options = (list, current, label) => list.map(x=>'<option value="'+esc(typeof x==='string'?x:x.id)+'" '+((typeof x==='string'?x:x.id)===current?'selected':'')+'>'+esc(label?label(x):x)+'</option>').join('');
  const field = (id,label,value,kind='text',extra='') => '<div class="fld"><label for="'+id+'">'+label+'</label><input class="inp" id="'+id+'" name="'+id+'" type="'+kind+'" value="'+esc(value)+'" '+extra+'></div>';
  const select = (id,label,html) => '<div class="fld"><label for="'+id+'">'+label+'</label><select class="inp" id="'+id+'" name="'+id+'">'+html+'</select></div>';
  const toggle = (id,label,on,sub='') => '<label class="toggle-label" for="'+id+'"><span>'+label+(sub?'<small>'+sub+'</small>':'')+'</span><input class="switch" type="checkbox" id="'+id+'" name="'+id+'" '+(on?'checked':'')+'></label>';
  const button = (label,action,id='',cls='second',extra='') => '<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+esc(id)+'" '+extra+'>'+label+'</button>';
  const row = (title, sub, right, action, id) => (action?'<button type="button" class="row" data-action="'+action+'" data-id="'+esc(id)+'">':'<div class="row">')+'<span class="l"><span>'+title+(sub?'<small>'+sub+'</small>':'')+'</span></span><span class="r">'+right+'</span>'+(action?'</button>':'</div>');
  const form = (action,html,submit='Зберегти') => '<form class="form" data-form="'+action+'">'+html+'<div class="error" id="form-error" role="alert"></div><button class="primary" type="submit">'+submit+'</button></form>';
  function persist(next) {
    E.project(next);
    if(appearanceWriteBlocked)throw new Error(storageWarning||'Збереження заблоковане для захисту даних.');
    if(localStorage.getItem(KEY)!==storedRaw)throw new Error('Дані вже оновлено в іншій вкладці. Перезавантажте сторінку.');
    const serialized=JSON.stringify(next);
    localStorage.setItem(KEY,serialized);
    storedRaw=serialized;
    store=next;
  }
  function commit(event,msg) { const next=E.append(store,event);
    if(event.type==='account-create'&&store.onboarding==='account')next.onboarding='goal';
    persist(next); toast=msg||'Збережено'; }
  function go(next, data={}, notice='') { route=next; params=data; toast=notice; overlay=null; if (['home','accounts','goals','forecast','more'].includes(next)) lastTab=next; render(); $('view').scrollTop=0; }
  function header(title, back) { return '<div class="head">'+(back?button(ic('left'),'go',back,'back','aria-label="Назад"'):'')+'<h1 tabindex="-1">'+title+'</h1></div>'; }
  function curCtl(codes=currencies, selected=store.currency, action='set-currency', label='Валюта підсумку') {
    if(!codes.length)return '';
    return '<details class="curctl"><summary class="cur-btn" aria-label="'+label+'">'+esc(selected?currencyMark(selected):'Усі')+ic('chev',16)+'</summary><div class="menu" role="menu">'+
      codes.map(c=>'<button type="button" role="menuitemradio" aria-checked="'+(selected===c)+'" data-action="'+action+'" data-id="'+esc(c)+'"><span>'+esc(c?currencyLabel(c):'Усі валюти')+'</span><span style="color:var(--muted)">'+esc(currencyMark(c))+'</span></button>').join('')+'</div></details>';
  }
  function usedCurrencies() {
    return [...new Set(p.accounts.filter(a=>!a.archived&&!a.deleted).flatMap(a=>Object.keys(a.balances)))];
  }
  function sizeClass(text,base) { return base+(String(text).length>11?' sm':''); }
  function allocationCard() {
    const accounts=activeAccounts().map(account=>({
      account,
      value:E.value(account.balances,store.rates),
      color:MoneyAppearance.toneFor(MoneyAppearance.resolveAccount(account).colorId).ink
    }));
    if(!accounts.length)return '';
    const positive=accounts.filter(entry=>entry.value>0);
    const total=positive.reduce((sum,entry)=>sum+entry.value,0);
    const bar=total?'<div class="bar" aria-hidden="true">'+positive.map(entry=>
      '<span style="width:'+(100*entry.value/total)+'%;background:'+entry.color+'"></span>').join('')+'</div>':'';
    const items=accounts.map(({account,value,color})=>{
      const amount=homeShown(value);
      return '<button type="button" class="home-account" data-action="account" data-id="'+esc(account.id)+'">'+
        '<span class="pl-n"><i aria-hidden="true" style="background:'+color+'"></i><span class="home-account-name">'+esc(account.name)+'</span></span>'+
        '<span class="'+sizeClass(amount,'pl-a')+'">'+amount+'</span></button>';
    }).join('');
    return '<section class="card mystic-allocation" aria-label="Рахунки">'+bar+'<div class="two">'+items+'</div></section>';
  }
  function fundsCard() { const total=E.total(p,store.rates), saved=E.pool(p,store.rates), free=total-saved, displayedFree=Math.max(0,free), ratio=total?Math.max(0,Math.min(100,free/total*100)):0; return '<div class="card"><div class="bar"><span style="width:'+ratio+'%;background:var(--accent)"></span><span style="width:'+(100-ratio)+'%;background:var(--g3)"></span></div><div class="two"><div><div class="pl-n"><i style="background:var(--accent)"></i>Вільні гроші</div><div class="'+sizeClass(homeShown(displayedFree),'big-a')+(displayedFree<0?' negative':'')+'">'+homeShown(displayedFree)+'</div></div><div><div class="pl-n"><i style="background:var(--g3)"></i>Відкладено на цілі</div><div class="'+sizeClass(homeShown(saved),'big-a')+'">'+homeShown(saved)+'</div></div></div></div>'+(free<-.1?'<div class="warn">Нестача забезпечення цілей: '+homeShown(-free)+'. Оцінка накопичень перевищує капітал.</div>':''); }
  function summary(withOverview) {
    const total=E.total(p,store.rates), text=homeShown(total); let change=0;
    p.history.filter(e=>!e.void&&!e.superseded&&e.date.slice(0,7)===store.date.slice(0,7)).forEach(e=>{if(e.type==='month'&&e.salary)change+=e.salary.amount*store.rates[e.salary.currency];else if(e.type==='transfer')change+=e.received*store.rates[e.toCurrency]-(e.amount+(e.fee||0))*store.rates[e.currency];else if(e.currency)change+=(e.delta||0)*store.rates[e.currency];});
    const balanceTypes=new Set(['income','expense','balance','month-total','transfer','account-create','account-remove','reconcile','purchase','purchase-part','purchase-credit','debt-payment','month']);
    const dates=[...p.accounts.map(a=>a.checked),...p.history.filter(e=>!e.void&&!e.superseded&&balanceTypes.has(e.type)).map(e=>e.date)].filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d||''));
    const updated=dates.sort().at(-1);
    const line='<div class="sub">'+(updated?'Оновлено '+new Date(updated+'T12:00:00').toLocaleDateString('uk-UA'):'Ще немає оновлень')+'</div>';
    const currencyControl=withOverview?'':curCtl();
    const label='<span class="lbl">Загальний капітал</span>';
    const amount='<div class="total'+(text.length>13?' xs':text.length>10?' sm':'')+'">'+text+'</div>';
    return '<div><div class="hero-row">'+label+currencyControl+'</div>'+amount+line+'</div>'+(p.goals.some(E.live)?fundsCard():'');
  }
  function renderAccountAppearance(value,size=24){
    if(value.symbolType==='emoji')return MoneyIcons.renderAppearance(value,size);
    return ic(value.iconId,size,null,value.colorId);
  }
  function editAccountAppearance(value,accountType,trigger,onApply){
    MoneyAppearanceEditor.open({value,accountType,trigger,onApply,renderSymbol:renderAccountAppearance});
  }
  function accountCard(a, currency) {
    return '<div class="swipe-account" data-swipe-id="'+a.id+'"><button type="button" class="swipe-trash" data-action="delete-account-dialog" data-id="'+a.id+'" tabindex="-1" aria-hidden="true" aria-label="Видалити рахунок '+esc(a.name)+'"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg></button><button type="button" class="acc swipe-body" data-action="account" data-id="'+a.id+'"><span class="acc-top"><span class="acc-ico" style="background:'+MoneyAppearance.toneFor(MoneyAppearance.resolveAccount(a).colorId).tint+'">'+renderAccountAppearance(MoneyAppearance.resolveAccount(a),24)+'</span><span class="acc-n"><b>'+esc(a.name)+'</b><small>'+names[a.type]+'</small></span><span class="acc-t">'+shown(E.value(a.balances,store.rates),currency)+'</span></span><span class="chips">'+Object.entries(a.balances).map(([c,n])=>'<span class="cc">'+money(n,c)+'</span>').join('')+'</span></button></div>';
  }
  function appearanceFields(prefix,kind,item) {
    const current=!item?{iconId:kind==='goal'?'goal-house':'account-wallet',colorId:'lavender'}:kind==='goal'?MoneyAppearance.resolveGoal(item):MoneyAppearance.resolveAccount(item);
    const selected=current.iconId, color=current.colorId;
    const entries=MoneyIconSamples.filter(icon=>icon.group===(kind==='goal'?'Цілі':'Рахунки'));
    const extra=!entries.some(icon=>icon.id===selected)?'<button type="button" class="appearance-choice" data-action="appearance-icon" data-prefix="'+prefix+'" data-id="'+esc(selected)+'" aria-label="Поточна іконка" aria-pressed="true">'+ic(selected,24)+'</button>':'';
    const colors=Object.fromEntries(Object.entries(MoneyAppearance.pickerTones).map(([id,tone])=>[id,tone.label]));if(!Object.hasOwn(colors,color))colors[color]=MoneyAppearance.toneFor(color).label+' · поточний';
    return '<input type="hidden" id="'+prefix+'-icon" value="'+esc(selected)+'"><input type="hidden" id="'+prefix+'-color" value="'+esc(color)+'">'+
      '<details class="appearance-picker"><summary><span id="'+prefix+'-icon-preview">'+ic(selected,24,null,color)+'</span>Іконка</summary><input class="inp appearance-search" type="search" placeholder="Пошук іконки" aria-label="Пошук іконки" data-appearance-search="'+prefix+'"><div class="appearance-icons">'+extra+entries.map(icon=>'<button type="button" class="appearance-choice" data-action="appearance-icon" data-prefix="'+prefix+'" data-id="'+icon.id+'" data-label="'+esc(icon.label.toLocaleLowerCase('uk-UA'))+'" aria-label="'+esc(icon.label)+'" aria-pressed="'+(selected===icon.id)+'">'+ic(icon.id,24,null,color)+'</button>').join('')+'</div></details>'+
      '<div><div class="appearance-caption">Колір</div><div class="appearance-colors" role="group" aria-label="Колір іконки">'+Object.entries(colors).map(([id,label])=>'<button type="button" class="appearance-color" data-action="appearance-color" data-prefix="'+prefix+'" data-id="'+id+'" aria-label="'+label+'" aria-pressed="'+(color===id)+'" style="--tone:'+MoneyAppearance.toneFor(id).ink+'"><i aria-hidden="true"></i></button>').join('')+'</div></div>';
  }
  document.addEventListener('input',event=>{const prefix=event.target.dataset.appearanceSearch;if(!prefix)return;const query=event.target.value.trim().toLocaleLowerCase('uk-UA');document.querySelectorAll('[data-action="appearance-icon"][data-prefix="'+prefix+'"]').forEach(button=>button.hidden=!!query&&!(button.dataset.label||'').includes(query));});
  function appearanceValue(prefix){let appearance={iconId:val(prefix+'-icon'),colorId:val(prefix+'-color')};if(prefix==='a')appearance=val('a-symbol-type')==='emoji'?{symbolType:'emoji',emoji:val('a-emoji'),colorId:val('a-color')}:{symbolType:'icon',...appearance};if(!MoneyAppearance.validateAppearance(appearance))throw new Error('Виберіть іконку та колір із переліку.');return appearance;}
  function goalPalette(g) { if(g.appearance){const tone=MoneyAppearance.toneFor(g.appearance.colorId);return {ink:tone.ink,tint:tone.tint};}const n={home:1,laptop:2,phone:5,plane:3,shield:6,car:4,shoes:7}[g.icon]||1; return {ink:'var(--g'+n+')',tint:'var(--t'+n+')'}; }
  function goalCard(g,small) {
    const color=goalPalette(g);
    if (!E.live(g)) { const purchase=p.history.find(e=>!e.void&&['purchase','purchase-credit'].includes(e.type)&&e.goalId===g.id); return '<button type="button" class="goal" data-action="goal" data-id="'+g.id+'"><span class="g-top"><span class="g-ico" style="background:'+color.tint+';color:'+color.ink+'">'+ic(MoneyAppearance.resolveGoal(g).iconId,26,null,MoneyAppearance.resolveGoal(g).colorId)+'</span><span class="g-name"><b>'+esc(g.name)+'</b><small>'+(purchase?'Куплено за '+money(purchase.amount,purchase.currency):'Кошти повернуто у вільні')+'</small></span><span class="badge">Завершено</span></span></button>'; }
    const saved=E.saved(g,store.rates), progress=MoneyHomeMetrics.percent(saved+(g.paid||0),g.target), percent=progress.label, plan=g.monthly?money(g.monthly,g.currency)+' щомісяця':'Внески вручну';
    return '<button type="button" class="goal'+(g.status==='paused'?' off':'')+'" data-action="goal" data-id="'+g.id+'"><span class="g-top"><span class="g-ico" style="background:'+color.tint+';color:'+color.ink+'">'+ic(MoneyAppearance.resolveGoal(g).iconId,26,null,MoneyAppearance.resolveGoal(g).colorId)+'</span><span class="g-name"><b>'+esc(g.name)+(g.pinned?' · Закріплено':'')+(saved>=E.goalRemaining(g)?' · Досягнута':'')+(g.status==='paused'?' <span class="badge">на паузі</span>':'')+'</b><small>'+(small?homeMoney(saved,g.currency):money(Math.round(saved),g.currency))+' з '+(small?homeMoney(g.target,g.currency):money(g.target,g.currency))+'</small></span><span class="g-pct" style="color:'+color.ink+'">'+percent+'%</span></span><span class="trk" style="--goal-ink:'+color.ink+'"><div class="bg"></div><div style="width:'+progress.exact+'%;background:'+color.ink+'"></div></span><span class="g-bot"><span>'+(g.protected?'🔒 ':'')+(small?plan:'ще '+money(Math.max(0,Math.round(g.target-(g.paid||0)-saved)),g.currency)+' · '+plan)+'</span><span class="when"><span style="color:'+color.ink+';display:flex">'+ic('cal',15)+'</span>'+etaText(g)+'</span></span></button>';
  }
  function etaText(g) { const months=E.eta(g,store.rates); if (!E.live(g)) return 'Завершено'; if (months===0) return 'Суму зібрано'; if (months===null) return g.status==='paused'?'На паузі':'Без прогнозу'; if(months>1200)return 'Понад 100 років'; const schedule=store.goalSchedules?.find(x=>x.goal===g.id)||goalSchedule(g,defaultGoalDay(p),store.date);
    const projected=HamziAutomation.forecastDate(schedule,store.date,months,store.automationOccurrences);
    return '≈ '+dateLabel(projected); }
  function home() {
    const goals=p.goals.filter(g=>E.live(g)&&g.status==='active').map((g,index)=>({g,index,percent:MoneyHomeMetrics.percent(E.saved(g,store.rates)+(g.paid||0),g.target).exact})).sort((a,b)=>Number(!!b.g.pinned)-Number(!!a.g.pinned)||b.percent-a.percent||a.index-b.index).map(item=>item.g);
    const withOverview=store.look==='b';
    const overview=summary(withOverview)+allocationCard();
    return (withOverview?'<section class="hamzi-overview" aria-label="Огляд капіталу">'+overview+'</section>':overview)+(goals.length?'<div class="sec home-goals-heading"><h2>Мої цілі</h2><span>'+goals.length+(goals.length===1?' активна':' активні')+'</span></div>'+goals.map(g=>goalCard(g,true)).join(''):button('Створити ціль','go','goal-new'))+
      (!activeAccounts().length?button('Додати рахунок','go','account-new'):'');
  }
  const plurals = new Intl.PluralRules('uk-UA');
  function counted(number, forms) {
    return number+' '+forms[plurals.select(number)];
  }
  function accounts() {
    const order={bank:0,cash:1,dep:2};
    const accounts=p.accounts.filter(a=>!a.archived&&!a.deleted).sort((a,b)=>(order[a.type]??3)-(order[b.type]??3));
    const codes=[...new Set(accounts.flatMap(a=>Object.keys(a.balances)))];
    const currency=store.currency;
    if(!codes.includes(currency))codes.unshift(currency);
    return '<div class="card accounts-overview"><div class="accounts-overview-heading"><span class="pl-n">Усього на рахунках</span>'+(store.look==='b'?'':curCtl(codes,currency))+'</div><div class="total sm">'+shown(E.total(p,store.rates),currency)+'</div><div class="sub">'+counted(accounts.length,{one:'рахунок',few:'рахунки',many:'рахунків'})+' · '+counted(usedCurrencies().length,{one:'валюта',few:'валюти',many:'валют'})+'</div></div>'+(usedCurrencies().some(x=>x!==currency)?'<p class="note">'+rateCaption()+'</p>':'')+accounts.map(account=>accountCard(account,currency)).join('')+button('Звірити залишки','go','reconcile','second')+button(ic('plus',18)+'<span>Додати рахунок</span>','go','account-new','ghost add-account-button')+(p.accounts.some(a=>a.archived&&!a.deleted)?'<div class="sec"><h2>Архів</h2></div><div class="list">'+p.accounts.filter(a=>a.archived&&!a.deleted).map(a=>row(esc(a.name),'Історія збережена','Відновити','restore-account',a.id)).join('')+'</div>':'');
  }
  const eventNames={correction:'Виправлення суми','goal-settled':'Ціль завершено без повторного списання','account-currency':'Валюти рахунку',reversal:'Скасування операції','rate-change':'Переоцінка за курсом','goal-move':'Перерозподіл накопичень','auto-goals':'Автоматичний внесок',reconcile:'Звірка залишків','goal-pin':'Пріоритет цілі','min-free':'Мінімальний вільний залишок',expense:'Витрата',income:'Дохід','month-total':'Витрати за місяць',balance:'Оновлення залишку',transfer:'Переказ',contribute:'Внесок у ціль',purchase:'Покупка цілі',month:'Зарплата та внески','goal-create':'Нова ціль','goal-settings':'Налаштування цілі','purchase-part':'Часткова оплата','purchase-credit':'Покупка в кредит','debt-payment':'Платіж за кредитом','goal-release':'Кошти звільнено','goal-unreserve':'Накопичення повернуто у вільні гроші','account-create':'Новий рахунок','salary-settings':'Розклад зарплати','account-settings':'Рахунок','account-remove':'Видалення рахунку'};
  const entryAccount = e => e.account || (e.type==='account-create'?e.accountData?.id:null);
  const initialAmounts = e => Object.entries(e.accountData?.balances||{});
  function historyRows(list,forGoal,accountId,historyCurrency='',staticRows=false) { return list.length?'<div class="list history-list">'+list.slice().reverse().map(e=>{
    let title=esc(e.note||eventNames[e.type])+(e.void?' · скасовано':''), sub=dateLabel(e.date)+(e.month?' · '+monthLabel(e.month):''), right=e.currency&&e.amount!==undefined?money(e.type==='balance'?e.amount:(e.type==='income'?e.amount:-e.amount),e.currency):ic('right',18);
    if(e.type==='correction')right=money(e.previous,e.currency)+' → '+money(e.corrected,e.currency);
    if(e.type==='reconcile')sub+=' · '+e.changes.filter(x=>!accountId||x.account===accountId).map(x=>esc(aBy(x.account)?.name)+' '+money(x.previous,x.currency)+' → '+money(x.amount,x.currency)).join(', ');
    if(e.type==='goal-move')right=money(e.amount,gBy(e.goalId).currency)+(e.to?' → '+money(e.received,e.toCurrency):'');
    if(e.type==='auto-goals')sub+=' · '+(e.contributions.map(x=>esc(gBy(x.goal)?.name)+' '+money(x.amount,x.currency)).join(', ')||'Пропущено');
    if(e.estimated)sub+=' · За розкладом';
    if(e.type==='contribute-mixed'){
      title='Внесок з кількох валют';
      sub+=' · '+Object.entries(e.amounts).map(([code,value])=>money(value,code)).join(' + ');
      right='≈ '+money(Math.round(E.value(e.amounts,e.rates)/e.rates[e.currency]),e.currency);
    }
    if(['purchase-part','purchase-credit','debt-payment'].includes(e.type)){
      title=esc(eventNames[e.type]);
      if(e.type==='purchase-credit')sub+=' · Борг '+money(e.debtAmount,gBy(e.goalId)?.currency||e.currency);
    }
    if(e.type==='goal-unreserve'){
      right=Object.entries(e.released||{}).map(([code,value])=>'<span class="initial-history-amount">'+money(value,code)+'</span>').join('');
    }
    if(e.type==='goal-settings'){
      const change=e.changes||{};
      sub+=' · '+(change.name!==undefined?'Назву або умови цілі змінено':
        change.protected!==undefined?(change.protected?'Накопичення захищено':'Захист вимкнено'):
        change.auto!==undefined?(change.auto?'Щомісячні внески увімкнено':'Щомісячні внески вимкнено'):
        change.status==='paused'?'Відкладання призупинено':'Відкладання продовжено');
      right='';
    }
    if(e.type==='income'&&e.amount>0)right='+'+right;
    if(e.autoConverted)sub+=' · '+money(e.sourceAmount,e.sourceCurrency)+' → '+money(e.amount,e.currency);
    if(['expense','purchase-part','purchase-credit','debt-payment'].includes(e.type)&&e.amount>0)right='−'+money(e.amount,e.currency);
    if(e.type==='account-create'){
      const balances=initialAmounts(e).filter(([c])=>!historyCurrency||c===historyCurrency);
      title=balances.length?'Початкові залишки':'Рахунок створено';
      if(!accountId)sub+=' · '+esc(e.accountData?.name||'');
      right=balances.map(([c,n])=>'<span class="initial-history-amount">'+money(n,c)+'</span>').join('');
    }
    if(e.type==='transfer'){
      const incoming=accountId===e.to;
      const other=aBy(incoming?e.account:e.to);
      if(e.account===e.to){
        title='Обмін валют';
        right='<span class="initial-history-amount">'+money(e.amount,e.currency)+'</span><span>→ '+money(e.received,e.toCurrency)+'</span>';
      } else {
        sub+=' · '+(incoming?'Звідки: ':'Куди: ')+esc(other?.name||'');
        right=incoming?money(e.received,e.toCurrency):money(e.amount,e.currency);
      }
    }
    if(e.type==='account-remove'){title=e.mode==='transfer'?'Переказ і видалення рахунку':'Рахунок видалено з обліку';sub+=' · '+esc(e.removedName||aBy(e.account)?.name||'');right=Object.entries(e.removedAmounts||{}).filter(([,n])=>n>0).map(([c,n])=>money(n,c)).join(' · ')||'0';}
    if(e.type==='balance'&&!e.void&&!e.asExpense){
      title='Залишок змінено';
      sub+=' · '+money(e.amount-e.delta,e.currency)+' → '+money(e.amount,e.currency);
      if(e.note)sub+=' · '+esc(e.note);
    }
    if(e.previousName!==undefined){
      title='Назву змінено';
      sub+=' · '+esc(e.previousName)+' → '+esc(e.changes.name);
    }
    if(e.revisions?.length) sub+=' · виправлено ('+e.revisions.length+')';
    if(e.type==='balance'&&e.estimatedExpense){title='Витрати за залишком';right='−'+money(e.estimatedExpense,e.currency);sub+=' · залишилось '+money(e.amount,e.currency);}
    if(forGoal){const share=e.cover?.find(r=>r.goal===forGoal);if(share){right=Object.entries(share.amounts).map(([c,n])=>'−'+money(n,c)).join(' + ');sub+=' · частина загальних витрат';}const c=e.contributions?.find(r=>r.goal===forGoal);if(c)right='+'+money(c.amount,c.currency);}
    return row(title,sub,right,staticRows||['account-create','contribute-mixed'].includes(e.type)?null:'event',e.id);
  }).join('')+'</div>':'<div class="card"><p class="note">Операцій ще немає.</p></div>'; }
  function accountScreen() {
    const a=aBy(params.id); if(!a) return accounts(); if(a.deleted) return header(esc(a.name),'accounts')+'<div class="info">Рахунок видалено з обліку. Його історія збережена.</div>'+historyRows(p.history.filter(e=>entryAccount(e)===a.id||e.changes?.some?.(x=>x.account===a.id)||e.to===a.id),null,a.id); const selected=params.currency||'', filter=params.filter||'all';
    const all=p.history.filter(e=>entryAccount(e)===a.id||e.changes?.some?.(x=>x.account===a.id)||e.to===a.id||(e.type==='month'&&e.salary&&e.salary.account===a.id));
    const entryCurrencies = e => e.type==='transfer' ? (e.account===e.to?[e.currency,e.toCurrency]:[e.account===a.id?e.currency:e.toCurrency])
      : [e.currency,e.salary?.currency,...(e.balances||[]).filter(x=>x.account===a.id).map(x=>x.currency),...Object.keys(e.removedAmounts||{}),...initialAmounts(e).map(([c])=>c)].filter(Boolean);
    const historyCurrencies = [...new Set([...Object.keys(a.balances),...all.flatMap(entryCurrencies)])];
    const historyCurrency = params.historyCurrency || '';
    const accountCodes=Object.keys(a.balances);
    const summaryCodes=[...new Set([...accountCodes,...usedCurrencies(),store.currency,'UAH'])];
    const savedCurrency=store.accountSummaryCurrencies?.[a.id];
    const summaryCurrency=summaryCodes.includes(savedCurrency)?savedCurrency:
      accountCodes.includes(store.currency)?store.currency:accountCodes[0]||store.currency;
    const list=all.filter(e=>!historyCurrency||entryCurrencies(e).includes(historyCurrency)).filter(e=>filter==='all'||(filter==='income'&&(e.type==='income'||e.salary))||(filter==='expense'&&(['expense','month-total','purchase','purchase-part','purchase-credit','debt-payment'].includes(e.type)||e.estimatedExpense))||(filter==='transfer'&&e.type==='transfer'));
    return '<div class="head">'+button(ic('left'),'go','accounts','back','aria-label="Назад"')+'<h1>'+esc(a.name)+'</h1>'+button(ic('dots'),'account-menu',a.id,'iconbtn','aria-label="Дії з рахунком"')+'</div><div><div class="sub" style="margin:0">'+names[a.type]+'</div><div class="account-total"><div class="total sm" style="font-size:36px">'+shown(E.value(a.balances,store.rates),summaryCurrency)+'</div>'+curCtl(summaryCodes,summaryCurrency,'account-summary-currency')+'</div></div>'+accountIncomeRows(a)+'<div class="bal" role="group" aria-label="Залишки за валютами">'+Object.entries(a.balances).map(([c,n])=>'<button type="button" data-action="account-currency" data-id="'+c+'" aria-pressed="'+(selected===c)+'"><small>'+c+'</small><b>'+money(n,c)+'</b></button>').join('')+'</div><div class="qa" style="grid-template-columns:repeat(4,minmax(0,1fr))">'+button(ic('plus')+'Додати','income',a.id,'','data-currency="'+selected+'"')+button(ic('subm')+'Зняти','quick',a.id,'','data-currency="'+selected+'"')+button(ic('swap')+'Переказати','transfer',a.id,'','data-currency="'+selected+'"')+button(ic('pencil')+'Редагувати','edit-balance',a.id,'','aria-label="Редагувати залишок" data-currency="'+selected+'"')+'</div><div class="sec"><h2>Історія операцій</h2>'+curCtl(['',...historyCurrencies],historyCurrency,'history-currency','Валюта операцій')+'</div>'+'<div class="scroll-x" role="group" aria-label="Фільтр операцій">'+[['all','Усі'],['income','Додано'],['expense','Знято'],['transfer','Перекази']].map(([id,n])=>button(n,'account-filter',id,'pill','aria-pressed="'+(filter===id)+'"')).join('')+'</div>'+historyRows(list,null,a.id,historyCurrency)+(a.checked?'<p class="note">Залишок звірено '+dateLabel(a.checked)+'.</p>':'');
  }
  function accountMenu() {
    const a=aBy(params.id);
    const schedules=p.history.filter(e=>e.type==='income'&&e.account===a.id&&e.repeat&&!e.void&&!store.stoppedIncome?.includes(e.id));
    const repeating=schedules.length?'<div class="sec"><h2>Регулярні надходження</h2></div><div class="list">'+
      schedules.map(e=>row(esc(e.note)+' · '+money(e.amount,e.currency),
        e.repeat.interval==='custom'?'Інтервал: '+e.repeat.days+' дн.':incomeRepeats[e.repeat.interval],'Вимкнути повторення','stop-income-repeat',e.id)).join('')+'</div>':'';
    return header(esc(a.name),'account')+'<div class="list">'+row('Налаштувати регулярне надходження','Зарплата, оренда або інший дохід',ic('right',18),'new-income-schedule',a.id)+row('Назва й тип рахунку','',ic('right',18),'rename-account',a.id)+row('Валюти рахунку','',ic('right',18),'account-currencies',a.id)+row('Іконка та колір','',ic('right',18),'account-appearance',a.id)+
      row('<span class="danger">Видалити рахунок</span>','Переказати гроші або прибрати суму з обліку',ic('right',18),'delete-account-dialog',a.id)+'</div>'+repeating;
  }
  function incomeScheduleDate(schedule) {
    const last=store.events.filter(event=>event.scheduleId===schedule.id).reduce((date,event)=>event.scheduledFor>date?event.scheduledFor:date,'');
    return IncomeSchedule.nextDate(schedule,last>today()?last:today());
  }
  function legacyIncomeSchedule() {
    const salary=p.salary;
    if(!salary?.auto||store.legacySalaryMigrated)return null;
    const lastPaid=p.history.filter(event=>!event.void&&!event.superseded&&event.type==='month'&&event.salary?.account===salary.account).map(event=>event.date).sort().at(-1)||'';
    const cutoff=[today(),store.date,lastPaid].sort().at(-1);
    const now=new Date(cutoff+'T12:00:00');
    let first=cutoff.slice(0,8)+String(salary.day).padStart(2,'0');
    if(first<=cutoff){
      now.setDate(1);now.setMonth(now.getMonth()+1);
      first=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(salary.day).padStart(2,'0');
    }
    return {id:'legacy-salary',account:salary.account,name:'Зарплата',amount:salary.amount,sourceCurrency:salary.currency,currency:salary.currency,interval:'monthly',firstDate:first,active:true};
  }
  function accountIncomeRows(account) {
    const schedules=(store.incomeSchedules||[]).filter(item=>item.account===account.id);
    const legacy=legacyIncomeSchedule();
    if(legacy?.account===account.id)schedules.unshift(legacy);
    if(!schedules.length)return '';
    return '<div class="list income-schedules">'+schedules.map(schedule=>{
      const currency=schedule.sourceCurrency;
      const title=esc(schedule.name)+' · '+money(schedule.amount,currency)+(currency!==schedule.currency?' → '+schedule.currency:'');
      const next=schedule.active?'Наступне надходження — '+dateLabel(schedule.id==='legacy-salary'?schedule.firstDate:incomeScheduleDate(schedule)):'Автоматичне надходження вимкнено';
      return row(title,next,ic('pencil',18),'edit-income-schedule',schedule.id);
    }).join('')+'</div>';
  }
  function incomeScheduleScreen() {
    const legacy=params.schedule==='legacy-salary';
    const schedule=legacy?legacyIncomeSchedule():(store.incomeSchedules||[]).find(item=>item.id===params.schedule);
    const account=aBy(params.id);
    if(!account)return accounts();
    const date=new Date(today()+'T12:00:00');date.setDate(1);date.setMonth(date.getMonth()+1);
    const first=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-01';
    const receiving=schedule?.currency||params.currency||Object.keys(account.balances)[0]||store.currency;
    return header(schedule?'Редагувати надходження':'Регулярне надходження','account')+
      '<p class="note">'+esc(account.name)+'</p>'+form('income-schedule',
      field('r-name','Що за надходження?',schedule?.name||'Зарплата','text','maxlength="50" required placeholder="Наприклад, оренда"')+
      field('r-amount','Скільки має надходити?',schedule?schedule.amount/100:'','text','inputmode="decimal" required placeholder="Наприклад, 3 000"')+
      currencyPicker('r-source-currency',currencies,schedule?.sourceCurrency||receiving,'Валюта суми',true,usedCurrencies())+
      currencyPicker('r-currency',currencies,receiving,'У якій валюті надходить?',true,Object.keys(account.balances))+
      movementPicker('r-repeat',['monthly','weekly','daily','custom'],schedule?.interval||'monthly','Як часто?','Щомісяця',id=>incomeRepeats[id])+
      '<div id="r-days-field" '+(schedule?.interval==='custom'?'':'hidden')+'>'+
      field('r-days','Інтервал у днях',schedule?.days||'','text','inputmode="numeric" pattern="[0-9]*" data-digit-limit="4" aria-describedby="r-days-error" maxlength="4" placeholder="Наприклад, 14"')+
      '<p id="r-days-error" class="field-hint" aria-live="polite"></p></div>'+
      field('r-date',schedule?'Дата першого надходження':'Коли почати?',schedule?.firstDate||first,'date','required')+
      toggle('r-active','Зараховувати автоматично',schedule?.active!==false,'Надходження з’являтимуться за цим графіком. Залишок можна скоригувати пізніше.')+
      '<p class="note" id="r-conversion"></p><p class="field-hint" id="r-validation" aria-live="polite"></p>','Зберегти надходження')+(schedule?.active&&!legacy?button('Пропустити '+dateLabel(HamziAutomation.nextDate(schedule,store.date)),'skip-income',schedule.id):'');
  }
  function scheduleFromForm() {
    return {id:params.schedule&&params.schedule!=='legacy-salary'?params.schedule:'new',account:params.id,
      name:val('r-name').trim(),amount:amount(val('r-amount')),sourceCurrency:val('r-source-currency'),currency:val('r-currency'),
      interval:val('r-repeat'),...(val('r-repeat')==='custom'?{days:Number(val('r-days'))}:{}),
      firstDate:val('r-date'),effectiveFrom:today()>store.date?today():store.date,active:$('r-active').checked};
  }
  function previewIncomeSchedule() {
    if(!$('r-amount'))return;
    const custom=val('r-repeat')==='custom';
    $('r-days-field').hidden=!custom;
    let error='';
    try {
      const schedule=scheduleFromForm();IncomeSchedule.validate(schedule,E,store);
      if(params.schedule==='legacy-salary'){
        const lastMonth=p.history.filter(event=>!event.void&&!event.superseded&&event.type==='month'&&event.salary?.account===params.id).map(event=>event.month).sort().at(-1);
        if(lastMonth&&schedule.firstDate.slice(0,7)<=lastMonth)throw Error('Зарплату за цей місяць уже враховано. Виберіть наступний місяць.');
      }
      const existing=(store.incomeSchedules||[]).find(item=>item.id===params.schedule);
      if(!existing&&params.schedule!=='legacy-salary'&&schedule.firstDate<today())throw Error('Виберіть сьогоднішню або майбутню дату.');
      $('r-conversion').textContent=schedule.sourceCurrency===schedule.currency?'Сума автоматично з’являтиметься на цьому рахунку.':
        'Приблизно '+money(Math.round(schedule.amount*store.rates[schedule.sourceCurrency]/store.rates[schedule.currency]),schedule.currency)+
        ' за поточним курсом. Курс зарахування може змінюватись. Фактичний залишок можна скоригувати.';
    } catch(problem){error=problem.message;$('r-conversion').textContent='';}
    const daysInvalid=custom&&(!/^[0-9]{1,4}$/.test(val('r-days'))||Number(val('r-days'))<1||Number(val('r-days'))>3650);
    $('r-days').setAttribute('aria-invalid',String(daysInvalid));
    $('r-days-error').textContent=daysInvalid?'Вкажіть від 1 до 3650 днів.':'';
    $('r-validation').textContent=daysInvalid?'':error;
    $('r-amount').form.querySelector('[type="submit"]').disabled=Boolean(error||daysInvalid);
  }
  function quickScreen() { return movementScreen('quick'); }
  function quickPayload() {
    const currency = val('q-currency');
    if (!currency) throw new Error('Виберіть валюту.');
    return {account:params.id,currency,type:'expense',standalone:true,amount:movementAmount('q'),note:val('q-note').trim()};
  }
  function previewQuick() {
    const preview = $('quick-preview');
    const currency = val('q-currency');
    if (!preview) return;
    const value = spendingInput('q',currency);
    if (!currency || !value) { preview.innerHTML=''; return; }
    const impacts=E.project(E.append(store,{type:'expense',standalone:true,account:params.id,currency,amount:value})).history.at(-1).cover;
    preview.innerHTML = '<div class="pv"><div class="r2"><span>Залишиться на рахунку</span><b>'+
      money(aBy(params.id).balances[currency]-value,currency)+'</b></div><div class="r2"><span>Спишеться</span><b>'+
      money(value,currency)+'</b></div>'+coverText(impacts)+'</div>';
  }
  function coverText(records) { return records.map(r=>'<div class="r2"><span>Із цілі «'+esc(gBy(r.goal)?.name||r.goal)+'»</span><b>'+Object.entries(r.amounts).map(([c,n])=>money(n,c)).join(' + ')+'</b></div>').join(''); }
  function currencyPicker(id, codes, selected, label='Валюта', searchable=false, existing=[]) {
    const quickChoices=searchable?existing:codes;
    return movementPicker(id,codes,selected,label,'Виберіть валюту',currencyLabel,searchable)+
      (quickChoices.length?'<div class="quick-currencies" role="group" aria-label="Швидкий вибір: '+label+'">'+
        quickChoices.map(code=>button(esc(code),'pick-movement-currency',code,'pill',
          'data-field="'+id+'" data-quick-currency aria-pressed="'+(code===selected)+'"')).join('')+'</div>':'');
  }
  function movementPicker(id, codes, selected, label, placeholder, itemLabel, searchable=false, compact=false) {
    const title = selected ? (compact?selected:itemLabel(selected)) : placeholder;
    const renderItems = list => list.map(code => button(esc(itemLabel(code)),'pick-movement-currency',code,'currency-item',
      'data-field="'+id+'" aria-pressed="'+(code===selected)+'"')).join('');
    const items = renderItems(codes);
    return '<div class="fld"><span class="currency-caption" id="'+id+'-label">'+label+'</span>'+
      '<input type="hidden" id="'+id+'" value="'+esc(selected||'')+'">'+
      '<details class="movement-picker"><summary class="inp" id="'+id+'-control" aria-labelledby="'+id+'-label '+id+'-control">'+
      '<span>'+esc(title)+'</span>'+ic('chev',16)+'</summary><div class="picker-panel">'+
      (searchable?'<input type="search" class="inp currency-search" placeholder="Назва або код, наприклад '+(codes.every(code=>cryptoCodes.includes(code))?'USDT':'EUR')+'" aria-label="Пошук валют">':'')+
      '<div class="currency-options">'+items+(searchable?'<p class="note currency-no-results" hidden>Валют не знайдено.</p>':'')+'</div></div></details></div>';
  }
  function editBalanceScreen() {
    const account = aBy(params.id), currency = params.currency || '';
    if (!Object.keys(account.balances).length) return header('Редагувати залишок','account')+
      '<p class="info">На рахунку ще немає валют.</p>'+
      button('Додати гроші','income',params.id,'primary');
    return header('Редагувати залишок','account')+form('edit-balance',
      currencyPicker('edit-currency',Object.keys(account.balances),currency)+
      '<p class="note current-balance" id="edit-current" aria-live="polite">'+(currency?'На рахунку: '+money(account.balances[currency],currency):'')+'</p>'+
      field('edit-amount','Новий залишок','','text','inputmode="decimal" placeholder="Скільки залишилося?"')+
      commentField('edit-note','Наприклад, після звірки з банком'),'Зберегти залишок');
  }
  function commentField(id,placeholder,suggestions=[]) {
    return '<div class="fld"><label for="'+id+'">Коментар (необов’язково)</label>'+
      '<textarea class="inp movement-comment" id="'+id+'" maxlength="50" rows="3" placeholder="'+esc(placeholder)+'" aria-describedby="'+id+'-count"></textarea>'+
      '<small class="comment-count" id="'+id+'-count">0 / 50</small>'+
      (suggestions.length?'<div class="quick-comments" role="group" aria-label="Швидкий коментар">'+
        suggestions.map(note=>button(esc(note),'quick-comment',id,'pill','data-note="'+esc(note)+'"')).join('')+'</div>':'')+'</div>';
  }
  function incomeScreen() { return movementScreen('income'); }
  function movementScreen(type) {
    const adding = type==='income', prefix = adding?'i':'q';
    const account=aBy(params.id);
    const existing = Object.keys(account.balances);
    const codes = adding?currenciesForType(account.type):existing;
    const selected = codes.includes(params.currency)?params.currency:'';
    const inputMode = account.type==='crypto'?'inputmode="decimal"':'inputmode="numeric" data-integer';
    if (!codes.length) return header('Зняти гроші','account')+
      '<p class="info">На цьому рахунку поки немає грошей.</p>'+
      button('Додати гроші','income',params.id,'primary');
    return header(adding?'Додати гроші':'Зняти гроші','account')+form(type,
      currencyPicker(prefix+'-currency',codes,selected,'Валюта',adding,adding?existing.filter(code=>codes.includes(code)):[])+
      '<p class="field-hint" id="'+prefix+'-currency-control-error"></p>'+
      (adding?'':'<p class="note current-balance" id="q-current" aria-live="polite"></p>')+
      field(prefix+'-amount','Сума','','text',inputMode+' enterkeyhint="done"')+
      '<p class="field-hint" id="'+prefix+'-amount-error" aria-live="polite"></p>'+
      (adding?'':'<div id="quick-preview"></div>')+
      commentField(prefix+'-note',adding?'Наприклад, подарунок на день народження':'Наприклад, покупки в магазині',
        adding?['Зарплата','Оренда','Подарунок','Підробіток']:['Продукти','Транспорт','Кафе'])+
      (adding?incomeRepeatFields():''),adding?'Записати дохід':'Записати зняття');
  }
  const incomeRepeats={none:'Не повторювати',daily:'Щодня',weekly:'Щотижня',monthly:'Щомісяця',custom:'Інший інтервал'};
  function incomeRepeatFields() {
    return movementPicker('i-repeat',Object.keys(incomeRepeats),'none','Повторення','Не повторювати',id=>incomeRepeats[id])+
      '<div id="i-repeat-custom" hidden>'+field('i-repeat-days','Інтервал у днях','','text','inputmode="numeric" pattern="[0-9]*" data-digit-limit="4" aria-describedby="i-repeat-error" placeholder="Наприклад, 14" maxlength="4"')+'<p id="i-repeat-error" class="field-hint" aria-live="polite"></p></div>';
  }
  function incomeRepeat() {
    const interval=val('i-repeat');
    if(!interval||interval==='none')return null;
    const days=Number(val('i-repeat-days'));
    if(interval==='custom'&&(!/^[0-9]+$/.test(val('i-repeat-days'))||days<1||days>3650))
      throw new Error('Вкажіть інтервал від 1 до 3650 днів.');
    return interval==='custom'?{interval,days}:{interval};
  }
  function repeatDate(origin,index,repeat) {
    const date=new Date(origin+'T00:00:00Z');
    if(repeat.interval==='monthly'){
      const day=date.getUTCDate();
      date.setUTCDate(1);
      date.setUTCMonth(date.getUTCMonth()+index);
      const end=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
      date.setUTCDate(Math.min(day,end));
    } else {
      const days=repeat.interval==='daily'?1:repeat.interval==='weekly'?7:repeat.days;
      date.setUTCDate(date.getUTCDate()+index*days);
    }
    return date.toISOString().slice(0,10);
  }
  function repeatSchedules(project) {
    const last=new Map();
    for(const e of store.events)if(e.repeatOf)last.set(e.repeatOf,Math.max(last.get(e.repeatOf)||0,e.repeatIndex));
    return store.events.filter(e=>e.type==='income'&&e.repeat&&!e.void&&!store.stoppedIncome?.includes(e.id)
      &&project.accounts.some(a=>a.id===e.account&&!a.archived&&!a.deleted)).map(e=>({
        id:'repeat-'+e.id,name:e.note||'Надходження',account:e.account,currency:e.currency,
        sourceCurrency:e.currency,amount:e.amount,active:true,...e.repeat,day:Number(e.date.slice(-2)),
        firstDate:repeatDate(e.date,(last.get(e.id)||0)+1,e.repeat)
      }));
  }
  function movementAmount(prefix) {
    if (!val(prefix+'-amount').trim()) throw new Error('Введіть суму.');
    const value = amount(val(prefix+'-amount'));
    if (!value) throw new Error('Введіть суму більше нуля.');
    return value;
  }
  function validateMovement(prefix) {
    const currency = $(prefix+'-currency-control'), input = $(prefix+'-amount');
    let amountError = '';
    try { movementAmount(prefix); } catch (error) { amountError=error.message; }
    const errors = [[currency,val(prefix+'-currency')?'':'Виберіть валюту.'],[input,amountError]];
    for (const [control,message] of errors) {
      $(control.id+'-error').textContent=message;
      control.setAttribute('aria-invalid',String(Boolean(message)));
      control.setAttribute('aria-describedby',control.id+'-error');
    }
    const first = errors.find(([,message]) => message);
    if (first) first[0].focus();
    return !first;
  }
  function transferScreen() {
    const source = aBy(params.id);
    if (!Object.keys(source.balances).length) return header('Переказати гроші','account')+
      '<p class="info">На цьому рахунку поки немає грошей.</p>'+
      button('Додати гроші','income',source.id,'primary');
    const destinations = p.accounts.filter(account => !account.archived&&!account.deleted);
    const receivingCurrencies=[...new Set([...usedCurrencies(),store.currency,'UAH'])];
    return header('Переказати гроші','account')+form('transfer',
      '<section class="card transfer-block"><h2>Звідки</h2><strong class="transfer-source">'+esc(source.name)+'</strong>'+
      currencyPicker('x-currency',Object.keys(source.balances),params.currency,'Валюта переказу')+
      '<p class="note current-balance" id="x-current" aria-live="polite"></p>'+
      field('x-amount','Сума переказу','','text','inputmode="decimal"')+
      '<p class="field-hint" id="x-amount-error" aria-live="polite"></p></section>'+
      '<section class="card transfer-block"><h2>Куди</h2>'+
      movementPicker('x-to',destinations.map(account=>account.id),'','Рахунок призначення','Виберіть рахунок',id=>aBy(id).name+(id===source.id?' (цей рахунок)':''))+
      currencyPicker('x-to-currency',receivingCurrencies,params.currency,'Валюта отримання')+
      field('x-received','Сума отримання','','text','inputmode="decimal"')+
      '<p class="note" id="transfer-rate" aria-live="polite"></p><p class="field-hint" id="transfer-destination-error" aria-live="polite"></p></section>'+
      field('x-fee','Комісія у валюті переказу (необов’язково)','','text','inputmode="decimal" placeholder="0"')+
      '<p class="field-hint" id="x-fee-error" aria-live="polite"></p>',
      'Записати переказ');
  }
  function conversionText(from,to,sent,received) {
    if (from===to || !sent || !received) return '';
    const rate = (received/sent).toLocaleString('uk-UA',{maximumSignificantDigits:8});
    return '1 '+from+' = '+rate+' '+to;
  }
  function transferDetails(entry) {
    const rate = conversionText(entry.currency,entry.toCurrency,entry.amount,entry.received);
    return header(entry.account===entry.to?'Обмін валют':'Переказ','account')+'<p class="note">'+dateLabel(entry.date)+'</p><div class="pv">'+
      '<div class="r2"><span>Звідки</span><b>'+esc(aBy(entry.account)?.name||'')+'</b></div>'+
      '<div class="r2"><span>Надіслано</span><b>'+money(entry.amount,entry.currency)+'</b></div>'+
      '<div class="r2"><span>Куди</span><b>'+esc(aBy(entry.to)?.name||'')+'</b></div>'+
      '<div class="r2"><span>Отримано</span><b>'+money(entry.received,entry.toCurrency)+'</b></div>'+
      (rate?'<div class="r2"><span>Курс обміну</span><b>'+esc(rate)+'</b></div>':'')+
      '<div class="r2"><span>Комісія</span><b>'+money(entry.fee||0,entry.currency)+'</b></div></div>'+
      (entry.void?'<p class="note">Операцію скасовано.</p>':'');
  }
  function goalProgress(g) { return MoneyHomeMetrics.percent(E.saved(g,store.rates)+(g.paid||0),g.target).exact; }
  function goals() {
    const goals=p.goals.filter(E.live).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||goalProgress(b)-goalProgress(a)), finished=p.goals.filter(g=>g.status==='done'), active=goals.filter(g=>g.status==='active'), monthly=active.reduce((n,g)=>n+g.monthly*store.rates[g.currency],0);
    const title='<h1 class="goals-page-title">Цілі</h1>';
    const toolbar=store.look==='b'?title:'<div class="hdr goals-toolbar">'+title+'<div class="toolbar">'+
      button(ic('cat',24),'go','cats','iconbtn','aria-label="Колекція котів"')+curCtl()+'</div></div>';
    return toolbar+'<div class="card"><div class="two"><div><div class="pl-n"><i style="background:var(--g3)"></i>Відкладено</div><div class="'+sizeClass(shown(E.pool(p,store.rates)),'big-a')+'">'+shown(E.pool(p,store.rates))+'</div></div><div><div class="pl-n"><i style="background:var(--accent)"></i>Вільні гроші</div><div class="'+sizeClass(shown(Math.max(0,E.free(p,store.rates))),'big-a')+'">'+shown(Math.max(0,E.free(p,store.rates)))+'</div></div><div><div class="pl-n">Активних цілей</div><div class="big-a">'+active.length+'</div></div><div><div class="pl-n">Планово на місяць</div><div class="'+sizeClass(shown(monthly),'big-a')+'">'+shown(monthly)+'</div></div></div></div>'+goals.map(g=>goalCard(g,false)).join('')+button('Нова ціль','go','goal-new','ghost')+(finished.length?'<div class="sec"><h2>Завершені</h2></div><div class="list">'+finished.map(g=>row(esc(g.name),g.status==='done'?'Покупку записано':'Кошти повернуто у вільні',ic('right',18),'goal',g.id)).join('')+'</div>':'')+'<p class="note">Валюта угорі змінює лише підсумки. Кожна ціль лишається у своїй валюті.</p>';
  }
  function goalScreen() {
    const g=gBy(params.id);if(!g)return goals();const color=goalPalette(g), saved=E.saved(g,store.rates), progress=MoneyHomeMetrics.percent(saved+(g.paid||0),g.target), percent=progress.label;
    const history=p.history.filter(e=>e.goalId===g.id||(e.type==='goal-move'&&e.to===g.id)||e.goal?.id===g.id||e.cover?.some(r=>r.goal===g.id)||e.contributions?.some(r=>r.goal===g.id));
    return header(esc(g.name),'goals')+paymentSummary(g)+(E.live(g)?'<div class="card"><div class="g-top"><span class="g-ico" style="background:'+color.tint+';color:'+color.ink+'">'+ic(MoneyAppearance.resolveGoal(g).iconId,26,null,MoneyAppearance.resolveGoal(g).colorId)+'</span><span class="g-name"><b style="font-size:24px;font-weight:600">'+money(Math.round(saved),g.currency)+'</b><small>з '+money(g.target,g.currency)+'</small></span><span class="g-pct" style="color:'+color.ink+'">'+percent+'%</span></div><span class="trk" style="--goal-ink:'+color.ink+'"><div class="bg"></div><div style="width:'+progress.exact+'%;background:'+color.ink+'"></div></span></div><div class="pv"><div class="r2"><span>Залишилось</span><b>'+money(Math.max(0,Math.round(g.target-(g.paid||0)-saved)),g.currency)+'</b></div><div class="r2"><span>Відкладаю</span><b>'+(g.monthly?money(g.monthly,g.currency)+' щомісяця':'Вручну')+'</b></div><div class="r2"><span>Коли зберете всю суму</span><b>'+etaText(g)+'</b></div>'+Object.entries(g.holdings).filter(([c,n])=>c!==g.currency&&n>0).map(([c,n])=>'<div class="r2"><span>Фактично відкладено</span><b>'+money(n,c)+'</b></div>').join('')+'</div><div class="opt">'+toggle('goal-auto','Відкладати щомісяця',g.auto,'Щомісяця відкладаємо з вільних грошей після нарахування зарплати, якщо вона налаштована. Якщо грошей бракує, внесок буде меншим.')+'</div><div class="opt">'+toggle('goal-protected','Закріпити ціль',g.pinned,'Ця ціль отримує автоматичний внесок першою. За нестачі її накопичення використовуються останніми.')+'</div><div class="two">'+button('Додати гроші','contribute',g.id)+button('Редагувати','edit-goal',g.id)+button(g.status==='paused'?'Відновити':'Пауза','pause-goal',g.id)+button('Видалити ціль','release-goal',g.id)+'</div>'+(saved?button('Перерозподілити','move',g.id):'')+button('Записати покупку','purchase',g.id,'primary'):goalCard(g)+'<div class="info">'+(g.status==='done'?'Покупку записано. Невитрачений залишок вільний.':'Ціль закрито, гроші залишилися на рахунках.')+'</div>')+'<div class="sec"><h2>Історія операцій</h2><span>'+history.length+'</span></div>'+historyRows(history,g.id,null,'',true)+'<p class="note">Прогноз за поточним курсом та внеском. Зміна курсу не обмінює ваші гроші.</p>';
  }
  const goalIcons={home:'Житло',laptop:'Ноутбук',phone:'Телефон',car:'Машина',plane:'Подорож',shield:'Резерв',shoes:'Покупка'};
  function guessGoalIcon(name) {
    const text=name.toLocaleLowerCase('uk-UA');
    if(/айфон|iphone|телефон/.test(text))return 'phone';
    if(/квартир|дім|будин|житл/.test(text))return 'home';
    if(/ноут|комп|laptop/.test(text))return 'laptop';
    if(/машин|авто/.test(text))return 'car';
    if(/подорож|відпуст/.test(text))return 'plane';
    return 'shield';
  }
  function goalForm() {
    const g=params.id?gBy(params.id):null;
    const currency=g?.currency||store.currency;
    return header(g?'Редагувати ціль':'Нова ціль',g?'goal':'goals')+form('goal-save',
      field('g-name','На що хочете назбирати?',g?.name||'','text','required maxlength="60" placeholder="Наприклад, квартира"')+
      (!g?'<div class="quick-comments" aria-label="Приклади цілей">'+['Айфон','Квартира','Дім','Ноутбук','Машина'].map(name=>button(name,'goal-example',name,'pill')).join('')+'</div>':'')+
      appearanceFields('g','goal',g)+
      currencyPicker('g-currency',currencies,currency,'Валюта цілі',true,usedCurrencies())+
      field('g-target','Скільки хочете назбирати?',g?g.target/100:'','text','inputmode="decimal" required placeholder="Наприклад, 50 000"')+
      (!g?field('g-initial','Уже відкладено','','text','inputmode="decimal" placeholder="0"'):'')+
      field('g-monthly','Скільки можете відкладати на місяць?',g?g.monthly/100:'','text','inputmode="decimal" placeholder="Наприклад, 100"')+
      field('g-day','День автоматичного внеску',(store.goalSchedules||[]).find(x=>x.goal===g?.id)?.day||defaultGoalDay(p),'number','required min="1" max="31" step="1"')+
      '<p class="field-hint" id="g-monthly-error" aria-live="polite"></p>'+
      toggle('g-auto','Відкладати автоматично',g?g.auto:true,'Щомісяця позначатимемо вказану суму як відкладену на цю ціль. Якщо ввімкнена автоматична зарплата, спочатку зарахуємо її. Якщо вільних грошей бракує, відкладемо менше.')+
      '<div class="info" id="goal-preview"></div>',g?'Зберегти зміни':'Створити ціль');
  }
  function chooseGoalIcon(icon,manual=false) {
    $('g-icon').value=MoneyIcons.aliases[icon]||icon;const preview=$('g-icon-preview');if(preview)preview.innerHTML=ic($('g-icon').value,24,null,val('g-color'));
    if(manual)$('g-icon').dataset.manual='true';
    for(const button of $('view').querySelectorAll('[data-action="goal-icon"]'))button.setAttribute('aria-pressed',String(button.dataset.id===$('g-icon').value));
  }
  function contributionCurrencies() {
    return usedCurrencies().filter(code=>E.reserveFree(p,code)>0);
  }
  function contributeScreen() {
    const goal=gBy(params.id);
    const codes=contributionCurrencies();
    const modeNames={mixed:'З кількох валют',single:'В одній валюті'};
    return header('Внести в ціль','goal')+'<p class="note">'+esc(goal.name)+'</p>'+form('contribute',
      movementPicker('c-mode',Object.keys(modeNames),'mixed','Спосіб внеску',modeNames.mixed,id=>modeNames[id])+
      '<div id="c-single" hidden>'+currencyPicker('c-currency',codes,codes.includes(goal.currency)?goal.currency:codes[0]||'')+'</div>'+
      '<p class="note" id="c-available" aria-live="polite"></p>'+
      field('c-amount','Сума внеску','','text','inputmode="decimal" required')+
      '<p class="field-hint" id="c-error" aria-live="polite"></p>'+
      '<div id="c-preview" aria-live="polite"></div>'+
      (codes.length>1?'<details id="c-sources" open><summary>Валюти для внеску — зніміть галочку, щоб виключити</summary><div class="contribution-sources">'+
        codes.map(code=>'<label class="pill"><input type="checkbox" name="c-source" value="'+code+'" checked>'+esc(currencyLabel(code))+'</label>').join('')+'</div></details>':'')+
      '<p class="note">Позначимо гроші як відкладені. Вони залишаться на своїх рахунках.</p>','Відкласти');
  }
  function selectedContributionCurrencies() {
    return $('c-sources')?[...$('c-sources').querySelectorAll('input:checked')].map(input=>input.value):contributionCurrencies();
  }
  function previewContribution() {
    const input=$('c-amount');
    if(!input)return;
    const mixed=val('c-mode')==='mixed';
    const goal=gBy(params.id), currency=mixed?goal.currency:val('c-currency');
    const rates=store.rates;
    $('c-single').hidden=mixed;
    if($('c-sources'))$('c-sources').hidden=!mixed;
    const raw=input.value.trim();
    let requested=0;
    try { if(raw)requested=amount(raw); } catch (_) {}
    const plan=mixed?E.planContribution(p,rates,goal.id,requested,selectedContributionCurrencies()):null;
    const available=mixed?plan.available:currency?Math.max(0,Math.floor(Math.min(E.reserveFree(p,currency),
      E.free(p,rates)/rates[currency],(E.goalRemaining(goal)-E.saved(goal,rates))*rates[goal.currency]/rates[currency])+1e-6)):0;
    $('c-available').textContent=currency?'Вільно для внеску: '+(mixed?'≈ ':'')+money(available,currency):'Немає вільних грошей для внеску.';
    const possible=Boolean(requested&&(mixed?plan.complete&&Object.keys(plan.amounts).length:requested<=available));
    $('c-error').textContent=raw&&!requested?'Введіть суму більше нуля.':
      requested&&!possible?'Зменште суму або виберіть інші валюти.':'';
    $('c-preview').innerHTML=mixed&&possible?'<div class="pv">'+Object.entries(plan.amounts).map(([code,value])=>
      '<div class="r2"><span>'+esc(currencyLabel(code))+'</span><b>'+money(value,code)+'</b></div>').join('')+
      '<div class="r2"><span>Внесок за поточним курсом</span><b>≈ '+money(plan.equivalent,goal.currency)+'</b></div></div>':'';
    input.form.querySelector('[type="submit"]').disabled=!possible;
    return possible?plan||{requested,currency}:null;
  }
  function purchaseScreen() {
    const goal=gBy(params.id), accounts=p.accounts.filter(a=>!a.archived&&!a.deleted);
    const sources=p.history.filter(e=>!e.void&&(e.type==='expense'||(e.type==='balance'&&e.delta<0)||(e.type==='reconcile'&&e.changes.some(x=>x.delta<0)))&&
      !p.history.some(x=>!x.void&&x.type==='goal-settled'&&x.sourceId===e.id)).reverse();
    if(params.paymentMode==='linked')return header('Вже враховано','goal')+form('link-spend',
      select('link-id','Витрата або звірка',options(sources,'',e=>dateLabel(e.date)+' · '+(e.note||eventNames[e.type])+' · '+(e.type==='reconcile'?shown(e.delta):money(e.delta,e.currency))))+
      '<p class="info">Накопичення повернуться у вільні гроші. Сума на рахунку не зміниться.</p>','Завершити без списання');
    if(!accounts.length&&!sources.length)return header('Записати покупку','goal')+'<p class="info">Додайте рахунок для оплати.</p>'+button('Додати рахунок','go','account-new');
    if(!params.paymentMode)return header('Як оплачуєте?','goal')+'<p class="note">'+esc(goal.name)+'</p><div class="purchase-options">'+
      [...(accounts.length?[['full','Оплачую повністю'],['part','Оплачую частину']]:[]),...(sources.length?[['linked','Витрату вже враховано']]:[])].map(([id,label])=>button(label,'purchase-mode',id,'second')).join('')+'</div>';
    const mode=params.paymentMode, draft=params.paymentDraft;
    if(mode==='credit'&&draft)return header('Умови кредиту','goal')+form('credit-purchase',
      '<p class="note">Перший внесок: '+money(draft.amount,draft.currency)+'</p>'+
      '<p class="note">Борг і платежі вказуйте у валюті цілі: '+esc(currencyLabel(goal.currency))+'</p>'+
      field('credit-debt','Скільки залишилось повернути?',Math.max(0,goal.target-(goal.paid||0)-Math.round(draft.amount*store.rates[draft.currency]/store.rates[goal.currency]))/100,'text','inputmode="decimal"')+
      field('credit-monthly','Щомісячний платіж','','text','inputmode="decimal" placeholder="Наприклад, 500"')+
      field('credit-date','Дата наступного платежу',store.date,'date')+
      '<p class="note">Вказуйте повну суму, яку ще треба повернути, з відсотками й комісіями за договором.</p>'+
      '<div id="purchase-error" class="field-hint" aria-live="polite"></div>','Записати покупку в кредит')+
      button('До першого внеску','purchase-step-back','','second');
    const amount=mode==='credit'?'':E.saved(goal,store.rates)/100;
    return header(mode==='part'?'Часткова оплата':mode==='credit'?'Перший внесок':'Повна оплата','goal')+form('purchase',
      field('b-price',mode==='credit'?'Скільки платите зараз?':'Скільки платите?',draft?draft.amount/100:amount,'text','inputmode="decimal" placeholder="0"')+
      currencyPicker('b-currency',currencies,draft?.currency||goal.currency,'Валюта оплати',true,usedCurrencies())+
      movementPicker('b-account',accounts.map(a=>a.id),draft?.account||accounts.find(a=>Object.keys(a.balances).includes(goal.currency))?.id||accounts[0].id,'З якого рахунку?','Виберіть рахунок',id=>aBy(id).name)+
      '<div id="purchase-error" class="field-hint" aria-live="polite"></div><div class="pv" id="purchase-preview"></div>',
      mode==='credit'?'Далі — умови кредиту':'Записати оплату')+button('Інший спосіб оплати','purchase-mode-back','','second');
  }
  function debtPaymentScreen() {
    const goal=gBy(params.id);
    if(!goal?.debt?.remaining)return header('Борг погашено','goal');
    const accounts=p.accounts.filter(a=>!a.archived&&!a.deleted);
    return header('Записати платіж','goal')+form('debt-payment',
      '<p class="note">Залишилось повернути: '+money(goal.debt.remaining,goal.currency)+'</p>'+
      field('debt-amount','Скільки сплатили?',Math.min(goal.debt.remaining,goal.debt.monthlyPayment)/100,'text','inputmode="decimal"')+
      currencyPicker('debt-currency',currencies,goal.currency,'Валюта платежу',true,usedCurrencies())+
      movementPicker('debt-account',accounts.map(a=>a.id),'','З якого рахунку?','Виберіть рахунок',id=>aBy(id).name)+
      '<p class="note">Борг зменшиться на суму платежу. За потреби використовуйте фактичний курс у налаштуваннях.</p>','Записати платіж');
  }
  function paymentSummary(goal) {
    const paid=goal.paid||0, debt=goal.debt;
    if(!paid&&!debt)return '';
    return '<div class="pv">'+(paid?'<div class="r2"><span>Сплачено</span><b>'+money(paid,goal.currency)+'</b></div>':'')+
      (goal.debt===null?'<p class="note">Борг погашено</p>':debt?'<div class="r2"><span>Залишилось повернути</span><b>'+money(debt.remaining,goal.currency)+'</b></div>'+
        (debt.remaining?'<div class="r2"><span>Наступний платіж</span><b>'+money(Math.min(debt.remaining,debt.monthlyPayment),goal.currency)+' · '+dateLabel(debt.nextPayment)+'</b></div>'+button('Записати платіж','debt-payment',goal.id,'second'):'<p class="note">Борг погашено</p>'):
        '<div class="r2"><span>Залишилось оплатити</span><b>'+money(Math.max(0,goal.target-paid),goal.currency)+'</b></div>')+'</div>';
  }
  function editHistory(event) {
    if (!event.revisions?.length) return '';
    return '<div class="sec"><h2>Історія виправлень</h2></div><div class="card">'+
      event.revisions.map(revision => '<p class="note">'+dateLabel(revision.date)+
        (revision.before.amount !== undefined ? ' · '+money(revision.before.amount,event.currency)+' → '+money(revision.after.amount,event.currency) : '')+
        (revision.before.note !== undefined ? ' · Опис: '+esc(revision.before.note||'—')+' → '+esc(revision.after.note||'—') : '')+
        '</p>').join('')+'</div>';
  }
  function eventScreen() {
    const e=p.history.find(x=>x.id===params.id);if(!e)return header('Історія','more');
    if(e.snapshot&&!e.void&&['expense','income'].includes(e.type))return header(esc(e.note||eventNames[e.type]),'history')+
      row(esc(aBy(e.account)?.name),dateLabel(e.date),money(e.amount,e.currency))+editHistory(e)+
      form('correct',field('correct-amount','Фактична сума · '+esc(e.currency),e.amount/100,'text','required inputmode="decimal"'),'Перевірити виправлення');
    if(e.type==='transfer')return transferDetails(e);
    if(e.type==='balance'&&!e.asExpense&&!e.void){
      return header('Залишок змінено','account')+
        '<p class="note">'+dateLabel(e.date)+' · '+esc(aBy(e.account)?.name||'')+'</p>'+
        '<div class="pv"><div class="r2"><span>Було</span><b>'+money(e.amount-e.delta,e.currency)+'</b></div>'+
        '<div class="r2"><span>Стало</span><b>'+money(e.amount,e.currency)+'</b></div></div>'+
        (e.note?'<div class="card"><div class="pl-n">Коментар</div><p class="note">'+esc(e.note)+'</p></div>':'');
    }
    return header(esc(e.note||eventNames[e.type]),e.account?'account':'more')+'<p class="note">'+dateLabel(e.date)+(e.account?' · '+esc(aBy(e.account)?.name||''):'')+'</p><div class="pv">'+(e.currency&&e.amount!==undefined?'<div class="r2"><span>'+ (e.type==='balance'?'Фактичний залишок':e.type==='month-total'?'Усього за місяць':'Сума')+'</span><b>'+money(e.amount,e.currency)+'</b></div>':'')+(e.estimatedExpense?'<div class="r2"><span>Витрати за залишком</span><b>−'+money(e.estimatedExpense,e.currency)+'</b></div>':'')+(e.effective!==undefined?'<div class="r2"><span>Окремі покупки вже враховано</span><b>'+money(e.detail,e.currency)+'</b></div><div class="r2"><span>Додано до витрат</span><b>'+money(e.effective,e.currency)+'</b></div>':'')+coverText(e.cover||[])+(e.salary?'<div class="r2"><span>Зарплата</span><b>'+money(e.salary.amount,e.salary.currency)+'</b></div>':'')+(e.contributions||[]).map(c=>'<div class="r2"><span>'+esc(gBy(c.goal)?.name||c.goal)+'</span><b>'+money(c.amount,c.currency)+'</b></div>').join('')+'</div>'+(e.type==='account-remove'?'<div class="info">'+(e.mode==='transfer'?'Усі валютні залишки перенесено на «'+esc(e.destinationName||aBy(e.to)?.name||'')+'». Загальна сума не змінилась.':'Залишки прибрано із загальної суми. Це не витрата, накопичення цілей не змінено.')+(e.salaryRedirected?'<br>Майбутню зарплату спрямовано на рахунок призначення.':e.salaryDisabled?'<br>Автоматичну зарплату для видаленого рахунку вимкнено.':'')+'</div>':'')+(e.void?'<div class="warn">Операцію скасовано. Ефекти перераховано.</div>':'')+(e.superseded?'<div class="info">Пізніший запис замінив цей підсумок. Повторного списання немає.</div>':'')+editHistory(e);
  }
  function plannedDebtPayments(months) {
    if(!months)return 0;
    const end=new Date(store.date+'T12:00:00');end.setMonth(end.getMonth()+months);
    return p.goals.reduce((sum,g)=>{
      const debt=g.debt;
      if(!debt?.remaining)return sum;
      const due=new Date(debt.nextPayment+'T12:00:00');
      let count=0;
      while(due<=end&&count<Math.ceil(debt.remaining/debt.monthlyPayment)){
        count++;
        due.setDate(1);due.setMonth(due.getMonth()+1);
      }
      return sum+Math.min(debt.remaining,count*debt.monthlyPayment)*store.rates[g.currency];
    },0);
  }
  function stats(){
    const months=params.months??3;
    const start=new Date(store.date+'T12:00:00Z');
    start.setUTCDate(1);start.setUTCMonth(start.getUTCMonth()-months+1);
    const points=store.events.filter(e=>e.snapshot&&(!months||e.date>=start.toISOString().slice(0,10))&&e.rates[store.currency])
      .map(e=>({date:e.date,capital:e.snapshot.capital/e.rates[store.currency],allocated:e.snapshot.allocated/e.rates[store.currency],fx:e.type==='rate-change'}));
    const head=header('Статистика капіталу','more')+'<div class="seg">'+[1,3,12,0].map(n=>button(n?n+' міс.':'Усе','stats-period',n,'','aria-pressed="'+(months===n)+'"')).join('')+'</div>';
    if(!points.length)return head+button('Звірити залишки','go','reconcile');
    const first=points[0],last=points.at(-1),delta=last.capital-first.capital;
    const values=points.map(x=>x.capital),low=Math.min(...values),span=Math.max(...values)-low||1;
    const line=points.map((x,i)=>(i?'L':'M')+(8+300*i/(points.length-1||1))+' '+(110-100*(x.capital-low)/span)).join(' ');
    const display=n=>money(Math.round(n),store.currency);
    return head+'<div class="chart">'+(points.length>1?'<svg viewBox="0 0 316 120" aria-label="Капітал після операцій"><path d="'+line+'" stroke="var(--accent)" stroke-width="2" fill="none"/></svg>':'')+
      row('Капітал',dateLabel(last.date),display(last.capital))+(points.length>1?row('Зміна капіталу',first.capital>0?(delta*100/first.capital).toFixed(1)+'%':'',display(delta))+row('Зміна накопичень','',display(last.allocated-first.allocated)):'')+'</div>'+
      points.filter(x=>x.fx).map(x=>row('Переоцінка за курсом',dateLabel(x.date),display(x.capital))).join('')+button('Історія операцій','go','history');
  }
  function forecast() {
    const scheduledMonthly=(store.incomeSchedules||[]).filter(item=>item.active&&p.accounts.some(a=>a.id===item.account&&!a.deleted&&!a.archived)).reduce((sum,item)=>sum+item.amount*store.rates[item.sourceCurrency]*(item.interval==='monthly'?1:item.interval==='weekly'?52/12:item.interval==='daily'?365/12:30/item.days),0);
    const scheduledPayments=(store.paymentSchedules||[]).filter(x=>x.active).reduce((sum,x)=>sum+x.amount*store.rates[x.currency]*({weekly:52/12,monthly:1,quarterly:1/3,yearly:1/12}[x.interval]||0),0);
    const monthly=(!store.legacySalaryMigrated&&p.salary?.auto?p.salary.amount*store.rates[p.salary.currency]:0)+scheduledMonthly, planValue=(store.expensePlan||0)*store.rates[store.expensePlanCurrency||store.currency]+scheduledPayments, exp=Math.round((planValue-scheduledPayments)/store.rates[store.currency]), current=E.total(p,store.rates), target=current+period*(monthly-planValue)-plannedDebtPayments(period);
    const W=354,H=170,L=8,R=8,T=14,B=22, values=Array.from({length:period+1},(_,m)=>current+m*(monthly-planValue)-plannedDebtPayments(m)), lo=Math.min(...values),hi=Math.max(...values),padding=(hi-lo)*.1||100, min=lo-padding,max=hi+padding;
    const X=m=>L+m/period*(W-L-R),Y=n=>T+(1-(n-min)/(max-min))*(H-T-B),path=values.map((n,m)=>(m?'L':'M')+X(m).toFixed(1)+' '+Y(n).toFixed(1)).join(' ');
    const svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Прогноз капіталу на '+period+' місяців: '+esc(shown(target))+'"><line x1="'+X(0)+'" x2="'+X(0)+'" y1="'+T+'" y2="'+(H-B)+'" stroke="var(--line)"/><path d="'+path+'" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-dasharray="5 5" stroke-linecap="round"/><circle cx="'+X(0)+'" cy="'+Y(current)+'" r="4" fill="var(--ink)"/><text x="'+X(0)+'" y="'+(H-6)+'" font-size="10" fill="var(--muted)" text-anchor="start">зараз</text><text x="'+(W-R)+'" y="'+(H-6)+'" font-size="10" fill="var(--muted)" text-anchor="end">+'+period+' міс.</text></svg>';
    return header('Прогноз')+'<div class="seg">'+[1,3,6,12].map(n=>button(n+' міс.','period',n,'','aria-pressed="'+(period===n)+'"')).join('')+'</div><div class="chart">'+svg+'<div class="legend"><span><i style="border-color:var(--ink)"></i>зараз</span><span><i style="border-color:var(--accent);border-top-style:dashed"></i>прогноз</span></div></div><div class="pv"><div class="r2"><span>Зараз (факт)</span><b>'+shown(current)+'</b></div><div class="r2"><span>Через '+period+' міс. (прогноз)</span><b>'+shown(target)+'</b></div><div class="r2"><span>Плановий дохід на місяць</span><b>'+shown(monthly)+'</b></div></div>'+form('expense-plan',field('f-plan','Інші витрати за місяць, '+store.currency,exp/100,'text','inputmode="decimal"'),'Оновити прогноз')+'<p class="note">Платежі за розкладом уже враховано окремо. Оцінка за незмінних курсів та плану. Внески в цілі капітал не зменшують. Це оцінка, а не гарантія.</p>';
  }
  function salaryScreen() { const s=p.salary||{account:p.accounts[0].id,currency:'USD',amount:0,day:5,auto:false};return header('Зарплата','more')+form('salary',select('s-account','Куди надходить',options(p.accounts.filter(a=>!a.archived),s.account,a=>a.name))+select('s-currency','Валюта',options(currencies,s.currency))+field('s-amount','Сума на місяць',s.amount/100,'text','inputmode="decimal" required')+field('s-day','Число місяця',s.day,'number','min="1" max="28" required')+toggle('s-auto','Зараховувати автоматично',s.auto,'Для прототипу — один раз за кожен демо-місяць')+'<p class="note">Зміни діють на наступні нарахування. Демо не перевіряє фактичне надходження в банку.</p>');}
  let nextBalanceRow = 1;
  function initialCurrencyField(id,codes,selected='') {
    return movementPicker(id,codes,selected,'Валюта','Валюта',currencyLabel,true,true);
  }
  function initialBalanceRow(index,type='cash') {
    return '<section class="initial-balance" data-balance-row="'+index+'">'+
      initialCurrencyField('a-currency-'+index,currenciesForType(type))+
      field('a-amount-'+index,'Початковий залишок','','text','inputmode="decimal" placeholder="0,00"')+
      button('×','remove-initial-balance',index,'remove-balance','aria-label="Прибрати рядок"')+'</section>';
  }
  function accountForm() {
    nextBalanceRow=1;
    return '<div class="account-create-header">'+button(ic('left',24),'go','accounts','account-create-back','aria-label="Назад"')+
      button(ic('palette',22)+'<span>Оформлення</span>','open-account-design','','account-design-trigger')+'</div>'+form('account-create',
      '<section class="account-identity-card" aria-label="Рахунок"><span class="account-create-preview" id="account-create-preview" aria-hidden="true">'+ic('pack-wallet',30,null,'lavender')+'</span><div class="account-identity-fields">'+
      movementPicker('a-type',['bank','cash','dep'].filter(type=>types.includes(type)),'cash','Тип рахунку','Виберіть тип',type=>names[type])+
      field('a-name','Назва (необов’язково)','','text','maxlength="80" placeholder="Наприклад, Гаманець"')+'</div></section>'+
      '<div class="initial-balance-title">'+ic('account-coins',22)+'<h2>Початковий залишок</h2></div>'+
      '<div class="initial-balances" id="initial-balances">'+initialBalanceRow(0)+'</div>'+
      button(ic('plus',20)+'<span>Додати валюту</span>','add-initial-balance','','add-initial-currency')+
      '<input type="hidden" id="a-icon" value="pack-wallet"><input type="hidden" id="a-color" value="lavender"><input type="hidden" id="a-symbol-type" value="icon"><input type="hidden" id="a-emoji" value="">',
      'Створити рахунок');
  }
  function updateAccountCreatePreview(){
    const preview=$('account-create-preview');if(!preview)return;
    const appearance=appearanceValue('a'),tone=MoneyAppearance.toneFor(appearance.colorId);
    preview.innerHTML=renderAccountAppearance(appearance,30);
    preview.style.setProperty('--account-color',tone.ink);
  }
  function initialBalances() {
    const balances = {};
    const allowed=currenciesForType(val('a-type'));
    const rows = $('initial-balances').querySelectorAll('[data-balance-row]');
    for (const [position,row] of Array.from(rows).entries()) {
      const index = row.dataset.balanceRow;
      const currency = val('a-currency-'+index);
      const value = val('a-amount-'+index).trim();
      if (!currency && !value) continue;
      if (!allowed.includes(currency)) throw new Error('Виберіть валюту для суми в рядку '+(position+1)+'.');
      if (Object.hasOwn(balances,currency)) throw new Error('Валюта '+currency+' вже є. Вкажіть її залишок одним рядком.');
      if(!value)throw Error('Вкажіть залишок. Якщо грошей немає, введіть 0.');
      balances[currency] = amount(value);
    }
    return balances;
  }
  function updateInitialBalanceCurrencies(type) {
    const codes=currenciesForType(type);
    for(const row of $('initial-balances').querySelectorAll('[data-balance-row]')){
      const id='a-currency-'+row.dataset.balanceRow;
      const current=val(id);
      $(id).closest('.fld').outerHTML=initialCurrencyField(id,codes,codes.includes(current)?current:'');
    }
    refreshInitialBalanceOptions();
  }
  function refreshInitialBalanceOptions() {
    const rows = Array.from($('initial-balances').querySelectorAll('[data-balance-row]'));
    const selected = new Set(rows.map(row=>val('a-currency-'+row.dataset.balanceRow)));
    for (const row of rows) {
      const current = val('a-currency-'+row.dataset.balanceRow);
      row.querySelector('.remove-balance').setAttribute('aria-label',current?'Прибрати рядок '+current:'Прибрати рядок');
      for (const option of row.querySelectorAll('.currency-item')) {
        option.disabled=selected.has(option.dataset.id)&&option.dataset.id!==current;
      }
    }
  }
  function groupAmount(input) {
    const raw = input.value;
    const clean = text => text.replace(/\s/g,'');
    const plain = clean(raw);
    const pattern = input.hasAttribute('data-integer') ? /^\d*$/ : /^(?:\d+(?:[,.]\d{0,2})?)?$/;
    if (!pattern.test(plain)) {
      input.value = input.dataset.lastValidAmount || '';
      return;
    }
    const formatted = plain.replace(/^\d+/, digits => digits.replace(/\B(?=(\d{3})+(?!\d))/g,' '));
    input.dataset.lastValidAmount = formatted;
    if (formatted === raw) return;
    const position = input.selectionStart;
    const digitsBeforeCaret = position === null ? plain.length : clean(raw.slice(0,position)).length;
    input.value = formatted;
    if (position === null) return;
    let end = 0, count = 0;
    while (end < formatted.length && count < digitsBeforeCaret) {
      if (formatted[end] !== ' ') count++;
      end++;
    }
    input.setSelectionRange(end,end);
  }
  function refreshMoneyFields() {
    const fixed = {'move-amount':gBy(params.id)?.currency,'f-plan':store.currency,'credit-debt':gBy(params.id)?.currency,'credit-monthly':gBy(params.id)?.currency};
    const selects = {'g-initial':'g-currency','min-amount':'min-currency','pay-amount':'pay-currency','q-amount':'q-currency','edit-amount':'edit-currency','a-amount':'a-currency','i-amount':'i-currency','x-amount':'x-currency','x-fee':'x-currency','x-received':'x-to-currency','g-target':'g-currency','g-monthly':'g-currency','b-price':'b-currency','debt-amount':'debt-currency','s-amount':'s-currency','r-amount':'r-source-currency'};
    for (const input of $('view').querySelectorAll('input[inputmode="decimal"], input[data-integer]')) {
      const currency = input.id==='c-amount'?(val('c-mode')==='mixed'?gBy(params.id).currency:val('c-currency')):
        input.dataset.currency || fixed[input.id] || val(selects[input.id] || (input.id.startsWith('a-amount-')?input.id.replace('a-amount-','a-currency-'):''));
      let suffix = input.nextElementSibling;
      if (!suffix?.classList.contains('money-suffix')) {
        const wrapper = document.createElement('div');
        wrapper.className = 'money-input';
        input.before(wrapper);
        wrapper.append(input);
        suffix = document.createElement('span');
        suffix.className = 'money-suffix';
        suffix.setAttribute('aria-hidden','true');
        wrapper.append(suffix);
      }
      suffix.textContent = currencyMark(currency);
      groupAmount(input);
    }
  }
  function more() {
    const looks=[['b','Темний синій',['#7FB2FF','#8FD6C0','#C3A6F0']],['d','Теплий графіт',['#EBC18B','#A9C9A6','#D6A2B5']],['e','Темна слива',['#C6B5F0','#EDAEC5','#91CFC4']],['f','Хвойний',['#A7D6A0','#8CCFC4','#D7C57F']],['g','Еспресо',['#E7BD91','#9FCFC2','#E2AEC1']]];
    return header('Ще')+row('Нагадування про звірку','',ic('right',18),'go','reminder')+row('Експорт даних','JSON',ic('right',18),'export-local')+(!appearanceWriteBlocked&&localStorage.getItem(KEY+'-before-hamzi')?button('Відновити копію до Hamzi','restore-local'):'')+'<div class="sec"><h2>Основна валюта</h2></div><div class="chips">'+[...new Set(['UAH','USD','EUR','GBP',store.currency])].map(c=>button(({USD:'Долар',EUR:'Євро',UAH:'Гривня',GBP:'Фунт'}[c]||currencyName(c))+' '+currencyMark(c),'set-currency',c,'pill','aria-pressed="'+(store.currency===c)+'"')).join('')+'</div><p class="note">Вона підставляється за замовчуванням у нові цілі та використовується для підсумків.</p><div class="list">'+row('Регулярні надходження','Налаштовуються в потрібному рахунку',ic('right',18),'go','accounts')+row('Регулярні платежі','',ic('right',18),'go','payments')+row('Мінімальний вільний залишок','',ic('right',18),'go','min-free')+row('Курси валют','',ic('right',18),'go','rates')+row('Статистика капіталу','',ic('right',18),'go','stats')+row('Історія операцій','',ic('right',18),'go','history')+row('Колекція котів','',ic('right',18),'go','cats')+'</div><div class="sec"><h2>Вигляд застосунку</h2></div><div class="looks">'+looks.map(([id,n,colors])=>button('<span>'+n+'</span><span class="sws">'+colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'</span>','look',id,'look','aria-pressed="'+(store.look===id)+'"')).join('')+'</div><div class="sec"><h2>Анімації</h2></div><div class="opt">'+toggle('calm-mode','Без руху',store.calm,'Показує зміни без анімації')+'</div>'+(demoMode?'<div class="sec"><h2>Спробувати місяць</h2><span>'+dateLabel(store.date)+'</span></div>'+button('Нарахувати цей місяць','process-month','','second')+button('Перейти до наступного місяця','next-month')+'<p class="note">Зарплата та внески виконуються один раз на демо-місяць.</p><div class="sec"><h2>Демо-сценарії</h2></div><div class="demo-grid">'+button('Почати заново','reset','standard','second compact')+button('Без цілей','reset','no-goals','second compact')+button('Нестача коштів','reset','shortage','second compact')+button('Ноутбук за $500','reset','laptop','second compact')+'</div><p class="note">Прототип v4: цифри вигадані, зміни зберігаються лише у власному демо-сховищі.</p>':'')+'<a class="note" href="../docs/design/prototype-v2.html">Відкрити попередній прототип v2 ↗</a>';
  }
  function editableRateCodes() {
    return [...new Set(['USD','EUR','GBP',store.currency,...usedCurrencies()])].filter(code=>code!=='UAH');
  }
  function rateCaption(){return store.ratesDate?'Курси оновлено вручну '+dateLabel(store.ratesDate):'Довідкові курси офлайн. Дата актуальності невідома.';}
  function ratesScreen() { return header('Курси валют','more')+form('rates', '<div class="info">1 одиниця валюти = стільки гривень. '+(store.ratesDate?'Оновлено вручну '+dateLabel(store.ratesDate):'Довідкові офлайн-курси. Перевірте перед використанням.')+'</div>'+editableRateCodes().map(c=>field('rate-'+c,c+' → UAH',store.rates[c],'number','min="0.000001" step="any" required')).join('')); }
  function catDate(id) {
    const entry=p.history.find(e=>!e.void&&(id==='persist'?e.type==='contribute'||e.type==='contribute-mixed':e.type==='purchase'));
    return entry?dateLabel(entry.date):'';
  }
  function cats() {
    return header('Колекція котів','goals')+(p.cats.length?'<div class="cat-grid">'+p.cats.filter(id=>CATS[id]).map(id=>button(catSvg(id)+'<b>'+esc(CATS[id].n)+'</b><span class="rar r-'+CATS[id].r+'">'+RAR[CATS[id].r]+'</span><small>'+catDate(id)+'</small>','cat',id,'cat-card')).join('')+'</div>':
      '<div class="card empty">'+ic('cat',44)+'<h2>Тут житимуть ваші коти</h2><p class="note">Перший внесок у ціль приведе Кота-Монетку. Перша покупка цілі — Кошеня-Зірочку.</p></div>')+
      '<p class="note">Нові коти з’являються, коли ви відкладаєте гроші та здійснюєте свої цілі.</p>';
  }
  function catScreen() {
    const cat=CATS[params.id];
    if(!cat||!p.cats.includes(params.id))return cats();
    return header(esc(cat.n),'cats')+'<div class="stage">'+catSvg(params.id)+'<span class="rar r-'+cat.r+'">'+RAR[cat.r]+'</span><p>'+esc(cat.story)+'</p><small>'+catDate(params.id)+'</small></div>'+button('Показати появу ще раз','cat-replay',params.id,'second');
  }
  function activeAccounts() {
    return p.accounts.filter(a=>!a.deleted&&!a.archived);
  }
  function paymentScreen() {
    const accounts=activeAccounts();
    const item=(store.paymentSchedules||[]).find(x=>x.id===params.id);
    const list=(store.paymentSchedules||[]).map(x=>row(esc(x.name),money(x.amount,x.currency)+(x.active?'':' · На паузі'),ic('right',18),'edit-payment',x.id)).join('');
    const schedules='<div class="list">'+list+'</div>';
    const statuses=(store.automationOccurrences||[]).filter(e=>e.kind==='payment').slice(-10).reverse();
    const statusList=statuses.map(e=>row(esc((store.paymentSchedules||[]).find(x=>x.id===e.scheduleId)?.name||'Регулярний платіж'),dateLabel(e.date),({applied:'Записано',skipped:'Пропущено','needs-review':'Потребує уточнення'})[e.status]||'',e.status==='needs-review'?'skip-review':null,e.id)).join('');
    if(!accounts.length)return header('Регулярні платежі','more')+schedules+'<p class="note">Додайте рахунок для списання.</p>';
    return header('Регулярні платежі','more')+schedules+form('payment-rule',
      field('pay-name','Назва',item?.name||'','text','required maxlength="60"')+
      select('pay-account','Рахунок списання',options(accounts,item?.account||accounts[0].id,a=>a.name))+
      currencyPicker('pay-currency',currencies,item?.currency||store.currency,'Валюта')+
      field('pay-amount','Сума',item?item.amount/100:'','text','required inputmode="decimal"')+
      field('pay-date','Перший платіж',item?.firstDate||today(),'date','required')+
      select('pay-interval','Як часто?',options(['weekly','monthly','quarterly','yearly'],item?.interval||'monthly',x=>({weekly:'Щотижня',monthly:'Щомісяця',quarterly:'Щокварталу',yearly:'Щороку'})[x]))+
      toggle('pay-active','Враховувати за розкладом',item?.active??true,'Запис у Hamzi. Банк не списує гроші.'),item?'Зберегти зміни':'Додати платіж')+
      (item?.active?button('Пропустити '+dateLabel(HamziAutomation.nextDate(item,store.date)),'skip-payment',item.id):'')+(item?button('Новий платіж','go','payments','second'):'')+statusList;
  }
  function reconcileScreen() {
    const accounts=activeAccounts();
    const fields=accounts.map(a=>'<div class="sec"><h2>'+esc(a.name)+'</h2></div>'+Object.entries(a.balances).map(([c,n])=>
      field('reconcile-'+a.id+'-'+c,'Фактично · '+currencyLabel(c),n/100,'text','required inputmode="decimal" data-reconcile="'+esc(a.id)+'" data-currency="'+esc(c)+'"')).join('')).join('');
    return header('Звірка залишків','accounts')+(fields?form('reconcile',fields+
      '<p id="reconcile-preview" class="info" aria-live="polite"></p>','Зберегти фактичні залишки'):'<p class="note">Немає валютних залишків для звірки.</p>');
  }
  document.addEventListener('input',event=>{if(event.target.matches('[data-reconcile]'))previewReconcile();});
  function reconcileBalances() {
    return [...$('view').querySelectorAll('[data-reconcile]')].map(input=>{
      if(!input.value.trim())throw new Error('Вкажіть фактичний залишок у кожному полі.');
      return {account:input.dataset.reconcile,currency:input.dataset.currency,amount:amount(input.value)};
    });
  }
  function previewReconcile() {
    const preview=$('reconcile-preview');
    if(!preview)return;
    try {
      const delta=reconcileBalances().reduce((sum,x)=>sum+(x.amount-(aBy(x.account).balances[x.currency]||0))*store.rates[x.currency],0);
      const free=E.total(p,store.rates)-E.pool(p,store.rates);
      const deficit=Math.max(0,-free-delta)-Math.max(0,-free);
      preview.textContent='Капітал після звірки: '+shown(E.total(p,store.rates)+delta)+'.'+(deficit>0?' Нова нестача для цілей: '+shown(deficit)+'.':'');
    } catch (error) { preview.textContent=error.message; }
  }
  function minimumScreen() {
    const current=p.minimumFree||{};
    return header('Мінімальний вільний залишок','more')+form('min-free',
      currencyPicker('min-currency',currencies,current.currency||store.currency,'Валюта')+
      field('min-amount','Сума',current.amount?current.amount/100:'','text','inputmode="decimal" placeholder="0"')+
      '<p class="note">Автоматичні внески залишатимуть цю суму вільною. Вкажіть 0, щоб вимкнути.</p>');
  }
  function goalSchedule(goal, day, from) {
    return {id:goal.id,goal:goal.id,day,interval:'monthly',active:true,
      firstDate:HamziAutomation.firstMonthlyDate(day,from)};
  }
  function defaultGoalDay(project) {
    const income=(store.incomeSchedules||[]).find(s=>s.active&&s.interval==='monthly');
    return income?Number(income.firstDate.slice(-2)):project.salary?.auto?project.salary.day:Number(today().slice(-2));
  }
  function reminderScreen(){
    const config=store.reminders||{};
    return header('Нагадування про звірку','more')+form('reminder',
      toggle('rem-enabled','Нагадувати у Hamzi',config.enabled!==false)+
      field('rem-day','День місяця',config.day||defaultGoalDay(p),'number','required min="1" max="31"')+
      '<p class="note">Нагадування з’явиться під час користування застосунком.</p>');
  }
  function onboarding(){
    const step=store.onboarding;
    if(step==='welcome')return header('Вітаємо у Hamzi')+'<p class="info">Плануйте накопичення й стежте за залишками. Hamzi не переказує гроші з банку.</p>'+
      form('start',currencyPicker('start-cur',currencies,store.currency,'Основна валюта',true),'Продовжити');
    if(step==='account')return header('Перший рахунок')+button('Додати рахунок','go','account-new','primary');
    if(step==='goal')return header('Перша ціль')+button('Створити ціль','go','goal-new','primary')+button('Пропустити','skip-goal');
    return header('Ваш план')+'<div class="list">'+row('Капітал','',shown(E.total(p,store.rates)))+
      p.goals.map(g=>row(esc(g.name),'Щомісяця',money(g.monthly,g.currency))).join('')+'</div>'+
      '<p class="note">Це можна налаштувати й пізніше.</p>'+
      button('Регулярний дохід','new-income-schedule',activeAccounts()[0]?.id)+button('Регулярні платежі','go','payments')+
      button('Мінімальний залишок','go','min-free')+button('На головну','finish-start','','primary');
  }
  function moveScreen(){
    const g=gBy(params.id);
    if(!g||!E.live(g))return goals();
    const targets=p.goals.filter(x=>x!==g&&E.live(x));
    return header('Перерозподілити','goal')+form('move',
      select('move-to','Куди?','<option value="">У вільні гроші</option>'+options(targets,'',x=>x.name+' · '+x.currency))+
      field('move-amount','Сума · '+g.currency,'','text','required inputmode="decimal"')+button('Усе · '+money(E.saved(g,store.rates),g.currency),'move-all',g.id));
  }
  const rest='M36 19 C36 19 36 19 36 19 C36 19 36 19 36 19 C36 19 36 19 36 19 C36 19 36 19 36 19 C36 19 36 19 36 19 Z'
  const pool='M0 56 C22 56 25 55 30 54 C33 53 33 52 34 52 C35 51 37 51 38 52 C39 52 39 53 42 54 C47 55 50 56 72 56 Z'
  // Each stroke starts where the liquid touches the bottom of the symbol.
  const strokes=[
   ['M12 21H5Q3 21 3 19V10L12 3L21 10V19Q21 21 19 21H12','M9 21V14H15V21'],
   ['M12 21H5Q3 21 3 19V7Q3 5 5 5H20V9H5Q3 9 3 7','M20 9H21V21H12','M21 13H16V17H21'],
   ['M12 21A9 9 0 1 1 12 3A9 9 0 1 1 12 21','M12 17A5 5 0 1 1 12 7A5 5 0 1 1 12 17','M12 12L21 3'],
   ['M12 20H3V4','M12 20H21','M6 15L11 9L15 12L21 4'],
   ['M12 12h.1','M4 12h.1','M20 12h.1']
  ]
  function navIcon(i){
   return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">'+strokes[i].map(d=>'<path pathLength="1" '+(i===4?'stroke-width="4" ':'')+'d="'+d+'"/>').join('')+'</svg>'
  }
  const sections=[['home','Головна'],['accounts','Рахунки'],['goals','Цілі'],['forecast','Прогноз'],['more','Ще']]
  let lastPage
  function renderTabs(active){
   const bar=$('tabs')
   const page=sections.findIndex(([id])=>id===active)
   if(!bar.children.length)bar.innerHTML=`<span class="wave" aria-hidden="true"><svg viewBox="0 0 72 56" preserveAspectRatio="none"><defs><linearGradient id="sap" x2="0" y2="1"><stop stop-color="#e3caff"/><stop offset=".46" stop-color="#a475ff"/><stop offset="1" stop-color="#c39cff"/></linearGradient></defs><path fill="url(#sap)" d="${rest}"/></svg></span>`+
   sections.map(([id,n],i)=>`<button type="button" class="tab" data-action="go" data-id="${id}">${navIcon(i)}<span>${n}</span></button>`).join('')

   if(page===lastPage)return
   const buttons=bar.querySelectorAll('.tab')
   buttons.forEach((button,index)=>{
     if(index===page)button.setAttribute('aria-current','page')
     else button.removeAttribute('aria-current')
   })
   bar.style.setProperty('--index',page)
   bar.getAnimations?.({subtree:true}).filter(a=>a.id==='liquid').forEach(a=>a.cancel())
   if(lastPage!==undefined&&!bar.hidden&&!store.calm&&bar.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
     const play=(node,frames,duration,delay=0)=>node.animate(frames,{
       id:'liquid',duration,delay,fill:'backwards',easing:'linear'
     })
     const tab=buttons[page]
     // Stretch one continuous strand, then pinch it at the base.
     const shape=(offset,path)=>({offset,d:'path("'+path+'")'})
     play(bar.querySelector('.wave path'),[
       shape(0,pool),
       shape(.22,'M0 56 C15 56 22 55 27 54 C30 54 32 54 33 54 C35 54 37 54 39 54 C41 54 43 54 46 54 C52 55 58 56 72 56 Z'),
       shape(.40,'M0 56 C24 56 28 54 30 49 C31 46 28 42 30 39 C33 34 39 34 42 39 C44 42 41 46 42 49 C44 54 48 56 72 56 Z'),
       shape(.52,'M34 53 C35 51 34 47 32 44 C30 40 28 35 31 31 C34 27 38 27 41 31 C44 35 42 40 40 44 C38 47 37 51 36 53 Z'),
       shape(.68,'M36 39 C35 34 32 32 32 29 C32 26 33 25 34 25 C35 24 37 24 38 25 C39 25 40 26 40 29 C40 32 37 34 36 39 Z'),
       shape(1,rest)
     ],600)
     play(tab.querySelector('span'),[{opacity:1},{opacity:0,offset:.24},{opacity:0,offset:.76},{opacity:1}],390,177)
     const lines=tab.querySelectorAll('path')
     lines.forEach((line,i)=>{
       const delay=405+i*(page===4?80:120)
       const width=page===4?4:2.35
       play(line,[
         {opacity:1,strokeDasharray:'1 1',strokeDashoffset:0,strokeWidth:width,offset:0},
         {opacity:0,strokeDasharray:'1 1',strokeDashoffset:0,strokeWidth:width,offset:150/(delay+320)},
         {opacity:0,strokeDasharray:'1 1',strokeDashoffset:1,strokeWidth:width+1.6,offset:delay/(delay+320)},
         {opacity:1,strokeDasharray:'1 1',strokeDashoffset:.95,strokeWidth:width+1.6,offset:(delay+30)/(delay+320)},
         {opacity:1,strokeDasharray:'1 1',strokeDashoffset:0,strokeWidth:width}
       ],delay+320)
     })
   }
   lastPage=page
  }

  function runAutomation() {
    if(appearanceWriteBlocked)return;
    const cutoff=today()>store.date?today():store.date;
    const project=E.project(store);
    let next=store;
    if(!store.goalSchedules){
      next={...store,goalSchedules:project.goals.filter(E.live).map(g=>goalSchedule(g,defaultGoalDay(project),cutoff))};
    }
    const salary=project.salary;
    if(!next.legacySalaryMigrated && next.incomeSchedules?.some(x=>x.account===salary?.account&&x.name?.trim().toLowerCase()==='зарплата'))next={...next,legacySalaryMigrated:true};
    if(!next.legacySalaryMigrated&&salary?.auto&&project.accounts.some(a=>a.id===salary.account&&!a.deleted&&!a.archived)){
      next={...next,legacySalaryMigrated:true,incomeSchedules:[...(next.incomeSchedules||[]),{
        id:'hamzi-legacy-salary',name:'Зарплата',account:salary.account,amount:salary.amount,
        sourceCurrency:salary.currency,currency:salary.currency,active:true,interval:'monthly',
        day:salary.day,firstDate:HamziAutomation.firstMonthlyDate(salary.day,project.months.includes(cutoff.slice(0,7))?new Date(Date.UTC(Number(cutoff.slice(0,4)),Number(cutoff.slice(5,7)),0)).toISOString().slice(0,10):cutoff)
      }]};
    }
    if(next.date!==cutoff)next={...next,date:cutoff};
    const repeats=repeatSchedules(project);
    const input=repeats.length?{...next,incomeSchedules:[...(next.incomeSchedules||[]),...repeats]}:next;
    const result=HamziAutomation.applyDue(E,input,cutoff);
    if(result!==input)next={...result,incomeSchedules:next.incomeSchedules};
    if(next!==store)persist(next);
  }
  function render() {
    openSwipeId=null; swipe=null;
    try { runAutomation(); }
    catch (error) { toast=error.message; }
    p=E.project(store); document.body.dataset.look=store.look; document.body.classList.toggle('calm',store.calm);
    if(store.onboarding&&!['account-new','goal-new','income-schedule','payments','min-free'].includes(route)){route='onboarding';params={};}
    const screens={reminder:reminderScreen,stats, onboarding,move:moveScreen,home,accounts,payments:paymentScreen,reconcile:reconcileScreen,'min-free':minimumScreen,account:accountScreen,'account-menu':accountMenu,quick:quickScreen,'edit-balance':editBalanceScreen,income:incomeScreen,transfer:transferScreen,goals,goal:goalScreen,'goal-new':goalForm,contribute:contributeScreen,purchase:purchaseScreen,'debt-payment':debtPaymentScreen,event:eventScreen,forecast,more,salary:salaryScreen,'account-new':accountForm,rates:ratesScreen,cats,cat:catScreen,'income-schedule':incomeScheduleScreen,history:()=>header('Історія операцій','more')+(E.canUndo(store,store.events.at(-1)?.id)?button('Скасувати останню операцію','undo',store.events.at(-1).id):'')+historyRows(p.history)};
    if(!Object.hasOwn(screens,route)) route='home';
    try { sessionStorage.setItem(VIEW_KEY,JSON.stringify({route,params,lastTab})); } catch (_) {}
    $('view').classList.toggle('account-form-view',accountForms.includes(route));
    $('view').classList.toggle('account-create-view',route==='account-new');
    document.querySelector('.app').classList.toggle('account-creating',route==='account-new');
    $('tabs').hidden=!!store.onboarding||route==='account-new';
    const showHeader=store.look==='b'&&['home','accounts','goals','forecast','more'].includes(route);
    const appHeader=showHeader?'<header class="hamzi-header"><span class="hamzi-wordmark"><img src="mascots/hamzi-mark.png" alt="" width="32" height="32">Hamzi</span><div class="hamzi-overview-tools">'+curCtl()+'</div></header>':'';
    let html=appHeader+screens[route]();
    if(overlay)html+=overlay;
    $('view').innerHTML=(storageWarning?'<div class="warn">'+esc(storageWarning)+'</div>':'')+html;
    renderTabs(lastTab);
    if($('goal-confirm')){
      $('goal-confirm').addEventListener('cancel',ev=>{ev.preventDefault();overlay=null;render();});
      $('goal-confirm').showModal();
    }
    if(route==='home')window.dispatchEvent(new Event('hamzi-home'));
    if(toast){showToast(toast);toast='';}
    refreshMoneyFields();
    for(const input of $('view').querySelectorAll('[data-digit-limit]'))input.dataset.lastDigits=input.value;
    if(route==='account-new'){refreshInitialBalanceOptions();updateAccountCreatePreview();}
    if(route==='quick')previewQuick();
    if(route==='income')updateIncomeSave();
    if(route==='reconcile')previewReconcile();
    if(route==='edit-balance')updateEditSave();
    if(route==='transfer'&&$('x-amount'))updateTransferPreview();
    if(route==='goal-new')previewGoal();
    if(route==='purchase')previewPurchase();
    if(route==='contribute')previewContribution();
    if(route==='income-schedule')previewIncomeSchedule();
  }
  function setSwipeOpen(id) {
    openSwipeId=id;
    document.querySelectorAll('.swipe-account').forEach(card=>{const on=card.dataset.swipeId===id;card.classList.toggle('open',on);card.classList.remove('dragging');card.querySelector('.swipe-body').style.transform='';const trash=card.querySelector('.swipe-trash');trash.tabIndex=on?0:-1;trash.setAttribute('aria-hidden',on?'false':'true');});
  }
  function closeDeleteDialog() { const dialog=$('account-delete-dialog');if(dialog&&dialog.open)dialog.close();deleteAccountId=null;$('ov').innerHTML=''; }
  function showDeleteDialog(id, choosingDestination = false) {
    const account = aBy(id);
    if (!account || account.deleted) throw new Error('Рахунок уже видалено.');
    if ($('account-delete-dialog')?.open) closeDeleteDialog();
    setSwipeOpen(null);
    deleteAccountId = id;
    const others = p.accounts.filter(a => !a.archived && !a.deleted && a.id !== id);
    const accountValue=E.value(account.balances,store.rates);
    const deficit=Math.max(0,accountValue-Math.max(0,E.free(p,store.rates)));
    const balances = Object.entries(account.balances).filter(([,n]) => n > 0).map(([c,n]) => money(n,c)).join(' · ') || '0';
    const title = choosingDestination ? 'Куди переказати кошти?' : 'Видалити «' + esc(account.name) + '»?';
    const actions = choosingDestination
      ? (others.length
        ? '<p class="info">Залишок перейде на вибраний рахунок у застосунку. Загальна сума не зміниться.</p>'+
          form('delete-transfer',select('delete-target','Рахунок призначення',options(others,others[0].id,a=>a.name)),'Переказати й видалити')
        : '<p class="note">Немає іншого рахунку для переказу.</p>'+
          button('Додати рахунок','delete-account-add-target',id,'primary')) +
        button('Назад','delete-account-dialog',id,'second')
      : (accountValue>0?'<p class="info">Після видалення залишок не входитиме в капітал.'+(deficit>0?' Нова нестача для цілей: '+shown(deficit)+'.':'')+'</p>':'')+'<div class="delete-actions">'+
        button('Переказати на інший рахунок','delete-account-choose',id,'primary')+
        button('Видалити рахунок','delete-account-remove',id,'second danger')+'</div>';
    $('ov').innerHTML = '<dialog id="account-delete-dialog" class="account-delete-dialog" aria-labelledby="account-delete-title">' +
      '<div class="sheet-drag"><div class="sheet-handle" aria-hidden="true"></div><h2 id="account-delete-title" tabindex="-1" autofocus>'+title+'</h2></div>' +
      button('×','delete-account-cancel','','sheet-close','aria-label="Закрити"') +
      '<p class="note">На рахунку: '+balances+'</p>'+actions+'<div class="error" id="delete-error" role="alert"></div></dialog>';
    const dialog = $('account-delete-dialog');
    const handle = dialog.querySelector('.sheet-drag');
    let drag;
    handle.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      drag = { id:event.pointerId, x:event.clientX, y:event.clientY };
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      dialog.style.transform = 'translateY('+Math.max(0,event.clientY-drag.y)+'px)';
    });
    handle.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      const distance = event.clientY-drag.y;
      if (distance > 65 && distance > Math.abs(event.clientX-drag.x)) closeDeleteDialog();
      drag = null;
      dialog.style.transform = '';
    });
    handle.addEventListener('pointercancel', () => { drag = null; dialog.style.transform = ''; });
    dialog.addEventListener('cancel', event => { event.preventDefault(); closeDeleteDialog(); });
    dialog.showModal();
  }
  let backSwipe;
  $('view').addEventListener('pointerdown',ev=>{
    if(!accountForms.includes(route)||ev.pointerType!=='touch'||!ev.isPrimary||
      ev.target.closest('input, textarea, select, button, .movement-picker[open]'))return;
    backSwipe={id:ev.pointerId,route,x:ev.clientX,y:ev.clientY};
  });
  document.addEventListener('pointercancel',ev=>{
    if(backSwipe?.id===ev.pointerId)backSwipe=null;
  });
  document.addEventListener('pointerup',ev=>{
    if(backSwipe?.id!==ev.pointerId)return;
    const start=backSwipe;
    backSwipe=null;
    const dx=ev.clientX-start.x, dy=Math.abs(ev.clientY-start.y);
    if(start.route===route&&dx>=70&&dx>dy*1.5) $('view').querySelector('.back')?.click();
  });
  // A horizontal drag reveals one trash button; normal vertical scroll is untouched.
  document.addEventListener('pointerdown',ev=>{
    const body=ev.target.closest('.swipe-body');if(!body)return;if(ev.pointerType==='mouse'&&ev.button!==0)return;
    const card=body.closest('.swipe-account');swipe={card,body,id:card.dataset.swipeId,startX:ev.clientX,startY:ev.clientY,base:openSwipeId===card.dataset.swipeId?-80:0,horizontal:false,pointer:ev.pointerId};
  });
  document.addEventListener('pointermove',ev=>{
    if(!swipe||ev.pointerId!==swipe.pointer)return;const dx=ev.clientX-swipe.startX,dy=ev.clientY-swipe.startY;
    if(!swipe.horizontal){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){swipe=null;return;}if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.25)return;const current=swipe;setSwipeOpen(current.id===openSwipeId?openSwipeId:null);swipe=current;swipe.horizontal=true;try{swipe.body.setPointerCapture(ev.pointerId);}catch(_){}}
    if(ev.cancelable)ev.preventDefault();
    const offset=Math.max(-80,Math.min(0,swipe.base+dx));
    swipe.card.classList.toggle('dragging',offset<0);
    swipe.body.style.transform='translateX('+offset+'px)';
  },{passive:false});
  document.addEventListener('pointerup',ev=>{if(!swipe||ev.pointerId!==swipe.pointer)return;const current=swipe;swipe=null;if(!current.horizontal)return;const dx=ev.clientX-current.startX;setSwipeOpen(current.base+dx < -35?current.id:null);suppressSwipeClickUntil=Date.now()+350;});
  document.addEventListener('pointercancel',()=>{if(swipe){swipe=null;setSwipeOpen(openSwipeId);}});
  function previewPurchase() {
    if(!$('b-price'))return;
    const submit=$('b-price').form.querySelector('[type="submit"]');
    $('purchase-preview').innerHTML='';
    $('purchase-error').textContent='';
    submit.disabled=true;
    try {
      const goal=gBy(params.id), price=amount(val('b-price')||'0'), currency=val('b-currency'), account=aBy(val('b-account'));
      const value=price*store.rates[currency], remaining=(goal.target-(goal.paid||0))*store.rates[goal.currency];
      if(!account||!currency||(!price&&params.paymentMode!=='credit'))return;
      if(price>(account.balances[currency]||0))throw Error('На рахунку не вистачає грошей.');

      if(params.paymentMode!=='full'&&value>remaining+0.001)throw Error('Сума перевищує залишок до оплати.');
      const effects=E.project(E.append(store,{type:params.paymentMode==='part'?'purchase-part':'purchase',
        goalId:goal.id,account:account.id,amount:price,currency})).history.at(-1);
      $('purchase-preview').dataset.cover=String(effects.cover.length>0);
      $('purchase-preview').innerHTML=coverText(effects.cover)+'<div class="r2"><span>Спишеться</span><b>'+money(price,currency)+'</b></div>'+
        '<div class="r2"><span>Залишиться на рахунку</span><b>'+money((account.balances[currency]||0)-price,currency)+'</b></div>'+
        (params.paymentMode==='part'?'<div class="r2"><span>Залишиться оплатити</span><b>'+money(Math.max(0,Math.round((remaining-value)/store.rates[goal.currency])),goal.currency)+'</b></div>':'');
      submit.disabled=false;
    } catch(error){$('purchase-error').textContent=error.message;}
  }
  function previewGoal() {
    const preview=$('goal-preview'), monthlyInput=$('g-monthly');
    const submit=monthlyInput.form.querySelector('[type="submit"]');
    const hint=$('g-monthly-error');
    hint.textContent='';
    monthlyInput.removeAttribute('aria-invalid');
    submit.disabled=true;
    const raw=val('g-target');
    if(!raw){preview.textContent='Вкажіть, скільки хочете назбирати й скільки можете відкладати на місяць. Порахуємо, коли зберете всю суму.';return;}
    try {
      const target=amount(raw), monthly=amount(val('g-monthly')||'0'), currency=val('g-currency');
      if(!target)throw new Error('Вкажіть, скільки хочете назбирати — більше нуля.');
      if(monthly>target){
        hint.textContent='На місяць можна відкладати не більше '+money(target,currency)+' — це вся сума цілі.';
        monthlyInput.setAttribute('aria-invalid','true');
        monthlyInput.setAttribute('aria-describedby','g-monthly-error');
        preview.textContent='';
        return;
      }
      const g=params.id?gBy(params.id):null, saved=g?E.saved(g,store.rates)*store.rates[g.currency]/store.rates[currency]:0;
      const paid=g?(g.paid||0)*store.rates[g.currency]/store.rates[currency]:0;
      const left=Math.max(0,target-paid-(g?saved:amount(val('g-initial')||'0')));
      const months=monthly?Math.ceil(left/monthly):null;
      preview.textContent=left===0?'На ціль уже вистачає грошей.':
        months===null?'Можна відкладати, коли зручно. Для прогнозу вкажіть суму на місяць.':
        months===1?'Залишилось відкласти '+money(Math.round(left),currency)+'. Вистачить одного щомісячного внеску.':
        'Якщо відкладати '+money(monthly,currency)+' щомісяця, зберете всю суму приблизно через '+counted(months,{one:'місяць',few:'місяці',many:'місяців'})+'.';
      submit.disabled=false;
    } catch(error) { preview.textContent=error.message; }
  }
  function fail(e) { const target=$('account-delete-dialog')?$('delete-error'):$('form-error'); if(target)target.textContent=e.message;else {toast=e.message;render();} }
  document.addEventListener('click',function(ev){const b=ev.target.closest('[data-action]');if(!b)return;const act=b.dataset.action,id=b.dataset.id;try{
    if(Date.now()<suppressSwipeClickUntil&&act==='account'){ev.preventDefault();return;}
    if(act==='undo'){
      const next=E.undo(store,id), after=E.project(next);
      if(!confirm('Скасувати останню операцію? Капітал після скасування '+shown(E.total(after,store.rates))+', на цілях '+shown(E.pool(after,store.rates))+'.'))return;
      persist(next);return go('history',{},'Операцію скасовано.');
    }
    if(act==='skip-income'){
      const item=store.incomeSchedules.find(x=>x.id===id);
      const date=HamziAutomation.nextDate(item,store.date);
      persist(HamziAutomation.skip(store,'income',id,date));
      return go('account',{id:item.account},'Пропущено надходження за '+dateLabel(date));
    }
    if(act==='skip-payment'){
      const rule=store.paymentSchedules.find(x=>x.id===id);
      const date=HamziAutomation.nextDate(rule,store.date);
      persist(HamziAutomation.skip(store,'payment',id,date));
      return go('payments',{},'Пропущено платіж за '+dateLabel(date));
    }
    if(act==='skip-review'){
      if(!confirm('Позначити платіж пропущеним без списання?'))return;
      const entry=store.automationOccurrences.find(e=>e.id===id);
      persist(HamziAutomation.skip(store,'payment',entry.scheduleId,entry.date));return render();
    }
    if(act==='skip-goal'){persist({...store,onboarding:'finish'});return go('onboarding');}
    if(act==='finish-start'){persist({...store,onboarding:null});return go('home');}
    if(act==='move')return go('move',{id});
    if(act==='move-all'){$('move-amount').value=E.saved(gBy(id),store.rates)/100;return;}
    if(act==='export-local'){
      if(!confirm('Файл міститиме всі фінансові дані без шифрування. Зберегти на цьому пристрої?'))return;
      const file=URL.createObjectURL(new Blob([JSON.stringify(store,null,2)],{type:'application/json'}));
      const link=document.createElement('a');link.download='Hamzi-'+today()+'.json';link.href=file;link.click();
      setTimeout(()=>URL.revokeObjectURL(file),30000);return;
    }
    if(act==='restore-local'){
      const key=store.migrationBackup||KEY+'-before-hamzi';
      const restored=E.migrate(MoneyAppearance.migrate(JSON.parse(localStorage.getItem(key))));
      E.project(restored);
      if(!confirm('Повернути дані до переходу на Hamzi? Поточну версію збережемо окремо.'))return;
      const backup=KEY+'-before-restore-'+Date.now();
      localStorage.setItem(backup,storedRaw);
      if(localStorage.getItem(backup)!==storedRaw)throw Error('Копію не створено.');
      persist({...restored,migrationBackup:key});return go('home');
    }
    if(act==='delete-account-dialog'){showDeleteDialog(id);return;}
    if(act==='delete-account-choose'){showDeleteDialog(id,true);return;}
    if(act==='delete-account-add-target'){closeDeleteDialog();return go('account-new',{deleteSource:id});}
    if(act==='delete-account-cancel'){closeDeleteDialog();return;}
    if(act==='delete-account-remove'){commit({type:'account-remove',account:deleteAccountId,mode:'remove'},'Рахунок видалено. Залишок прибрано із загальної суми.');closeDeleteDialog();return goWithToast('accounts');}
    if(act==='account'&&openSwipeId===id){setSwipeOpen(null);return;}
    if(act==='go'&&id==='goal'&&route==='purchase'&&params.paymentDraft){return go('purchase',{id:params.id,paymentMode:'credit'});}
    if(act==='go'&&id==='accounts'&&route==='account-new'&&params.deleteSource&&b.classList.contains('back')){
      const source=params.deleteSource;
      go('accounts');
      return showDeleteDialog(source,true);
    }
    if(act==='go') { if(id==='account'&&!params.account&&!params.id)return go('accounts');if(id==='account'){const e=p.history.find(e=>e.id===params.id);return go('account',{id:params.account||e?.account||params.id,currency:params.currency});} if(id==='goal')return go('goal',{id:params.id});return go(id); }
    if(act==='open-account-design'){editAccountAppearance(appearanceValue('a'),val('a-type'),b,appearance=>{$('a-icon').value=appearance.iconId||'';$('a-color').value=appearance.colorId;$('a-symbol-type').value=appearance.symbolType||'icon';$('a-emoji').value=appearance.emoji||'';updateAccountCreatePreview();});return;}
    if(act==='add-initial-balance'){
      const list=$('initial-balances');
      if(list.children.length>=currenciesForType(val('a-type')).length)throw new Error('Усі валюти вже додано.');
      const index=nextBalanceRow++;
      list.insertAdjacentHTML('beforeend',initialBalanceRow(index,val('a-type')));
      refreshInitialBalanceOptions();
      refreshMoneyFields();
      $('a-currency-'+index+'-control').focus();
      return;
    }
    if(act==='remove-initial-balance'){
      b.closest('[data-balance-row]').remove();
      refreshInitialBalanceOptions();
      return;
    }
    if(act==='quick-comment'){
      const input=$(id), note=b.dataset.note, current=input.value.trim();
      if(current===note||current.split(' · ').includes(note))return;
      const value=current?current+' · '+note:note;
      if(value.length<=input.maxLength){
        input.value=value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      return;
    }
    if(act==='stop-income-repeat'){
      persist({...store,stoppedIncome:[...new Set([...(store.stoppedIncome||[]),id])]});
      toast='Повторення вимкнено.';
      return render();
    }
    if(act==='pick-movement-currency'){
      const fieldId=b.dataset.field;
      if(fieldId==='a-type'){
        const examples={cash:'Гаманець',bank:'Монобанк',dep:'Депозит на рік',savings:'Резерв',biz:'Рахунок ФОП',investment:'Брокерський рахунок',crypto:'Binance',other:'Мій рахунок'};
        $('a-name').placeholder='Наприклад, '+examples[id];
      }
      if(fieldId==='g-currency'&&params.id&&id!==val(fieldId)){
        const rate=store.rates[val(fieldId)]/store.rates[id];
        for(const key of ['g-target','g-monthly']){
          if(val(key))$(key).value=String(Math.round(amount(val(key))*rate)/100);
        }
      }
      const control=setPickerValue(fieldId,id,b.hasAttribute('data-quick-currency')?currencyLabel(id):b.textContent);
      control.parentElement.open=false;
      control.removeAttribute('aria-invalid');
      const hint=$(control.id+'-error');
      if(hint)hint.textContent='';
      if(fieldId==='x-to-currency')$('x-to-currency').dataset.manual='true';
      if(fieldId==='x-currency'&&!$('x-to-currency').dataset.manual)
        setPickerValue('x-to-currency',id,currencyLabel(id));
      if(fieldId==='edit-currency'){
        const balance=aBy(params.id).balances[id];
        $('edit-current').textContent='На рахунку: '+money(balance,id);
      }
      if(fieldId==='a-type')updateInitialBalanceCurrencies(id);
      refreshMoneyFields();
      if(fieldId.startsWith('a-currency-'))refreshInitialBalanceOptions();
      if(fieldId==='q-currency')previewQuick();
      if(fieldId==='i-repeat')$('i-repeat-custom').hidden=id!=='custom';
      if(fieldId==='i-currency'||fieldId==='i-repeat')updateIncomeSave();
      if(fieldId==='edit-currency')updateEditSave();
      if(route==='transfer')updateTransferPreview();
      if(route==='contribute')previewContribution();
      if(route==='goal-new')previewGoal();
      if(route==='income-schedule')previewIncomeSchedule();
      if(route==='purchase')previewPurchase();
      if(control.offsetParent)control.focus();
      return;
    }
    if(act==='history-currency'){params.historyCurrency=id;return render();}
    if(act==='account-summary-currency'){
      persist({...store,accountSummaryCurrencies:{...store.accountSummaryCurrencies,[params.id]:id}});
      return render();
    }
    if(act==='set-currency'){persist({...store,currency:id});return render();}
    if(act==='account')return go('account',{id});
    if(act==='account-menu')return go('account-menu',{id});
    if(act==='account-currency'){params.currency=params.currency===id?'':id;return render();}
    if(act==='account-filter'){params.filter=id;return render();}
    if(act==='quick'||act==='transfer'){
      const currency=b.dataset.currency;
      if(!Object.values(aBy(id).balances).some(balance=>balance>0)){
        toast='На цьому рахунку поки немає грошей.';
        return goWithToast('income',{id,currency});
      }
      return go(act,{id,currency});
    }
    if(act==='purchase-mode'){return go('purchase',{id:params.id,paymentMode:id});}
    if(act==='purchase-mode-back'){return go('purchase',{id:params.id});}
    if(act==='purchase-step-back'){return go('purchase',{id:params.id,paymentMode:'credit'});}
    if(act==='debt-payment')return go('debt-payment',{id});
    if(act==='new-income-schedule')return go('income-schedule',{id});
    if(act==='edit-income-schedule'){
      const schedule=id==='legacy-salary'?legacyIncomeSchedule():(store.incomeSchedules||[]).find(item=>item.id===id);
      if(schedule)return go('income-schedule',{id:schedule.account,schedule:id});
      return;
    }
    if(act==='goal-example'){
      $('g-name').value=id;chooseGoalIcon(guessGoalIcon(id));previewGoal();return;
    }
    if(act==='account-appearance'){const a=aBy(id);editAccountAppearance(MoneyAppearance.resolveAccount(a),a.type,b,appearance=>{commit({type:'account-settings',account:id,changes:{appearance}},'Оформлення збережено.');render();});return;}
    if(act==='appearance-icon'||act==='appearance-color'){
      const prefix=b.dataset.prefix, field=act==='appearance-icon'?'icon':'color';
      $(prefix+'-'+field).value=id;if(prefix==='g'&&field==='icon')$('g-icon').dataset.manual='true';
      document.querySelectorAll('[data-action="'+act+'"][data-prefix="'+prefix+'"]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.id===id)));
      $(prefix+'-icon-preview').innerHTML=ic(val(prefix+'-icon'),24,null,val(prefix+'-color'));
      if(prefix==='a')updateAccountCreatePreview();
      document.querySelectorAll('[data-action="appearance-icon"][data-prefix="'+prefix+'"]').forEach(button=>button.innerHTML=ic(button.dataset.id,24,null,val(prefix+'-color')));
      return;
    }
    if(act==='goal-icon'){chooseGoalIcon(id,true);return;}
    if(act==='confirm-release-goal'){
      commit({type:'goal-release',goalId:id},'Ціль видалено. Накопичення повернуто у вільні гроші.');
      return goWithToast('goals');
    }
    if(act==='cancel-release-goal'){overlay=null;return render();}
    if(act==='cat')return go('cat',{id});
    if(act==='cat-replay'){
      overlay='<div class="ov" role="dialog" aria-modal="true" aria-label="Кіт у колекції"><div class="catwrap">'+catSvg(id)+'</div><div class="msg"><small>Друг у вашій колекції</small><h2>'+esc(CATS[id].n)+'</h2><p>'+esc(CATS[id].story)+'</p></div><div class="btns">'+button('До колекції','close-cat-replay','','main')+'</div></div>';
      return render();
    }
    if(act==='close-cat-replay'){overlay=null;return go('cats');}
    if(act==='stats-period')return go('stats',{months:Number(id)});
    if(act==='edit-payment')return go('payments',{id});
    if(act==='goal')return go('goal',{id});
    if(act==='income')return go(act,{id,currency:b.dataset.currency});
    if(act==='edit-balance')return go('edit-balance',{id,currency:b.dataset.currency});
    if(act==='edit-goal')return go('goal-new',{id});
    if(act==='contribute'||act==='purchase')return go(act,{id});
    if(act==='event')return go('event',{id,account:route==='account'?params.id:null});
    if(act==='pause-goal'){const g=gBy(id);commit({type:'goal-settings',goalId:id,changes:{status:g.status==='paused'?'active':'paused'}},g.status==='paused'?'Внески відновлено.':'Внески на паузі. Накопичення збережено.');}
    else if(act==='release-goal'){
      const g=gBy(id);
      overlay='<dialog id="goal-confirm" class="goal-confirm" aria-labelledby="release-title"><h2 id="release-title">Видалити ціль?</h2><p>Накопичення з цілі «'+esc(g.name)+'» стануть вільними. Залишки рахунків не зміняться.</p>'+
        button('Видалити','confirm-release-goal',id,'primary')+button('Скасувати','cancel-release-goal','','second')+'</dialog>';
    }
    else if(act==='archive-account'){commit({type:'account-settings',account:id,changes:{archived:true}},'Рахунок в архіві.');return goWithToast('accounts');}
    else if(act==='restore-account'){commit({type:'account-settings',account:id,changes:{archived:false}},'Рахунок відновлено.');}
    else if(act==='account-currencies'){
      const a=aBy(id), codes=Object.keys(a.balances), allowed=currenciesForType(a.type).filter(c=>!codes.includes(c));
      overlay='<div class="list">'+codes.map(c=>row(esc(c),money(a.balances[c],c),codes.length>1?'Прибрати':'',codes.length>1?'remove-currency':null,c)).join('')+'</div>'+
        (allowed.length?form('add-currency',currencyPicker('new-cur',allowed,'','Валюта',true),'Додати валюту'):'');
    }
    else if(act==='remove-currency'){commit({type:'account-currency',account:params.id,currency:id,remove:true});return goWithToast('account',{id:params.id});}
    else if(act==='rename-account'){const a=aBy(id);overlay=form('rename',field('rename-name','Назва рахунку',a.name,'text','required maxlength="80"')+select('rename-type','Тип рахунку',options([...new Set(['cash','bank','dep',a.type])],a.type,x=>names[x])),'Зберегти');}
    else if(act==='look'){persist({...store,look:id});}
    else if(act==='period'){period=Number(id);}
    else if(act==='process-month'&&demoMode){runAutomation();}
    else if(act==='next-month'&&demoMode){persist({...store,date:E.nextMonth(store.date)});runAutomation();}
    else if(act==='reset'&&demoMode){let n=E.seed(id==='no-goals',today());if(id==='shortage'){n.base.accounts=[{id:'wise',name:'Демо · картка',type:'bank',color:1,balances:{USD:1000000},checked:n.date}];n.base.goals=[{id:'home',name:'Квартира',icon:'home',currency:'USD',target:26000000,monthly:100000,holdings:{USD:900000},auto:true,protected:false,status:'active'},{id:'laptop',name:'Ноутбук',icon:'laptop',currency:'USD',target:200000,monthly:10000,holdings:{USD:100000},auto:true,protected:false,status:'active'}];}if(id==='laptop'){n.base.goals=[{id:'laptop',name:'Ноутбук',icon:'laptop',currency:'USD',target:50000,monthly:16667,holdings:{USD:50000},auto:true,protected:false,status:'active'}];}persist(E.migrate(MoneyAppearance.migrate(n)));overlay=null;route='home';params={};lastTab='home';toast='Демо готове. Усі суми вигадані.';}
    else return;
    render();
  }catch(e){fail(e);}});
  function showToast(message) {
    const notice=$('app-toast');
    clearTimeout(toastTimer);
    notice.textContent=message;
    toastTimer=setTimeout(() => { notice.textContent=''; },4000);
  }
  function goWithToast(next, data={}) { go(next,data,toast); }
  document.addEventListener('submit',function(ev){const f=ev.target.closest('[data-form]');if(!f)return;ev.preventDefault();try{const type=f.dataset.form;
    if(type==='correct'){
      const next=E.correct(store,params.id,amount(val('correct-amount')));
      if(next===store)return go('history');
      const after=E.project(next);
      if(!confirm('Капітал після виправлення '+shown(E.total(after,store.rates))+', на цілях '+shown(E.pool(after,store.rates))+'. Зберегти?'))return;
      persist(next);return go('history',{},'Суму виправлено.');
    }
    if(type==='reminder'){
      const day=Number(val('rem-day'));
      if(!Number.isInteger(day)||day<1||day>31)throw Error('Виберіть день від 1 до 31.');
      persist({...store,reminders:{enabled:$('rem-enabled').checked,day}});
      return go('more',{},'Нагадування збережено.');
    }
    if(type==='start'){persist({...store,currency:val('start-cur'),onboarding:'account'});return go('onboarding');}
    if(type==='move'){
      const event={type:'goal-move',goalId:params.id,to:val('move-to')||null,amount:amount(val('move-amount'))};
      const next=E.append(store,event), result=E.project(next).history.at(-1);
      if(event.to&&!confirm('До цілі «'+gBy(event.to).name+'» надійде '+money(result.received,result.toCurrency)+'. Підтвердити?'))return;
      persist(next);return go('goal',{id:params.id},'Накопичення перерозподілено.');
    }
    if(type==='reconcile'){
      commit({type:'reconcile',balances:reconcileBalances(),date:today()},'Залишки звірено.');
      return goWithToast('accounts');
    }
    if(type==='min-free'){
      commit({type:'min-free',amount:amount(val('min-amount')||'0'),currency:val('min-currency')},'Налаштування збережено.');
      return goWithToast('more');
    }
    if(type==='payment-rule'){
      const name=val('pay-name').trim(), sum=amount(val('pay-amount'));
      const firstDate=val('pay-date');
      if(!name||!sum||!firstDate)throw new Error('Вкажіть назву, додатну суму й дату.');
      const old=(store.paymentSchedules||[]).find(x=>x.id===params.id);
      if(!old&&firstDate<today())throw new Error('Оберіть сьогоднішню або майбутню дату.');
      const schedule={id:old?.id||'payment-'+crypto.randomUUID(),name,amount:sum,account:val('pay-account'),
        currency:val('pay-currency'),firstDate,interval:val('pay-interval'),active:$('pay-active').checked,effectiveFrom:today()};
      persist({...store,paymentSchedules:[...(store.paymentSchedules||[]).filter(x=>x.id!==schedule.id),schedule]});
      return go('payments',{},'Розклад збережено.');
    }

    if(type==='delete-transfer'){commit({type:'account-remove',account:deleteAccountId,mode:'transfer',to:val('delete-target')},'Залишок перенесено. Рахунок видалено.');closeDeleteDialog();return goWithToast('accounts');}
    if(type==='quick'){if(!validateMovement('q')||!spendingInput('q',val('q-currency')))return;const payload=quickPayload();commit(payload,'Зняття записано.');return goWithToast('account',{id:params.id,currency:params.currency});}
    if(type==='edit-balance'){
      const id=params.id, currency=val('edit-currency');
      if(!currency)throw new Error('Виберіть валюту.');
      if(!val('edit-amount').trim())throw new Error('Введіть новий залишок.');
      commit({type:'balance',account:id,currency,amount:amount(val('edit-amount')),asExpense:false,
        explicitEdit:true,note:val('edit-note').trim()},'Залишок збережено.');
      return goWithToast('account',{id,currency:params.currency});
    }
    if(type==='income'){
      if(!validateMovement('i'))return;
      const repeat=incomeRepeat();
      const date=store.date>today()?store.date:today();
      commit({type:'income',account:params.id,currency:val('i-currency'),amount:movementAmount('i'),
        note:val('i-note').trim()||'Дохід',...(repeat?{repeat,date}:{})},'Дохід записано.');
      return goWithToast('account',{id:params.id,currency:params.currency});
    }
    if(type==='transfer'){
      const currency=val('x-currency'), toCurrency=val('x-to-currency'), to=val('x-to');
      if(!currency)throw new Error('Виберіть валюту переказу.');
      if(!val('x-amount').trim())throw new Error('Введіть, скільки надіслали.');
      if(!spendingInput('x',currency))return;
      if(!to)throw new Error('Виберіть рахунок призначення.');
      if(!toCurrency)throw new Error('Виберіть валюту отримання.');
      if(!val('x-received').trim())throw new Error('Введіть, скільки отримали.');
      commit({type:'transfer',account:params.id,to,currency,toCurrency,amount:amount(val('x-amount')),
        received:amount(val('x-received')),fee:amount(val('x-fee').trim()||'0'),note:to===params.id?'Обмін валют':'Переказ між своїми рахунками'},
        to===params.id?'Обмін валют записано.':'Переказ записано.');
      return goWithToast('account',{id:params.id,currency:params.currency});
    }
    if(type==='goal-save'){
      previewGoal();
      if($('g-monthly').form.querySelector('[type="submit"]').disabled)return;
      const existing=gBy(params.id);
      const changes={name:val('g-name').trim(),icon:val('g-icon'),appearance:appearanceValue('g'),
        currency:val('g-currency'),target:amount(val('g-target')),monthly:amount(val('g-monthly')||'0'),auto:$('g-auto').checked};
      if(!changes.name||!changes.target)throw new Error('Вкажіть назву й додатну суму цілі.');
      const day=Number(val('g-day'));
      if(!Number.isInteger(day)||day<1||day>31)throw new Error('Оберіть день від 1 до 31.');
      const id=existing?.id||'g'+(store.sequence+1);
      const event=existing?{type:'goal-settings',goalId:id,changes}:
        {type:'goal-create',goal:{id,...changes,holdings:{},pinned:false,status:'active'}};
      let next=E.append(store,event);
      const initial=existing?0:amount(val('g-initial')||'0');
      if(initial){
        if(initial>changes.target||initial*store.rates[changes.currency]>E.free(p,store.rates))throw Error('Початкове накопичення перевищує вартість цілі або вільні гроші.');
        const plan=E.planContribution(E.project(next),store.rates,id,initial);
        if(plan.equivalent!==initial)throw Error('Суму не можна точно розподілити. Спробуйте меншу суму.');
        next=E.append(next,{type:'contribute-mixed',goalId:id,currency:changes.currency,amounts:plan.amounts});
        if(p.minimumFree&&E.free(E.project(next),store.rates)<p.minimumFree.amount*store.rates[p.minimumFree.currency]&&!confirm('Залишиться менше за встановлений мінімум. Продовжити?'))return;
      }
      const after=E.project(next);
      if(existing&&(existing.currency!==changes.currency||after.history.at(-1).released)){
        const updated=after.goals.find(x=>x.id===id);
        if(!confirm('Після зміни буде відкладено '+money(E.saved(updated,store.rates),updated.currency)+' з '+money(updated.target,updated.currency)+'. Надлишок повернеться у вільні гроші. Зберегти?'))return;
      }
      const schedule=(store.goalSchedules||[]).find(x=>x.goal===id);
      const updated=schedule?.day===day?schedule:goalSchedule({id},day,today()>store.date?today():store.date);
      persist({...next,goalSchedules:[...(store.goalSchedules||[]).filter(x=>x.goal!==id),updated],
        onboarding:store.onboarding==='goal'?'finish':store.onboarding});
      return go(existing?'goal':store.onboarding==='finish'?'onboarding':'goal',{id},existing?'Ціль оновлено.':'Ціль створено.');
    }
    if(type==='contribute'){
      const contribution=previewContribution();
      if(!contribution)return;
      const goal=gBy(params.id);
      const event=contribution.amounts?{type:'contribute-mixed',goalId:goal.id,currency:goal.currency,amounts:contribution.amounts}:
        {type:'contribute',goalId:goal.id,currency:contribution.currency,amount:contribution.requested};
      const next=E.append(store,event);
      if(p.minimumFree && E.free(E.project(next),store.rates)<p.minimumFree.amount*store.rates[p.minimumFree.currency] &&
        !confirm('Після внеску залишиться менше за вказаний мінімум. Продовжити?'))return;
      persist(next);toast='Внесок збережено.';
      return goWithToast('goal',{id:goal.id});
    }
    if(type==='link-spend'){
      commit({type:'goal-settled',goalId:params.id,sourceId:val('link-id')},'Ціль завершено. Повторного списання немає.');
      return goWithToast('goals');
    }
    if(type==='purchase'){
      previewPurchase();
      if($('b-price').form.querySelector('[type="submit"]').disabled)return;
      const payment={account:val('b-account'),currency:val('b-currency'),amount:amount(val('b-price')||'0')};
      if(params.paymentMode==='credit')return go('purchase',{id:params.id,paymentMode:'credit',paymentDraft:payment});
      if($('purchase-preview').dataset.cover==='true'&&!confirm('Ця оплата зменшить накопичення інших цілей. Продовжити?'))return;
      commit({type:params.paymentMode==='part'?'purchase-part':'purchase',goalId:params.id,...payment,note:params.paymentMode==='part'?'Часткова оплата':'Покупка'},'Оплату записано.');
      return goWithToast('goal',{id:params.id});
    }
    if(type==='credit-purchase'){
      commit({type:'purchase-credit',goalId:params.id,...params.paymentDraft,debtAmount:amount(val('credit-debt')),
        monthlyPayment:amount(val('credit-monthly')),firstPayment:val('credit-date'),note:'Покупка в кредит'},'Покупку та борг записано.');
      return goWithToast('goal',{id:params.id});
    }
    if(type==='debt-payment'){
      commit({type:'debt-payment',goalId:params.id,account:val('debt-account'),currency:val('debt-currency'),
        amount:amount(val('debt-amount')),note:'Платіж за кредитом'},'Платіж записано.');
      return goWithToast('goal',{id:params.id});
    }
    if(type==='income-schedule'){
      previewIncomeSchedule();
      if($('r-amount').form.querySelector('[type="submit"]').disabled)return;
      const changes=scheduleFromForm();
      let next=E.clone(store);
      if(params.schedule==='legacy-salary'&&p.salary?.auto)next=E.append(next,{type:'salary-settings',salary:{...p.salary,auto:false}});
      const legacy=legacyIncomeSchedule();
      if(params.schedule!=='legacy-salary'&&legacy?.account===changes.account&&changes.name.toLocaleLowerCase('uk-UA')==='зарплата')throw Error('Зарплата вже налаштована. Відкрийте її в рахунку для редагування.');
      const duplicate=(next.incomeSchedules||[]).find(item=>item.id!==changes.id&&item.account===changes.account&&item.name.toLocaleLowerCase('uk-UA')===changes.name.toLocaleLowerCase('uk-UA'));
      if(duplicate)throw Error('Таке надходження на цьому рахунку вже є. Відредагуйте його.');
      if(changes.id==='new')changes.id='schedule-'+crypto.randomUUID();
      next.incomeSchedules=[...(next.incomeSchedules||[]).filter(item=>item.id!==changes.id),changes];
      persist(next);toast='Регулярне надходження збережено.';
      return goWithToast('account',{id:params.id});
    }
    if(type==='salary'){const n=amount(val('s-amount'));if(!n)throw new Error('Вкажіть додатну суму зарплати.');commit({type:'salary-settings',salary:{account:val('s-account'),currency:val('s-currency'),amount:n,day:Number(val('s-day')),auto:$('s-auto').checked}},'План зарплати збережено.');return goWithToast('more');}
    if(type==='expense-plan'){persist({...store,expensePlan:amount(val('f-plan')),expensePlanCurrency:store.currency});toast='Прогноз оновлено. Фактичні гроші не змінились.';return render();}
    if(type==='account-create'){
      const accountType=val('a-type');
      const name=val('a-name').trim().replace(/\s+/g,' ')||names[accountType];
      
      const balances=initialBalances();
      const id='a'+(store.sequence+1);
      commit({type:'account-create',accountData:{id,name,type:accountType,color:(store.sequence%4)+1,appearance:appearanceValue('a'),balances,checked:store.date}},
        'Рахунок додано');
      if(store.onboarding==='goal')return goWithToast('onboarding');
      const source=params.deleteSource;
      if(source&&aBy(source)&&!aBy(source).deleted){
        goWithToast('accounts');
        return showDeleteDialog(source,true);
      }
      return goWithToast('account',{id});
    }
    if(type==='rates'){const rates={...store.rates};for(const c of editableRateCodes()){const r=Number(val('rate-'+c));if(!Number.isFinite(r)||r<=0||r>1e8)throw new Error('Курс має бути додатним числом.');rates[c]=r;}persist(E.append({...store,rates,ratesDate:today()},{type:'rate-change'}));toast='Курси оновлено. Оригінальні суми не змінились.';return render();}
    if(type==='account-appearance-save'){const appearance=appearanceValue('ap');commit({type:'account-settings',account:params.id,changes:{appearance}},'Іконку та колір збережено.');overlay=null;return render();}
    if(type==='add-currency'){commit({type:'account-currency',account:params.id,currency:val('new-cur')});return goWithToast('account',{id:params.id});}
    if(type==='rename'){const name=val('rename-name').trim();if(!name)throw new Error('Вкажіть назву.');commit({type:'account-settings',account:params.id,changes:{name,type:val('rename-type')}},'Рахунок оновлено.');overlay=null;return render();}
  }catch(e){fail(e);}});
  function setPickerValue(id,value,label) {
    const control=$(id+'-control');
    $(id).value=value;
    control.querySelector('span').textContent=id.startsWith('a-currency-')?value:label;
    for(const item of $('view').querySelectorAll('[data-field="'+id+'"]'))
      item.setAttribute('aria-pressed',String(item.dataset.id===value));
    return control;
  }
  function showAmountError(id,message) {
    const input=$(id);
    $(id+'-error').textContent=message;
    input.setAttribute('aria-invalid',String(Boolean(message)));
    input.setAttribute('aria-describedby',id+'-error');
  }
  function spendingInput(prefix,currency) {
    const input=$(prefix+'-amount'), raw=input.value.trim();
    const balance=currency?aBy(params.id).balances[currency]:0;
    $(prefix+'-current').textContent=currency?'На рахунку: '+money(balance,currency):'';
    let spent=0, fee=0, message='', feeError='';
    if(raw){
      try {
        spent=amount(raw);
        if(!spent)message='Введіть суму більше нуля.';
      } catch(error) { message=error.message; }
    }
    if(prefix==='x'){
      try { fee=amount(val('x-fee').trim()||'0'); } catch(error) { feeError=error.message; }
      showAmountError('x-fee',feeError);
    }
    if(!message&&currency&&(raw||fee)&&spent+fee>balance){
      message='Не вистачає '+money(spent+fee-balance,currency)+(fee&&spent<=balance?' з урахуванням комісії.':'.');
    }
    showAmountError(input.id,message);
    input.form.querySelector('[type="submit"]').disabled=Boolean(!currency||!spent||message||feeError);
    return message||feeError?0:spent;
  }
  function validAmount(id, allowZero=false) {
    try { return amount(val(id))>0||allowZero; } catch (_) { return false; }
  }
  function updateIncomeSave() {
    let validRepeat=true,repeatError='';
    try { incomeRepeat(); } catch (error) { validRepeat=false;repeatError=error.message; }
    if($('i-repeat-error'))$('i-repeat-error').textContent=repeatError;
    if($('i-repeat-days'))$('i-repeat-days').setAttribute('aria-invalid',String(Boolean(repeatError)));
    $('i-amount').form.querySelector('[type="submit"]').disabled=!val('i-currency')||!validAmount('i-amount')||!validRepeat;
  }
  function updateEditSave() {
    const input=$('edit-amount');
    if(input)input.form.querySelector('[type="submit"]').disabled=!val('edit-currency')||!validAmount(input.id,true);
  }
  function updateTransferPreview() {
    const from=val('x-currency'), to=val('x-to-currency');
    const spent=spendingInput('x',from), received=$('x-received');
    const same=Boolean(from&&from===to);
    if(same) {
      received.value=val('x-amount');
      received.dataset.lastValidAmount=received.value;
    } else if(received.readOnly) {
      received.value='';
      received.dataset.lastValidAmount='';
    }
    received.readOnly=same;
    const preview=$('transfer-rate');
    const destination=val('x-to');
    const sameDestination=same&&destination===params.id;
    $('transfer-destination-error').textContent=sameDestination?'Виберіть іншу валюту для обміну на цьому рахунку.':'';
    const submit=received.form.querySelector('[type="submit"]');
    submit.disabled=!from||!to||!destination||sameDestination||!spent||!validAmount(received.id);
    submit.textContent=destination===params.id?'Записати обмін':'Записати переказ';
    preview.textContent='';
    if(!from||!to||same||!spent||!received.value.trim())return;
    try {
      const rate=conversionText(from,to,spent,amount(received.value));
      if(rate)preview.textContent='Курс обміну: '+rate;
    } catch (_) {}
  }
  function clearMovementError(control) {
    const hint = $(control.id+'-error');
    if (!hint || !control.value.trim()) return;
    hint.textContent = '';
    control.removeAttribute('aria-invalid');
  }
  function fitOpenPickers() {
    const bounds=$('view').getBoundingClientRect();
    const viewport=window.visualViewport;
    const top=Math.max(bounds.top,viewport?.offsetTop||0);
    const bottom=Math.min(bounds.bottom,viewport?viewport.offsetTop+viewport.height:window.innerHeight);
    for(const picker of document.querySelectorAll('.movement-picker[open], .curctl[open]')){
      const control=picker.querySelector('summary').getBoundingClientRect();
      const search=picker.querySelector('.currency-search');
      const overhead=search?search.offsetHeight+18:12;
      const above=control.top-top;
      const below=bottom-control.bottom;
      const opensUp=below<240+overhead&&above>below;
      picker.classList.toggle('picker-up',opensUp);
      picker.style.setProperty('--picker-options-height',Math.max(36,Math.min(230,(opensUp?above:below)-overhead))+'px');
    }
  }
  document.addEventListener('toggle',ev=>{
    if(ev.target.matches?.('.movement-picker[open], .curctl[open]'))fitOpenPickers();
  },true);
  $('view').addEventListener('scroll',fitOpenPickers,{passive:true});
  window.visualViewport?.addEventListener('resize',fitOpenPickers);
  window.visualViewport?.addEventListener('scroll',fitOpenPickers);
  document.addEventListener('click',ev=>{
    for(const picker of document.querySelectorAll('.curctl[open], .movement-picker[open]')){
      if(!picker.contains(ev.target))picker.open=false;
    }
  },true);
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Enter'&&ev.target.id==='q-amount'&&!ev.isComposing){
      ev.preventDefault();
      ev.target.blur();
      return;
    }
    const picker=ev.target.closest('.movement-picker[open], .curctl[open]');
    if(ev.key==='Escape'&&picker){
      ev.preventDefault();
      picker.open=false;
      picker.querySelector('summary').focus();
    }
  });
  document.addEventListener('input',function(ev){
    if(ev.target.matches('.currency-search')){
      const picker = ev.target.closest('.movement-picker');
      let shown = 0;
      for (const choice of picker.querySelectorAll('.currency-item')) {
        choice.hidden = !matchesCurrency(choice.dataset.id,ev.target.value);
        if (!choice.hidden) shown++;
      }
      for (const group of picker.querySelectorAll('.currency-group')) {
        group.hidden = !group.querySelector('.currency-item:not([hidden])');
      }
      picker.querySelector('.currency-options').scrollTop=0;
      picker.querySelector('.currency-no-results').hidden = shown>0;
      return;
    }
    if(ev.target.hasAttribute('data-digit-limit')){
      const input=ev.target,limit=Number(input.dataset.digitLimit);
      if(!/^[0-9]*$/.test(input.value))input.value=input.dataset.lastDigits||'';
      input.value=input.value.slice(0,limit);input.dataset.lastDigits=input.value;
    }
    if(ev.target.matches('.money-input input'))groupAmount(ev.target);
    clearMovementError(ev.target);
    const counter = $(ev.target.id+'-count');
    if(counter) counter.textContent=ev.target.value.length+' / 50';
    if(route==='income-schedule')previewIncomeSchedule();
    if(ev.target.id==='g-name'&&!$('g-icon').dataset.manual)chooseGoalIcon(guessGoalIcon(ev.target.value));
    if(ev.target.id==='c-amount')previewContribution();
    if(['i-amount','i-repeat-days'].includes(ev.target.id))updateIncomeSave();
    if(ev.target.id==='edit-amount')updateEditSave();
    if(route==='quick'&&ev.target.id==='q-amount')previewQuick();if(route==='goal-new')previewGoal();if(route==='purchase')previewPurchase();if(route==='transfer'&&['x-amount','x-received','x-fee'].includes(ev.target.id))updateTransferPreview();});
  document.addEventListener('change',function(ev){const id=ev.target.id;try{
    clearMovementError(ev.target);
    if(id.endsWith('currency'))refreshMoneyFields();
    if(ev.target.name==='c-source')previewContribution();
    if(id==='q-currency')previewQuick();
    if(id==='x-currency'||id==='x-to-currency')updateTransferPreview();
    if(id==='show-currency'){persist({...store,currency:ev.target.value});return render();}
    if(id==='goal-protected'){commit({type:'goal-pin',goalId:params.id,pinned:ev.target.checked},'Пріоритет оновлено.');return render();}
    if(id==='goal-auto'&&ev.target.checked&&!gBy(params.id).monthly)return go('goal-new',{id:params.id},'Вкажіть щомісячний внесок.');
    if(id==='goal-auto'){commit({type:'goal-settings',goalId:params.id,changes:{[id==='goal-protected'?'protected':'auto']:ev.target.checked}},'Налаштування збережено.');return render();}
    if(id==='calm-mode'){persist({...store,calm:ev.target.checked});return render();}
    if(route==='goal-new')previewGoal();
    if(route==='purchase')previewPurchase();
  }catch(e){fail(e);}});
  function refreshDay(){
    if(document.hidden||today()<=store.date)return;
    if(['home','accounts','goals','more','forecast'].includes(route)&&!overlay)render();
  }
  document.addEventListener('visibilitychange',refreshDay);
  window.addEventListener('focus',refreshDay);
  setInterval(refreshDay,60000);
  window.MonthlyExpenseReminderHost={
    key:KEY, day:()=>store.reminders?.day||store.incomeSchedules?.find(x=>x.active&&x.interval==='monthly')?.day||Number(store.incomeSchedules?.find(x=>x.active&&x.interval==='monthly')?.firstDate.slice(-2))||1,
    isReady:()=>store.reminders?.enabled!==false&&!storageWarning&&!store.onboarding&&route==='home',
    leave:()=>go('reconcile')
  };
  try {
    const saved=JSON.parse(sessionStorage.getItem(VIEW_KEY));
    if(saved&&typeof saved.route==='string'&&saved.params&&typeof saved.params==='object'){
      const projected=E.project(store);
      const id=saved.params.id;
      const account=projected.accounts.find(a=>a.id===id);
      const goal=projected.goals.find(g=>g.id===id);
      const accountRoute=['account','account-menu','quick','income','transfer','edit-balance','income-schedule'].includes(saved.route);
      const goalRoute=['goal','contribute','purchase','debt-payment','goal-new'].includes(saved.route);
      const validAccount=!accountRoute||(account&&(saved.route==='account'||!account.deleted));
      const validGoal=!goalRoute||goal||(saved.route==='goal-new'&&!id);
      if(validAccount&&validGoal){
        route=saved.route;
        params=saved.params;
        if(params.deleteSource&&!projected.accounts.some(a=>a.id===params.deleteSource&&!a.deleted))delete params.deleteSource;
        if(['home','accounts','goals','forecast','more'].includes(saved.lastTab))lastTab=saved.lastTab;
      }
    }
  } catch (_) {}
  render();
})();

