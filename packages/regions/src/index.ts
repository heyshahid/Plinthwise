export type AreaUnit = 'm2' | 'sqft' | 'marla';
export type VolumeUnit = 'm3' | 'cft' | 'yd3';
export type MoneyFormat = 'standard' | 'lakh-crore';
export type Region = { areaUnit: AreaUnit; volumeUnit: VolumeUnit; moneyFormat: MoneyFormat; showDisplayOptions: boolean; code: string; country: string; currency: string; units: 'metric' | 'imperial'; taxLabel: string; suggestedTax: number; construction: string; rateStatus: string; templates: string[] };
export const regions: Region[] = [
  { code: 'US', country: 'United States', suggestedTax: 0, currency: 'USD', units: 'imperial', areaUnit: 'sqft', volumeUnit: 'yd3', moneyFormat: 'standard', showDisplayOptions: true, taxLabel: 'Sales tax varies by location', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'CA', country: 'Canada', suggestedTax: 0, currency: 'CAD', units: 'metric', areaUnit: 'm2', volumeUnit: 'm3', moneyFormat: 'standard', showDisplayOptions: false, taxLabel: 'Tax varies by province and work', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'GB', country: 'United Kingdom', suggestedTax: 20, currency: 'GBP', units: 'metric', areaUnit: 'm2', volumeUnit: 'm3', moneyFormat: 'standard', showDisplayOptions: false, taxLabel: 'VAT varies by work', construction: 'Timber or masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'AE', country: 'United Arab Emirates', suggestedTax: 5, currency: 'AED', units: 'metric', areaUnit: 'm2', volumeUnit: 'm3', moneyFormat: 'standard', showDisplayOptions: false, taxLabel: 'VAT requires review', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Commercial'] },
  { code: 'PK', country: 'Pakistan', suggestedTax: 0, currency: 'PKR', units: 'metric', areaUnit: 'sqft', volumeUnit: 'cft', moneyFormat: 'lakh-crore', showDisplayOptions: true, taxLabel: 'Tax varies by province and work', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'IN', country: 'India', suggestedTax: 0, currency: 'INR', units: 'metric', areaUnit: 'sqft', volumeUnit: 'cft', moneyFormat: 'lakh-crore', showDisplayOptions: true, taxLabel: 'GST requires review', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'AU', country: 'Australia', suggestedTax: 10, currency: 'AUD', units: 'metric', areaUnit: 'm2', volumeUnit: 'm3', moneyFormat: 'standard', showDisplayOptions: false, taxLabel: 'GST requires review', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
];
export const getRegion = (code: string) => regions.find(region => region.code === code);


