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

const roundMoney = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/**
 * Totals for an estimate. Each line amount and tax are rounded to 2 decimal places
 * so printed line items always add up to Subtotal, and Subtotal + Tax always equals Total.
 */
export function estimateTotals(lines: EstimateLineInput[], taxPct = 0): EstimateResult {
  const priced = lines.map(line => {
    const qty = safe(line.qty);
    const rate = safe(line.rate);
    return { label: line.label, qty, rate, amount: roundMoney(qty * rate) };
  });
  const subtotal = roundMoney(priced.reduce((sum, line) => sum + line.amount, 0));
  const pct = safe(taxPct);
  const tax = roundMoney(subtotal * (pct / 100));
  const total = roundMoney(subtotal + tax);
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
