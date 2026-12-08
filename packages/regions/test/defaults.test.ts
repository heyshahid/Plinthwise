import { describe, expect, it } from 'vitest';
import { regions, getLandAreaUnits } from '../src/index';

describe('region display defaults', () => {
  it('uses customary area and volume for US projects', () => {
    const us = regions.find(region => region.code === 'US');
    expect(us).toMatchObject({ units: 'imperial', areaUnit: 'sqft', volumeUnit: 'yd3' });
  });

  it('provides valid display defaults for every region', () => {
    for (const region of regions) {
      expect(region.areaUnit).toMatch(/^(m2|sqft|marla)$/);
      expect(region.volumeUnit).toMatch(/^(m3|cft|yd3)$/);
      expect(region.moneyFormat).toMatch(/^(standard|lakh-crore)$/);
      expect(region.allowedAreaUnits).toContain(region.areaUnit);
      expect(region.allowedVolumeUnits).toContain(region.volumeUnit);
      expect(region.allowedMoneyFormats).toContain(region.moneyFormat);
      if (region.units === 'imperial') {
        expect(region.areaUnit).toBe('sqft');
        expect(['cft', 'yd3']).toContain(region.volumeUnit);
      }
    }
  });

  it('keeps local land units within their region', () => {
    for (const region of regions) {
      const units = getLandAreaUnits(region.code);
      expect(units).toContain(region.areaUnit);
      if (region.code !== 'PK' && region.code !== 'IN') {
        expect(units).not.toContain('marla');
        expect(units).not.toContain('kanal');
      }
    }
  });
});
