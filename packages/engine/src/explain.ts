/**
 * Every result carries `explain`: short lines that say how each number was
 * made. The UI shows them when a person taps a total ("how was this made?").
 * That is how people learn to trust the numbers.
 */
export type Explain = string[];

export interface Explained {
  explain: Explain;
}

/** Format a number for an explain line: up to 3 decimals, no trailing zeros. */
export function n(v: number, dp = 3): string {
  return Number(v.toFixed(dp)).toString();
}
