import { useState } from 'react';
import { Link } from 'react-router-dom';
import { convertArea, housePlan, type AreaUnit, type MarlaSize, type CostCategory } from '@plinthwise/engine';
import { getLandAreaUnits, getRegion, regions } from '@plinthwise/regions';

const AREA_UNITS: { id: AreaUnit; label: string }[] = [
  { id: 'm2', label: 'Square metres (m²)' }, { id: 'sqft', label: 'Square feet (ft²)' },
  { id: 'sqyd', label: 'Square yards (yd²)' }, { id: 'marla', label: 'Marla' },
  { id: 'kanal', label: 'Kanal' }, { id: 'acre', label: 'Acre' }, { id: 'hectare', label: 'Hectare' },
];
const label = (unit: AreaUnit) => AREA_UNITS.find(item => item.id === unit)?.label || unit;
const number = (value: number, digits = 4) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value);
function savedCountry() {
  try {
    const code = JSON.parse(localStorage.getItem('plinthwise.region') || 'null')?.country;
    if (getRegion(code)) return code as string;
  } catch { /* Region setup may not be available yet. */ }
  return 'US';
}
function savedPreferences() {
  try { return JSON.parse(localStorage.getItem('plinthwise.region') || 'null') as { country?: string; currency?: string; moneyFormat?: string } | null; }
  catch { return null; }
}
function currency(value: number, code: string, format: string) {
  const locale = format === 'lakh-crore' ? 'en-IN' : 'en-US';
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(value); }
  catch { return `${code} ${number(value, 0)}`; }
}
const localUnits = (code: string) => AREA_UNITS.filter(item => getLandAreaUnits(code).includes(item.id));

export function AreaConverter() {
  const [country, setCountry] = useState(savedCountry);
  const choices = localUnits(country);
  const [amount, setAmount] = useState('1');
  const [from, setFrom] = useState<AreaUnit>(() => getRegion(savedCountry())?.areaUnit || 'sqft');
  const [to, setTo] = useState<AreaUnit>(() => getRegion(savedCountry())?.areaUnit === 'sqft' ? 'm2' : 'sqft');
  const [marla, setMarla] = useState<MarlaSize>(272.25);
  const valid = amount.trim() !== '' && Number.isFinite(Number(amount)) && Number(amount) >= 0;
  const result = valid ? convertArea(Number(amount), from, to, marla) : null;
  return <section className="panel planning-tool">
    <p><Link to="/">Overview</Link> / Area converter</p>
    <h1>Area unit converter</h1>
    <p>Convert land and building area using units relevant to your region.</p>
    <div className="planning-grid">
      <label className="field">Country or region<select value={country} onChange={e => { const code = e.target.value; const next = getRegion(code)!; setCountry(code); setFrom(next.areaUnit); setTo(next.areaUnit === 'sqft' ? 'm2' : 'sqft'); }}>{regions.map(item => <option key={item.code} value={item.code}>{item.country}</option>)}</select></label>
      <label className="field">Amount<input type="number" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <label className="field">From<select value={from} onChange={e => setFrom(e.target.value as AreaUnit)}>{choices.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
      <button type="button" className="button" onClick={() => { setFrom(to); setTo(from); }}>Swap units</button>
      <label className="field">To<select value={to} onChange={e => setTo(e.target.value as AreaUnit)}>{choices.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
    </div>
    {(country === 'PK' || country === 'IN') && <fieldset className="planning-choice"><legend>Marla size</legend>
      <label><input type="radio" checked={marla === 272.25} onChange={() => setMarla(272.25)} /> 272.25 sq ft (standard)</label>
      <label><input type="radio" checked={marla === 225} onChange={() => setMarla(225)} /> 225 sq ft (common in Lahore and many societies)</label>
    </fieldset>}
    {(country === 'PK' || country === 'IN') && <p>1 kanal = 20 marla. Check the size on your plot documents before using a result.</p>}
    {result ? <>
      <div className="planning-result" role="status"><span>Converted area</span><strong>{number(result.value, 6)} {label(to)}</strong></div>
      <h2>In every unit</h2>
      <div className="planning-table"><table><thead><tr><th scope="col">Unit</th><th scope="col">Area</th></tr></thead><tbody>{choices.map(u => <tr key={u.id}><th scope="row">{u.label}</th><td>{number(convertArea(Number(amount), from, u.id, marla).value, 6)}</td></tr>)}</tbody></table></div>
      <h2>Quick conversions</h2>
      <div className="planning-actions">{([['5', 'marla', 'sqft'], ['20', 'marla', 'kanal'], ['1', 'kanal', 'sqft'], ['1000', 'sqft', 'm2'], ['10', 'acre', 'kanal'], ['1', 'acre', 'hectare'], ['100', 'm2', 'sqft']] as const).filter(([, source, target]) => getLandAreaUnits(country).includes(source) && getLandAreaUnits(country).includes(target)).map(([value, source, target]) => <button className="button" type="button" key={`${value}-${source}`} onClick={() => { setAmount(value); setFrom(source); setTo(target); }}>{value} {label(source)} → {label(target)}</button>)}</div>
      <details><summary>How this is calculated</summary><ul>{result.explain.map(line => <li key={line}>{line}</li>)}</ul></details>
    </> : <p role="alert">Enter a valid area of zero or more.</p>}
  </section>;
}

const CATEGORY_NAMES: Pick<CostCategory, 'id' | 'label' | 'phase'>[] = [
  { id: 'foundation', label: 'Foundations and floor base', phase: 'grey' },
  { id: 'walls', label: 'Walls and framing', phase: 'grey' },
  { id: 'concrete', label: 'Roofs, structure and stairs', phase: 'grey' },
  { id: 'plaster', label: 'Plaster and waterproofing', phase: 'grey' },
  { id: 'tiles', label: 'Floor and wall finishes', phase: 'finishing' },
  { id: 'paint', label: 'Paint', phase: 'finishing' },
  { id: 'joinery', label: 'Doors and windows', phase: 'finishing' },
  { id: 'plumbing', label: 'Plumbing and sanitary', phase: 'finishing' },
  { id: 'electrical', label: 'Electrical work', phase: 'finishing' },
];

export function ConstructionCost() {
  const [country, setCountry] = useState(savedCountry);
  const region = getRegion(country) || regions[0]!;
  const preferences = savedPreferences();
  const currencyCode = preferences?.country === country && preferences.currency ? preferences.currency : region.currency;
  const moneyFormat = preferences?.country === country && preferences.moneyFormat ? preferences.moneyFormat : region.moneyFormat;
  const [plot, setPlot] = useState('');
  const [plotUnit, setPlotUnit] = useState<AreaUnit>(() => getRegion(savedCountry())?.areaUnit || 'sqft');
  const [coveredUnit, setCoveredUnit] = useState<'m2' | 'sqft'>(() => getRegion(savedCountry())?.areaUnit === 'm2' ? 'm2' : 'sqft');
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
  const [rateNotice, setRateNotice] = useState('');
  const area = Number(covered);
  const valid = covered.trim() !== '' && Number.isFinite(area) && area > 0 && Number(floors) > 0 && Number(plot) > 0;
  const categories: CostCategory[] = CATEGORY_NAMES.map(c => ({ ...c, materialRate: Number(rates[c.id]?.material || 0), labourRate: Number(rates[c.id]?.labour || 0) }));
  const anyRate = categories.some(c => c.materialRate > 0 || c.labourRate > 0);
  const result = valid && anyRate ? housePlan({ coveredAreaM2: convertArea(area, coveredUnit, 'm2', marla).areaM2, rateAreaUnit: coveredUnit, type, mode, categories, contingencyPct: Number(contingency), overheadPct: Number(overhead) }) : null;
  const cost = (value: number) => currency(value, currencyCode, moneyFormat);

  function selectCountry(code: string) {
    const next = getRegion(code);
    if (!next || code === country) return;
    setCountry(code);
    setPlotUnit(next.areaUnit);
    setCoveredUnit(next.areaUnit === 'm2' ? 'm2' : 'sqft');
    setPlot('');
    setCovered('');
    setCity('');
    setRates({}); // Rates are in the old currency and area unit; never reuse them silently.
    setRateNotice('Area and rates were cleared because the country and currency changed. Enter local details for this region.');
  }

  function selectCoveredUnit(unit: 'm2' | 'sqft') {
    if (unit === coveredUnit) return;
    setCoveredUnit(unit);
    setCovered('');
    setRates({}); // A rate per m² cannot be treated as a rate per sq ft.
    setRateNotice('Covered area and rates were cleared because the area unit changed.');
  }

  function setRate(id: string, field: 'material' | 'labour', value: string) {
    setRates(previous => ({ ...previous, [id]: { material: previous[id]?.material || '', labour: previous[id]?.labour || '', [field]: value } }));
  }
  function csv() {
    if (!result) return;
    const rows = [['Country', region.country, 'Currency', currencyCode, 'Rate unit', coveredUnit], ['Category', 'Phase', 'Material', 'Labour', 'Total'], ...result.rows.map(r => [r.label, r.phase, r.material, r.labour, r.total].map(String)), ['Planning total', '', '', '', String(result.total)]];
    const data = rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'construction-cost-plan.csv'; link.click(); URL.revokeObjectURL(url);
  }

  return <section className="panel planning-tool">
    <p><Link to="/">Overview</Link> / Construction cost</p>
    <h1>Construction cost planner</h1>
    <p>Use your own local rates for a planning estimate. No price or quantity is supplied automatically. Regional construction: {region.construction}.</p>
    <div className="planning-grid">
      <label className="field">Country or region<select value={country} onChange={e => selectCountry(e.target.value)}>{regions.map(item => <option key={item.code} value={item.code}>{item.country}</option>)}</select></label>
      <label className="field">City or location<input value={city} onChange={e => setCity(e.target.value)} placeholder="Optional; for your reference" /></label>
      <label className="field">Plot size<input type="number" min="0.01" step="any" value={plot} onChange={e => setPlot(e.target.value)} /></label>
      <label className="field">Plot unit<select value={plotUnit} onChange={e => { setPlotUnit(e.target.value as AreaUnit); setPlot(''); }}>{localUnits(country).map(u => <option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
      <label className="field">Floors<input type="number" min="1" step="1" value={floors} onChange={e => setFloors(e.target.value)} /></label>
      <label className="field">Covered area ({coveredUnit === 'sqft' ? 'sq ft' : 'm²'}, all floors)<input type="number" min="0.01" step="any" value={covered} onChange={e => setCovered(e.target.value)} placeholder="Enter from your plan" required /></label>
      <label className="field">Covered area and rate unit<select value={coveredUnit} onChange={e => selectCoveredUnit(e.target.value as 'm2' | 'sqft')}><option value="m2">Square metres (m²)</option><option value="sqft">Square feet (ft²)</option></select></label>
      <label className="field">Material quality<select value={quality} onChange={e => setQuality(e.target.value)}><option>Standard</option><option>Premium</option><option>Luxury</option></select></label>
    </div>
    {(country === 'PK' || country === 'IN') && <fieldset className="planning-choice"><legend>Marla size</legend><label><input type="radio" checked={marla === 272.25} onChange={() => setMarla(272.25)} /> 272.25 sq ft</label><label><input type="radio" checked={marla === 225} onChange={() => setMarla(225)} /> 225 sq ft</label></fieldset>}
    <fieldset className="planning-choice"><legend>Construction type</legend><label><input type="radio" checked={type === 'grey'} onChange={() => setType('grey')} /> Grey structure</label><label><input type="radio" checked={type === 'complete'} onChange={() => setType('complete')} /> Complete house</label></fieldset>
    <fieldset className="planning-choice"><legend>Construction mode</legend><label><input type="radio" checked={mode === 'with-material'} onChange={() => setMode('with-material')} /> With material</label><label><input type="radio" checked={mode === 'labour-only'} onChange={() => setMode('labour-only')} /> Labour only</label></fieldset>
    <p>Plot: {Number(plot) > 0 ? number(convertArea(Number(plot), plotUnit, coveredUnit, marla).value, 2) : '—'} {coveredUnit === 'sqft' ? 'sq ft' : 'm²'}. Covered area is separate and must come from your design. Quality is a label for the rates you enter below.</p>
    <h2>Your rates per covered {coveredUnit === 'sqft' ? 'sq ft' : 'm²'} ({currencyCode})</h2>
    {rateNotice && <p role="status">{rateNotice}</p>}
    <p>Enter material and labour rates for each category. Leave a category blank only if it is excluded from your estimate.</p>
    <div className="planning-rate-list">{CATEGORY_NAMES.filter(c => type === 'complete' || c.phase === 'grey').map(c => <div className="planning-rate-row" key={c.id}><strong>{c.label}</strong><label className="field">Material rate<input type="number" min="0" step="any" value={rates[c.id]?.material || ''} onChange={e => setRate(c.id, 'material', e.target.value)} /></label><label className="field">Labour rate<input type="number" min="0" step="any" value={rates[c.id]?.labour || ''} onChange={e => setRate(c.id, 'labour', e.target.value)} /></label></div>)}</div>
    <div className="planning-grid"><label className="field">Contingency (%)<input type="number" min="0" max="100" value={contingency} onChange={e => setContingency(e.target.value)} /></label><label className="field">Profit and overheads on materials (%)<input type="number" min="0" max="100" value={overhead} onChange={e => setOverhead(e.target.value)} /></label></div>
    {result ? <div className="planning-results" aria-live="polite"><h2>Planning estimate {city ? `for ${city}` : ''}</h2><p>{region.country} · {type === 'grey' ? 'Grey structure' : 'Complete house'} · {mode === 'labour-only' ? 'Labour only' : 'With material'} · {quality} · {floors} floors · {number(area, 2)} {coveredUnit === 'sqft' ? 'sq ft' : 'm²'} covered</p>
      <div className="planning-result"><span>Estimated cost</span><strong>{cost(result.total)}</strong></div>
      <dl className="planning-summary"><div><dt>Grey structure</dt><dd>{cost(result.grey)}</dd></div>{type === 'complete' && <div><dt>Finishing</dt><dd>{cost(result.finishing)}</dd></div>}<div><dt>Materials</dt><dd>{cost(result.material)}</dd></div><div><dt>Labour</dt><dd>{cost(result.labour)}</dd></div><div><dt>Cost per covered {coveredUnit === 'sqft' ? 'sq ft' : 'm²'}</dt><dd>{cost(result.perRateUnit)}</dd></div><div><dt>Contingency</dt><dd>{cost(result.contingency)}</dd></div><div><dt>Profit and overheads</dt><dd>{cost(result.overhead)}</dd></div></dl>
      <h3>Detailed breakdown</h3><div className="planning-table"><table><thead><tr><th scope="col">Category</th><th scope="col">Materials</th><th scope="col">Labour</th><th scope="col">Total</th></tr></thead><tbody>{result.rows.map(row => <tr key={row.id}><th scope="row">{row.label}</th><td>{cost(row.material)}</td><td>{cost(row.labour)}</td><td>{cost(row.total)}</td></tr>)}</tbody></table></div>
      <div className="planning-actions"><button type="button" className="button" onClick={() => window.print()}>Print / save PDF</button><button type="button" className="button" onClick={csv}>Download CSV</button></div>
      <details><summary>How this estimate is calculated</summary><ul>{result.explain.map(line => <li key={line}>{line}</li>)}</ul></details>
      <p>This is a planning estimate from your rates, not a contractor quotation. Land, approvals, design fees, boundary wall, utilities and items without entered rates are excluded. Confirm quantities and rates against drawings and local suppliers.</p>
    </div> : <p role="status">Enter your covered area and at least one rate to see an estimate.</p>}
  </section>;
}
