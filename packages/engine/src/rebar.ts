import { ceilUp, KG_PER_LB, M_PER_FT, M_PER_IN, STEEL_DENSITY_KG_M3, safe, wasteFactor } from './units.js';
import { type Explained, n } from './explain.js';

// ---------------------------------------------------------------------------
// Bar catalogue
// ---------------------------------------------------------------------------

export type Bar =
  | { standard: 'astm'; size: 3 | 4 | 5 | 6 | 7 | 8 }
  | { standard: 'metric'; diameterMm: number };

/** ASTM A615 nominal weights, lb/ft. */
export const ASTM_LB_PER_FT: Record<3 | 4 | 5 | 6 | 7 | 8, number> = {
  3: 0.376,
  4: 0.668,
  5: 1.043,
  6: 1.502,
  7: 2.044,
  8: 2.67,
};

/** ASTM nominal diameters, inches (#n = n/8 in). */
const astmDiameterM = (size: number): number => (size / 8) * M_PER_IN;

/**
 * Mass per metre of a bar.
 * Metric bars: π/4 × d² × 7850 kg/m³ (the d²/162 rule).
 * v2.9 bug fixed: 10/12/20 mm bars used to borrow #3/#4/#6 weights (−9% to +12%).
 */
export function barKgPerM(bar: Bar): number {
  if (bar.standard === 'astm') {
    return (ASTM_LB_PER_FT[bar.size] * KG_PER_LB) / M_PER_FT;
  }
  const d = safe(bar.diameterMm) / 1000;
  return (Math.PI / 4) * d * d * STEEL_DENSITY_KG_M3;
}

export function barDiameterM(bar: Bar): number {
  return bar.standard === 'astm' ? astmDiameterM(bar.size) : safe(bar.diameterMm) / 1000;
}

export function barLabel(bar: Bar): string {
  return bar.standard === 'astm' ? `#${bar.size}` : `${bar.diameterMm} mm`;
}

// ---------------------------------------------------------------------------
// Slab / mat grid
// ---------------------------------------------------------------------------

export interface RebarGridInput {
  lengthM: number;
  widthM: number;
  spacingM: number;
  /** Concrete cover at each edge, e.g. 0.075 m (3 in). */
  coverM?: number;
  /** 1 = bottom mat only, 2 = top and bottom. */
  layers?: 1 | 2;
  bar: Bar;
  /** Stock bar length: 6 m metric, 20 ft (6.096 m) US. */
  stockLengthM?: number;
  /** Lap splice length in bar diameters (e.g. 40). 0 = no laps (old v2.9 behaviour). */
  lapDiameters?: number;
  wastePct?: number;
}

export interface RebarGridResult extends Explained {
  barsAlongLength: number;
  barsAlongWidth: number;
  laps: number;
  /** Total bar length including laps and waste. */
  totalLengthM: number;
  stockBars: number;
  weightKg: number;
  tieWires: number;
  chairs: number;
}

/**
 * One method for slab steel. v2.9 showed two different weights on one
 * screen (80 kg/m³ allowance vs this grid). Quotes now use this grid only.
 */
export function rebarGrid(input: RebarGridInput): RebarGridResult {
  const L = safe(input.lengthM);
  const W = safe(input.widthM);
  const s = Math.max(0.05, safe(input.spacingM, 0.3));
  const cover = safe(input.coverM, 0.075);
  const layers = input.layers === 2 ? 2 : 1;
  const stock = Math.max(1, safe(input.stockLengthM, 6));
  const lapD = safe(input.lapDiameters, 40);
  const waste = safe(input.wastePct, 0);

  const effL = Math.max(0, L - 2 * cover);
  const effW = Math.max(0, W - 2 * cover);
  // Bars running the length are spread across the width, and the other way round.
  const barsAlongLength = effW > 0 && effL > 0 ? ceilUp(effW / s) + 1 : 0;
  const barsAlongWidth = effL > 0 && effW > 0 ? ceilUp(effL / s) + 1 : 0;

  const lapLen = lapD * barDiameterM(input.bar);
  const lapsPerBar = (len: number): number => (len > stock ? ceilUp(len / stock) - 1 : 0);
  const lapsOneLayer = barsAlongLength * lapsPerBar(effL) + barsAlongWidth * lapsPerBar(effW);
  const laps = lapsOneLayer * layers;

  const rawOneLayer = barsAlongLength * effL + barsAlongWidth * effW;
  const raw = rawOneLayer * layers + laps * lapLen;
  const totalLengthM = raw * wasteFactor(waste);
  const kgPerM = barKgPerM(input.bar);
  const weightKg = totalLengthM * kgPerM;
  const intersections = barsAlongLength * barsAlongWidth * layers;

  return {
    barsAlongLength,
    barsAlongWidth,
    laps,
    totalLengthM,
    stockBars: ceilUp(totalLengthM / stock),
    weightKg,
    tieWires: intersections,
    chairs: Math.ceil(intersections / 4),
    explain: [
      `Inside cover: ${n(effL)} m × ${n(effW)} m (cover ${n(cover)} m each side)`,
      `Bars along length = ceil(${n(effW)} ÷ ${n(s)}) + 1 = ${barsAlongLength}; along width = ceil(${n(effL)} ÷ ${n(s)}) + 1 = ${barsAlongWidth}`,
      `Bar length per mat = ${barsAlongLength} × ${n(effL)} + ${barsAlongWidth} × ${n(effW)} = ${n(rawOneLayer)} m; mats: ${layers}`,
      `Laps: ${laps} × ${n(lapD)}d (${n(lapLen)} m) where a bar is longer than the ${n(stock)} m stock`,
      `Total with ${n(waste)}% waste = ${n(totalLengthM)} m × ${n(kgPerM)} kg/m (${barLabel(input.bar)}) = ${n(weightKg, 1)} kg`,
    ],
  };
}
