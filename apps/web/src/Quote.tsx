import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { estimateTotals } from '@plinthwise/engine';
import { getRegion } from '@plinthwise/regions';
import { db, type Project } from './db';
import { formatMoney, formatNumber } from './display';
import { calculate, kindTitle } from './Estimate';
import { supabase, syncIfSignedIn } from './sync';
import { QuoteDoc, type QuoteSnapshot } from './QuoteDoc';

type Template = QuoteSnapshot['business']['template'];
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
  const doc: QuoteSnapshot = {
    v: 1,
    business: { name: business.name, contact: business.contact, template: business.template, logo: business.logo, signature: business.signature, signName: business.signName },
    number, date: date(today), validUntil: date(until),
    client: { name: project.clientName || '', contact: project.clientContact || '' },
    projectName: project.name, currency,
    lines: lines.map(l => ({ label: l.item.label, details: [kindTitle(l.item), ...l.details].filter(Boolean).join(' · '), qty: `${formatNumber(l.qty)} ${l.unit}`, rate: money(l.item.rate), amount: money(l.qty * l.item.rate) })),
    subtotal: money(totals.subtotal),
    tax: taxPct > 0 ? { label: `${taxLabel} (${taxPct}%)`, amount: money(totals.tax) } : undefined,
    total: money(totals.total), terms,
  };
  const validUntilIso = until.toISOString().slice(0, 10);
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
      ...lines.map((l, i) => [i + 1, l.item.label, [kindTitle(l.item), ...l.details].filter(Boolean).join(' · '), Number(l.qty.toFixed(3)), l.unit,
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
      <ShareLinks projectId={id} doc={doc} validUntil={validUntilIso} canShare={lines.length > 0} />
    </div>

    <QuoteDoc doc={doc} />
  </section>;
}

type ShareRow = { id: string; status: 'sent' | 'accepted' | 'withdrawn'; created_at: string; accepted_name: string | null; accepted_at: string | null; snapshot: { total: string } };
const shareUrl = (token: string) => `${location.origin}${import.meta.env.BASE_URL}q/${token}`;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Publish a frozen copy of this quotation as a link the client can open and accept. Needs sign-in. */
function ShareLinks({ projectId, doc, validUntil, canShare }: { projectId: string; doc: QuoteSnapshot; validUntil: string; canShare: boolean }) {
  const [signedIn, setSignedIn] = useState<boolean | undefined>(undefined);
  const [rows, setRows] = useState<ShareRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  async function refresh() {
    if (!supabase) { setSignedIn(false); return; }
    const { data: { session } } = await supabase.auth.getSession();
    setSignedIn(!!session);
    if (!session) return;
    const { data } = await supabase.from('quote_shares').select('id,status,created_at,accepted_name,accepted_at,snapshot->total')
      .eq('project_id', projectId).neq('status', 'withdrawn').order('created_at', { ascending: false }).limit(10);
    setRows(((data || []) as unknown as (ShareRow & { total: string })[]).map(r => ({ ...r, snapshot: { total: r.total } })));
  }
  useEffect(() => { void refresh(); }, [projectId]);
  useEffect(() => {
    const again = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [projectId]);

  async function create() {
    if (!supabase || !navigator.onLine) { setNote('You need to be online to make a link.'); return; }
    setBusy(true); setNote('');
    const { data, error } = await supabase.from('quote_shares').insert({ project_id: projectId, snapshot: doc, valid_until: validUntil }).select('id').single();
    setBusy(false);
    if (error || !data) { setNote('The link could not be made. Try again.'); return; }
    await copy(data.id);
    await refresh();
  }
  async function copy(token: string) {
    try { await navigator.clipboard.writeText(shareUrl(token)); setNote('Link copied.'); } catch { setNote(shareUrl(token)); }
  }
  async function withdraw(token: string) {
    if (!supabase) return;
    await supabase.from('quote_shares').update({ status: 'withdrawn', updated_at: new Date().toISOString() }).eq('id', token);
    await refresh();
  }
  const message = (token: string) => `Quotation ${doc.number} from ${doc.business.name || 'us'} for ${doc.projectName}: ${doc.total}. View and accept here: ${shareUrl(token)}`;

  return <div className="quote-share">
    <h2>Send for acceptance</h2>
    {signedIn === undefined ? <p>Checking sign-in…</p> : !signedIn ? <p>Sign in on the <Link to="/projects">Projects</Link> page to send a link your client can open and accept.</p> : <>
      <p>Your client opens the link, reads the quotation and taps Accept. Each link is a fixed copy: if you change the estimate, make a new link.</p>
      <button className="button primary" type="button" disabled={busy || !canShare} onClick={() => { void create(); }}>{busy ? 'Making link…' : 'Make client link'}</button>
      {note && <p role="status" className="share-note">{note}</p>}
      {rows.length > 0 && <ul className="share-list">{rows.map(r => <li key={r.id}>
        <div>
          <strong className={r.status === 'accepted' ? 'share-accepted' : undefined}>{r.status === 'accepted' ? `Accepted by ${r.accepted_name}` : 'Waiting for client'}</strong>
          <span>{r.snapshot.total} · sent {shortDate(r.created_at)}{r.accepted_at ? ` · accepted ${shortDate(r.accepted_at)}` : ''}</span>
        </div>
        <div className="share-actions">
          <button type="button" className="text-button" onClick={() => { void copy(r.id); }}>Copy link</button>
          <a className="text-button" href={`https://wa.me/?text=${encodeURIComponent(message(r.id))}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a className="text-button" href={`mailto:?subject=${encodeURIComponent(`Quotation ${doc.number}`)}&body=${encodeURIComponent(message(r.id))}`}>Email</a>
          <a className="text-button" href={shareUrl(r.id)} target="_blank" rel="noopener noreferrer">Open</a>
          {r.status === 'sent' && <button type="button" className="text-button danger" onClick={() => { void withdraw(r.id); }}>Withdraw</button>}
        </div>
      </li>)}</ul>}
    </>}
  </div>;
}
