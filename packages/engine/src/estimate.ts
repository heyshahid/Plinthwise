import { safe } from './units.js';
import { type Explained, n } from './explain.js';

/** One priced line: a quantity in its own unit times a rate per that unit. */
export interface EstimateLineInput {
  label: string;
  qty: number;
  rate: number;
}

export interface EstimateResult extends Explained {
  lines: { label: string; qty: number; rate: number; amount: number }[];
  subtotal: number;
  tax: number;
  total: number;
}

/** Totals for an estimate. Money stays unrounded; round only for display. */
export function estimateTotals(lines: EstimateLineInput[], taxPct = 0): EstimateResult {
  const priced = lines.map(line => {
    const qty = safe(line.qty);
    const rate = safe(line.rate);
    return { label: line.label, qty, rate, amount: qty * rate };
  });
  const subtotal = priced.reduce((sum, line) => sum + line.amount, 0);
  const pct = safe(taxPct);
  const tax = subtotal * (pct / 100);
  const total = subtotal + tax;
  return {
    lines: priced,
    subtotal,
    tax,
    total,
    explain: [
      ...priced.map(line => `${line.label}: ${n(line.qty)} × ${n(line.rate, 2)} = ${n(line.amount, 2)}`),
      `Subtotal = ${n(subtotal, 2)}`,
      `Tax ${n(pct)}% = ${n(tax, 2)}`,
      `Total = ${n(total, 2)}`,
    ],
  };
}
