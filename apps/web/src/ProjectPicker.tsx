import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type EstimateItem } from './db';
import { syncIfSignedIn } from './sync';

/** "Add to project" control: pick a project, then the caller's lines are added to its estimate. */
export function AddToProject({ make, disabled, label = 'Add to project' }: { make: (projectId: string) => Omit<EstimateItem, 'id' | 'createdAt' | 'updatedAt' | 'projectId'>[]; disabled?: boolean; label?: string }) {
  const projects = useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().filter(p => !p.deletedAt && p.status === 'active').toArray(), []);
  const [pid, setPid] = useState('');
  const [done, setDone] = useState<{ id: string; name: string } | null>(null);
  if (projects && projects.length === 0) return <p className="calc-hint">Create a project first to add this to an estimate. <Link to="/projects">Projects</Link></p>;
  async function add() {
    const p = projects?.find(x => x.id === pid);
    if (!p) return;
    const base = Date.now();
    const rows = make(p.id).map((r, i) => { const ts = new Date(base + i * 10).toISOString(); return { ...r, id: crypto.randomUUID(), projectId: p.id, createdAt: ts, updatedAt: ts, dirty: true } as EstimateItem; });
    await db.items.bulkAdd(rows);
    await db.projects.update(p.id, { updatedAt: new Date().toISOString(), dirty: true });
    void syncIfSignedIn();
    setDone({ id: p.id, name: p.name });
  }
  return <div className="add-to-project">
    <label className="sr-only" htmlFor="atp">Project</label>
    <select id="atp" value={pid} onChange={e => { setPid(e.target.value); setDone(null); }}>
      <option value="">Choose a project…</option>
      {projects?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
    <button className="button primary" type="button" disabled={!pid || disabled} onClick={() => { void add(); }}>{label}</button>
    {done && <p className="calc-ok" role="status">Added to {done.name}. <Link to={`/projects/${done.id}`}>Open estimate</Link></p>}
  </div>;
}
