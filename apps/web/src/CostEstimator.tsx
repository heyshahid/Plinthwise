import { useState } from 'react';
import { feasibility } from '@plinthwise/engine';
import { formatNumber } from './display';
import { AddToProject } from './ProjectPicker';
import { loadList, num, saveList, useWorkspace } from './workspace';

type Share = { name: string; percent: string };
const SPLIT_KEY = 'plinthwise.costsplit.v1';
const STARTER: Share[] = [
  { name: 'Foundation and substructure', percent: '15' },
  { name: 'Structure and walls', percent: '28' },
  { name: 'Electrical and plumbing', percent: '22' },
  { name: 'Finishes', percent: '25' },
  { name: 'Site costs and supervision', percent: '10' },
];

/** Rough building cost from area × the builder's own rate, before any drawings exist. */
export function CostEstimator() {
  const { u, money, currency } = useWorkspace();
  const [area, setArea] = useState('');
  const [rate, setRate] = useState('');
  const [reserve, setReserve] = useState('10');
  const [shares, setShares] = useState<Share[]>(() => { const s = loadList<Share>(SPLIT_KEY); return s.length ? s : STARTER; });
  const [why, setWhy] = useState(false);

  function setShare(i: number, patch: Partial<Share>) { const next = shares.map((s, j) => j === i ? { ...s, ...patch } : s); setShares(next); saveList(SPLIT_KEY, next); }
  function addShare() { const next = [...shares, { name: 'New part', percent: '0' }]; setShares(next); saveList(SPLIT_KEY, next); }
  function removeShare(i: number) { const next = shares.filter((_, j) => j !== i); setShares(next); saveList(SPLIT_KEY, next); }

  const areaM2 = u.toM2(num(area));
  const perM2 = areaM2 > 0 ? num(rate) * num(area) / areaM2 : 0; // rate is typed per display unit
  const r = feasibility({ areaM2, ratePerM2: perM2, contingencyPct: num(reserve), shares: shares.map(s => ({ name: s.name, percent: num(s.percent) })) });
  const ready = r.base > 0;
  const max = Math.max(1, ...r.trades.map(t => t.amount));

  return <div className="calc-page">
    <header className="calc-head">
      <h1>Cost estimator</h1>
      <p>A quick budget from floor area and <strong>your own</strong> rate, before you have drawings. Plinthwise never guesses the rate.</p>
    </header>
    <div className="calc-grid">
      <form className="calc-card" onSubmit={e => e.preventDefault()}>
        <div className="calc-fields">
          <label className="field">Covered area <span className="unit-in"><input inputMode="decimal" value={area} onChange={e => setArea(e.target.value)} placeholder="e.g. 2000" autoFocus /><em>{u.areaLabel}</em></span></label>
          <label className="field">Your rate <span className="unit-in"><input inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} placeholder="All-in rate you charge" /><em>{currency} / {u.areaLabel}</em></span><small>From your recent jobs.</small></label>
          <label className="field">Reserve for surprises <span className="unit-in"><input inputMode="decimal" value={reserve} onChange={e => setReserve(e.target.value)} /><em>%</em></span></label>
        </div>
        <div className="split-head"><h2>How the money splits</h2><small>A common split to start from. Change it to match your jobs; it is saved on this device.</small></div>
        <ul className="split-list">
          {shares.map((s, i) => <li key={i}>
            <input aria-label="Part of the job" value={s.name} onChange={e => setShare(i, { name: e.target.value })} />
            <span className="unit-in pct"><input aria-label={`${s.name} percent`} inputMode="decimal" value={s.percent} onChange={e => setShare(i, { percent: e.target.value })} /><em>%</em></span>
            <button type="button" className="icon-x" aria-label={`Remove ${s.name}`} onClick={() => removeShare(i)}>×</button>
          </li>)}
        </ul>
        <div className="split-foot">
          <button type="button" className="text-button" onClick={addShare}>+ Add a part</button>
          <span className={Math.abs(r.sharesTyped - 100) > 0.01 ? 'split-sum warn' : 'split-sum'}>Adds to {formatNumber(r.sharesTyped, 1)}%</span>
        </div>
      </form>

      <aside className="result-card" aria-live="polite">
        <span className="result-kicker">Rough budget</span>
        <div className="result-big money">{ready ? money(r.total) : '—'}</div>
        <p className="result-sub">{ready ? `${money(r.base)} + ${money(r.contingency)} reserve` : 'Type the area and your rate.'}</p>
        {ready && <ul className="bars">{r.trades.map(t => <li key={t.name}>
          <div><span>{t.name}</span><strong>{money(t.amount)}</strong></div>
          <span className="bar"><span style={{ width: `${(t.amount / max) * 100}%` }} /></span>
        </li>)}</ul>}
        {ready && <button type="button" className="why-link" aria-expanded={why} onClick={() => setWhy(!why)}>{why ? 'Hide working' : 'How is this worked out?'}</button>}
        {why && ready && <ul className="explain-list">{r.explain.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        <div className="result-actions">
          <AddToProject disabled={!ready} label="Add as budget lines" make={() => [
            ...r.trades.map(t => ({ kind: 'custom' as const, label: t.name, lengthM: 0, widthM: 0, thicknessM: 0, wastePct: 0, rate: Math.round(t.amount * 100) / 100, params: { qty: 1, unitLabel: 'lump sum', section: 'Budget' } })),
            ...(r.contingency > 0 ? [{ kind: 'custom' as const, label: 'Reserve for surprises', lengthM: 0, widthM: 0, thicknessM: 0, wastePct: 0, rate: Math.round(r.contingency * 100) / 100, params: { qty: 1, unitLabel: 'lump sum', section: 'Budget' } }] : []),
          ]} />
          <p className="calc-hint">Amounts are in {currency}. Add them to a project that uses the same currency.</p>
        </div>
      </aside>
    </div>
  </div>;
}
