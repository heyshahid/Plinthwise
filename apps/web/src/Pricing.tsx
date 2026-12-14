import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { supabase } from './sync';
import { openCheckout, PADDLE } from './paddle';
import { usePlan } from './plan';

type Tier = 'free' | 'pro' | 'team';
/** Every feature, and which plan has it. true = included; a string = included, with that detail. */
const FEATURES: { label: string; free: boolean | string; pro: boolean | string; team: boolean | string }[] = [
  { label: 'Active projects', free: '3', pro: 'Unlimited', team: 'Unlimited' },
  { label: 'Catalogue and automatic quantities', free: true, pro: true, team: true },
  { label: 'Drawing takeoff on your plans', free: true, pro: true, team: true },
  { label: 'Paint, cost and labour calculators', free: true, pro: true, team: true },
  { label: 'Quotation PDF with your logo', free: true, pro: true, team: true },
  { label: 'Works offline; sign in on any device', free: true, pro: true, team: true },
  { label: 'No Plinthwise mark on quotes', free: false, pro: true, team: true },
  { label: 'Client link with online Accept', free: false, pro: true, team: true },
  { label: 'Email when a client accepts', free: false, pro: true, team: true },
  { label: 'Excel export', free: false, pro: true, team: true },
  { label: 'Several people on one account', free: false, pro: false, team: true },
  { label: 'Admin controls who sees what', free: false, pro: false, team: true },
  { label: 'Shared projects and rate book', free: false, pro: false, team: true },
  { label: 'Direct help from our team', free: false, pro: false, team: true },
];

function FeatureList({ tier }: { tier: Tier }) {
  return <ul className="tier-features">{FEATURES.map(f => {
    const v = f[tier];
    return <li key={f.label} className={v ? 'yes' : 'no'}>
      <span className="tick" aria-hidden="true">{v ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}</span>
      <span>{f.label}{typeof v === 'string' ? <strong>: {v}</strong> : null}</span>
      <span className="sr-only">{v ? 'included' : 'not included'}</span>
    </li>;
  })}</ul>;
}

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

  const teamMail = `mailto:shahid@zotirlabs.com?subject=${encodeURIComponent('Plinthwise Team plan')}&body=${encodeURIComponent('Hello, we would like Plinthwise for our team.\n\nCompany:\nNumber of people:\nCountry:\n')}`;

  return <div className="calc-page pricing-v2" aria-labelledby="pricing-title">
    <header className="pricing-head">
      <div>
        <h1 id="pricing-title">Pricing</h1>
        <p>Start free. Upgrade when you send quotes every week. Prices in US dollars; tax is added at checkout where it applies.</p>
      </div>
      <div className="segmented" role="group" aria-label="Billing period">
        <button type="button" className={!yearly ? 'on' : ''} aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
        <button type="button" className={yearly ? 'on' : ''} aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly <span className="save-pill">Save 17%</span></button>
      </div>
    </header>
    {PADDLE.environment === 'sandbox' && <p className="pricing-test" role="note">Test mode: no real payments. Use a Paddle test card.</p>}

    <div className="tiers">
      <article className="tier" aria-labelledby="t-free">
        <div className="tier-top"><h2 id="t-free">Free</h2>{plan && !plan.pro && plan.signedIn && <span className="tag">Your plan</span>}</div>
        <p className="tier-price"><strong>$0</strong><span>forever</span></p>
        <p className="tier-blurb">For trying Plinthwise on your first jobs.</p>
        <FeatureList tier="free" />
        {plan?.signedIn ? <span className="button tier-cta" aria-disabled="true">{plan.pro ? 'Included' : 'Current plan'}</span> : <Link className="button tier-cta" to="/signup">Start free</Link>}
      </article>

      <article className="tier tier-pro" aria-labelledby="t-pro">
        <div className="tier-top"><h2 id="t-pro">Pro</h2><span className="tag hot">Most popular</span></div>
        <p className="tier-price">{yearly && <s>$96</s>}<strong>{yearly ? '$80' : '$8'}</strong><span>/ {yearly ? 'year' : 'month'}</span></p>
        <p className="tier-blurb">{yearly ? 'Same as $6.67 a month, billed once a year.' : 'Billed every month. Cancel any time.'}</p>
        <FeatureList tier="pro" />
        {plan?.pro
          ? <p className="plan-current" role="status">You are on Pro{plan.interval ? ` (${plan.interval})` : ''}.{plan.cancelsAt ? ` Ends ${when(plan.cancelsAt)}.` : plan.renewsAt ? ` Renews ${when(plan.renewsAt)}.` : ''}</p>
          : <button className="button primary tier-cta" type="button" disabled={busy || plan === undefined} onClick={() => { void subscribe(); }}>{busy ? 'Opening checkout…' : 'Upgrade to Pro'}</button>}
      </article>

      <article className="tier" aria-labelledby="t-team">
        <div className="tier-top"><h2 id="t-team">Team</h2><span className="tag">Talk to us</span></div>
        <p className="tier-price"><strong>Custom</strong><span>per team</span></p>
        <p className="tier-blurb">For firms with several estimators. We set it up with your admin.</p>
        <FeatureList tier="team" />
        <a className="button tier-cta" href={teamMail}>Contact us</a>
      </article>
    </div>

    {message && <p className="pricing-message" role="status">{message}</p>}
    <p className="pricing-small">Every plan works on all your devices: sign in on your phone, tablet and computer with the same account. Cancel Pro any time; you keep it until the end of the period you paid for. Payments are handled by Paddle, our reseller and merchant of record.
      {plan?.pro
        ? <> Our <Link to="/terms">terms</Link> and <Link to="/refunds">30-day refund policy</Link> apply.</>
        : <> By upgrading you agree to our <Link to="/terms">terms</Link> and <Link to="/refunds">30-day refund policy</Link>.</>}
      {' '}Questions: <a href="mailto:shahid@zotirlabs.com">shahid@zotirlabs.com</a></p>
  </div>;
}
