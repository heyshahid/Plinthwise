import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { UNIT_LABELS, allItems, catalogue, searchItems, type FlatItem } from '@plinthwise/catalogue';

export function Catalogue() {
  const [query, setQuery] = useState('');
  const [phaseId, setPhaseId] = useState('all');

  const found = useMemo(() => {
    const ids = new Set(searchItems(query).map(item => item.id));
    return allItems.filter(item => ids.has(item.id) && (phaseId === 'all' || item.phase.id === phaseId));
  }, [query, phaseId]);

  // Group back into phase → category → sub-category, keeping catalogue order.
  const tree = catalogue
    .filter(phase => phaseId === 'all' || phase.id === phaseId)
    .map(phase => ({
      phase,
      categories: phase.categories.map(category => ({
        category,
        subs: category.subs
          .map(sub => ({ sub, items: found.filter(item => item.sub.id === sub.id) }))
          .filter(group => group.items.length),
      })).filter(group => group.subs.length),
    })).filter(group => group.categories.length);

  const searching = query.trim().length > 0;
  const calculated = allItems.filter(item => item.engine).length;

  return <section className="panel catalogue-page" aria-labelledby="catalogue-title">
    <h1 id="catalogue-title">Catalogue</h1>
    <p>Every kind of construction work, from site clearing to handover. {allItems.length} items, {calculated} with
      automatic quantities. The rest are priced by quantity × your rate.</p>

    <div className="catalogue-tools">
      <label className="catalogue-search">
        <Search size={18} aria-hidden="true" />
        <span className="visually-hidden">Search the catalogue</span>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Search: door, plumbing, sariya, lakri…" />
      </label>
      <div className="catalogue-phases" role="group" aria-label="Phase">
        {[{ id: 'all', name: 'All phases' }, ...catalogue].map(phase => (
          <button key={phase.id} type="button" className="chip" aria-pressed={phaseId === phase.id}
            onClick={() => setPhaseId(phase.id)}>{phase.name}</button>
        ))}
      </div>
    </div>

    <p className="catalogue-count" role="status">{found.length} {found.length === 1 ? 'item' : 'items'}</p>

    {tree.length === 0 ? <div className="catalogue-empty">
      <p>Nothing matches “{query}”. Use <strong>Other work</strong> in an estimate to add it with your own unit and rate.</p>
    </div> : tree.map(({ phase, categories }) => (
      <section key={phase.id} className="catalogue-phase" aria-labelledby={`phase-${phase.id}`}>
        <h2 id={`phase-${phase.id}`}>{phase.name} <span>{phase.summary}</span></h2>
        <div className="catalogue-grid">
          {categories.map(({ category, subs }) => (
            <details key={category.id} className="catalogue-category" open={searching}>
              <summary>
                <span>{category.name}</span>
                <span className="catalogue-meta">{subs.reduce((n, s) => n + s.items.length, 0)} items</span>
              </summary>
              {subs.map(({ sub, items }) => (
                <div key={sub.id} className="catalogue-sub">
                  <h3>{sub.name}</h3>
                  <ul>{items.map(item => <ItemRow key={item.id} item={item} />)}</ul>
                </div>
              ))}
            </details>
          ))}
        </div>
      </section>
    ))}
  </section>;
}

function ItemRow({ item }: { item: FlatItem }) {
  const [adding, setAdding] = useState(false);
  const tiers = item.spec ? Object.entries(item.spec) : [];
  return <li className="catalogue-item">
    <div className="catalogue-item-main">
      <span>{item.name}</span>
      {item.aka?.length ? <span className="catalogue-aka">Also: {item.aka.join(', ')}</span> : null}
      {tiers.length ? <span className="catalogue-aka">{tiers.map(([tier, text]) => `${tier.charAt(0).toUpperCase()}${tier.slice(1)}: ${text}`).join(' · ')}</span> : null}
    </div>
    <span className="catalogue-unit">{UNIT_LABELS[item.unit]}</span>
    {item.engine ? <span className="badge-calc" title="Quantities and materials are worked out for you">Auto quantity</span> : null}
    <button type="button" className="text-button catalogue-add" aria-expanded={adding} onClick={() => setAdding(!adding)}>
      <Plus size={16} aria-hidden="true" />Add to estimate
    </button>
    {adding && <AddToProject item={item} />}
  </li>;
}

/** Pick a project, then open its estimate with this item filled in (see Estimate's ?item= handling). */
function AddToProject({ item }: { item: FlatItem }) {
  const navigate = useNavigate();
  const projects = useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().filter(p => !p.deletedAt).toArray(), []);
  const [projectId, setProjectId] = useState('');
  if (projects === undefined) return null;
  if (projects.length === 0) return <p className="catalogue-addbox">No projects yet. <Link className="text-button" to="/projects">Create a project</Link> first.</p>;
  const chosen = projectId || projects[0]!.id;
  const selectId = `add-${item.id}`;
  return <div className="catalogue-addbox">
    <label htmlFor={selectId}>Project</label>
    <select id={selectId} value={chosen} onChange={e => setProjectId(e.target.value)}>
      {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
    <button type="button" className="button primary" onClick={() => navigate(`/projects/${chosen}?item=${encodeURIComponent(item.id)}`)}>
      Continue
    </button>
  </div>;
}
