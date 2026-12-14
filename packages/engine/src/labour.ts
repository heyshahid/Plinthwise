import { safe } from './units.js';
import { type Explained, n } from './explain.js';

export interface CrewRateInput {
  /** Base wage per hour, in the project's money. */
  baseHourly: number;
  /** Payroll costs on top of wages (taxes, insurance, benefits), percent. */
  burdenPct?: number;
  /** Paid hours in one working day. */
  hoursPerDay?: number;
}

export interface CrewRateResult extends Explained { hourly: number; daily: number }

/** What one worker really costs per hour and per day, once payroll costs are added. */
export function crewRate(input: CrewRateInput): CrewRateResult {
  const base = Math.max(0, safe(input.baseHourly));
  const burden = Math.max(0, safe(input.burdenPct, 0));
  const hours = Math.max(0, safe(input.hoursPerDay, 8));
  const hourly = base * (1 + burden / 100);
  const daily = hourly * hours;
  return {
    hourly, daily,
    explain: [
      `Per hour = ${n(base)} × (1 + ${n(burden)}%) = ${n(hourly)}`,
      `Per day = ${n(hourly)} × ${n(hours)} h = ${n(daily)}`,
    ],
  };
}

/** Cost of a crew or a machine for a stretch of work. */
export function hireCost(input: { rate: number; quantity: number; units?: number }): Explained & { total: number } {
  const rate = Math.max(0, safe(input.rate));
  const qty = Math.max(0, safe(input.quantity));
  const units = Math.max(1, Math.round(safe(input.units, 1)));
  const total = rate * qty * units;
  return { total, explain: [`Cost = ${n(rate)} × ${n(qty)} × ${units} = ${n(total)}`] };
}
