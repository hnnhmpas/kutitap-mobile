// All app data + every action that changes it. Screens read this with useFinance().
// Every action validates its input BEFORE touching the data, so an empty / zero / non-numeric entry can never reach Firestore or the totals.
// Actions that add something return true (added) or false (refused); loan items return 'ok' | 'empty' | 'exists'.
import React, { createContext, useContext, useMemo } from 'react';
import { useCloudStore } from './cloud';
import { useToast } from './components/ui';
import { INITIAL_LOANS, LOAN_CATEGORIES, loanLabel } from './config';
import { buildGoal, reviseGoal, setGoalMonthAmount, cleanAmount, validAmount, num, newId, incomeOf, loanCatRecorded, loanColRecorded } from './finance';

const DEFAULTS = { incomes: {}, expenses: {}, loans: INITIAL_LOANS, savings: [] };
// same document keys as the original tracker, so data can be copied across if ever needed
const KEYS = { incomes: 'kutitap_incomes', expenses: 'kutitap_expenses', loans: 'kutitap_loans', savings: 'kutitap_savings' };
const DOC_DEFAULTS = Object.fromEntries(Object.entries(KEYS).map(([n, k]) => [k, DEFAULTS[n]]));

const Ctx = createContext(null);
export const useFinance = () => useContext(Ctx);

const blankLoanCat = { columns: [], cells: {}, paidCells: {} };
const loanCat = (loans, cat) => loans[cat] || INITIAL_LOANS[cat] || blankLoanCat;
const cleanName = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);

export function FinanceProvider({ children }) {
  const toast = useToast();
  const { data, update, status, ready } = useCloudStore(DOC_DEFAULTS, () => toast("Couldn't save to the cloud, that change was undone", 'warn'));
  const d = { incomes: data[KEYS.incomes], expenses: data[KEYS.expenses], loans: data[KEYS.loans], savings: data[KEYS.savings] };
  // typing (amount boxes) is written after a short pause; add / delete / toggle are written straight away
  const up = (name, fn, now = false) => update(KEYS[name], fn, { now });

  const actions = useMemo(() => ({
    // income: a single amount the user types in
    // income comes on the 15th and the 30th: cutoff is '15th' or '30th'. The old single `actual` amount is folded into the 15th box.
    setIncome: (mk, cutoff, value) => {
      const field = cutoff === '30th' ? 'c30' : 'c15';
      return up('incomes', (p) => ({ ...p, [mk]: { ...incomeOf(p[mk]), [field]: cleanAmount(value) } }));
    },

    addExpense: (mk, category, amount, cutoff = '15th') => {
      if (!validAmount(amount)) return false; // nothing is added for an empty or zero amount
      return up('expenses', (p) => ({ ...p, [mk]: [...(p[mk] || []), { id: newId(), category: cleanName(category, 40) || 'Expense', amount: cleanAmount(amount), cutoff: cutoff === '30th' ? '30th' : '15th', paid: false }] }), true);
    },
    changeExpense: (mk, id, field, value) => up('expenses', (p) => ({ ...p, [mk]: (p[mk] || []).map((e) => (e.id === id ? { ...e, [field]: field === 'amount' ? cleanAmount(value) : field === 'cutoff' ? (value === '30th' ? '30th' : '15th') : field === 'category' ? String(value).slice(0, 40) : value } : e)) })),
    toggleExpensePaid: (mk, id) => up('expenses', (p) => ({ ...p, [mk]: (p[mk] || []).map((e) => (e.id === id ? { ...e, paid: !e.paid } : e)) }), true),
    deleteExpense: (mk, id) => up('expenses', (p) => ({ ...p, [mk]: (p[mk] || []).filter((e) => e.id !== id) }), true),
    // Undo: put a deleted expense back in the same month, at the same place in the list (never twice)
    restoreExpense: (mk, expense, index) => up('expenses', (p) => {
      const list = p[mk] || [];
      if (list.some((e) => e.id === expense.id)) return p;
      const at = Math.max(0, Math.min(index, list.length));
      return { ...p, [mk]: [...list.slice(0, at), expense, ...list.slice(at)] };
    }, true),

    setLoanCell: (cat, rk, col, value) => up('loans', (p) => {
      if (!p[cat] && !INITIAL_LOANS[cat]) return p; // a deleted sub tab must never come back from a late edit
      const c = loanCat(p, cat);
      const v = cleanAmount(value);
      let paidCells = c.paidCells || {};
      if (!num(v) && paidCells[rk]?.[col]) { // an emptied entry has nothing left to pay
        const rest = { ...paidCells[rk] }; delete rest[col];
        paidCells = { ...paidCells, [rk]: rest };
      }
      return { ...p, [cat]: { ...c, paidCells, cells: { ...c.cells, [rk]: { ...(c.cells[rk] || {}), [col]: v } } } };
    }),
    toggleLoanPaid: (cat, rk, col) => up('loans', (p) => {
      if (!p[cat] && !INITIAL_LOANS[cat]) return p;
      const c = loanCat(p, cat);
      if (!num(c.cells[rk]?.[col])) return p;
      const paidCells = c.paidCells || {};
      return { ...p, [cat]: { ...c, paidCells: { ...paidCells, [rk]: { ...(paidCells[rk] || {}), [col]: !paidCells[rk]?.[col] } } } };
    }, true),
    // a new loan sub tab (e.g. a lender that is not in the list). Returns { res: 'ok' | 'empty' | 'exists', key }
    addLoanCategory: (rawName) => {
      const name = cleanName(rawName, 24);
      if (!name || /^__.*__$/.test(name)) return { res: 'empty', key: '' };
      let res = 'ok';
      up('loans', (p) => {
        const taken = Object.keys(p).some((k) => k.toLowerCase() === name.toLowerCase() || loanLabel(k).toLowerCase() === name.toLowerCase());
        if (taken) { res = 'exists'; return p; }
        return { ...p, [name]: { columns: [], cells: {}, paidCells: {}, added: Date.now() } };
      }, true);
      return { res, key: name };
    },
    // rename a sub tab the user added (its amounts and paid ticks move with it). Built-in ones are locked.
    renameLoanCategory: (oldKey, rawName) => {
      if (LOAN_CATEGORIES.includes(oldKey)) return { res: 'locked', key: oldKey };
      const name = cleanName(rawName, 24);
      if (!name || /^__.*__$/.test(name)) return { res: 'empty', key: oldKey };
      let res = 'ok';
      up('loans', (p) => {
        if (!p[oldKey]) { res = 'missing'; return p; }
        if (name === oldKey) return p;
        const taken = Object.keys(p).some((k) => k !== oldKey && (k.toLowerCase() === name.toLowerCase() || loanLabel(k).toLowerCase() === name.toLowerCase()));
        if (taken) { res = 'exists'; return p; }
        const next = {};
        Object.keys(p).forEach((k) => { if (k === oldKey) next[name] = p[oldKey]; else next[k] = p[k]; });
        return next;
      }, true);
      return { res, key: name };
    },
    // delete a sub tab the user added together with everything in it (no amount is left behind). Built-in ones are locked.
    // Undo of a deleted (empty) sub tab / item
    restoreLoanCategory: (key, data) => up('loans', (p) => (p[key] ? p : { ...p, [key]: data }), true),
    restoreLoanColumn: (cat, name, index) => up('loans', (p) => {
      if (!p[cat] && !INITIAL_LOANS[cat]) return p;
      const c = loanCat(p, cat);
      if (c.columns.includes(name)) return p;
      const columns = [...c.columns];
      columns.splice(Math.max(0, Math.min(index, columns.length)), 0, name);
      return { ...p, [cat]: { ...c, columns } };
    }, true),
    // only a sub tab the user added AND that has nothing recorded in it. One with history is archived instead (history must never change).
    deleteLoanCategory: (key) => {
      if (LOAN_CATEGORIES.includes(key)) return false;
      let done = false;
      up('loans', (p) => {
        if (!p[key] || loanCatRecorded(p[key]) > 0) return p;
        const n = { ...p }; delete n[key]; done = true; return n;
      }, true);
      return done;
    },
    // archive / restore a sub tab (built-in ones too): hidden from the everyday list, every amount stays in history and totals
    archiveLoanCategory: (key, on = true) => up('loans', (p) => {
      if (!p[key] && !INITIAL_LOANS[key]) return p;
      const c = loanCat(p, key), n = { ...c };
      if (on) n.archived = true; else delete n.archived;
      return { ...p, [key]: n };
    }, true),
    // the same for one item of a sub tab
    archiveLoanColumn: (cat, name, on = true) => up('loans', (p) => {
      if (!p[cat] && !INITIAL_LOANS[cat]) return p;
      const c = loanCat(p, cat), rest = (c.archivedCols || []).filter((x) => x !== name);
      return { ...p, [cat]: { ...c, archivedCols: on ? [...rest, name] : rest } };
    }, true),
    addLoanColumn: (cat, rawName) => {
      const name = cleanName(rawName, 30);
      if (!name || /^__.*__$/.test(name)) return 'empty';
      let result = 'ok';
      up('loans', (p) => {
        const c = loanCat(p, cat);
        if (c.columns.some((x) => x.toLowerCase() === name.toLowerCase())) { result = 'exists'; return p; }
        // an item that was deleted earlier may have left amounts behind: a new item always starts empty
        const cells = {}, paidCells = {};
        Object.entries(c.cells || {}).forEach(([rk, row]) => { const r = { ...row }; delete r[name]; if (Object.keys(r).length) cells[rk] = r; });
        Object.entries(c.paidCells || {}).forEach(([rk, row]) => { const r = { ...row }; delete r[name]; paidCells[rk] = r; });
        return { ...p, [cat]: { ...c, columns: [...c.columns, name], cells, paidCells } };
      }, true);
      return result;
    },
    // an item with amounts in any month is never deleted (that would rewrite history): archive it instead
    deleteLoanColumn: (cat, name) => up('loans', (p) => {
      if (!p[cat] && !INITIAL_LOANS[cat]) return p;
      const c = loanCat(p, cat);
      if (loanColRecorded(c, name) > 0) return p;
      const cells = {}, paidCells = {};
      Object.entries(c.cells || {}).forEach(([rk, row]) => { const r = { ...row }; delete r[name]; if (Object.keys(r).length) cells[rk] = r; });
      Object.entries(c.paidCells || {}).forEach(([rk, row]) => { const r = { ...row }; delete r[name]; paidCells[rk] = r; });
      return { ...p, [cat]: { ...c, columns: c.columns.filter((x) => x !== name), archivedCols: (c.archivedCols || []).filter((x) => x !== name), cells, paidCells } };
    }, true),

    addGoal: (form) => {
      if (!String(form.name || '').trim() || !validAmount(form.amount)) return false;
      return up('savings', (p) => [...p, buildGoal({ ...form, name: cleanName(form.name, 60), amount: cleanAmount(form.amount) })], true);
    },
    editGoal: (id, form) => {
      if (!String(form.name || '').trim() || !validAmount(form.amount)) return false;
      return up('savings', (p) => p.map((g) => (g.id === id ? reviseGoal(g, { ...form, name: cleanName(form.name, 60), amount: cleanAmount(form.amount) }) : g)), true);
    },
    deleteGoal: (id) => up('savings', (p) => p.filter((g) => g.id !== id), true),
    restoreGoal: (goal, index) => up('savings', (p) => {
      if (p.some((g) => g.id === goal.id)) return p;
      const at = Math.max(0, Math.min(index, p.length));
      return [...p.slice(0, at), goal, ...p.slice(at)];
    }, true),
    toggleAutoCompute: (id) => up('savings', (p) => p.map((g) => (g.id === id ? { ...g, autoCompute: g.autoCompute === false } : g)), true),
    setGoalAmount: (id, key, value) => up('savings', (p) => p.map((g) => (g.id === id ? setGoalMonthAmount(g, key, cleanAmount(value)) : g))),
    // which payday (15th or 30th) a month's savings contribution is paid from
    setGoalMonthCutoff: (id, key, cutoff) => up('savings', (p) => p.map((g) => (g.id === id ? { ...g, monthsList: g.monthsList.map((m) => (m.monthKey === key ? { ...m, cutoff: cutoff === '30th' ? '30th' : '15th' } : m)) } : g)), true),
    toggleGoalPaid: (id, key) => up('savings', (p) => p.map((g) => (g.id === id ? { ...g, monthsList: g.monthsList.map((m) => (m.monthKey === key ? { ...m, paid: !m.paid } : m)) } : g)), true),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  return <Ctx.Provider value={{ ...d, ...actions, loanCat: (cat) => loanCat(d.loans, cat), status, ready }}>{children}</Ctx.Provider>;
}
