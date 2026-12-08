import { ceilUp, CEMENT_DENSITY_KG_M3, M3_PER_CFT, M3_PER_YD3, safe, toCft, wasteFactor } from './units.js';
import { type Explained, n } from './explain.js';

// ---------------------------------------------------------------------------
// 1. Slab / footing volume
// ---------------------------------------------------------------------------

export interface SlabInput {
  lengthM: number;
  widthM: number;
  thicknessM: number;
  /** Waste allowance in %, e.g. 10. A real 0 is kept. */
  wastePct?: number;
}

export interface SlabResult extends Explained {
  netM3: number;
  /** Volume to order, waste included. */
  grossM3: number;
}

export function slabVolume(input: SlabInput): SlabResult {
  const L = safe(input.lengthM);
  const W = safe(input.widthM);
  const T = safe(input.thicknessM);
  const waste = safe(input.wastePct, 0);
  const netM3 = L * W * T;
  const grossM3 = netM3 * wasteFactor(waste);
  return {
    netM3,
    grossM3,
    explain: [
      `Volume = ${n(L)} m × ${n(W)} m × ${n(T)} m = ${n(netM3)} m³`,
      `With ${n(waste)}% waste: ${n(netM3)} × ${n(wasteFactor(waste))} = ${n(grossM3)} m³`,
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. Ready-mix trucks and pre-bagged mix
// ---------------------------------------------------------------------------

/** Common drum sizes. A region pack chooses one; the user can override. */
export const TRUCK_CAPACITY_M3 = {
  us10yd3: 10 * M3_PER_YD3,
  metric8m3: 8,
  metric6m3: 6,
} as const;

export function readyMixTrucks(grossM3: number, capacityM3: number): number {
  const v = safe(grossM3);
  const c = safe(capacityM3);
  if (v === 0 || c === 0) return 0;
  return ceilUp(v / c);
}

/** Yield per pre-mixed bag, in cubic feet (manufacturer figures for 80 lb / 60 lb bags). */
export const BAG_YIELD_CFT = { lb80: 0.6, lb60: 0.45 } as const;

export function baggedMix(grossM3: number): { bags80lb: number; bags60lb: number } {
  const c = toCft(safe(grossM3));
  return {
    bags80lb: ceilUp(c / BAG_YIELD_CFT.lb80),
    bags60lb: ceilUp(c / BAG_YIELD_CFT.lb60),
  };
}

// ---------------------------------------------------------------------------
// 3. Site-mixed concrete materials (nominal mix + dry volume factor)
// ---------------------------------------------------------------------------

export interface MixInput {
  /** Wet (in-place) volume, waste already included. */
  wetM3: number;
  /** Cement : sand : aggregate, e.g. [1, 2, 4]. */
  ratio: [number, number, number];
  /** Dry volume factor; 1.54 is the usual site figure. */
  dryFactor?: number;
  /** Water / cement ratio by weight. */
  waterCementRatio?: number;
  /** Bag mass in kg (50 in most of the world, 42.6 / 94 lb in the US). */
  cementBagKg?: number;
  /** Cement bulk density, kg/m³. */
  cementDensityKgM3?: number;
}

export interface MixResult extends Explained {
  dryM3: number;
  cementM3: number;
  cementKg: number;
  /** Whole bags to order (rounded up). */
  cementBags: number;
  sandM3: number;
  aggregateM3: number;
  waterL: number;
}

/**
 * Fixes from the v2.9 audit:
 *  - a 50 kg bag is 50 / 1440 = 0.0347 m³ (1.226 cft), not 1.25 cft;
 *  - water comes from the water/cement ratio only (one method, not two);
 *  - steel is NOT estimated here any more: use rebar.ts (grid / schedule),
 *    or steelByRate() for a clearly labelled quick figure.
 */
export function mixMaterials(input: MixInput): MixResult {
  const wet = safe(input.wetM3);
  const [c0, s0, a0] = input.ratio;
  const c = Math.max(0.1, safe(c0, 1));
  const s = Math.max(0, safe(s0, 2));
  const a = Math.max(0, safe(a0, 4));
  const dryFactor = Math.max(1, safe(input.dryFactor, 1.54));
  const wc = safe(input.waterCementRatio, 0.5);
  const bagKg = Math.max(1, safe(input.cementBagKg, 50));
  const density = Math.max(1, safe(input.cementDensityKgM3, CEMENT_DENSITY_KG_M3));

  const parts = c + s + a;
  const dryM3 = wet * dryFactor;
  const cementM3 = (dryM3 * c) / parts;
  const sandM3 = (dryM3 * s) / parts;
  const aggregateM3 = (dryM3 * a) / parts;
  const cementKg = cementM3 * density;
  const cementBags = ceilUp(cementKg / bagKg);
  const waterL = cementKg * wc; // 1 kg of water = 1 litre

  return {
    dryM3,
    cementM3,
    cementKg,
    cementBags,
    sandM3,
    aggregateM3,
    waterL,
    explain: [
      `Dry volume = ${n(wet)} m³ wet × ${n(dryFactor)} = ${n(dryM3)} m³`,
      `Mix ${n(c)}:${n(s)}:${n(a)} has ${n(parts)} parts`,
      `Cement = ${n(dryM3)} × ${n(c)}/${n(parts)} = ${n(cementM3)} m³ × ${density} kg/m³ = ${n(cementKg, 1)} kg → ${cementBags} bags of ${n(bagKg)} kg`,
      `Sand = ${n(dryM3)} × ${n(s)}/${n(parts)} = ${n(sandM3)} m³ (${n(sandM3 / M3_PER_CFT, 1)} cft)`,
      `Aggregate = ${n(dryM3)} × ${n(a)}/${n(parts)} = ${n(aggregateM3)} m³ (${n(aggregateM3 / M3_PER_CFT, 1)} cft)`,
      `Water = ${n(cementKg, 1)} kg cement × w/c ${n(wc)} = ${n(cementKg * wc, 0)} L`,
    ],
  };
}

/**
 * Quick steel figure from a kg/m³ allowance (e.g. 80 kg/m³ for a house slab).
 * Only for a first budget: the UI must label it "rough estimate".
 * For quotes use rebarGrid() or a bar schedule.
 */
export function steelByRate(wetM3: number, kgPerM3: number): Explained & { steelKg: number } {
  const v = safe(wetM3);
  const r = safe(kgPerM3);
  const steelKg = v * r;
  return {
    steelKg,
    explain: [`Rough steel = ${n(v)} m³ × ${n(r)} kg/m³ = ${n(steelKg, 1)} kg (allowance, not a bar count)`],
  };
}
