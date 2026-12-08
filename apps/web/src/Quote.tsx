import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { estimateTotals } from '@plinthwise/engine';
import { getRegion } from '@plinthwise/regions';
import { db, type Project } from './db';
import { formatMoney, formatNumber } from './display';
import { calculate } from './Estimate';
import { syncIfSignedIn } from './sync';

type Template = 'classic' | 'bold' | 'minimal';
type Business = {
  name: string; contact: string; template: Template;
  /** Small images as data URLs, resized before saving so they fit in local storage. */
  logo?: string; signature?: string; signName?: string;
  /** Default terms, used when a project has no notes of its own. */
  terms?: string;
};
const TEMPLATES: { id: Template; name: string }[] = [
  { id: 'classic', name: 'Classic' }, { id: 'bold', name: 'Bold' }, { id: 'minimal', name: 'Minimal' },
];
const BUSINESS_KEY = 'plinthwise.business';
const EMPTY_BUSINESS: Business = { name: '', contact: '', template: 'classic' };
function loadBusiness(): Business {
  try { return { ...EMPTY_BUSINESS, ...JSON.parse(localStorage.getItem(BUSINESS_KEY) || '{}') }; } catch { return EMPTY_BUSINESS; }
}

/** Reads an image file and shrinks it to fit in a box, as PNG (keeps transparency). */
function readImage(file: File, maxW: number, maxH: number): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('Choose an image file.')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
    img.src = url;
  });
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
    try { localStorage.setItem(BUSINESS_KEY, JSON.stringify(next)); } catch { setStatus('Could not save on this device. Try a smaller image.'); }
  }
  async function pickImage(event: React.ChangeEvent<HTMLInputElement>, field: 'logo' | 'signature') {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const data = field === 'logo' ? await readImage(file, 360, 160) : await readImage(file, 360, 120);
      saveBusiness({ ...business, [field]: data });
      setStatus('');
    } catch (e) { setStatus((e as Error).message); }
  }
  const terms = project.quoteNotes || business.terms || '';
  async function exportExcel() {
    const { default: writeXlsxFile } = await import('write-excel-file/browser');
    const bold = { fontWeight: 'bold' as const };
    const head = ['#', 'Work', 'Details', 'Quantity', 'Unit', `Rate (${currency})`, `Amount (${currency})`].map(value => ({ value, ...bold }));
    const rows = [
      [{ value: business.name || 'Quotation', ...bold }],
      [business.contact || null],
      [],
      [{ value: 'Quotation', ...bold }, number],
      ['Date', date(today)],
      ['Valid until', date(until)],
      ['Client', project!.clientName || ''],
      ['Project', project!.name],
      [],
      head,
      ...lines.map((l, i) => [i + 1, l.item.label, l.details.join(' · '), Number(l.qty.toFixed(3)), l.unit,
        { value: l.item.rate, format: '#,##0.00' }, { value: l.qty * l.item.rate, format: '#,##0.00' }]),
      [],
      [null, null, null, null, null, 'Subtotal', { value: totals.subtotal, format: '#,##0.00' }],
      ...(taxPct > 0 ? [[null, null, null, null, null, `${taxLabel} (${taxPct}%)`, { value: totals.tax, format: '#,##0.00' }]] : []),
      [null, null, null, null, null, { value: 'Total', ...bold }, { value: totals.total, format: '#,##0.00', ...bold }],
      ...(terms ? [[], [{ value: 'Notes and terms', ...bold }], [terms]] : []),
    ];
    const safeName = project!.name.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 60) || 'Quotation';
    await writeXlsxFile(rows, { sheet: 'Quotation', columns: [{ width: 5 }, { width: 34 }, { width: 40 }, { width: 12 }, { width: 10 }, { width: 16 }, { width: 18 }] })
      .toFile(`${safeName} ${number}.xlsx`);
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
        <div className="field quote-notes-field"><label htmlFor="quote-notes">Notes and terms for this project <span className="optional">(leave empty to use your usual terms)</span></label><textarea id="quote-notes" key={`t${project.id}`} rows={3} maxLength={2000} defaultValue={project.quoteNotes || ''} placeholder="e.g. 50% advance, balance on completion. Rates include labour." onBlur={e => saveProject({ quoteNotes: e.target.value.trim() || undefined })} /></div>
      </div>
      <details className="quote-brand">
        <summary>Your letterhead: logo, terms, signature and design</summary>
        <div className="quote-fields">
          <div className="field">
            <span className="field-label">Logo</span>
            <div className="image-pick">
              {business.logo && <img src={business.logo} alt="Your logo" />}
              <label className="button file-button">{business.logo ? 'Change logo' : 'Upload logo'}<input type="file" accept="image/*" onChange={e => { void pickImage(e, 'logo'); }} /></label>
              {business.logo && <button type="button" className="text-button danger" onClick={() => saveBusiness({ ...business, logo: undefined })}>Remove</button>}
            </div>
          </div>
          <div className="field">
            <span className="field-label">Signature <span className="optional">(photo or scan)</span></span>
            <div className="image-pick">
              {business.signature && <img src={business.signature} alt="Your signature" />}
              <label className="button file-button">{business.signature ? 'Change signature' : 'Upload signature'}<input type="file" accept="image/*" onChange={e => { void pickImage(e, 'signature'); }} /></label>
              {business.signature && <button type="button" className="text-button danger" onClick={() => saveBusiness({ ...business, signature: undefined })}>Remove</button>}
            </div>
          </div>
          <div className="field"><label htmlFor="sign-name">Name under signature</label><input id="sign-name" value={business.signName || ''} maxLength={120} placeholder="e.g. Ahmed Khan, Director" onChange={e => saveBusiness({ ...business, signName: e.target.value })} /></div>
          <div className="field quote-notes-field"><label htmlFor="biz-terms">Your usual terms</label><textarea id="biz-terms" rows={3} maxLength={2000} value={business.terms || ''} placeholder="e.g. 50% advance, balance on completion. Prices valid for 30 days." onChange={e => saveBusiness({ ...business, terms: e.target.value })} /></div>
          <fieldset className="field quote-notes-field template-pick">
            <legend className="field-label">Design</legend>
            {TEMPLATES.map(t => <label key={t.id} className={`template-option tpl-${t.id}`}>
              <input type="radio" name="template" checked={business.template === t.id} onChange={() => saveBusiness({ ...business, template: t.id })} />
              <span className="template-swatch" aria-hidden="true"><span /><span /><span /></span>{t.name}
            </label>)}
          </fieldset>
        </div>
      </details>
      <div className="project-actions">
        <button className="button primary" type="button" onClick={() => window.print()}>Print or save as PDF</button>
        <button className="button" type="button" disabled={lines.length === 0} onClick={() => { void exportExcel().catch(() => setStatus('Excel file could not be made. Try again.')); }}>Download Excel</button>
        <button className="button" type="button" onClick={() => { void share(); }}>Share</button>
      </div>
      {status && <p role="status">{status}</p>}
    </div>

    <article className={`quote-doc tpl-${business.template}`} aria-label="Quotation preview">
      <header className="quote-head">
        <div className="quote-from">
          {business.logo && <img className="quote-logo" src={business.logo} alt="" />}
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
      {terms && <div className="quote-notes"><strong>Notes and terms</strong><p>{terms}</p></div>}
      <div className="quote-sign">
        <div>
          {business.signature ? <img src={business.signature} alt="" /> : <span className="sign-space" />}
          <span className="sign-line">{business.signName || business.name || 'Authorised signature'}</span>
          <small>For {business.name || 'the contractor'}</small>
        </div>
        <div>
          <span className="sign-space" />
          <span className="sign-line">Accepted by client</span>
          <small>Name, signature and date</small>
        </div>
      </div>
      <footer className="quote-foot">Quantities worked out with Plinthwise. Prices in {currency}.</footer>
    </article>
  </section>;
}
