'use client';
import { Plus, Trash } from '@/components/icons';
import { emptyPrint, type PrintRow } from './form-state';
import type { UploadState } from './use-upload-form';

/** One row per print size, up to four. `more`: sizes can be added. */
export function PrintRows({ form, set, more }: Pick<UploadState, 'form' | 'set'> & { more: boolean }) {
  return (
    <div className="space-y-3">
      {form.prints.rows.map((r, i) => {
        const upd = (patch: Partial<PrintRow>) =>
          set('prints', { ...form.prints, rows: form.prints.rows.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
        return (
          <div key={i} className="grid grid-cols-2 gap-3 rounded-2xl bg-surface p-3 sm:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
            <div className="col-span-2 min-w-0 sm:col-span-1">
              <label className="label">Size / paper</label>
              <input className="field" value={r.name} onChange={(e) => upd({ name: e.target.value })} />
            </div>
            <div className="min-w-0">
              <label className="label">Price</label>
              <input className="field" inputMode="decimal" value={r.price} onChange={(e) => upd({ price: e.target.value })} placeholder="45" />
            </div>
            <div className="min-w-0">
              <label className="label">Shipping</label>
              <input className="field" inputMode="decimal" value={r.shipping} onChange={(e) => upd({ shipping: e.target.value })} placeholder="9" />
            </div>
            <div className="min-w-0">
              <label className="label">Edition</label>
              <input className="field" inputMode="numeric" value={r.edition} onChange={(e) => upd({ edition: e.target.value })} placeholder="50" />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                className="btn btn-ghost btn-sm text-bad"
                disabled={form.prints.rows.length === 1}
                onClick={() => set('prints', { ...form.prints, rows: form.prints.rows.filter((_, j) => j !== i) })}
                aria-label="Remove print size"
              >
                <Trash size={16} />
              </button>
            </div>
          </div>
        );
      })}
      {more && form.prints.rows.length < 4 && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => set('prints', { ...form.prints, rows: [...form.prints.rows, { ...emptyPrint(), name: 'Giclée print, A2' }] })}>
          <Plus size={16} /> Add a size
        </button>
      )}
    </div>
  );
}
