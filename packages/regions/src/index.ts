export type AreaUnit = 'm2' | 'sqft' | 'marla';
export type LandAreaUnit = 'm2' | 'sqft' | 'sqyd' | 'marla' | 'kanal' | 'acre' | 'hectare';
export type VolumeUnit = 'm3' | 'cft' | 'yd3';
export type MoneyFormat = 'standard' | 'lakh-crore';
export type Region = { areaUnit: AreaUnit; volumeUnit: VolumeUnit; moneyFormat: MoneyFormat; showDisplayOptions: boolean; allowedAreaUnits: AreaUnit[]; allowedVolumeUnits: VolumeUnit[]; allowedMoneyFormats: MoneyFormat[]; code: string; country: string; currency: string; units: 'metric' | 'imperial'; taxLabel: string; suggestedTax: number; construction: string; rateStatus: string; templates: string[] };
export const regions: Region[] = [
  { code: 'US', country: 'United States', suggestedTax: 0, currency: 'USD', units: 'imperial', areaUnit: 'sqft', volumeUnit: 'yd3', moneyFormat: 'standard', showDisplayOptions: true, allowedAreaUnits: ['sqft'], allowedVolumeUnits: ['cft', 'yd3'], allowedMoneyFormats: ['standard'], taxLabel: 'Sales tax varies by location', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'CA', country: 'Canada', suggestedTax: 0, currency: 'CAD', units: 'metric', areaUnit: 'm2', volumeUnit: 'm3', moneyFormat: 'standard', showDisplayOptions: false, allowedAreaUnits: ['m2'], allowedVolumeUnits: ['m3'], allowedMoneyFormats: ['standard'], taxLabel: 'Tax varies by province and work', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'GB', country: 'United Kingdom', suggestedTax: 20, currency: 'GBP', units: 'metric', areaUnit: 'm2', volumeUnit: 'm3', moneyFormat: 'standard', showDisplayOptions: false, allowedAreaUnits: ['m2'], allowedVolumeUnits: ['m3'], allowedMoneyFormats: ['standard'], taxLabel: 'VAT varies by work', construction: 'Timber or masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'AE', country: 'United Arab Emirates', suggestedTax: 5, currency: 'AED', units: 'metric', areaUnit: 'm2', volumeUnit: 'm3', moneyFormat: 'standard', showDisplayOptions: false, allowedAreaUnits: ['m2'], allowedVolumeUnits: ['m3'], allowedMoneyFormats: ['standard'], taxLabel: 'VAT requires review', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Commercial'] },
  { code: 'PK', country: 'Pakistan', suggestedTax: 0, currency: 'PKR', units: 'metric', areaUnit: 'sqft', volumeUnit: 'cft', moneyFormat: 'lakh-crore', showDisplayOptions: true, allowedAreaUnits: ['m2', 'sqft', 'marla'], allowedVolumeUnits: ['m3', 'cft'], allowedMoneyFormats: ['standard', 'lakh-crore'], taxLabel: 'Tax varies by province and work', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'IN', country: 'India', suggestedTax: 0, currency: 'INR', units: 'metric', areaUnit: 'sqft', volumeUnit: 'cft', moneyFormat: 'lakh-crore', showDisplayOptions: true, allowedAreaUnits: ['m2', 'sqft', 'marla'], allowedVolumeUnits: ['m3', 'cft'], allowedMoneyFormats: ['standard', 'lakh-crore'], taxLabel: 'GST requires review', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'AU', country: 'Australia', suggestedTax: 10, currency: 'AUD', units: 'metric', areaUnit: 'm2', volumeUnit: 'm3', moneyFormat: 'standard', showDisplayOptions: false, allowedAreaUnits: ['m2'], allowedVolumeUnits: ['m3'], allowedMoneyFormats: ['standard'], taxLabel: 'GST requires review', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
];
export const getRegion = (code: string) => regions.find(region => region.code === code);

/** Land-measurement units offered by each region's planning tools. */
const landAreaUnits: Record<string, LandAreaUnit[]> = {
  US: ['sqft', 'sqyd', 'acre', 'm2', 'hectare'],
  CA: ['m2', 'sqft', 'acre', 'hectare'],
  GB: ['m2', 'sqft', 'sqyd', 'acre', 'hectare'],
  AE: ['m2', 'sqft', 'sqyd', 'hectare'],
  PK: ['sqft', 'marla', 'kanal', 'sqyd', 'acre', 'm2', 'hectare'],
  IN: ['sqft', 'marla', 'kanal', 'sqyd', 'acre', 'm2', 'hectare'],
  AU: ['m2', 'sqft', 'acre', 'hectare'],
};
export const getLandAreaUnits = (code: string): LandAreaUnit[] => landAreaUnits[code] || ['m2', 'sqft', 'hectare'];


