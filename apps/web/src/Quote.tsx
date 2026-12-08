import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { estimateTotals } from '@plinthwise/engine';
import { getRegion } from '@plinthwise/regions';
import { db, type Project } from './db';
import { formatMoney, formatNumber } from './display';
import { calculate } from './Estimate';
import { syncIfSignedIn } from './sync';

type Business = { name: string; contact: string };
const BUSINESS_KEY = 'plinthwise.business';
function loadBusiness(): Business {
  try { return { name: '', contact: '', ...JSON.parse(localStorage.getItem(BUSINESS_KEY) || '{}') }; } catch { return { name: '', contact: '' }; }
}

export function Quote() {
  const { id = '' } = useParams();
  const project = useLiveQuery(() => db.projects.get(id), [id]);
  const items = useLiveQuery(async () => (await db.items.where('projectId').equals(id).sortBy('createdAt')).filter(item => !item.deletedAt), [id]);
  const [business, setBusiness] = useState(loadBusiness);
  const [status, setStatus] = useState('');

  if (project === undefined || items === undefined) return <section className="panel"><p>Loading quotation…</p></section>;
  if (!project || project.deletedAt) return <section className="panel"><h1>Project not found</h1><Link className="button" to="/projects">Back to projects</Link></section>;

  const currency = project.currency || getRegion(project.country)?.currency || 'USD';
  const taxPct = project.taxPercent ?? getRegion(project.country)?.suggestedTax ?? 0;
  const taxLabel = getRegion(project.country)?.taxLabel || 'Tax';
  const lines = items.map(item => calculate(item, project));
  const totals = estimateTotals(lines.map(line => ({ label: line.item.label, qty: line.qty, rate: line.item.rate })), taxPct);
  const money = (v: number) => formatMoney(project, v, currency);
  const validDays = project.quoteValidDays ?? 30;
  const today = new Date();
  const until = new Date(today.getTime() + validDays * 86400000);
  const date = (d: Date) => d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const number = `Q-${today.getFullYear()}-${project.id.slice(0, 6).toUpperCase()}`;

  function saveBusiness(next: Business) {
    setBusiness(next);
    try { localStorage.setItem(BUSINESS_KEY, JSON.stringify(next)); } catch { /* storage may be off */ }
  }
  function saveProject(changes: Partial<Project>) {
    void db.projects.update(id, { ...changes, updatedAt: new Date().toISOString(), dirty: true }).then(() => syncIfSignedIn());
  }
  async function share() {
    const text = [`${number} — ${project!.name}`, ...lines.map(l => `${l.item.label}: ${money(l.qty * l.item.rate)}`), `Total: ${money(totals.total)}`, business.name ? `From ${business.name}` : ''].filter(Boolean).join('\n');
    try {
      if (navigator.share) { await navigator.share({ title: `Quotation ${number}`, text }); return; }
      await navigator.clipboard.writeText(text);
      setStatus('Quotation summary copied. Paste it into WhatsApp or email.');
    } catch { /* user closed the share sheet */ }
  }

  return <section className="quote-page" aria-labelledby="quote-title">
    <div className="panel no-print quote-setup">
      <Link className="back-link" to={`/projects/${id}`}>← Estimate</Link>
      <h1 id="quote-title">Quotation</h1>
      <p>Fill in your details and your client’s, then print, save as PDF or share.</p>
      <div className="quote-fields">
        <div className="field"><label htmlFor="biz-name">Your business name</label><input id="biz-name" value={business.name} maxLength={120} onChange={e => saveBusiness({ ...business, name: e.target.value })} /></div>
        <div className="field"><label htmlFor="biz-contact">Your phone, email or address</label><input id="biz-contact" value={business.contact} maxLength={300} onChange={e => saveBusiness({ ...business, contact: e.target.value })} /></div>
        <div className="field"><label htmlFor="client-name">Client name</label><input id="client-name" key={`n${project.id}`} defaultValue={project.clientName || ''} maxLength={120} onBlur={e => saveProject({ clientName: e.target.value.trim() || undefined })} /></div>
        <div className="field"><label htmlFor="client-contact">Client phone, email or site address</label><input id="client-contact" key={`c${project.id}`} defaultValue={project.clientContact || ''} maxLength={300} onBlur={e => saveProject({ clientContact: e.target.value.trim() || undefined })} /></div>
        <div className="field"><label htmlFor="valid-days">Valid for (days)</label><input id="valid-days" inputMode="numeric" key={`v${project.id}`} defaultValue={validDays} onBlur={e => { const v = Math.round(Number(e.target.value)); if (v >= 1 && v <= 365) saveProject({ quoteValidDays: v }); else e.target.value = String(validDays); }} /></div>
        <div className="field quote-notes-field"><label htmlFor="quote-notes">Notes and terms</label><textarea id="quote-notes" key={`t${project.id}`} rows={3} maxLength={2000} defaultValue={project.quoteNotes || ''} placeholder="e.g. 50% advance, balance on completion. Rates include labour." onBlur={e => saveProject({ quoteNotes: e.target.value.trim() || undefined })} /></div>
      </div>
      <div className="project-actions">
        <button className="button primary" type="button" onClick={() => window.print()}>Print or save as PDF</button>
        <button className="button" type="button" onClick={() => { void share(); }}>Share</button>
      </div>
      {status && <p role="status">{status}</p>}
    </div>

    <article className="quote-doc" aria-label="Quotation preview">
      <header className="quote-head">
        <div>
          <h2>{business.name || 'Your business name'}</h2>
          {business.contact && <p>{business.contact}</p>}
        </div>
        <div className="quote-ref">
          <strong>QUOTATION</strong>
          <span>{number}</span>
          <span>Date: {date(today)}</span>
          <span>Valid until: {date(until)}</span>
        </div>
      </header>
      <div className="quote-to">
        <span>Prepared for</span>
        <strong>{project.clientName || 'Client name'}</strong>
        {project.clientContact && <p>{project.clientContact}</p>}
        <p>Project: {project.name}</p>
      </div>
      {lines.length === 0 ? <p>No work in this estimate yet.</p> : <table className="quote-table">
        <thead><tr><th scope="col">#</th><th scope="col">Work</th><th scope="col" className="num">Quantity</th><th scope="col" className="num">Rate</th><th scope="col" className="num">Amount</th></tr></thead>
        <tbody>{lines.map((line, i) => <tr key={line.item.id}>
          <td>{i + 1}</td>
          <td><strong>{line.item.label}</strong><small>{line.details.join(' · ')}</small></td>
          <td className="num">{formatNumber(line.qty)} {line.unit}</td>
          <td className="num">{money(line.item.rate)}</td>
          <td className="num">{money(line.qty * line.item.rate)}</td>
        </tr>)}</tbody>
      </table>}
      <dl className="estimate-totals quote-totals">
        <div><dt>Subtotal</dt><dd>{money(totals.subtotal)}</dd></div>
        {taxPct > 0 && <div><dt>{taxLabel} ({taxPct}%)</dt><dd>{money(totals.tax)}</dd></div>}
        <div className="grand"><dt>Total</dt><dd>{money(totals.total)}</dd></div>
      </dl>
      {project.quoteNotes && <div className="quote-notes"><strong>Notes and terms</strong><p>{project.quoteNotes}</p></div>}
      <footer className="quote-foot">Quantities worked out with Plinthwise. Prices in {currency}.</footer>
    </article>
  </section>;
}
