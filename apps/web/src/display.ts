import { M2_PER_MARLA, M3_PER_YD3, M_PER_FT, M_PER_IN, toCft, toSqft } from '@plinthwise/engine';
import type { Project } from './db';

/** Unit labels and conversions for one project. The engine stays SI; these only translate at the edges. */
export function projectUnits(project: Project) {
  const imperial = project.units === 'imperial';
  const area = project.areaUnit || (imperial ? 'sqft' : 'm2');
  const volume = project.volumeUnit || (imperial ? 'yd3' : 'm3');
  return {
    lengthLabel: imperial ? 'ft' : 'm',
    thicknessLabel: imperial ? 'in' : 'mm',
    /** Typed length → metres. */
    length: (v: number) => (imperial ? v * M_PER_FT : v),
    /** Typed thickness → metres. */
    thickness: (v: number) => (imperial ? v * M_PER_IN : v / 1000),
    areaLabel: area === 'sqft' ? 'sq ft' : area === 'marla' ? 'marla' : 'm²',
    area: (m2: number) => (area === 'sqft' ? toSqft(m2) : area === 'marla' ? m2 / M2_PER_MARLA : m2),
    volumeLabel: volume === 'cft' ? 'cu ft' : volume === 'yd3' ? 'yd³' : 'm³',
    volume: (m3: number) => (volume === 'cft' ? toCft(m3) : volume === 'yd3' ? m3 / M3_PER_YD3 : m3),
    imperial,
  };
}

export function formatMoney(project: Project, value: number, currency: string) {
  const locale = project.moneyFormat === 'lakh-crore' ? 'en-IN' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function formatNumber(value: number, dp = 2) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: dp }).format(value);
}
