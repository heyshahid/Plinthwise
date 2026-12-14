import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Snapshot } from './db';
import { formatMoney } from './display';
import { liveItems, restoreSnapshot, saveSnapshot, totalsFor } from './snapshots';

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Every saved version of every estimate: see how a price changed, and go back to an earlier one. */
export function SavedEstimates() {
  const projects = useLiveQuery(() => db.projects.filter(p => !p.deletedAt).toArray(), []);
  const snaps = useLiveQuery(() => db.snapshots.orderBy('createdAt').reverse().toArray(), []);
  const current = useLiveQuery(async () => {
    const out: Record<string, number> = {};
    for (const p of await db.projects.filter(x => !x.deletedAt).toArray()) out[p.id] = totalsFor(p, await liveItems(p.id)).total;
    return out;
  }, [snaps]);
  const [pid, setPid] = useState('');
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<{ kind: 'restore' | 'delete'; snap: Snapshot } | null>(null);
  const [note, setNote] = useState('');

  const byId = new Map(projects?.map(p => [p.id, p]) ?? []);
  const money = (s: Snapshot, v: number) => { const p = byId.get(s.projectId); return p ? formatMoney(p, v, s.currency) : `${s.currency} ${v.toFixed(2)}`; };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!pid) return;
    const s = await saveSnapshot(pid, name || `Version ${((snaps?.filter(x => x.projectId === pid).length) ?? 0) + 1}`);
    setName(''); setNote(s ? `Saved “${s.name}” for ${s.projectName}.` : '');
  }
  async function act() {
    if (!confirm) return;
    if (confirm.kind === 'restore') { await restoreSnapshot(confirm.snap); setNote(`${confirm.snap.projectName} is back to “${confirm.snap.name}”.`); }
    else { await db.snapshots.delete(confirm.snap.id); setNote('Version deleted.'); }
    setConfirm(null);
  }

  const groups = (snaps ?? []).reduce<Record<string, Snapshot[]>>((acc, s) => { (acc[s.projectId] ??= []).push(s); return acc; }, {});

  return <div className="calc-page">
    <header className="calc-head">
      <h1>Saved estimates</h1>
      <p>Save a version before you change prices, then compare or go back. Versions are kept on this device.</p>
    </header>

    <form className="calc-card inline-add" onSubmit={e => { void save(e); }}>
      <select aria-label="Project" value={pid} onChange={e => setPid(e.target.value)} required>
        <option value="">Choose a project…</option>
        {projects?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <input aria-label="Version name" placeholder="Name, e.g. Sent to client" value={name} onChange={e => setName(e.target.value)} maxLength={80} />
      <button className="button primary" type="submit" disabled={!pid}>Save version</button>
    </form>
    {note && <p className="calc-ok" role="status">{note}</p>}

    {snaps && snaps.length === 0 && <section className="calc-card empty-state">
      <h2>No saved versions yet</h2>
      <p>Pick a project above and save its first version. You can also save from inside any estimate.</p>
    </section>}

    {Object.entries(groups).map(([projectId, list]) => {
      const p = byId.get(projectId);
      const now = current?.[projectId];
      return <section key={projectId} className="calc-card" aria-label={list[0]!.projectName}>
        <div className="split-head row">
          <h2>{p?.name ?? list[0]!.projectName}{!p && <span className="tag">Project deleted</span>}</h2>
          {p && <Link className="button small" to={`/projects/${projectId}`}>Open estimate</Link>}
        </div>
        {p && now !== undefined && <p className="calc-hint">Today’s total: <strong>{money(list[0]!, now)}</strong></p>}
        <div className="table-wrap"><table className="rate-table">
          <thead><tr><th>Version</th><th>Saved</th><th className="num">Lines</th><th className="num">Total</th><th className="num">Today vs this</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{list.map(s => { const diff = now !== undefined ? now - s.total : 0; return <tr key={s.id}>
            <td className="strong">{s.name}</td><td>{when(s.createdAt)}</td><td className="num">{s.itemCount}</td><td className="num strong">{money(s, s.total)}</td>
            <td className={`num ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`}>{p && now !== undefined ? (Math.abs(diff) < 0.005 ? 'Same' : `${diff > 0 ? '+' : '−'}${money(s, Math.abs(diff))}`) : '—'}</td>
            <td className="row-actions">{p && <button type="button" className="text-button" onClick={() => setConfirm({ kind: 'restore', snap: s })}>Restore</button>}<button type="button" className="text-button danger" onClick={() => setConfirm({ kind: 'delete', snap: s })}>Delete</button></td>
          </tr>; })}</tbody>
        </table></div>
      </section>;
    })}

    {confirm && <div className="delete-confirm" role="alertdialog" aria-modal="true" aria-labelledby="sc-h" aria-describedby="sc-d">
      <h2 id="sc-h">{confirm.kind === 'restore' ? 'Restore this version?' : 'Delete this version?'}</h2>
      <p id="sc-d">{confirm.kind === 'restore' ? `${confirm.snap.projectName} will go back to “${confirm.snap.name}”. Today’s lines are replaced. Save a version first if you may want them back.` : `“${confirm.snap.name}” will be deleted. This can’t be undone.`}</p>
      <div className="project-actions"><button className="button" type="button" autoFocus onClick={() => setConfirm(null)}>Cancel</button><button className={confirm.kind === 'restore' ? 'button primary' : 'button danger'} type="button" onClick={() => { void act(); }}>{confirm.kind === 'restore' ? 'Restore' : 'Delete'}</button></div>
    </div>}
  </div>;
}
