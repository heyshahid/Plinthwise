import { safe } from './units.js';
import { type Explained, n } from './explain.js';

export interface MaterialContribution {
  concreteM3?: number;
  cementBags?: number;
  sandM3?: number;
  aggregateM3?: number;
  waterL?: number;
  bricks?: number;
  steelKg?: number;
  steelStockBars?: number;
  studs?: number;
  drywallSheets?: number;
  tiles?: number;
  tileBoxes?: number;
  paintL?: number;
  wireM?: number;
}

export interface MaterialSummary extends Explained {
  concreteM3: number;
  cementBags: number;
  sandM3: number;
  aggregateM3: number;
  waterL: number;
  bricks: number;
  steelKg: number;
  steelStockBars: number;
  studs: number;
  drywallSheets: number;
  tiles: number;
  tileBoxes: number;
  paintL: number;
  wireM: number;
  hasAny: boolean;
}

/**
 * Consolidates bulk materials across every calculated line in a project
 * into one procurement sheet (SI units inside; converted at the edges for display).
 */
export function aggregateMaterials(contributions: MaterialContribution[]): MaterialSummary {
  const sum = (pick: (c: MaterialContribution) => number | undefined) =>
    contributions.reduce((acc, c) => acc + safe(pick(c) ?? 0), 0);

  const concreteM3 = sum(c => c.concreteM3);
  const cementBags = Math.ceil(sum(c => c.cementBags));
  const sandM3 = sum(c => c.sandM3);
  const aggregateM3 = sum(c => c.aggregateM3);
  const waterL = Math.ceil(sum(c => c.waterL));
  const bricks = Math.ceil(sum(c => c.bricks));
  const steelKg = sum(c => c.steelKg);
  const steelStockBars = Math.ceil(sum(c => c.steelStockBars));
  const studs = Math.ceil(sum(c => c.studs));
  const drywallSheets = Math.ceil(sum(c => c.drywallSheets));
  const tiles = Math.ceil(sum(c => c.tiles));
  const tileBoxes = Math.ceil(sum(c => c.tileBoxes));
  const paintL = sum(c => c.paintL);
  const wireM = sum(c => c.wireM);

  const hasAny =
    concreteM3 > 0 ||
    cementBags > 0 ||
    sandM3 > 0 ||
    aggregateM3 > 0 ||
    bricks > 0 ||
    steelKg > 0 ||
    studs > 0 ||
    drywallSheets > 0 ||
    tiles > 0 ||
    paintL > 0 ||
    wireM > 0;

  const explain: string[] = [];
  if (concreteM3 > 0) explain.push(`Total concrete (gross) = ${n(concreteM3)} m³`);
  if (steelKg > 0) explain.push(`Total rebar = ${n(steelKg)} kg (${steelStockBars} stock bars)`);
  if (bricks > 0) explain.push(`Total bricks/blocks = ${bricks}`);
  if (cementBags > 0) explain.push(`Total cement = ${cementBags} bags`);
  if (sandM3 > 0) explain.push(`Total sand = ${n(sandM3)} m³`);
  if (aggregateM3 > 0) explain.push(`Total aggregate / bajri = ${n(aggregateM3)} m³`);
  if (studs > 0) explain.push(`Total framing studs = ${studs}; drywall sheets = ${drywallSheets}`);
  if (tiles > 0) explain.push(`Total tiles = ${tiles}${tileBoxes > 0 ? ` (${tileBoxes} boxes)` : ''}`);
  if (paintL > 0) explain.push(`Total paint = ${n(paintL, 1)} L`);
  if (wireM > 0) explain.push(`Estimated electrical wire = ${n(wireM, 0)} m`);

  return {
    concreteM3,
    cementBags,
    sandM3,
    aggregateM3,
    waterL,
    bricks,
    steelKg,
    steelStockBars,
    studs,
    drywallSheets,
    tiles,
    tileBoxes,
    paintL,
    wireM,
    hasAny,
    explain,
  };
}
