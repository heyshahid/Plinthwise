import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, rateId, type Project, type RateEntry } from './db';
import { catalogueUnitLabel } from './display';
import { syncIfSignedIn } from './sync';
import { getRegion } from '@plinthwise/regions';
import { UNIT_LABELS, allItems, catalogue, searchItems, type FlatItem } from '@plinthwise/catalogue';

export function Catalogue() {
  const [query, setQuery] = useState('');
  const [phaseId, setPhaseId] = useState('all');
  const projects = useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().filter(p => !p.deletedAt).toArray(), []);
  const activeProject = projects?.[0];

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
                  <ul>{items.map(item => <ItemRow key={item.id} item={item} activeProject={activeProject} />)}</ul>
                </div>
              ))}
            </details>
          ))}
        </div>
      </section>
    ))}
  </section>;
}

function ItemRow({ item, activeProject }: { item: FlatItem; activeProject?: Project }) {
  const [adding, setAdding] = useState(false);
  const tiers = item.spec ? Object.entries(item.spec) : [];
  const unitDisplay = activeProject ? `per ${catalogueUnitLabel(item.unit, activeProject)}` : UNIT_LABELS[item.unit];
  return <li className="catalogue-item">
    <div className="catalogue-item-main">
      <span>{item.name}</span>
      {item.aka?.length ? <span className="catalogue-aka">Also: {item.aka.join(', ')}</span> : null}
      {tiers.length ? <span className="catalogue-aka">{tiers.map(([tier, text]) => `${tier.charAt(0).toUpperCase()}${tier.slice(1)}: ${text}`).join(' · ')}</span> : null}
    </div>
    <span className="catalogue-unit">{unitDisplay}</span>
    {item.engine ? <span className="badge-calc" title="Quantities and materials are worked out for you">Auto quantity</span> : null}
    <button type="button" className="text-button catalogue-add" aria-expanded={adding} onClick={() => setAdding(!adding)}>
      <Plus size={16} aria-hidden="true" />Add to estimate
    </button>
    {adding && <AddToProject item={item} />}
  </li>;
}

const TIERS = ['economy', 'standard', 'luxury'] as const;
type Tier = (typeof TIERS)[number];
const TIER_NAMES: Record<Tier, string> = { economy: 'Economy', standard: 'Standard', luxury: 'Luxury' };

/**
 * Pick a project, keep your own rates for this item (per tier, in that project's currency and unit),
 * then open the estimate with this item filled in (see Estimate's ?item= handling).
 */
function AddToProject({ item }: { item: FlatItem }) {
  const navigate = useNavigate();
  const projects = useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().filter(p => !p.deletedAt).toArray(), []);
  const [projectId, setProjectId] = useState('');
  const project = projects?.find(p => p.id === projectId) ?? projects?.[0];
  const currency = project ? project.currency || getRegion(project.country)?.currency || 'USD' : '';
  const unitLabel = project ? catalogueUnitLabel(item.unit, project) : '';
  const key = project ? rateId(currency, unitLabel, item.id) : '';
  const saved = useLiveQuery(() => (key ? db.rates.get(key) : undefined), [key]);
  const [typed, setTyped] = useState<Partial<Record<Tier, string>>>({});
  const [tier, setTier] = useState<Tier>('standard');

  if (projects === undefined) return null;
  if (!project) return <p className="catalogue-addbox">No projects yet. <Link className="text-button" to="/projects">Create a project</Link> first.</p>;
  const value = (t: Tier) => typed[t] ?? (saved?.[t] !== undefined ? String(saved[t]) : '');
  const base = `add-${item.id}`;

  async function go() {
    const entry: RateEntry = { id: key, itemId: item.id, currency, unitLabel, createdAt: saved?.createdAt ?? new Date().toISOString(), updatedAt: new Date().toISOString(), ownerId: saved?.ownerId, dirty: true };
    for (const t of TIERS) { const v = Number(value(t)); if (value(t).trim() !== '' && Number.isFinite(v) && v >= 0) entry[t] = v; }
    const changed = TIERS.some(t => entry[t] !== saved?.[t]);
    if (changed && TIERS.some(t => entry[t] !== undefined)) { await db.rates.put(entry); void syncIfSignedIn(); }
    const rate = entry[tier];
    navigate(`/projects/${project!.id}?item=${encodeURIComponent(item.id)}${rate !== undefined ? `&rate=${rate}` : ''}`);
  }

  return <div className="catalogue-addbox">
    <div className="field">
      <label htmlFor={`${base}-project`}>Project</label>
      <select id={`${base}-project`} value={project.id} onChange={e => { setProjectId(e.target.value); setTyped({}); }}>
        {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </div>
    <fieldset className="catalogue-tiers">
      <legend>Your rate per {unitLabel} ({currency}) <span className="optional">— saved for next time</span></legend>
      {TIERS.map(t => <div key={t} className="catalogue-tier">
        <label><input type="radio" name={`${base}-tier`} checked={tier === t} onChange={() => setTier(t)} /> {TIER_NAMES[t]}</label>
        <input aria-label={`${TIER_NAMES[t]} rate`} inputMode="decimal" value={value(t)} placeholder="—"
          onChange={e => setTyped({ ...typed, [t]: e.target.value })} />
        {item.spec?.[t] && <small>{item.spec[t]}</small>}
      </div>)}
    </fieldset>
    <button type="button" className="button primary" onClick={() => { void go(); }}>Continue</button>
  </div>;
}
