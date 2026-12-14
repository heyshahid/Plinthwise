/**
 * The quotation document, drawn from a self-contained snapshot. The same snapshot is what a share
 * link publishes, so the client sees exactly what the builder saw (money is already formatted).
 */
export type QuoteTemplate = 'classic' | 'bold' | 'minimal';
export type QuoteSnapshot = {
  v: 1;
  business: { name: string; contact: string; template: QuoteTemplate; logo?: string; signature?: string; signName?: string };
  number: string;
  date: string;
  validUntil: string;
  client: { name: string; contact: string };
  projectName: string;
  currency: string;
  lines: { label: string; details: string; qty: string; rate: string; amount: string }[];
  subtotal: string;
  tax?: { label: string; amount: string };
  total: string;
  terms: string;
};

export function QuoteDoc({ doc, accepted, watermark }: { doc: QuoteSnapshot; accepted?: { name: string; at: string }; watermark?: boolean }) {
  const b = doc.business;
  return <article className={`quote-doc tpl-${b.template}${watermark ? ' has-watermark' : ''}`} aria-label="Quotation" data-watermark={watermark ? 'Made with Plinthwise Free' : undefined}>
    <header className="quote-head">
      <div className="quote-from">
        {b.logo && <img className="quote-logo" src={b.logo} alt="" />}
        <h2>{b.name || 'Your business name'}</h2>
        {b.contact && <p>{b.contact}</p>}
      </div>
      <div className="quote-ref">
        <strong>QUOTATION</strong>
        <span>{doc.number}</span>
        <span>Date: {doc.date}</span>
        <span>Valid until: {doc.validUntil}</span>
      </div>
    </header>
    <div className="quote-to">
      <span>Prepared for</span>
      <strong>{doc.client.name || 'Client name'}</strong>
      {doc.client.contact && <p>{doc.client.contact}</p>}
      <p>Project: {doc.projectName}</p>
    </div>
    {doc.lines.length === 0 ? <p>No work in this estimate yet.</p> : <table className="quote-table">
      <thead><tr><th scope="col">#</th><th scope="col">Work</th><th scope="col" className="num">Quantity</th><th scope="col" className="num">Rate</th><th scope="col" className="num">Amount</th></tr></thead>
      <tbody>{doc.lines.map((line, i) => <tr key={i}>
        <td>{i + 1}</td>
        <td><strong>{line.label}</strong>{line.details && <small>{line.details}</small>}</td>
        <td className="num">{line.qty}</td>
        <td className="num">{line.rate}</td>
        <td className="num">{line.amount}</td>
      </tr>)}</tbody>
    </table>}
    <dl className="estimate-totals quote-totals">
      <div><dt>Subtotal</dt><dd>{doc.subtotal}</dd></div>
      {doc.tax && <div><dt>{doc.tax.label}</dt><dd>{doc.tax.amount}</dd></div>}
      <div className="grand"><dt>Total</dt><dd>{doc.total}</dd></div>
    </dl>
    {doc.terms && <div className="quote-notes"><strong>Notes and terms</strong><p>{doc.terms}</p></div>}
    <div className="quote-sign">
      <div>
        {b.signature ? <img src={b.signature} alt="" /> : <span className="sign-space" />}
        <span className="sign-line">{b.signName || b.name || 'Authorised signature'}</span>
        <small>For {b.name || 'the contractor'}</small>
      </div>
      <div>
        {accepted ? <span className="sign-space accepted-stamp">Accepted online</span> : <span className="sign-space" />}
        <span className="sign-line">{accepted ? accepted.name : 'Accepted by client'}</span>
        <small>{accepted ? accepted.at : 'Name, signature and date'}</small>
      </div>
    </div>
    <footer className="quote-foot">Quantities worked out with Plinthwise. Prices in {doc.currency}.</footer>
  </article>;
}
