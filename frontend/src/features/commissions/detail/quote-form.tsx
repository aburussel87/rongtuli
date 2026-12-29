'use client';
import { useState } from 'react';
import { DueFields, USUAL_DELIVERY_DAYS } from '@/features/posting/due-fields';
import { FormBar } from '@/features/posting/form-bar';
import { OffPlatformWarning } from '@/features/protect/off-platform-warning';
import { Busy, Field } from '@/components/ui';
import { toPaisa } from '@/lib/format';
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
    delivery: c.quoteCents ? String(c.deliveryDays) : USUAL_DELIVERY_DAYS,
    note: c.quoteNote ?? '',
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        act.mutate({ path: 'quote', body: { quoteCents: toPaisa(quote.price), dueDate: quote.due, deliveryDays: c.form === 'HARD_COPY' ? Number(quote.delivery) : undefined, note: quote.note || undefined } });
      }}
    >
      {c.form && <FormBar form={c.form} toMake />}
      <Field label={c.form === 'HARD_COPY' ? 'Price with delivery (৳)' : 'Price (৳)'} htmlFor="quote-price">
        <input id="quote-price" className="field" inputMode="decimal" required value={quote.price} onChange={(e) => setQuote({ ...quote, price: e.target.value })} />
      </Field>
      <DueFields id="quote" form={c.form} due={quote.due} delivery={quote.delivery} onChange={(v) => setQuote({ ...quote, ...v })} />
      <Field label="Note to the buyer (optional)" htmlFor="quote-note">
        <textarea id="quote-note" className="field" rows={3} maxLength={1000} value={quote.note} onChange={(e) => setQuote({ ...quote, note: e.target.value })} placeholder="What's included, sizes, file formats…" />
        <OffPlatformWarning text={quote.note} className="mt-2" />
      </Field>
      <p className="hint">The buyer pays the full price when they accept. Tulio holds it and releases it to you once {c.form === 'HARD_COPY' ? 'it has arrived and they confirm it' : c.form === 'DIGITAL' ? 'they own the original and confirm it' : 'they confirm the finished piece'}. The time starts when they pay. {pricing && feeSentence(pricing)}</p>
      <button className="btn btn-primary w-full" disabled={act.isPending}>
        <Busy on={act.isPending}>
          Send quote
        </Busy>
      </button>
    </form>
  );
}
