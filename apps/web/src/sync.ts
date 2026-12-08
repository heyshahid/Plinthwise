import { createClient } from '@supabase/supabase-js';
import { db, type Project } from './db';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key) : null;

type RemoteProject = {
  id: string; owner_id: string; name: string; country: string; currency: string | null;
  units: 'metric' | 'imperial' | null; tax_percent: number | null;
  area_unit: string | null; volume_unit: string | null; money_format: string | null;
  status: 'active' | 'archived'; created_at: string; updated_at: string;
  deleted_at: string | null;
};

function toLocal(row: RemoteProject): Project {
  return {
    id: row.id, ownerId: row.owner_id, name: row.name, country: row.country,
    currency: row.currency || undefined, units: row.units || undefined,
    taxPercent: row.tax_percent ?? undefined, areaUnit: row.area_unit || undefined,
    volumeUnit: row.volume_unit || undefined, moneyFormat: row.money_format || undefined,
    status: row.status, createdAt: row.created_at, updatedAt: row.updated_at,
    deletedAt: row.deleted_at, dirty: false,
  };
}

function toRemote(project: Project, ownerId: string): RemoteProject {
  return {
    id: project.id, owner_id: ownerId, name: project.name, country: project.country,
    currency: project.currency || null, units: project.units || null,
    tax_percent: project.taxPercent ?? null, area_unit: project.areaUnit || null,
    volume_unit: project.volumeUnit || null, money_format: project.moneyFormat || null,
    status: project.status, created_at: project.createdAt, updated_at: project.updatedAt,
    deleted_at: project.deletedAt || null,
  };
}

let running: Promise<void> | null = null;

export function syncProjects(ownerId: string): Promise<void> {
  if (running) return running.then(() => syncProjects(ownerId));
  running = doSync(ownerId).finally(() => { running = null; });
  return running;
}

async function doSync(ownerId: string): Promise<void> {
  if (!supabase || !navigator.onLine) return;
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || user?.id !== ownerId) throw new Error('Sign in again to sync projects.');

  // Keep another account's cached projects separate. Unclaimed offline projects join this account.
  const local = (await db.projects.toArray()).filter(project => !project.ownerId || project.ownerId === ownerId);
  const byId = new Map(local.map(project => [project.id, project]));
  const remote = new Map<string, RemoteProject>();
  for (let start = 0; ; start += 500) {
    const { data, error } = await supabase.from('projects').select('*').eq('owner_id', ownerId).order('id').range(start, start + 499);
    if (error) throw error;
    for (const row of (data || []) as RemoteProject[]) remote.set(row.id, row);
    if (!data || data.length < 500) break;
  }

  for (const project of local) {
    const cloud = remote.get(project.id);
    if (cloud && Date.parse(cloud.updated_at) > Date.parse(project.updatedAt)) {
      await db.projects.put(toLocal(cloud));
      continue;
    }
    if (!cloud || project.dirty || Date.parse(project.updatedAt) > Date.parse(cloud.updated_at)) {
      const { error } = await supabase.from('projects').upsert(toRemote(project, ownerId), { onConflict: 'id' });
      if (error) throw error;
      // A user edit during upload must stay queued for the next sync.
      const current = await db.projects.get(project.id);
      if (current?.updatedAt === project.updatedAt) await db.projects.update(project.id, { ownerId, dirty: false });
      continue;
    }
    if (!project.ownerId) await db.projects.update(project.id, { ownerId });
  }
  for (const row of remote.values()) {
    if (!byId.has(row.id)) await db.projects.put(toLocal(row));
  }
}
