import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Project } from './db';
import { getRegion, regions } from '@plinthwise/regions';
import { supabase, syncProjects } from './sync';

function savedCountry() {
  try {
    const code = JSON.parse(localStorage.getItem('plinthwise.region') || 'null')?.country;
    if (getRegion(code)) return code as string;
  } catch { /* Use the first available region. */ }
  return regions[0]?.code || 'US';
}

export function Projects() {
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [linkSent, setLinkSent] = useState(false);
  const [code, setCode] = useState('');
  const [syncMessage, setSyncMessage] = useState('');
  const projects = useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().filter(project => !project.deletedAt && (ownerId ? project.ownerId === ownerId || !project.ownerId : !project.ownerId)).toArray(), [ownerId]);
  const [name, setName] = useState('');
  const [country, setCountry] = useState(savedCountry);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editedName, setEditedName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');
  const selected = projects?.find(project => project.id === selectedId);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setOwnerId(data.session?.user.id || null); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setOwnerId(session?.user.id || null);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!ownerId) return;
    const retry = () => { void syncProjects(ownerId).then(() => setSyncMessage('Projects synced.')).catch(() => setSyncMessage('Sync paused. Your projects remain on this device.')); };
    if (navigator.onLine) retry();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [ownerId]);

  async function sendLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const emailRedirectTo = new URL('projects', window.location.origin + import.meta.env.BASE_URL).href;
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo } });
    setSyncMessage(error ? error.message : 'Check your email. Type the code below, or open the link on this device.');
    setLinkSent(!error);
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const token = code.replace(/\s/g, '');
    if (!/^\d{6,10}$/.test(token)) { setSyncMessage('Type the code from the email.'); return; }
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: 'email' });
    setSyncMessage(error ? 'That code did not work. Check it, or send a new one.' : 'Signed in.');
    if (!error) setCode('');
  }

  function queueSync() {
    if (ownerId && navigator.onLine) void syncProjects(ownerId).then(() => setSyncMessage('Projects synced.')).catch(() => setSyncMessage('Sync paused. Your projects remain on this device.'));
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setSyncMessage(error.message);
    else { setSelectedId(null); setSyncMessage('Signed out. Projects remain on this device for this account.'); }
  }

  function open(project: Project) {
    setSelectedId(project.id);
    setEditedName(project.name);
    setError('');
    setSavedMessage('');
    requestAnimationFrame(() => document.getElementById('project-detail')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    requestAnimationFrame(() => document.getElementById('project-detail')?.focus({ preventScroll: true }));
  }

  async function rename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const trimmed = editedName.trim();
    if (!trimmed) return;
    try {
      await db.projects.update(selected.id, { name: trimmed, updatedAt: new Date().toISOString(), dirty: true });
      queueSync();
      setError('');
      setSavedMessage('Name saved.');
    } catch { setError('Could not rename this project.'); }
  }

  async function toggleArchive() {
    if (!selected) return;
    try {
      await db.projects.update(selected.id, {
        status: selected.status === 'archived' ? 'active' : 'archived',
        updatedAt: new Date().toISOString(),
        dirty: true,
      });
      queueSync();
      setError('');
    } catch { setError('Could not update this project.'); }
  }

  async function remove() {
    if (!selected) return;
    try {
      const now = new Date().toISOString();
      await db.projects.update(selected.id, { deletedAt: now, updatedAt: now, dirty: true });
      queueSync();
      setSelectedId(null);
      setConfirmDelete(false);
      setError('');
    } catch { setError('Could not delete this project.'); }
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const region = getRegion(country);
    if (!region) return;
    let preferences: Partial<Project> = {};
    try {
      const saved = JSON.parse(localStorage.getItem('plinthwise.region') || 'null');
      if (saved?.country === country) preferences = saved;
    } catch { /* Region defaults remain available. */ }
    const project: Project = {
      id: crypto.randomUUID(), name: trimmed, country, status: 'active', createdAt: now, updatedAt: now, ownerId: ownerId || undefined, dirty: true,
      currency: preferences.currency || region.currency,
      units: preferences.units || region.units,
      taxPercent: preferences.taxPercent ?? region.suggestedTax,
      areaUnit: preferences.areaUnit || region.areaUnit,
      volumeUnit: preferences.volumeUnit || region.volumeUnit,
      moneyFormat: preferences.moneyFormat || region.moneyFormat,
    };
    try {
      await db.projects.add(project);
      queueSync();
      setName('');
      setError('');
    } catch {
      setError('Could not save this project on this device. Check available storage.');
    }
  }

  return <section className="panel projects-page">
    <h1>Projects</h1>
    <p>Create a project and find it here, even when you are offline. Used the old app? <Link to="/import">Bring in your old projects</Link>.</p>
    {supabase && <div className="project-sync">
      {ownerId ? <div className="project-sync-actions"><span>Cloud sync is on</span><button className="button" type="button" onClick={queueSync}>Sync now</button><button className="button" type="button" onClick={() => { void signOut(); }}>Sign out</button></div> : <>
        <p>Sign in to keep your projects on your other devices.</p>
        <form className="project-sync-actions" onSubmit={sendLink}>
          <label className="field" htmlFor="sync-email">Email<input id="sync-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></label>
          <button className={linkSent ? 'button' : 'button primary'} type="submit">{linkSent ? 'Send again' : 'Email me a sign-in code'}</button>
        </form>
        {linkSent && <form className="project-sync-actions" onSubmit={verifyCode}>
          <label className="field" htmlFor="sync-code">Code from the email<input id="sync-code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} value={code} onChange={event => setCode(event.target.value)} required /></label>
          <button className="button primary" type="submit">Sign in</button>
        </form>}
      </>}
      {syncMessage && <p role="status">{syncMessage}</p>}
    </div>}
    <form className="project-form" onSubmit={create}>
      <div className="field"><label htmlFor="project-name">Project name</label><input id="project-name" value={name} onChange={event => setName(event.target.value)} required maxLength={120} /></div>
      <div className="field"><label htmlFor="project-country">Country</label><select id="project-country" value={country} onChange={event => setCountry(event.target.value)}>{regions.map(region => <option key={region.code} value={region.code}>{region.country}</option>)}</select></div>
      <button className="button primary" type="submit">Create project</button>
    </form>
    {error && <p className="error" role="alert">{error}</p>}
    <h2>Saved projects</h2>
    {projects === undefined ? <p>Loading projects…</p> : projects.length === 0 ? <p>No projects yet.</p> : <ul className="project-list">{projects.map(project => <li key={project.id}><button type="button" className="project-open" onClick={() => open(project)}><strong>{project.name}</strong><span>{regions.find(region => region.code === project.country)?.country || project.country}</span><span>{project.currency || getRegion(project.country)?.currency}</span><span>{project.status === 'active' ? 'Active' : 'Archived'}</span></button></li>)}</ul>}
    {selected && <div id="project-detail" className="project-detail" tabIndex={-1}>
      <h2>{selected.name}</h2>
      <p>{getRegion(selected.country)?.country || selected.country} · {selected.currency || getRegion(selected.country)?.currency} · {selected.units === 'imperial' ? 'US customary' : 'Metric'} · {selected.taxPercent ?? getRegion(selected.country)?.suggestedTax}% tax</p>
      <form onSubmit={rename} className="field"><label htmlFor="rename-project">Project name</label><input id="rename-project" value={editedName} onChange={event => setEditedName(event.target.value)} required maxLength={120} /><button className="button" type="submit">Save name</button></form>
      {savedMessage && <p role="status">{savedMessage}</p>}
      <div className="project-actions"><Link className="button primary" to={`/projects/${selected.id}`}>Open estimate</Link><button className="button" type="button" onClick={toggleArchive}>{selected.status === 'archived' ? 'Restore project' : 'Archive project'}</button><button className="button danger" type="button" onClick={() => setConfirmDelete(true)}>Delete project</button><button className="button" type="button" onClick={() => setSelectedId(null)}>Close</button></div>
      {confirmDelete && <div className="delete-confirm" role="alertdialog" aria-modal="true" aria-labelledby="delete-heading" aria-describedby="delete-description"><h2 id="delete-heading">Delete project?</h2><p id="delete-description">Delete {selected.name}? This can’t be undone.</p><div className="project-actions"><button className="button" type="button" autoFocus onClick={() => setConfirmDelete(false)}>Cancel</button><button className="button danger" type="button" onClick={remove}>Delete</button></div></div>}
    </div>}
  </section>;
}
