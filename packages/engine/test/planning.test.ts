import { describe, expect, it } from 'vitest';
import { convertArea, housePlan } from '../src/index.js';

describe('area converter', () => {
  it('uses the chosen marla definition and round trips through SI', () => {
    expect(convertArea(1, 'marla', 'sqft').value).toBeCloseTo(272.25);
    expect(convertArea(1, 'kanal', 'sqft', 225).value).toBeCloseTo(4500);
    expect(convertArea(1, 'acre', 'kanal', 272.25).value).toBeCloseTo(8);
    expect(convertArea(1000, 'sqft', 'm2').value).toBeCloseTo(92.90304);
  });
});

describe('house planning cost', () => {
  const categories = [
    { id: 'foundation', label: 'Foundation', phase: 'grey' as const, materialRate: 100, labourRate: 50 },
    { id: 'paint', label: 'Paint', phase: 'finishing' as const, materialRate: 20, labourRate: 10 },
  ];
  it('separates phases, materials, labour and optional allowances', () => {
    const r = housePlan({ coveredAreaM2: 10, rateAreaUnit: 'm2', type: 'complete', mode: 'with-material', categories, contingencyPct: 10, overheadPct: 20 });
    expect(r.grey).toBe(1500);
    expect(r.finishing).toBe(300);
    expect(r.material).toBe(1200);
    expect(r.labour).toBe(600);
    expect(r.total).toBe(2220);
  });
  it('shows only labour for a grey structure contract', () => {
    const r = housePlan({ coveredAreaM2: 10, rateAreaUnit: 'm2', type: 'grey', mode: 'labour-only', categories });
    expect(r.total).toBe(500);
    expect(r.rows).toHaveLength(1);
  });
  it('returns the same total for equivalent square-foot and square-metre rates', () => {
    const sqftPlan = housePlan({ coveredAreaM2: 92.90304, rateAreaUnit: 'sqft', type: 'grey', mode: 'with-material', categories: [{ ...categories[0]!, materialRate: 10, labourRate: 5 }] });
    const metricPlan = housePlan({ coveredAreaM2: 92.90304, rateAreaUnit: 'm2', type: 'grey', mode: 'with-material', categories: [{ ...categories[0]!, materialRate: 107.6391041671, labourRate: 53.81955208355 }] });
    expect(sqftPlan.total).toBeCloseTo(metricPlan.total);
  });
});
