import { useState } from 'react';
import { supabase } from './sync';

export function Feedback() {
  const [kind, setKind] = useState<'idea' | 'problem' | 'other'>('idea');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || message.trim().length < 3) return;
    if (!navigator.onLine) { setState('error'); return; }
    setState('sending');
    const { error } = await supabase.from('feedback').insert({
      kind, message: message.trim(), email: email.trim() || null,
      page: document.referrer ? new URL(document.referrer).pathname.slice(0, 200) : null, app_version: '3.0.0-alpha',
    });
    if (error) { setState('error'); return; }
    setState('sent'); setMessage(''); setEmail('');
  }

  return <section className="panel feedback-page" aria-labelledby="feedback-title">
    <h1 id="feedback-title">Suggestion box</h1>
    <p>Tell us what to add, what is missing, or what went wrong. Every message is read.</p>
    {!supabase ? <p>The suggestion box is not set up in this copy of the app.</p> : state === 'sent' ? <div className="feedback-done" role="status">
      <h2>Thank you</h2>
      <p>Your message has been sent.</p>
      <button className="button" type="button" onClick={() => setState('idle')}>Send another</button>
    </div> : <form className="feedback-form" onSubmit={send}>
      <fieldset className="feedback-kinds"><legend>What is it about?</legend>
        {([['idea', 'An idea'], ['problem', 'Something went wrong'], ['other', 'Something else']] as const).map(([value, label]) =>
          <label key={value}><input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} />{label}</label>)}
      </fieldset>
      <div className="field"><label htmlFor="fb-message">Your message</label><textarea id="fb-message" rows={6} minLength={3} maxLength={2000} required value={message} onChange={e => setMessage(e.target.value)} placeholder={kind === 'problem' ? 'What were you doing, and what happened?' : 'e.g. Please add roof sheets'} /><small>{message.length}/2000</small></div>
      <div className="field"><label htmlFor="fb-email">Email <span className="optional">(optional, if you want a reply)</span></label><input id="fb-email" type="email" autoComplete="email" maxLength={200} value={email} onChange={e => setEmail(e.target.value)} /></div>
      <button className="button primary" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send'}</button>
      {state === 'error' && <p className="error" role="alert">Could not send. Check your internet connection and try again.</p>}
    </form>}
  </section>;
}
