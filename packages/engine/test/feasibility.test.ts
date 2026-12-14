import { describe, expect, it } from 'vitest';
import { crewRate, feasibility, hireCost } from '../src/index.js';

describe('feasibility', () => {
  it('multiplies area by the builder rate and splits by trade', () => {
    const r = feasibility({ areaM2: 200, ratePerM2: 50000, contingencyPct: 10, shares: [
      { name: 'Grey structure', percent: 60 }, { name: 'Finishes', percent: 40 },
    ] });
    expect(r.base).toBe(10_000_000);
    expect(r.contingency).toBe(1_000_000);
    expect(r.total).toBe(11_000_000);
    expect(r.trades[0]!.amount).toBe(6_000_000);
    expect(r.trades[1]!.amount).toBe(4_000_000);
    expect(r.explain.length).toBeGreaterThan(0);
  });
  it('rescales shares that do not add to 100', () => {
    const r = feasibility({ areaM2: 10, ratePerM2: 10, shares: [{ name: 'A', percent: 30 }, { name: 'B', percent: 30 }] });
    expect(r.sharesTyped).toBe(60);
    expect(r.trades[0]!.percent).toBeCloseTo(50);
    expect(r.trades[0]!.amount).toBeCloseTo(50);
    expect(r.explain.some(e => e.includes('scaled'))).toBe(true);
  });
  it('gives zero with no rate (never invents one)', () => {
    expect(feasibility({ areaM2: 100, ratePerM2: 0, shares: [{ name: 'All', percent: 100 }] }).total).toBe(0);
  });
});

describe('labour', () => {
  it('adds payroll burden and works out a day', () => {
    const r = crewRate({ baseHourly: 48, burdenPct: 22, hoursPerDay: 8 });
    expect(r.hourly).toBeCloseTo(58.56);
    expect(r.daily).toBeCloseTo(468.48);
  });
  it('prices a hire', () => {
    expect(hireCost({ rate: 285, quantity: 3, units: 2 }).total).toBe(1710);
  });
});
