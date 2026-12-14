import { useState } from 'react';
import { DEFAULT_COVERAGE_M2_PER_L, L_PER_US_GAL, M2_PER_SQFT, paint } from '@plinthwise/engine';
import { formatNumber } from './display';
import { AddToProject } from './ProjectPicker';
import { num, useWorkspace } from './workspace';

/** Quick paint and primer quantities for any wall or ceiling area, outside a project. */
export function Paint() {
  const { u, money, currency } = useWorkspace();
  const imp = u.imperial;
  const covUnit = imp ? 'sq ft per gal' : 'm² per litre';
  const defaultCov = imp ? DEFAULT_COVERAGE_M2_PER_L * L_PER_US_GAL / M2_PER_SQFT : DEFAULT_COVERAGE_M2_PER_L;
  const [area, setArea] = useState('');
  const [coats, setCoats] = useState('2');
  const [primer, setPrimer] = useState('1');
  const [cov, setCov] = useState(formatNumber(defaultCov, imp ? 0 : 2));
  const [waste, setWaste] = useState('5');
  const [price, setPrice] = useState('');
  const [why, setWhy] = useState(false);

  const areaM2 = u.toM2(num(area));
  const covM2L = imp ? num(cov) * M2_PER_SQFT / L_PER_US_GAL : num(cov);
  const r = paint({ areaM2, finishCoats: num(coats), primerCoats: num(primer), coverageM2PerL: covM2L || undefined, wastePct: num(waste) });
  const vol = (l: number) => imp ? l / L_PER_US_GAL : l;
  const volLabel = imp ? 'gal' : 'L';
  const cost = num(price) > 0 ? vol(r.totalL) * num(price) : 0;
  const ready = areaM2 > 0;

  return <div className="calc-page">
    <header className="calc-head">
      <h1>Paint calculator</h1>
      <p>Paint and primer for any wall or ceiling area, with the cans to buy.</p>
    </header>
    <div className="calc-grid">
      <form className="calc-card" onSubmit={e => e.preventDefault()}>
        <div className="calc-fields">
          <label className="field wide">Area to paint <span className="unit-in"><input inputMode="decimal" value={area} onChange={e => setArea(e.target.value)} placeholder="e.g. 1200" autoFocus /><em>{u.areaLabel}</em></span></label>
          <label className="field">Finish coats
            <select value={coats} onChange={e => setCoats(e.target.value)}>{[1, 2, 3, 4].map(c => <option key={c} value={c}>{c} {c === 1 ? 'coat' : 'coats'}</option>)}</select>
          </label>
          <label className="field">Primer
            <select value={primer} onChange={e => setPrimer(e.target.value)}><option value="0">None (repaint)</option><option value="1">1 coat (new plaster)</option><option value="2">2 coats</option></select>
          </label>
          <label className="field">Spread rate <span className="unit-in"><input inputMode="decimal" value={cov} onChange={e => setCov(e.target.value)} /><em>{covUnit}</em></span><small>From the paint tin. Default is a common figure.</small></label>
          <label className="field">Waste <span className="unit-in"><input inputMode="decimal" value={waste} onChange={e => setWaste(e.target.value)} /><em>%</em></span></label>
          <label className="field wide"><span>Your price <span className="optional">(optional)</span></span> <span className="unit-in"><input inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} placeholder="Your supplier's price" /><em>{currency} per {volLabel}</em></span></label>
        </div>
      </form>

      <aside className="result-card" aria-live="polite">
        <span className="result-kicker">Paint to buy</span>
        <div className="result-big">{ready ? formatNumber(vol(r.totalL), 1) : '—'}<small>{volLabel}</small></div>
        <dl className="result-rows">
          <div><dt>Finish paint</dt><dd>{ready ? `${formatNumber(vol(r.finishL), 1)} ${volLabel}` : '—'}</dd></div>
          <div><dt>Primer</dt><dd>{ready ? `${formatNumber(vol(r.primerL), 1)} ${volLabel}` : '—'}</dd></div>
          {imp && <div><dt>Finish packaging</dt><dd>{ready ? `${r.us.fiveGalBuckets} × 5-gal + ${r.us.oneGalCans} × 1-gal` : '—'}</dd></div>}
          {cost > 0 && <div className="total"><dt>Cost at your price</dt><dd>{money(cost)}</dd></div>}
        </dl>
        {ready && <button type="button" className="why-link" aria-expanded={why} onClick={() => setWhy(!why)}>{why ? 'Hide working' : 'How is this worked out?'}</button>}
        {why && ready && <ul className="explain-list">{r.explain.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        <div className="result-actions">
          <AddToProject disabled={!ready} make={() => [{ kind: 'paint', label: 'Paint', lengthM: areaM2, widthM: 1, thicknessM: 0, coats: num(coats) || 2, wastePct: num(waste), rate: 0 }]} />
        </div>
      </aside>
    </div>
  </div>;
}
