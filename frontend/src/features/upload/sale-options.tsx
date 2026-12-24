'use client';
import type { ReactNode } from 'react';
import { Field } from '@/components/ui';
import { PrintRows } from './print-rows';
import type { UploadState } from './use-upload-form';

function SaleRow({ on, onToggle, title, children }: { on: boolean; onToggle: (v: boolean) => void; title: string; children?: ReactNode }) {
  return (
    <div className={`rounded-2xl p-4 shadow-[var(--shadow-soft)] transition ${on ? 'bg-primary-soft/70' : 'bg-surface'}`}>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="h-4 w-4 accent-primary" checked={on} onChange={(e) => onToggle(e.target.checked)} />
        <span className="text-sm font-bold">{title}</span>
      </label>
      {on && <div className="mt-3">{children}</div>}
    </div>
  );
}

export function SaleOptions({ form, set, editId }: Pick<UploadState, 'form' | 'set' | 'editId'>) {
  return (
    <>
      <h2 className="pt-2 text-sm font-bold">Offer for sale</h2>
      <SaleRow title="Original, 1 of 1" on={form.original.on} onToggle={(v) => set('original', { ...form.original, on: v })}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Price (USD)">
            <input className="field" inputMode="decimal" value={form.original.price} onChange={(e) => set('original', { ...form.original, price: e.target.value })} placeholder="340" />
          </Field>
          <Field label="Shipping (USD)">
            <input className="field" inputMode="decimal" value={form.original.shipping} onChange={(e) => set('original', { ...form.original, shipping: e.target.value })} placeholder="38" />
          </Field>
          <Field label="Returns (days)" hint="Blank = no change-of-mind returns">
            <input className="field" inputMode="numeric" value={form.original.returnDays} onChange={(e) => set('original', { ...form.original, returnDays: e.target.value })} placeholder="14" />
          </Field>
        </div>
      </SaleRow>
      <SaleRow title="Prints" on={form.prints.on} onToggle={(v) => set('prints', { ...form.prints, on: v })}>
        <PrintRows form={form} set={set} />
      </SaleRow>
      <SaleRow title="Digital download" on={form.digital.on} onToggle={(v) => set('digital', { ...form.digital, on: v })}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Price (USD)">
            <input className="field" inputMode="decimal" value={form.digital.price} onChange={(e) => set('digital', { ...form.digital, price: e.target.value })} placeholder="12" />
          </Field>
          <label className="flex items-center gap-3 self-end pb-3 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.digital.commercial} onChange={(e) => set('digital', { ...form.digital, commercial: e.target.checked })} />
            Include a commercial licence
          </label>
        </div>
        {!editId && <p className="hint">Your first image is kept privately as the full-size file; buyers see a watermarked preview.</p>}
      </SaleRow>
    </>
  );
}
