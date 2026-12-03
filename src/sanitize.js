// A damaged record in the cloud (or on the phone) must never blank the app. Whatever comes in is repaired to the shape the app expects.
// Valid data passes through UNCHANGED; only missing / wrong-typed parts are fixed or dropped.
import { newId } from './finance';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isAmt = (v) => typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));
const amt = (v) => (isAmt(v) ? v : '');

const incomes = (v) => {
  if (!isObj(v)) return {};
  const out = {};
  Object.keys(v).forEach((k) => {
    if (!isObj(v[k])) return;
    const m = { ...v[k] };
    ['c15', 'c30', 'actual'].forEach((f) => { if (f in m && !isAmt(m[f])) m[f] = ''; });
    out[k] = m;
  });
  return out;
};

const expenses = (v) => {
  if (!isObj(v)) return {};
  const out = {};
  Object.keys(v).forEach((k) => {
    out[k] = Array.isArray(v[k]) ? v[k].filter(isObj).map((e) => ({ ...e, id: e.id ?? newId(), category: typeof e.category === 'string' ? e.category : '', amount: amt(e.amount), paid: !!e.paid })) : [];
  });
  return out;
};

const loans = (v) => {
  if (!isObj(v)) return {};
  const out = {};
  Object.keys(v).forEach((k) => {
    const c = v[k];
    if (!isObj(c)) return;
    const cells = {};
    if (isObj(c.cells)) Object.keys(c.cells).forEach((rk) => { if (isObj(c.cells[rk])) cells[rk] = c.cells[rk]; });
    const paidCells = {};
    if (isObj(c.paidCells)) Object.keys(c.paidCells).forEach((rk) => { if (isObj(c.paidCells[rk])) paidCells[rk] = c.paidCells[rk]; });
    const n = { ...c, columns: Array.isArray(c.columns) ? c.columns.filter((x) => typeof x === 'string') : [], cells, paidCells };
    if ('archivedCols' in c) n.archivedCols = Array.isArray(c.archivedCols) ? c.archivedCols.filter((x) => typeof x === 'string') : [];
    out[k] = n;
  });
  return out;
};

const savings = (v) => {
  if (!Array.isArray(v)) return [];
  return v.filter(isObj).map((g) => ({
    ...g,
    id: g.id ?? newId(),
    name: typeof g.name === 'string' ? g.name : '',
    monthsList: Array.isArray(g.monthsList) ? g.monthsList.filter((m) => isObj(m) && typeof m.monthKey === 'string').map((m) => ({ ...m, amount: isAmt(m.amount) ? m.amount : 0, paid: !!m.paid })) : []
  }));
};

const BY_KEY = { kutitap_incomes: incomes, kutitap_expenses: expenses, kutitap_loans: loans, kutitap_savings: savings };
// repaired copy of `value` for a data key (unknown keys are left alone)
export const cleanData = (key, value) => (BY_KEY[key] ? BY_KEY[key](value) : value);
