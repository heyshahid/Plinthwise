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
  createdAt: string;
  updatedAt: string;
  ownerId?: string;
  deletedAt?: string | null;
  dirty?: boolean;
};

class PlinthwiseDatabase extends Dexie {
  projects!: Table<Project, string>;
  constructor() {
    super('plinthwise');
    this.version(1).stores({ projects: 'id, updatedAt, status' });
    this.version(2).stores({ projects: 'id, updatedAt, status, ownerId, dirty' });
  }
}

export const db = new PlinthwiseDatabase();
