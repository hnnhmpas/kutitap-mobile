import React, { useEffect, useRef, useState } from 'react';
import { useFinance } from '../store';
import { LOAN_CATEGORIES, loanLabel } from '../config';
import { MONTHS, stepMonth, rowKey, rowAmounts, cutoffSummary, yearLoanTotals, cutoffDay, peso, num, loanCats, isCustomLoanCat, loanCatRecorded, loanColRecorded, isLoanCatArchived, isLoanColArchived } from '../finance';
import { MonthStepper, MonthSheet, MoneyInput, Sheet, IconButton, useToast } from '../components/ui';
import { IconCheck, IconPlus, IconTrash, IconDown, IconPencil, IconArchive } from '../icons';

// the loan sub tabs as one drop-down: pick a lender, or add a new sub tab at the bottom of the list
function CategoryPicker({ cats, archivedCats, value, valueArchived, onPick, onAdd, amountOf }) {
  const [open, setOpen] = useState(false);
  const [showArch, setShowArch] = useState(false); // the Archived group stays folded until asked for, so the everyday list stays short
  const wrap = useRef(null);
  const list = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', esc);
    if (list.current && list.current.scrollIntoView) list.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // make sure the whole list is on screen
    return () => { document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="dropdown" ref={wrap}>
      <button type="button" className={`dropdown-btn ${open ? 'open' : ''}`} aria-haspopup="listbox" aria-expanded={open} aria-label={`Loan sub tab: ${loanLabel(value)}`} onClick={() => { if (!open) setShowArch(!!valueArchived); setOpen((v) => !v); }}>
        <span className="dropdown-cap">Loan</span>
        <span className="dropdown-val">{loanLabel(value)}{valueArchived && <small className="dropdown-tag">Archived</small>}</span>
        <span className="dropdown-chev"><IconDown size={16} /></span>
      </button>
      {open && <div className="dropdown-backdrop" onPointerDown={() => setOpen(false)} aria-hidden="true" />}{/* a tap outside only closes the list; it never also presses whatever is under it */}
      {open && (
        <div className="dropdown-list" role="listbox" aria-label="Loan sub tabs" ref={list}>
          {cats.map((c) => (
            <button key={c} type="button" role="option" aria-selected={c === value} className={`dropdown-opt ${c === value ? 'on' : ''}`} onClick={() => { onPick(c); setOpen(false); }}>
              <span className="opt-name">{loanLabel(c)}</span><span className="opt-amt">{amountOf(c)}</span>
            </button>
          ))}
          {archivedCats.length > 0 && (
            <button type="button" className={`dropdown-sep ${showArch ? 'open' : ''}`} aria-expanded={showArch} onClick={() => { setShowArch((v) => !v); setTimeout(() => { if (list.current) list.current.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }); }, 30); }}>
              <span>Archived ({archivedCats.length})</span><span className="dropdown-chev"><IconDown size={14} /></span>
            </button>
          )}
          {showArch && archivedCats.map((c) => (
            <button key={c} type="button" role="option" aria-selected={c === value} className={`dropdown-opt archived ${c === value ? 'on' : ''}`} onClick={() => { onPick(c); setOpen(false); }}>
              <span className="opt-name">{loanLabel(c)}</span><span className="opt-amt">{amountOf(c)}</span>
            </button>
          ))}
          <button type="button" className="dropdown-opt add" onClick={() => { setOpen(false); onAdd(); }}><IconPlus size={16} /> Add a new loan sub tab</button>
        </div>
      )}
    </div>
  );
}

// the items shown in one cutoff row: all active items, plus an archived item only in months where it still holds an amount (its history)
const visibleCols = (catData, rk) => (catData.columns || []).filter((col) => !isLoanColArchived(catData, col) || num(catData.cells?.[rk]?.[col]) !== 0);

export default function Loans({ period, setPeriod, scrollTop }) {
  const d = useFinance();
  const toast = useToast();
  const [sel, setCat] = useState(null);
  const [pick, setPick] = useState(false);
  const [items, setItems] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [adding, setAdding] = useState(false); // the "Add a new loan sub tab" sheet
  const [newCat, setNewCat] = useState('');
  const [catErr, setCatErr] = useState('');
  const [editCat, setEditCat] = useState(false); // the rename / delete sheet of a sub tab the user added
  const [editName, setEditName] = useState('');
  const [yearOpen, setYearOpen] = useState(false);
  const itemRef = useRef(null);

  const month = MONTHS[period.mi];
  const cats = loanCats(d.loans);
  const activeCats = cats.filter((c) => !isLoanCatArchived(d.loans, c));
  const archivedCats = cats.filter((c) => isLoanCatArchived(d.loans, c));
  const cat = sel && cats.includes(sel) ? sel : (activeCats[0] || cats[0]); // if the chosen sub tab is gone (deleted here or on another phone) fall back to the first active one
  const catData = d.loanCat(cat);
  const custom = isCustomLoanCat(cat);
  const catArchived = isLoanCatArchived(d.loans, cat);
  const recordedCat = loanCatRecorded(catData);
  const c15 = cutoffSummary(d.loans, month, period.y, '15th');
  const c30 = cutoffSummary(d.loans, month, period.y, '30th');
  const yr = yearLoanTotals(d.loans, period.y);
  const last = cutoffDay(month, period.y);
  const cutoffs = [{ id: '15th', label: `${month.slice(0, 3)} 15` }, { id: '30th', label: `${month.slice(0, 3)} ${last}` }];

  // what is still to pay in a sub tab this month, shown next to its name in the list
  const monthOf = (c) => {
    const cd = d.loanCat(c);
    const a = rowAmounts(cd, rowKey(period.y, month, '15th')), b = rowAmounts(cd, rowKey(period.y, month, '30th'));
    if (a.total + b.total <= 0) return '–';
    return a.unpaid + b.unpaid > 0 ? peso(a.unpaid + b.unpaid) : '✓ Paid';
  };
  const addCategory = () => {
    const { res, key } = d.addLoanCategory(newCat);
    if (res === 'empty') { setCatErr('Type a name first.'); return; }
    if (res === 'exists') { setCatErr('That sub tab already exists.'); return; }
    setCat(key); setAdding(false); setNewCat(''); setCatErr('');
    setItems(true); // a new sub tab is empty: go straight to adding its first item (that sheet is the confirmation)
  };

  const saveCatName = () => {
    const { res, key } = d.renameLoanCategory(cat, editName);
    if (res === 'empty') { setCatErr('Type a name first.'); return; }
    if (res === 'exists') { setCatErr('That sub tab already exists.'); return; }
    if (res === 'ok') { setCat(key); toast('Sub Tab Renamed'); }
    setEditCat(false); setCatErr('');
  };
  // nothing recorded: it can be deleted. Anything recorded: only archived, so past totals never change.
  const deleteCat = () => {
    const key = cat, snapshot = d.loans[cat];
    setEditCat(false);
    if (d.deleteLoanCategory(key)) {
      setCat(null);
      toast('Sub Tab Deleted', 'ok', { undo: () => { d.restoreLoanCategory(key, snapshot); setCat(key); toast('Sub Tab Restored'); } });
    }
  };
  const archiveCat = (on) => {
    setEditCat(false);
    d.archiveLoanCategory(cat, on);
    if (on) setCat(activeCats.find((c) => c !== cat) || cat);
    toast(on ? 'Sub Tab Archived' : 'Sub Tab Restored');
  };

  const addItem = () => {
    if ((catData.archivedCols || []).some((c) => c.toLowerCase() === newItem.trim().toLowerCase())) { toast('That item is archived. Restore it below.', 'warn'); return; }
    const res = d.addLoanColumn(cat, newItem);
    if (res === 'empty') { toast('Type an item name first', 'warn'); if (itemRef.current) itemRef.current.focus(); return; }
    if (res === 'exists') { toast('That item already exists', 'warn'); return; }
    setNewItem('');
    toast('Item Added');
    if (itemRef.current) itemRef.current.focus(); // stay in the box so another item can be typed straight away
  };

  const Summary = ({ label, s }) => (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-val">{peso(s.paid ? s.total : s.unpaid)}</div>
      <div className={`tile-sub ${s.paid ? 'green' : 'pink'}`}>{s.has ? (s.paid ? 'Paid' : 'Pending') : 'Nothing due'}</div>
    </div>
  );

  let gTotal = 0, gPaid = 0, gUnpaid = 0;
  const yearRows = MONTHS.map((m) => {
    const a = rowAmounts(catData, rowKey(period.y, m, '15th'));
    const b = rowAmounts(catData, rowKey(period.y, m, '30th'));
    [a, b].forEach((r) => { gTotal += r.total; gPaid += r.paid; gUnpaid += r.unpaid; });
    return { m, a, b };
  });
  const cell = (r) => (r.total > 0 ? (r.allPaid ? <span className="green">✓ {peso(r.total)}</span> : peso(r.unpaid)) : '–');

  return (
    <div className="screen">
      <section className="panel butter">
        <MonthStepper value={period} onStep={(n) => setPeriod(stepMonth(period, n))} onOpen={() => setPick(true)} />
        <div className="grid2">
          <Summary label={`${month.slice(0, 3)} 15th cutoff`} s={c15} />
          <Summary label={`${month.slice(0, 3)} ${last}th cutoff`} s={c30} />
        </div>
        <div className="tile butter">
          <div className="tile-label">Total {month} loans · still to pay</div>
          <div className="tile-val">{peso(c15.unpaid + c30.unpaid)}</div>
        </div>
        <div className="grid3 goal-stats">
          <div className="tile"><div className="tile-label">{period.y} total</div><div className="tile-val">{peso(yr.cost)}</div></div>
          <div className="tile mint"><div className="tile-label green">Paid</div><div className="tile-val green">{peso(yr.paid)}</div></div>
          <div className="tile"><div className="tile-label pink">Unpaid</div><div className="tile-val pink">{peso(yr.unpaid)}</div></div>
        </div>
      </section>

      <CategoryPicker cats={activeCats} archivedCats={archivedCats} value={cat} valueArchived={catArchived} onPick={setCat} amountOf={monthOf} onAdd={() => { setNewCat(''); setCatErr(''); setAdding(true); }} />

      <section className="panel">
        <div className="panel-title kutitap-title">
          <span>{loanLabel(cat)}</span>
          <span className="title-actions">
            <IconButton label={`Edit ${loanLabel(cat)} sub tab`} onClick={() => { setEditName(cat); setCatErr(''); setEditCat(true); }}><IconPencil size={16} /></IconButton>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setItems(true)}><IconPlus size={14} /> Items</button>
          </span>
        </div>
        {catArchived && <div className="archived-banner"><span>Archived. Everything in it stays in your totals and history.</span><button type="button" className="btn btn-soft btn-sm" onClick={() => archiveCat(false)}>Restore</button></div>}
        <div className="note">Type an amount, then tap the box next to it to mark it paid.</div>

        {catData.columns.length === 0 && <div className="empty">No items yet. Tap “Items” to add one.</div>}
        {catData.columns.length > 0 && cutoffs.every((co) => visibleCols(catData, rowKey(period.y, month, co.id)).length === 0) && <div className="empty">All items here are archived. Open “Items” to restore one.</div>}
        {catData.columns.length > 0 && cutoffs.map((co) => {
          const rk = rowKey(period.y, month, co.id);
          const r = rowAmounts(catData, rk);
          const cols = visibleCols(catData, rk);
          if (cols.length === 0) return null;
          return (
            <div key={co.id} className="row">
              <div className="cutoff-head">
                <span className="kutitap-title">{co.label}</span>
                <span className="row-amt">{r.total > 0 ? peso(r.unpaid) : '–'}{r.paid > 0 && <small className="muted"> of {peso(r.total)}</small>}</span>
              </div>
              {cols.map((col) => {
                const val = catData.cells?.[rk]?.[col] ?? '';
                const has = num(val) !== 0;
                const paid = has && !!catData.paidCells?.[rk]?.[col];
                return (
                  <div className="row-line" key={col}>
                    <span style={{ width: 92, fontSize: 13 }} className="row-name">{col}{isLoanColArchived(catData, col) && <small className="muted arch-note">archived</small>}</span>
                    <MoneyInput className={paid ? 'is-paid' : has ? 'has' : ''} value={val} onChange={(v) => d.setLoanCell(cat, rk, col, v)} label={`${col} ${co.label}`} />
                    <button type="button" className={`check-btn ${paid ? 'on' : ''}`} disabled={!has} onClick={() => d.toggleLoanPaid(cat, rk, col)} aria-pressed={paid} aria-label={`${col} ${paid ? 'paid' : 'unpaid'}`} data-fx={paid ? 'unpaid' : 'paid'}>
                      <IconCheck size={20} />
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </section>

      <section className="panel">
        <button type="button" className={`toggle-line ${yearOpen ? 'open' : ''}`} onClick={() => setYearOpen((v) => !v)} aria-expanded={yearOpen}>
          <span className="kutitap-title" style={{ fontSize: 16 }}>{loanLabel(cat)} · {period.y} overview</span><IconDown size={14} />
        </button>
        {yearOpen && (
          <div className="list">
            <div className="year-row head"><span>Month</span><span>15th</span><span>{'30th'}</span></div>
            {yearRows.map(({ m, a, b }, i) => (
              <button key={m} type="button" className={`year-row ${i === period.mi ? 'now' : ''}`} onClick={() => { setPeriod({ mi: i, y: period.y }); if (scrollTop) scrollTop(); }}>
                <span>{m.slice(0, 3)}</span><span>{cell(a)}</span><span>{cell(b)}</span>
              </button>
            ))}
            <div className="year-row total"><span>Total</span><span style={{ gridColumn: 'span 2' }}>{peso(gUnpaid)}{gPaid > 0 && <small className="muted"> of {peso(gTotal)}</small>}</span></div>
          </div>
        )}
      </section>

      <MonthSheet open={pick} value={period} onPick={setPeriod} onClose={() => setPick(false)} />
      <Sheet open={editCat} title={custom ? 'Edit loan sub tab' : `${loanLabel(cat)} sub tab`} onClose={() => setEditCat(false)}
        footer={custom
          ? <button type="button" className="btn btn-pink btn-block" onClick={saveCatName}>Save name</button>
          : <button type="button" className="btn btn-pink btn-block" onClick={() => setEditCat(false)}>Done</button>}>
        {custom ? (
          <label className="form-field">
            <span>Name</span>
            <input className="text-input" type="text" autoComplete="off" autoCorrect="off" autoCapitalize="words" enterKeyHint="done" maxLength={24}
              aria-label="Loan sub tab name" value={editName} onChange={(e) => { setEditName(e.target.value); setCatErr(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveCatName(); } }} />
          </label>
        ) : <div className="note">This is one of the built-in sub tabs: it can't be renamed or deleted, but you can archive it.</div>}
        {catErr && <div className="form-err" role="alert">{catErr}</div>}
        <button type="button" className="btn btn-soft btn-block" onClick={() => archiveCat(!catArchived)}><IconArchive size={16} /> {catArchived ? 'Restore this sub tab' : 'Archive this sub tab'}</button>
        <div className="note">{catArchived ? 'Restoring puts it back in the everyday list.' : 'Archiving hides it from the everyday list. Everything recorded in it stays in your past months and totals, and you can restore it any time.'}</div>
        {custom && (recordedCat > 0
          ? <div className="note">It has {peso(recordedCat)} recorded, so it can't be deleted (that would change your history). Archive it instead.</div>
          : <button type="button" className="btn btn-soft btn-block pink" onClick={deleteCat}><IconTrash size={16} /> Delete this empty sub tab</button>)}
      </Sheet>
      <Sheet open={adding} title="Add a new loan sub tab" onClose={() => setAdding(false)}
        footer={<button type="button" className="btn btn-pink btn-block" onClick={addCategory}><IconPlus size={16} /> Add sub tab</button>}>
        <label className="form-field">
          <span>Name</span>
          <input className="text-input" type="text" autoFocus autoComplete="off" autoCorrect="off" autoCapitalize="words" enterKeyHint="done" maxLength={24} placeholder="e.g. Tala, GCash Loan"
            aria-label="New loan sub tab name" value={newCat} onChange={(e) => { setNewCat(e.target.value); setCatErr(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }} />
        </label>
        {catErr && <div className="form-err" role="alert">{catErr}</div>}
      </Sheet>
      <Sheet open={items} title={`${loanLabel(cat)} items`} onClose={() => setItems(false)}
        footer={(
          <div className="add-line">
            <input ref={itemRef} className="text-input" type="text" inputMode="text" enterKeyHint="done" autoCapitalize="words" autoComplete="off" autoCorrect="off" maxLength={30}
              aria-label="New item name" placeholder="New item, e.g. Gadget" value={newItem} onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addItem(); } }} />
            <button type="button" className="btn btn-pink btn-block" onPointerDown={(e) => e.preventDefault()} onClick={addItem}><IconPlus size={16} /> Add</button>
          </div>
        )}>
        {catData.columns.filter((c) => !isLoanColArchived(catData, c)).length > 0 && (
          <div className="list">
            {catData.columns.filter((c) => !isLoanColArchived(catData, c)).map((col) => {
              const rec = loanColRecorded(catData, col);
              return (
                <div className="item-row" key={col}>
                  <span className="row-name">{col}{rec > 0 && <small className="muted arch-note">{peso(rec)} recorded</small>}</span>
                  {rec > 0
                    ? <IconButton label={`Archive ${col}`} onClick={() => { d.archiveLoanColumn(cat, col, true); toast('Item Archived'); }}><IconArchive size={18} /></IconButton>
                    : <IconButton label={`Delete ${col}`} tone="danger" onClick={() => { const c = cat, at = catData.columns.indexOf(col); d.deleteLoanColumn(c, col); toast('Item Deleted', 'ok', { undo: () => { d.restoreLoanColumn(c, col, at); toast('Item Restored'); } }); }}><IconTrash size={18} /></IconButton>}
                </div>
              );
            })}
          </div>
        )}
        {catData.columns.some((c) => isLoanColArchived(catData, c)) && (
          <>
            <div className="mini-label">Archived items</div>
            <div className="list">
              {catData.columns.filter((c) => isLoanColArchived(catData, c)).map((col) => (
                <div className="item-row" key={col}>
                  <span className="row-name">{col}<small className="muted arch-note">{peso(loanColRecorded(catData, col))} kept in history</small></span>
                  <button type="button" className="btn btn-soft btn-sm" aria-label={`Restore ${col}`} onClick={() => { d.archiveLoanColumn(cat, col, false); toast('Item Restored'); }}>Restore</button>
                </div>
              ))}
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}
