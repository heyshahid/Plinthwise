import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { BRICKS_PER_M3, TRUCK_CAPACITY_M3, estimateTotals, masonry, paint, readyMixTrucks, slabVolume, toUsGal } from '@plinthwise/engine';
import { getRegion } from '@plinthwise/regions';
import { db, type EstimateItem, type EstimateKind, type Project } from './db';
import { formatMoney, formatNumber, projectUnits } from './display';
import { syncIfSignedIn } from './sync';

const KINDS: { kind: EstimateKind; title: string; hint: string }[] = [
  { kind: 'slab', title: 'Concrete slab or footing', hint: 'Priced by volume' },
  { kind: 'wall', title: 'Brick or block wall', hint: 'Priced by wall area' },
  { kind: 'paint', title: 'Paint', hint: 'Priced by painted area' },
];

type Line = { item: EstimateItem; qty: number; unit: string; details: string[]; explain: string[] };

/** Works out one line with the engine and converts it to the project's display units. */
function calculate(item: EstimateItem, project: Project): Line {
  const u = projectUnits(project);
  if (item.kind === 'slab') {
    const r = slabVolume({ lengthM: item.lengthM, widthM: item.widthM, thicknessM: item.thicknessM, wastePct: item.wastePct });
    const trucks = readyMixTrucks(r.grossM3, u.imperial ? TRUCK_CAPACITY_M3.us10yd3 : TRUCK_CAPACITY_M3.metric8m3);
    return { item, qty: u.volume(r.grossM3), unit: u.volumeLabel, details: [`Net ${formatNumber(u.volume(r.netM3))} ${u.volumeLabel}`, `${trucks} ready-mix ${trucks === 1 ? 'truck' : 'trucks'}`], explain: r.explain };
  }
  if (item.kind === 'wall') {
    const perM3 = ['PK', 'IN'].includes(project.country) ? BRICKS_PER_M3.southAsiaStandard : project.country === 'GB' ? BRICKS_PER_M3.ukMetric : undefined;
    const r = masonry({ lengthM: item.lengthM, heightM: item.widthM, thicknessM: item.thicknessM, openingsM2: item.openingsM2, wastePct: item.wastePct, unitsPerM3: perM3 });
    return { item, qty: u.area(r.netAreaM2), unit: u.areaLabel, details: [`${formatNumber(r.units, 0)} bricks`, `${formatNumber(r.cementBags, 0)} cement ${r.cementBags === 1 ? 'bag' : 'bags'}`, `${formatNumber(u.volume(r.sandM3))} ${u.volumeLabel} sand`], explain: r.explain };
  }
  const areaM2 = Math.max(0, item.lengthM * item.widthM - (item.openingsM2 || 0));
  const r = paint({ areaM2, finishCoats: item.coats ?? 2, wastePct: item.wastePct });
  const litres = u.imperial ? `${formatNumber(toUsGal(r.totalL), 1)} gal paint` : `${formatNumber(r.totalL, 1)} L paint`;
  return { item, qty: u.area(areaM2), unit: u.areaLabel, details: [litres, `${item.coats ?? 2} coats + primer`], explain: r.explain };
}

export function Estimate() {
  const { id = '' } = useParams();
  const project = useLiveQuery(() => db.projects.get(id), [id]);
  const items = useLiveQuery(async () => (await db.items.where('projectId').equals(id).sortBy('createdAt')).filter(item => !item.deletedAt), [id]);
  const [kind, setKind] = useState<EstimateKind>('slab');
  const empty = { label: '', length: '', width: '', thickness: '', openings: '', coats: '2', waste: '5', rate: '' };
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (project === undefined || items === undefined) return <section className="panel"><p>Loading estimate…</p></section>;
  if (!project || project.deletedAt) return <section className="panel"><h1>Project not found</h1><Link className="button" to="/projects">Back to projects</Link></section>;

  const u = projectUnits(project);
  const currency = project.currency || getRegion(project.country)?.currency || 'USD';
  const taxPct = project.taxPercent ?? getRegion(project.country)?.suggestedTax ?? 0;
  const lines = items.map(item => calculate(item, project));
  const totals = estimateTotals(lines.map(line => ({ label: line.item.label, qty: line.qty, rate: line.item.rate })), taxPct);
  const money = (v: number) => formatMoney(project, v, currency);
  const note = u.lengthLabel !== 'm' || u.areaLabel !== 'm²' || u.volumeLabel !== 'm³' ? 'Worked out in metres, then shown in your units.' : '';
  const kindInfo = KINDS.find(k => k.kind === kind)!;
  const second = kind === 'slab' ? 'Width' : 'Height';
  const unitFor = kind === 'slab' ? u.volumeLabel : u.areaLabel;
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value });

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nums = [form.length, form.width, form.rate, form.openings || '0', form.waste || '0'].map(Number);
    if (nums.some(v => !Number.isFinite(v) || v < 0) || (kind !== 'paint' && !(Number(form.thickness) > 0))) { setError('Enter sizes and a rate as numbers of 0 or more.'); return; }
    const now = new Date().toISOString();
    const values = {
      kind, label: form.label.trim() || kindInfo.title,
      lengthM: u.length(Number(form.length)), widthM: u.length(Number(form.width)),
      thicknessM: kind === 'paint' ? 0 : u.thickness(Number(form.thickness)),
      openingsM2: kind === 'slab' || !form.openings ? undefined : u.toM2(Number(form.openings)),
      coats: kind === 'paint' ? Math.min(10, Math.max(1, Math.round(Number(form.coats) || 2))) : undefined,
      wastePct: Math.min(100, Number(form.waste) || 0), rate: Number(form.rate), updatedAt: now, dirty: true,
    };
    if (editing) await db.items.update(editing, values);
    else await db.items.add({ ...values, id: crypto.randomUUID(), projectId: id, createdAt: now });
    setForm({ ...empty, rate: form.rate, waste: form.waste, coats: form.coats });
    setEditing(null);
    setError('');
    void syncIfSignedIn();
  }

  function edit(item: EstimateItem) {
    setKind(item.kind);
    setEditing(item.id);
    const r = (v: number) => String(Number(v.toFixed(4)));
    setForm({
      label: item.label, length: r(u.fromLength(item.lengthM)), width: r(u.fromLength(item.widthM)),
      thickness: item.kind === 'paint' ? '' : r(u.fromThickness(item.thicknessM)),
      openings: item.openingsM2 ? r(u.area(item.openingsM2)) : '', coats: String(item.coats ?? 2),
      waste: String(item.wastePct), rate: String(item.rate),
    });
    setError('');
    document.getElementById('item-kind')?.focus();
  }

  async function remove(itemId: string) {
    const now = new Date().toISOString();
    await db.items.update(itemId, { deletedAt: now, updatedAt: now, dirty: true });
    if (editing === itemId) { setEditing(null); setForm(empty); }
    void syncIfSignedIn();
  }

  return <section className="panel estimate-page" aria-labelledby="estimate-title">
    <Link className="back-link" to="/projects">← Projects</Link>
    <h1 id="estimate-title">{project.name}</h1>
    <div className="estimate-meta"><p>Estimate in {currency}, sizes in {u.lengthLabel}.</p>
      <label className="tax-field">Tax %<input inputMode="decimal" key={project.id} defaultValue={taxPct} onBlur={event => { const v = Number(event.target.value); if (Number.isFinite(v) && v >= 0 && v <= 100) void db.projects.update(id, { taxPercent: v, updatedAt: new Date().toISOString(), dirty: true }).then(() => syncIfSignedIn()); else event.target.value = String(taxPct); }} /></label></div>

    <form className="estimate-form" onSubmit={save} aria-label={editing ? 'Edit work' : 'Add work'}>
      <div className="field estimate-kind"><label htmlFor="item-kind">Work</label><select id="item-kind" value={kind} onChange={event => setKind(event.target.value as EstimateKind)}>{KINDS.map(k => <option key={k.kind} value={k.kind}>{k.title}</option>)}</select><small>{kindInfo.hint}</small></div>
      <div className="field"><label htmlFor="item-label">Name <span className="optional">(optional)</span></label><input id="item-label" value={form.label} onChange={set('label')} maxLength={80} placeholder={kindInfo.title} /></div>
      <div className="field"><label htmlFor="item-length">Length ({u.lengthLabel})</label><input id="item-length" inputMode="decimal" value={form.length} onChange={set('length')} required /></div>
      <div className="field"><label htmlFor="item-width">{second} ({u.lengthLabel})</label><input id="item-width" inputMode="decimal" value={form.width} onChange={set('width')} required /></div>
      {kind !== 'paint' && <div className="field"><label htmlFor="item-thickness">Thickness ({u.thicknessLabel})</label><input id="item-thickness" inputMode="decimal" value={form.thickness} onChange={set('thickness')} required /></div>}
      {kind === 'paint' && <div className="field"><label htmlFor="item-coats">Coats</label><input id="item-coats" inputMode="numeric" value={form.coats} onChange={set('coats')} /></div>}
      {kind !== 'slab' && <div className="field"><label htmlFor="item-openings">Doors and windows ({u.areaLabel})</label><input id="item-openings" inputMode="decimal" value={form.openings} onChange={set('openings')} placeholder="0" /></div>}
      <div className="field"><label htmlFor="item-waste">Waste (%)</label><input id="item-waste" inputMode="decimal" value={form.waste} onChange={set('waste')} /></div>
      <div className="field"><label htmlFor="item-rate">Rate per {unitFor} ({currency})</label><input id="item-rate" inputMode="decimal" value={form.rate} onChange={set('rate')} required /></div>
      <div className="form-buttons"><button className="button primary" type="submit">{editing ? 'Save changes' : 'Add to estimate'}</button>{editing && <button className="button" type="button" onClick={() => { setEditing(null); setForm(empty); setError(''); }}>Cancel</button>}</div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>

    {lines.length === 0 ? <p className="empty">No work added yet. Add a slab, wall or paint above to start the estimate.</p> : <>
      <ul className="estimate-lines">{lines.map(line => <li key={line.item.id} className={editing === line.item.id ? 'editing' : undefined}>
        <div className="line-main">
          <strong>{line.item.label}</strong>
          <span className="line-details">{line.details.join(' · ')}</span>
        </div>
        <div className="line-money">
          <span>{formatNumber(line.qty)} {line.unit} × {money(line.item.rate)}</span>
          <strong>{money(line.qty * line.item.rate)}</strong>
        </div>
        <div className="line-actions">
          <button type="button" className="text-button" aria-expanded={open === line.item.id} onClick={() => setOpen(open === line.item.id ? null : line.item.id)}>How was this worked out?</button>
          <button type="button" className="text-button" onClick={() => edit(line.item)}>Edit</button><button type="button" className="text-button danger" onClick={() => { void remove(line.item.id); }}>Remove</button>
        </div>
        {open === line.item.id && <ol className="explain">{note && <li className="explain-note">{note}</li>}{line.explain.map((text, i) => <li key={i}>{text}</li>)}</ol>}
      </li>)}</ul>
      <dl className="estimate-totals">
        <div><dt>Subtotal</dt><dd>{money(totals.subtotal)}</dd></div>
        <div><dt>Tax ({taxPct}%)</dt><dd>{money(totals.tax)}</dd></div>
        <div className="grand"><dt>Total</dt><dd>{money(totals.total)}</dd></div>
      </dl>
    </>}
  </section>;
}
