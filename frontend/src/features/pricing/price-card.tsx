import type { ReactNode } from 'react';
import { Check } from '@/components/icons';

/** One thing you can pay for: its name, its price and what you get. */
export function PriceCard({ name, price, note, includes, strong, action }: {
  name: string;
  price: ReactNode;
  note?: ReactNode;
  includes: string[];
  strong?: boolean;
  action?: ReactNode;
}) {
  return (
    <section className={`card flex flex-col p-5 sm:p-6 ${strong ? 'ring-2 ring-primary' : ''}`}>
      <h2 className="font-bold">{name}</h2>
      <p className="mt-1 text-3xl font-extrabold tracking-tight">{price}</p>
      {note && <p className="mt-2 text-sm text-ink-2">{note}</p>}
      <ul className="mb-6 mt-5 space-y-2 text-sm">
        {includes.map((t) => (
          <li key={t} className="flex gap-2">
            <Check size={16} className="mt-0.5 shrink-0 text-good" /> {t}
          </li>
        ))}
      </ul>
      {action && <div className="mt-auto">{action}</div>}
    </section>
  );
}
