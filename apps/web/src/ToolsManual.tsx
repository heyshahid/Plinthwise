import { useState } from 'react';
import {
  M2_PER_SQFT, M3_PER_CFT, M3_PER_YD3, KG_PER_LB, L_PER_US_GAL,
} from '@plinthwise/engine';
import { formatNumber } from './display';

type ToolTab = 'converter' | 'manual';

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

  const fromDef = CONVERSIONS[fromUnit]!;
  const matchingUnits = Object.entries(CONVERSIONS).filter(([, def]) => def.group === fromDef.group);
  const effectiveToKey = CONVERSIONS[toUnit]?.group === fromDef.group ? toUnit : matchingUnits[0]![0];
  const toDef = CONVERSIONS[effectiveToKey]!;
  const numQty = Number(qty) || 0;
  const converted = toDef.fromBase(fromDef.toBase(numQty));

  return (
    <section className="panel tools-manual-page" aria-labelledby="tools-title">
      <h1 id="tools-title">Field tools and manual</h1>
      <p>Convert units on site and see the formulas behind every figure. Suppliers are under Rates; installing the app is under Get the app.</p>

      <div className="whole-house-floors" style={{ margin: '20px 0 24px' }} role="tablist">
        {(
          [
            ['converter', 'Unit converter'],
            ['manual', 'Formulas'],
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
          <h2>Unit converter</h2>
          <div className="whole-house-grid">
            <div className="field">
              <label htmlFor="conv-qty">Quantity</label>
              <input id="conv-qty" inputMode="decimal" value={qty} onChange={e => setQty(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="conv-from">From</label>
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
              <label htmlFor="conv-to">To</label>
              <select id="conv-to" value={effectiveToKey} onChange={e => setToUnit(e.target.value)}>
                {matchingUnits.map(([k, d]) => (
                  <option key={k} value={k}>{d.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="material-stat" style={{ padding: 18 }}>
            <span>Result</span>
            <strong style={{ fontSize: 26 }}>{formatNumber(converted, 4)} {toDef.label}</strong>
          </div>
        </div>
      )}

      {tab === 'manual' && (
        <div className="manual-grid">
          <article className="whole-house-card">
            <h2>Dry volume factor for concrete (1.54)</h2>
            <pre className="formula-code">{`Dry Volume = Wet Volume × 1.54
Cement m³ = (Cement Part / Sum of Parts) × Dry Volume
Cement Bags (50 kg) = ceil((Cement m³ × 1440 kg/m³) / 50)
Sand m³ = (Sand Part / Sum of Parts) × Dry Volume
Aggregate m³ = (Agg Part / Sum of Parts) × Dry Volume
Mixing Water (L) = Cement kg × w/c ratio (0.50)`}</pre>
            <p className="muted-note">Accounts for void spaces in coarse aggregate & sand when hydrated. Uses exact 1440 kg/m³ cement bulk density (0.0347 m³ per 50 kg bag).</p>
          </article>

          <article className="whole-house-card">
            <h2>Markup and margin are not the same</h2>
            <pre className="formula-code">{`Markup on Cost:  Price = Cost × (1 + Markup%)
Margin on Price: Price = Cost / (1 − Margin%)

Example on $10,000 cost:
• 20% Markup = $12,000  (16.67% true margin)
• 20% Margin = $12,500  (20.00% true margin)`}</pre>
            <p className="muted-note">In a project's bid section you can pick either, so a job is never priced too low by mistake.</p>
          </article>

          <article className="whole-house-card">
            <h2>Bricks and steel rules of thumb</h2>
            <pre className="formula-code">{`South Asia Brick Rule: 13.5 bricks / CFT (9"×4.5"×3" + mortar)
UK Metric Brick Rule:  1 / (0.225 × 0.1125 × 0.075) ≈ 59.3 / m³
Dry Mortar Allowance:  30% of net wall volume (1:6 cement:sand)
Steel Unit Weight:     D² / 162.2 kg/m  (with 40d lap splice)`}</pre>
            <p className="muted-note">Every calculation inside Plinthwise runs in SI metres internally and explains its exact derivation step by step.</p>
          </article>
        </div>
      )}

    </section>
  );
}
