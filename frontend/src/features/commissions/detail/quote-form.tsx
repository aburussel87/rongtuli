'use client';
import { useState } from 'react';
import { Busy, Field } from '@/components/ui';
import { dollarsToCents } from '@/lib/format';
import type { CommissionDetail } from '@/lib/types';
import { feeSentence } from '@/lib/pricing';
import { usePricing } from '@/lib/use-pricing';
import type { CommissionState } from './use-commission';

/** Mounted each time the dialog opens, so it always starts from the current quote. */
export function QuoteForm({ c, act }: { c: CommissionDetail; act: CommissionState['act'] }) {
  const pricing = usePricing();
  const [quote, setQuote] = useState({
    price: String((c.quoteCents ?? c.startingPriceCents) / 100),
    due: c.dueDate?.slice(0, 10) ?? '',
    note: c.quoteNote ?? '',
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        act.mutate({ path: 'quote', body: { quoteCents: dollarsToCents(quote.price), dueDate: quote.due, note: quote.note || undefined } });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Price (USD)">
          <input className="field" inputMode="decimal" required value={quote.price} onChange={(e) => setQuote({ ...quote, price: e.target.value })} />
        </Field>
        <Field label="Delivery date">
          <input className="field" type="date" required min={new Date().toISOString().slice(0, 10)} value={quote.due} onChange={(e) => setQuote({ ...quote, due: e.target.value })} />
        </Field>
      </div>
      <Field label="Note to the buyer (optional)">
        <textarea className="field" rows={3} maxLength={1000} value={quote.note} onChange={(e) => setQuote({ ...quote, note: e.target.value })} placeholder="What's included, sizes, file formats…" />
      </Field>
      <p className="hint">The buyer pays the full price when they accept. Tulio holds it and releases it to you once they confirm the finished piece. {pricing && feeSentence(pricing)}</p>
      <button className="btn btn-primary w-full" disabled={act.isPending}>
        <Busy on={act.isPending}>
          Send quote
        </Busy>
      </button>
    </form>
  );
}
