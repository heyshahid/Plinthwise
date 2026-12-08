import { ceilUp, L_PER_US_GAL, M2_PER_SQFT, safe, wasteFactor } from './units.js';
import { type Explained, n } from './explain.js';

/** 350 sq ft per US gallon ≈ 8.59 m² per litre. */
export const DEFAULT_COVERAGE_M2_PER_L = (350 * M2_PER_SQFT) / L_PER_US_GAL;

export interface PaintInput {
  areaM2: number;
  finishCoats?: number;
  primerCoats?: number;
  /** Spread rate, m² per litre per coat. */
  coverageM2PerL?: number;
  wastePct?: number;
}

export interface PaintResult extends Explained {
  finishL: number;
  primerL: number;
  totalL: number;
  /** US packaging of the finish coat: 5-gal buckets + 1-gal cans. */
  us: { fiveGalBuckets: number; oneGalCans: number };
}

export function paint(input: PaintInput): PaintResult {
  const area = safe(input.areaM2);
  const coats = Math.max(1, Math.round(safe(input.finishCoats, 2)));
  const primer = Math.max(0, Math.round(safe(input.primerCoats, 1)));
  const cov = Math.max(0.5, safe(input.coverageM2PerL, DEFAULT_COVERAGE_M2_PER_L));
  const waste = safe(input.wastePct, 5);

  const finishL = ((area * coats) / cov) * wasteFactor(waste);
  const primerL = ((area * primer) / cov) * wasteFactor(waste);
  const finishGal = finishL / L_PER_US_GAL;
  const fiveGalBuckets = Math.floor(finishGal / 5 + 1e-9);
  const rest = finishGal - fiveGalBuckets * 5;

  return {
    finishL,
    primerL,
    totalL: finishL + primerL,
    us: { fiveGalBuckets, oneGalCans: ceilUp(rest) },
    explain: [
      `Finish = ${n(area)} m² × ${coats} coats ÷ ${n(cov)} m²/L × ${n(wasteFactor(waste))} = ${n(finishL, 1)} L`,
      `Primer = ${n(area)} m² × ${primer} coat(s) ÷ ${n(cov)} m²/L × ${n(wasteFactor(waste))} = ${n(primerL, 1)} L`,
    ],
  };
}
