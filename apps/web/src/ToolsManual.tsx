import { useEffect, useState } from 'react';
import {
  M2_PER_SQFT, M3_PER_CFT, M3_PER_YD3, KG_PER_LB, L_PER_US_GAL,
} from '@plinthwise/engine';
import { formatNumber } from './display';

type ToolTab = 'converter' | 'suppliers' | 'manual' | 'app';

type Supplier = {
  id: string;
  name: string;
  trade: string;
  phone: string;
  terms: string;
};

const SUPPLIERS_KEY = 'plinthwise.suppliers.v3';

const CONVERSIONS: Record<string, { label: string; toBase: (v: number) => number; fromBase: (v: number) => number; group: string }> = {
  cft: { label: 'Cubic Feet (CFT)', group: 'Volume', toBase: v => v * M3_PER_CFT, fromBase: v => v / M3_PER_CFT },
  m3: { label: 'Cubic Metres (m³)', group: 'Volume', toBase: v => v, fromBase: v => v },
  yd3: { label: 'Cubic Yards (yd³)', group: 'Volume', toBase: v => v * M3_PER_YD3, fromBase: v => v / M3_PER_YD3 },
  sqft: { label: 'Square Feet (sq ft)', group: 'Area', toBase: v => v * M2_PER_SQFT, fromBase: v => v / M2_PER_SQFT },
  m2: { label: 'Square Metres (m²)', group: 'Area', toBase: v => v, fromBase: v => v },
  marla225: { label: 'Marla (225 sq ft)', group: 'Area', toBase: v => v * 225 * M2_PER_SQFT, fromBase: v => v / (225 * M2_PER_SQFT) },
  marla272: { label: 'Marla (272.25 sq ft)', group: 'Area', toBase: v => v * 272.25 * M2_PER_SQFT, fromBase: v => v / (272.25 * M2_PER_SQFT) },
  kg: { label: 'Kilograms (kg)', group: 'Weight', toBase: v => v, fromBase: v => v },
  ton: { label: 'Metric Tons (t)', group: 'Weight', toBase: v => v * 1000, fromBase: v => v / 1000 },
  lb: { label: 'Pounds (lb)', group: 'Weight', toBase: v => v * KG_PER_LB, fromBase: v => v / KG_PER_LB },
  l: { label: 'Litres (L)', group: 'Liquid', toBase: v => v, fromBase: v => v },
  gal: { label: 'US Gallons (gal)', group: 'Liquid', toBase: v => v * L_PER_US_GAL, fromBase: v => v / L_PER_US_GAL },
};

export function ToolsManual() {
  const [tab, setTab] = useState<ToolTab>('converter');
  const [qty, setQty] = useState('100');
  const [fromUnit, setFromUnit] = useState('cft');
  const [toUnit, setToUnit] = useState('m3');

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [sName, setSName] = useState('');
  const [sTrade, setSTrade] = useState('Ready-Mix Concrete');
  const [sPhone, setSPhone] = useState('');
  const [sTerms, setSTerms] = useState('Cash on Delivery');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SUPPLIERS_KEY);
      if (raw) setSuppliers(JSON.parse(raw));
    } catch { /* ignore */ }
  }, []);

  function saveSuppliers(next: Supplier[]) {
    setSuppliers(next);
    try { localStorage.setItem(SUPPLIERS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }

  function addSupplier(e: React.FormEvent) {
    e.preventDefault();
    if (!sName.trim()) return;
    saveSuppliers([{ id: crypto.randomUUID(), name: sName.trim(), trade: sTrade, phone: sPhone.trim(), terms: sTerms.trim() }, ...suppliers]);
    setSName(''); setSPhone('');
  }

  function exportSuppliersCsv() {
    const rows = [['Supplier Name', 'Trade', 'Phone', 'Delivery / Payment Terms'], ...suppliers.map(s => [s.name, s.trade, s.phone, s.terms])];
    const csv = rows.map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plinthwise_local_suppliers.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const fromDef = CONVERSIONS[fromUnit]!;
  const matchingUnits = Object.entries(CONVERSIONS).filter(([, def]) => def.group === fromDef.group);
  const effectiveToKey = CONVERSIONS[toUnit]?.group === fromDef.group ? toUnit : matchingUnits[0]![0];
  const toDef = CONVERSIONS[effectiveToKey]!;
  const numQty = Number(qty) || 0;
  const converted = toDef.fromBase(fromDef.toBase(numQty));

  return (
    <section className="panel tools-manual-page" aria-labelledby="tools-title">
      <h1 id="tools-title">Field Tools & Technical Manual</h1>
      <p>On-site unit converter, verified local suppliers directory, civil engineering formula derivations, and device install guide.</p>

      <div className="whole-house-floors" style={{ margin: '20px 0 24px' }} role="tablist">
        {(
          [
            ['converter', 'Unit Converter'],
            ['suppliers', 'Local Suppliers'],
            ['manual', 'Formulas & Manual'],
            ['app', 'Install App (PWA)'],
          ] as [ToolTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`button btn-sm ${tab === id ? 'primary' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'converter' && (
        <div className="whole-house-card">
          <h2>On-Site Civil Engineering Unit Converter</h2>
          <div className="whole-house-grid">
            <div className="field">
              <label htmlFor="conv-qty">Quantity</label>
              <input id="conv-qty" inputMode="decimal" value={qty} onChange={e => setQty(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="conv-from">From Unit</label>
              <select id="conv-from" value={fromUnit} onChange={e => {
                const nextFrom = e.target.value;
                setFromUnit(nextFrom);
                const g = CONVERSIONS[nextFrom]!.group;
                const firstTarget = Object.entries(CONVERSIONS).find(([k, d]) => d.group === g && k !== nextFrom)?.[0] ?? nextFrom;
                setToUnit(firstTarget);
              }}>
                {Object.entries(CONVERSIONS).map(([k, d]) => (
                  <option key={k} value={k}>[{d.group}] {d.label}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="conv-to">To Unit</label>
              <select id="conv-to" value={effectiveToKey} onChange={e => setToUnit(e.target.value)}>
                {matchingUnits.map(([k, d]) => (
                  <option key={k} value={k}>{d.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="material-stat" style={{ padding: 18 }}>
            <span>Converted Result</span>
            <strong style={{ fontSize: 26 }}>{formatNumber(converted, 4)} {toDef.label}</strong>
          </div>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="whole-house-card">
          <div className="section-head">
            <div>
              <h2>Verified Local Suppliers & Trade Vendors</h2>
              <p>Stored privately on your device — save your trusted batch plants, steel mills, brick kilns & hardware dealers.</p>
            </div>
            {suppliers.length > 0 && (
              <button type="button" className="button btn-sm" onClick={exportSuppliersCsv}>Export CSV</button>
            )}
          </div>
          <form onSubmit={addSupplier} className="whole-house-grid">
            <div className="field"><label htmlFor="sup-name">Supplier Name</label><input id="sup-name" value={sName} onChange={e => setSName(e.target.value)} placeholder="e.g. Margalla Crush & Sand" required /></div>
            <div className="field">
              <label htmlFor="sup-trade">Trade Category</label>
              <select id="sup-trade" value={sTrade} onChange={e => setSTrade(e.target.value)}>
                <option>Ready-Mix Concrete</option>
                <option>Steel & Rebar</option>
                <option>Brick & Masonry</option>
                <option>Quarry, Sand & Bajri</option>
                <option>Lumber & Woodwork</option>
                <option>Tiles, Paint & Finishes</option>
                <option>MEP & Electrical</option>
              </select>
            </div>
            <div className="field"><label htmlFor="sup-phone">Phone / WhatsApp</label><input id="sup-phone" value={sPhone} onChange={e => setSPhone(e.target.value)} placeholder="+92 300 0000000" /></div>
            <div className="field"><label htmlFor="sup-terms">Terms / Delivery Zone</label><input id="sup-terms" value={sTerms} onChange={e => setSTerms(e.target.value)} /></div>
            <div className="form-buttons"><button type="submit" className="button primary btn-sm">+ Add Local Supplier</button></div>
          </form>

          {suppliers.length > 0 && (
            <ul className="estimate-lines">
              {suppliers.map(s => (
                <li key={s.id}>
                  <div className="line-main">
                    <strong>{s.name}</strong>
                    <span className="line-details">{s.trade} · {s.terms}</span>
                  </div>
                  <div className="line-money"><strong>{s.phone || '—'}</strong></div>
                  <div className="line-actions">
                    <button type="button" className="text-button danger" onClick={() => saveSuppliers(suppliers.filter(x => x.id !== s.id))}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'manual' && (
        <div className="manual-grid">
          <article className="whole-house-card">
            <h2>1.54 Dry Volume Factor (Concrete Mix)</h2>
            <pre className="formula-code">{`Dry Volume = Wet Volume × 1.54
Cement m³ = (Cement Part / Sum of Parts) × Dry Volume
Cement Bags (50 kg) = ceil((Cement m³ × 1440 kg/m³) / 50)
Sand m³ = (Sand Part / Sum of Parts) × Dry Volume
Aggregate m³ = (Agg Part / Sum of Parts) × Dry Volume
Mixing Water (L) = Cement kg × w/c ratio (0.50)`}</pre>
            <p className="muted-note">Accounts for void spaces in coarse aggregate & sand when hydrated. Uses exact 1440 kg/m³ cement bulk density (0.0347 m³ per 50 kg bag).</p>
          </article>

          <article className="whole-house-card">
            <h2>Contractor Markup vs Profit Margin</h2>
            <pre className="formula-code">{`Markup on Cost:  Price = Cost × (1 + Markup%)
Margin on Price: Price = Cost / (1 − Margin%)

Example on $10,000 cost:
• 20% Markup = $12,000  (16.67% true margin)
• 20% Margin = $12,500  (20.00% true margin)`}</pre>
            <p className="muted-note">Plinthwise lets you toggle both inside the Bid & Margin Calculator so contractors never under-price jobs.</p>
          </article>

          <article className="whole-house-card">
            <h2>Brick Masonry & Rebar Steel Rules</h2>
            <pre className="formula-code">{`South Asia Brick Rule: 13.5 bricks / CFT (9"×4.5"×3" + mortar)
UK Metric Brick Rule:  1 / (0.225 × 0.1125 × 0.075) ≈ 59.3 / m³
Dry Mortar Allowance:  30% of net wall volume (1:6 cement:sand)
Steel Unit Weight:     D² / 162.2 kg/m  (with 40d lap splice)`}</pre>
            <p className="muted-note">Every calculation inside Plinthwise runs in SI metres internally and explains its exact derivation step by step.</p>
          </article>
        </div>
      )}

      {tab === 'app' && (
        <div className="manual-grid">
          <article className="whole-house-card">
            <h2>Install Plinthwise on Android & iPhone ($0)</h2>
            <p>Plinthwise is a full offline-first Progressive Web App (PWA) — no Play Store or App Store fee required:</p>
            <ol className="explain" style={{ marginTop: 10 }}>
              <li><strong>Android (Chrome):</strong> Tap the browser menu (⋮) → <em>Install app</em> or <em>Add to Home screen</em>.</li>
              <li><strong>iPhone / iPad (Safari):</strong> Tap the Share button → <em>Add to Home Screen</em>.</li>
              <li><strong>Windows / Mac (Chrome / Edge):</strong> Click the Install icon in the address bar.</li>
            </ol>
          </article>
        </div>
      )}
    </section>
  );
}
