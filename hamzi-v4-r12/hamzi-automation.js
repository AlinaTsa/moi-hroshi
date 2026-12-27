/* The caller persists the returned store as one batch. Dates are local calendar
 * labels supplied by the caller, interpreted at UTC noon for date arithmetic. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./prototype-v4-shell-income-core'));
  } else {
    root.HamziAutomation = factory(root.IncomeSchedule);
  }
})(globalThis, function (incomeCalendar) {
  'use strict';

  const DAY = 86400000;
  const monthSteps = { monthly: 1, quarterly: 3, yearly: 12 };
  const priority = { income: 0, payment: 1, goal: 2 };

  function parseDate(text) {
    const date = new Date(text + 'T12:00:00Z');
    if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text) ||
        !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== text) {
      throw new Error('Вкажіть коректну дату.');
    }
    return date;
  }

  function dateText(date) {
    const text = date.toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new Error('Дата за межами календаря.');
    return text;
  }

  function monthDate(reference, offset, day) {
    const date = new Date(+reference);
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + offset + 1, 0);
    date.setUTCDate(Math.min(day, date.getUTCDate()));
    return dateText(date);
  }

  function firstMonthlyDate(day, after) {
    if (!Number.isInteger(day) || day < 1 || day > 31) throw new Error('Оберіть день від 1 до 31.');
    const reference = parseDate(after);
    const current = monthDate(reference, 0, day);
    return current > after ? current : monthDate(reference, 1, day);
  }

  function nextDate(schedule, after) {
    const anchor = parseDate(schedule.firstDate);
    const reference = parseDate(after);
    const step = Object.hasOwn(monthSteps, schedule.interval) ? monthSteps[schedule.interval] : null;
    if (!step) return incomeCalendar.nextDate(schedule, after);
    if (after < schedule.firstDate) return schedule.firstDate;
    const months = (reference.getUTCFullYear() - anchor.getUTCFullYear()) * 12 +
      reference.getUTCMonth() - anchor.getUTCMonth();
    const offset = Math.floor(months / step) * step;
    const day = schedule.day ?? anchor.getUTCDate();
    if (!Number.isInteger(day) || day < 1 || day > 31) throw new Error('Оберіть день від 1 до 31.');
    const candidate = monthDate(anchor, offset, day);
    return candidate > after ? candidate : monthDate(anchor, offset + step, day);
  }

  function forecastDate(schedule, after, contributions, occurrences=[]) {
    if(!Number.isInteger(contributions)||contributions<=0)return null;
    let first=nextDate(schedule,after);
    const used=new Set(occurrences.filter(e=>e.kind==='goal'&&e.scheduleId===schedule.id).map(e=>e.date.slice(0,7)));
    for(let i=1;i<=contributions;){
      if(!used.has(first.slice(0,7))){
        if(i===contributions)return first;
        i++;
      }
      first=nextDate(schedule,first);
    }
    return null;
  }
  function occurrenceId(kind, scheduleId, date) {
    return JSON.stringify([kind, scheduleId, date]);
  }

  function occurrence(kind, scheduleId, date, status, details = {}) {
    return { id: occurrenceId(kind, scheduleId, date), kind, scheduleId, date, status, ...details };
  }

  function skip(store, kind, scheduleId, date) {
    parseDate(date);
    if (!Object.hasOwn(priority, kind) || typeof scheduleId !== 'string' || !scheduleId) {
      throw new Error('Операцію за розкладом не знайдено.');
    }
    const entries = store.automationOccurrences || [];
    const skipped = occurrence(kind, scheduleId, date, 'skipped', { reason: 'manual' });
    const found = entries.find(entry => entry.id === skipped.id);
    if (found && found.status !== 'needs-review') return store;
    if (store.events.some(event => event.automationId === skipped.id ||
      (kind === 'income' && event.type === 'income' && event.scheduleId === scheduleId && event.scheduledFor === date))) return store;
    return { ...store, automationOccurrences: [...entries.filter(entry => entry.id !== skipped.id), skipped] };
  }

  function collectPending(store, cutoff) {
    const occurrences = new Map((store.automationOccurrences || []).map(entry => [entry.id, entry]));
    const processed = new Set(occurrences.keys());
    // Existing income records, including void ones, remain consumed after migration.
    for (const event of store.events) {
      if (event.automationId) processed.add(event.automationId);
      if (event.type === 'income' && event.scheduleId && event.scheduledFor) {
        processed.add(occurrenceId('income', event.scheduleId, event.scheduledFor));
      }
    }
    const latest = new Map();
    const goalMonths = new Set();
    for (const id of processed) {
      const [kind, scheduleId, date] = JSON.parse(id);
      const entry = occurrences.get(id);
      if (kind === 'goal') goalMonths.add(JSON.stringify([scheduleId, date.slice(0, 7)]));
      // Skipping a future occurrence must not suppress intervening dates.
      if (entry?.reason === 'manual') continue;
      const key = JSON.stringify([kind, scheduleId]);
      if (!latest.has(key) || latest.get(key) < date) latest.set(key, date);
    }

    const pending = [];
    for (const [kind, schedules] of [
      ['income', store.incomeSchedules || []],
      ['payment', store.paymentSchedules || []],
      ['goal', store.goalSchedules || []]
    ]) {
      const seen = new Set();
      for (const schedule of schedules) {
        if (typeof schedule.id !== 'string' || !schedule.id || seen.has(schedule.id)) {
          throw new Error('Некоректний або повторний ідентифікатор розкладу.');
        }
        seen.add(schedule.id);
        if (!schedule.active) continue;
        parseDate(schedule.firstDate);
        let due = schedule.firstDate;
        const last = latest.get(JSON.stringify([kind, schedule.id]));
        if (last && last >= due) {
          if (last >= cutoff) continue;
          due = nextDate(schedule, last);
        }
        if (schedule.effectiveFrom && due < schedule.effectiveFrom) {
          due = nextDate(schedule, dateText(new Date(+parseDate(schedule.effectiveFrom) - DAY)));
        }
        while (due <= cutoff) {
          if (!processed.has(occurrenceId(kind, schedule.id, due)) &&
            !(kind === 'goal' && goalMonths.has(JSON.stringify([schedule.id, due.slice(0, 7)])))) {
            if (pending.length >= 1000) throw new Error('Забагато операцій за розкладом для одного запуску.');
            pending.push({ kind, schedule, due });
          }
          if (due === cutoff) break;
          due = nextDate(schedule, due);
        }
      }
    }
    return pending.sort((a, b) => a.due.localeCompare(b.due) || priority[a.kind] - priority[b.kind]);
  }

  function recordResult(store, job, status, details) {
    const entry = occurrence(job.kind, job.schedule.id, job.due, status, details);
    return { ...store, automationOccurrences: [...(store.automationOccurrences || []), entry] };
  }

  function applyAccountJob(engine, store, job) {
    const { kind, schedule, due } = job;
    const account = engine.project(store).accounts.find(item => item.id === schedule.account);
    if (!account || account.archived || account.deleted) {
      return recordResult(store, job, 'needs-review', { reason: 'inactive-account' });
    }
    const income = kind === 'income';
    const balance = account.balances[schedule.currency] || 0;
    const rate = store.rates[schedule.currency];
    const source = income ? store.rates[schedule.sourceCurrency] : rate;
    const amount = income ? Math.round(schedule.amount * source / rate) : schedule.amount;
    if (!Number.isFinite(rate) || rate <= 0 || !Number.isSafeInteger(schedule.amount) ||
        schedule.amount <= 0 || !Number.isSafeInteger(amount) || amount <= 0 ||
        (income && !Number.isSafeInteger(balance + amount))) {
      return recordResult(store, job, 'needs-review', { reason: 'invalid-amount-or-rate' });
    }
    if (!income && balance < amount) {
      return recordResult(store, job, 'needs-review', { reason: 'insufficient-funds' });
    }
    const updated = engine.append(store, {
      type: income ? 'income' : 'expense',
      account: schedule.account,
      currency: schedule.currency,
      amount,
      date: due,
      scheduleId: schedule.id,
      scheduledFor: due,
      automationId: occurrenceId(kind, schedule.id, due),
      estimated: true,
      standalone: !income,
      note: typeof schedule.name === 'string' ? schedule.name.trim() : '',
      ...(income ? {
        sourceAmount: schedule.amount,
        sourceCurrency: schedule.sourceCurrency,
        autoConverted: schedule.sourceCurrency !== schedule.currency
      } : {})
    });
    return recordResult(updated, job, 'applied', { amount, currency: schedule.currency });
  }

  function applyGoalJobs(engine, store, jobs) {
    const projected = engine.project(store);
    const active = new Map(projected.goals.filter(goal =>
      goal.status === 'active' && goal.auto && goal.monthly > 0
    ).map(goal => [goal.id, goal]));
    const requests = new Map();
    for (const job of jobs) {
      const goal = active.get(job.schedule.goal);
      if (!goal) continue;
      const outstanding = Math.max(0, Math.floor(engine.goalRemaining(goal) - engine.saved(goal, store.rates)));
      if (outstanding) requests.set(job, Math.min(goal.monthly, outstanding));
    }

    let next = store;
    let contributions = [];
    if (requests.size) {
      next = engine.append(store, {
        type: 'auto-goals',
        goalIds: [...new Set([...requests.keys()].map(job => job.schedule.goal))],
        date: jobs[0].due,
        estimated: true
      });
      contributions = engine.project(next).history.at(-1).contributions || [];
    }
    const reported = new Set();
    for (const job of jobs) {
      const goal = active.get(job.schedule.goal);
      const amount = reported.has(goal?.id) ? 0 : contributions
        .filter(contribution => contribution.goal === goal?.id)
        .reduce((sum, contribution) => sum + contribution.amount, 0);
      if (amount) {
        reported.add(goal.id);
        next = recordResult(next, job, amount < requests.get(job) ? 'partial' : 'applied',
          { amount, currency: goal.currency });
      } else {
        const reason = requests.has(job) ? 'insufficient-free-funds' : 'inactive-or-complete-goal';
        next = recordResult(next, job, 'skipped', { reason });
      }
    }
    return next;
  }

  function applyDue(engine, store, cutoff) {
    parseDate(cutoff);
    const pending = collectPending(store, cutoff);
    let next = store;
    for (let index = 0; index < pending.length;) {
      const job = pending[index++];
      if (job.kind !== 'goal') {
        next = applyAccountJob(engine, next, job);
        continue;
      }
      const goals = [job];
      while (pending[index]?.due === job.due && pending[index].kind === 'goal') goals.push(pending[index++]);
      next = applyGoalJobs(engine, next, goals);
    }
    return next;
  }

  return { firstMonthlyDate, forecastDate, nextDate, occurrenceId, skip, applyDue };
});
