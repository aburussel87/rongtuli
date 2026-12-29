'use client';
import Link from 'next/link';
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

export function SaleOptions({ upload }: { upload: UploadState }) {
  const { form, set, digital } = upload;
  // Work made by hand is sold as the original only, so prints are for digital work.
  // Choices from before the two were kept apart can still be changed or switched off.
  const [sellsOriginal, sellsDigital, sellsPrints] = [!digital || form.original.on, digital || form.digital.on, digital || form.prints.on];
  return (
    <>
      <div className="flex items-baseline justify-between gap-3 pt-2">
        <h2 className="text-sm font-bold">Offer for sale</h2>
        <Link href={`/learn/${digital ? 'ownership' : 'delivery'}`} target="_blank" className="link text-sm">
          {digital ? 'How a sale works' : 'How delivery works'}
        </Link>
      </div>
      {sellsDigital && (
        <SaleRow title="The digital artwork, 1 of 1" on={form.digital.on} onToggle={(v) => set('digital', { ...form.digital, on: v })}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Price (৳)">
              <input className="field" inputMode="decimal" value={form.digital.price} onChange={(e) => set('digital', { ...form.digital, price: e.target.value })} placeholder="2500" />
            </Field>
            <label className="flex items-center gap-3 self-end pb-3 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.digital.commercial} onChange={(e) => set('digital', { ...form.digital, commercial: e.target.checked })} />
              Include a commercial licence
            </label>
          </div>
          <p className="mt-3 text-xs text-muted">One buyer becomes its new owner: once they paid, you transfer the original and they get a new key.</p>
        </SaleRow>
      )}
      {sellsOriginal && (
        <SaleRow title="Original, 1 of 1" on={form.original.on} onToggle={(v) => set('original', { ...form.original, on: v })}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Price (৳)">
              <input className="field" inputMode="decimal" value={form.original.price} onChange={(e) => set('original', { ...form.original, price: e.target.value })} placeholder="3400" />
            </Field>
            <Field label="Shipping (৳)">
              <input className="field" inputMode="decimal" value={form.original.shipping} onChange={(e) => set('original', { ...form.original, shipping: e.target.value })} placeholder="120" />
            </Field>
            <Field label="Returns (days)" hint="Blank = no change-of-mind returns">
              <input className="field" inputMode="numeric" value={form.original.returnDays} onChange={(e) => set('original', { ...form.original, returnDays: e.target.value })} placeholder="14" />
            </Field>
          </div>
        </SaleRow>
      )}
      {sellsPrints && (
        <SaleRow title={digital ? 'Prints, delivered' : 'Prints'} on={form.prints.on} onToggle={(v) => set('prints', { ...form.prints, on: v })}>
          <PrintRows form={form} set={set} more={digital} />
        </SaleRow>
      )}
    </>
  );
}
