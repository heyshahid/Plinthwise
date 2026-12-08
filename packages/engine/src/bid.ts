import { safe } from './units.js';
import { type Explained, n } from './explain.js';

export interface BidInput {
  materials?: number;
  labourHours?: number;
  labourRate?: number;
  equipment?: number;
  subcontractors?: number;
  other?: number;
  contingencyPct?: number;
  profitPct?: number;
  /** markup = % on cost; margin = % of the selling price. */
  profitMode?: 'markup' | 'margin';
  taxPct?: number;
}

export interface BidResult extends Explained {
  labourCost: number;
  directCost: number;
  contingency: number;
  costWithContingency: number;
  profit: number;
  /** Profit as a share of the pre-tax price, whatever the mode. */
  effectiveMarginPct: number;
  preTax: number;
  tax: number;
  total: number;
}

/**
 * The one bid calculation. v2.9 had it three times (engine.js, quotations.js, Python);
 * the maths was right, so it is ported unchanged.
 * Money is a plain number in the project's own currency; round only for display.
 */
export function bid(input: BidInput): BidResult {
  const materials = safe(input.materials);
  const hours = safe(input.labourHours);
  const rate = safe(input.labourRate);
  const equipment = safe(input.equipment);
  const subs = safe(input.subcontractors);
  const other = safe(input.other);
  const contPct = safe(input.contingencyPct);
  const profitPct = safe(input.profitPct);
  const mode = input.profitMode === 'margin' ? 'margin' : 'markup';
  const taxPct = safe(input.taxPct);

  const labourCost = hours * rate;
  const directCost = materials + labourCost + equipment + subs + other;
  const contingency = directCost * (contPct / 100);
  const costWithContingency = directCost + contingency;

  let preTax: number;
  if (mode === 'margin') {
    const m = Math.min(99, profitPct) / 100;
    preTax = costWithContingency / (1 - m);
  } else {
    preTax = costWithContingency * (1 + profitPct / 100);
  }
  const profit = preTax - costWithContingency;
  const tax = preTax * (taxPct / 100);
  const total = preTax + tax;

  return {
    labourCost,
    directCost,
    contingency,
    costWithContingency,
    profit,
    effectiveMarginPct: preTax > 0 ? (profit / preTax) * 100 : 0,
    preTax,
    tax,
    total,
    explain: [
      `Direct cost = materials ${n(materials, 2)} + labour ${n(hours)} h × ${n(rate, 2)} + equipment ${n(equipment, 2)} + subcontractors ${n(subs, 2)} + other ${n(other, 2)} = ${n(directCost, 2)}`,
      `Contingency ${n(contPct)}% = ${n(contingency, 2)} → ${n(costWithContingency, 2)}`,
      mode === 'margin'
        ? `Margin ${n(profitPct)}% of price: ${n(costWithContingency, 2)} ÷ (1 − ${n(profitPct / 100)}) = ${n(preTax, 2)}`
        : `Markup ${n(profitPct)}% on cost: ${n(costWithContingency, 2)} × ${n(1 + profitPct / 100)} = ${n(preTax, 2)}`,
      `Tax ${n(taxPct)}% on ${n(preTax, 2)} = ${n(tax, 2)}; total ${n(total, 2)}`,
    ],
  };
}

// ---------------------------------------------------------------------------
// Payment milestones (v2.9 was fixed at 30/30/30/10)
// ---------------------------------------------------------------------------

export interface Milestone {
  name: string;
  pct: number;
}

export const DEFAULT_MILESTONES: Milestone[] = [
  { name: 'Mobilisation', pct: 30 },
  { name: 'Structure complete', pct: 30 },
  { name: 'Finishes complete', pct: 30 },
  { name: 'Handover', pct: 10 },
];

export interface MilestoneLine extends Milestone {
  amount: number;
}

/**
 * Splits a total into the user's own milestones. Percentages must add up to 100.
 * The last line takes the rounding remainder so the lines always sum to the total.
 */
export function milestones(total: number, plan: Milestone[] = DEFAULT_MILESTONES, decimals = 2): MilestoneLine[] {
  const t = safe(total);
  const sum = plan.reduce((s, m) => s + safe(m.pct), 0);
  if (Math.abs(sum - 100) > 1e-6) {
    throw new Error(`Milestones must add up to 100%, these add up to ${n(sum)}%`);
  }
  const f = 10 ** decimals;
  const lines = plan.map((m) => ({ name: m.name, pct: safe(m.pct), amount: Math.round(((t * safe(m.pct)) / 100) * f) / f }));
  const diff = Math.round((t - lines.reduce((s, l) => s + l.amount, 0)) * f) / f;
  const last = lines[lines.length - 1];
  if (last) last.amount = Math.round((last.amount + diff) * f) / f;
  return lines;
}
