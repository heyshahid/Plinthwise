/**
 * One test per bug found in the v2.9 audit. Each says the old value and why the new one is right.
 */
import { describe, expect, it } from 'vitest';
import {
  M_PER_FT,
  barKgPerM,
  calibrate,
  ft,
  inch,
  measurePolygon,
  milestones,
  mixMaterials,
  polygonArea,
  rebarGrid,
  slabVolume,
  steelByRate,
  toFt,
  toLb,
  wallFraming,
} from '../src/index.js';

const demo = slabVolume({ lengthM: ft(40), widthM: ft(24), thicknessM: inch(4), wastePct: 10 });

describe('fix 1: one method for slab steel', () => {
  const grid = rebarGrid({
    lengthM: ft(40),
    widthM: ft(24),
    spacingM: inch(18),
    coverM: inch(3),
    bar: { standard: 'astm', size: 4 },
    stockLengthM: ft(20),
    lapDiameters: 0, // v2.9 had no laps
    wastePct: 10,
  });

  it('reproduces the v2.9 grid length (1,462.45 ft) when laps are off', () => {
    expect(grid.barsAlongLength).toBe(17);
    expect(grid.barsAlongWidth).toBe(28);
    expect(toFt(grid.totalLengthM)).toBeCloseTo(1462.45, 2);
  });

  it('weight comes from the grid (977 lb), not the 80 kg/m³ allowance (1,758 lb) shown beside it', () => {
    expect(toLb(grid.weightKg)).toBeCloseTo(976.9, 0);
    const rough = steelByRate(demo.grossM3, 80);
    expect(toLb(rough.steelKg)).toBeCloseTo(1758, -1);
    expect(rough.explain[0]).toContain('allowance');
  });

  it('adds lap splices where a bar is longer than stock (40d on #4 = 0.508 m each)', () => {
    const withLaps = rebarGrid({
      lengthM: ft(40),
      widthM: ft(24),
      spacingM: inch(18),
      coverM: inch(3),
      bar: { standard: 'astm', size: 4 },
      stockLengthM: ft(20),
      lapDiameters: 40,
      wastePct: 10,
    });
    expect(withLaps.laps).toBe(45);
    expect(withLaps.totalLengthM - grid.totalLengthM).toBeCloseTo(45 * 0.508 * 1.1, 3);
  });

  it('two mats double the steel', () => {
    const two = rebarGrid({ lengthM: 10, widthM: 6, spacingM: 0.2, bar: { standard: 'metric', diameterMm: 12 }, layers: 2, lapDiameters: 0 });
    const one = rebarGrid({ lengthM: 10, widthM: 6, spacingM: 0.2, bar: { standard: 'metric', diameterMm: 12 }, layers: 1, lapDiameters: 0 });
    expect(two.weightKg).toBeCloseTo(one.weightKg * 2, 9);
  });
});

describe('fix 2: metric bar weights use d²/162', () => {
  it.each([
    [10, 0.617],
    [12, 0.888],
    [16, 1.578],
    [20, 2.466],
    [25, 3.853],
  ])('%i mm = %f kg/m', (d, kg) => {
    expect(barKgPerM({ standard: 'metric', diameterMm: d })).toBeCloseTo(kg, 3);
  });

  it('#4 is still 0.668 lb/ft', () => {
    expect(barKgPerM({ standard: 'astm', size: 4 }) * M_PER_FT).toBeCloseTo(0.668 * 0.45359237, 9);
  });
});

describe('fix 3 and 4: water from w/c only, a 50 kg bag is 1.226 cft', () => {
  const r = mixMaterials({ wetM3: demo.grossM3, ratio: [1, 2, 4] });

  it('demo slab needs 64 bags (v2.9 said 62 using 1.25 cft per bag)', () => {
    expect(r.cementKg).toBeCloseTo(3157.7, 0);
    expect(r.cementBags).toBe(64);
  });

  it('water = cement kg × 0.5 (v2.9 showed 1,736 L from 28 L per bag)', () => {
    expect(r.waterL).toBeCloseTo(r.cementKg * 0.5, 9);
    expect(Math.round(r.waterL)).toBe(1579);
  });

  it('explains every number', () => {
    expect(r.explain.join(' ')).toContain('bags of 50 kg');
  });
});

describe('fix 5: framing uses wall height and real headers', () => {
  const r = wallFraming({ lengthM: ft(20), heightM: ft(8), openingWidthsM: [ft(3), ft(4)], wastePct: 10 });

  it('stud count is unchanged from v2.9 (16 base + 3 corners + 8 opening, +10%)', () => {
    expect(r.baseStuds).toBe(16);
    expect(r.totalStuds).toBe(30);
  });

  it('8 ft wall → 91.5 in studs → 8 ft stock; 10 ft wall → 10 ft stock', () => {
    expect(r.studLengthM / 0.0254).toBeCloseTo(91.5, 6);
    expect(toFt(r.studStockM)).toBeCloseTo(8, 9);
    const tall = wallFraming({ lengthM: ft(20), heightM: ft(10) });
    expect(toFt(tall.studStockM)).toBeCloseTo(10, 9);
  });

  it('headers = (opening + 3 in) × 2 plies = 180 in for 3 ft + 4 ft openings', () => {
    expect(r.headerLengthM / 0.0254).toBeCloseTo(180, 6);
  });
});

describe('fix 9: milestones are the user’s own and always add up', () => {
  it('default 30/30/30/10 splits the total exactly', () => {
    const lines = milestones(35869);
    expect(lines.map((l) => l.amount)).toEqual([10760.7, 10760.7, 10760.7, 3586.9]);
    expect(lines.reduce((s, l) => s + l.amount, 0)).toBeCloseTo(35869, 9);
  });

  it('custom plan, rounding remainder goes to the last line', () => {
    const lines = milestones(1000, [
      { name: 'A', pct: 33.33 },
      { name: 'B', pct: 33.33 },
      { name: 'C', pct: 33.34 },
    ]);
    expect(lines.reduce((s, l) => s + l.amount, 0)).toBeCloseTo(1000, 9);
  });

  it('refuses a plan that does not add up to 100%', () => {
    expect(() => milestones(1000, [{ name: 'A', pct: 50 }])).toThrow('100%');
  });
});

describe('takeoff maths (ported unchanged)', () => {
  const square = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];

  it('shoelace area', () => {
    expect(polygonArea(square)).toBe(10000);
  });

  it('calibration: 200 px = 10 m → a 100 px square is 25 m², 20 m around', () => {
    const mpp = calibrate({ x: 0, y: 0 }, { x: 200, y: 0 }, 10);
    const m = measurePolygon(square, mpp);
    expect(m.areaM2).toBeCloseTo(25, 9);
    expect(m.perimeterM).toBeCloseTo(20, 9);
  });

  it('a zero-length calibration does not set a scale', () => {
    expect(calibrate({ x: 5, y: 5 }, { x: 5, y: 5 }, 10)).toBe(0);
  });
});
