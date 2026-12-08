import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from './sync';
import { QuoteDoc, type QuoteSnapshot } from './QuoteDoc';

type Share = { snapshot: QuoteSnapshot; status: 'sent' | 'accepted'; valid_until: string | null; accepted_name: string | null; accepted_at: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

/** The page a client opens from a share link. No sign-in; reads and accepts through two narrow functions. */
export function ClientQuote() {
  const { token = '' } = useParams();
  const [share, setShare] = useState<Share | null | undefined>(undefined);
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function load() {
    if (!supabase || !UUID.test(token)) { setShare(null); return; }
    const { data, error } = await supabase.rpc('get_quote_share', { share_id: token });
    setShare(error || !data?.[0] ? null : (data[0] as Share));
  }
  useEffect(() => { void load(); }, [token]);
  useEffect(() => { if (share) document.title = `Quotation ${share.snapshot.number} · ${share.snapshot.business.name || 'Plinthwise'}`; }, [share]);

  async function accept(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || name.trim().length < 2 || !agree) return;
    setState('sending');
    const { error } = await supabase.rpc('accept_quote_share', { share_id: token, client_name: name.trim() });
    if (error) { setState('error'); setMessage(error.message || 'Could not accept. Try again.'); return; }
    setState('idle');
    // Tell the builder by email. The function checks the database itself and sends once; ignore failures here.
    void supabase.functions.invoke('notify-accept', { body: { share_id: token } }).catch(() => undefined);
    await load();
  }

  if (share === undefined) return <main className="client-quote"><p>Loading quotation…</p></main>;
  if (share === null) return <main className="client-quote"><section className="panel">
    <h1>Quotation not found</h1>
    <p>This link may be wrong, or the quotation was withdrawn. Ask the sender for a new link.</p>
  </section></main>;

  const expired = share.status === 'sent' && share.valid_until !== null && new Date(`${share.valid_until}T23:59:59`) < new Date();
  const accepted = share.status === 'accepted' && share.accepted_name && share.accepted_at
    ? { name: share.accepted_name, at: when(share.accepted_at) } : undefined;

  return <main className="client-quote">
    <div className="client-bar no-print">
      {accepted ? <p className="client-status ok" role="status">Accepted by {accepted.name} on {accepted.at}. {share.snapshot.business.name || 'The builder'} can see this.</p>
        : expired ? <p className="client-status">This quotation has expired. Ask {share.snapshot.business.name || 'the sender'} for an updated one.</p>
        : <form className="client-accept" onSubmit={accept}>
          <h1>Quotation {share.snapshot.number}</h1>
          <p>Total {share.snapshot.total}. Read it below, then accept it here.</p>
          <div className="field"><label htmlFor="client-accept-name">Your full name</label>
            <input id="client-accept-name" value={name} maxLength={120} autoComplete="name" required onChange={e => setName(e.target.value)} /></div>
          <label className="client-agree"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} required /> I accept this quotation and its terms.</label>
          <button className="button primary" type="submit" disabled={state === 'sending' || name.trim().length < 2 || !agree}>{state === 'sending' ? 'Sending…' : 'Accept quotation'}</button>
          {state === 'error' && <p className="error" role="alert">{message}</p>}
        </form>}
      <button className="button" type="button" onClick={() => window.print()}>Print or save as PDF</button>
    </div>
    <QuoteDoc doc={share.snapshot} accepted={accepted} />
  </main>;
}
