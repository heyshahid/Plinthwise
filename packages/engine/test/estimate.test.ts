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
  it('ensures rounded line amounts sum to subtotal and subtotal + tax === total', () => {
    const r = estimateTotals(
      [
        { label: 'Concrete', qty: 23.3333, rate: 150 },
        { label: 'Wall', qty: 940.123, rate: 12.11 },
        { label: 'Tiles', qty: 300.456, rate: 15.77 },
      ],
      10,
    );
    const lineSum = Math.round(r.lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
    expect(r.subtotal).toBe(lineSum);
    expect(Math.round((r.subtotal + r.tax) * 100) / 100).toBe(r.total);
  });
});
