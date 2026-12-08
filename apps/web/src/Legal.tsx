import { Link } from 'react-router-dom';

/** Seller details shown on the legal pages. Paddle requires the seller's legal name here. */
const SELLER = 'Shahid Akram';
const BRAND = 'Plinthwise';
const EMAIL = 'shahid@zotirlabs.com';
const UPDATED = '8 December 2026';

const Mail = () => <a href={`mailto:${EMAIL}`}>{EMAIL}</a>;

function Page({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="panel legal-page" aria-labelledby="legal-title">
    <h1 id="legal-title">{title}</h1>
    <p className="legal-updated">Last updated {UPDATED}</p>
    {children}
    <nav className="legal-links" aria-label="Legal">
      <Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/refunds">Refunds</Link><Link to="/pricing">Pricing</Link>
    </nav>
  </section>;
}

export function Terms() {
  return <Page title="Terms and conditions">
    <p>These terms apply to {BRAND}, a construction estimating and quotation app, provided by {SELLER}, a sole trader (“we”, “us”). By using {BRAND} you agree to them.</p>
    <h2>The service</h2>
    <p>{BRAND} helps you measure work, price it with your own rates and send quotations. Quantities are calculated from what you enter. You are responsible for checking every estimate and quotation before you rely on it or send it to a client.</p>
    <h2>Accounts</h2>
    <p>You can use {BRAND} without an account; your data then stays on your device. If you sign in, your projects are also stored in our cloud database so you can use them on other devices. Keep your email account secure, because sign-in codes are sent to it.</p>
    <h2>Plans and payment</h2>
    <p>The Free plan costs nothing. The Pro plan is a subscription billed monthly or yearly at the prices on our <Link to="/pricing">pricing page</Link>.</p>
    <p>Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer service inquiries and handles returns.</p>
    <p>Subscriptions renew automatically until cancelled. You can cancel at any time; Pro stays active until the end of the period you have paid for.</p>
    <h2>Refunds</h2>
    <p>See our <Link to="/refunds">refund policy</Link>.</p>
    <h2>Acceptable use</h2>
    <p>Do not use {BRAND} to break the law, to send misleading quotations, or to try to access other people’s data.</p>
    <h2>Your content</h2>
    <p>Your projects, rates, logos and quotations belong to you. We only use them to run the service for you.</p>
    <h2>Liability</h2>
    <p>{BRAND} is provided “as is”. Estimates are a guide, not a guarantee of cost. To the extent the law allows, we are not liable for losses arising from decisions made using the app. Nothing in these terms limits rights you have under consumer law.</p>
    <h2>Changes</h2>
    <p>We may update these terms. We will show the new date at the top of this page.</p>
    <h2>Contact</h2>
    <p>{SELLER}, <Mail />.</p>
  </Page>;
}

export function Privacy() {
  return <Page title="Privacy notice">
    <p>This notice explains how {SELLER} (“we”), who provides {BRAND}, handles personal data.</p>
    <h2>What we collect</h2>
    <ul>
      <li><strong>Without an account:</strong> nothing leaves your device, except messages you choose to send through the suggestion box.</li>
      <li><strong>With an account:</strong> your email address and the projects, estimate lines, rates and quotation details you save.</li>
      <li><strong>Client links:</strong> when you share a quotation, a copy of it is stored so your client can open it, and the name your client types when accepting.</li>
      <li><strong>Payments:</strong> handled by Paddle.com as Merchant of Record. We receive your subscription status and a Paddle customer reference, never your card details.</li>
    </ul>
    <h2>Why</h2>
    <p>To provide the app, sync your data, send sign-in codes and acceptance emails, and manage your subscription.</p>
    <h2>Who processes it</h2>
    <p>Supabase (database and sign-in, servers in Frankfurt, Germany), Brevo (sending emails), Paddle (payments and tax), GitHub Pages (hosting the app). We do not sell personal data and we do not use advertising trackers.</p>
    <h2>How long</h2>
    <p>We keep your data while your account exists. Delete projects in the app at any time, or email us to delete your account and its data.</p>
    <h2>Your rights</h2>
    <p>You can ask for a copy of your data, its correction or deletion by emailing <Mail />.</p>
    <h2>Contact</h2>
    <p>{SELLER}, <Mail />.</p>
  </Page>;
}

export function Refunds() {
  return <Page title="Refund policy">
    <p>If you are not happy with {BRAND} Pro, you can get a full refund within 30 days of any payment, no questions asked.</p>
    <p>To ask for a refund, reply to your Paddle receipt email, use <a href="https://paddle.net" target="_blank" rel="noopener noreferrer">paddle.net</a>, or email us at <Mail />. Paddle.com, our Merchant of Record, processes the refund to your original payment method.</p>
    <p>After a refund your subscription is cancelled and your account returns to the Free plan. Your projects stay in your account.</p>
  </Page>;
}
