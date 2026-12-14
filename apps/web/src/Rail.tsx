import { Link, NavLink, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { BadgeDollarSign, Download, HelpCircle, Plus, Settings } from 'lucide-react';
import { picSrc, useProjectPics } from './projectPics';
import { db } from './db';
import { AccountButton } from './Account';

const TONES = ['tone-a', 'tone-b', 'tone-c', 'tone-d', 'tone-e'];
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('') || 'P';

/** Thin strip on the far left: the logo, one square per active project, and a + to start a new one. */
export function Rail() {
  const { pathname } = useLocation();
  const pics = useProjectPics();
  const projects = useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().filter(p => !p.deletedAt && p.status === 'active').limit(8).toArray(), []);
  return <aside className="rail" aria-label="Your projects">
    <Link className="rail-logo" to="/" aria-label="Plinthwise home"><img src={`${import.meta.env.BASE_URL}icon.svg`} width="30" height="30" alt="" /></Link>
    <div className="rail-projects">
      {projects?.map((p, i) => <NavLink key={p.id} to={`/projects/${p.id}`} className={({ isActive }) => `rail-item ${TONES[i % TONES.length]}${isActive || pathname.startsWith(`/projects/${p.id}/`) ? ' on' : ''}`} title={p.name} aria-label={p.name}>{picSrc(pics[p.id]) ? <img src={picSrc(pics[p.id])} alt="" referrerPolicy="no-referrer" /> : initials(p.name)}</NavLink>)}
      <Link className="rail-item rail-add" to="/projects" title="New project" aria-label="New project"><Plus size={16} aria-hidden="true" /></Link>
    </div>
    <div className="rail-foot">
      <NavLink className="rail-icon" to="/pricing" title="Pricing" aria-label="Pricing"><BadgeDollarSign size={18} aria-hidden="true" /></NavLink>
      <NavLink className="rail-icon" to="/get-app" title="Get the app" aria-label="Get the app"><Download size={18} aria-hidden="true" /></NavLink>
      <NavLink className="rail-icon" to="/tools" title="Field tools and help" aria-label="Field tools and help"><HelpCircle size={18} aria-hidden="true" /></NavLink>
      <NavLink className="rail-icon" to="/settings" title="Region and units" aria-label="Region and units"><Settings size={18} aria-hidden="true" /></NavLink>
      <AccountButton variant="rail" />
    </div>
  </aside>;
}
