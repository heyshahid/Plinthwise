import { describe, expect, it } from 'vitest';
import { estimateTotals } from '../src/index.js';

describe('estimateTotals', () => {
  it('adds lines and tax', () => {
    const r = estimateTotals([{ label: 'Concrete', qty: 2.5, rate: 100 }, { label: 'Bricks', qty: 1000, rate: 0.5 }], 10);
    expect(r.subtotal).toBe(750);
    expect(r.tax).toBeCloseTo(75);
    expect(r.total).toBeCloseTo(825);
    expect(r.lines[1]?.amount).toBe(500);
  });
  it('treats bad input as zero and handles an empty estimate', () => {
    expect(estimateTotals([{ label: 'x', qty: NaN, rate: -5 }], NaN).total).toBe(0);
    expect(estimateTotals([]).total).toBe(0);
  });
});
