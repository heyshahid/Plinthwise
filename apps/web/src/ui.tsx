import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/** One look for "nothing here yet": what this place is for, and the next step. */
export function EmptyState({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: ReactNode }) {
  return <div className="empty-state-box">
    <span className="empty-icon"><Icon size={22} aria-hidden="true" /></span>
    <h2>{title}</h2>
    <p>{text}</p>
    {children && <div className="empty-actions">{children}</div>}
  </div>;
}

/** One look for "still loading": grey bars instead of a bare line of text. */
export function Loading({ label = 'Loading…', rows = 3 }: { label?: string; rows?: number }) {
  return <section className="panel loading-box" aria-busy="true">
    <span className="sr-only" role="status">{label}</span>
    <span className="skeleton title" />
    {Array.from({ length: rows }, (_, i) => <span key={i} className="skeleton line" style={{ width: `${92 - i * 14}%` }} />)}
  </section>;
}
