import { M2_PER_SQFT, safe } from './units.js';
import { type Explained, n } from './explain.js';

export type AreaUnit = 'm2' | 'sqft' | 'sqyd' | 'marla' | 'kanal' | 'acre' | 'hectare';
export type MarlaSize = 272.25 | 225;

const SQFT_PER_UNIT: Record<AreaUnit, (marla: MarlaSize) => number> = {
  m2: () => 1 / M2_PER_SQFT,
  sqft: () => 1,
  sqyd: () => 9,
  marla: marla => marla,
  kanal: marla => marla * 20,
  acre: () => 43560,
  hectare: () => 10000 / M2_PER_SQFT,
};

/** Converts through square metres, including the selected local marla definition. */
export function convertArea(value: number, from: AreaUnit, to: AreaUnit, marlaSize: MarlaSize = 272.25): Explained & { areaM2: number; value: number } {
  const areaM2 = safe(value) * SQFT_PER_UNIT[from](marlaSize) * M2_PER_SQFT;
  const result = areaM2 / (SQFT_PER_UNIT[to](marlaSize) * M2_PER_SQFT);
  return { areaM2, value: result, explain: [`${n(value)} ${from} = ${n(areaM2, 4)} m²`, `${n(areaM2, 4)} m² = ${n(result, 4)} ${to}`, `1 marla = ${marlaSize} sq ft; 1 kanal = 20 marla.`] };
}

export type CostPhase = 'grey' | 'finishing';
export type CostCategory = { id: string; label: string; phase: CostPhase; materialRate: number; labourRate: number };
export type HousePlanInput = {
  coveredAreaM2: number;
  rateAreaUnit: 'm2' | 'sqft';
  type: 'grey' | 'complete';
  mode: 'with-material' | 'labour-only';
  categories: CostCategory[];
  contingencyPct?: number;
  overheadPct?: number;
};

/** Planning total from the user's own per-area rates. No built-in prices or quantities. */
export function housePlan(input: HousePlanInput): Explained & {
  rows: (CostCategory & { material: number; labour: number; total: number })[];
  material: number; labour: number; grey: number; finishing: number;
  base: number; contingency: number; overhead: number; total: number; perM2: number; perRateUnit: number;
} {
  const area = safe(input.coveredAreaM2);
  const rateArea = input.rateAreaUnit === 'sqft' ? area / M2_PER_SQFT : area;
  const rows = input.categories.filter(c => input.type === 'complete' || c.phase === 'grey').map(c => {
    const material = input.mode === 'labour-only' ? 0 : rateArea * safe(c.materialRate);
    const labour = rateArea * safe(c.labourRate);
    return { ...c, material, labour, total: material + labour };
  });
  const material = rows.reduce((sum, row) => sum + row.material, 0);
  const labour = rows.reduce((sum, row) => sum + row.labour, 0);
  const grey = rows.filter(row => row.phase === 'grey').reduce((sum, row) => sum + row.total, 0);
  const finishing = rows.filter(row => row.phase === 'finishing').reduce((sum, row) => sum + row.total, 0);
  const base = material + labour;
  const contingency = base * safe(input.contingencyPct) / 100;
  const overhead = material * safe(input.overheadPct) / 100;
  const total = base + contingency + overhead;
  return {
    rows, material, labour, grey, finishing, base, contingency, overhead, total,
    perM2: area ? total / area : 0,
    perRateUnit: rateArea ? total / rateArea : 0,
    explain: [
      `Covered area = ${n(area, 4)} m²`,
      ...rows.map(row => `${row.label}: ${n(rateArea, 2)} ${input.rateAreaUnit} × material ${n(row.materialRate, 2)} + labour ${n(row.labourRate, 2)} per ${input.rateAreaUnit} = ${n(row.total, 2)}`),
      `Base = material ${n(material, 2)} + labour ${n(labour, 2)} = ${n(base, 2)}`,
      `Contingency = ${n(input.contingencyPct || 0)}% of base = ${n(contingency, 2)}`,
      `Overhead = ${n(input.overheadPct || 0)}% of materials = ${n(overhead, 2)}`,
      `Planning total = ${n(total, 2)}`,
    ],
  };
}
