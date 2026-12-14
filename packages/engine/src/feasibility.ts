import { safe } from './units.js';
import { type Explained, n } from './explain.js';

/** One part of the job and its share of the total, in percent. */
export interface TradeShare { name: string; percent: number }

export interface FeasibilityInput {
  /** Covered (gross floor) area, m². */
  areaM2: number;
  /** The builder's own all-in rate per m², in the project's money. Never a built-in figure. */
  ratePerM2: number;
  /** How the total splits across trades; percents are rescaled if they do not add to 100. */
  shares: TradeShare[];
  /** Optional reserve on top, percent. */
  contingencyPct?: number;
}

export interface FeasibilityResult extends Explained {
  base: number;
  contingency: number;
  total: number;
  /** Amount per trade, from the base (before contingency). */
  trades: { name: string; percent: number; amount: number }[];
  /** Sum of the percents as typed, before rescaling. */
  sharesTyped: number;
}

/** Early "rough cost" of a building: area × the builder's own rate, split by trade. */
export function feasibility(input: FeasibilityInput): FeasibilityResult {
  const area = Math.max(0, safe(input.areaM2));
  const rate = Math.max(0, safe(input.ratePerM2));
  const reservePct = Math.max(0, safe(input.contingencyPct, 0));
  const shares = input.shares.map(s => ({ name: s.name, percent: Math.max(0, safe(s.percent)) }));
  const typed = shares.reduce((sum, s) => sum + s.percent, 0);
  const base = area * rate;
  const contingency = base * reservePct / 100;
  const trades = shares.map(s => ({
    name: s.name,
    percent: typed > 0 ? (s.percent / typed) * 100 : 0,
    amount: typed > 0 ? base * (s.percent / typed) : 0,
  }));
  return {
    base, contingency, total: base + contingency, trades, sharesTyped: typed,
    explain: [
      `Base = ${n(area)} m² × ${n(rate)} per m² = ${n(base)}`,
      `Reserve = ${n(base)} × ${n(reservePct)}% = ${n(contingency)}`,
      `Total = ${n(base)} + ${n(contingency)} = ${n(base + contingency)}`,
      ...(typed > 0 && Math.abs(typed - 100) > 0.01 ? [`Trade shares added to ${n(typed)}%, so each was scaled to make 100%.`] : []),
    ],
  };
}
