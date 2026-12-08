import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Project } from './db';
import { getRegion, regions } from '@plinthwise/regions';

function savedCountry() {
  try {
    const code = JSON.parse(localStorage.getItem('plinthwise.region') || 'null')?.country;
    if (getRegion(code)) return code as string;
  } catch { /* Use the first available region. */ }
  return regions[0]?.code || 'US';
}

export function Projects() {
  const projects = useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().toArray(), []);
  const [name, setName] = useState('');
  const [country, setCountry] = useState(savedCountry);
  const [error, setError] = useState('');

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
      id: crypto.randomUUID(), name: trimmed, country, status: 'active', createdAt: now, updatedAt: now,
      currency: preferences.currency || region.currency,
      units: preferences.units || region.units,
      taxPercent: preferences.taxPercent ?? region.suggestedTax,
      areaUnit: preferences.areaUnit || region.areaUnit,
      volumeUnit: preferences.volumeUnit || region.volumeUnit,
      moneyFormat: preferences.moneyFormat || region.moneyFormat,
    };
    try {
      await db.projects.add(project);
      setName('');
      setError('');
    } catch {
      setError('Could not save this project on this device. Check available storage.');
    }
  }

  return <section className="panel projects-page">
    <h1>Projects</h1>
    <p>Create a project and find it here, even when you are offline.</p>
    <form className="project-form" onSubmit={create}>
      <div className="field"><label htmlFor="project-name">Project name</label><input id="project-name" value={name} onChange={event => setName(event.target.value)} required maxLength={120} /></div>
      <div className="field"><label htmlFor="project-country">Country</label><select id="project-country" value={country} onChange={event => setCountry(event.target.value)}>{regions.map(region => <option key={region.code} value={region.code}>{region.country}</option>)}</select></div>
      <button className="button primary" type="submit">Create project</button>
    </form>
    {error && <p className="error" role="alert">{error}</p>}
    <h2>Saved projects</h2>
    {projects === undefined ? <p>Loading projects…</p> : projects.length === 0 ? <p>No projects yet.</p> : <ul className="project-list">{projects.map(project => <li key={project.id}><strong>{project.name}</strong><span>{regions.find(region => region.code === project.country)?.country || project.country}</span><span>{project.currency || getRegion(project.country)?.currency}</span><span>{project.status === 'active' ? 'Active' : 'Archived'}</span></li>)}</ul>}
  </section>;
}
