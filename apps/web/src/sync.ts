import { createClient } from '@supabase/supabase-js';
import type { Table } from 'dexie';
import { db, type EstimateItem, type ItemParams, type Project, type RateEntry } from './db';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key) : null;

type RemoteProject = {
  id: string; owner_id: string; name: string; country: string; currency: string | null;
  units: 'metric' | 'imperial' | null; tax_percent: number | null;
  area_unit: string | null; volume_unit: string | null; money_format: string | null;
  status: 'active' | 'archived'; created_at: string; updated_at: string;
  deleted_at: string | null;
  client_name: string | null; client_contact: string | null; quote_notes: string | null; quote_valid_days: number | null;
};

type RemoteItem = {
  id: string; owner_id: string; project_id: string; kind: EstimateItem['kind']; label: string;
  length_m: number; width_m: number; thickness_m: number; openings_m2: number | null; coats: number | null;
  waste_pct: number; rate: number; params: ItemParams | null; created_at: string; updated_at: string; deleted_at: string | null;
};

const projectMap = {
  toLocal: (row: RemoteProject): Project => ({
    id: row.id, ownerId: row.owner_id, name: row.name, country: row.country,
    currency: row.currency || undefined, units: row.units || undefined,
    taxPercent: row.tax_percent ?? undefined, areaUnit: row.area_unit || undefined,
    volumeUnit: row.volume_unit || undefined, moneyFormat: row.money_format || undefined,
    status: row.status, createdAt: row.created_at, updatedAt: row.updated_at,
    deletedAt: row.deleted_at, dirty: false,
    clientName: row.client_name || undefined, clientContact: row.client_contact || undefined,
    quoteNotes: row.quote_notes || undefined, quoteValidDays: row.quote_valid_days ?? undefined,
  }),
  toRemote: (project: Project, ownerId: string): RemoteProject => ({
    id: project.id, owner_id: ownerId, name: project.name, country: project.country,
    currency: project.currency || null, units: project.units || null,
    tax_percent: project.taxPercent ?? null, area_unit: project.areaUnit || null,
    volume_unit: project.volumeUnit || null, money_format: project.moneyFormat || null,
    status: project.status, created_at: project.createdAt, updated_at: project.updatedAt,
    deleted_at: project.deletedAt || null,
    client_name: project.clientName || null, client_contact: project.clientContact || null,
    quote_notes: project.quoteNotes || null, quote_valid_days: project.quoteValidDays ?? null,
  }),
};

const itemMap = {
  toLocal: (row: RemoteItem): EstimateItem => ({
    id: row.id, ownerId: row.owner_id, projectId: row.project_id, kind: row.kind, label: row.label,
    lengthM: Number(row.length_m), widthM: Number(row.width_m), thicknessM: Number(row.thickness_m),
    openingsM2: row.openings_m2 == null ? undefined : Number(row.openings_m2), coats: row.coats ?? undefined,
    wastePct: Number(row.waste_pct), rate: Number(row.rate), params: row.params || {}, createdAt: row.created_at, updatedAt: row.updated_at,
    deletedAt: row.deleted_at, dirty: false,
  }),
  toRemote: (item: EstimateItem, ownerId: string): RemoteItem => ({
    id: item.id, owner_id: ownerId, project_id: item.projectId, kind: item.kind, label: item.label,
    length_m: item.lengthM, width_m: item.widthM, thickness_m: item.thicknessM,
    openings_m2: item.openingsM2 ?? null, coats: item.coats ?? null, waste_pct: item.wastePct, rate: item.rate, params: item.params || {},
    created_at: item.createdAt, updated_at: item.updatedAt, deleted_at: item.deletedAt || null,
  }),
};

type RemoteRate = {
  owner_id: string; id: string; item_id: string; currency: string; unit_label: string;
  economy: number | null; standard: number | null; luxury: number | null;
  created_at: string; updated_at: string; deleted_at: string | null;
};
const num = (v: number | null) => (v == null ? undefined : Number(v));
const rateMap = {
  toLocal: (row: RemoteRate): RateEntry => ({
    id: row.id, ownerId: row.owner_id, itemId: row.item_id, currency: row.currency, unitLabel: row.unit_label,
    economy: num(row.economy), standard: num(row.standard), luxury: num(row.luxury),
    createdAt: row.created_at, updatedAt: row.updated_at, deletedAt: row.deleted_at, dirty: false,
  }),
  toRemote: (rate: RateEntry, ownerId: string): RemoteRate => ({
    owner_id: ownerId, id: rate.id, item_id: rate.itemId, currency: rate.currency, unit_label: rate.unitLabel,
    economy: rate.economy ?? null, standard: rate.standard ?? null, luxury: rate.luxury ?? null,
    created_at: rate.createdAt || rate.updatedAt, updated_at: rate.updatedAt, deleted_at: rate.deletedAt || null,
  }),
};

type Row = { id: string; updatedAt: string; ownerId?: string; dirty?: boolean };
type RemoteRow = { id: string; updated_at: string };

/** Two-way sync of one table: newer side wins, local edits made during upload stay queued. */
async function syncTable<L extends Row, R extends RemoteRow>(
  table: Table<L, string>, remoteName: string, ownerId: string,
  map: { toLocal: (row: R) => L; toRemote: (row: L, ownerId: string) => R },
  belongs: (row: L) => boolean = () => true,
  onConflict = 'id',
): Promise<void> {
  if (!supabase) return;
  // Keep another account's cached rows separate. Unclaimed offline rows join this account.
  const local = (await table.toArray()).filter(row => (!row.ownerId || row.ownerId === ownerId) && belongs(row));
  const byId = new Set(local.map(row => row.id));
  const remote = new Map<string, R>();
  for (let start = 0; ; start += 500) {
    const { data, error } = await supabase.from(remoteName).select('*').eq('owner_id', ownerId).order('id').range(start, start + 499);
    if (error) throw error;
    for (const row of (data || []) as R[]) remote.set(row.id, row);
    if (!data || data.length < 500) break;
  }
  for (const row of local) {
    const cloud = remote.get(row.id);
    if (cloud && Date.parse(cloud.updated_at) > Date.parse(row.updatedAt)) {
      await table.put(map.toLocal(cloud));
      continue;
    }
    if (!cloud || row.dirty || Date.parse(row.updatedAt) > Date.parse(cloud.updated_at)) {
      const { error } = await supabase.from(remoteName).upsert(map.toRemote(row, ownerId), { onConflict });
      if (error) throw error;
      const current = await table.get(row.id);
      if (current?.updatedAt === row.updatedAt) await table.update(row.id, { ownerId, dirty: false } as never);
      continue;
    }
    if (!row.ownerId) await table.update(row.id, { ownerId } as never);
  }
  for (const row of remote.values()) if (!byId.has(row.id)) await table.put(map.toLocal(row));
}

let running: Promise<void> | null = null;

export function syncProjects(ownerId: string): Promise<void> {
  if (running) return running.then(() => syncProjects(ownerId));
  running = doSync(ownerId).finally(() => { running = null; });
  return running;
}

/** Sync now if someone is signed in; quietly does nothing otherwise. */
export async function syncIfSignedIn(): Promise<void> {
  if (!supabase || !navigator.onLine) return;
  const { data } = await supabase.auth.getSession();
  const ownerId = data.session?.user.id;
  if (ownerId) await syncProjects(ownerId).catch(() => undefined);
}

async function doSync(ownerId: string): Promise<void> {
  if (!supabase || !navigator.onLine) return;
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || user?.id !== ownerId) throw new Error('Sign in again to sync projects.');
  // Projects first: an item can only be stored once its project exists in the cloud.
  await syncTable(db.projects, 'projects', ownerId, projectMap);
  const mine = new Set((await db.projects.toArray()).filter(p => p.ownerId === ownerId).map(p => p.id));
  await syncTable(db.items, 'estimate_items', ownerId, itemMap, item => mine.has(item.projectId));
  // Rate book last; its cloud key is (owner_id, id) because the app's id is not unique across users.
  await syncTable(db.rates, 'rate_book', ownerId, rateMap, () => true, 'owner_id,id');
}
