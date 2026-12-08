import { describe, expect, it } from 'vitest';
import { regions } from '../src/index';

describe('region display defaults', () => {
  it('uses customary area and volume for US projects', () => {
    const us = regions.find(region => region.code === 'US');
    expect(us).toMatchObject({ units: 'imperial', areaUnit: 'sqft', volumeUnit: 'cft' });
  });

  it('provides valid display defaults for every region', () => {
    for (const region of regions) {
      expect(region.areaUnit).toMatch(/^(m2|sqft|marla)$/);
      expect(region.volumeUnit).toMatch(/^(m3|cft)$/);
      expect(region.moneyFormat).toMatch(/^(standard|lakh-crore)$/);
      if (region.units === 'imperial') {
        expect(region.areaUnit).toBe('sqft');
        expect(region.volumeUnit).toBe('cft');
      }
    }
  });
});
