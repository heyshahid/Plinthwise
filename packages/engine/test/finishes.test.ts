import { describe, expect, it } from 'vitest';
import { electricalPoints, plaster, tiles } from '../src/index.js';

describe('plaster', () => {
  it('splits 1:4 dry mortar into cement and sand', () => {
    const r = plaster({ areaM2: 100, thicknessM: 0.012, wastePct: 0 });
    expect(r.wetM3).toBeCloseTo(1.2);
    expect(r.dryM3).toBeCloseTo(1.524);
    expect(r.sandM3).toBeCloseTo(1.2192);
    expect(r.cementKg).toBeCloseTo(438.912);
    expect(r.cementBags).toBe(9);
  });
  it('is zero for no area', () => expect(plaster({ areaM2: 0, thicknessM: 0.012 }).cementBags).toBe(0));
});

describe('tiles', () => {
  it('counts tiles with waste and boxes', () => {
    const r = tiles({ areaM2: 10, tileLengthM: 0.6, tileWidthM: 0.6, perBox: 4, wastePct: 10 });
    expect(r.tiles).toBe(31); // 27.78 × 1.1 = 30.56
    expect(r.boxes).toBe(8);
  });
  it('handles a missing tile size', () => expect(tiles({ areaM2: 10, tileLengthM: 0, tileWidthM: 0.6 }).tiles).toBe(0));
});

describe('electricalPoints', () => {
  it('uses the wire allowance', () => {
    const r = electricalPoints({ points: 20, wirePerPointM: 15, wastePct: 0 });
    expect(r.wireM).toBe(300);
  });
});
