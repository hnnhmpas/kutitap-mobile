import React, { useEffect, useState } from 'react';
import { useFinance } from '../store';
import { USER_NAME } from '../config';
import { annualIncome, annualIncomeByCutoff, annualDues, annualDuesByCutoff, yearLoanTotals, savingsTotals, peso, money } from '../finance';
import { Sprite, Meter, YearStepper } from '../components/ui';
import spApple from '../assets/pixel/apple.png';
import spDango from '../assets/pixel/dango.png';
import spStrawberry from '../assets/pixel/strawberry.png';
import spStamp from '../assets/pixel/stamp.png';
import spClover from '../assets/pixel/clover.png';
import spBunny from '../assets/pixel/bunny.png';

export default function Dashboard() {
  const d = useFinance();
  const [year, setYear] = useState(new Date().getFullYear());

  const income = annualIncome(d.incomes, year);
  const dues = annualDues(d, year);
  const incBy = annualIncomeByCutoff(d.incomes, year);
  const duesBy = annualDuesByCutoff(d, year);
  const loans = yearLoanTotals(d.loans, year);
  const sv = savingsTotals(d.savings);
  const left = money(income - dues);
  const pctOfIncome = (v) => (income > 0 ? Math.round((v / income) * 100) : 0);
  const pctOf = (v, of) => (of > 0 ? Math.round((v / of) * 100) : 0);

  // the greeting follows the clock: re-checked every minute and when the app comes back to the screen
  const [h, setH] = useState(new Date().getHours());
  useEffect(() => {
    const tick = () => setH(new Date().getHours());
    const t = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, []);
  const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';

  const rows = [
    { key: 'income', icon: spApple, label: 'Total annual income', value: peso(income), tone: 'green', pct: income > 0 ? 100 : 0, cap: 'earned' },
    { key: 'dues15', icon: spDango, label: '15th cutoff expenses', value: peso(duesBy.c15), tone: 'pink', pct: pctOf(duesBy.c15, incBy.c15), cap: 'of 15th income' },
    { key: 'dues30', icon: spDango, label: '30th cutoff expenses', value: peso(duesBy.c30), tone: 'pink', pct: pctOf(duesBy.c30, incBy.c30), cap: 'of 30th income' },
    { key: 'save', icon: spStrawberry, label: 'Savings goals accumulation', value: `${peso(sv.saved)} / ${peso(sv.target)}`, tone: 'green', pct: sv.pct, cap: 'of goal' },
    { key: 'loan', icon: spStamp, label: 'Remaining outstanding loans', value: peso(loans.unpaid), tone: 'pink', pct: loans.cost > 0 ? Math.round((loans.paid / loans.cost) * 100) : 0, cap: 'repaid' },
    { key: 'left', icon: spClover, label: 'Coins left after obligations', value: peso(left), tone: left >= 0 ? 'green' : 'pink', pct: left > 0 ? pctOfIncome(left) : 0, cap: 'of income' },
  ];

  return (
    <div className="screen">
      <section className="panel butter">
        <div className="hello">
          <Sprite src={spBunny} />
          <div className="hello-text">
            <div className="hello-lead kutitap-title">{greet}, <span className="nowrap">{USER_NAME}! ✨</span></div>
            <div className="hello-sub">Your money at a glance</div>
          </div>
        </div>
        <YearStepper value={year} onChange={setYear} />
      </section>

      <div className="grid2">
        <div className="tile card">
          <div className="tile-label">Income {year}<Sprite src={spApple} className="spr-row" /></div>
          <div className="tile-val">{peso(income)}</div>
          <div className="tile-sub">Actual income recorded</div>
        </div>
        <div className="tile card">
          <div className="tile-label">Expenses<Sprite src={spDango} className="spr-row" /></div>
          <div className="paid-unpaid">
            <div><b className="pink">15TH</b><span className="pink">{peso(duesBy.c15)}</span></div>
            <div><b className="pink">30TH</b><span className="pink">{peso(duesBy.c30)}</span></div>
          </div>
          <div className="tile-sub">Per cutoff · incl. loans &amp; savings</div>
        </div>
        <div className="tile mint">
          <div className="tile-label green">Total saved<Sprite src={spStrawberry} className="spr-row" /></div>
          <div className="tile-val green">{peso(sv.saved)}</div>
          <div className="tile-sub green">{sv.pct}% of {peso(sv.target)}</div>
        </div>
        <div className="tile butter">
          <div className="tile-label">Loans {year}<Sprite src={spStamp} className="spr-row" /></div>
          <div className="paid-unpaid">
            <div><b className="green">PAID</b><span className="green">{peso(loans.paid)}</span></div>
            <div><b className="pink">UNPAID</b><span className="pink">{peso(loans.unpaid)}</span></div>
          </div>
          <div className="tile-sub">Total cost {peso(loans.cost)}</div>
        </div>
      </div>

      <section className="panel">
        <div className="panel-title kutitap-title">Year at a glance · {year}</div>
        <div className="glance">
          {rows.map((r) => (
            <div className="glance-item" key={r.key}>
              <div className="glance-top">
                <Sprite src={r.icon} className="spr-row" />
                <div className="glance-label">{r.label}</div>
                <div className={`glance-val ${r.tone === 'green' ? 'green' : 'pink'}`}>{r.value}</div>
              </div>
              <Meter pct={r.pct} tone={r.tone} />
              <div className="glance-cap">{Math.max(0, Math.min(100, r.pct))}% {r.cap}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
