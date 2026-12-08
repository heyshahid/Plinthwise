import type { QuoteSnapshot } from './QuoteDoc';

export type Template = QuoteSnapshot['business']['template'];

/** The builder's own details, printed on every quotation. Kept on this device; the text parts also travel with the account. */
export type Business = {
  /** Name printed at the top of the quote (company name, or the person's own name). */
  name: string;
  /** One line of contact details under the name; built from the fields below when they are filled. */
  contact: string;
  template: Template;
  /** Small images as data URLs, resized before saving so they fit in local storage. */
  logo?: string; signature?: string; signName?: string;
  /** Default terms, used when a project has no notes of its own. */
  terms?: string;
  /** true: quotes go out under a company; false: under the person's own name. */
  useCompany?: boolean;
  address?: string; phone?: string; email?: string; website?: string; taxId?: string;
};

export const TEMPLATES: { id: Template; name: string }[] = [
  { id: 'classic', name: 'Classic' }, { id: 'bold', name: 'Bold' }, { id: 'minimal', name: 'Minimal' },
];
export const BUSINESS_KEY = 'plinthwise.business';
export const EMPTY_BUSINESS: Business = { name: '', contact: '', template: 'classic' };

export function loadBusiness(): Business {
  try { return { ...EMPTY_BUSINESS, ...JSON.parse(localStorage.getItem(BUSINESS_KEY) || '{}') }; } catch { return EMPTY_BUSINESS; }
}

/** Saves on this device. Returns false when storage is full or turned off. */
export function storeBusiness(next: Business): boolean {
  try { localStorage.setItem(BUSINESS_KEY, JSON.stringify(next)); return true; } catch { return false; }
}

/** The contact line printed under the name on a quote. */
export function contactLine(b: Business): string {
  const parts = [b.address, b.phone, b.email, b.website, b.taxId ? `Tax / Reg. no. ${b.taxId}` : ''].map(part => (part || '').trim()).filter(Boolean);
  return parts.length ? parts.join(' · ') : b.contact;
}

/** The business without images, small enough to keep with the account. */
export function businessText(b: Business): Omit<Business, 'logo' | 'signature'> {
  const { logo: _logo, signature: _signature, ...text } = b;
  return text;
}

/** Reads an image file and shrinks it to fit in a box, as PNG (keeps transparency). */
export function readImage(file: File, maxW: number, maxH: number): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('Choose an image file.')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
    img.src = url;
  });
}
