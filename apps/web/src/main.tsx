import '@fontsource-variable/inter/wght.css';
import './styles.css';
import './catalogue.css';
import { Catalogue } from './Catalogue';
import { ClientQuote } from './ClientQuote';
import { Pricing } from './Pricing';
import { Privacy, Refunds, Terms } from './Legal';
import { RegionSetup } from './RegionSetup';
import { Projects } from './Projects';
import { Estimate } from './Estimate';
import { Quote } from './Quote';
import { Feedback } from './Feedback';
import { Import } from './Import';
import { AccountButton, CookieBanner, SignIn } from './Account';
import { AccountSettings } from './AccountSettings';
import { Overview } from './Overview';
import { QuotesHub } from './QuotesHub';
import { Takeoff } from './Takeoff';
import { ToolsManual } from './ToolsManual';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { BadgeDollarSign, Calculator, Compass, Download, FileText, Truck, FolderOpen, Globe2, HardHat, History, LayoutGrid, LibraryBig, MessageSquarePlus, Moon, LogIn, MoreHorizontal, PaintRoller, UserRound, Sun, WifiOff, Wrench } from 'lucide-react';
import { Paint } from './Paint';
import { CostEstimator } from './CostEstimator';
import { LabourEquipment } from './LabourEquipment';
import { SavedEstimates } from './SavedEstimates';
import { GetApp } from './GetApp';
import { Suppliers } from './Suppliers';
import { Rail } from './Rail';
import { registerSW } from 'virtual:pwa-register';

const sections = [
  { path: '/', title: 'Overview', icon: LayoutGrid, description: '' },
  { path: '/projects', title: 'Projects', icon: FolderOpen,
    description: 'Project creation and storage are coming to this workspace.' },
  { path: '/catalogue', title: 'Catalogue', icon: LibraryBig,
    description: 'Every kind of construction work, grouped by phase and category.' },
  { path: '/quotes', title: 'Quotes', icon: FileText,
    description: 'Branded quotes and client approvals will be available here.' },
  { path: '/pricing', title: 'Pricing', icon: BadgeDollarSign,
    description: 'Free and Pro plans.' },
  { path: '/settings', title: 'Settings', icon: Globe2,
    description: 'Country, units, currency and tax preferences will be available here.' },
];

/** Left menu, in groups. On phones only the items marked mobile show, plus More. */
const navGroups: { label: string; items: { path: string; title: string; short?: string; icon: typeof LayoutGrid; mobile?: boolean; phoneOnly?: boolean }[] }[] = [
  { label: 'Work', items: [
    { path: '/', title: 'Overview', icon: LayoutGrid, mobile: true },
    { path: '/projects', title: 'Projects', icon: FolderOpen, mobile: true, phoneOnly: true },
    { path: '/takeoff', title: 'Drawing takeoff', short: 'Takeoff', icon: Compass, mobile: true },
    { path: '/quotes', title: 'Quotes', icon: FileText, mobile: true },
  ] },
  { label: 'Calculators', items: [
    { path: '/paint', title: 'Paint', icon: PaintRoller },
    { path: '/cost', title: 'Cost estimator', icon: Calculator },
  ] },
  { label: 'Rates', items: [
    { path: '/catalogue', title: 'Catalogue & rates', icon: LibraryBig },
    { path: '/labour', title: 'Labour & equipment', icon: HardHat },
    { path: '/suppliers', title: 'Suppliers', icon: Truck },
  ] },
  { label: 'Records', items: [
    { path: '/saved', title: 'Saved estimates', icon: History },
  ] },
];

/** Phones: everything in the menu, as one list. */
function MorePage() {
  return <div className="calc-page">
    <header className="calc-head"><h1>Menu</h1></header>
    {[...navGroups, { label: 'Help and app', items: [{ path: '/tools', title: 'Field tools', icon: Wrench }, { path: '/get-app', title: 'Get the app', icon: Download }, { path: '/pricing', title: 'Pricing', icon: BadgeDollarSign }] }, { label: 'Account', items: [{ path: '/account/profile', title: 'Account', icon: UserRound }, { path: '/signin', title: 'Sign in or create account', icon: LogIn }, { path: '/settings', title: 'Region and units', icon: Globe2 }] }].map(g => <section key={g.label} className="more-group"><h2>{g.label}</h2>
      <div className="more-list">{g.items.map(({ path, title, icon: Icon }) => <Link key={path} to={path}><Icon size={20} aria-hidden="true" /><span>{title}</span></Link>)}</div>
    </section>)}
  </div>;
}

function SectionPage({ section }: { section: (typeof sections)[number] }) {
  const Icon = section.icon;
  return (
    <section className="panel">
      <span className="tile"><Icon size={24} aria-hidden="true" /></span>
      <h1>{section.title}</h1>
      <p>{section.description}</p>
      <Link className="button" to="/">Back to overview</Link>
    </section>
  );
}

function App() {
  const { pathname, hash } = useLocation();
  const cleanPath = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const extraTitles: Record<string, string> = { '/terms': 'Terms', '/privacy': 'Privacy', '/refunds': 'Refunds', '/signin': 'Sign in', '/signup': 'Create account', '/account': 'Account', '/takeoff': 'Drawing takeoff', '/tools': 'Field tools', '/suppliers': 'Suppliers', '/paint': 'Paint', '/cost': 'Cost estimator', '/labour': 'Labour and equipment', '/saved': 'Saved estimates', '/get-app': 'Get the app', '/more': 'Menu' };
  const titlePath = cleanPath.startsWith('/account') ? '/account' : cleanPath;
  const activeSection = extraTitles[titlePath] ? { title: extraTitles[titlePath] } as (typeof sections)[number] : sections.find(({ path }) => path === cleanPath) ?? (cleanPath.startsWith('/projects/') ? sections.find(({ path }) => path === '/projects') : cleanPath === '/feedback' ? { title: 'Suggestion box' } as (typeof sections)[number] : cleanPath === '/import' ? { title: 'Import' } as (typeof sections)[number] : undefined);
  const [online, setOnline] = useState(navigator.onLine);
  const [dark, setDark] = useState(() => {
    const saved = document.documentElement.dataset.theme;
    return saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  });

  useEffect(() => {
    const updateNetwork = () => setOnline(navigator.onLine);
    window.addEventListener('online', updateNetwork);
    window.addEventListener('offline', updateNetwork);
    return () => {
      window.removeEventListener('online', updateNetwork);
      window.removeEventListener('offline', updateNetwork);
    };
  }, []);

  useEffect(() => {
    if (cleanPath.startsWith('/q/')) return;
    document.title = activeSection ? `${activeSection.title} · Plinthwise` : 'Page not found · Plinthwise';
    document.getElementById('main')?.focus();
    window.scrollTo(0, 0);
  }, [pathname, activeSection]);

  useEffect(() => {
    if (!hash) return;
    const timer = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 50);
    return () => window.clearTimeout(timer);
  }, [pathname, hash]);

  function toggleTheme() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try { localStorage.setItem('plinthwise.theme', theme); } catch { /* Storage may be disabled. */ }
  }

  // A client's share link: a page of its own, without the builder's workspace around it.
  if (cleanPath.startsWith('/q/')) return <Routes><Route path="/q/:token" element={<ClientQuote />} /></Routes>;
  // Sign-in and sign-up: a page of their own, without the menu around them.
  if (cleanPath === '/signin' || cleanPath === '/signup') return <><SignIn startMode={cleanPath === '/signup' ? 'signup' : 'signin'} /><CookieBanner /></>;

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <Rail />
      <header className="header">
        <Link className="brand" to="/">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} width="36" height="36" alt="" /> Plinthwise
        </Link>
        <span className="page-label" aria-hidden="true">{activeSection?.title ?? 'Page not found'}</span>
        <div className="header-actions">
          <Link className="feedback-button" to="/feedback" aria-label="Suggestion box" title="Suggestion box"><MessageSquarePlus size={19} aria-hidden="true" /></Link>
          <span className="network" role="status">
            {online ? <><span className="online-dot" />Online</> : <><WifiOff size={15} aria-hidden="true" />Offline</>}
          </span>
          <button className="theme-button" type="button" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
            {dark ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
          </button>
          <span className="header-account"><AccountButton /></span>
        </div>
      </header>
      <nav className="navigation" aria-label="Workspace">
        {navGroups.map(g => <div key={g.label} className="nav-group">
          <span className="nav-label">{g.label}</span>
          {g.items.map(({ path, title, short, icon: Icon, mobile, phoneOnly }) => (
            <NavLink key={path} to={path} end={path === '/'} className={[mobile ? 'nav-mobile' : '', phoneOnly ? 'phone-only' : ''].join(' ').trim() || undefined}>
              <Icon size={18} aria-hidden="true" /><span className="nav-full">{title}</span>{short && <span className="nav-short">{short}</span>}
            </NavLink>
          ))}
        </div>)}
        <NavLink to="/more" className="nav-more"><MoreHorizontal size={18} aria-hidden="true" /><span>More</span></NavLink>
      </nav>
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route index element={<Overview />} />
          {sections.slice(1).map((section) => (
            <Route key={section.path} path={section.path} element={section.path === '/settings' ? <RegionSetup /> : section.path === '/projects' ? <Projects /> : section.path === '/catalogue' ? <Catalogue /> : section.path === '/quotes' ? <QuotesHub /> : section.path === '/pricing' ? <Pricing /> : <SectionPage section={section} />} />
          ))}
          <Route path="/takeoff" element={<Takeoff />} />
          <Route path="/tools" element={<ToolsManual />} />
          <Route path="/paint" element={<Paint />} />
          <Route path="/cost" element={<CostEstimator />} />
          <Route path="/labour" element={<LabourEquipment />} />
          <Route path="/saved" element={<SavedEstimates />} />
          <Route path="/get-app" element={<GetApp />} />
          <Route path="/suppliers" element={<Suppliers />} />
          <Route path="/more" element={<MorePage />} />
          <Route path="/projects/:id" element={<Estimate />} />
          <Route path="/projects/:id/quote" element={<Quote />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/import" element={<Import />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/refunds" element={<Refunds />} />
          <Route path="/signin" element={<SignIn startMode="signin" />} />
          <Route path="/signup" element={<SignIn startMode="signup" />} />
          <Route path="/account/*" element={<AccountSettings />} />
          <Route path="*" element={
            <section className="panel">
              <h1>Page not found</h1>
              <Link className="button" to="/">Back to overview</Link>
            </section>
          } />
        </Routes>
      </main>
      <CookieBanner />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter basename={import.meta.env.BASE_URL}><App /></BrowserRouter></StrictMode>,
);

if (import.meta.env.PROD) registerSW();


