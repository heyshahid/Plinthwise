// Tests for the JavaScript engine the app actually runs (assets/js/engine.js).
// Run: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../../assets/js/engine.js');

test('concrete slab: 30 x 15 ft, 5 in, 10% waste', () => {
  const r = E.calculateConcreteSlab({ length: 30, width: 15, thickness: 5, unit: 'imperial', wastePercent: 10 });
  assert.equal(r.cubicFeet, 206.25); // 30*15*(5/12) = 187.5, +10%
  assert.equal(r.cubicYards, 7.64);
  assert.equal(r.readyMixTrucksUS, 1);
  assert.equal(r.bags80lb, 344); // ceil(206.25 / 0.60)
});

test('concrete slab: metric 10 x 5 m, 15 cm, no waste', () => {
  const r = E.calculateConcreteSlab({ length: 10, width: 5, thickness: 15, unit: 'metric', wastePercent: 0 });
  assert.equal(r.cubicMeters, 7.5);
  assert.equal(r.readyMixTrucksMetric, 1);
});

test('mix 1:2:4, 100 cft wet: 1.54 dry factor and 50 kg bags', () => {
  const r = E.calculateMixRatioConcrete({ wetVolumeCft: 100, ratioCement: 1, ratioSand: 2, ratioAggregate: 4 });
  assert.equal(r.dryVolumeCft, 154);
  assert.equal(r.cementCFT, 22); // 154 / 7
  assert.equal(r.cementBags50kg, 18); // ceil(22 / 1.25)
  assert.equal(r.sandCFT, 44);
  assert.equal(r.bajriCFT, 88);
});

test('mix: 0% steel stays 0, not the 1% default', () => {
  const r = E.calculateMixRatioConcrete({ wetVolumeCft: 100, steelPercent: 0 });
  assert.equal(r.steelKg, 0);
});

test('brick wall 20 x 10 ft, 9 in, 5% waste', () => {
  const r = E.calculateBrickMasonry({ wallLengthFt: 20, wallHeightFt: 10, wallThicknessIn: 9, wastePercent: 5 });
  assert.equal(r.netWallCft, 150); // 200 sqft * 0.75 ft
  assert.equal(r.totalBricks, 2127); // ceil(150 * 13.5 * 1.05) = ceil(2126.25)
});

test('brick wall: openings larger than the wall give zero, not negative', () => {
  const r = E.calculateBrickMasonry({ wallLengthFt: 5, wallHeightFt: 5, deductionsSqft: 100 });
  assert.equal(r.netWallSqft, 0);
  assert.equal(r.totalBricks, 0);
});

test('paint 1000 sqft, 2 coats, 350 sqft/gal, 5% waste', () => {
  const r = E.calculatePaint({ totalSqft: 1000, finishCoats: 2, primerCoats: 1, coveragePerGal: 350, wastePercent: 5 });
  assert.equal(r.finishGallons, 6); // 2000 / 350 * 1.05
  assert.equal(r.fiveGalBuckets, 1);
  assert.equal(r.oneGalCans, 1);
});

test('paint: 0% waste and 0 primer coats are respected', () => {
  const r = E.calculatePaint({ totalSqft: 700, finishCoats: 1, primerCoats: 0, coveragePerGal: 350, wastePercent: 0 });
  assert.equal(r.finishGallons, 2);
  assert.equal(r.primerGallons, 0);
});

test('bid: 10% markup on cost vs 10% margin on price', () => {
  const base = { materialsCost: 1000, laborHours: 10, laborRate: 50, profitPercent: 10 };
  const markup = E.calculateFinancialBid({ ...base, profitMode: 'markup' });
  const margin = E.calculateFinancialBid({ ...base, profitMode: 'margin' });
  assert.equal(markup.grandTotal, 1650); // 1500 * 1.10
  assert.equal(margin.grandTotal, 1666.67); // 1500 / 0.90
});

test('bid: tax is added after profit', () => {
  const r = E.calculateFinancialBid({ materialsCost: 1000, profitPercent: 20, taxPercent: 10 });
  assert.equal(r.grandTotal, 1320); // 1000 * 1.2 * 1.1
});

test('bad input (text, negative) never produces NaN or negative quantities', () => {
  const r = E.calculateConcreteSlab({ length: 'abc', width: -5, thickness: 6 });
  assert.equal(r.cubicFeet, 0);
  assert.ok(!Number.isNaN(r.cubicYards));
});
