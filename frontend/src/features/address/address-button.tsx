'use client';
import { useState } from 'react';
import { MapPin } from '@/components/icons';
import { AddressDialog, type AddressDialogProps } from './address-dialog';
import { linesOf } from './types';

type Props = Omit<AddressDialogProps, 'onClose'> & {
  id?: string;
  empty: string;
  /** From before addresses were chosen in steps. */
  oldText?: string;
};

/** Shows the address, and opens the dialog to choose it. */
export function AddressButton({ id, empty, oldText, ...dialog }: Props) {
  const [open, setOpen] = useState(false);
  const lines = dialog.place ? linesOf(dialog.place) : oldText ? [oldText] : [];
  return (
    <>
      <button id={id} type="button" className="field flex h-auto min-h-11 items-center gap-3 py-2.5 text-left" onClick={() => setOpen(true)}>
        <MapPin size={18} className="shrink-0 text-primary" />
        <span className="min-w-0 flex-1 break-words">
          {lines.length ? lines.map((l, i) => <span key={i} className={`block ${i ? 'text-xs text-muted' : ''}`}>{l}</span>) : <span className="text-muted">{empty}</span>}
        </span>
        {lines.length > 0 && <span className="shrink-0 text-xs font-semibold text-primary">Change</span>}
      </button>
      {open && <AddressDialog {...dialog} onClose={() => setOpen(false)} />}
    </>
  );
}
