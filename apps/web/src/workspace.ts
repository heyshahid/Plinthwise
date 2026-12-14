import { getRegion, regions } from '@plinthwise/regions';
import type { Project } from './db';
import { formatMoney, projectUnits } from './display';

/** The country picked in Settings, as a stand-in project, so tools outside a project use the same units and money. */
export function workspaceProject(): Project {
  let code = regions[0]?.code || 'US';
  try {
    const saved = JSON.parse(localStorage.getItem('plinthwise.region') || 'null');
    if (saved?.country && getRegion(saved.country)) code = saved.country;
  } catch { /* Use the first region. */ }
  const r = getRegion(code)!;
  const now = new Date().toISOString();
  return { id: 'workspace', name: 'Workspace', country: r.code, currency: r.currency, units: r.units, areaUnit: r.areaUnit, volumeUnit: r.volumeUnit, moneyFormat: r.moneyFormat, status: 'active', createdAt: now, updatedAt: now };
}

export function useWorkspace() {
  const project = workspaceProject();
  const u = projectUnits(project);
  const currency = project.currency || 'USD';
  return { project, u, currency, money: (v: number) => formatMoney(project, v, currency) };
}

/** Reads a typed number; empty or junk is 0. */
export const num = (s: string) => { const v = Number(String(s).replace(/,/g, '')); return Number.isFinite(v) ? v : 0; };

/** Local list kept on this device. */
export function loadList<T>(key: string): T[] {
  try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function saveList<T>(key: string, list: T[]): boolean {
  try { localStorage.setItem(key, JSON.stringify(list)); return true; } catch { return false; }
}
