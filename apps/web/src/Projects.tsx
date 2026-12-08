import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Project } from './db';
import { regions } from '@plinthwise/regions';

export function Projects() {
  const projects = useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().toArray(), []);
  const [name, setName] = useState('');
  const [country, setCountry] = useState('US');
  const [error, setError] = useState('');

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const project: Project = { id: crypto.randomUUID(), name: trimmed, country, status: 'active', createdAt: now, updatedAt: now };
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
    {projects === undefined ? <p>Loading projects…</p> : projects.length === 0 ? <p>No projects yet.</p> : <ul className="project-list">{projects.map(project => <li key={project.id}><strong>{project.name}</strong><span>{regions.find(region => region.code === project.country)?.country || project.country}</span><span>{project.status}</span></li>)}</ul>}
  </section>;
}
