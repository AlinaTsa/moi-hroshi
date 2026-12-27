/* Prototype v3: synthetic data only. Independent of money-mini-v1.
 * Money: integer minor units. Rates: UAH per currency unit, for valuation only.
 * Journal replay preserves absolute balance checkpoints; later edits cannot silently
 * create negative account balances. Monthly totals replace unitemized expenses.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MoneyV3 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const clone = x => JSON.parse(JSON.stringify(x));
  const live = g => g.status !== 'done' && g.status !== 'archived';
  // Keep the original demo rates. Additional currencies use an offline UAH valuation snapshot.
  // Source (CC0): https://github.com/fawazahmed0/exchange-api, 2025-11-17.
  const demoRates = {
    UAH: 1, USD: 42, EUR: 48.5, GBP: 56, PLN: 11.5, CHF: 52, CZK: 1.95, SEK: 4.4, NOK: 4.1, DKK: 6.5, JPY: 0.28, CAD: 30, AUD: 27, USDT: 42,
    BTC: 3979204, ETH: 130838.2, USDC: 42.00376, SOL: 5813.788, BNB: 39028.96, XRP: 93.73073, TON: 76.47431,
    AED: 11.43925, AFN: 0.6336148, ALL: 0.5052785, AMD: 0.1102596, ANG: 23.32593,
    AOA: 0.04560016, ARS: 0.02981428, AWG: 23.46964, AZN: 24.71215, BAM: 24.93154,
    BBD: 21.00533, BDT: 0.3438227, BGN: 24.93154, BHD: 111.7305, BIF: 0.01424476,
    BMD: 42.01066, BND: 32.3091, BOB: 6.078006, BRL: 7.929738, BSD: 42.01066,
    BTN: 0.4736762, BWP: 3.034732, BYN: 12.31975, BZD: 20.86916, CDF: 0.01922738,
    CLP: 0.04530394, CNY: 5.912262, COP: 0.01118563, CRC: 0.08384622, CUC: 42.01066,
    CUP: 1.75118, CVE: 0.4422042, DJF: 0.2359485, DOP: 0.6529197, DZD: 0.3231332,
    EGP: 0.8927242, ERN: 2.800711, ETB: 0.272038, FJD: 18.44047, FKP: 55.27378,
    GEL: 15.54648, GHS: 3.826142, GIP: 55.27378, GMD: 0.5733653, GNF: 0.004837206,
    GTQ: 5.482809, GYD: 0.2008936, HKD: 5.404528, HNL: 1.597065, HRK: 6.471811,
    HTG: 0.3205871, HUF: 0.1268316, IDR: 0.002515399, ILS: 13.02428, INR: 0.4736762,
    IQD: 0.03206837, IRR: 0.0009995275, ISK: 0.3307984, JMD: 0.2616525, JOD: 59.2534,
    KES: 0.324966, KGS: 0.4802833, KHR: 0.0104785, KMF: 0.09911597, KPW: 0.04667811,
    KRW: 0.02881098, KWD: 136.8969, KYD: 50.53532, KZT: 0.08014945, LAK: 0.001937817,
    LBP: 0.0004683834, LKR: 0.1372116, LRD: 0.2313749, LSL: 2.456138, LYD: 7.702032,
    MAD: 4.539555, MDL: 2.485947, MGA: 0.009387483, MKD: 0.7931289, MMK: 0.02000903,
    MNT: 0.01175108, MOP: 5.247114, MRU: 1.053483, MUR: 0.9201363, MVR: 2.719641,
    MWK: 0.02425182, MXN: 2.293241, MYR: 10.15346, MZN: 0.6573987, NAD: 2.456138,
    NGN: 0.02916036, NIO: 1.141941, NPR: 0.2959089, NZD: 23.79544, OMR: 109.1192,
    PAB: 42.01066, PEN: 12.47576, PGK: 9.945104, PHP: 0.7105427, PKR: 0.1486756,
    PYG: 0.005960931, QAR: 11.54139, RON: 9.598403, RSD: 0.4168278, RUB: 0.5189997,
    RWF: 0.02892521, SAR: 11.20284, SBD: 5.096587, SCR: 2.979465, SDG: 0.0700307,
    SGD: 32.3091, SHP: 55.27378, SLE: 1.852327, SLL: 0.001852327, SOS: 0.07321587,
    SRD: 1.089092, SSP: 0.009197284, STN: 1.973549, SVC: 4.801218, SYP: 0.003798986,
    SZL: 2.456138, THB: 1.293359, TJS: 4.550276, TMT: 11.97922, TND: 14.33715,
    TOP: 17.45491, TRY: 0.992231, TTD: 6.197605, TWD: 1.351803, TZS: 0.01725435,
    UGX: 0.01176009, UYU: 1.056344, UZS: 0.003490719, VES: 0.1780855, VND: 0.001594799,
    VUV: 0.3441463, WST: 14.95171, XAF: 0.07433698, XCD: 15.51369, XCG: 23.32593,
    XDR: 57.15743, XOF: 0.07433698, XPF: 0.4086244, YER: 0.1761451, ZAR: 2.456138,
    ZMW: 1.858925, ZWG: 1.596278, ZWL: 0.0006388372,
  };
  function seed(noGoals, now) {
    const date = now || '2026-11-13';
    return { schemaVersion: 1, date, currency: 'USD', look: 'a', calm: false,
      rates: { ...demoRates },
      base: {
        accounts: [
          { id: 'wise', name: 'Wise', type: 'bank', color: 1, balances: { USD: 1200000, EUR: 80000 }, checked: date },
          { id: 'cash', name: 'Готівка', type: 'cash', color: 2, balances: { USD: 500000 }, checked: date },
          { id: 'deposit', name: 'Депозит', type: 'dep', color: 4, balances: { USD: 300000 }, checked: date },
          { id: 'demo-biz', name: 'ФОП', type: 'biz', color: 3, balances: { USD: 100000 }, checked: date },
          { id: 'demo-crypto', name: 'Криптогаманець', type: 'crypto', color: 4, balances: { USDT: 50000 }, checked: date },
          { id: 'demo-investment', name: 'Інвестиції', type: 'investment', color: 2, balances: { USD: 200000 }, checked: date }
        ],
        goals: noGoals ? [] : [
          { id: 'home', name: 'Квартира', icon: 'home', currency: 'USD', target: 26000000, monthly: 100000, holdings: { USD: 500000 }, auto: true, protected: false, status: 'active' },
          { id: 'laptop', name: 'Ноутбук', icon: 'laptop', currency: 'USD', target: 50000, monthly: 16667, holdings: { USD: 20000 }, auto: true, protected: false, status: 'active' }
        ],
        salary: { account: 'wise', currency: 'USD', amount: 300000, day: 5, auto: true },
        cats: [],
      }, events: [], sequence: 0 };
  }
  function value(balances, rates) { return Object.entries(balances).reduce((sum, [c, n]) => sum + n * rates[c], 0); }
  function total(p, rates) { return p.accounts.reduce((s, a) => s + (a.deleted ? 0 : value(a.balances, rates)), 0); }
  function migrate(store) {
    if (store.nominalGoals) return store;
    const next = clone(store);
    next.nominalGoals = { after: next.sequence, rates: clone(next.rates) };
    project(next);
    return next;
  }
  function enterNominalGoals(p, rates) {
    const pinned = p.goals.find(g => live(g) && g.pinned) ?? p.goals.find(g => live(g) && g.protected);
    for (const g of p.goals) {
      g.pinned = g === pinned;
      if (!validRate(rates, g.currency)) throw new Error('Потрібен курс валюти цілі.');
      const nominal = Math.round(saved(g, rates));
      checkAmount(nominal, true);
      g.holdings = nominal ? { [g.currency]: nominal } : {};
    }
    p.nominalGoals = true;
  }
  function pool(p, rates) { return p.goals.filter(live).reduce((s, g) => s + value(g.holdings, rates), 0); }
  function free(p, rates) { return total(p, rates) - pool(p, rates); }
  function shortage(p, rates) { return Math.max(0, -free(p, rates)); }
  function saved(g, rates) {
    const codes = Object.keys(g.holdings);
    return !codes.length || (codes.length === 1 && codes[0] === g.currency)
      ? g.holdings[g.currency] || 0 : value(g.holdings, rates) / rates[g.currency];
  }
  function goalRemaining(g) { return Math.max(0, g.target - (g.paid || 0)); }
  function eta(g, rates) { const left = Math.max(0, goalRemaining(g) - saved(g, rates)); return left < .5 ? 0 : g.monthly > 0 && g.status !== 'paused' ? Math.ceil(left / g.monthly) : null; }
  function checkAmount(n, zero) { if (!Number.isSafeInteger(n) || n < (zero ? 0 : 1)) throw new Error('Введіть коректну суму, не більше двох знаків після коми.'); }
  function account(p, id) { const a = p.accounts.find(x => x.id === id); if (!a) throw new Error('Рахунок не знайдено.'); if (a.deleted) throw new Error('Рахунок уже видалено. Нові операції недоступні.'); return a; }
  function goal(p, id) { const g = p.goals.find(x => x.id === id); if (!g) throw new Error('Ціль не знайдено.'); return g; }
  function change(a, c, delta) { const next = (a.balances[c] || 0) + delta; if (next < 0) throw new Error('На цьому рахунку недостатньо грошей. Перевірте суму або наступні операції.'); checkAmount(next,true); a.balances[c] = next; }
  function reserveFree(p, c) {
    return Math.max(0, p.accounts.reduce((s, a) => s + (a.deleted ? 0 : (a.balances[c] || 0)), 0) - (p.nominalGoals ? 0 : p.goals.filter(live).reduce((s, g) => s + (g.holdings[c] || 0), 0)));
  }
  function floorMinor(n) {
    // Tolerate only floating-point noise near an exact minor unit.
    const tolerance = Math.min(0.000001, Number.EPSILON * Math.max(1, Math.abs(n)) * 8);
    return Math.max(0, Math.floor(n + tolerance));
  }
  function validRate(rates, code) {
    return Object.hasOwn(rates, code) && Number.isFinite(rates[code]) && rates[code] > 0;
  }
  function contributionLimit(p, rates, g) {
    if (!validRate(rates, g.currency)) throw new Error('Потрібен курс валюти цілі.');
    const limit = Math.min(free(p, rates), goalRemaining(g) * rates[g.currency] - value(g.holdings, rates));
    if (!Number.isFinite(limit)) throw new Error('Потрібні курси всіх валют накопичень і рахунків.');
    return Math.max(0, limit);
  }
  function planContribution(p, rates, goalId, targetMinor, allowedCodes) {
    checkAmount(targetMinor, true);
    const g = goal(p, goalId);
    if (!live(g)) throw new Error('Ціль уже завершена.');
    const allowed = allowedCodes == null ? null : new Set(allowedCodes);
    const goalRate = rates[g.currency];
    const limit = contributionLimit(p, rates, g);
    const sources = Object.keys(rates).filter(code => validRate(rates, code) && (!allowed || allowed.has(code)))
      .map(code => ({ code, units: reserveFree(p, code), rate: rates[code] }))
      .filter(source => source.units > 0);
    sources.sort((a, b) => (a.code === g.currency ? -1 : b.code === g.currency ? 1 : b.units * b.rate - a.units * a.rate || a.code.localeCompare(b.code)));
    const available = floorMinor(Math.min(limit, sources.reduce((sum, source) => sum + source.units * source.rate, 0)) / goalRate);
    const amounts = {};
    let allocated = 0;
    const budget = Math.min(targetMinor * goalRate, limit);
    for (const { code, units, rate } of sources) {
      const take = Math.min(units, floorMinor((budget - allocated) / rate));
      if (take) {
        amounts[code] = take;
        allocated += take * rate;
      }
    }
    return { available, amounts, complete: targetMinor === 0 || (allocated > 0 && targetMinor - allocated / goalRate < 1), equivalent: floorMinor(allocated / goalRate) };
  }
  function applyMixedContribution(p, rates, g, currency, amounts) {
    if (!live(g)) throw new Error('Ціль уже завершена.');
    if (currency !== g.currency || !amounts || typeof amounts !== 'object' || Array.isArray(amounts)) throw new Error('Некоректний внесок у ціль.');
    const entries = Object.entries(amounts);
    if (!entries.length) throw new Error('Вкажіть суму внеску.');
    let allocated = 0;
    for (const [code, units] of entries) {
      checkAmount(units);
      if (!validRate(rates, code)) throw new Error('Потрібен курс валюти внеску.');
      if (units > reserveFree(p, code)) throw new Error('Недостатньо вільних грошей у валюті ' + code + '.');
      allocated += units * rates[code];
    }
    const limit = contributionLimit(p, rates, g);
    const nominal = floorMinor(allocated / rates[currency]);
    const holdings = { ...g.holdings };
    if (p.nominalGoals) {
      checkAmount(nominal);
      holdings[currency] = saved(g, rates) + nominal;
    } else {
      for (const [code, units] of entries) holdings[code] = (holdings[code] || 0) + units;
    }
    const nextPool = p.goals.filter(live).reduce((sum, item) => sum + value(item === g ? holdings : item.holdings, rates), 0);
    if (!Number.isFinite(allocated) || allocated > limit || nextPool > total(p, rates)) throw new Error('Внесок перевищує вільні гроші або залишок до цілі.');
    // Validate all legs first so a rejected contribution applies none of them.
    g.holdings = holdings;
    return floorMinor(allocated / rates[currency]);
  }
  function contribute(p, rates, g, c, amount, cap) {
    checkAmount(amount, true);
    const need = Math.max(0, (goalRemaining(g) - saved(g, rates)) * rates[g.currency] / rates[c]);
    const n = Math.min(amount, Math.max(0, Math.floor(need + .000001)));
    const available = Math.min(reserveFree(p, c), Math.max(0, Math.floor(free(p, rates) / rates[c] + .000001)));
    if (n > available && !cap) throw new Error('Недостатньо вільних грошей у цій валюті. Зменште внесок або змініть валюту.');
    const actual = cap ? Math.min(n, available) : n;
    if (p.nominalGoals) {
      const nominal = floorMinor(actual * rates[c] / rates[g.currency]);
      if (actual > 0) checkAmount(nominal);
      g.holdings[g.currency] = saved(g, rates) + nominal;
    } else g.holdings[c] = (g.holdings[c] || 0) + actual;
    return actual;
  }
  function releaseProportional(p, rates, shortage, record) {
    const eligible = p.goals.filter(g => live(g) && !g.protected && value(g.holdings, rates) > 0);
    const reserve = eligible.reduce((s, g) => s + value(g.holdings, rates), 0);
    if (shortage <= .001 || reserve <= .001) return;
    const ratio = Math.min(1, shortage / reserve);
    eligible.forEach(g => {
      const changes = {};
      Object.keys(g.holdings).forEach(c => { const n = Math.min(g.holdings[c], Math.floor(g.holdings[c] * ratio)); g.holdings[c] -= n; if (n) changes[c] = n; });
      if (Object.keys(changes).length) record.push({ goal: g.id, amounts: changes });
    });
    // Any rounding remainder goes deterministically to the largest remaining bucket.
    let remaining = shortage - record.reduce((s, r) => s + value(r.amounts, rates), 0);
    const buckets = eligible.flatMap(g => Object.keys(g.holdings).map(c => ({ g, c })));
    buckets.sort((a, b) => b.g.holdings[b.c] * rates[b.c] - a.g.holdings[a.c] * rates[a.c] || a.g.id.localeCompare(b.g.id));
    for (const { g, c } of buckets) {
      if (remaining < rates[c] - .001) continue;
      const n = Math.min(g.holdings[c], Math.floor((remaining + .001) / rates[c]));
      if (!n) continue;
      g.holdings[c] -= n; let r = record.find(x => x.goal === g.id);
      if (!r) { r = { goal: g.id, amounts: {} }; record.push(r); }
      r.amounts[c] = (r.amounts[c] || 0) + n; remaining -= n * rates[c];
    }
  }
  function equalShares(requests, budget) {
    const sorted = [...requests].sort((a, b) => a.limit - b.limit || a.g.id.localeCompare(b.g.id));
    return sorted.map((request, index) => {
      const share = Math.min(request.limit, budget / (sorted.length - index));
      budget -= share;
      return { ...request, share };
    });
  }
  function cover(p, rates, record, prior = 0) {
    if (!p.nominalGoals) {
      releaseProportional(p, rates, shortage(p, rates), record);
      return;
    }
    let remaining = Math.max(0, shortage(p, rates) - prior);
    if (!(remaining > 0)) return;
    const requests = p.goals.filter(g => live(g) && saved(g, rates) > 0)
      .map(g => ({ g, limit: saved(g, rates) * rates[g.currency] }));
    const unpinned = requests.filter(({ g }) => !g.pinned);
    const pinned = requests.find(({ g }) => g.pinned);
    function release(g, units) {
      const amount = Math.min(saved(g, rates), units);
      if (!amount) return;
      g.holdings[g.currency] -= amount;
      remaining -= amount * rates[g.currency];
      const existing = record.find(item => item.goal === g.id);
      if (existing) existing.amounts[g.currency] += amount;
      else record.push({ goal: g.id, amounts: { [g.currency]: amount } });
    }
    for (const { g, share } of equalShares(unpinned, remaining)) release(g, floorMinor(share / rates[g.currency]));
    for (const { g } of unpinned.sort((a, b) => rates[a.g.currency] - rates[b.g.currency] || a.g.id.localeCompare(b.g.id))) {
      if (remaining <= .000001) break;
      release(g, Math.ceil(remaining / rates[g.currency]));
    }
    if (pinned && remaining > .000001) release(pinned.g, Math.ceil(remaining / rates[pinned.g.currency]));
  }
  function paymentEquivalent(amount, currency, g, rates) {
    if (!validRate(rates, currency) || !validRate(rates, g.currency)) throw new Error('Потрібні курси валют платежу та цілі.');
    const converted = Math.round(amount * rates[currency] / rates[g.currency]);
    checkAmount(converted, amount === 0);
    return converted;
  }
  function validatePurchasePayment(p, rates, g, e, allowZero) {
    checkAmount(e.amount, allowZero);
    if (!live(g)) throw new Error('Ціль уже завершена. Повторна покупка недоступна.');
    const principal = paymentEquivalent(e.amount, e.currency, g, rates);
    const paymentValue = e.amount * rates[e.currency];
    const available = free(p, rates) + value(g.holdings, rates);
    if ((!p.nominalGoals || allowZero) && paymentValue > 0 && (!Number.isFinite(available) || paymentValue > available + .001)) throw new Error('Для покупки не вистачає накопичень цієї цілі та вільних грошей.');
    return { principal, paymentValue };
  }
  function releaseForGoalPayment(g, rates, paymentValue) {
    const reserve = value(g.holdings, rates), released = {};
    if (paymentValue <= 0 || reserve <= 0) return released;
    const wanted = Math.min(paymentValue, reserve), ratio = wanted / reserve;
    let actual = 0;
    for (const [code, units] of Object.entries(g.holdings)) {
      const n = Math.min(units, floorMinor(units * ratio));
      if (!n) continue;
      released[code] = n; actual += n * rates[code];
    }
    // A rounding surplus becomes free money rather than an unfunded reservation.
    const codes = Object.keys(g.holdings).sort((a, b) => rates[a] - rates[b] || a.localeCompare(b));
    for (const code of codes) {
      if (actual >= wanted) break;
      const remaining = g.holdings[code] - (released[code] || 0);
      const n = Math.min(remaining, Math.ceil((wanted - actual) / rates[code]));
      if (!n) continue;
      released[code] = (released[code] || 0) + n; actual += n * rates[code];
    }
    for (const [code, units] of Object.entries(released)) g.holdings[code] -= units;
    return released;
  }
  function validatePaymentDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Вкажіть коректну дату платежу.');
    const parsed = new Date(date + 'T12:00:00Z');
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error('Вкажіть коректну дату платежу.');
    return date;
  }
  function advancePaymentDate(date) {
    validatePaymentDate(date);
    const [year, month, day] = date.split('-').map(Number);
    const nextYear = month === 12 ? year + 1 : year, nextMonth = month === 12 ? 1 : month + 1;
    const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
    return nextYear + '-' + String(nextMonth).padStart(2, '0') + '-' + String(Math.min(day, lastDay)).padStart(2, '0');
  }
  function allocateAutomatic(p, rates, active, contributions) {
    const minimum = p.minimumFree ? p.minimumFree.amount * rates[p.minimumFree.currency] : 0;
    let available = Math.max(0, free(p, rates) - minimum);
    const requests = active.map(g => ({
      g, limit: Math.min(g.monthly, Math.max(0, goalRemaining(g) - saved(g, rates))) * rates[g.currency]
    }));
    const pinned = requests.find(({ g }) => g.pinned);
    const deposit = ({ g, share }) => {
      const n = Math.min(floorMinor(share / rates[g.currency]), floorMinor(available / rates[g.currency]));
      if (!n) return;
      g.holdings[g.currency] = saved(g, rates) + n;
      available -= n * rates[g.currency];
      contributions.push({ goal: g.id, currency: g.currency, amount: n });
    };
    if (pinned) deposit({ ...pinned, share: Math.min(pinned.limit, available) });
    const others = requests.filter(({ g }) => !g.pinned);
    const planned = others.reduce((sum, request) => sum + request.limit, 0);
    const ratio = planned > 0 ? Math.min(1, available / planned) : 0;
    for (const request of others) deposit({ ...request, share: request.limit * ratio });
    for (const request of others.sort((a, b) => rates[a.g.currency] - rates[b.g.currency] || a.g.id.localeCompare(b.g.id))) {
      const already = contributions.find(item => item.goal === request.g.id)?.amount || 0;
      const extra = Math.min(1, floorMinor(request.limit / rates[request.g.currency]) - already);
      if (extra < 1 || available < rates[request.g.currency]) continue;
      deposit({ ...request, share: rates[request.g.currency] });
    }
    for (let i = contributions.length - 1; i >= 0; i--) {
      const first = contributions.findIndex(item => item.goal === contributions[i].goal);
      if (first === i) continue;
      contributions[first].amount += contributions[i].amount;
      contributions.splice(i, 1);
    }
  }
  function project(store) {
    const p = clone(store.base); p.history = [];
    const displayRates = store.rates;
    const activeEvents = store.events.filter(e => !e.void);
    const totals = new Map();
    for (const e of activeEvents.filter(e => e.type === 'month-total')) totals.set(e.account + '|' + e.currency + '|' + e.month, e);
    const detailTotals = {};
    activeEvents.filter(e => (e.type === 'expense' && !e.standalone) || ['purchase', 'purchase-part', 'purchase-credit', 'debt-payment'].includes(e.type) || (e.type === 'balance' && e.asExpense && e.expenseAmount > 0)).forEach(e => {
      const k = e.account + '|' + e.currency + '|' + e.date.slice(0, 7);
      detailTotals[k] = (detailTotals[k] || 0) + (e.type === 'balance' ? e.expenseAmount : e.amount);
    });
    for (const [k, e] of totals) if (e.amount < (detailTotals[k] || 0)) throw new Error('Підсумок місяця менший за вже записані покупки. Спершу виправте їх або збільште підсумок.');
    const doneMonths = new Set();
    for (const raw of store.events) {
      if (store.nominalGoals && !p.nominalGoals && Number(raw.id.slice(1)) > store.nominalGoals.after) enterNominalGoals(p, store.nominalGoals.rates);
      const e = clone(raw), r = { ...e, cover: [], delta: 0 }, rates = e.rates || store.nominalGoals?.rates || displayRates;
      const priorShortage = p.nominalGoals ? shortage(p, rates) : 0;
      if (e.void) { p.history.push(r); continue; }
      if (e.type === 'expense' || e.type === 'income' || e.type === 'month-total' || e.type === 'balance') {
        const a = account(p, e.account); checkAmount(e.amount, e.type !== 'expense');
        if (e.type === 'income') { change(a, e.currency, e.amount); r.delta = e.amount; }
        if (e.type === 'expense') { change(a, e.currency, -e.amount); r.delta = -e.amount; cover(p, rates, r.cover, priorShortage); }
        if (e.type === 'balance') {
          r.delta = e.amount - (a.balances[e.currency] || 0);
          a.balances[e.currency] = e.amount; a.checked = e.date;
          r.estimatedExpense = e.asExpense && r.delta < 0 ? -r.delta : 0;
          if (r.estimatedExpense || (p.nominalGoals && r.delta < 0)) cover(p, rates, r.cover, priorShortage);
        }
        if (e.type === 'month-total') {
          const k = e.account + '|' + e.currency + '|' + e.month;
          if (totals.get(k).id === e.id) {
            r.detail = detailTotals[k] || 0; r.effective = e.amount - r.detail;
            change(a, e.currency, -r.effective); r.delta = -r.effective; cover(p, rates, r.cover, priorShortage);
          } else r.superseded = true;
        }
      } else if (e.type === 'reconcile') {
        if (!Array.isArray(e.balances) || !e.balances.length) throw new Error('Додайте залишки для звірки.');
        const keys = new Set();
        r.changes = e.balances.map(({ account: accountId, currency, amount }) => {
          const a = account(p, accountId), key = accountId + '|' + currency;
          checkAmount(amount, true);
          if (!validRate(rates, currency) || keys.has(key)) throw new Error('Перевірте валюти та залишки звірки.');
          keys.add(key);
          const previous = a.balances[currency] || 0;
          a.balances[currency] = amount;
          a.checked = e.date;
          return { account: accountId, currency, previous, amount, delta: amount - previous };
        });
        r.delta = r.changes.reduce((sum, row) => sum + row.delta * rates[row.currency], 0);
        cover(p, rates, r.cover, priorShortage);
      } else if (e.type === 'transfer') {
        checkAmount(e.amount); checkAmount(e.received); checkAmount(e.fee || 0, true);
        if (e.account === e.to && e.currency === e.toCurrency) throw new Error('Оберіть інший рахунок або іншу валюту.');
        change(account(p, e.account), e.currency, -e.amount - (e.fee || 0));
        change(account(p, e.to), e.toCurrency, e.received); r.delta = -e.amount - (e.fee || 0);
        cover(p, rates, r.cover, priorShortage);
      } else if (e.type === 'goal-create') {
        if (p.goals.some(g => g.id === e.goal.id)) throw new Error('Ціль уже існує.');
        checkAmount(e.goal.target); checkAmount(e.goal.monthly, true); p.goals.push(clone(e.goal));
      } else if (e.type === 'goal-settings') {
        const g = goal(p, e.goalId);
        if (p.nominalGoals) {
          const currency = e.changes.currency ?? g.currency;
          const oldCurrency = g.currency;
          if (!validRate(rates, currency) || !validRate(rates, oldCurrency)) throw new Error('Для зміни валюти цілі потрібен курс.');
          const convert = amount => Math.round(amount * rates[oldCurrency] / rates[currency]);
          const nominal = convert(saved(g, rates));
          const target = e.changes.target ?? convert(g.target);
          const monthly = e.changes.monthly ?? convert(g.monthly);
          checkAmount(target); checkAmount(monthly, true);
          const paid = convert(g.paid || 0);
          const reserved = Math.min(nominal, Math.max(0, target - paid));
          if (nominal > reserved) r.released = { [currency]: nominal - reserved };
          Object.assign(g, e.changes, { currency, target, monthly, paid, holdings: { [currency]: reserved } });
        } else Object.assign(g, e.changes);
      } else if (e.type === 'goal-pin') {
        const g = goal(p, e.goalId);
        if (!live(g)) throw new Error('Ціль уже завершена.');
        if (e.pinned !== false) {
          for (const item of p.goals) item.pinned = item === g;
        } else g.pinned = false;
      } else if (e.type === 'min-free') {
        checkAmount(e.amount, true);
        if (e.amount && !validRate(rates, e.currency)) throw new Error('Потрібен курс валюти мінімального залишку.');
        p.minimumFree = e.amount ? { amount: e.amount, currency: e.currency } : null;
      }
      else if (e.type === 'contribute') {
        const g = goal(p, e.goalId); if (!live(g)) throw new Error('Ціль уже завершена.');
        r.actual = contribute(p, rates, g, e.currency, e.amount, false);
        if (r.actual > 0 && !p.cats.includes('persist')) p.cats.push('persist');
      } else if (e.type === 'contribute-mixed') {
        r.actual = applyMixedContribution(p, rates, goal(p, e.goalId), e.currency, e.amounts);
        if (!p.cats.includes('persist')) p.cats.push('persist');
      } else if (e.type === 'goal-move') {
        const g = goal(p, e.goalId);
        checkAmount(e.amount);
        if (!live(g)) throw new Error('Ціль уже завершена.');
        const balance = saved(g, rates);
        if (e.amount > balance) throw new Error('Сума більша за накопичення цілі.');
        if (!validRate(rates, g.currency)) throw new Error('Потрібен курс валюти цілі.');
        if (e.to != null) {
          const destination = goal(p, e.to);
          if (!live(destination) || destination === g) throw new Error('Оберіть іншу незавершену ціль.');
          if (!validRate(rates, destination.currency)) throw new Error('Потрібен курс валюти іншої цілі.');
          r.received = floorMinor(e.amount * rates[g.currency] / rates[destination.currency]);
          r.toCurrency = destination.currency;
          checkAmount(r.received);
          const next = saved(destination, rates) + r.received;
          if (next > goalRemaining(destination)) throw new Error('Внесок більший за залишок до іншої цілі.');
          destination.holdings[destination.currency] = next;
        }
        g.holdings[g.currency] = balance - e.amount;
        r.released = { [g.currency]: e.amount };
      } else if (e.type === 'goal-unreserve') {
        const g = goal(p, e.goalId);
        if (!live(g)) throw new Error('Ціль уже завершена.');
        r.released = clone(g.holdings); g.holdings = {}; g.auto = false;
      } else if (e.type === 'goal-release') {
        const g = goal(p, e.goalId);
        if (!live(g)) throw new Error('Ціль уже завершена.');
        r.released = clone(g.holdings); g.holdings = {}; g.status = 'archived'; g.pinned = false;
      } else if (e.type === 'goal-settled') {
        const g=goal(p,e.goalId);
        if(!live(g))throw Error('Ціль уже завершена.');
        const source=p.history.find(x=>x.id===e.sourceId&&!x.void);
        const eligible=source && (source.type==='expense'||(source.type==='balance'&&source.delta<0)||
          (source.type==='reconcile'&&source.changes.some(x=>x.delta<0)));
        if(!eligible||p.history.some(x=>!x.void&&x.type==='goal-settled'&&x.sourceId===e.sourceId))
          throw Error('Оберіть невикористану витрату або звірку зі зменшенням залишку.');
        r.released=clone(g.holdings);
        g.holdings={};g.status='done';g.auto=false;g.pinned=false;
      } else if (e.type === 'purchase') {
        const g = goal(p, e.goalId), a = account(p, e.account); checkAmount(e.amount);
        if (!live(g)) throw new Error('Ціль уже завершена. Повторна покупка недоступна.');
        const priorSaved = value(g.holdings, rates); const available = free(p, rates) + priorSaved;
        if (!p.nominalGoals && e.amount * rates[e.currency] > available + .001) throw new Error('Для покупки не вистачає накопичень цієї цілі та вільних грошей.');
        if (g.paid > 0) g.paid += paymentEquivalent(e.amount, e.currency, g, rates);
        change(a, e.currency, -e.amount); g.holdings = {}; g.status = 'done'; g.pinned = false; r.delta = -e.amount;
        if (!p.cats.includes('first')) p.cats.push('first');
      } else if (e.type === 'purchase-part') {
        const g = goal(p, e.goalId), a = account(p, e.account);
        const payment = validatePurchasePayment(p, rates, g, e, false);
        if (payment.principal > goalRemaining(g)) throw new Error('Часткова оплата перевищує неоплачену суму цілі.');
        change(a, e.currency, -e.amount);
        r.released = releaseForGoalPayment(g, rates, payment.paymentValue);
        g.paid = (g.paid || 0) + payment.principal; r.principal = payment.principal; r.delta = -e.amount;
        if (goalRemaining(g) === 0) {
          g.status = 'done'; g.pinned = false; g.auto = false; g.holdings = {};
          if (!p.cats.includes('first')) p.cats.push('first');
        }
      } else if (e.type === 'purchase-credit') {
        const g = goal(p, e.goalId), a = account(p, e.account);
        const payment = validatePurchasePayment(p, rates, g, e, true);
        checkAmount(e.debtAmount); checkAmount(e.monthlyPayment);
        validatePaymentDate(e.firstPayment);
        change(a, e.currency, -e.amount);
        r.released = clone(g.holdings); g.holdings = {}; g.auto = false; g.status = 'done'; g.pinned = false;
        g.paid = (g.paid || 0) + payment.principal;
        g.debt = { remaining: e.debtAmount, monthlyPayment: e.monthlyPayment, nextPayment: e.firstPayment, currency: g.currency };
        r.principal = payment.principal; r.delta = -e.amount;
        if (!p.cats.includes('first')) p.cats.push('first');
      } else if (e.type === 'debt-payment') {
        const g = goal(p, e.goalId), a = account(p, e.account);
        if (!g.debt || g.debt.remaining <= 0) throw new Error('За цією ціллю немає непогашеного боргу.');
        checkAmount(e.amount);
        const principal = paymentEquivalent(e.amount, e.currency, g, rates);
        if (e.principal !== undefined && e.principal !== principal) throw new Error('Основна сума платежу має дорівнювати платежу за курсом операції.');
        if (principal > g.debt.remaining) throw new Error('Платіж перевищує залишок боргу.');
        const nextPayment = e.nextPayment === undefined ? advancePaymentDate(g.debt.nextPayment) : validatePaymentDate(e.nextPayment);
        change(a, e.currency, -e.amount);
        g.debt.remaining -= principal; g.paid = (g.paid || 0) + principal;
        r.principal = principal; r.delta = -e.amount;
        if (g.debt.remaining === 0) g.debt = null;
        else g.debt.nextPayment = nextPayment;
        cover(p, rates, r.cover, priorShortage);
      } else if (e.type === 'account-remove') {
        const a = account(p, e.account);
        if (e.mode !== 'transfer' && e.mode !== 'remove') throw new Error('Оберіть спосіб видалення рахунку.');
        r.removedAmounts = clone(a.balances); r.removedName = a.name;
        if (e.mode === 'transfer') {
          if (e.to === e.account) throw new Error('Оберіть інший рахунок для переказу.');
          const destination = account(p, e.to);
          if (destination.archived) throw new Error('Рахунок отримання має бути активним.');
          Object.entries(a.balances).forEach(([currency, amount]) => change(destination, currency, amount));
          r.destinationName = destination.name;
        } else r.removedValue = value(a.balances, rates);
        Object.keys(a.balances).forEach(c => { a.balances[c] = 0; });
        a.deleted = true; a.archived = true; a.deletedAt = e.date;
        if (p.nominalGoals) cover(p, rates, r.cover, priorShortage);
        if (p.salary && p.salary.account === a.id) {
          p.salary = !p.nominalGoals && e.mode === 'transfer' ? { ...p.salary, account: e.to } : { ...p.salary, auto: false };
          r.salaryRedirected = !p.nominalGoals && e.mode === 'transfer'; r.salaryDisabled = !r.salaryRedirected;
        }
      } else if (e.type === 'account-create') { p.accounts.push(clone(e.accountData)); }
      else if (e.type === 'account-currency') {
        const a=account(p,e.account);
        if (!validRate(rates,e.currency)) throw Error('Перевірте курс валюти.');
        if(e.remove){
          if (!Object.hasOwn(a.balances,e.currency)||Object.keys(a.balances).length<2)throw Error('Залиште хоча б одну валюту.');
          if (a.balances[e.currency]!==0)throw Error('Спочатку переказуйте гроші або звірте залишок.');
          delete a.balances[e.currency];
        }else{
          if(Object.hasOwn(a.balances,e.currency))throw Error('Валюта вже є на рахунку.');
          a.balances[e.currency]=0;
        }
      }
      else if (e.type === 'account-settings') {
        const a = account(p, e.account);
        if (e.changes.archived && value(a.balances, rates) !== 0) throw new Error('Архівувати можна рахунок із нульовими залишками. Спершу переказуйте гроші.');
        if (e.changes.name !== undefined && e.changes.name !== a.name) r.previousName = a.name;
        Object.assign(a, e.changes);
      } else if (e.type === 'salary-settings') { account(p, e.salary.account); p.salary = clone(e.salary); }
      else if (e.type === 'auto-goals') {
        if (!Array.isArray(e.goalIds)) throw new Error('Оберіть цілі для автоматичного внеску.');
        const selected = new Set(e.goalIds);
        const active = p.goals.filter(g => selected.has(g.id) && g.status === 'active' && g.auto && g.monthly > 0);
        r.contributions = [];
        allocateAutomatic(p, rates, active, r.contributions);
      } else if (e.type === 'month') {
        if (doneMonths.has(e.month)) { r.superseded = true; p.history.push(r); continue; }
        doneMonths.add(e.month);
        const s = p.salary; r.contributions = [];
        if (s && s.auto) { change(account(p, s.account), s.currency, s.amount); r.salary = clone(s); }
        const active = p.goals.filter(g => g.status === 'active' && g.auto && g.monthly > 0);
        if (p.nominalGoals) allocateAutomatic(p, rates, active, r.contributions);
        else {
        // Same monthly run: distribute limited free funds proportionally to requests.
        const requests = active.map(g => ({ g, amount: Math.min(g.monthly, Math.max(0, Math.floor(goalRemaining(g) - saved(g, rates)))) }));
        const demand = requests.reduce((n, x) => n + x.amount * rates[x.g.currency], 0);
        const ratio = demand ? Math.min(1, Math.max(0, free(p, rates)) / demand) : 0;
        for (const x of requests) {
          const n = contribute(p, rates, x.g, x.g.currency, Math.floor(x.amount * ratio), true);
          if (n) r.contributions.push({ goal: x.g.id, currency: x.g.currency, amount: n });
        }
        }
      }
      if (p.nominalGoals && ['purchase','purchase-part'].includes(e.type)) cover(p,rates,r.cover,priorShortage);
      p.history.push(r);
    }
    if (store.nominalGoals && !p.nominalGoals) enterNominalGoals(p, store.nominalGoals.rates);
    p.months = [...doneMonths];
    return p;
  }
  function append(store, payload) {
    const current = ['auto-goals', 'goal-move'].includes(payload.type) ? migrate(store) : store;
    // Apply creation limits to new commands only. Replaying older portfolios must remain possible.
    if (current.nominalGoals && (payload.type === 'account-create' || payload.type === 'goal-create')) {
      const p = project(current);
      if (payload.type === 'account-create') {
        const a = payload.accountData;
        if (!a.id || p.accounts.some(item => item.id === a.id)) throw Error('Рахунок уже існує.');
        if (p.accounts.filter(item => !item.deleted && !item.archived).length >= 4) throw Error('У Free доступно до 4 рахунків.');
        if(!Object.keys(a.balances).length)throw Error('Вкажіть валюту й початковий залишок. Можна ввести 0.');
        for (const [code, n] of Object.entries(a.balances)) {
          checkAmount(n, true);
          if (!validRate(current.rates, code)) throw Error('Додайте курс валюти.');
        }
      } else {
        if (p.goals.filter(live).length >= 3) throw Error('У Free доступно до 3 незавершених цілей.');
        if (!validRate(current.rates,payload.goal.currency)) throw Error('Додайте курс валюти.');
        if (payload.goal.pinned || Object.values(payload.goal.holdings || {}).some(Boolean)) throw Error('Спочатку створіть ціль без накопичень.');
      }
    }
    if(current.nominalGoals && payload.type==='account-settings' &&
       Object.keys(payload.changes).some(k=>['balances','id','deleted'].includes(k)))throw Error('Для зміни залишку скористайтеся звіркою.');
    if(current.nominalGoals && payload.type==='account-currency' && payload.remove &&
      [...(current.incomeSchedules||[]),...(current.paymentSchedules||[])].some(x=>x.account===payload.account&&x.active&&x.currency===payload.currency))
        throw Error('Спочатку призупиніть розклад у цій валюті.');
    if (payload.type === 'goal-settings' && Object.keys(payload.changes).some(k=>['holdings','id','pinned','paid'].includes(k))) throw Error('Скористайтеся окремою дією для цілі.');
    if (current.nominalGoals && payload.type === 'transfer' && payload.currency === payload.toCurrency && payload.amount !== payload.received) throw Error('Для однієї валюти суми мають збігатися. Комісію вкажіть окремо.');
    if (payload.automationId && current.events.some(e => e.automationId === payload.automationId)) return current;
    const next = clone(current), date = payload.date || store.date;
    if (payload.type === 'balance' && !payload.explicitEdit) { const p = project(store), a = account(p,payload.account); if (payload.currency in a.balances && a.balances[payload.currency] === payload.amount) return next; }
    if (payload.type === 'month-total') {
      const prior = next.events.filter(e => !e.void && e.type === 'month-total' && e.account === payload.account && e.currency === payload.currency && e.month === payload.month).at(-1);
      if (prior) {
        if (prior.amount === payload.amount) return next;
        const index = next.events.findIndex(e => e.id === prior.id);
        if (next.events.slice(index + 1).some(e => !e.void && e.type === 'balance' && e.account === payload.account && e.currency === payload.currency)) throw new Error('Після цього підсумку вже звіряли фактичний залишок. Оновіть його через «Залишилось»; історичний підсумок зараз захищений від повторного списання.');
        return edit(store, prior.id, { amount: payload.amount });
      }
    }
    if (current.nominalGoals) {
      if(payload.type==='goal-create' && payload.goal.auto && !payload.goal.monthly)throw Error('Вкажіть щомісячну суму або вимкніть автоматичні внески.');
      if(payload.type==='goal-settings' && payload.changes.auto && !(payload.changes.monthly??goal(project(current),payload.goalId).monthly))throw Error('Спочатку вкажіть щомісячну суму.');
      for (const code of [payload.currency,payload.toCurrency].filter(c=>c!==undefined))
        if (!validRate(current.rates,code)) throw Error('Для операції потрібен курс валюти.');
      if (['income','contribute'].includes(payload.type)) checkAmount(payload.amount);
    }
    const enriched = { ...clone(payload), rates: clone(store.rates) };
    if (payload.type === 'balance' && payload.asExpense) {
      const p = project(store), a = account(p, payload.account);
      enriched.expenseAmount = Math.max(0, (a.balances[payload.currency] || 0) - payload.amount);
      // A negative checkpoint includes its expenditure in any later monthly total.
      const month = date.slice(0, 7);
      enriched.month = month;
    }
    if (current.nominalGoals && payload.type === 'account-remove') {
      enriched.pausedRules = {};
      for (const key of ['incomeSchedules','paymentSchedules']) {
        const paused = (next[key] || []).filter(rule=>rule.account===payload.account && rule.active);
        enriched.pausedRules[key] = paused.map(rule=>rule.id);
        for (const rule of paused) rule.active = false;
      }
    }
    next.sequence += 1;
    next.events.push({ ...enriched, id: 'e' + next.sequence, date });
    const after = project(next);
    if (current.nominalGoals) {
      const capital=total(after,next.rates), allocated=pool(after,next.rates);
      if (![capital,allocated].every(Number.isFinite)) throw Error('Перевірте курси валют.');
      next.events.at(-1).snapshot={capital,allocated};
    }
    return next;
  }
  const reversible = new Set(['goal-settled','purchase-part','income','expense','transfer','purchase','contribute','contribute-mixed','goal-move','balance','reconcile','goal-release','account-remove']);
  function canUndo(store,id) {
    const last=store.events.at(-1);
    return !!last && last.id===id && !last.void && !!last.snapshot && reversible.has(last.type);
  }
  function undo(store,id) {
    if(!canUndo(store,id))throw Error('Скасувати можна лише останню операцію без наступних змін.');
    const next=clone(store), last=next.events.at(-1);
    last.void=true;
    for(const [key,ids] of Object.entries(last.pausedRules||{}))
      for(const rule of next[key]||[])if(ids.includes(rule.id)&&rule.account===last.account)rule.active=true;
    const result=append(next,{type:'reversal',reverses:id,account:last.account,goalId:last.goalId});
    const current=project(store), restored=project(result);
    const count=p=>p.accounts.filter(a=>!a.archived&&!a.deleted).length;
    if((count(restored)>4&&count(restored)>count(current))||
       (restored.goals.filter(live).length>3&&restored.goals.filter(live).length>current.goals.filter(live).length))
      throw Error('Відновлення перевищить ліміт Free.');
    return result;
  }
  function edit(store, id, changes) {
    const next = clone(store), e = next.events.find(x => x.id === id);
    if (!e) throw new Error('Операцію не знайдено.');
    const ix = next.events.indexOf(e);
    if (e.account && next.events.slice(ix + 1).some(x => !x.void &&
      ((x.type === 'balance' && x.account === e.account && x.currency === e.currency) ||
       (x.type === 'reconcile' && x.balances.some(row=>row.account===e.account && row.currency===e.currency))))) throw new Error('Після цієї операції вже звіряли фактичний залишок. Для цього демо змініть останню звірку, щоб не переписувати залежну історію.');
    const before = {}, after = {};
    for (const key of ['amount', 'note']) {
      if (changes[key] === undefined || changes[key] === e[key]) continue;
      before[key] = e[key] ?? '';
      after[key] = changes[key];
    }
    if (Object.keys(after).length) {
      (e.revisions ??= []).push({ date: store.date, before, after });
    }
    Object.assign(e, clone(changes));
    if (e.type === 'balance' && changes.amount !== undefined && e.asExpense) {
      const prefix = clone(next); prefix.events = prefix.events.slice(0, ix);
      const a = account(project(prefix), e.account); e.expenseAmount = Math.max(0, (a.balances[e.currency] || 0) - e.amount);
    }
    project(next); return next;
  }
  function correct(store,id,amount) {
    const event=store.events.find(e=>e.id===id);
    if(!event?.snapshot||event.void||!['expense','income'].includes(event.type))throw Error('Для цієї операції потрібна звірка.');
    checkAmount(amount);
    if(event.amount===amount)return store;
    if(store.events.slice(store.events.indexOf(event)+1).some(e=>!e.void&&
      (e.type==='account-remove'&&e.account===event.account||e.type==='goal-settled'&&e.sourceId===id||
       ['auto-goals','month','month-total'].includes(e.type))))throw Error('Є залежні записи. Звірте фактичний залишок.');
    const revised=edit(store,id,{amount});
    return append(revised,{type:'correction',sourceId:id,account:event.account,currency:event.currency,previous:event.amount,corrected:amount});
  }
  function nextMonth(date) { const [y, m] = date.split('-').map(Number); return (m === 12 ? y + 1 : y) + '-' + String(m === 12 ? 1 : m + 1).padStart(2, '0') + '-05'; }
  return { seed, clone, correct, canUndo, undo, migrate, shortage, project, append, edit, value, total, pool, free, saved, goalRemaining, eta, reserveFree, planContribution, nextMonth, live };
});
