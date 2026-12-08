export type Region = { code: string; country: string; currency: string; units: 'metric' | 'imperial'; taxLabel: string; suggestedTax: number; construction: string; rateStatus: string; templates: string[] };
export const regions: Region[] = [
  { code: 'US', country: 'United States', suggestedTax: 0, currency: 'USD', units: 'imperial', taxLabel: 'Sales tax varies by location', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'CA', country: 'Canada', suggestedTax: 0, currency: 'CAD', units: 'metric', taxLabel: 'Tax varies by province and work', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'GB', country: 'United Kingdom', suggestedTax: 20, currency: 'GBP', units: 'metric', taxLabel: 'VAT varies by work', construction: 'Timber or masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'AE', country: 'United Arab Emirates', suggestedTax: 5, currency: 'AED', units: 'metric', taxLabel: 'VAT requires review', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Commercial'] },
  { code: 'PK', country: 'Pakistan', suggestedTax: 0, currency: 'PKR', units: 'metric', taxLabel: 'Tax varies by province and work', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'IN', country: 'India', suggestedTax: 0, currency: 'INR', units: 'metric', taxLabel: 'GST requires review', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'AU', country: 'Australia', suggestedTax: 10, currency: 'AUD', units: 'metric', taxLabel: 'GST requires review', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
];
export const getRegion = (code: string) => regions.find(region => region.code === code);
