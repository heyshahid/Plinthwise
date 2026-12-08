import { getRegion } from '@plinthwise/regions';
import type { EstimateItem, Project } from './db';

/** localStorage keys used by Plinthwise v2 (BuildEstimate Pro). Same site, so v3 can read them. */
export const V2_PROJECTS_KEY = 'buildestimate_v2_projects';
const DONE_KEY = 'plinthwise.importedV2';

type V2Boq = { description?: string; section?: string; qty?: number; unit?: string; totalRate?: number; matRate?: number; labRate?: number; equipRate?: number };
type V2Project = {
  id?: string; name?: string; isDemo?: boolean; country?: string; currency?: string; measurementSystem?: string;
  clientName?: string; clientContact?: string; address?: string; notes?: string; status?: string;
  createdAt?: string; updatedAt?: string; boqItems?: V2Boq[];
  quotation?: { validityDays?: number; taxPercent?: number };
};

export type V2Preview = { id: string; name: string; items: number; done: boolean };

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const date = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : new Date().toISOString());

function doneIds(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]')); } catch { return new Set(); }
}
export function markDone(ids: string[]) {
  try { localStorage.setItem(DONE_KEY, JSON.stringify([...new Set([...doneIds(), ...ids])])); } catch { /* storage off */ }
}

/** Reads v2 projects from a backup file's text or from this browser. Sample/demo projects are skipped. */
export function readV2(json: string | null): V2Project[] {
  if (!json) return [];
  try {
    const data = JSON.parse(json);
    const list: unknown = Array.isArray(data) ? data : data?.projects;
    return Array.isArray(list) ? (list as V2Project[]).filter(p => p && typeof p === 'object' && !p.isDemo && text(p.name, 120)) : [];
  } catch { return []; }
}

export function preview(projects: V2Project[]): V2Preview[] {
  const done = doneIds();
  return projects.map((p, i) => ({ id: p.id || `v2-${i}`, name: text(p.name, 120), items: (p.boqItems || []).length, done: done.has(p.id || `v2-${i}`) }));
}

/** Turns one v2 project into a v3 project and "Other work" lines. Rates keep v2's all-in rate. */
export function convert(p: V2Project, index: number): { sourceId: string; project: Project; items: EstimateItem[] } {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const country = p.country && getRegion(p.country.toUpperCase()) ? p.country.toUpperCase() : 'US';
  const region = getRegion(country)!;
  const contact = [text(p.clientContact, 200), text(p.address, 200)].filter(Boolean).join(' · ').slice(0, 300);
  const project: Project = {
    id, name: text(p.name, 120), country, currency: text(p.currency, 3).toUpperCase() || region.currency,
    units: p.measurementSystem === 'imperial' ? 'imperial' : p.measurementSystem === 'metric' ? 'metric' : region.units,
    taxPercent: Math.min(100, num(p.quotation?.taxPercent ?? region.suggestedTax)),
    areaUnit: region.areaUnit, volumeUnit: region.volumeUnit, moneyFormat: region.moneyFormat,
    status: p.status === 'archived' ? 'archived' : 'active',
    clientName: text(p.clientName, 120) || undefined, clientContact: contact || undefined,
    quoteNotes: text(p.notes, 2000) || undefined,
    quoteValidDays: Math.min(365, Math.max(1, Math.round(num(p.quotation?.validityDays) || 30))),
    createdAt: date(p.createdAt), updatedAt: now, dirty: true,
  };
  const items: EstimateItem[] = (p.boqItems || []).filter(b => text(b.description, 80) && num(b.qty) > 0).map((b, i) => ({
    id: crypto.randomUUID(), projectId: id, kind: 'custom', label: text(b.description, 80),
    lengthM: 0, widthM: 0, thicknessM: 0, wastePct: 0,
    rate: num(b.totalRate) || num(b.matRate) + num(b.labRate) + num(b.equipRate),
    params: { qty: num(b.qty), unitLabel: text(b.unit, 20) || 'item', section: text(b.section, 60) || undefined },
    createdAt: new Date(Date.parse(project.createdAt) + i).toISOString(), updatedAt: now, dirty: true,
  }));
  return { sourceId: p.id || `v2-${index}`, project, items };
}
