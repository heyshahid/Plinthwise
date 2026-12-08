import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from './db';
import { convert, markDone, preview, readV2, V2_PROJECTS_KEY } from './importV2';
import { syncIfSignedIn } from './sync';

function fromThisBrowser() {
  try { return readV2(localStorage.getItem(V2_PROJECTS_KEY)); } catch { return []; }
}

export function Import() {
  const [projects, setProjects] = useState(fromThisBrowser);
  const [source, setSource] = useState<'browser' | 'file'>('browser');
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(preview(fromThisBrowser()).filter(p => !p.done).map(p => p.id)));
  const [message, setMessage] = useState('');
  const list = preview(projects);

  async function openFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 20_000_000) { setMessage('That file is too large to be a Plinthwise backup.'); return; }
    const found = readV2(await file.text());
    if (!found.length) { setMessage('No projects found in that file. Choose the backup (.json) saved from the old app.'); return; }
    setProjects(found); setSource('file'); setMessage('');
    setChosen(new Set(preview(found).filter(p => !p.done).map(p => p.id)));
  }

  async function bringIn() {
    const picked = projects.map((p, i) => ({ p, i, id: list[i]!.id })).filter(x => chosen.has(x.id));
    if (!picked.length) return;
    const converted = picked.map(x => convert(x.p, x.i));
    await db.transaction('rw', db.projects, db.items, async () => {
      await db.projects.bulkAdd(converted.map(c => c.project));
      await db.items.bulkAdd(converted.flatMap(c => c.items));
    });
    markDone(converted.map(c => c.sourceId));
    const lines = converted.reduce((n, c) => n + c.items.length, 0);
    setMessage(`Brought in ${converted.length} ${converted.length === 1 ? 'project' : 'projects'} and ${lines} estimate ${lines === 1 ? 'line' : 'lines'}.`);
    setChosen(new Set());
    setProjects([...projects]);
    void syncIfSignedIn();
  }

  return <section className="panel import-page" aria-labelledby="import-title">
    <Link className="back-link" to="/projects">← Projects</Link>
    <h1 id="import-title">Bring in your old projects</h1>
    <p>Projects from the earlier Plinthwise (v2) come in with their client details and every BOQ line as “Other work” at its full rate. Nothing in the old app is changed.</p>
    <div className="import-source">
      <p>{source === 'browser' ? (projects.length ? `Found ${projects.length} ${projects.length === 1 ? 'project' : 'projects'} from the old app in this browser.` : 'No old projects found in this browser.') : `Found ${projects.length} ${projects.length === 1 ? 'project' : 'projects'} in the backup file.`}</p>
      <label className="button file-button">Choose a backup file (.json)<input type="file" accept="application/json,.json" onChange={event => { void openFile(event); }} /></label>
    </div>
    {list.length > 0 && <>
      <ul className="import-list">{list.map(p => <li key={p.id}><label>
        <input type="checkbox" checked={chosen.has(p.id)} onChange={e => { const next = new Set(chosen); if (e.target.checked) next.add(p.id); else next.delete(p.id); setChosen(next); }} />
        <span><strong>{p.name}</strong><small>{p.items} BOQ {p.items === 1 ? 'line' : 'lines'}{p.done ? ' · already brought in' : ''}</small></span>
      </label></li>)}</ul>
      <button className="button primary" type="button" disabled={chosen.size === 0} onClick={() => { void bringIn(); }}>Bring in {chosen.size || ''} {chosen.size === 1 ? 'project' : 'projects'}</button>
    </>}
    {message && <p role="status" className="import-message">{message} {message.startsWith('Brought') && <Link to="/projects">Open projects</Link>}</p>}
  </section>;
}
