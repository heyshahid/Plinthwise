import { useEffect, useState } from 'react';
import { Apple, Check, Laptop, Monitor, Smartphone } from 'lucide-react';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

function device(): 'ios' | 'android' | 'mac' | 'windows' | 'other' {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Mac/.test(ua)) return 'mac';
  if (/Windows/.test(ua)) return 'windows';
  return 'other';
}

const STEPS: { id: ReturnType<typeof device>; title: string; icon: typeof Apple; steps: string[] }[] = [
  { id: 'android', title: 'Android phone or tablet', icon: Smartphone, steps: ['Open this page in Chrome.', 'Tap Install app below, or the ⋮ menu → Install app.', 'Plinthwise appears on your home screen.'] },
  { id: 'ios', title: 'iPhone or iPad', icon: Apple, steps: ['Open this page in Safari.', 'Tap the Share button (square with an arrow).', 'Choose Add to Home Screen, then Add.'] },
  { id: 'windows', title: 'Windows computer', icon: Monitor, steps: ['Open this page in Chrome or Edge.', 'Click Install app below, or the install icon in the address bar.', 'Plinthwise opens in its own window and in the Start menu.'] },
  { id: 'mac', title: 'Mac', icon: Laptop, steps: ['In Chrome or Edge: click Install app below.', 'In Safari: File → Add to Dock.', 'Plinthwise opens from the Dock like any app.'] },
];

/** Install Plinthwise on any phone or computer straight from the browser. */
export function GetApp() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(() => matchMedia('(display-mode: standalone)').matches);
  const here = device();

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') setInstalled(true);
    setPrompt(null);
  }

  const ordered = [...STEPS].sort((a, b) => (a.id === here ? -1 : b.id === here ? 1 : 0));

  return <div className="calc-page">
    <section className="app-hero">
      <div>
        <h1>Plinthwise on every device</h1>
        <p>Install it once and open it like any app: its own window, its own icon, and it works without internet on site. Your projects follow you when you sign in.</p>
        {installed ? <p className="app-installed"><Check size={18} aria-hidden="true" /> Installed on this device</p>
          : prompt ? <button className="button primary" type="button" onClick={() => { void install(); }}>Install app</button>
          : <p className="app-note">Follow the steps for your device below.</p>}
      </div>
      <ul className="app-points">
        <li><strong>Works offline</strong><span>Measure and price on site with no signal.</span></li>
        <li><strong>Always up to date</strong><span>New features arrive by themselves.</span></li>
        <li><strong>Nothing to download</strong><span>Small, safe, installs in seconds.</span></li>
      </ul>
    </section>
    <div className="app-grid">
      {ordered.map(s => { const Icon = s.icon; return <section key={s.id} className={s.id === here ? 'calc-card app-card here' : 'calc-card app-card'} aria-labelledby={`app-${s.id}`}>
        <div className="app-card-head"><span className="tile"><Icon size={20} aria-hidden="true" /></span><h2 id={`app-${s.id}`}>{s.title}</h2>{s.id === here && <span className="tag ok">This device</span>}</div>
        <ol>{s.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
      </section>; })}
    </div>
  </div>;
}
