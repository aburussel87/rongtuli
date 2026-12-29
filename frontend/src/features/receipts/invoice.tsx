'use client';
import { PT_Serif } from 'next/font/google';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SUPPORT_EMAIL } from '@/lib/seo';
import './receipts.css';
import type { Receipt } from './types';

const serif = PT_Serif({ subsets: ['latin', 'latin-ext'], weight: ['400', '700'], display: 'swap', preload: false });
const FAMILY = `${serif.style.fontFamily}, var(--font-tiro-bangla), 'Times New Roman', serif`;
const day = (at: string) => at.replace(/, Bangladesh time$/, '');

/** Nothing on the screen uses these fonts, so they are fetched first. */
export async function printInvoice() {
  await Promise.race([
    Promise.all(['400', '700'].map((w) => document.fonts.load(`${w} 12px ${FAMILY.replace('var(--font-tiro-bangla), ', '')}`))),
    new Promise((done) => setTimeout(done, 2000)),
  ]).catch(() => {});
  window.print();
}

/**
 * Only on paper, instead of the whole website: a plain invoice in black and white. The app prints the same page
 * from backend/src/receipts/receipt-pdf.ts.
 */
export function Invoice({ r }: { r: Receipt }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  // An API from before this page doesn't send it.
  if (!ready || !r.printed) return null;
  const { title, people, lines } = r.printed;
  const priced = lines.some((l) => l.amount);
  return createPortal(
    // The rows above and below come back on every page, as its margins.
    <table className="invoice" style={{ fontFamily: FAMILY }} aria-hidden>
      <thead>
        <tr>
          <td className="edge" />
        </tr>
      </thead>
      <tfoot>
        <tr>
          <td className="edge" />
        </tr>
      </tfoot>
      <tbody>
        <tr>
          <td className="page">
            <div className="sheet">
              <header>
                <div>
                  <p className="name">TULIO</p>
                  <p className="small">A marketplace for independent artists</p>
                </div>
                <div>
                  <h1>{title}</h1>
                  <p style={{ textAlign: 'right' }}>{r.number}</p>
                </div>
              </header>
              {r.test && <p className="test">Test mode: no real money was moved.</p>}
              <div className="about">
                {[...people, { role: 'Date', lines: [day(r.at), 'Bangladesh time'] }].map((p) => (
                  <div key={p.role}>
                    <p className="caps">{p.role}</p>
                    {p.lines.map((l, i) => (
                      <p key={i} className={i ? 'small' : 'font-bold'}>
                        {l}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
              <table className="items">
                <thead>
                  <tr className="caps">
                    <th>Description</th>
                    {priced && (
                      <>
                        <th className="n q">Qty</th>
                        <th className="n">Unit price</th>
                        <th className="n">Amount</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={i}>
                      <td>
                        <b>{l.text}</b>
                        {l.note && <p className="small">{l.note}</p>}
                      </td>
                      {priced && (
                        <>
                          <td className="n q">{l.quantity}</td>
                          <td className="n">{l.unit}</td>
                          <td className="n">{l.amount}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {r.totals.length > 0 && (
                <div className="totals">
                  {r.totals.map((t) => (
                    <div key={t.label} className={t.strong ? 'strong' : undefined}>
                      <span>{t.label}</span>
                      <span>{t.amount}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="notes">
                <p>
                  <b>{r.status}</b>
                </p>
                <dl>
                  {r.facts.map((f) => (
                    <div key={f.label}>
                      <dt className="caps">{f.label}</dt>
                      <dd className="small">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <footer>
                <p>Tulio · tulio.bd · {SUPPORT_EMAIL}</p>
                <p>Issued electronically on {day(r.madeAt)}. Valid without a signature.</p>
              </footer>
            </div>
          </td>
        </tr>
      </tbody>
    </table>,
    document.body,
  );
}
