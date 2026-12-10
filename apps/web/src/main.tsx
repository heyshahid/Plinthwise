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
import { BadgeDollarSign, FileText, FolderOpen, Globe2, LayoutGrid, LibraryBig, MessageSquarePlus, Moon, Sun, WifiOff } from 'lucide-react';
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
  const extraTitles: Record<string, string> = { '/terms': 'Terms', '/privacy': 'Privacy', '/refunds': 'Refunds', '/signin': 'Sign in', '/signup': 'Create account', '/account': 'Account', '/takeoff': 'Drawing Takeoff', '/tools': 'Field Tools & Manual' };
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

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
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
          <AccountButton />
        </div>
      </header>
      <nav className="navigation" aria-label="Workspace">
        {sections.map(({ path, title, icon: Icon }) => (
          <NavLink key={path} to={path} end>
            <Icon size={20} aria-hidden="true" /><span>{title}</span>
          </NavLink>
        ))}
      </nav>
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route index element={<Overview />} />
          {sections.slice(1).map((section) => (
            <Route key={section.path} path={section.path} element={section.path === '/settings' ? <RegionSetup /> : section.path === '/projects' ? <Projects /> : section.path === '/catalogue' ? <Catalogue /> : section.path === '/quotes' ? <QuotesHub /> : section.path === '/pricing' ? <Pricing /> : <SectionPage section={section} />} />
          ))}
          <Route path="/takeoff" element={<Takeoff />} />
          <Route path="/tools" element={<ToolsManual />} />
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


