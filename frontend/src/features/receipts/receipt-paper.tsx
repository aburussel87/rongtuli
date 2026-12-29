import { BrandMark, Wordmark } from '@/components/logo';
import type { Receipt } from './types';

const Rule = () => <hr className="my-3 border-t border-dashed border-[#c9c5d6]" />;

/** The slip of paper. Always black on white, also in dark mode. */
export function ReceiptPaper({ r }: { r: Receipt }) {
  return (
    <article className="receipt-paper" aria-label={`${r.title}, ${r.number}`}>
      <header className="text-center">
        <p className="flex items-center justify-center gap-2">
          <BrandMark size={26} /> <Wordmark />
        </p>
        <h1 className="mt-2 text-base font-extrabold">{r.title}</h1>
        <p className="text-sm">{r.number}</p>
        <p className="text-xs text-[#6b6780]">{r.at}</p>
      </header>
      {r.test && <p className="mt-3 rounded-lg bg-[#fff3d6] px-2 py-1 text-center text-xs text-[#7a5200]">Test mode: no real money was moved.</p>}
      <Rule />
      <dl className="space-y-1 text-sm">
        {r.people.map((p) => (
          <div key={p.role} className="flex justify-between gap-4">
            <dt className="shrink-0 text-[#6b6780]">{p.role}</dt>
            <dd className="min-w-0 break-words text-right font-semibold">{p.name}</dd>
          </div>
        ))}
      </dl>
      <Rule />
      <ul className="space-y-2 text-sm">
        {r.lines.map((l, i) => (
          <li key={i} className="flex justify-between gap-4">
            <span className="min-w-0">
              <b className="block break-words">{l.text}</b>
              {l.note && <span className="text-xs text-[#6b6780]">{l.note}</span>}
            </span>
            {l.amount && <span className="shrink-0 tabular-nums">{l.amount}</span>}
          </li>
        ))}
      </ul>
      {r.totals.length > 0 && (
        <>
          <Rule />
          <dl className="space-y-1 text-sm">
            {r.totals.map((t) => (
              <div key={t.label} className={`flex items-baseline justify-between gap-4 ${t.strong ? 'text-lg font-extrabold' : ''}`}>
                <dt>{t.label}</dt>
                <dd className="tabular-nums">{t.amount}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <Rule />
      <p className="text-center text-sm font-semibold">{r.status}</p>
      <dl className="mt-3 space-y-2 text-xs">
        {r.facts.map((f) => (
          <div key={f.label}>
            <dt className="text-[#6b6780]">{f.label}</dt>
            <dd className="break-all">{f.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-center text-[11px] leading-snug text-[#6b6780]">Made {r.madeAt}. Tulio doesn’t store receipts: each one is made new from the payment.</p>
    </article>
  );
}
