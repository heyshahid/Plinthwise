export type Region = { code: string; country: string; currency: string; units: 'metric' | 'imperial'; taxLabel: string; construction: string; rateStatus: string; templates: string[] };
export const regions: Region[] = [
  { code: 'US', country: 'United States', currency: 'USD', units: 'imperial', taxLabel: 'Sales tax varies by location', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'GB', country: 'United Kingdom', currency: 'GBP', units: 'metric', taxLabel: 'VAT varies by work', construction: 'Timber or masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'AE', country: 'United Arab Emirates', currency: 'AED', units: 'metric', taxLabel: 'VAT requires review', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Commercial'] },
  { code: 'PK', country: 'Pakistan', currency: 'PKR', units: 'metric', taxLabel: 'Tax varies by province and work', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'IN', country: 'India', currency: 'INR', units: 'metric', taxLabel: 'GST requires review', construction: 'RCC and masonry', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
  { code: 'AU', country: 'Australia', currency: 'AUD', units: 'metric', taxLabel: 'GST requires review', construction: 'Timber frame', rateStatus: 'Add your local rates', templates: ['Residential', 'Renovation'] },
];
export const getRegion = (code: string) => regions.find(region => region.code === code);
