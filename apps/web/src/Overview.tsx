import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight, BadgeDollarSign, FileText, FolderOpen, Globe2, Layers, LibraryBig, Plus, Sparkles,
} from 'lucide-react';
import { allItems } from '@plinthwise/catalogue';
import { db } from './db';

const workspaceCards = [
  { path: '/projects', title: 'Projects', subtitle: 'Create & manage active builds', icon: FolderOpen },
  { path: '/catalogue', title: 'Catalogue', subtitle: '137+ construction work items', icon: LibraryBig },
  { path: '/quotes', title: 'Quotes', subtitle: 'Branded PDF & client approval', icon: FileText },
  { path: '/pricing', title: 'Pricing', subtitle: 'Free & Pro plans', icon: BadgeDollarSign },
  { path: '/settings', title: 'Settings', subtitle: 'Country, units, currency & tax', icon: Globe2 },
];

/** Smoothly animates an integer from 0 to target (respects prefers-reduced-motion). */
function useCountUp(target: number, durationMs = 550): number {
  const [val, setVal] = useState(target);

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || target <= 0) {
      setVal(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return val;
}

export function Overview() {
  const projects = useLiveQuery(
    () => db.projects.orderBy('updatedAt').reverse().filter(p => !p.deletedAt).toArray(),
    [],
  );
  const items = useLiveQuery(
    () => db.items.filter(i => !i.deletedAt).toArray(),
    [],
  );
  const rates = useLiveQuery(() => db.rates.count(), []);

  const activeProjects = projects ?? [];
  const activeItems = items ?? [];

  const projectCount = useCountUp(activeProjects.length);
  const lineCount = useCountUp(activeItems.length);
  const rateCount = useCountUp(rates ?? 0);
  const catalogueCount = useCountUp(allItems.length);

  const recentProjects = activeProjects.slice(0, 3);
  const firstProjectId = recentProjects[0]?.id;

  return (
    <div className="overview-stack">
      {/* Concept 1: Architectural Studio Editorial Photo Hero */}
      <section className="hero hero-studio">
        <img
          src={`${import.meta.env.BASE_URL}hero-studio.jpg`}
          alt=""
          aria-hidden="true"
          className="hero-studio-photo"
        />
        <div className="hero-studio-scrim" aria-hidden="true" />
        <div className="hero-copy">
          <span className="hero-eyebrow">
            <Layers size={14} aria-hidden="true" />
            Architectural Studio · 12-Phase Engine
          </span>
          <h1>Plans in.<br />Priced quotes out.</h1>
          <p>
            Calculate every phase from excavation and steel to tiles and paint, then send a branded quote your client accepts online.
          </p>
          <div className="hero-actions">
            <Link
              className="button primary btn-kinetic"
              to={firstProjectId ? `/projects/${firstProjectId}` : '/projects'}
            >
              <span className="btn-sheen" aria-hidden="true" />
              <Plus size={18} aria-hidden="true" />
              <span>{firstProjectId ? 'New 12-Phase Estimate' : 'Start 12-Phase Estimate'}</span>
              <ArrowRight className="btn-arrow" size={18} aria-hidden="true" />
            </Link>
            <Link className="button hero-ghost btn-kinetic-subtle" to="/projects">
              <span>View Projects</span>
              <ArrowRight className="btn-arrow" size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="hero-studio-tag" aria-hidden="true">
          <span className="pin-dot" />
          <span>Base to End Finishing · Offline Ready</span>
        </div>
      </section>

      {/* 4 Live Animated KPI Cards */}
      <section className="kpi-strip" aria-label="Workspace metrics">
        <Link to="/projects" className="kpi-card" style={{ '--stagger': 0 } as React.CSSProperties}>
          <span className="kpi-label">Active Projects</span>
          <strong className="kpi-value">{projectCount}</strong>
          <span className="kpi-sub">Synced offline & cloud</span>
        </Link>
        <Link to="/projects" className="kpi-card" style={{ '--stagger': 1 } as React.CSSProperties}>
          <span className="kpi-label">Estimated Work Lines</span>
          <strong className="kpi-value">{lineCount}</strong>
          <span className="kpi-sub">Engine-verified math</span>
        </Link>
        <Link to="/catalogue" className="kpi-card" style={{ '--stagger': 2 } as React.CSSProperties}>
          <span className="kpi-label">Saved Rate Cards</span>
          <strong className="kpi-value">{rateCount}</strong>
          <span className="kpi-sub">Your local market rates</span>
        </Link>
        <Link to="/catalogue" className="kpi-card" style={{ '--stagger': 3 } as React.CSSProperties}>
          <span className="kpi-label">Work Catalogue</span>
          <strong className="kpi-value">{catalogueCount}</strong>
          <span className="kpi-sub">5 phases · 21 trades</span>
        </Link>
      </section>

      {/* Recent Projects Quick-Resume */}
      {recentProjects.length > 0 && (
        <section className="recent-section" aria-labelledby="recent-title">
          <div className="section-head">
            <h2 id="recent-title">Recent Projects</h2>
            <Link className="text-button" to="/projects">
              View all <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="recent-grid">
            {recentProjects.map((proj, idx) => {
              const count = activeItems.filter(i => i.projectId === proj.id).length;
              const pct = Math.min(100, Math.round((count / 16) * 100));
              return (
                <article
                  key={proj.id}
                  className="recent-card"
                  style={{ '--stagger': idx } as React.CSSProperties}
                >
                  <div className="recent-top">
                    <strong>{proj.name}</strong>
                    <span className="recent-badge">{proj.country} · {proj.currency || 'USD'}</span>
                  </div>
                  <div className="recent-meta">
                    <span>{count} {count === 1 ? 'work line' : 'work lines'}</span>
                    <span>{count >= 12 ? 'Full BOQ ready' : count > 0 ? 'In progress' : 'Ready to generate'}</span>
                  </div>
                  <div className="recent-bar" aria-hidden="true">
                    <div className="recent-bar-fill" style={{ width: `${Math.max(8, pct)}%` }} />
                  </div>
                  <div className="recent-actions">
                    <Link className="button primary btn-sm btn-kinetic" to={`/projects/${proj.id}`}>
                      <span>Open Estimate</span>
                      <ArrowRight className="btn-arrow" size={14} aria-hidden="true" />
                    </Link>
                    {count > 0 && (
                      <Link className="button btn-sm btn-kinetic-subtle" to={`/projects/${proj.id}/quote`}>
                        <span>Quote</span>
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Workspace Quick-Access Bento */}
      <section className="tools" aria-labelledby="workspace-title">
        <div className="section-head">
          <h2 id="workspace-title">Workspace</h2>
          <span className="workspace-hint">
            <Sparkles size={14} aria-hidden="true" /> Offline-ready PWA
          </span>
        </div>
        <div className="cards">
          {workspaceCards.map(({ path, title, subtitle, icon: Icon }, idx) => (
            <Link
              className="card card-animated"
              key={path}
              to={path}
              style={{ '--stagger': idx } as React.CSSProperties}
            >
              <span className="tile"><Icon size={22} aria-hidden="true" /></span>
              <span className="card-copy">
                <strong>{title}</strong>
                <small>{subtitle}</small>
              </span>
              <ArrowRight className="card-arrow" size={18} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <footer className="site-footer">
        <span>
          Plinthwise · Sold by Shahid Akram · Payments by Paddle ·{' '}
          <a href="mailto:shahid@zotirlabs.com">shahid@zotirlabs.com</a>
        </span>
        <nav aria-label="Legal">
          <Link to="/pricing">Pricing</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/refunds">Refunds</Link>
        </nav>
      </footer>
    </div>
  );
}
