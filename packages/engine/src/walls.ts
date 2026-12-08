import { ceilUp, CEMENT_DENSITY_KG_M3, M3_PER_CFT, M_PER_FT, M_PER_IN, safe, wasteFactor } from './units.js';
import { type Explained, n } from './explain.js';

// ---------------------------------------------------------------------------
// Brick / block masonry
// ---------------------------------------------------------------------------

/** Units per m³ of finished wall, mortar joints included. */
export const BRICKS_PER_M3 = {
  /** 9 × 4.5 × 3 in brick, South Asia site rule of 13.5 per cft. */
  southAsiaStandard: 13.5 / M3_PER_CFT,
  /** 215 × 102.5 × 65 mm UK/EU brick with 10 mm joints. */
  ukMetric: 1 / (0.225 * 0.1125 * 0.075),
} as const;

export interface MasonryInput {
  lengthM: number;
  heightM: number;
  thicknessM: number;
  /** Doors, windows and other openings, m². */
  openingsM2?: number;
  /** Units per m³ of wall, joints included. */
  unitsPerM3?: number;
  /** Mortar mix, cement : sand. */
  mortarRatio?: [number, number];
  /** Dry mortar as a share of wall volume (0.30 = 30%). */
  dryMortarShare?: number;
  cementBagKg?: number;
  wastePct?: number;
}

export interface MasonryResult extends Explained {
  netAreaM2: number;
  netVolumeM3: number;
  units: number;
  dryMortarM3: number;
  cementKg: number;
  cementBags: number;
  sandM3: number;
}

export function masonry(input: MasonryInput): MasonryResult {
  const L = safe(input.lengthM);
  const H = safe(input.heightM);
  const T = safe(input.thicknessM);
  const openings = safe(input.openingsM2);
  const perM3 = safe(input.unitsPerM3, BRICKS_PER_M3.southAsiaStandard);
  const [rc0, rs0] = input.mortarRatio ?? [1, 6];
  const rc = Math.max(0.1, safe(rc0, 1));
  const rs = safe(rs0, 6);
  const share = safe(input.dryMortarShare, 0.3);
  const bagKg = Math.max(1, safe(input.cementBagKg, 50));
  const waste = safe(input.wastePct, 5);

  const gross = L * H;
  const netAreaM2 = Math.max(0, gross - openings);
  const netVolumeM3 = netAreaM2 * T;
  const units = ceilUp(netVolumeM3 * perM3 * wasteFactor(waste));
  const dryMortarM3 = netVolumeM3 * share;
  const cementM3 = (dryMortarM3 * rc) / (rc + rs);
  const sandM3 = (dryMortarM3 * rs) / (rc + rs);
  const cementKg = cementM3 * CEMENT_DENSITY_KG_M3;

  return {
    netAreaM2,
    netVolumeM3,
    units,
    dryMortarM3,
    cementKg,
    cementBags: ceilUp(cementKg / bagKg),
    sandM3,
    explain: [
      `Net wall = ${n(L)} × ${n(H)} − ${n(openings)} openings = ${n(netAreaM2)} m² × ${n(T)} m = ${n(netVolumeM3)} m³`,
      `Units = ${n(netVolumeM3)} m³ × ${n(perM3, 1)} per m³ × ${n(wasteFactor(waste))} = ${units}`,
      `Dry mortar = ${n(netVolumeM3)} × ${n(share)} = ${n(dryMortarM3)} m³, mix ${n(rc)}:${n(rs)}`,
      `Mortar cement = ${n(cementKg, 1)} kg; sand = ${n(sandM3)} m³`,
    ],
  };
}

// ---------------------------------------------------------------------------
// Timber stud wall framing (US / Canada / UK / Australia)
// ---------------------------------------------------------------------------

export interface FramingInput {
  lengthM: number;
  heightM: number;
  /** Stud spacing on centre, e.g. 16 in = 0.4064 m. */
  spacingM?: number;
  /** Width of each door / window opening, metres. */
  openingWidthsM?: number[];
  /** Plate thickness (1.5 in for 2x lumber). */
  plateThicknessM?: number;
  /** Plates: 1 bottom + 2 top = 3. */
  plates?: number;
  /** Corner and T-junction allowance as a share of base studs. */
  cornerShare?: number;
  /** Stock lengths you can buy, metres. */
  stockLengthsM?: number[];
  wastePct?: number;
}

export interface FramingResult extends Explained {
  baseStuds: number;
  totalStuds: number;
  studLengthM: number;
  studStockM: number;
  plateLengthM: number;
  plateStockPieces: number;
  headerLengthM: number;
}

const US_STOCK_FT = [8, 10, 12, 14, 16];

/**
 * v2.9 fixes: wall height now sets the stud length and stock size;
 * headers come from each opening's width (+ bearing, doubled), not 20% of the wall.
 */
export function wallFraming(input: FramingInput): FramingResult {
  const L = safe(input.lengthM);
  const H = safe(input.heightM, 8 * M_PER_FT);
  const s = Math.max(0.1, safe(input.spacingM, 16 * M_PER_IN));
  const openings = (input.openingWidthsM ?? []).map((w) => safe(w)).filter((w) => w > 0);
  const plateT = safe(input.plateThicknessM, 1.5 * M_PER_IN);
  const plates = Math.max(1, Math.round(safe(input.plates, 3)));
  const cornerShare = safe(input.cornerShare, 0.15);
  const stock = (input.stockLengthsM ?? US_STOCK_FT.map((f) => f * M_PER_FT)).slice().sort((a, b) => a - b);
  const waste = safe(input.wastePct, 10);

  const baseStuds = L > 0 ? ceilUp(L / s) + 1 : 0;
  const corners = ceilUp(baseStuds * cornerShare);
  const openingStuds = openings.length * 4; // 2 king + 2 jack per opening
  const totalStuds = ceilUp((baseStuds + corners + openingStuds) * wasteFactor(waste));

  const studLengthM = Math.max(0, H - plates * plateT);
  const studStockM = stock.find((x) => x >= studLengthM - 1e-9) ?? stock[stock.length - 1] ?? studLengthM;

  const plateLengthM = L * plates;
  const plateStock = stock[stock.length - 1] ?? 16 * M_PER_FT;
  const plateStockPieces = ceilUp((plateLengthM * wasteFactor(waste)) / plateStock);

  const bearing = 1.5 * M_PER_IN; // each jack stud carries the header
  const headerLengthM = openings.reduce((sum, w) => sum + (w + 2 * bearing) * 2, 0); // doubled header

  return {
    baseStuds,
    totalStuds,
    studLengthM,
    studStockM,
    plateLengthM,
    plateStockPieces,
    headerLengthM,
    explain: [
      `Base studs = ceil(${n(L)} ÷ ${n(s)}) + 1 = ${baseStuds}`,
      `+ ${corners} corner / junction studs + ${openingStuds} for ${openings.length} openings, × ${n(wasteFactor(waste))} = ${totalStuds}`,
      `Stud length = ${n(H)} m wall − ${plates} plates × ${n(plateT)} m = ${n(studLengthM)} m → buy ${n(studStockM)} m stock`,
      `Plates = ${n(L)} × ${plates} = ${n(plateLengthM)} m → ${plateStockPieces} pieces`,
      `Headers = Σ(opening + 2 × bearing) × 2 plies = ${n(headerLengthM)} m`,
    ],
  };
}

// ---------------------------------------------------------------------------
// Drywall / gypsum board
// ---------------------------------------------------------------------------

export interface DrywallInput {
  lengthM: number;
  heightM: number;
  bothSides?: boolean;
  openingsM2?: number;
  /** Sheet area, m² (4 × 8 ft = 2.973 m², 1.2 × 2.4 m = 2.88 m²). */
  sheetAreaM2?: number;
  screwsPerSheet?: number;
  wastePct?: number;
}

export interface DrywallResult extends Explained {
  boardAreaM2: number;
  sheets: number;
  screws: number;
  mudBuckets: number;
  tapeRolls: number;
}

export function drywall(input: DrywallInput): DrywallResult {
  const L = safe(input.lengthM);
  const H = safe(input.heightM);
  const sides = input.bothSides === false ? 1 : 2;
  const openings = safe(input.openingsM2);
  const sheetArea = Math.max(0.1, safe(input.sheetAreaM2, 32 * 0.09290304));
  const screwsPer = safe(input.screwsPerSheet, 32);
  const waste = safe(input.wastePct, 10);

  const oneSide = Math.max(0, L * H - openings);
  const boardAreaM2 = oneSide * sides;
  const sheets = ceilUp((boardAreaM2 * wasteFactor(waste)) / sheetArea);

  return {
    boardAreaM2,
    sheets,
    screws: sheets * screwsPer,
    mudBuckets: sheets > 0 ? Math.max(1, ceilUp(sheets * 0.06)) : 0,
    tapeRolls: sheets > 0 ? Math.max(1, ceilUp(sheets / 20)) : 0,
    explain: [
      `Board area = (${n(L)} × ${n(H)} − ${n(openings)}) × ${sides} side(s) = ${n(boardAreaM2)} m²`,
      `Sheets = ${n(boardAreaM2)} × ${n(wasteFactor(waste))} ÷ ${n(sheetArea)} m² = ${sheets}`,
    ],
  };
}
