/**
 * Units and physical constants.
 *
 * Rule: the engine works in SI inside (metres, square metres, cubic metres,
 * kilograms, litres). Convert at the edges with these helpers, and convert
 * back only to display. Never mix units inside a formula.
 */

export const M_PER_FT = 0.3048;
export const M_PER_IN = 0.0254;
export const M2_PER_SQFT = M_PER_FT * M_PER_FT; // 0.09290304
export const M3_PER_CFT = M_PER_FT ** 3; // 0.028316846592
export const M3_PER_YD3 = 27 * M3_PER_CFT; // 0.764554857984
export const KG_PER_LB = 0.45359237;
export const L_PER_US_GAL = 3.785411784;
export const M2_PER_MARLA = 272.25 * M2_PER_SQFT; // standard 272.25 sq ft marla

/** Bulk density of ordinary Portland cement, kg/m³. */
export const CEMENT_DENSITY_KG_M3 = 1440;
/** Density of reinforcing steel, kg/m³. */
export const STEEL_DENSITY_KG_M3 = 7850;

export const ft = (v: number): number => v * M_PER_FT;
export const inch = (v: number): number => v * M_PER_IN;
export const sqft = (v: number): number => v * M2_PER_SQFT;
export const cft = (v: number): number => v * M3_PER_CFT;

export const toFt = (m: number): number => m / M_PER_FT;
export const toIn = (m: number): number => m / M_PER_IN;
export const toSqft = (m2: number): number => m2 / M2_PER_SQFT;
export const toCft = (m3: number): number => m3 / M3_PER_CFT;
export const toYd3 = (m3: number): number => m3 / M3_PER_YD3;
export const toLb = (kg: number): number => kg / KG_PER_LB;
export const toUsGal = (l: number): number => l / L_PER_US_GAL;

/**
 * Turns any user input into a safe, non-negative finite number.
 * Text, NaN, Infinity and negatives become the fallback (default 0).
 * A real 0 is kept, so "0% waste" stays 0.
 */
export function safe(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  if (!Number.isFinite(n)) return fallback;
  return n < 0 ? fallback : n;
}

/**
 * Round a count up (bags, bricks, trucks). Ignores float noise like 2.0000000001,
 * and never returns -0 or a negative count.
 */
export function ceilUp(v: number): number {
  const c = Math.ceil(v - 1e-9);
  return c > 0 ? c : 0;
}

/** Multiplier for a waste percentage, e.g. 10 → 1.10. */
export const wasteFactor = (pct: number): number => 1 + safe(pct) / 100;

/** Round for display or storage without float noise (e.g. 2 dp). */
export function round(v: number, dp = 2): number {
  const f = 10 ** dp;
  return Math.round((v + Number.EPSILON) * f) / f;
}
