import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, FileText } from 'lucide-react';
import { estimateTotals } from '@plinthwise/engine';
import { getRegion } from '@plinthwise/regions';
import { db } from './db';
import { formatMoney } from './display';
import { calculate } from './Estimate';

export function QuotesHub() {
  const projects = useLiveQuery(
    () => db.projects.orderBy('updatedAt').reverse().filter(p => !p.deletedAt).toArray(),
    [],
  );
  const allItems = useLiveQuery(
    () => db.items.filter(i => !i.deletedAt).toArray(),
    [],
  );

  if (projects === undefined || allItems === undefined) {
    return <section className="panel"><p>Loading quotes…</p></section>;
  }

  return (
    <section className="panel quotes-hub" aria-labelledby="quotes-title">
      <div className="section-head">
        <div>
          <h1 id="quotes-title">Quotes & Proposals</h1>
          <p>Open any project quotation to customize letterhead, export PDF / Excel, or send a client approval link.</p>
        </div>
        <Link className="button primary btn-sm" to="/projects">New Project</Link>
      </div>

      {projects.length === 0 ? (
        <div className="catalogue-empty" style={{ marginTop: 24 }}>
          <p>No projects yet. Create a project or load the Sample Villa from Overview to generate your first quotation.</p>
          <Link className="button primary" to="/projects">Go to Projects</Link>
        </div>
      ) : (
        <div className="quotes-grid">
          {projects.map(project => {
            const pItems = allItems.filter(i => i.projectId === project.id);
            const lines = pItems.map(item => calculate(item, project));
            const taxPct = project.taxPercent ?? getRegion(project.country)?.suggestedTax ?? 0;
            const totals = estimateTotals(
              lines.map(l => ({ label: l.item.label, qty: l.qty, rate: l.item.rate })),
              taxPct,
            );
            const currency = project.currency || getRegion(project.country)?.currency || 'USD';
            const ready = lines.length > 0;

            return (
              <article key={project.id} className="recent-card">
                <div className="recent-top">
                  <div>
                    <strong>{project.name}</strong>
                    <div className="muted-note" style={{ fontSize: 12 }}>
                      Client: {project.clientName || 'Not set yet'}
                    </div>
                  </div>
                  <span className="recent-badge">{ready ? 'Ready to Quote' : 'Draft'}</span>
                </div>

                <div className="quote-hub-total">
                  <span>Estimated Total (incl. {taxPct}% tax)</span>
                  <strong>{formatMoney(project, totals.total, currency)}</strong>
                </div>

                <div className="recent-meta">
                  <span>{lines.length} {lines.length === 1 ? 'line item' : 'line items'}</span>
                  <span>Valid: {project.quoteValidDays ?? 30} days</span>
                </div>

                <div className="recent-actions">
                  {ready ? (
                    <Link className="button primary btn-sm btn-kinetic" to={`/projects/${project.id}/quote`}>
                      <FileText size={15} aria-hidden="true" />
                      <span>Open Quotation</span>
                      <ArrowRight className="btn-arrow" size={14} aria-hidden="true" />
                    </Link>
                  ) : null}
                  <Link className="button btn-sm" to={`/projects/${project.id}`}>
                    {ready ? 'Edit Estimate' : 'Add Work Items'}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
