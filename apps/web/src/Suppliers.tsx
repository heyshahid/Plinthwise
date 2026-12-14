import { useState } from 'react';
import { loadList, saveList } from './workspace';

type Supplier = { id: string; name: string; trade: string; phone: string; terms: string };
/** Same key the old Field tools tab used, so saved suppliers carry over. */
const KEY = 'plinthwise.suppliers.v3';
const TRADES = ['Ready-mix concrete', 'Steel and rebar', 'Bricks and blocks', 'Sand and bajri', 'Wood and doors', 'Tiles, paint and finishes', 'Electrical and plumbing', 'Other'];

/** The builder's own suppliers, with phone and terms, kept on this device. */
export function Suppliers() {
  const [list, setList] = useState<Supplier[]>(() => loadList<Supplier>(KEY));
  const [f, setF] = useState({ name: '', trade: TRADES[0]!, phone: '', terms: '' });
  const [filter, setFilter] = useState('');

  function save(next: Supplier[]) { setList(next); saveList(KEY, next); }
  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return;
    save([...list, { id: crypto.randomUUID(), name: f.name.trim(), trade: f.trade, phone: f.phone.trim(), terms: f.terms.trim() }]);
    setF({ ...f, name: '', phone: '', terms: '' });
  }
  function exportCsv() {
    const rows = [['Supplier', 'Trade', 'Phone', 'Terms'], ...list.map(s => [s.name, s.trade, s.phone, s.terms])];
    const csv = rows.map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a'); a.href = url; a.download = 'plinthwise-suppliers.csv'; a.click(); URL.revokeObjectURL(url);
  }
  const shown = list.filter(s => !filter || s.trade === filter);

  return <div className="calc-page">
    <header className="calc-head">
      <h1>Suppliers</h1>
      <p>The people you buy from, with their number and terms. Saved on this device only.</p>
    </header>
    <section className="calc-card" aria-labelledby="sup-t">
      <div className="split-head row">
        <h2 id="sup-t">Your suppliers</h2>
        {list.length > 0 && <div className="inline-add" style={{ marginTop: 0 }}>
          <select aria-label="Show trade" value={filter} onChange={e => setFilter(e.target.value)}><option value="">All trades</option>{TRADES.map(t => <option key={t}>{t}</option>)}</select>
          <button type="button" className="button small" onClick={exportCsv}>Export CSV</button>
        </div>}
      </div>
      {shown.length > 0 ? <div className="table-wrap"><table className="rate-table">
        <thead><tr><th>Supplier</th><th>Trade</th><th>Phone</th><th>Terms</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{shown.map(s => <tr key={s.id}>
          <td className="strong">{s.name}</td><td>{s.trade}</td><td>{s.phone ? <a href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a> : '—'}</td><td>{s.terms || '—'}</td>
          <td><button type="button" className="icon-x" aria-label={`Remove ${s.name}`} onClick={() => save(list.filter(x => x.id !== s.id))}>×</button></td>
        </tr>)}</tbody>
      </table></div> : <p className="empty-line">{list.length ? 'No suppliers for this trade.' : 'No suppliers yet. Add your first one below.'}</p>}
      <form className="inline-add" onSubmit={add}>
        <input aria-label="Supplier name" placeholder="Supplier name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
        <select aria-label="Trade" value={f.trade} onChange={e => setF({ ...f, trade: e.target.value })}>{TRADES.map(t => <option key={t}>{t}</option>)}</select>
        <input aria-label="Phone" type="tel" placeholder="Phone or WhatsApp" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} />
        <input aria-label="Terms" placeholder="Terms, e.g. cash on delivery" value={f.terms} onChange={e => setF({ ...f, terms: e.target.value })} />
        <button className="button primary" type="submit">Add</button>
      </form>
    </section>
  </div>;
}
