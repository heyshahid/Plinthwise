import { useState } from 'react';
import { regions, getRegion } from '@plinthwise/regions';

type Settings = { country: string; units: 'metric' | 'imperial'; currency: string; taxPercent: number; template: string };
const key = 'plinthwise.region';
function load(): Settings | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved && getRegion(saved.country)) return saved;
  } catch { /* Keep the form available when storage is disabled. */ }
  return null;
}
export function RegionSetup() {
  const [saved, setSaved] = useState(load);
  const [country, setCountry] = useState(saved?.country || '');
  const [units, setUnits] = useState<Settings['units']>(saved?.units || 'metric');
  const [currency, setCurrency] = useState(saved?.currency || '');
  const [taxPercent, setTaxPercent] = useState(saved?.taxPercent ?? 0);
  const [template, setTemplate] = useState(saved?.template || '');
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState('');
  const [taxError, setTaxError] = useState('');
  const region = getRegion(country);
  function selectCountry(code: string) {
    const selected = getRegion(code);
    setCountry(code);
    if (selected) {
      setUnits(selected.units);
      setCurrency(selected.currency);
      setTaxPercent(selected.suggestedTax);
      setTemplate(selected.templates[0] || '');
    }
  }
  function save() {
    if (!region) return;
    if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
      setTaxError('Enter a tax rate between 0 and 100%.');
      setStep(1);
      return;
    }
    const value = { country, units, currency, taxPercent, template };
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setSaved(value);
      setMessage('Region preferences saved on this device.');
      requestAnimationFrame(() => document.getElementById('save-status')?.focus());
    } catch { setMessage('Storage is unavailable on this device.'); }
  }
  return <section className="panel setup">
    <h1>Set up your region</h1>
    <p>Choose your local defaults. Check tax and enter your own rates before making an estimate.</p>
    <div className="step-label">Step {step + 1} of 3</div>
    {step === 0 && <div className="field"><label htmlFor="country">Country</label><select id="country" value={country} onChange={event => selectCountry(event.target.value)}><option value="">Choose a country</option>{regions.map(item => <option key={item.code} value={item.code}>{item.country}</option>)}</select></div>}
    {step === 1 && region && <div className="form-grid">
      <div className="field"><label htmlFor="units">Measurement units</label><select id="units" value={units} onChange={event => setUnits(event.target.value as Settings['units'])}><option value="metric">Metric</option><option value="imperial">US customary</option></select></div>
      <div className="field"><label htmlFor="currency">Currency</label><input id="currency" value={currency} onChange={event => setCurrency(event.target.value.toUpperCase())} maxLength={3} pattern="[A-Z]{3}" /></div>
      <div className="field"><label htmlFor="tax">Tax rate (%)</label><input id="tax" type="number" min="0" max="100" step="0.01" value={taxPercent} onChange={event => { setTaxPercent(Number(event.target.value)); setTaxError(''); }} /><small>{region.taxLabel}. Check before use.</small>{taxError && <small role="alert" className="error">{taxError}</small>}</div>
      <div className="field"><label htmlFor="template">Project template</label><select id="template" value={template} onChange={event => setTemplate(event.target.value)}>{region.templates.map(item => <option key={item}>{item}</option>)}</select></div>
    </div>}
    {step === 2 && region && <div className="summary"><h2>Review your setup</h2><dl><div><dt>Country</dt><dd>{region.country}</dd></div><div><dt>Units</dt><dd>{units === 'metric' ? 'Metric' : 'US customary'}</dd></div><div><dt>Currency</dt><dd>{currency}</dd></div><div><dt>Tax</dt><dd>{taxPercent}%</dd></div><div><dt>Construction</dt><dd>{region.construction}</dd></div><div><dt>Template</dt><dd>{template}</dd></div><div><dt>Rates</dt><dd>{region.rateStatus}</dd></div></dl></div>}
    <div className="setup-actions">{step > 0 && <button className="button" onClick={() => setStep(step - 1)}>Back</button>}{step < 2 ? <button className="button primary" disabled={!region} onClick={() => setStep(step + 1)}>Continue</button> : <button className="button primary" disabled={!currency.match(/^[A-Z]{3}$/)} onClick={save}>Save region</button>}</div>
    {message && <p id="save-status" tabIndex={-1} role="status">{message}</p>}{saved && <p className="saved-note">Saved region: {getRegion(saved.country)?.country}</p>}
  </section>;
}
