import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { supabase } from './sync';
import { openCheckout, PADDLE } from './paddle';
import { usePlan } from './plan';

const FREE = ['Up to 3 active projects', 'Catalogue and automatic quantities', 'Quotation PDF', 'Works offline and syncs'];
const PRO = ['Unlimited projects', 'Client links with online Accept', 'Email when a client accepts', 'Excel export', 'No watermark on quotations'];
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

export function Pricing() {
  const [yearly, setYearly] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const plan = usePlan(refresh);

  async function subscribe() {
    if (!supabase) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setMessage('Sign in on the Projects page first, so your plan is linked to your account.'); return; }
    setBusy(true); setMessage('');
    try {
      await openCheckout(yearly ? 'yearly' : 'monthly', { id: session.user.id, email: session.user.email }, () => {
        setMessage('Payment received. Your Pro plan turns on in a few seconds.');
        // The webhook writes the subscription; check again shortly.
        setTimeout(() => setRefresh(r => r + 1), 4000);
        setTimeout(() => setRefresh(r => r + 1), 12000);
      });
    } catch (e) { setMessage((e as Error).message); }
    setBusy(false);
  }

  return <section className="panel pricing-page" aria-labelledby="pricing-title">
    <h1 id="pricing-title">Simple pricing</h1>
    <p>Start free. Upgrade when you send quotes every week. Prices in US dollars; tax is added at checkout where it applies.</p>
    {PADDLE.environment === 'sandbox' && <p className="pricing-test" role="note">Test mode: no real payments. Use a Paddle test card.</p>}

    <div className="billing-toggle" role="group" aria-label="Billing period">
      <button type="button" className="chip" aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
      <button type="button" className="chip" aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly <span className="save">2 months free</span></button>
    </div>

    <div className="plans">
      <article className="plan-card">
        <h2>Free</h2>
        <p className="plan-price"><strong>$0</strong></p>
        <ul>{FREE.map(f => <li key={f}><Check size={18} aria-hidden="true" />{f}</li>)}</ul>
        {plan?.pro ? null : <p className="plan-current">{plan?.signedIn ? 'Your current plan' : ''}</p>}
      </article>
      <article className="plan-card plan-pro">
        <h2>Pro</h2>
        <p className="plan-price"><strong>{yearly ? '$80' : '$8'}</strong> / {yearly ? 'year' : 'month'}</p>
        {yearly && <p className="plan-note">Same as $6.67 a month</p>}
        <ul>{PRO.map(f => <li key={f}><Check size={18} aria-hidden="true" />{f}</li>)}</ul>
        {plan?.pro
          ? <p className="plan-current" role="status">You are on Pro{plan.interval ? ` (${plan.interval})` : ''}.
              {plan.cancelsAt ? ` Ends ${when(plan.cancelsAt)}.` : plan.renewsAt ? ` Renews ${when(plan.renewsAt)}.` : ''}</p>
          : <button className="button primary" type="button" disabled={busy || plan === undefined} onClick={() => { void subscribe(); }}>
              {busy ? 'Opening checkout…' : `Upgrade to Pro`}
            </button>}
      </article>
    </div>
    {message && <p className="pricing-message" role="status">{message}</p>}
    <p className="pricing-small">Cancel any time; you keep Pro until the end of the period you paid for. Payments are handled by Paddle, our reseller and merchant of record.
      {plan?.signedIn ? null : <>{' '}<Link to="/projects">Sign in</Link> to upgrade.</>}
      {plan?.pro
        ? <> Our <Link to="/terms">terms</Link> and <Link to="/refunds">30-day refund policy</Link> apply.</>
        : <> By upgrading you agree to our <Link to="/terms">terms</Link> and <Link to="/refunds">30-day refund policy</Link>.</>}
      Questions: <a href="mailto:shahid@zotirlabs.com">shahid@zotirlabs.com</a></p>
  </section>;
}
