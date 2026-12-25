'use client';
import { useState } from 'react';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { PRICE_SECTIONS } from './fields';
import { PriceInput } from './price-input';
import type { AdminPricing } from './types';
import { usePriceForm } from './use-price-form';

export function PriceForm({ prices }: { prices: AdminPricing }) {
  const form = usePriceForm(prices);
  const [asking, setAsking] = useState(false);
  const n = form.changes.length;
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        form.save.reset();
        setAsking(true);
      }}
    >
      {PRICE_SECTIONS.map(({ title, note, fields }) => (
        <section key={title} className="card p-5 sm:p-6">
          <h2 className="h2">{title}</h2>
          <p className="mb-5 mt-1 max-w-2xl text-sm text-muted">{note}</p>
          <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
            {fields.map((field) => {
              const { text, changed, wrong } = form.of(field.key);
              return <PriceInput key={field.key} field={field} value={text} changed={changed} wrong={wrong} onChange={(v) => form.set(field.key, v)} />;
            })}
          </div>
        </section>
      ))}

      {/* Stays in sight while scrolling, only once there is something to save. */}
      {(n > 0 || form.wrong) && (
        <div className="sticky bottom-4 z-20 flex animate-[rise_0.25s_ease-out] flex-wrap items-center gap-2 rounded-2xl bg-surface p-3 pl-5 shadow-[var(--shadow-pop)] ring-1 ring-line">
          <p className="mr-auto text-sm font-semibold">{form.wrong ? 'Check the marked field' : `${n} ${n === 1 ? 'change' : 'changes'}`}</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={form.reset}>
            Undo
          </button>
          <button className="btn btn-primary btn-sm" disabled={form.wrong || !n}>
            Save prices
          </button>
        </div>
      )}

      <Modal open={asking && n > 0} onClose={() => setAsking(false)} title="Change these prices?">
        <p className="mb-3 text-sm text-muted">Everyone on Tulio sees them straight away.</p>
        <ul className="divide-y divide-line text-sm">
          {form.changes.map((c) => (
            <li key={c.key} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
              <span>{c.label}</span>
              <span className="font-semibold">
                <span className="font-normal text-muted">{c.from} →</span> {c.to}
              </span>
            </li>
          ))}
        </ul>
        <ErrorBox error={form.save.error} />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setAsking(false)}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={form.save.isPending} onClick={() => form.save.mutate(undefined, { onSuccess: () => setAsking(false) })}>
            <Busy on={form.save.isPending}>Save prices</Busy>
          </button>
        </div>
      </Modal>
    </form>
  );
}
