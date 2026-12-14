import Dexie, { type Table } from 'dexie';

export type Project = {
  id: string;
  name: string;
  country: string;
  currency?: string;
  units?: 'metric' | 'imperial';
  taxPercent?: number;
  areaUnit?: string;
  volumeUnit?: string;
  moneyFormat?: string;
  status: 'active' | 'archived';
  clientName?: string;
  clientContact?: string;
  quoteNotes?: string;
  quoteValidDays?: number;
  createdAt: string;
  updatedAt: string;
  ownerId?: string;
  deletedAt?: string | null;
  dirty?: boolean;
};

export type EstimateKind = 'slab' | 'wall' | 'framing' | 'plaster' | 'paint' | 'tiles' | 'steel' | 'electric' | 'custom';

/** Extra inputs some kinds need. Sizes in metres. */
export type ItemParams = {
  bar?: string;
  spacingM?: number;
  layers?: number;
  tileLengthM?: number;
  tileWidthM?: number;
  perBox?: number;
  points?: number;
  qty?: number;
  unitLabel?: string;
  section?: string;
  mixRatio?: string;
  bothSides?: boolean;
  openingCount?: number;
};

/** One line of a project's estimate. Sizes are stored in metres; the rate is per the project's display unit. */
export type EstimateItem = {
  id: string;
  projectId: string;
  kind: EstimateKind;
  label: string;
  lengthM: number;
  widthM: number;
  thicknessM: number;
  openingsM2?: number;
  coats?: number;
  params?: ItemParams;
  wastePct: number;
  rate: number;
  createdAt: string;
  updatedAt: string;
  ownerId?: string;
  deletedAt?: string | null;
  dirty?: boolean;
};

/** The user's own rate for one catalogue item, per quality tier, in one currency and display unit. Local only for now. */
export type RateEntry = {
  id: string; // `${currency}|${unitLabel}|${itemId}`
  itemId: string;
  currency: string;
  unitLabel: string;
  economy?: number;
  standard?: number;
  luxury?: number;
  createdAt?: string;
  updatedAt: string;
  ownerId?: string;
  deletedAt?: string | null;
  dirty?: boolean;
};
/** A frozen copy of a project's estimate at one moment, kept on this device. */
export type Snapshot = {
  id: string;
  projectId: string;
  projectName: string;
  name: string;
  createdAt: string;
  currency: string;
  itemCount: number;
  subtotal: number;
  tax: number;
  total: number;
  items: EstimateItem[];
};

export const rateId = (currency: string, unitLabel: string, itemId: string) => `${currency}|${unitLabel}|${itemId}`;

class PlinthwiseDatabase extends Dexie {
  projects!: Table<Project, string>;
  items!: Table<EstimateItem, string>;
  rates!: Table<RateEntry, string>;
  snapshots!: Table<Snapshot, string>;
  constructor() {
    super('plinthwise');
    this.version(1).stores({ projects: 'id, updatedAt, status' });
    this.version(2).stores({ projects: 'id, updatedAt, status, ownerId, dirty' });
    this.version(3).stores({ projects: 'id, updatedAt, status, ownerId, dirty', items: 'id, projectId, updatedAt' });
    this.version(4).stores({ projects: 'id, updatedAt, status, ownerId, dirty', items: 'id, projectId, updatedAt, ownerId, dirty' });
    this.version(5).stores({ projects: 'id, updatedAt, status, ownerId, dirty', items: 'id, projectId, updatedAt, ownerId, dirty', rates: 'id, itemId' });
    this.version(6).stores({ projects: 'id, updatedAt, status, ownerId, dirty', items: 'id, projectId, updatedAt, ownerId, dirty', rates: 'id, itemId', snapshots: 'id, projectId, createdAt' });
  }
}

export const db = new PlinthwiseDatabase();
