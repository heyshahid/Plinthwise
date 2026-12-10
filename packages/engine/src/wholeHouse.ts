import { safe } from './units.js';
import { type Explained, n } from './explain.js';

export type HouseScope = 'turnkey' | 'grey' | 'finishing';
export type HouseTier = 'economy' | 'standard' | 'luxury';

export interface WholeHouseInput {
  /** Plot footprint area in m² (used for excavation, foundation, roof waterproofing). */
  footprintM2: number;
  /** Total covered floor area across all levels in m². */
  coveredAreaM2: number;
  /** Whether a basement is included (increases excavation, retaining walls, waterproofing). */
  hasBasement?: boolean;
  /** Scope of works to generate. */
  scope: HouseScope;
  /** Quality specification tier. */
  tier: HouseTier;
  /** Country code for indicative native-currency starter rates (labeled "estimate"). */
  country: string;
  /** Whether display/pricing uses imperial units (sq ft, yd³, lb). */
  imperial: boolean;
}

export type GeneratedWorkKind =
  | 'slab'
  | 'steel'
  | 'wall'
  | 'plaster'
  | 'tiles'
  | 'paint'
  | 'electric'
  | 'custom';

export interface GeneratedBoqItem {
  phase: string;
  kind: GeneratedWorkKind;
  label: string;
  lengthM: number;
  widthM: number;
  thicknessM: number;
  openingsM2?: number;
  coats?: number;
  wastePct: number;
  /** Indicative regional benchmark rate in the project's pricing unit (labeled "estimate"). */
  indicativeRate: number;
  params?: {
    tileLengthM?: number;
    tileWidthM?: number;
    perBox?: number;
    bar?: string;
    spacingM?: number;
    layers?: number;
    points?: number;
    qty?: number;
    unitLabel?: string;
    section?: string;
  };
}

export interface WholeHouseResult extends Explained {
  items: GeneratedBoqItem[];
  coveredAreaM2: number;
  footprintM2: number;
}

const TIER_MULT: Record<HouseTier, number> = {
  economy: 0.78,
  standard: 1.0,
  luxury: 1.42,
};

/**
 * Native indicative benchmark rates per country in each region's own currency.
 * Never converted via exchange rates (Golden Rule 5) and labeled "estimate" in UI (Golden Rule 6).
 */
interface RegionalBenchmarks {
  slabPerUnit: number;     // per yd³ (imperial) or per m³ (metric) or per cft (PK/IN)
  steelPerUnit: number;    // per lb (imperial) or per kg (metric)
  wallPerArea: number;     // per sq ft (US/PK/IN) or per m² (metric)
  plasterPerArea: number;
  tilesPerArea: number;
  paintPerArea: number;
  electricPerPoint: number;
  /** Per m² of covered area (converted cleanly to lump or area unit) */
  approvalsPerM2: number;
  excavationPerM3: number;
  foundationExtraPerM2: number;
  waterproofingPerM2: number;
  plumbingRoughPerM2: number;
  doorsWoodPerM2: number;
  windowsPerM2: number;
  ceilingPerM2: number;
  sanitaryPerM2: number;
  metalworkPerM2: number;
  labourPerM2: number;
}

const BENCHMARKS: Record<string, RegionalBenchmarks> = {
  // Pakistan (PKR): area in sq ft, volume in cft, weight in kg
  PK: {
    slabPerUnit: 520,        // PKR / cft RCC
    steelPerUnit: 270,       // PKR / kg Grade-60
    wallPerArea: 460,        // PKR / sq ft 9" masonry
    plasterPerArea: 115,     // PKR / sq ft
    tilesPerArea: 420,       // PKR / sq ft supply + bond
    paintPerArea: 95,        // PKR / sq ft
    electricPerPoint: 3200,  // PKR / point incl. conduit & cable
    approvalsPerM2: 1400,
    excavationPerM3: 1150,
    foundationExtraPerM2: 6500,
    waterproofingPerM2: 1850,
    plumbingRoughPerM2: 1750,
    doorsWoodPerM2: 6200,
    windowsPerM2: 2450,
    ceilingPerM2: 1550,
    sanitaryPerM2: 3300,
    metalworkPerM2: 1950,
    labourPerM2: 9600,
  },
  // India (INR): area in sq ft, volume in cft, weight in kg
  IN: {
    slabPerUnit: 210,
    steelPerUnit: 72,
    wallPerArea: 185,
    plasterPerArea: 48,
    tilesPerArea: 165,
    paintPerArea: 38,
    electricPerPoint: 1250,
    approvalsPerM2: 600,
    excavationPerM3: 450,
    foundationExtraPerM2: 2600,
    waterproofingPerM2: 750,
    plumbingRoughPerM2: 720,
    doorsWoodPerM2: 2400,
    windowsPerM2: 980,
    ceilingPerM2: 680,
    sanitaryPerM2: 1350,
    metalworkPerM2: 780,
    labourPerM2: 3800,
  },
  // UAE (AED): metric m², m³, kg
  AE: {
    slabPerUnit: 460,
    steelPerUnit: 3.1,
    wallPerArea: 135,
    plasterPerArea: 42,
    tilesPerArea: 165,
    paintPerArea: 32,
    electricPerPoint: 240,
    approvalsPerM2: 120,
    excavationPerM3: 65,
    foundationExtraPerM2: 420,
    waterproofingPerM2: 145,
    plumbingRoughPerM2: 180,
    doorsWoodPerM2: 420,
    windowsPerM2: 210,
    ceilingPerM2: 135,
    sanitaryPerM2: 260,
    metalworkPerM2: 165,
    labourPerM2: 680,
  },
  // United States (USD): imperial sq ft, yd³, lb
  US: {
    slabPerUnit: 175,
    steelPerUnit: 1.15,
    wallPerArea: 18,
    plasterPerArea: 6.5,
    tilesPerArea: 14,
    paintPerArea: 3.8,
    electricPerPoint: 185,
    approvalsPerM2: 48,
    excavationPerM3: 42,
    foundationExtraPerM2: 165,
    waterproofingPerM2: 52,
    plumbingRoughPerM2: 78,
    doorsWoodPerM2: 185,
    windowsPerM2: 95,
    ceilingPerM2: 58,
    sanitaryPerM2: 115,
    metalworkPerM2: 68,
    labourPerM2: 390,
  },
  // United Kingdom (GBP): metric m², m³, kg
  GB: {
    slabPerUnit: 165,
    steelPerUnit: 1.45,
    wallPerArea: 115,
    plasterPerArea: 28,
    tilesPerArea: 85,
    paintPerArea: 18,
    electricPerPoint: 110,
    approvalsPerM2: 42,
    excavationPerM3: 38,
    foundationExtraPerM2: 155,
    waterproofingPerM2: 48,
    plumbingRoughPerM2: 68,
    doorsWoodPerM2: 165,
    windowsPerM2: 88,
    ceilingPerM2: 52,
    sanitaryPerM2: 98,
    metalworkPerM2: 60,
    labourPerM2: 340,
  },
};

function getBenchmark(country: string): RegionalBenchmarks {
  return BENCHMARKS[country] ?? BENCHMARKS.US!;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Generates a full 12-phase residential BOQ starter from footprint & covered area (SI units).
 * Uses Plinthwise's own engine kinds (slab, steel, wall, plaster, tiles, paint, electric)
 * plus structured custom lines for excavation, foundation, MEP, woodwork, ceiling & handover.
 */
export function wholeHouseTemplate(input: WholeHouseInput): WholeHouseResult {
  const footprintM2 = Math.max(10, safe(input.footprintM2));
  const coveredAreaM2 = Math.max(footprintM2, safe(input.coveredAreaM2));
  const hasBasement = Boolean(input.hasBasement);
  const mult = TIER_MULT[input.tier];
  const b = getBenchmark(input.country);

  const includeGrey = input.scope === 'turnkey' || input.scope === 'grey';
  const includeFinish = input.scope === 'turnkey' || input.scope === 'finishing';

  // Equivalent rectangular dimensions in metres for slab/mesh/tiles/walls
  const sideM = r2(Math.sqrt(coveredAreaM2));
  const wallLengthM = r2(coveredAreaM2 * 0.72); // ~0.72 m wall run per m² covered area
  const storeyHeightM = 3.05; // 10 ft standard clear height
  const openingsM2 = r2(wallLengthM * storeyHeightM * 0.16); // ~16% doors & windows
  const points = Math.max(12, Math.round(coveredAreaM2 * 0.75)); // ~0.75 electrical points / m²

  const items: GeneratedBoqItem[] = [];

  if (includeGrey) {
    // Phase 00: Pre-Construction & Approvals
    items.push({
      phase: '00 Pre-Construction',
      kind: 'custom',
      label: '00 · Soil Test, Drawings, NOC & Site Setup',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.approvalsPerM2 * coveredAreaM2),
      params: { qty: 1, unitLabel: 'lump sum', section: '00 Pre-Construction & Approvals' },
    });

    // Phase 01: Excavation & Earthwork
    const excDepthM = hasBasement ? 3.4 : 1.25;
    const excVolM3 = r2(footprintM2 * excDepthM);
    items.push({
      phase: '01 Excavation',
      kind: 'custom',
      label: hasBasement
        ? '01 · Basement Excavation, Anti-Termite & Backfilling'
        : '01 · Foundation Excavation, Anti-Termite & Backfilling',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.excavationPerM3),
      params: { qty: excVolM3, unitLabel: 'm³', section: '01 Excavation & Earthwork' },
    });

    // Phase 02: Foundation, DPC & Plinth
    items.push({
      phase: '02 Foundation & Plinth',
      kind: 'custom',
      label: hasBasement
        ? '02 · Raft Foundation, Retaining Wall, DPC & Plinth Beam'
        : '02 · Lean PCC, Footings, DPC & Plinth Beam',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.foundationExtraPerM2 * (hasBasement ? 1.55 : 1) * footprintM2),
      params: { qty: 1, unitLabel: 'lump sum', section: '02 Foundation & Plinth' },
    });

    // Phase 03: Superstructure — RCC Slabs (uses Plinthwise slab engine)
    items.push({
      phase: '03 Superstructure',
      kind: 'slab',
      label: '03 · RCC Roof Slabs, Beams & Lintels (150 mm eq.)',
      lengthM: sideM,
      widthM: sideM,
      thicknessM: 0.15,
      wastePct: 5,
      indicativeRate: r2(b.slabPerUnit),
    });

    // Phase 03: Superstructure — Steel Rebar Mesh (uses Plinthwise rebar engine)
    items.push({
      phase: '03 Superstructure',
      kind: 'steel',
      label: '03 · Structural Steel / Rebar (Slabs, Columns & Beams)',
      lengthM: sideM,
      widthM: sideM,
      thicknessM: 0,
      wastePct: 5,
      indicativeRate: r2(b.steelPerUnit),
      params: {
        bar: input.imperial ? 'astm:4' : 'metric:12',
        spacingM: 0.15,
        layers: hasBasement ? 2 : 1,
      },
    });

    // Phase 03: Superstructure — Brick / Block Masonry Walls (uses Plinthwise masonry engine)
    items.push({
      phase: '03 Superstructure',
      kind: 'wall',
      label: '03 · Masonry Walls (Load-Bearing & Partitions)',
      lengthM: wallLengthM,
      widthM: storeyHeightM,
      thicknessM: 0.2286, // 9 inch standard wall
      openingsM2,
      wastePct: 5,
      indicativeRate: r2(b.wallPerArea),
    });

    // Phase 04: Plaster & Roof Waterproofing
    items.push({
      phase: '04 Plaster & Waterproofing',
      kind: 'plaster',
      label: '04 · Internal & External Cement Plaster (1:4 Mix)',
      lengthM: r2(wallLengthM * 1.9), // both faces
      widthM: storeyHeightM,
      thicknessM: 0.012,
      openingsM2: r2(openingsM2 * 1.9),
      wastePct: 5,
      indicativeRate: r2(b.plasterPerArea),
    });

    items.push({
      phase: '04 Plaster & Waterproofing',
      kind: 'custom',
      label: '04 · Roof Bitumen Waterproofing, Insulation & Bath Seal',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.waterproofingPerM2 * footprintM2),
      params: { qty: 1, unitLabel: 'lump sum', section: '04 Plaster & Waterproofing' },
    });

    // Phase 05: Hidden MEP Rough-In
    items.push({
      phase: '05 MEP Rough-In',
      kind: 'custom',
      label: '05 · Concealed Plumbing (PPRC/UPVC), Gas & AC Piping',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.plumbingRoughPerM2 * coveredAreaM2),
      params: { qty: 1, unitLabel: 'lump sum', section: '05 MEP Rough-In' },
    });
  }

  if (includeFinish) {
    // Phase 06: Flooring, Tiles & Marble (uses Plinthwise tiles engine)
    const tileSideM = r2(Math.sqrt(coveredAreaM2 * 1.15)); // floors + bath walls
    items.push({
      phase: '06 Flooring & Tiling',
      kind: 'tiles',
      label: '06 · Porcelain / Ceramic Floor & Washroom Wall Tiles',
      lengthM: tileSideM,
      widthM: tileSideM,
      thicknessM: 0,
      wastePct: 10,
      indicativeRate: r2(b.tilesPerArea * mult),
      params: { tileLengthM: 0.6, tileWidthM: 0.6, perBox: 4 },
    });

    // Phase 07: Doors, Windows & Woodwork
    items.push({
      phase: '07 Doors, Windows & Wood',
      kind: 'custom',
      label: '07 · Doors, Frames (Chaukhat), Kitchen Cabinets & Wardrobes',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.doorsWoodPerM2 * mult * coveredAreaM2),
      params: { qty: 1, unitLabel: 'lump sum', section: '07 Doors, Windows & Woodwork' },
    });

    items.push({
      phase: '07 Doors, Windows & Wood',
      kind: 'custom',
      label: '07 · Aluminum / UPVC Windows, Tempered Glass & Fly Mesh',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.windowsPerM2 * mult * coveredAreaM2),
      params: { qty: 1, unitLabel: 'lump sum', section: '07 Doors, Windows & Woodwork' },
    });

    // Phase 08: False Ceiling & Interior Detailing
    items.push({
      phase: '08 False Ceiling',
      kind: 'custom',
      label: '08 · POP / Gypsum False Ceiling, Coves & Media Wall',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.ceilingPerM2 * mult * coveredAreaM2),
      params: { qty: 1, unitLabel: 'lump sum', section: '08 False Ceiling' },
    });

    // Phase 09: Paint, Putty & Facade (uses Plinthwise paint engine)
    items.push({
      phase: '09 Paint & Facade',
      kind: 'paint',
      label: '09 · Interior Emulsion, Putty, Primer & Exterior Weather Shield',
      lengthM: r2(wallLengthM * 2.1),
      widthM: storeyHeightM,
      thicknessM: 0,
      openingsM2: r2(openingsM2 * 2),
      coats: input.tier === 'luxury' ? 3 : 2,
      wastePct: 5,
      indicativeRate: r2(b.paintPerArea * mult),
    });

    // Phase 10: Final MEP Fixtures (Electrical uses Plinthwise electric engine)
    items.push({
      phase: '10 MEP Fixtures',
      kind: 'electric',
      label: '10 · Electrical Wiring, Breakers, Switches, Lights & Fans',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 5,
      indicativeRate: r2(b.electricPerPoint * mult),
      params: { points },
    });

    items.push({
      phase: '10 MEP Fixtures',
      kind: 'custom',
      label: '10 · Sanitary Ware, Mixers, Showers, Geysers & Water Pump',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.sanitaryPerM2 * mult * coveredAreaM2),
      params: { qty: 1, unitLabel: 'lump sum', section: '10 Final MEP Fixtures' },
    });

    // Phase 11: Metalwork & External Handover
    items.push({
      phase: '11 External & Handover',
      kind: 'custom',
      label: '11 · Main Gate, Stair Railings, Porch Pavers & Deep Clean',
      lengthM: 0,
      widthM: 0,
      thicknessM: 0,
      wastePct: 0,
      indicativeRate: r2(b.metalworkPerM2 * mult * coveredAreaM2),
      params: { qty: 1, unitLabel: 'lump sum', section: '11 External & Handover' },
    });
  }

  // Phase 12: Labour & Supervision
  const labourFactor = input.scope === 'turnkey' ? 1 : input.scope === 'grey' ? 0.56 : 0.44;
  items.push({
    phase: '12 Labour & Buffer',
    kind: 'custom',
    label: '12 · Construction Labour Contract & Site Supervision',
    lengthM: 0,
    widthM: 0,
    thicknessM: 0,
    wastePct: 0,
    indicativeRate: r2(b.labourPerM2 * labourFactor * coveredAreaM2),
    params: { qty: 1, unitLabel: 'lump sum', section: '12 Labour & Supervision' },
  });

  return {
    items,
    coveredAreaM2,
    footprintM2,
    explain: [
      `Footprint = ${n(footprintM2)} m², total covered area = ${n(coveredAreaM2)} m²`,
      `Scope = ${input.scope}, quality tier = ${input.tier} (×${n(mult, 2)}), basement = ${hasBasement ? 'yes' : 'no'}`,
      `Generated ${items.length} structured BOQ lines across all active phases with indicative ${input.country} estimate rates.`,
    ],
  };
}
