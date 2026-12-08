import { useState } from 'react';
import { Link } from 'react-router-dom';
import { convertArea, housePlan, type AreaUnit, type MarlaSize, type CostCategory } from '@plinthwise/engine';

const AREA_UNITS: { id: AreaUnit; label: string }[] = [
  { id: 'm2', label: 'Square metres (m²)' }, { id: 'sqft', label: 'Square feet (ft²)' },
  { id: 'sqyd', label: 'Square yards (yd²)' }, { id: 'marla', label: 'Marla' },
  { id: 'kanal', label: 'Kanal' }, { id: 'acre', label: 'Acre' }, { id: 'hectare', label: 'Hectare' },
];
const label = (unit: AreaUnit) => AREA_UNITS.find(item => item.id === unit)?.label || unit;
const number = (value: number, digits = 4) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value);
const money = (value: number) => new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(value);

export function AreaConverter() {
  const [amount, setAmount] = useState('1');
  const [from, setFrom] = useState<AreaUnit>('marla');
  const [to, setTo] = useState<AreaUnit>('sqft');
  const [marla, setMarla] = useState<MarlaSize>(272.25);
  const valid = amount.trim() !== '' && Number.isFinite(Number(amount)) && Number(amount) >= 0;
  const result = valid ? convertArea(Number(amount), from, to, marla) : null;
  return <section className="panel planning-tool">
    <p><Link to="/">Overview</Link> / Area converter</p>
    <h1>Area unit converter</h1>
    <p>Convert land and building area. The chosen marla size applies to marla and kanal.</p>
    <div className="planning-grid">
      <label className="field">Amount<input type="number" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <label className="field">From<select value={from} onChange={e => setFrom(e.target.value as AreaUnit)}>{AREA_UNITS.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
      <button type="button" className="button" onClick={() => { setFrom(to); setTo(from); }}>Swap units</button>
      <label className="field">To<select value={to} onChange={e => setTo(e.target.value as AreaUnit)}>{AREA_UNITS.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
    </div>
    <fieldset className="planning-choice"><legend>Marla size</legend>
      <label><input type="radio" checked={marla === 272.25} onChange={() => setMarla(272.25)} /> 272.25 sq ft (standard)</label>
      <label><input type="radio" checked={marla === 225} onChange={() => setMarla(225)} /> 225 sq ft (common in Lahore and many societies)</label>
    </fieldset>
    <p>1 kanal = 20 marla. Check the size on your plot documents before using a result.</p>
    {result ? <>
      <div className="planning-result" role="status"><span>Converted area</span><strong>{number(result.value, 6)} {label(to)}</strong></div>
      <h2>In every unit</h2>
      <div className="planning-table"><table><thead><tr><th scope="col">Unit</th><th scope="col">Area</th></tr></thead><tbody>{AREA_UNITS.map(u => <tr key={u.id}><th scope="row">{u.label}</th><td>{number(convertArea(Number(amount), from, u.id, marla).value, 6)}</td></tr>)}</tbody></table></div>
      <h2>Quick conversions</h2>
      <div className="planning-actions">{([['5', 'marla', 'sqft'], ['20', 'marla', 'kanal'], ['1', 'kanal', 'sqft'], ['1000', 'sqft', 'm2'], ['10', 'acre', 'kanal']] as const).map(([value, source, target]) => <button className="button" type="button" key={`${value}-${source}`} onClick={() => { setAmount(value); setFrom(source); setTo(target); }}>{value} {label(source)} → {label(target)}</button>)}</div>
      <details><summary>How this is calculated</summary><ul>{result.explain.map(line => <li key={line}>{line}</li>)}</ul></details>
    </> : <p role="alert">Enter a valid area of zero or more.</p>}
  </section>;
}

const CATEGORY_NAMES: Pick<CostCategory, 'id' | 'label' | 'phase'>[] = [
  { id: 'foundation', label: 'Foundations, plinth and floor base', phase: 'grey' },
  { id: 'walls', label: 'Brick or block walls', phase: 'grey' },
  { id: 'concrete', label: 'Roofs, beams and stairs', phase: 'grey' },
  { id: 'plaster', label: 'Plaster and waterproofing', phase: 'grey' },
  { id: 'tiles', label: 'Floor and wall finishes', phase: 'finishing' },
  { id: 'paint', label: 'Paint', phase: 'finishing' },
  { id: 'joinery', label: 'Doors and windows', phase: 'finishing' },
  { id: 'plumbing', label: 'Plumbing and sanitary', phase: 'finishing' },
  { id: 'electrical', label: 'Electrical work', phase: 'finishing' },
];

export function ConstructionCost() {
  const [plot, setPlot] = useState('5');
  const [plotUnit, setPlotUnit] = useState<AreaUnit>('marla');
  const [marla, setMarla] = useState<MarlaSize>(272.25);
  const [floors, setFloors] = useState('2');
  const [covered, setCovered] = useState('');
  const [type, setType] = useState<'grey' | 'complete'>('complete');
  const [mode, setMode] = useState<'with-material' | 'labour-only'>('with-material');
  const [quality, setQuality] = useState('Standard');
  const [city, setCity] = useState('');
  const [contingency, setContingency] = useState('0');
  const [overhead, setOverhead] = useState('0');
  const [rates, setRates] = useState<Record<string, { material: string; labour: string }>>({});
  const area = Number(covered);
  const valid = covered.trim() !== '' && Number.isFinite(area) && area > 0 && Number(floors) > 0 && Number(plot) > 0;
  const categories: CostCategory[] = CATEGORY_NAMES.map(c => ({ ...c, materialRate: Number(rates[c.id]?.material || 0), labourRate: Number(rates[c.id]?.labour || 0) }));
  const anyRate = categories.some(c => c.materialRate > 0 || c.labourRate > 0);
  const result = valid && anyRate ? housePlan({ coveredAreaM2: convertArea(area, 'sqft', 'm2', marla).areaM2, rateAreaUnit: 'sqft', type, mode, categories, contingencyPct: Number(contingency), overheadPct: Number(overhead) }) : null;

  function setRate(id: string, field: 'material' | 'labour', value: string) {
    setRates(previous => ({ ...previous, [id]: { material: previous[id]?.material || '', labour: previous[id]?.labour || '', [field]: value } }));
  }
  function csv() {
    if (!result) return;
    const rows = [['Category', 'Phase', 'Material', 'Labour', 'Total'], ...result.rows.map(r => [r.label, r.phase, r.material, r.labour, r.total].map(String)), ['Planning total', '', '', '', String(result.total)]];
    const data = rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'construction-cost-plan.csv'; link.click(); URL.revokeObjectURL(url);
  }

  return <section className="panel planning-tool">
    <p><Link to="/">Overview</Link> / Construction cost</p>
    <h1>Construction cost planner</h1>
    <p>Use your own local rates for a planning estimate. No price or quantity is supplied automatically.</p>
    <div className="planning-grid">
      <label className="field">City or location<input value={city} onChange={e => setCity(e.target.value)} placeholder="Optional; for your reference" /></label>
      <label className="field">Plot size<input type="number" min="0.01" step="any" value={plot} onChange={e => setPlot(e.target.value)} /></label>
      <label className="field">Plot unit<select value={plotUnit} onChange={e => setPlotUnit(e.target.value as AreaUnit)}>{AREA_UNITS.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
      <label className="field">Floors<input type="number" min="1" step="1" value={floors} onChange={e => setFloors(e.target.value)} /></label>
      <label className="field">Covered area (sq ft, all floors)<input type="number" min="0.01" step="any" value={covered} onChange={e => setCovered(e.target.value)} placeholder="Enter from your plan" required /></label>
      <label className="field">Material quality<select value={quality} onChange={e => setQuality(e.target.value)}><option>Standard</option><option>Premium</option><option>Luxury</option></select></label>
    </div>
    <fieldset className="planning-choice"><legend>Marla size</legend><label><input type="radio" checked={marla === 272.25} onChange={() => setMarla(272.25)} /> 272.25 sq ft</label><label><input type="radio" checked={marla === 225} onChange={() => setMarla(225)} /> 225 sq ft</label></fieldset>
    <fieldset className="planning-choice"><legend>Construction type</legend><label><input type="radio" checked={type === 'grey'} onChange={() => setType('grey')} /> Grey structure</label><label><input type="radio" checked={type === 'complete'} onChange={() => setType('complete')} /> Complete house</label></fieldset>
    <fieldset className="planning-choice"><legend>Construction mode</legend><label><input type="radio" checked={mode === 'with-material'} onChange={() => setMode('with-material')} /> With material</label><label><input type="radio" checked={mode === 'labour-only'} onChange={() => setMode('labour-only')} /> Labour only</label></fieldset>
    <p>Plot: {Number(plot) > 0 ? number(convertArea(Number(plot), plotUnit, 'sqft', marla).value, 2) : '—'} sq ft. Covered area is separate and must come from your design. Quality is a label for the rates you enter below.</p>
    <h2>Your rates per covered sq ft (PKR)</h2>
    <p>Enter material and labour rates for each category. Leave a category blank only if it is excluded from your estimate.</p>
    <div className="planning-rate-list">{CATEGORY_NAMES.filter(c => type === 'complete' || c.phase === 'grey').map(c => <div className="planning-rate-row" key={c.id}><strong>{c.label}</strong><label className="field">Material rate<input type="number" min="0" step="any" value={rates[c.id]?.material || ''} onChange={e => setRate(c.id, 'material', e.target.value)} /></label><label className="field">Labour rate<input type="number" min="0" step="any" value={rates[c.id]?.labour || ''} onChange={e => setRate(c.id, 'labour', e.target.value)} /></label></div>)}</div>
    <div className="planning-grid"><label className="field">Contingency (%)<input type="number" min="0" max="100" value={contingency} onChange={e => setContingency(e.target.value)} /></label><label className="field">Profit and overheads on materials (%)<input type="number" min="0" max="100" value={overhead} onChange={e => setOverhead(e.target.value)} /></label></div>
    {result ? <div className="planning-results" aria-live="polite"><h2>Planning estimate {city ? `for ${city}` : ''}</h2><p>{type === 'grey' ? 'Grey structure' : 'Complete house'} · {mode === 'labour-only' ? 'Labour only' : 'With material'} · {quality} · {floors} floors · {number(area, 2)} sq ft covered</p>
      <div className="planning-result"><span>Estimated cost</span><strong>PKR {money(result.total)}</strong></div>
      <dl className="planning-summary"><div><dt>Grey structure</dt><dd>PKR {money(result.grey)}</dd></div>{type === 'complete' && <div><dt>Finishing</dt><dd>PKR {money(result.finishing)}</dd></div>}<div><dt>Materials</dt><dd>PKR {money(result.material)}</dd></div><div><dt>Labour</dt><dd>PKR {money(result.labour)}</dd></div><div><dt>Cost per covered sq ft</dt><dd>PKR {money(result.perRateUnit)}</dd></div><div><dt>Contingency</dt><dd>PKR {money(result.contingency)}</dd></div><div><dt>Profit and overheads</dt><dd>PKR {money(result.overhead)}</dd></div></dl>
      <h3>Detailed breakdown</h3><div className="planning-table"><table><thead><tr><th scope="col">Category</th><th scope="col">Materials</th><th scope="col">Labour</th><th scope="col">Total</th></tr></thead><tbody>{result.rows.map(row => <tr key={row.id}><th scope="row">{row.label}</th><td>{money(row.material)}</td><td>{money(row.labour)}</td><td>{money(row.total)}</td></tr>)}</tbody></table></div>
      <div className="planning-actions"><button type="button" className="button" onClick={() => window.print()}>Print / save PDF</button><button type="button" className="button" onClick={csv}>Download CSV</button></div>
      <details><summary>How this estimate is calculated</summary><ul>{result.explain.map(line => <li key={line}>{line}</li>)}</ul></details>
      <p>This is a planning estimate from your rates, not a contractor quotation. Land, approvals, design fees, boundary wall, utilities and items without entered rates are excluded. Confirm quantities and rates against drawings and local suppliers.</p>
    </div> : <p role="status">Enter your covered area and at least one rate to see an estimate.</p>}
  </section>;
}
