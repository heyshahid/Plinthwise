import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getItem } from '@plinthwise/catalogue';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BRICKS_PER_M3, TRUCK_CAPACITY_M3, aggregateMaterials, barLabel, electricalPoints, estimateTotals,
  masonry, paint, plaster, readyMixTrucks, rebarGrid, slabVolume, tiles, toUsGal, wholeHouseTemplate,
  type Bar, type HouseScope, type HouseTier, type MaterialContribution,
} from '@plinthwise/engine';
import { getRegion } from '@plinthwise/regions';
import { db, type EstimateItem, type EstimateKind, type Project } from './db';
import { catalogueUnitLabel, formatMoney, formatNumber, projectUnits } from './display';
import { syncIfSignedIn } from './sync';

type KindInfo = {
  kind: EstimateKind; title: string; hint: string; group: string;
  second?: 'Width' | 'Height'; thickness?: boolean; thicknessDefault?: { metric: string; imperial: string };
  openings?: boolean; coats?: boolean; tile?: boolean; steel?: boolean; points?: boolean; custom?: boolean; waste: string;
};

const KINDS: KindInfo[] = [
  { kind: 'slab', group: 'Structure', title: 'Concrete slab or footing', hint: 'Priced by gross volume (incl. waste)', second: 'Width', thickness: true, waste: '5' },
  { kind: 'steel', group: 'Structure', title: 'Steel bars (slab mesh)', hint: 'Priced by gross weight (incl. waste)', second: 'Width', steel: true, waste: '5' },
  { kind: 'wall', group: 'Walls', title: 'Brick or block wall', hint: 'Priced by net wall area (materials incl. waste)', second: 'Height', thickness: true, openings: true, waste: '5' },
  { kind: 'plaster', group: 'Finishes', title: 'Cement plaster', hint: 'Priced by net plastered area, 1:4 mix (materials incl. waste)', second: 'Height', thickness: true, thicknessDefault: { metric: '12', imperial: '0.5' }, openings: true, waste: '5' },
  { kind: 'tiles', group: 'Finishes', title: 'Floor or wall tiles', hint: 'Priced by net tiled area (tile & box counts incl. waste)', second: 'Width', tile: true, waste: '10' },
  { kind: 'paint', group: 'Finishes', title: 'Paint', hint: 'Priced by net painted area (litres incl. waste)', second: 'Height', openings: true, coats: true, waste: '5' },
  { kind: 'electric', group: 'Services', title: 'Electrical points', hint: 'Priced per point: light, fan, socket or switch', points: true, waste: '5' },
  { kind: 'custom', group: 'Other', title: 'Other work', hint: 'Type your own quantity, unit and rate', custom: true, waste: '0' },
];
const GROUPS = [...new Set(KINDS.map(k => k.group))];

/** The kind of work in words, shown under a line whose name says something else (e.g. a person's name). */
export function kindTitle(item: EstimateItem): string | undefined {
  if (item.kind === 'custom') return undefined;
  const title = KINDS.find(k => k.kind === item.kind)?.title;
  return title && title.toLowerCase() !== item.label.trim().toLowerCase() ? title : undefined;
}

const METRIC_BARS = [8, 10, 12, 16, 20, 25];
const ASTM_BARS = [3, 4, 5, 6, 7, 8] as const;
function parseBar(code: string | undefined, imperial: boolean): Bar {
  const [std, v] = (code || '').split(':');
  if (std === 'astm' && ASTM_BARS.includes(Number(v) as 3)) return { standard: 'astm', size: Number(v) as 3 };
  if (std === 'metric' && Number(v) > 0) return { standard: 'metric', diameterMm: Number(v) };
  return imperial ? { standard: 'astm', size: 4 } : { standard: 'metric', diameterMm: 12 };
}

export type Line = {
  item: EstimateItem;
  qty: number;
  unit: string;
  details: string[];
  explain: string[];
  materials: MaterialContribution;
};

/** Works out one line with the engine and converts it to the project's display units. */
export function calculate(item: EstimateItem, project: Project): Line {
  const u = projectUnits(project);
  const p = item.params || {};
  const wallArea = Math.max(0, item.lengthM * item.widthM - (item.openingsM2 || 0));
  const bags = (count: number) => `${formatNumber(count, 0)} cement ${count === 1 ? 'bag' : 'bags'}`;
  switch (item.kind) {
    case 'slab': {
      const r = slabVolume({ lengthM: item.lengthM, widthM: item.widthM, thicknessM: item.thicknessM, wastePct: item.wastePct });
      const trucks = readyMixTrucks(r.grossM3, u.imperial ? TRUCK_CAPACITY_M3.us10yd3 : TRUCK_CAPACITY_M3.metric8m3);
      return {
        item, qty: u.volume(r.grossM3), unit: u.volumeLabel,
        details: [`Net ${formatNumber(u.volume(r.netM3))} ${u.volumeLabel}`, `${trucks} ready-mix ${trucks === 1 ? 'truck' : 'trucks'}`],
        explain: r.explain,
        materials: { concreteM3: r.grossM3 },
      };
    }
    case 'wall': {
      const perM3 = ['PK', 'IN'].includes(project.country) ? BRICKS_PER_M3.southAsiaStandard : project.country === 'GB' ? BRICKS_PER_M3.ukMetric : undefined;
      const r = masonry({ lengthM: item.lengthM, heightM: item.widthM, thicknessM: item.thicknessM, openingsM2: item.openingsM2, wastePct: item.wastePct, unitsPerM3: perM3 });
      return {
        item, qty: u.area(r.netAreaM2), unit: u.areaLabel,
        details: [`${formatNumber(r.units, 0)} bricks`, bags(r.cementBags), `${formatNumber(u.volume(r.sandM3))} ${u.volumeLabel} sand`],
        explain: r.explain,
        materials: { bricks: r.units, cementBags: r.cementBags, sandM3: r.sandM3 },
      };
    }
    case 'plaster': {
      const r = plaster({ areaM2: wallArea, thicknessM: item.thicknessM, wastePct: item.wastePct });
      return {
        item, qty: u.area(wallArea), unit: u.areaLabel,
        details: [bags(r.cementBags), `${formatNumber(u.volume(r.sandM3))} ${u.volumeLabel} sand`],
        explain: r.explain,
        materials: { cementBags: r.cementBags, sandM3: r.sandM3 },
      };
    }
    case 'tiles': {
      const area = item.lengthM * item.widthM;
      const r = tiles({ areaM2: area, tileLengthM: p.tileLengthM || 0, tileWidthM: p.tileWidthM || 0, perBox: p.perBox, wastePct: item.wastePct });
      return {
        item, qty: u.area(area), unit: u.areaLabel,
        details: [`${formatNumber(r.tiles, 0)} tiles`, ...(r.boxes ? [`${r.boxes} boxes`] : [])],
        explain: r.explain,
        materials: { tiles: r.tiles, tileBoxes: r.boxes || 0 },
      };
    }
    case 'steel': {
      const bar = parseBar(p.bar, u.imperial);
      const r = rebarGrid({ lengthM: item.lengthM, widthM: item.widthM, spacingM: p.spacingM || 0, layers: p.layers === 2 ? 2 : 1, bar, stockLengthM: u.imperial ? 6.096 : 6, lapDiameters: 40, wastePct: item.wastePct });
      return {
        item, qty: u.weight(r.weightKg), unit: u.weightLabel,
        details: [`${r.stockBars} bars of ${barLabel(bar)}, ${u.imperial ? '20 ft' : '6 m'} long`, `${formatNumber(r.tieWires, 0)} ties`],
        explain: r.explain,
        materials: { steelKg: r.weightKg, steelStockBars: r.stockBars },
      };
    }
    case 'electric': {
      const r = electricalPoints({ points: p.points || 0, wastePct: item.wastePct });
      return {
        item, qty: r.points, unit: r.points === 1 ? 'point' : 'points',
        details: [`about ${u.wire(r.wireM)} wire (rough allowance)`],
        explain: r.explain,
        materials: { wireM: r.wireM },
      };
    }
    case 'custom':
      return {
        item, qty: p.qty || 0, unit: p.unitLabel || 'item',
        details: p.section ? [p.section] : [],
        explain: [`Quantity typed in: ${formatNumber(p.qty || 0)} ${p.unitLabel || 'item'}`],
        materials: {},
      };
    default: {
      const r = paint({ areaM2: wallArea, finishCoats: item.coats ?? 2, wastePct: item.wastePct });
      const litres = u.imperial ? `${formatNumber(toUsGal(r.totalL), 1)} gal paint` : `${formatNumber(r.totalL, 1)} L paint`;
      return {
        item, qty: u.area(wallArea), unit: u.areaLabel,
        details: [litres, `${item.coats ?? 2} coats + primer`],
        explain: r.explain,
        materials: { paintL: r.totalL },
      };
    }
  }
}

const EMPTY = { label: '', length: '', width: '', thickness: '', openings: '', coats: '2', tileL: '', tileW: '', perBox: '', bar: '', spacing: '', layers: '1', points: '', qty: '', unit: '', section: '', waste: '5', rate: '' };

export function Estimate() {
  const { id = '' } = useParams();
  const project = useLiveQuery(() => db.projects.get(id), [id]);
  const items = useLiveQuery(async () => (await db.items.where('projectId').equals(id).sortBy('createdAt')).filter(item => !item.deletedAt), [id]);
  const [kind, setKind] = useState<EstimateKind>('slab');
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const [taxInput, setTaxInput] = useState<string | null>(null);

  // 12-Phase Whole-House Generator state
  const [showWizard, setShowWizard] = useState(false);
  const [wizPlot, setWizPlot] = useState('5');
  const [wizFloors, setWizFloors] = useState({ basement: false, ground: true, first: true, second: false, mumty: true });
  const [wizScope, setWizScope] = useState<HouseScope>('turnkey');
  const [wizTier, setWizTier] = useState<HouseTier>('standard');
  const [wizUseRates, setWizUseRates] = useState(true);
  const [wizBusy, setWizBusy] = useState(false);

  const fromCatalogue = params.get('item');

  // Reset live tax input when switching projects
  useEffect(() => {
    setTaxInput(null);
  }, [id]);

  // Set sensible default plot size when project loads
  useEffect(() => {
    if (!project) return;
    const pu = projectUnits(project);
    setWizPlot(pu.areaLabel === 'marla' ? '5' : pu.areaLabel === 'sq ft' ? '1250' : '120');
  }, [project?.id, project?.areaUnit, project?.country]);

  // Arriving from the Catalogue with ?item=<id>: fill the form once, then drop the parameter.
  useEffect(() => {
    if (!fromCatalogue || !project) return;
    const entry = getItem(fromCatalogue);
    setParams({}, { replace: true });
    if (!entry) return;
    const pu = projectUnits(project);
    const next: EstimateKind = entry.engine ?? 'custom';
    const k = KINDS.find(x => x.kind === next)!;
    const unit = catalogueUnitLabel(entry.unit, project);
    const rate = Number(params.get('rate'));
    setKind(next);
    setEditing(null);
    setError('');
    setForm({
      ...EMPTY, label: entry.name, waste: k.waste, rate: rate > 0 ? String(rate) : '',
      thickness: k.thicknessDefault ? (pu.imperial ? k.thicknessDefault.imperial : k.thicknessDefault.metric) : '',
      ...(next === 'custom' ? { unit, section: entry.category.name } : {}),
    });
    requestAnimationFrame(() => document.getElementById('item-kind')?.scrollIntoView({ block: 'center' }));
  }, [fromCatalogue, project, params, setParams]);

  if (project === undefined || items === undefined) return <section className="panel"><p>Loading estimate…</p></section>;
  if (!project || project.deletedAt) return <section className="panel"><h1>Project not found</h1><Link className="button" to="/projects">Back to projects</Link></section>;

  const u = projectUnits(project);
  const currency = project.currency || getRegion(project.country)?.currency || 'USD';
  const storedTaxPct = project.taxPercent ?? getRegion(project.country)?.suggestedTax ?? 0;
  const parsedTax = taxInput !== null && taxInput.trim() !== '' ? Number(taxInput) : storedTaxPct;
  const taxPct = Number.isFinite(parsedTax) && parsedTax >= 0 && parsedTax <= 100 ? parsedTax : storedTaxPct;

  const lines = items.map(item => calculate(item, project));
  const totals = estimateTotals(lines.map(line => ({ label: line.item.label, qty: line.qty, rate: line.item.rate })), taxPct);
  const materials = aggregateMaterials(lines.map(line => line.materials));
  const money = (v: number) => formatMoney(project, v, currency);
  const note = u.lengthLabel !== 'm' || u.areaLabel !== 'm²' || u.volumeLabel !== 'm³' ? 'Worked out in metres, then shown in your units.' : '';
  const info = KINDS.find(k => k.kind === kind)!;
  const unitFor = kind === 'slab' ? u.volumeLabel : kind === 'steel' ? u.weightLabel : kind === 'electric' ? 'point' : kind === 'custom' ? (form.unit.trim() || 'unit') : u.areaLabel;
  const set = (key: keyof typeof EMPTY) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [key]: event.target.value });
  const bars = u.imperial ? ASTM_BARS.map(s => ({ value: `astm:${s}`, label: `#${s}` })) : METRIC_BARS.map(d => ({ value: `metric:${d}`, label: `${d} mm` }));

  function handleTaxChange(raw: string) {
    setTaxInput(raw);
    const v = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(v) && v >= 0 && v <= 100) {
      void db.projects.update(id, { taxPercent: v, updatedAt: new Date().toISOString(), dirty: true }).then(() => syncIfSignedIn());
    }
  }

  function chooseKind(next: EstimateKind) {
    const k = KINDS.find(x => x.kind === next)!;
    setKind(next);
    setForm({ ...form, waste: k.waste, thickness: k.thicknessDefault ? (u.imperial ? k.thicknessDefault.imperial : k.thicknessDefault.metric) : '' });
  }

  async function generateWholeHouse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const plotVal = Number(wizPlot);
    if (!Number.isFinite(plotVal) || plotVal <= 0) return;
    setWizBusy(true);
    try {
      const plotM2 = u.toM2(plotVal);
      const footprintRatio = plotM2 <= 130 ? 0.8 : plotM2 <= 250 ? 0.72 : 0.62;
      const footprintM2 = plotM2 * footprintRatio;
      const coveredM2 =
        (wizFloors.basement ? footprintM2 * 0.92 : 0) +
        (wizFloors.ground ? footprintM2 : 0) +
        (wizFloors.first ? footprintM2 * 0.95 : 0) +
        (wizFloors.second ? footprintM2 * 0.88 : 0) +
        (wizFloors.mumty ? Math.max(15, footprintM2 * 0.16) : 0);

      const generated = wholeHouseTemplate({
        footprintM2,
        coveredAreaM2: Math.max(footprintM2, coveredM2),
        hasBasement: wizFloors.basement,
        scope: wizScope,
        tier: wizTier,
        country: project!.country,
        imperial: u.imperial,
      });

      const baseTime = Date.now();
      const rows: EstimateItem[] = generated.items.map((g, index) => {
        const ts = new Date(baseTime + index * 10).toISOString();
        return {
          id: crypto.randomUUID(),
          projectId: id,
          kind: g.kind,
          label: wizUseRates ? `${g.label} (est.)` : g.label,
          lengthM: g.lengthM,
          widthM: g.widthM,
          thicknessM: g.thicknessM,
          openingsM2: g.openingsM2,
          coats: g.coats,
          params: g.params,
          wastePct: g.wastePct,
          rate: wizUseRates ? g.indicativeRate : 0,
          createdAt: ts,
          updatedAt: ts,
          dirty: true,
        };
      });
      await db.items.bulkAdd(rows);
      setShowWizard(false);
      void syncIfSignedIn();
    } finally {
      setWizBusy(false);
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const num = (v: string) => (v.trim() === '' ? 0 : Number(v));
    const needed = [form.rate, form.waste, form.openings, form.perBox, ...(info.points ? [form.points] : info.custom ? [form.qty] : [form.length, form.width]), ...(info.thickness ? [form.thickness] : []), ...(info.tile ? [form.tileL, form.tileW] : []), ...(info.steel ? [form.spacing] : [])];
    if (needed.some(v => !Number.isFinite(num(v)) || num(v) < 0)) { setError('Use numbers of 0 or more.'); return; }
    if (info.thickness && !(num(form.thickness) > 0)) { setError('Enter a thickness.'); return; }
    if (info.tile && !(num(form.tileL) > 0 && num(form.tileW) > 0)) { setError('Enter the tile size.'); return; }
    if (info.steel && !(num(form.spacing) > 0)) { setError('Enter the bar spacing.'); return; }
    if (info.points && !(num(form.points) > 0)) { setError('Enter how many points.'); return; }
    if (info.custom && (!(num(form.qty) > 0) || !form.unit.trim())) { setError('Enter a quantity and its unit.'); return; }
    const now = new Date().toISOString();
    const values = {
      kind, label: form.label.trim() || info.title,
      lengthM: info.points || info.custom ? 0 : u.length(num(form.length)), widthM: info.points || info.custom || !info.second ? 0 : u.length(num(form.width)),
      thicknessM: info.thickness ? u.thickness(num(form.thickness)) : 0,
      openingsM2: info.openings && form.openings ? u.toM2(num(form.openings)) : undefined,
      coats: info.coats ? Math.min(10, Math.max(1, Math.round(num(form.coats) || 2))) : undefined,
      params: {
        ...(info.tile ? { tileLengthM: u.thickness(num(form.tileL)), tileWidthM: u.thickness(num(form.tileW)), perBox: Math.round(num(form.perBox)) || undefined } : {}),
        ...(info.steel ? { bar: form.bar || bars[u.imperial ? 1 : 2]!.value, spacingM: u.thickness(num(form.spacing)), layers: form.layers === '2' ? 2 : 1 } : {}),
        ...(info.points ? { points: Math.round(num(form.points)) } : {}),
        ...(info.custom ? { qty: num(form.qty), unitLabel: form.unit.trim().slice(0, 20), ...(form.section ? { section: form.section } : {}) } : {}),
      },
      wastePct: Math.min(100, num(form.waste)), rate: num(form.rate), updatedAt: now, dirty: true,
    };
    if (editing) await db.items.update(editing, values);
    else await db.items.add({ ...values, id: crypto.randomUUID(), projectId: id, createdAt: now });
    setForm({ ...EMPTY, rate: '', waste: form.waste, coats: form.coats, thickness: info.thicknessDefault ? form.thickness : '', bar: form.bar, layers: form.layers });
    setEditing(null);
    setError('');
    void syncIfSignedIn();
  }

  function edit(item: EstimateItem) {
    const p = item.params || {};
    const r = (v: number) => String(Number(v.toFixed(4)));
    setKind(item.kind);
    setEditing(item.id);
    setForm({
      ...EMPTY,
      label: item.label, length: r(u.fromLength(item.lengthM)), width: r(u.fromLength(item.widthM)),
      thickness: item.thicknessM ? r(u.fromThickness(item.thicknessM)) : '',
      openings: item.openingsM2 ? r(u.area(item.openingsM2)) : '', coats: String(item.coats ?? 2),
      tileL: p.tileLengthM ? r(u.fromThickness(p.tileLengthM)) : '', tileW: p.tileWidthM ? r(u.fromThickness(p.tileWidthM)) : '',
      perBox: p.perBox ? String(p.perBox) : '', bar: p.bar || '', spacing: p.spacingM ? r(u.fromThickness(p.spacingM)) : '',
      layers: String(p.layers || 1), points: p.points ? String(p.points) : '',
      qty: p.qty ? r(p.qty) : '', unit: p.unitLabel || '', section: p.section || '',
      waste: String(item.wastePct), rate: String(item.rate),
    });
    setError('');
    document.getElementById('item-kind')?.focus();
  }

  async function remove(itemId: string) {
    const now = new Date().toISOString();
    await db.items.update(itemId, { deletedAt: now, updatedAt: now, dirty: true });
    if (editing === itemId) { setEditing(null); setForm(EMPTY); }
    void syncIfSignedIn();
  }

  const field = (key: keyof typeof EMPTY, label: string, extra: { placeholder?: string; numeric?: boolean; required?: boolean } = {}) =>
    <div className="field"><label htmlFor={`item-${key}`}>{label}</label><input id={`item-${key}`} inputMode={extra.numeric ? 'numeric' : 'decimal'} value={form[key]} onChange={set(key)} placeholder={extra.placeholder} required={extra.required} /></div>;

  return <section className="panel estimate-page" aria-labelledby="estimate-title">
    <Link className="back-link" to="/projects">← Projects</Link>
    <h1 id="estimate-title">{project.name}</h1>
    <div className="estimate-meta">
      <p>Estimate in {currency}, sizes in {u.lengthLabel}.</p>
      <button type="button" className="button" onClick={() => setShowWizard(v => !v)} aria-expanded={showWizard}>
        {showWizard ? 'Close 12-phase builder' : 'Generate 12-phase house BOQ'}
      </button>
      {lines.length > 0 && <Link className="button primary quote-link" to={`/projects/${id}/quote`}>Make quotation</Link>}
      <label className="tax-field">
        Tax %
        <input
          inputMode="decimal"
          value={taxInput ?? String(storedTaxPct)}
          onChange={event => handleTaxChange(event.target.value)}
          onBlur={() => setTaxInput(null)}
        />
      </label>
    </div>

    {(showWizard || lines.length === 0) && (
      <form className="whole-house-card" onSubmit={generateWholeHouse} aria-label="12-phase whole-house BOQ generator">
        <div className="whole-house-head">
          <div>
            <h2>12-Phase Whole-House BOQ Generator</h2>
            <p>Generate a complete base-to-finishing starter estimate in one click, then refine any line or rate.</p>
          </div>
        </div>
        <div className="whole-house-grid">
          <div className="field">
            <label htmlFor="wiz-plot">Plot size ({u.areaLabel})</label>
            <input id="wiz-plot" inputMode="decimal" value={wizPlot} onChange={e => setWizPlot(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="wiz-scope">Construction scope</label>
            <select id="wiz-scope" value={wizScope} onChange={e => setWizScope(e.target.value as HouseScope)}>
              <option value="turnkey">Full Turnkey (Base to End Finishing)</option>
              <option value="grey">Grey Structure Only (Phases 00–05)</option>
              <option value="finishing">Finishing Only (Phases 06–12)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="wiz-tier">Finishing quality</label>
            <select id="wiz-tier" value={wizTier} onChange={e => setWizTier(e.target.value as HouseTier)}>
              <option value="economy">Economy (Functional)</option>
              <option value="standard">Standard (A-Grade)</option>
              <option value="luxury">Luxury (Designer)</option>
            </select>
          </div>
        </div>

        <div className="whole-house-floors" role="group" aria-label="Building levels">
          {(['basement', 'ground', 'first', 'second', 'mumty'] as const).map(fl => (
            <label key={fl} className="floor-chip">
              <input
                type="checkbox"
                checked={wizFloors[fl]}
                onChange={() => setWizFloors(prev => ({ ...prev, [fl]: !prev[fl] }))}
              />
              <span>{fl.charAt(0).toUpperCase() + fl.slice(1)}</span>
            </label>
          ))}
        </div>

        <label className="whole-house-check">
          <input type="checkbox" checked={wizUseRates} onChange={e => setWizUseRates(e.target.checked)} />
          <span>Pre-fill indicative {project.country} benchmark rates (labeled <strong>est.</strong> — replace with your supplier rates)</span>
        </label>

        <div className="form-buttons">
          <button type="submit" className="button primary" disabled={wizBusy}>
            {wizBusy ? 'Generating…' : 'Generate 12-phase BOQ'}
          </button>
        </div>
      </form>
    )}

    <form className="estimate-form" onSubmit={save} aria-label={editing ? 'Edit work' : 'Add work'}>
      <div className="field estimate-kind"><label htmlFor="item-kind">Work</label><select id="item-kind" value={kind} onChange={event => chooseKind(event.target.value as EstimateKind)}>{GROUPS.map(g => <optgroup key={g} label={g}>{KINDS.filter(k => k.group === g).map(k => <option key={k.kind} value={k.kind}>{k.title}</option>)}</optgroup>)}</select><small>{info.hint}</small></div>
      <div className="field"><label htmlFor="item-label">Name <span className="optional">(optional)</span></label><input id="item-label" value={form.label} onChange={set('label')} maxLength={80} placeholder={info.title} /></div>
      {info.custom && <>{field('qty', 'Quantity', { required: true })}<div className="field"><label htmlFor="item-unit">Unit</label><input id="item-unit" value={form.unit} onChange={set('unit')} maxLength={20} placeholder="e.g. bag, trip, day, lump sum" required /></div></>}
      {!info.points && !info.custom && field('length', `Length (${u.lengthLabel})`, { required: true })}
      {info.second && field('width', `${info.second} (${u.lengthLabel})`, { required: true })}
      {info.thickness && field('thickness', `Thickness (${u.thicknessLabel})`, { required: true })}
      {info.openings && field('openings', `Doors and windows (${u.areaLabel})`, { placeholder: '0' })}
      {info.coats && field('coats', 'Coats', { numeric: true })}
      {info.tile && <>{field('tileL', `Tile length (${u.thicknessLabel})`, { required: true, placeholder: u.imperial ? '24' : '600' })}{field('tileW', `Tile width (${u.thicknessLabel})`, { required: true, placeholder: u.imperial ? '24' : '600' })}{field('perBox', 'Tiles per box', { numeric: true, placeholder: 'Optional' })}</>}
      {info.steel && <>
        <div className="field"><label htmlFor="item-bar">Bar size</label><select id="item-bar" value={form.bar || bars[u.imperial ? 1 : 2]!.value} onChange={set('bar')}>{bars.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}</select></div>
        {field('spacing', `Spacing (${u.thicknessLabel})`, { required: true, placeholder: u.imperial ? '12' : '150' })}
        <div className="field"><label htmlFor="item-layers">Layers</label><select id="item-layers" value={form.layers} onChange={set('layers')}><option value="1">One (bottom)</option><option value="2">Two (top and bottom)</option></select></div>
      </>}
      {info.points && field('points', 'Number of points', { numeric: true, required: true })}
      {!info.custom && field('waste', 'Waste (%)')}
      {field('rate', `Rate per ${unitFor} (${currency})`, { required: true })}
      <div className="form-buttons"><button className="button primary" type="submit">{editing ? 'Save changes' : 'Add to estimate'}</button>{editing && <button className="button" type="button" onClick={() => { setEditing(null); setForm(EMPTY); setError(''); }}>Cancel</button>}</div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>

    {lines.length === 0 ? <p className="empty">No work added yet. Use the 12-phase generator above or add a single item.</p> : <>
      {materials.hasAny && (
        <section className="material-summary" aria-label="Consolidated material purchase summary">
          <h2>Material Purchase Summary (All Lines Combined)</h2>
          <div className="material-grid">
            {materials.concreteM3 > 0 && (
              <div className="material-stat">
                <span>Concrete (gross)</span>
                <strong>{formatNumber(u.volume(materials.concreteM3))} {u.volumeLabel}</strong>
              </div>
            )}
            {materials.steelKg > 0 && (
              <div className="material-stat">
                <span>Steel / Rebar</span>
                <strong>{formatNumber(u.weight(materials.steelKg), 0)} {u.weightLabel} ({materials.steelStockBars} bars)</strong>
              </div>
            )}
            {materials.bricks > 0 && (
              <div className="material-stat">
                <span>Bricks / Blocks</span>
                <strong>{formatNumber(materials.bricks, 0)}</strong>
              </div>
            )}
            {materials.cementBags > 0 && (
              <div className="material-stat">
                <span>Cement (Masonry + Plaster)</span>
                <strong>{formatNumber(materials.cementBags, 0)} bags</strong>
              </div>
            )}
            {materials.sandM3 > 0 && (
              <div className="material-stat">
                <span>Sand</span>
                <strong>{formatNumber(u.volume(materials.sandM3))} {u.volumeLabel}</strong>
              </div>
            )}
            {materials.tiles > 0 && (
              <div className="material-stat">
                <span>Tiles</span>
                <strong>{formatNumber(materials.tiles, 0)}{materials.tileBoxes > 0 ? ` (${materials.tileBoxes} boxes)` : ''}</strong>
              </div>
            )}
            {materials.paintL > 0 && (
              <div className="material-stat">
                <span>Paint (incl. primer)</span>
                <strong>{u.imperial ? `${formatNumber(toUsGal(materials.paintL), 1)} gal` : `${formatNumber(materials.paintL, 1)} L`}</strong>
              </div>
            )}
            {materials.wireM > 0 && (
              <div className="material-stat">
                <span>Electrical Wire (est.)</span>
                <strong>{u.wire(materials.wireM)}</strong>
              </div>
            )}
          </div>
        </section>
      )}

      <ul className="estimate-lines">{lines.map((line, index) => <li key={line.item.id} className={editing === line.item.id ? 'editing' : undefined}>
        <div className="line-main">
          <strong>{line.item.label}</strong>
          <span className="line-details">{[kindTitle(line.item), ...line.details].filter(Boolean).join(' · ')}</span>
        </div>
        <div className="line-money">
          <span>{formatNumber(line.qty)} {line.unit} × {money(line.item.rate)}</span>
          <strong>{money(totals.lines[index]?.amount ?? 0)}</strong>
        </div>
        <div className="line-actions">
          <button type="button" className="text-button" aria-expanded={open === line.item.id} onClick={() => setOpen(open === line.item.id ? null : line.item.id)}>How was this worked out?</button>
          <button type="button" className="text-button" onClick={() => edit(line.item)}>Edit</button>
          <button type="button" className="text-button danger" onClick={() => { void remove(line.item.id); }}>Remove</button>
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
