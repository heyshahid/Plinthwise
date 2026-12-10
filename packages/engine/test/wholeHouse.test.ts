import { describe, expect, it } from 'vitest';
import { aggregateMaterials, wholeHouseTemplate } from '../src/index.js';

describe('wholeHouseTemplate', () => {
  it('generates full 12-phase turnkey BOQ for a 5 Marla Pakistan house', () => {
    // 5 Marla (225 sq ft/marla) = 1125 sq ft (~104.5 m²), ~1850 sq ft covered (~172 m²)
    const r = wholeHouseTemplate({
      footprintM2: 85,
      coveredAreaM2: 172,
      hasBasement: false,
      scope: 'turnkey',
      tier: 'standard',
      country: 'PK',
      imperial: false,
    });
    expect(r.items.length).toBeGreaterThanOrEqual(15);
    expect(r.items.some(i => i.kind === 'slab')).toBe(true);
    expect(r.items.some(i => i.kind === 'steel')).toBe(true);
    expect(r.items.some(i => i.kind === 'wall')).toBe(true);
    expect(r.items.some(i => i.kind === 'plaster')).toBe(true);
    expect(r.items.some(i => i.kind === 'tiles')).toBe(true);
    expect(r.items.some(i => i.kind === 'paint')).toBe(true);
    expect(r.items.some(i => i.kind === 'electric')).toBe(true);
    expect(r.explain.length).toBeGreaterThan(0);
  });

  it('respects grey-only and finishing-only scopes', () => {
    const grey = wholeHouseTemplate({
      footprintM2: 100,
      coveredAreaM2: 200,
      scope: 'grey',
      tier: 'standard',
      country: 'US',
      imperial: true,
    });
    expect(grey.items.some(i => i.kind === 'slab')).toBe(true);
    expect(grey.items.some(i => i.kind === 'tiles')).toBe(false);

    const fin = wholeHouseTemplate({
      footprintM2: 100,
      coveredAreaM2: 200,
      scope: 'finishing',
      tier: 'luxury',
      country: 'AE',
      imperial: false,
    });
    expect(fin.items.some(i => i.kind === 'tiles')).toBe(true);
    expect(fin.items.some(i => i.kind === 'slab')).toBe(false);
  });
});

describe('aggregateMaterials', () => {
  it('sums bulk materials cleanly across project lines', () => {
    const summary = aggregateMaterials([
      { concreteM3: 14.5, steelKg: 1250, steelStockBars: 180 },
      { bricks: 12400, cementBags: 62.4, sandM3: 11.2 },
      { cementBags: 21.3, sandM3: 4.1, paintL: 54.6, tiles: 820, tileBoxes: 205 },
    ]);
    expect(summary.hasAny).toBe(true);
    expect(summary.concreteM3).toBeCloseTo(14.5);
    expect(summary.cementBags).toBe(84);
    expect(summary.bricks).toBe(12400);
    expect(summary.steelKg).toBe(1250);
    expect(summary.sandM3).toBeCloseTo(15.3);
    expect(summary.explain.length).toBeGreaterThan(3);
  });
});
