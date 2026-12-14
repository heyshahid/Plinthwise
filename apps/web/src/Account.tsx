import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './sync';
import { User } from 'lucide-react';
import { usePlan } from './plan';
import { loadBusiness, storeBusiness } from './business';

/** The signed-in session, kept up to date. null = signed out, undefined = still checking. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setSession(data.session); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  return session;
}

function GoogleMark() {
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>;
}

/** A friendly first name: from the account (Google or sign-up form), else from the email. */
export function displayName(session: Session): string {
  const meta = session.user.user_metadata || {};
  const full = String(meta.full_name || meta.name || '').trim();
  if (full) return full.split(/\s+/)[0]!;
  const local = (session.user.email || 'there').split('@')[0]!.split(/[._+\-\d]/).find(Boolean) || 'there';
  return local.charAt(0).toUpperCase() + local.slice(1);
}

/** One page for both signing in and creating an account. */
export function SignIn({ startMode = 'signin' }: { startMode?: 'signin' | 'signup' }) {
  const session = useSession();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>(startMode);
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => { setMode(startMode); setStep('email'); setMessage(''); }, [startMode]);
  useEffect(() => { if (session) navigate('/projects', { replace: true }); }, [session, navigate]);

  const back = new URL('projects', window.location.origin + import.meta.env.BASE_URL).href;
  const signup = mode === 'signup';

  function say(text: string, error = false) { setMessage(text); setIsError(error); }

  async function oauth(provider: 'google' | 'github' | 'apple') {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: back } });
    setBusy(false);
    const name = provider === 'google' ? 'Google' : provider === 'github' ? 'GitHub' : 'Apple';
    if (error) say(`${name} sign-in is not switched on yet. Please use your email for now.`, true);
  }

  async function sendCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: back, shouldCreateUser: signup, data: signup && name.trim() ? { full_name: name.trim() } : undefined },
    });
    setBusy(false);
    if (error) {
      if (!signup && /signup|not allowed|not found/i.test(error.message)) say('We could not find an account with this email. Create one instead.', true);
      else say(error.message, true);
      return;
    }
    setStep('code');
    say(`We sent a sign-in code to ${email.trim()}. It can take a minute to arrive.`);
  }

  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const token = code.replace(/\s/g, '');
    if (!/^\d{6,10}$/.test(token)) { say('Type the code from the email.', true); return; }
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: 'email' });
    setBusy(false);
    if (error) say('That code did not work. Check it, or send a new one.', true);
    else setCode('');
  }

  function switchMode(next: 'signin' | 'signup') {
    setMode(next); setStep('email'); setCode(''); setMessage('');
    navigate(next === 'signup' ? '/signup' : '/signin', { replace: true });
  }

  if (!supabase) return <section className="panel auth-card"><h1>Sign in</h1><p>Accounts are not available in this build.</p></section>;

  return <div className="auth-page">
    <div className="auth-shell">
      <section className="auth-form-side" aria-labelledby="auth-title">
        <div className="auth-top">
          <Link className="auth-brand" to="/"><img src={`${import.meta.env.BASE_URL}icon.svg`} width="28" height="28" alt="" /> Plinthwise</Link>
          <Link className="auth-close" to="/" aria-label="Back to the app">×</Link>
        </div>
        <div className="auth-body">
          <h1 id="auth-title">{signup ? 'Create an account' : 'Welcome back'}</h1>
          <p className="auth-sub">{signup ? 'Free to start. Your projects open on every device you use.' : 'Sign in to open your projects on any device.'}</p>

          <div className="auth-tabs" role="tablist" aria-label="Account">
            <button type="button" role="tab" aria-selected={!signup} className={!signup ? 'active' : ''} onClick={() => switchMode('signin')}>Sign in</button>
            <button type="button" role="tab" aria-selected={signup} className={signup ? 'active' : ''} onClick={() => switchMode('signup')}>Create account</button>
          </div>

          {step === 'email' ? <>
            <form className="auth-form" onSubmit={sendCode}>
              {signup && <label className="field" htmlFor="auth-name">Full name
                <input id="auth-name" autoComplete="name" placeholder="Shahid Akram" value={name} onChange={event => setName(event.target.value)} required maxLength={80} />
              </label>}
              <label className="field" htmlFor="auth-email">Email
                <input id="auth-email" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={event => setEmail(event.target.value)} required />
              </label>
              <button className="button primary auth-submit" type="submit" disabled={busy}>{busy ? 'Sending…' : signup ? 'Create account' : 'Send me a sign-in code'}</button>
            </form>
            <div className="auth-or"><span>or continue with</span></div>
            <div className="auth-providers">
              <button className="auth-provider" type="button" onClick={() => { void oauth('google'); }} disabled={busy}><GoogleMark /> Google</button>
              <button className="auth-provider" type="button" onClick={() => { void oauth('apple'); }} disabled={busy}><AppleMark /> Apple</button>
              <button className="auth-provider" type="button" onClick={() => { void oauth('github'); }} disabled={busy}><GithubMark /> GitHub</button>
            </div>
          </> : <form className="auth-form" onSubmit={verify}>
            <label className="field" htmlFor="auth-code">Code from the email
              <input id="auth-code" className="auth-code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} placeholder="123456" value={code} onChange={event => setCode(event.target.value)} required autoFocus />
            </label>
            <button className="button primary auth-submit" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button>
            <button className="auth-link" type="button" onClick={() => { setStep('email'); setMessage(''); }}>Use a different email, or send a new code</button>
          </form>}

          {message && <p className={isError ? 'auth-message error' : 'auth-message'} role={isError ? 'alert' : 'status'}>{message}</p>}
          <p className="auth-fine">No password needed: we email you a code each time.</p>
        </div>
        <div className="auth-foot">
          <span>{signup ? 'Have an account? ' : 'New here? '}<button type="button" className="auth-link inline" onClick={() => switchMode(signup ? 'signin' : 'signup')}>{signup ? 'Sign in' : 'Create an account'}</button></span>
          <span><Link to="/terms">Terms</Link> · <Link to="/privacy">Privacy</Link></span>
        </div>
      </section>

      <aside className="auth-visual" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}hero-studio.jpg`} alt="" />
        <div className="auth-visual-shade" />
        <div className="float-card fc-accept"><span className="fc-dot" /><div><strong>Quote accepted</strong><small>Model Town House · just now</small></div></div>
        <div className="float-card fc-boq">
          <small>Materials to buy</small>
          <ul><li><span>Cement</span><b>1,240 bags</b></li><li><span>Steel</span><b>8.6 t</b></li><li><span>Bricks</span><b>92,000</b></li></ul>
        </div>
        <div className="auth-visual-copy"><strong>Plans in. Priced quotes out.</strong><span>Measure, price and send a branded quote your client accepts on a link.</span></div>
      </aside>
    </div>
  </div>;
}

function AppleMark() {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M16.37 12.6c-.02-2.13 1.74-3.16 1.82-3.21-1-1.45-2.54-1.65-3.08-1.67-1.31-.13-2.56.77-3.22.77-.67 0-1.69-.75-2.78-.73-1.43.02-2.75.83-3.48 2.11-1.49 2.58-.38 6.39 1.07 8.48.71 1.02 1.55 2.17 2.65 2.13 1.07-.04 1.47-.69 2.75-.69 1.29 0 1.65.69 2.77.67 1.15-.02 1.87-1.04 2.57-2.07.81-1.18 1.14-2.33 1.16-2.39-.03-.01-2.22-.85-2.24-3.39zM14.25 6.34c.59-.71.98-1.7.87-2.69-.84.03-1.86.56-2.47 1.27-.54.62-1.02 1.63-.89 2.6.94.07 1.9-.48 2.49-1.18z" /></svg>;
}
function GithubMark() {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z" /></svg>;
}

/** Top-right header control: Sign in button, or the signed-in email with Sign out. */
export function AccountButton({ variant = 'header' }: { variant?: 'header' | 'rail' }) {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const rail = variant === 'rail';
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.account-menu')) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const plan = usePlan(session ? 1 : 0);
  useEffect(() => {
    // On a new device, bring in the business details saved with the account (images stay per device).
    const saved = session?.user.user_metadata?.business;
    const local = loadBusiness();
    if (saved && typeof saved === 'object' && !local.name && !local.contact) storeBusiness({ ...local, ...saved, logo: local.logo, signature: local.signature });
  }, [session]);
  if (!supabase || session === undefined) return null;
  if (!session && !rail) return <Link className="button primary header-signin" to="/signin">Sign in</Link>;
  if (!session) return <div className="account-menu acct-rail">
    <button type="button" className="rail-icon rail-user" aria-expanded={open} onClick={() => setOpen(!open)} title="Sign in or create account" aria-label="Sign in or create account"><User size={18} aria-hidden="true" /></button>
    {open && <div className="account-pop">
      <div className="pop-head"><strong>Your account</strong><span>Keep projects on all your devices</span></div>
      <Link className="account-upgrade" to="/signin" onClick={() => setOpen(false)}>Sign in</Link>
      <Link to="/signup" onClick={() => setOpen(false)}>Create account</Link>
      <Link to="/settings" onClick={() => setOpen(false)}>Region and units</Link>
      <Link to="/pricing" onClick={() => setOpen(false)}>Plans</Link>
    </div>}
  </div>;
  const email = session.user.email || '';
  const first = displayName(session);
  const pro = !!plan?.pro;
  return <div className={rail ? 'account-menu acct-rail' : 'account-menu'}>
    {rail ? <button type="button" className="rail-avatar" aria-expanded={open} onClick={() => setOpen(!open)} title={`${first} · ${email}`} aria-label={`${first}, ${pro ? 'Pro' : 'Free'} plan. Account menu`}>{first[0]?.toUpperCase()}</button> :
    <button type="button" className="account-chip" aria-expanded={open} onClick={() => setOpen(!open)} title={email} aria-label={`${first}, ${pro ? 'Pro' : 'Free'} plan. Account menu`}>
      <span className="account-avatar" aria-hidden="true">{first[0]?.toUpperCase()}</span>
      <span className="account-email">{first}</span>
      {plan && <span className={pro ? 'plan-badge pro' : 'plan-badge'}>{pro ? 'Pro' : 'Free'}</span>}
    </button>}
    {open && <div className="account-pop">
      <div className="pop-head"><strong>{first} {plan && <span className={pro ? 'plan-badge pro' : 'plan-badge'}>{pro ? 'Pro' : 'Free'}</span>}</strong><span title={email}>{email}</span></div>
      {!pro && plan && <Link className="account-upgrade" to="/pricing" onClick={() => setOpen(false)}>Upgrade to Pro</Link>}
      <Link to="/account/profile" onClick={() => setOpen(false)}>Account settings</Link>
      <Link to="/account/business" onClick={() => setOpen(false)}>Business details</Link>
      <Link to="/account/plan" onClick={() => setOpen(false)}>Plan and billing</Link>
      <Link to="/settings" onClick={() => setOpen(false)}>Region and units</Link>
      <button type="button" onClick={() => { setOpen(false); void supabase?.auth.signOut(); }}>Sign out</button>
    </div>}
  </div>;
}

const COOKIE_KEY = 'plinthwise.cookies';

/** Cookie notice. The app itself uses only essential storage; Paddle sets its own at checkout. */
export function CookieBanner() {
  const [show, setShow] = useState(() => { try { return !localStorage.getItem(COOKIE_KEY); } catch { return true; } });
  if (!show) return null;
  function choose(value: 'all' | 'essential') {
    try { localStorage.setItem(COOKIE_KEY, value); } catch { /* Storage may be disabled. */ }
    setShow(false);
  }
  return <div className="cookie-banner" role="dialog" aria-live="polite" aria-label="Cookies">
    <p>We use essential cookies and storage to keep you signed in and save your work. Our payment partner Paddle uses its own cookies at checkout. <Link to="/privacy">Learn more</Link></p>
    <div className="cookie-actions">
      <button className="button" type="button" onClick={() => choose('essential')}>Essential only</button>
      <button className="button primary" type="button" onClick={() => choose('all')}>Accept</button>
    </div>
  </div>;
}
