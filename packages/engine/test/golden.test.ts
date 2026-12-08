/**
 * Golden tests: the same cases as v2.9 (tests/js/engine.test.js), converted to SI.
 * Where v2.9 was right the number must not change. Where the audit found a bug,
 * the new correct number is asserted and the old one is noted.
 */
import { describe, expect, it } from 'vitest';
import {
  TRUCK_CAPACITY_M3,
  baggedMix,
  bid,
  cft,
  ft,
  inch,
  masonry,
  mixMaterials,
  paint,
  readyMixTrucks,
  slabVolume,
  sqft,
  toCft,
  toUsGal,
  toYd3,
} from '../src/index.js';

describe('concrete slab (v2.9 parity)', () => {
  it('30 x 15 ft, 5 in, 10% waste', () => {
    const r = slabVolume({ lengthM: ft(30), widthM: ft(15), thicknessM: inch(5), wastePct: 10 });
    expect(toCft(r.grossM3)).toBeCloseTo(206.25, 6);
    expect(toYd3(r.grossM3)).toBeCloseTo(7.64, 2);
    expect(readyMixTrucks(r.grossM3, TRUCK_CAPACITY_M3.us10yd3)).toBe(1);
    expect(baggedMix(r.grossM3).bags80lb).toBe(344);
  });

  it('metric 10 x 5 m, 15 cm, no waste', () => {
    const r = slabVolume({ lengthM: 10, widthM: 5, thicknessM: 0.15, wastePct: 0 });
    expect(r.grossM3).toBeCloseTo(7.5, 9);
    expect(readyMixTrucks(r.grossM3, TRUCK_CAPACITY_M3.metric8m3)).toBe(1);
  });

  it('demo slab 40 x 24 ft, 4 in, 10% waste = 13.04 yd³', () => {
    const r = slabVolume({ lengthM: ft(40), widthM: ft(24), thicknessM: inch(4), wastePct: 10 });
    expect(toYd3(r.grossM3)).toBeCloseTo(13.04, 2);
    expect(readyMixTrucks(r.grossM3, TRUCK_CAPACITY_M3.us10yd3)).toBe(2);
  });

  it('bad input (text, negative) never gives NaN or negative volume', () => {
    const r = slabVolume({ lengthM: 'abc' as unknown as number, widthM: -5, thicknessM: 0.15 });
    expect(r.grossM3).toBe(0);
    expect(Number.isNaN(r.netM3)).toBe(false);
  });
});

describe('site mix 1:2:4 (v2.9 parity)', () => {
  it('100 cft wet → 154 cft dry, 22 / 44 / 88 cft, 18 bags', () => {
    const r = mixMaterials({ wetM3: cft(100), ratio: [1, 2, 4] });
    expect(toCft(r.dryM3)).toBeCloseTo(154, 6);
    expect(toCft(r.cementM3)).toBeCloseTo(22, 6);
    expect(toCft(r.sandM3)).toBeCloseTo(44, 6);
    expect(toCft(r.aggregateM3)).toBeCloseTo(88, 6);
    expect(r.cementBags).toBe(18); // same as v2.9 here; differs on bigger pours (see fixes)
  });
});

describe('brick masonry (v2.9 parity)', () => {
  it('20 x 10 ft, 9 in, 5% waste → 2127 bricks', () => {
    const r = masonry({ lengthM: ft(20), heightM: ft(10), thicknessM: inch(9), wastePct: 5 });
    expect(toCft(r.netVolumeM3)).toBeCloseTo(150, 6);
    expect(r.units).toBe(2127);
  });

  it('openings larger than the wall give zero, not negative', () => {
    const r = masonry({ lengthM: ft(5), heightM: ft(5), thicknessM: inch(9), openingsM2: sqft(100) });
    expect(r.netAreaM2).toBe(0);
    expect(r.units).toBe(0);
  });
});

describe('paint (v2.9 parity)', () => {
  it('1000 sqft, 2 coats, 350 sqft/gal, 5% waste → 6 gal = 1 bucket + 1 can', () => {
    const r = paint({ areaM2: sqft(1000), finishCoats: 2, primerCoats: 1, wastePct: 5 });
    expect(toUsGal(r.finishL)).toBeCloseTo(6, 6);
    expect(r.us).toEqual({ fiveGalBuckets: 1, oneGalCans: 1 });
  });

  it('0% waste and 0 primer coats are respected', () => {
    const r = paint({ areaM2: sqft(700), finishCoats: 1, primerCoats: 0, wastePct: 0 });
    expect(toUsGal(r.finishL)).toBeCloseTo(2, 6);
    expect(r.primerL).toBe(0);
  });
});

describe('bid (v2.9 parity)', () => {
  const base = { materials: 1000, labourHours: 10, labourRate: 50, profitPct: 10 };

  it('10% markup on cost vs 10% margin on price', () => {
    expect(bid({ ...base, profitMode: 'markup' }).total).toBeCloseTo(1650, 9);
    expect(bid({ ...base, profitMode: 'margin' }).total).toBeCloseTo(1666.67, 2);
  });

  it('tax is added after profit', () => {
    expect(bid({ materials: 1000, profitPct: 20, taxPct: 10 }).total).toBeCloseTo(1320, 9);
  });

  it('margin is capped below 100% so the price never divides by zero', () => {
    const r = bid({ materials: 100, profitPct: 150, profitMode: 'margin' });
    expect(Number.isFinite(r.total)).toBe(true);
  });
});
