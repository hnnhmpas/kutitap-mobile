// Pure money helpers (no React). Data shapes are the same as the original tracker.
import { LOAN_CATEGORIES } from './config';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthKey = (mi, y) => `${MONTHS[mi]}-${y}`;
export const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
// what a money box may hold: digits and one dot, at most 2 decimals. Commas, minus, "e", letters are dropped (also from pasted text).
export const cleanAmount = (v) => {
  let s = String(v == null ? '' : v).replace(/[^0-9.]/g, '');
  const i = s.indexOf('.');
  if (i !== -1) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '').slice(0, 2);
  return s.slice(0, 12);
};
// an amount may only be saved when it is a real number above zero
export const validAmount = (v) => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 && n < 1e12; };
// ids stay plain numbers (like older saved data) but can never repeat, even for two items created in the same millisecond
let lastId = 0;
export const newId = () => { lastId = Math.max(Date.now() * 1000 + Math.floor(Math.random() * 1000), lastId + 1); return lastId; };
// round to centavos (sums of decimals like 0.1 + 0.2 drift by tiny fractions; a drift must never show as "-₱0" or flip a colour)
export const money = (n) => { const r = Math.round((Number(n) || 0) * 100) / 100; return r === 0 ? 0 : r; };
// whole pesos show without decimals, anything with centavos always shows two (₱1,234.50, not ₱1,234.5)
const fmt = (n) => n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
export const peso = (n) => { const v = money(n); return v < 0 ? `-₱${fmt(Math.abs(v))}` : `₱${fmt(v)}`; };
// split `total` over `n` months so the parts always add up to the total and none is ever negative.
// Whole pesos when the goal is big enough (the last months take the leftover pesos, the last one the centavos), centavos when it is tiny.
export const splitAmount = (total, n) => {
  if (!(n > 0)) return [];
  const cents = Math.max(0, Math.round(num(total) * 100));
  if (cents >= n * 100) {
    const pesos = Math.floor(cents / 100), c = cents - pesos * 100;
    const base = Math.floor(pesos / n), extra = pesos - base * n;
    return Array.from({ length: n }, (_, i) => base + (i >= n - extra ? 1 : 0) + (i === n - 1 ? c / 100 : 0));
  }
  const base = Math.floor(cents / n), extra = cents - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i >= n - extra ? 1 : 0)) / 100);
};
export const shown = (v) => (v === 0 || v === '0' || v == null ? '' : v); // blank instead of 0 in inputs

export const stepMonth = ({ mi, y }, d) => {
  const t = y * 12 + mi + d;
  return { mi: ((t % 12) + 12) % 12, y: Math.floor(t / 12) };
};
export const parseMonthKey = (key) => {
  const [m, y] = (key || '').split('-');
  return { mi: Math.max(0, MONTHS.indexOf(m)), y: parseInt(y) || new Date().getFullYear() };
};
export const cutoffDay = (month, year) => {
  if (month !== 'February') return '30';
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return leap ? '29' : '28';
};

// ---- loans ----
export const rowKey = (year, month, cutoff) => `${year}-${month}-${cutoff}`;
// total / paid / unpaid of one cutoff row of one category (amounts of deleted columns are ignored)
export const rowAmounts = (cat, key) => {
  let total = 0, paid = 0, unpaid = 0;
  Object.entries(cat?.cells?.[key] || {}).forEach(([col, v]) => {
    if (cat?.columns && !cat.columns.includes(col)) return;
    const n = num(v);
    if (n === 0) return;
    total += n;
    if (cat?.paidCells?.[key]?.[col]) paid += n; else unpaid += n;
  });
  return { total, paid, unpaid, allPaid: unpaid === 0 };
};
// all categories of one cutoff. total = everything due on that cutoff (paid or not, so budgets stay steady when you tick things off),
// unpaid = what is still to pay, paid = true when everything on it is paid
export const cutoffSummary = (loans, month, year, cutoff) => {
  let total = 0, unpaid = 0, allPaid = true, has = false;
  loanCats(loans).forEach((c) => {
    if (!loans[c]) return;
    const r = rowAmounts(loans[c], rowKey(year, month, cutoff));
    if (r.total > 0) { has = true; total += r.total; unpaid += r.unpaid; if (!r.allPaid) allPaid = false; }
  });
  return { total, unpaid, paid: has ? allPaid : false, has };
};
// the loan sub tabs: the built-in ones (in their usual order), then any the user added (oldest first)
export const loanCats = (loans) => {
  const own = Object.keys(loans || {}).filter((k) => !LOAN_CATEGORIES.includes(k) && loans[k] && typeof loans[k] === 'object');
  own.sort((a, b) => (num(loans[a].added) - num(loans[b].added)) || a.localeCompare(b));
  return [...LOAN_CATEGORIES.filter((c) => loans && loans[c]), ...own];
};
// only the sub tabs the user added can be renamed or deleted; the built-in ones are fixed
export const isCustomLoanCat = (c) => !LOAN_CATEGORIES.includes(c);
// everything recorded in one sub tab, every month of every year (what is lost if it is deleted)
export const loanCatRecorded = (cat) => {
  let sum = 0;
  Object.values((cat && cat.cells) || {}).forEach((row) => (cat.columns || []).forEach((col) => { sum += num(row[col]); }));
  return money(sum);
};
// archived sub tabs / items are hidden from everyday use but every amount in them stays in the history and in all totals
export const isLoanCatArchived = (loans, c) => !!(loans && loans[c] && loans[c].archived);
export const isLoanColArchived = (cat, col) => !!(cat && (cat.archivedCols || []).includes(col));
// everything ever recorded for one item of a sub tab (an item with nothing recorded can simply be deleted, one with history is archived)
export const loanColRecorded = (cat, col) => {
  let sum = 0;
  Object.values((cat && cat.cells) || {}).forEach((row) => { sum += num(row[col]); });
  return money(sum);
};
// every loan amount due on one cutoff, one entry per item (e.g. SPayLater · Arrears), with its paid state. Ticking one paid here, in Money or in Loans is the same switch.
export const loanItems = (loans, month, year, cutoff) => {
  const key = rowKey(year, month, cutoff), out = [];
  loanCats(loans).forEach((cat) => {
    const c = loans[cat];
    if (!c) return;
    (c.columns || []).forEach((col) => {
      const n = num(c.cells?.[key]?.[col]);
      if (n !== 0) out.push({ cat, col, rk: key, amount: n, paid: !!c.paidCells?.[key]?.[col] });
    });
  });
  return out;
};
export const yearLoanTotals = (loans, year) => {
  let cost = 0, paid = 0, unpaid = 0;
  MONTHS.forEach((m) => ['15th', '30th'].forEach((c) => loanCats(loans).forEach((cat) => {
    if (!loans[cat]) return;
    const r = rowAmounts(loans[cat], rowKey(year, m, c));
    if (r.total > 0) { cost += r.total; paid += r.paid; unpaid += r.unpaid; }
  })));
  return { cost, paid, unpaid };
};

// ---- income / dues ----
// income arrives twice a month: the 15th and the 30th. A month saved before this split has one amount (`actual`): it shows under the 15th until edited.
export const incomeOf = (inc) => (inc && (inc.c15 !== undefined || inc.c30 !== undefined) ? { c15: inc.c15 ?? '', c30: inc.c30 ?? '' } : { c15: inc?.actual ?? '', c30: '' });
export const incomeTotal = (inc) => { const i = incomeOf(inc); return num(i.c15) + num(i.c30); };
// which payday an expense is taken from (older expenses without one count for the 15th)
export const expCutoff = (e) => (e && e.cutoff === '30th' ? '30th' : '15th');
export const annualIncome = (incomes, year) => MONTHS.reduce((s, m) => s + incomeTotal(incomes[`${m}-${year}`]), 0);
// the same, split by payday: { c15, c30 }
export const annualIncomeByCutoff = (incomes, year) => {
  let c15 = 0, c30 = 0;
  MONTHS.forEach((m) => { const i = incomeOf(incomes[`${m}-${year}`]); c15 += num(i.c15); c30 += num(i.c30); });
  return { c15: money(c15), c30: money(c30) };
};
// everything set aside or owed in a year, split by payday: expenses + loans + the savings amounts scheduled for it
// (the same things the Money tab adds up for each cutoff). { c15, c30 }
export const annualDuesByCutoff = (d, year) => {
  const sum = { '15th': 0, '30th': 0 };
  MONTHS.forEach((m) => {
    const k = `${m}-${year}`;
    (d.expenses[k] || []).forEach((e) => { sum[expCutoff(e)] += num(e.amount); });
    ['15th', '30th'].forEach((c) => loanCats(d.loans).forEach((cat) => {
      if (d.loans[cat]) sum[c] += rowAmounts(d.loans[cat], rowKey(year, m, c)).total;
    }));
    (d.savings || []).forEach((g) => g.monthsList.forEach((ml) => { if (ml.monthKey === k) sum[goalCutoff(g, ml)] += num(ml.amount); }));
  });
  return { c15: money(sum['15th']), c30: money(sum['30th']) };
};
export const annualDues = (d, year) => { const x = annualDuesByCutoff(d, year); return money(x.c15 + x.c30); };

// ---- savings ----
export const goalSaved = (g) => g.monthsList.reduce((s, m) => s + (m.paid ? num(m.amount) : 0), 0);
export const savingsTotals = (goals) => {
  const target = goals.reduce((s, g) => s + num(g.goalAmount), 0);
  const saved = goals.reduce((s, g) => s + goalSaved(g), 0);
  return { target, saved, left: Math.max(0, target - saved), count: goals.length, pct: target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0 };
};
export const monthRange = (sm, sy, em, ey) => {
  const n = ey * 12 + em >= sy * 12 + sm ? ey * 12 + em - (sy * 12 + sm) + 1 : 1;
  return Array.from({ length: n }, (_, i) => monthKey(...(({ mi, y }) => [mi, y])(stepMonth({ mi: sm, y: sy }, i))));
};
// which payday a savings contribution is paid from: a month's own choice, else the goal's usual one, else the 15th
export const goalCutoff = (goal, m) => (((m && m.cutoff) || (goal && goal.cutoff)) === '30th' ? '30th' : '15th');
export const buildGoal = ({ name, amount, sm, sy, em, ey, cutoff }) => {
  const total = num(amount);
  const keys = monthRange(sm, sy, em, ey);
  const parts = splitAmount(total, keys.length);
  return {
    id: newId(), name: name.trim(), goalAmount: total, cutoff: cutoff === '30th' ? '30th' : '15th',
    startMonth: MONTHS[sm], startYear: sy, endMonth: MONTHS[em], endYear: ey,
    monthsList: keys.map((k, i) => ({ monthKey: k, amount: parts[i], paid: false }))
  };
};
// Edit a goal. Paid months keep their amount; the rest is spread over the unpaid months.
export const reviseGoal = (goal, { name, amount, sm, sy, em, ey, cutoff = goal.cutoff }) => {
  const usual = cutoff === '30th' ? '30th' : '15th';
  const total = num(amount);
  const keys = monthRange(sm, sy, em, ey);
  const old = goal.monthsList.map((m) => m.monthKey);
  if (total === goal.goalAmount && keys.length === old.length && keys.every((k, i) => k === old[i])) return { ...goal, name: name.trim(), cutoff: usual };
  const paidBy = {};
  goal.monthsList.forEach((m) => { if (m.paid) paidBy[m.monthKey] = m; });
  const keptPaid = keys.reduce((s, k) => s + (paidBy[k] ? num(paidBy[k].amount) : 0), 0);
  const unpaidKeys = keys.filter((k) => !paidBy[k]);
  const remaining = Math.max(0, total - keptPaid);
  const parts = splitAmount(remaining, unpaidKeys.length);
  let seen = 0;
  return {
    ...goal, name: name.trim(), cutoff: usual, goalAmount: total, startMonth: MONTHS[sm], startYear: sy, endMonth: MONTHS[em], endYear: ey,
    monthsList: keys.map((k) => {
      if (paidBy[k]) return { ...paidBy[k] };
      const kept = goal.monthsList.find((m) => m.monthKey === k);
      return { monthKey: k, amount: parts[seen++], paid: false, ...(kept && kept.cutoff ? { cutoff: kept.cutoff } : {}) };
    })
  };
};
export const droppedPaidMonths = (goal, sm, sy, em, ey) => {
  const keys = monthRange(sm, sy, em, ey);
  return goal.monthsList.filter((m) => m.paid && !keys.includes(m.monthKey)).length;
};
// what is already saved (Paid) in the months that stay after a date change: a goal can't be set below this
export const keptPaidTotal = (goal, sm, sy, em, ey) => {
  const keys = monthRange(sm, sy, em, ey);
  return money(goal.monthsList.reduce((s, m) => s + (m.paid && keys.includes(m.monthKey) ? num(m.amount) : 0), 0));
};
// Change one month: with auto-compute on, the rest of the goal is re-spread over the other UNPAID months (paid months stay).
export const setGoalMonthAmount = (goal, key, value) => {
  const n = value === '' ? 0 : num(value);
  const shownVal = value === '' ? '' : n;
  const set = (fn) => ({ ...goal, monthsList: goal.monthsList.map(fn) });
  const free = goal.monthsList.filter((m) => m.monthKey !== key && !m.paid);
  if (goal.autoCompute === false || free.length === 0) return set((m) => (m.monthKey === key ? { ...m, amount: shownVal } : m));
  const fixed = goal.monthsList.reduce((s, m) => s + (m.monthKey !== key && m.paid ? num(m.amount) : 0), 0);
  const target = Math.max(0, num(goal.goalAmount) - n - fixed);
  const parts = splitAmount(target, free.length);
  let seen = 0;
  return set((m) => {
    if (m.monthKey === key) return { ...m, amount: shownVal };
    if (m.paid) return m;
    return { ...m, amount: parts[seen++] };
  });
};
