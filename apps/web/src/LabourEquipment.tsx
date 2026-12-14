import { useState } from 'react';
import { crewRate, hireCost } from '@plinthwise/engine';
import { formatNumber } from './display';
import { AddToProject } from './ProjectPicker';
import { loadList, num, saveList, useWorkspace } from './workspace';

type Crew = { id: string; trade: string; wage: number; burden: number; hours: number };
type Machine = { id: string; name: string; daily: number; weekly: number; operator: boolean };
const CREW_KEY = 'plinthwise.crew.v1';
const MACHINE_KEY = 'plinthwise.equipment.v1';

/** The builder's own labour and equipment rates, kept on this device. Nothing is filled in for them. */
export function LabourEquipment() {
  const { money, currency } = useWorkspace();
  const [crew, setCrew] = useState<Crew[]>(() => loadList<Crew>(CREW_KEY));
  const [machines, setMachines] = useState<Machine[]>(() => loadList<Machine>(MACHINE_KEY));
  const [c, setC] = useState({ trade: '', wage: '', burden: '0', hours: '8' });
  const [m, setM] = useState({ name: '', daily: '', weekly: '', operator: false });
  const [pick, setPick] = useState('');
  const [days, setDays] = useState('1');
  const [count, setCount] = useState('1');

  function saveCrew(next: Crew[]) { setCrew(next); saveList(CREW_KEY, next); }
  function saveMachines(next: Machine[]) { setMachines(next); saveList(MACHINE_KEY, next); }
  function addCrew(e: React.FormEvent) {
    e.preventDefault();
    if (!c.trade.trim() || num(c.wage) <= 0) return;
    saveCrew([...crew, { id: crypto.randomUUID(), trade: c.trade.trim(), wage: num(c.wage), burden: num(c.burden), hours: num(c.hours) || 8 }]);
    setC({ trade: '', wage: '', burden: c.burden, hours: c.hours });
  }
  function addMachine(e: React.FormEvent) {
    e.preventDefault();
    if (!m.name.trim() || num(m.daily) <= 0) return;
    saveMachines([...machines, { id: crypto.randomUUID(), name: m.name.trim(), daily: num(m.daily), weekly: num(m.weekly), operator: m.operator }]);
    setM({ name: '', daily: '', weekly: '', operator: false });
  }

  const options = [
    ...crew.map(x => ({ id: `c:${x.id}`, label: `${x.trade} (worker)`, daily: crewRate({ baseHourly: x.wage, burdenPct: x.burden, hoursPerDay: x.hours }).daily, unit: 'worker-day' })),
    ...machines.map(x => ({ id: `m:${x.id}`, label: x.name, daily: x.daily, unit: 'day' })),
  ];
  const chosen = options.find(o => o.id === pick);
  const hire = chosen ? hireCost({ rate: chosen.daily, quantity: num(days), units: num(count) }) : null;

  return <div className="calc-page">
    <header className="calc-head">
      <h1>Labour and equipment</h1>
      <p>Your own crew wages and machine hire rates, in {currency}. Saved on this device and ready to use in any estimate.</p>
    </header>

    <section className="calc-card" aria-labelledby="crew-t">
      <div className="split-head"><h2 id="crew-t">Crew rates</h2><small>Payroll costs are taxes, insurance and benefits on top of the wage.</small></div>
      {crew.length > 0 ? <div className="table-wrap"><table className="rate-table">
        <thead><tr><th>Trade</th><th className="num">Wage / hr</th><th className="num">Payroll costs</th><th className="num">Real cost / hr</th><th className="num">Per day</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{crew.map(x => { const r = crewRate({ baseHourly: x.wage, burdenPct: x.burden, hoursPerDay: x.hours }); return <tr key={x.id}>
          <td>{x.trade}</td><td className="num">{money(x.wage)}</td><td className="num">+{formatNumber(x.burden, 1)}%</td><td className="num strong">{money(r.hourly)}</td><td className="num">{money(r.daily)} <small>({x.hours} h)</small></td>
          <td><button type="button" className="icon-x" aria-label={`Remove ${x.trade}`} onClick={() => saveCrew(crew.filter(y => y.id !== x.id))}>×</button></td>
        </tr>; })}</tbody>
      </table></div> : <p className="empty-line">No crew rates yet. Add your first trade below.</p>}
      <form className="inline-add" onSubmit={addCrew}>
        <input aria-label="Trade" placeholder="Trade, e.g. Mason" value={c.trade} onChange={e => setC({ ...c, trade: e.target.value })} />
        <span className="unit-in"><input aria-label="Wage per hour" inputMode="decimal" placeholder="Wage" value={c.wage} onChange={e => setC({ ...c, wage: e.target.value })} /><em>/ hr</em></span>
        <span className="unit-in"><input aria-label="Payroll costs percent" inputMode="decimal" value={c.burden} onChange={e => setC({ ...c, burden: e.target.value })} /><em>% extra</em></span>
        <span className="unit-in"><input aria-label="Hours per day" inputMode="decimal" value={c.hours} onChange={e => setC({ ...c, hours: e.target.value })} /><em>h / day</em></span>
        <button className="button primary" type="submit">Add</button>
      </form>
    </section>

    <section className="calc-card" aria-labelledby="eq-t">
      <div className="split-head"><h2 id="eq-t">Equipment hire</h2><small>Mixers, excavators, scaffolding, pumps.</small></div>
      {machines.length > 0 ? <div className="table-wrap"><table className="rate-table">
        <thead><tr><th>Machine</th><th className="num">Per day</th><th className="num">Per week</th><th>Operator</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{machines.map(x => <tr key={x.id}>
          <td>{x.name}</td><td className="num strong">{money(x.daily)}</td><td className="num">{x.weekly ? money(x.weekly) : '—'}</td><td><span className={x.operator ? 'tag ok' : 'tag'}>{x.operator ? 'Included' : 'Machine only'}</span></td>
          <td><button type="button" className="icon-x" aria-label={`Remove ${x.name}`} onClick={() => saveMachines(machines.filter(y => y.id !== x.id))}>×</button></td>
        </tr>)}</tbody>
      </table></div> : <p className="empty-line">No equipment yet. Add what you hire below.</p>}
      <form className="inline-add" onSubmit={addMachine}>
        <input aria-label="Machine" placeholder="Machine, e.g. Concrete mixer" value={m.name} onChange={e => setM({ ...m, name: e.target.value })} />
        <span className="unit-in"><input aria-label="Rate per day" inputMode="decimal" placeholder="Rate" value={m.daily} onChange={e => setM({ ...m, daily: e.target.value })} /><em>/ day</em></span>
        <span className="unit-in"><input aria-label="Rate per week" inputMode="decimal" placeholder="Optional" value={m.weekly} onChange={e => setM({ ...m, weekly: e.target.value })} /><em>/ week</em></span>
        <label className="check-inline"><input type="checkbox" checked={m.operator} onChange={e => setM({ ...m, operator: e.target.checked })} /> Operator included</label>
        <button className="button primary" type="submit">Add</button>
      </form>
    </section>

    {options.length > 0 && <section className="calc-card use-card" aria-labelledby="use-t">
      <div className="split-head"><h2 id="use-t">Add to an estimate</h2><small>Pick a worker or machine and how long you need it.</small></div>
      <div className="inline-add">
        <select aria-label="Worker or machine" value={pick} onChange={e => setPick(e.target.value)}><option value="">Choose…</option>{options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <span className="unit-in"><input aria-label="Days" inputMode="decimal" value={days} onChange={e => setDays(e.target.value)} /><em>days</em></span>
        <span className="unit-in"><input aria-label="How many" inputMode="numeric" value={count} onChange={e => setCount(e.target.value)} /><em>× how many</em></span>
        <strong className="use-total">{hire ? money(hire.total) : '—'}</strong>
      </div>
      {chosen && hire && <AddToProject disabled={hire.total <= 0} make={() => [{ kind: 'custom', label: `${chosen.label}`, lengthM: 0, widthM: 0, thicknessM: 0, wastePct: 0, rate: Math.round(chosen.daily * 100) / 100, params: { qty: num(days) * Math.max(1, Math.round(num(count))), unitLabel: chosen.unit, section: 'Labour and equipment' } }]} />}
    </section>}
  </div>;
}
