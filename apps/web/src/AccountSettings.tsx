import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { supabase } from './sync';
import { usePlan } from './plan';
import { displayName, useSession } from './Account';
import { QuoteDoc, type QuoteSnapshot } from './QuoteDoc';
import { businessText, contactLine, loadBusiness, readImage, storeBusiness, TEMPLATES, type Business } from './business';

type Profile = { fullName: string; designation: string; phone: string };
type Portal = { overview?: string; cancel?: string; updatePayment?: string };

const REASONS: { id: string; label: string }[] = [
  { id: 'too_expensive', label: 'It costs too much' },
  { id: 'missing_feature', label: 'A feature I need is missing' },
  { id: 'hard_to_use', label: 'It is hard to use' },
  { id: 'switched_tool', label: 'I moved to another tool' },
  { id: 'no_longer_needed', label: 'I no longer need it' },
  { id: 'privacy', label: 'Privacy concerns' },
  { id: 'other', label: 'Something else' },
];

function formatDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** One settings line: label (and a short hint) on the left, the control on the right. */
function Row({ label, hint, htmlFor, children }: { label: string; hint?: ReactNode; htmlFor?: string; children: ReactNode }) {
  return <div className="set-row">
    <div className="set-label">{htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}{hint && <small>{hint}</small>}</div>
    <div className="set-control">{children}</div>
  </div>;
}

/** Account settings, one page per section, laid out as simple rows. */
export function AccountSettings() {
  const session = useSession();
  const navigate = useNavigate();
  const plan = usePlan(session ? 1 : 0);
  const [profile, setProfile] = useState<Profile>({ fullName: '', designation: '', phone: '' });
  const [business, setBusiness] = useState<Business>(loadBusiness);
  const [newEmail, setNewEmail] = useState('');
  const [status, setStatus] = useState<{ part: string; text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [understood, setUnderstood] = useState(false);

  useEffect(() => {
    if (!session) return;
    const meta = session.user.user_metadata || {};
    setProfile({ fullName: String(meta.full_name || meta.name || ''), designation: String(meta.designation || ''), phone: String(meta.phone || '') });
  }, [session]);

  function say(part: string, text: string, error = false) { setStatus({ part, text, error }); }
  const note = (part: string) => status?.part === part ? <p className={status.error ? 'set-note error' : 'set-note ok'} role={status.error ? 'alert' : 'status'}>{status.text}</p> : null;

  function updateBusiness(next: Business) {
    setBusiness(next);
    if (!storeBusiness(next)) say('design', 'Could not save on this device. Try a smaller image.', true);
  }

  async function pickImage(event: React.ChangeEvent<HTMLInputElement>, field: 'logo' | 'signature') {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const data = field === 'logo' ? await readImage(file, 360, 160) : await readImage(file, 360, 120);
      updateBusiness({ ...business, [field]: data });
    } catch (error) { say('design', (error as Error).message, true); }
  }

  /** Phone and email on quotes start as the profile's own until changed. */
  function withDefaults(b: Business): Business {
    return { ...b, phone: b.phone ?? profile.phone, email: b.email ?? session?.user.email ?? '' };
  }
  /** What goes on the quote when the builder works under their own name. */
  function personal(b: Business, p: Profile): Business {
    if (b.useCompany) return b;
    const name = p.fullName.trim();
    return { ...b, name: name || b.name, signName: name ? [name, p.designation.trim()].filter(Boolean).join(', ') : b.signName };
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateBusiness(personal(business, profile));
    if (!supabase || !session) return;
    setBusy('profile');
    const { error } = await supabase.auth.updateUser({ data: { full_name: profile.fullName.trim(), designation: profile.designation.trim(), phone: profile.phone.trim() } });
    setBusy('');
    say('profile', error ? 'Could not save. Check your connection and try again.' : 'Saved.', !!error);
  }

  async function saveBusiness(event?: React.FormEvent<HTMLFormElement>, part = 'business') {
    event?.preventDefault();
    const filled = withDefaults(business);
    const next = personal({ ...filled, contact: contactLine(filled) }, profile);
    updateBusiness(next);
    if (!supabase || !session) return;
    setBusy(part);
    const { error } = await supabase.auth.updateUser({ data: { business: businessText(next) } });
    setBusy('');
    say(part, error ? 'Saved on this device only. Try again when online.' : 'Saved. New quotations will use this.', !!error);
  }

  async function changeEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy('email');
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim() }, { emailRedirectTo: new URL('account/security', window.location.origin + import.meta.env.BASE_URL).href });
    setBusy('');
    say('email', error ? error.message : `Confirmation link sent to ${newEmail.trim()}. Your email changes once you open it.`, !!error);
    if (!error) setNewEmail('');
  }

  async function openBilling(which: keyof Portal) {
    if (!supabase) return;
    setBusy(which);
    const { data, error } = await supabase.functions.invoke<Portal & { error?: string }>('account', { body: { action: 'portal' } });
    setBusy('');
    const url = data?.[which] || data?.overview;
    if (error || !url) { say('plan', data?.error || 'Billing could not open. Try again in a minute, or write to shahid@zotirlabs.com.', true); return; }
    window.open(url, '_blank', 'noopener');
  }

  async function deleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !reason || !understood) return;
    setBusy('delete');
    const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string }>('account', { body: { action: 'delete', reason, details } });
    if (error || !data?.ok) {
      setBusy('');
      let text = data?.error || 'Could not delete right now. Try again.';
      try { const ctx = (error as { context?: Response })?.context; if (ctx) text = (await ctx.json())?.error || text; } catch { /* keep default */ }
      say('delete', text, true);
      return;
    }
    await supabase.auth.signOut({ scope: 'local' });
    navigate('/', { replace: true });
  }

  if (!supabase) return <section className="panel"><h1>Account</h1><p>Accounts are not available in this build.</p></section>;
  if (session === undefined) return <section className="panel"><p>Loading your account…</p></section>;
  if (!session) return <section className="panel">
    <h1>Account</h1>
    <p>Sign in to set up your profile and business details. They then go on every quotation automatically.</p>
    <div className="project-actions"><Link className="button primary" to="/signin">Sign in</Link><Link className="button" to="/signup">Create account</Link></div>
  </section>;

  const email = session.user.email || '';
  const google = session.user.app_metadata?.provider === 'google';
  const preview = personal(withDefaults(business), profile);
  const pro = !!plan?.pro;
  const cancelled = !!plan?.cancelsAt;
  const tabs = [
    { to: 'profile', label: 'Profile' },
    { to: 'business', label: 'Business details' },
    { to: 'design', label: 'Quotation design' },
    { to: 'plan', label: 'Plan and billing' },
    { to: 'security', label: 'Sign-in and security' },
  ];
  const today = new Date();
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const sample: QuoteSnapshot = {
    v: 1,
    business: { name: preview.name || 'Your business name', contact: contactLine(preview), template: business.template, logo: business.logo, signature: business.signature, signName: preview.signName },
    number: 'Q-0001', date: fmt(today), validUntil: fmt(new Date(today.getTime() + 30 * 864e5)),
    client: { name: 'Sample client', contact: 'Client address' }, projectName: 'Sample house', currency: 'your currency',
    lines: [
      { label: 'Brick masonry', details: '9 inch wall', qty: '120 m²', rate: '—', amount: '—' },
      { label: 'Plaster', details: 'Both sides', qty: '240 m²', rate: '—', amount: '—' },
    ],
    subtotal: '—', total: '—', terms: business.terms || '',
  };
  const saveBar = (part: string, label = 'Save') => <div className="set-actions">{note(part)}<button className="button primary" type="submit" disabled={busy === part}>{busy === part ? 'Saving…' : label}</button></div>;

  return <div className="account-layout">
    <aside className="account-side">
      <div className="account-head">
        <span className="account-avatar" aria-hidden="true">{displayName(session)[0]?.toUpperCase()}</span>
        <div><strong>{profile.fullName || displayName(session)}</strong>{plan && <span className={pro ? 'plan-badge pro' : 'plan-badge'}>{pro ? 'Pro' : 'Free'}</span>}</div>
      </div>
      <nav className="account-tabs" aria-label="Account settings">
        {tabs.map(t => <NavLink key={t.to} to={`/account/${t.to}`}>{t.label}</NavLink>)}
      </nav>
    </aside>

    <div className="account-main">
      <Routes>
        <Route index element={<Navigate to="profile" replace />} />

        <Route path="profile" element={<section className="set-card" aria-labelledby="t-profile">
          <h1 id="t-profile">Profile</h1>
          <form onSubmit={saveProfile}>
            <Row label="Full name" htmlFor="pf-name"><input id="pf-name" autoComplete="name" value={profile.fullName} maxLength={80} onChange={e => setProfile({ ...profile, fullName: e.target.value })} /></Row>
            <Row label="Designation" hint="e.g. Director, Estimator" htmlFor="pf-role"><input id="pf-role" autoComplete="organization-title" value={profile.designation} maxLength={80} onChange={e => setProfile({ ...profile, designation: e.target.value })} /></Row>
            <Row label="Phone" htmlFor="pf-phone"><input id="pf-phone" type="tel" autoComplete="tel" value={profile.phone} maxLength={40} onChange={e => setProfile({ ...profile, phone: e.target.value })} /></Row>
            <Row label="Email"><span className="set-value">{email}</span><Link className="set-link" to="/account/security">Change</Link></Row>
            {saveBar('profile')}
          </form>
        </section>} />

        <Route path="business" element={<section className="set-card" aria-labelledby="t-business">
          <h1 id="t-business">Business details</h1>
          <p className="set-intro">Enter these once. Every quotation uses them automatically.</p>
          <form onSubmit={e => { void saveBusiness(e); }}>
            <Row label="Send quotes as">
              <div className="segmented" role="radiogroup" aria-label="Send quotes as">
                <button type="button" role="radio" aria-checked={!business.useCompany} className={!business.useCompany ? 'on' : ''} onClick={() => updateBusiness({ ...business, useCompany: false })}>Myself</button>
                <button type="button" role="radio" aria-checked={!!business.useCompany} className={business.useCompany ? 'on' : ''} onClick={() => updateBusiness({ ...business, useCompany: true })}>My company</button>
              </div>
            </Row>
            {business.useCompany
              ? <Row label="Company name" htmlFor="bz-name"><input id="bz-name" autoComplete="organization" value={business.name} maxLength={120} onChange={e => updateBusiness({ ...business, name: e.target.value })} required /></Row>
              : <Row label="Name on quotes" hint="From your profile"><span className="set-value">{preview.name || 'Add your name in Profile'}</span><Link className="set-link" to="/account/profile">Edit</Link></Row>}
            <Row label="Address" htmlFor="bz-address"><input id="bz-address" autoComplete="street-address" value={business.address || ''} maxLength={200} onChange={e => updateBusiness({ ...business, address: e.target.value })} /></Row>
            <Row label="Phone" htmlFor="bz-phone"><input id="bz-phone" type="tel" value={business.phone ?? profile.phone} maxLength={40} onChange={e => updateBusiness({ ...business, phone: e.target.value })} /></Row>
            <Row label="Email" htmlFor="bz-email"><input id="bz-email" type="email" value={business.email ?? email} maxLength={120} onChange={e => updateBusiness({ ...business, email: e.target.value })} /></Row>
            <Row label="Website" hint="Optional" htmlFor="bz-web"><input id="bz-web" value={business.website || ''} maxLength={120} onChange={e => updateBusiness({ ...business, website: e.target.value })} /></Row>
            <Row label="Tax or registration no." hint="Optional" htmlFor="bz-tax"><input id="bz-tax" value={business.taxId || ''} maxLength={60} onChange={e => updateBusiness({ ...business, taxId: e.target.value })} /></Row>
            {saveBar('business')}
          </form>
        </section>} />

        <Route path="design" element={<>
          <section className="set-card" aria-labelledby="t-design">
            <h1 id="t-design">Quotation design</h1>
            <p className="set-intro">Changes show in the sample below straight away.</p>
            <form onSubmit={e => { void saveBusiness(e, 'design'); }}>
              <Row label="Logo" hint="PNG or JPG">
                {business.logo && <img className="set-thumb" src={business.logo} alt="Your logo" />}
                <label className="button small file-button">{business.logo ? 'Change' : 'Upload'}<input type="file" accept="image/*" onChange={e => { void pickImage(e, 'logo'); }} /></label>
                {business.logo && <button type="button" className="text-button danger" onClick={() => updateBusiness({ ...business, logo: undefined })}>Remove</button>}
              </Row>
              <Row label="Signature" hint="Photo or scan">
                {business.signature && <img className="set-thumb" src={business.signature} alt="Your signature" />}
                <label className="button small file-button">{business.signature ? 'Change' : 'Upload'}<input type="file" accept="image/*" onChange={e => { void pickImage(e, 'signature'); }} /></label>
                {business.signature && <button type="button" className="text-button danger" onClick={() => updateBusiness({ ...business, signature: undefined })}>Remove</button>}
              </Row>
              {business.useCompany && <Row label="Name under signature" htmlFor="bz-sign"><input id="bz-sign" value={business.signName || ''} maxLength={120} placeholder={[profile.fullName, profile.designation].filter(Boolean).join(', ') || 'e.g. Ahmed Khan, Director'} onChange={e => updateBusiness({ ...business, signName: e.target.value })} /></Row>}
              <Row label="Usual terms" hint="Used when a project has none" htmlFor="bz-terms"><textarea id="bz-terms" rows={3} maxLength={2000} value={business.terms || ''} placeholder="e.g. 50% advance, balance on completion." onChange={e => updateBusiness({ ...business, terms: e.target.value })} /></Row>
              <Row label="Style">
                <fieldset className="template-pick">
                  <legend className="sr-only">Quotation style</legend>
                  {TEMPLATES.map(t => <label key={t.id} className={`template-option tpl-${t.id}`}>
                    <input type="radio" name="template" checked={business.template === t.id} onChange={() => updateBusiness({ ...business, template: t.id })} />
                    <span className="template-swatch" aria-hidden="true"><span /><span /><span /></span>{t.name}
                  </label>)}
                </fieldset>
              </Row>
              {saveBar('design')}
            </form>
            <p className="set-fine">Logo and signature stay on this device. Add them again on a new device.</p>
          </section>
          <section className="set-card" aria-label="Sample quotation">
            <h2>Sample</h2>
            <div className="account-sample"><QuoteDoc doc={sample} /></div>
          </section>
        </>} />

        <Route path="plan" element={<section className="set-card" aria-labelledby="t-plan">
          <h1 id="t-plan">Plan and billing</h1>
          {!plan ? <p className="set-intro">Checking your plan…</p> : pro ? <>
            <Row label={`Pro plan`} hint={<>{plan.interval === 'yearly' ? 'Yearly' : 'Monthly'} · {cancelled ? `Ends on ${formatDate(plan.cancelsAt)}` : `Renews on ${formatDate(plan.renewsAt)}`}</>}>
              <button className="button small" type="button" disabled={busy === 'overview'} onClick={() => { void openBilling('overview'); }}>Adjust plan</button>
            </Row>
            <Row label="Payment method" hint="The card Paddle charges">
              <button className="button small" type="button" disabled={busy === 'updatePayment'} onClick={() => { void openBilling('updatePayment'); }}>Update</button>
            </Row>
            <Row label="Invoices" hint="Receipts and tax invoices">
              <button className="button small" type="button" disabled={busy === 'overview'} onClick={() => { void openBilling('overview'); }}>View</button>
            </Row>
            {!cancelled && <Row label="Cancel plan" hint="Pro stays on until the end of the paid period">
              <button className="button small danger-soft" type="button" disabled={busy === 'cancel'} onClick={() => { void openBilling('cancel'); }}>Cancel</button>
            </Row>}
            <p className="set-fine">Billing opens on Paddle, our payment partner. Refunds within 30 days, no questions asked. <Link to="/refunds">Refund policy</Link></p>
          </> : <>
            <Row label="Free plan" hint="Up to 3 active projects">
              <Link className="button small primary" to="/pricing">Upgrade to Pro</Link>
            </Row>
            <p className="set-fine">Pro removes the limits and the watermark, and adds client approval links and Excel export.</p>
          </>}
          {note('plan')}
        </section>} />

        <Route path="security" element={<section className="set-card" aria-labelledby="t-sec">
          <h1 id="t-sec">Sign-in and security</h1>
          <Row label="Sign-in method" hint="No password to remember, steal or reset"><span className="set-value">{google ? 'Google' : 'Email code'}</span></Row>
          <form onSubmit={changeEmail}>
            <Row label="Email" hint={email} htmlFor="new-email">
              <input id="new-email" type="email" autoComplete="email" placeholder="New email" value={newEmail} onChange={e => setNewEmail(e.target.value)} required />
              <button className="button small" type="submit" disabled={busy === 'email'}>Change</button>
            </Row>
          </form>
          {note('email')}
          <Row label="Log out" hint="On this device"><button className="button small" type="button" onClick={() => { void supabase?.auth.signOut({ scope: 'local' }); }}>Log out</button></Row>
          <Row label="Log out of all devices" hint="Phones and computers where you are signed in"><button className="button small" type="button" onClick={() => { void supabase?.auth.signOut({ scope: 'global' }); }}>Log out all</button></Row>

          <h2 className="set-sub">Delete account</h2>
          {pro && !cancelled ? <Row label="Delete account" hint={<>To delete your account, cancel your Pro plan first. <Link to="/account/plan">Billing</Link></>}>
            <button className="button small" type="button" disabled>Delete account</button>
          </Row> : !deleting ? <Row label="Delete account" hint="Removes your account and the projects saved to it">
            <button className="button small danger-soft" type="button" onClick={() => setDeleting(true)}>Delete account</button>
          </Row> : <form className="delete-form" onSubmit={e => { void deleteAccount(e); }} aria-labelledby="del-title">
            <h3 id="del-title">Before you go, why are you leaving?</h3>
            <p>Your answer helps us make Plinthwise better.</p>
            <fieldset className="reason-list">
              <legend className="sr-only">Reason</legend>
              {REASONS.map(r => <label key={r.id}><input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} required />{r.label}</label>)}
            </fieldset>
            <label className="field" htmlFor="del-details"><span>Anything else? <span className="optional">(optional)</span></span>
              <textarea id="del-details" rows={3} maxLength={1000} value={details} onChange={e => setDetails(e.target.value)} placeholder={reason === 'missing_feature' ? 'Which feature?' : reason === 'switched_tool' ? 'Which tool?' : ''} />
            </label>
            <label className="check"><input type="checkbox" checked={understood} onChange={e => setUnderstood(e.target.checked)} /> I understand my account and saved projects will be deleted. This can’t be undone.</label>
            {note('delete')}
            <div className="set-actions">
              <button className="button" type="button" onClick={() => { setDeleting(false); setReason(''); setDetails(''); setUnderstood(false); }}>Keep my account</button>
              <button className="button danger" type="submit" disabled={!reason || !understood || busy === 'delete'}>{busy === 'delete' ? 'Deleting…' : 'Delete my account'}</button>
            </div>
          </form>}
        </section>} />

        <Route path="delete" element={<Navigate to="/account/security" replace />} />
        <Route path="*" element={<Navigate to="profile" replace />} />
      </Routes>
    </div>
  </div>;
}
