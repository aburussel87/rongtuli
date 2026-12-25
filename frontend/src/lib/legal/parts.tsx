import type { ReactNode } from 'react';
import type { Pricing } from '@/lib/pricing';

/** A policy page. Pages about money are written from the current prices, so they can't disagree with checkout. */
export interface Policy {
  title: string;
  summary: string;
  body: ReactNode | ((p: Pricing) => ReactNode);
}

export const TBC = ({ children }: { children: ReactNode }) => (
  <mark className="rounded bg-warn-soft px-1 text-warn" title="To be confirmed before launch">
    {children}
  </mark>
);

export const Table = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <div className="stack-wrap my-4">
    <table className="tbl stack">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j} className={j === 0 ? 'main' : 'wide'} data-label={j === 0 ? undefined : head[j]}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
