import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { QuoteDoc, type QuoteSnapshot } from './QuoteDoc';
import { supabase } from './sync';
import { usePlan } from './plan';
import { displayName, useSession } from './Account';
import { businessText, contactLine, loadBusiness, readImage, storeBusiness, TEMPLATES, type Business } from './business';

type Profile = { fullName: string; designation: string; phone: string };

function formatDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Everything about the account in one place: profile, business on quotes, plan, sign-in and deletion. */
export function AccountSettings() {
  const session = useSession();
  const plan = usePlan(session ? 1 : 0);
  const [profile, setProfile] = useState<Profile>({ fullName: '', designation: '', phone: '' });
  const [business, setBusiness] = useState<Business>(loadBusiness);
  const [newEmail, setNewEmail] = useState('');
  const [status, setStatus] = useState<{ part: string; text: string; error?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!session) return;
    const meta = session.user.user_metadata || {};
    setProfile({ fullName: String(meta.full_name || meta.name || ''), designation: String(meta.designation || ''), phone: String(meta.phone || '') });
  }, [session]);

  function say(part: string, text: string, error = false) { setStatus({ part, text, error }); }
  const note = (part: string) => status?.part === part ? <p className={status.error ? 'error' : 'saved-note'} role={status.error ? 'alert' : 'status'}>{status.text}</p> : null;

  function updateBusiness(next: Business) {
    setBusiness(next);
    if (!storeBusiness(next)) say('business', 'Could not save on this device. Try a smaller image.', true);
  }

  async function pickImage(event: React.ChangeEvent<HTMLInputElement>, field: 'logo' | 'signature') {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const data = field === 'logo' ? await readImage(file, 360, 160) : await readImage(file, 360, 120);
      updateBusiness({ ...business, [field]: data });
    } catch (error) { say('business', (error as Error).message, true); }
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
    const nextBusiness = personal(business, profile);
    updateBusiness(nextBusiness);
    if (!supabase || !session) { say('profile', 'Saved on this device.'); return; }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: profile.fullName.trim(), designation: profile.designation.trim(), phone: profile.phone.trim() } });
    setSaving(false);
    say('profile', error ? 'Could not save. Check your connection and try again.' : 'Profile saved.', !!error);
  }

  async function saveBusiness(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const filled = withDefaults(business);
    const next = personal({ ...filled, contact: contactLine(filled) }, profile);
    updateBusiness(next);
    if (!supabase || !session) { say('business', 'Saved. Your next quotation will use these details.'); return; }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ data: { business: businessText(next) } });
    setSaving(false);
    say('business', error ? 'Saved on this device. It could not be saved to your account; try again when online.' : 'Saved. Every new quotation will use these details, on all your devices.', !!error);
  }

  async function changeEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim() }, { emailRedirectTo: new URL('account/security', window.location.origin + import.meta.env.BASE_URL).href });
    say('email', error ? error.message : `We sent a confirmation link to ${newEmail.trim()}. Your email changes after you open it.`, !!error);
    if (!error) setNewEmail('');
  }

  async function signOutEverywhere() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) say('security', error.message, true);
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
  const supportMail = (subject: string, body: string) => `mailto:shahid@zotirlabs.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const tabs = [
    { to: 'profile', label: 'Profile' },
    { to: 'business', label: 'Business details' },
    { to: 'design', label: 'Quotation design' },
    { to: 'plan', label: 'Plan and billing' },
    { to: 'security', label: 'Sign-in and security' },
    { to: 'delete', label: 'Delete account' },
  ];
  const today = new Date();
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const sample: QuoteSnapshot = {
    v: 1,
    business: { name: preview.name || 'Your business name', contact: contactLine(preview), template: business.template, logo: business.logo, signature: business.signature, signName: preview.signName },
    number: 'Q-0001', date: fmt(today), validUntil: fmt(new Date(today.getTime() + 30 * 864e5)),
    client: { name: 'Sample client', contact: 'Client address' }, projectName: 'Sample house',
    currency: 'your currency',
    lines: [
      { label: 'Brick masonry', details: '9 inch wall', qty: '120 m²', rate: '—', amount: '—' },
      { label: 'Plaster', details: 'Both sides', qty: '240 m²', rate: '—', amount: '—' },
    ],
    subtotal: '—', total: '—', terms: business.terms || '',
  };

  return <div className="account-layout">
    <aside className="account-side">
      <div className="account-head">
        <span className="account-avatar big" aria-hidden="true">{displayName(session)[0]?.toUpperCase()}</span>
        <div>
          <strong>{profile.fullName || displayName(session)}</strong>
          <span>{plan && <span className={plan.pro ? 'plan-badge pro' : 'plan-badge'}>{plan.pro ? 'Pro' : 'Free'}</span>}</span>
        </div>
      </div>
      <nav className="account-tabs" aria-label="Account settings">
        {tabs.map(t => <NavLink key={t.to} to={`/account/${t.to}`} className={t.to === 'delete' ? 'danger' : undefined}>{t.label}</NavLink>)}
      </nav>
    </aside>
    <div className="account-main">
      <Routes>
        <Route index element={<Navigate to="profile" replace />} />
        <Route path="profile" element={<>
    <section className="panel" id="profile" aria-labelledby="profile-title">
      <h2 id="profile-title">Your profile</h2>
      <p>About you, the person using Plinthwise.</p>
      <form className="account-form" onSubmit={saveProfile}>
        <label className="field" htmlFor="pf-name">Full name<input id="pf-name" autoComplete="name" value={profile.fullName} maxLength={80} onChange={e => setProfile({ ...profile, fullName: e.target.value })} /></label>
        <label className="field" htmlFor="pf-role"><span>Designation <span className="optional">(e.g. Director, Estimator)</span></span><input id="pf-role" autoComplete="organization-title" value={profile.designation} maxLength={80} onChange={e => setProfile({ ...profile, designation: e.target.value })} /></label>
        <label className="field" htmlFor="pf-phone">Phone<input id="pf-phone" type="tel" autoComplete="tel" value={profile.phone} maxLength={40} onChange={e => setProfile({ ...profile, phone: e.target.value })} /></label>
        <div className="field"><span className="field-label">Email</span><p className="account-static">{email} <Link to="/account/security">Change</Link></p></div>
        <button className="button primary" type="submit" disabled={saving}>Save profile</button>
      </form>
      {note('profile')}
    </section>

        </>} />
        <Route path="business" element={<>
    <section className="panel" id="business" aria-labelledby="business-title">
      <h2 id="business-title">On your quotes</h2>
      <p>Enter these once. Every quotation you make uses them automatically.</p>
      <fieldset className="account-choice">
        <legend className="field-label">Send quotes as</legend>
        <label><input type="radio" name="as" checked={!business.useCompany} onChange={() => updateBusiness({ ...business, useCompany: false })} /> Myself <span className="optional">(uses my profile name)</span></label>
        <label><input type="radio" name="as" checked={!!business.useCompany} onChange={() => updateBusiness({ ...business, useCompany: true })} /> My company</label>
      </fieldset>
      <form className="account-form" onSubmit={saveBusiness}>
        {business.useCompany && <label className="field" htmlFor="bz-name">Company name<input id="bz-name" autoComplete="organization" value={business.name} maxLength={120} onChange={e => updateBusiness({ ...business, name: e.target.value })} required /></label>}
        <label className="field wide" htmlFor="bz-address">Address<input id="bz-address" autoComplete="street-address" value={business.address || ''} maxLength={200} onChange={e => updateBusiness({ ...business, address: e.target.value })} /></label>
        <label className="field" htmlFor="bz-phone">{business.useCompany ? 'Company phone' : 'Phone on quotes'}<input id="bz-phone" type="tel" value={business.phone ?? profile.phone} maxLength={40} onChange={e => updateBusiness({ ...business, phone: e.target.value })} /></label>
        <label className="field" htmlFor="bz-email">{business.useCompany ? 'Company email' : 'Email on quotes'}<input id="bz-email" type="email" value={business.email ?? email} maxLength={120} onChange={e => updateBusiness({ ...business, email: e.target.value })} /></label>
        <label className="field" htmlFor="bz-web"><span>Website <span className="optional">(optional)</span></span><input id="bz-web" value={business.website || ''} maxLength={120} onChange={e => updateBusiness({ ...business, website: e.target.value })} /></label>
        <label className="field" htmlFor="bz-tax"><span>Tax or registration no. <span className="optional">(optional)</span></span><input id="bz-tax" value={business.taxId || ''} maxLength={60} onChange={e => updateBusiness({ ...business, taxId: e.target.value })} /></label>

        <button className="button primary" type="submit" disabled={saving}>Save details</button>
      </form>
      {note('business')}
          </section>

        </>} />
        <Route path="design" element={<>
    <section className="panel" aria-labelledby="design-title">
      <h2 id="design-title">Quotation design</h2>
      <p>Your logo, signature, usual terms and look. Changes show in the sample below straight away and are saved on this device.</p>
      <div className="account-form">
        <div className="field">
          <span className="field-label">Logo</span>
          <div className="image-pick">
            {business.logo && <img src={business.logo} alt="Your logo" />}
            <label className="button file-button">{business.logo ? 'Change logo' : 'Upload logo'}<input type="file" accept="image/*" onChange={e => { void pickImage(e, 'logo'); }} /></label>
            {business.logo && <button type="button" className="text-button danger" onClick={() => updateBusiness({ ...business, logo: undefined })}>Remove</button>}
          </div>
        </div>
        <div className="field">
          <span className="field-label">Signature <span className="optional">(photo or scan)</span></span>
          <div className="image-pick">
            {business.signature && <img src={business.signature} alt="Your signature" />}
            <label className="button file-button">{business.signature ? 'Change signature' : 'Upload signature'}<input type="file" accept="image/*" onChange={e => { void pickImage(e, 'signature'); }} /></label>
            {business.signature && <button type="button" className="text-button danger" onClick={() => updateBusiness({ ...business, signature: undefined })}>Remove</button>}
          </div>
        </div>
        {business.useCompany && <label className="field" htmlFor="bz-sign">Name under signature<input id="bz-sign" value={business.signName || ''} maxLength={120} placeholder={[profile.fullName, profile.designation].filter(Boolean).join(', ') || 'e.g. Ahmed Khan, Director'} onChange={e => updateBusiness({ ...business, signName: e.target.value })} /></label>}
        <label className="field wide" htmlFor="bz-terms">Your usual terms<textarea id="bz-terms" rows={3} maxLength={2000} value={business.terms || ''} placeholder="e.g. 50% advance, balance on completion. Prices valid for 30 days." onChange={e => updateBusiness({ ...business, terms: e.target.value })} /></label>
        <fieldset className="field wide template-pick">
          <legend className="field-label">Quotation design</legend>
          {TEMPLATES.map(t => <label key={t.id} className={`template-option tpl-${t.id}`}>
            <input type="radio" name="template" checked={business.template === t.id} onChange={() => updateBusiness({ ...business, template: t.id })} />
            <span className="template-swatch" aria-hidden="true"><span /><span /><span /></span>{t.name}
          </label>)}
        </fieldset>

      </div>
      {note('business')}
      <p className="account-small">Logo and signature are kept on this device. Add them again on a new device.</p>
    </section>
    <section className="panel" aria-label="Sample quotation">
      <h2>Sample quotation</h2>
      <p>This is how your quotes will look.</p>
      <div className="account-sample"><QuoteDoc doc={sample} /></div>
    </section>
        </>} />
        <Route path="plan" element={<>
    <section className="panel" id="plan" aria-labelledby="plan-title">
      <h2 id="plan-title">Plan and billing</h2>
      {!plan ? <p>Checking your plan…</p> : plan.pro ? <>
        <p>You are on <strong>Pro ({plan.interval})</strong>. {plan.cancelsAt ? `It ends on ${formatDate(plan.cancelsAt)}.` : plan.renewsAt ? `It renews on ${formatDate(plan.renewsAt)}.` : ''}</p>
        <p className="account-small">To change your card, switch between monthly and yearly, or cancel, use the link in your Paddle receipt email, or write to us and we will do it the same day. Refunds within 30 days, no questions asked.</p>
        <div className="project-actions">
          <a className="button" href={supportMail('Cancel my Plinthwise Pro', `Please cancel Pro for ${email}.`)}>Cancel my plan</a>
          <a className="button" href={supportMail('Plinthwise billing', `Account: ${email}\n\n`)}>Billing help</a>
          <Link className="button" to="/refunds">Refund policy</Link>
        </div>
      </> : <>
        <p>You are on <strong>Free</strong>: up to 3 active projects. Pro removes the limits, the watermark, and adds client approval links and Excel export.</p>
        <Link className="button primary" to="/pricing">Upgrade to Pro</Link>
      </>}
    </section>

        </>} />
        <Route path="security" element={<>
    <section className="panel" id="signin" aria-labelledby="signin-title">
      <h2 id="signin-title">Sign-in and security</h2>
      <p>{google ? 'You sign in with Google.' : 'You sign in with a code we email you.'} Plinthwise has no password to remember, so there is no password to steal or reset.</p>
      <form className="account-form" onSubmit={changeEmail}>
        <label className="field" htmlFor="new-email">Change email<input id="new-email" type="email" autoComplete="email" placeholder="new@email.com" value={newEmail} onChange={e => setNewEmail(e.target.value)} required /></label>
        <button className="button" type="submit">Send confirmation</button>
      </form>
      {note('email')}
      <div className="project-actions">
        <button className="button" type="button" onClick={() => { void supabase?.auth.signOut(); }}>Sign out</button>
        <button className="button" type="button" onClick={() => { void signOutEverywhere(); }}>Sign out on all devices</button>
      </div>
      {note('security')}
    </section>

        </>} />
        <Route path="delete" element={<>
    <section className="panel account-danger" id="delete" aria-labelledby="delete-title">
      <h2 id="delete-title">Delete account</h2>
      <p>This removes your account and the projects saved to it. Projects on this device stay until you clear them. {plan?.pro ? 'Cancel your Pro plan first.' : ''}</p>
      {!confirmDelete ? <button className="button danger" type="button" onClick={() => setConfirmDelete(true)}>Delete my account</button> : <div role="alertdialog" aria-labelledby="del-q" className="delete-confirm">
        <h3 id="del-q">Delete {email}?</h3>
        <p>We will delete your account within 2 working days and email you when it is done. This can’t be undone.</p>
        <div className="project-actions">
          <button className="button" type="button" autoFocus onClick={() => setConfirmDelete(false)}>Keep my account</button>
          <a className="button danger" href={supportMail('Delete my Plinthwise account', `Please delete my Plinthwise account: ${email}`)}>Send delete request</a>
        </div>
      </div>}
    </section>
        </>} />
        <Route path="*" element={<Navigate to="profile" replace />} />
      </Routes>
    </div>
  </div>;
}
