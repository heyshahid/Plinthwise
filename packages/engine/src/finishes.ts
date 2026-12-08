import { ceilUp, CEMENT_DENSITY_KG_M3, safe, wasteFactor } from './units.js';
import { type Explained, n } from './explain.js';

// ---------------------------------------------------------------------------
// Cement plaster (render)
// ---------------------------------------------------------------------------

export interface PlasterInput {
  areaM2: number;
  /** Coat thickness, e.g. 0.012 m (12 mm). */
  thicknessM: number;
  /** Cement : sand, e.g. [1, 4]. */
  ratio?: [number, number];
  /** Dry volume per wet volume: voids in sand and filling joints (1.27 is the usual site figure). */
  dryFactor?: number;
  cementBagKg?: number;
  wastePct?: number;
}

export interface PlasterResult extends Explained {
  wetM3: number;
  dryM3: number;
  cementKg: number;
  cementBags: number;
  sandM3: number;
}

export function plaster(input: PlasterInput): PlasterResult {
  const area = safe(input.areaM2);
  const t = safe(input.thicknessM);
  const [c0, s0] = input.ratio ?? [1, 4];
  const c = Math.max(0.1, safe(c0, 1));
  const s = safe(s0, 4);
  const dryFactor = Math.max(1, safe(input.dryFactor, 1.27));
  const bagKg = Math.max(1, safe(input.cementBagKg, 50));
  const waste = safe(input.wastePct, 5);
  const wetM3 = area * t;
  const dryM3 = wetM3 * dryFactor * wasteFactor(waste);
  const cementM3 = (dryM3 * c) / (c + s);
  const cementKg = cementM3 * CEMENT_DENSITY_KG_M3;
  const cementBags = ceilUp(cementKg / bagKg);
  const sandM3 = (dryM3 * s) / (c + s);
  return {
    wetM3, dryM3, cementKg, cementBags, sandM3,
    explain: [
      `Wet mortar = ${n(area)} m² × ${n(t)} m = ${n(wetM3)} m³`,
      `Dry mortar = ${n(wetM3)} × ${n(dryFactor)} × ${n(wasteFactor(waste))} (${n(waste)}% waste) = ${n(dryM3)} m³`,
      `Cement = ${n(dryM3)} × ${n(c)}/${n(c + s)} × ${CEMENT_DENSITY_KG_M3} kg/m³ = ${n(cementKg, 1)} kg → ${cementBags} bags of ${n(bagKg)} kg`,
      `Sand = ${n(dryM3)} × ${n(s)}/${n(c + s)} = ${n(sandM3)} m³`,
    ],
  };
}

// ---------------------------------------------------------------------------
// Floor and wall tiles
// ---------------------------------------------------------------------------

export interface TileInput {
  areaM2: number;
  tileLengthM: number;
  tileWidthM: number;
  /** Tiles per box; leave out if sold loose. */
  perBox?: number;
  wastePct?: number;
}

export interface TileResult extends Explained {
  tiles: number;
  boxes: number;
}

export function tiles(input: TileInput): TileResult {
  const area = safe(input.areaM2);
  const tileArea = safe(input.tileLengthM) * safe(input.tileWidthM);
  const waste = safe(input.wastePct, 10);
  const tilesNeeded = tileArea > 0 ? ceilUp((area / tileArea) * wasteFactor(waste)) : 0;
  const perBox = Math.round(safe(input.perBox));
  const boxes = perBox > 0 ? ceilUp(tilesNeeded / perBox) : 0;
  return {
    tiles: tilesNeeded,
    boxes,
    explain: [
      `One tile = ${n(safe(input.tileLengthM))} m × ${n(safe(input.tileWidthM))} m = ${n(tileArea, 4)} m²`,
      `Tiles = ${n(area)} m² ÷ ${n(tileArea, 4)} m² × ${n(wasteFactor(waste))} (${n(waste)}% waste, cuts and breakage) = ${tilesNeeded}`,
      ...(perBox > 0 ? [`Boxes = ${tilesNeeded} ÷ ${perBox} per box = ${boxes}`] : []),
    ],
  };
}

// ---------------------------------------------------------------------------
// Electrical points
// ---------------------------------------------------------------------------

export interface PointsInput {
  points: number;
  /** Planning allowance of wire per point, in metres. Real runs depend on the layout. */
  wirePerPointM?: number;
  wastePct?: number;
}

export interface PointsResult extends Explained {
  points: number;
  wireM: number;
}

/** Electrical work priced per point (light, fan, socket, switch). Wire length is a rough allowance. */
export function electricalPoints(input: PointsInput): PointsResult {
  const points = Math.round(safe(input.points));
  const per = safe(input.wirePerPointM, 15);
  const waste = safe(input.wastePct, 5);
  const wireM = points * per * wasteFactor(waste);
  return {
    points,
    wireM,
    explain: [
      `Points = ${points}`,
      `Wire (planning allowance) = ${points} × ${n(per)} m × ${n(wasteFactor(waste))} = ${n(wireM, 1)} m — check against the drawing`,
    ],
  };
}
