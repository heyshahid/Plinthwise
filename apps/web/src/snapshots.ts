import { estimateTotals } from '@plinthwise/engine';
import { getRegion } from '@plinthwise/regions';
import { db, type EstimateItem, type Project, type Snapshot } from './db';
import { calculate } from './Estimate';
import { syncIfSignedIn } from './sync';

/** Totals of a set of lines for one project, worked out by the engine. */
export function totalsFor(project: Project, items: EstimateItem[]) {
  const taxPct = project.taxPercent ?? getRegion(project.country)?.suggestedTax ?? 0;
  const lines = items.map(item => calculate(item, project));
  return estimateTotals(lines.map(l => ({ label: l.item.label, qty: l.qty, rate: l.item.rate })), taxPct);
}

export async function liveItems(projectId: string) {
  return (await db.items.where('projectId').equals(projectId).toArray()).filter(i => !i.deletedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Saves a copy of the project's estimate as it is now. */
export async function saveSnapshot(projectId: string, name: string): Promise<Snapshot | undefined> {
  const project = await db.projects.get(projectId);
  if (!project) return undefined;
  const items = await liveItems(projectId);
  const t = totalsFor(project, items);
  const snap: Snapshot = {
    id: crypto.randomUUID(), projectId, projectName: project.name, name: name.trim() || 'Saved version',
    createdAt: new Date().toISOString(), currency: project.currency || getRegion(project.country)?.currency || 'USD',
    itemCount: items.length, subtotal: t.subtotal, tax: t.tax, total: t.total,
    items: items.map(i => ({ ...i, dirty: undefined })),
  };
  await db.snapshots.add(snap);
  return snap;
}

/** Puts a saved version back: today's lines are removed and the saved ones come back as new lines. */
export async function restoreSnapshot(snap: Snapshot) {
  const now = Date.now();
  await db.transaction('rw', db.items, db.projects, async () => {
    const current = await liveItems(snap.projectId);
    const stamp = new Date(now).toISOString();
    await Promise.all(current.map(i => db.items.update(i.id, { deletedAt: stamp, updatedAt: stamp, dirty: true })));
    await db.items.bulkAdd(snap.items.map((i, idx) => { const ts = new Date(now + 10 + idx).toISOString(); return { ...i, id: crypto.randomUUID(), deletedAt: null, createdAt: ts, updatedAt: ts, dirty: true }; }));
    await db.projects.update(snap.projectId, { updatedAt: stamp, dirty: true });
  });
  void syncIfSignedIn();
}
