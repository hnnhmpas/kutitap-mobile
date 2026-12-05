import React, { useRef, useState } from 'react';
import { useFinance } from '../store';
import { MONTHS, monthKey, stepMonth, num, peso, money, cutoffSummary, loanItems, cutoffDay, validAmount, incomeOf, expCutoff, goalCutoff } from '../finance';
import { loanLabel } from '../config';
import { MonthStepper, MonthSheet, MoneyInput, IconButton, Sheet, Field, useToast } from '../components/ui';
import { IconPlus, IconTrash, IconRight, IconCheck, IconX } from '../icons';

const CUTOFFS = ['15th', '30th'];

// one line of a cutoff: tick box · name · amount. Tapping the tick marks it paid, tapping the rest opens it.
function Item({ paid, name, sub, amount, onCheck, checkLabel, onOpen, chevron }) {
  return (
    <div className={`item ${paid ? 'paid' : ''}`}>
      {onCheck
        ? <button type="button" className={`check-btn ${paid ? 'on' : ''}`} onClick={onCheck} aria-pressed={paid} aria-label={checkLabel} data-fx={paid ? 'unpaid' : 'paid'}><IconCheck size={20} /></button>
        : <span className={`check-btn static ${paid ? 'on' : ''}`} aria-hidden="true"><IconCheck size={20} /></span>}
      <button type="button" className="item-main" onClick={onOpen}>
        <span className="item-text"><span className="item-name">{name}</span>{sub && <span className="item-sub">{sub}</span>}</span>
        <span className="item-amt">{amount}</span>
        {chevron && <IconRight size={16} />}
      </button>
    </div>
  );
}

export default function Money({ period, setPeriod, go }) {
  const d = useFinance();
  const toast = useToast();
  const [pick, setPick] = useState(false);
  const [addingCo, setAddingCo] = useState(null); // which cutoff panel has its quick-add line open
  const [newCat, setNewCat] = useState('');
  const [newAmt, setNewAmt] = useState('');
  const [err, setErr] = useState('');
  const catRef = useRef(null);
  const amtRef = useRef(null);
  const [edit, setEdit] = useState(null); // { kind: 'expense', id } | { kind: 'saving', id }
  const busy = useRef(false); // a quick double tap on Save must not add the same expense twice

  const mk = monthKey(period.mi, period.y);
  const month = MONTHS[period.mi];
  const mon = month.slice(0, 3);
  const last = cutoffDay(month, period.y);
  const income = incomeOf(d.incomes[mk]); // { c15, c30 }
  const expenses = d.expenses[mk] || [];
  const loanOf = { '15th': cutoffSummary(d.loans, month, period.y, '15th'), '30th': cutoffSummary(d.loans, month, period.y, '30th') };
  // savings: this month's amount of every goal, each paid from the 15th or the 30th (a goal's usual payday is set in the Savings tab)
  const savingsItems = d.savings.map((g) => ({ g, m: g.monthsList.find((m) => m.monthKey === mk) })).filter((x) => x.m);

  // everything is worked out per cutoff: what you earn on that payday, what is taken from it, what is left. "Paid" never changes these numbers.
  const cuts = CUTOFFS.map((id) => {
    const list = expenses.filter((e) => expCutoff(e) === id);
    const sv = savingsItems.filter((x) => goalCutoff(x.g, x.m) === id);
    const loans = loanOf[id];
    const loanList = loanItems(d.loans, month, period.y, id);
    const exSum = list.reduce((s, e) => s + num(e.amount), 0);
    const svSum = sv.reduce((s, x) => s + num(x.m.amount), 0);
    const total = money(exSum + loans.total + svSum);
    const inc = num(id === '15th' ? income.c15 : income.c30);
    const items = list.length + sv.length + loanList.length;
    const paidN = list.filter((e) => e.paid).length + sv.filter((x) => x.m.paid).length + loanList.filter((l) => l.paid).length;
    return { id, short: id === '15th' ? `${mon} 15` : `${mon} ${last}`, label: id === '15th' ? `${mon} 15th` : `${mon} ${last}th`, list, sv, loans, loanList, total, left: money(inc - total), items, paidN };
  });

  // quick add, right inside the cutoff panel: the payday is the panel you are in, so there is nothing else to choose
  // recent category names (newest first, one per name whatever its capitalisation, from every month): tap one instead of retyping it
  const recentNames = (() => {
    const seen = new Set(), out = [];
    Object.values(d.expenses).flat().filter((e) => e && typeof e.category === 'string').sort((a, b) => num(b.id) - num(a.id)).forEach((e) => {
      const name = e.category.trim(), key = name.toLowerCase();
      if (!name || key === 'expense' || seen.has(key)) return;
      seen.add(key); out.push(name);
    });
    return out;
  })();
  const typed = newCat.trim().toLowerCase();
  const chipNames = recentNames.filter((n) => !typed || n.toLowerCase().includes(typed)).slice(0, 8);

  const openAdd = (co) => { setNewCat(''); setNewAmt(''); setErr(''); setAddingCo(co); };
  const saveExpense = () => {
    if (busy.current) return;
    if (!validAmount(newAmt)) { setErr('Please enter an amount above 0.'); return; }
    busy.current = true;
    const same = recentNames.find((n) => n.toLowerCase() === newCat.trim().toLowerCase()); // typed it again in other letters: keep the one spelling so totals by name stay together
    d.addExpense(mk, same || newCat || 'Expense', newAmt, addingCo); // the new line appearing in the list is the confirmation (a toast would cover the form)
    setNewCat(''); setNewAmt(''); setErr(''); // stays open so several can be added in a row
    if (catRef.current) catRef.current.focus();
    setTimeout(() => { busy.current = false; }, 400);
  };

  const editEx = edit && edit.kind === 'expense' ? expenses.find((e) => e.id === edit.id) : null;
  const editSv = edit && edit.kind === 'saving' ? savingsItems.find((x) => x.g.id === edit.id) : null;

  const PaidFrom = ({ value, onPick, label }) => (
    <Field label="Paid from">
      <div className="segment sm" role="group" aria-label={label}>
        {cuts.map((o) => <button key={o.id} type="button" className={`seg ${value === o.id ? 'on' : ''}`} aria-pressed={value === o.id} onClick={() => onPick(o.id)}>{o.short}</button>)}
      </div>
    </Field>
  );

  return (
    <div className="screen">
      <section className="panel butter">
        <MonthStepper value={period} onStep={(n) => setPeriod(stepMonth(period, n))} onOpen={() => setPick(true)} />

        <div className="sec-label">Income</div>
        <div className="grid2">
          {cuts.map((c) => (
            <Field key={c.id} label={`${c.label} cutoff`}>
              <MoneyInput value={c.id === '15th' ? income.c15 : income.c30} onChange={(v) => d.setIncome(mk, c.id, v)} label={`Income on the ${c.id === '15th' ? '15th' : `${last}th`} of ${month} ${period.y}`} placeholder={`${c.id} pay`} />
            </Field>
          ))}
        </div>

        <div className="sec-label">Total expense</div>
        <div className="note">Expenses + loans + savings, paid or not.</div>
        <div className="grid2">
          {cuts.map((c) => (
            <div className="tile" key={c.id}><div className="tile-label">{c.label} cutoff</div><div className="tile-val pink">{peso(c.total)}</div></div>
          ))}
        </div>

        <div className="sec-label">Remaining balance</div>
        <div className="grid2">
          {cuts.map((c) => (
            <div className="tile" key={c.id}><div className="tile-label">{c.label} cutoff</div><div className={`tile-val ${c.left >= 0 ? 'green' : 'pink'}`}>{peso(c.left)}</div></div>
          ))}
        </div>
      </section>

      {cuts.map((c) => (
        <section className="panel" key={c.id} aria-label={`${c.label} cutoff`}>
          <div className="panel-title kutitap-title">
            <span>{c.label} cutoff</span>
            <span>{peso(c.total)}</span>
          </div>

          {c.items === 0 ? <div className="note">Nothing here yet.</div> : (
            <>
              <div className="note">{c.paidN} of {c.items} paid</div>
              <div className="item-list">
                {c.list.length > 0 && <div className="mini-label">Expenses</div>}
                {c.list.map((e) => (
                  <Item key={e.id} paid={!!e.paid} name={e.category || 'Expense'} amount={peso(e.amount)}
                    onCheck={() => d.toggleExpensePaid(mk, e.id)} checkLabel={`${e.category || 'Expense'} ${e.paid ? 'paid' : 'not paid'}`}
                    onOpen={() => setEdit({ kind: 'expense', id: e.id })} />
                ))}
                {c.loanList.length > 0 && <div className="mini-label">Loans</div>}
                {c.loanList.map((l) => (
                  <Item key={`${l.cat}-${l.col}`} paid={l.paid} name={loanLabel(l.cat)} sub={l.col} amount={peso(l.amount)}
                    onCheck={() => d.toggleLoanPaid(l.cat, l.rk, l.col)} checkLabel={`${loanLabel(l.cat)} ${l.col} ${l.paid ? 'paid' : 'not paid'}`}
                    onOpen={() => go('loans')} chevron />
                ))}
                {c.sv.length > 0 && <div className="mini-label sv">Savings</div>}
                {c.sv.map(({ g, m }) => (
                  <Item key={g.id} paid={!!m.paid} name={g.name} amount={peso(m.amount)}
                    onCheck={() => d.toggleGoalPaid(g.id, mk)} checkLabel={`${g.name} savings ${m.paid ? 'paid' : 'not paid'}`}
                    onOpen={() => setEdit({ kind: 'saving', id: g.id })} />
                ))}
              </div>
            </>
          )}

          {addingCo === c.id ? (
            <div className="inline-add">
              <input ref={catRef} className="text-input" type="text" autoFocus placeholder="e.g. Groceries" aria-label="New expense category" maxLength={40} value={newCat} onChange={(e) => setNewCat(e.target.value)} />
              {chipNames.length > 0 && (
                <div className="recent-chips" role="group" aria-label="Recent categories">
                  {chipNames.map((n) => (
                    <button key={n} type="button" className={`rchip ${n.toLowerCase() === typed ? 'on' : ''}`} onClick={() => { setNewCat(n); setErr(''); if (amtRef.current) amtRef.current.focus(); }}>{n}</button>
                  ))}
                </div>
              )}
              <div className="row-line">
                <MoneyInput inputRef={amtRef} value={newAmt} onChange={(v) => { setNewAmt(v); setErr(''); }} label="New expense amount" placeholder="0" onEnter={saveExpense} />
                <button type="button" className="btn btn-pink add-go" onClick={saveExpense}>Add</button>
                <IconButton label="Close" onClick={() => setAddingCo(null)}><IconX size={18} /></IconButton>
              </div>
              {err && <div className="form-err" role="alert">{err}</div>}
            </div>
          ) : (
            <button type="button" className="btn btn-soft btn-block add-expense-line" onClick={() => openAdd(c.id)}><IconPlus size={16} /> Add expense</button>
          )}
        </section>
      ))}

      <MonthSheet open={pick} value={period} onPick={setPeriod} onClose={() => setPick(false)} />

      <Sheet open={!!editEx} title="Edit expense" onClose={() => setEdit(null)}
        footer={<button type="button" className="btn btn-pink btn-block" onClick={() => setEdit(null)}>Done</button>}>
        {editEx && (
          <>
            <Field label="Category"><input className="text-input" type="text" placeholder="Category" aria-label="Expense category" value={editEx.category} onChange={(ev) => d.changeExpense(mk, editEx.id, 'category', ev.target.value)} /></Field>
            <Field label="Amount"><MoneyInput value={editEx.amount} onChange={(v) => d.changeExpense(mk, editEx.id, 'amount', v)} label="Expense amount" /></Field>
            <PaidFrom value={expCutoff(editEx)} onPick={(id) => d.changeExpense(mk, editEx.id, 'cutoff', id)} label="Expense paid from" />
            <button type="button" className="btn btn-soft btn-block pink" onClick={() => { const gone = editEx, at = expenses.findIndex((x) => x.id === gone.id); setEdit(null); d.deleteExpense(mk, gone.id); toast('Expense Deleted', 'ok', { undo: () => { d.restoreExpense(mk, gone, at); toast('Expense Restored'); } }); }}><IconTrash size={16} /> Delete expense</button>
          </>
        )}
      </Sheet>

      <Sheet open={!!editSv} title={editSv ? editSv.g.name : 'Savings'} onClose={() => setEdit(null)}
        footer={<button type="button" className="btn btn-pink btn-block" onClick={() => setEdit(null)}>Done</button>}>
        {editSv && (
          <>
            <div className="tile"><div className="tile-label">{month} contribution</div><div className="tile-val">{peso(editSv.m.amount)}</div><div className="tile-sub">Amounts are set in the Savings tab</div></div>
            <PaidFrom value={goalCutoff(editSv.g, editSv.m)} onPick={(id) => d.setGoalMonthCutoff(editSv.g.id, mk, id)} label={`${editSv.g.name} paid from`} />
            <button type="button" className="btn btn-soft btn-block" onClick={() => { setEdit(null); go('savings'); }}>Open Savings</button>
          </>
        )}
      </Sheet>
    </div>
  );
}
