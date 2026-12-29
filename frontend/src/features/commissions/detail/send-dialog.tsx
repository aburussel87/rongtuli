'use client';
import { useState } from 'react';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';
import type { CommissionDetail } from '@/lib/types';
import { ImageField } from './image-field';
import { Address } from './address';
import type { CommissionState } from './use-commission';

/** The artist posted a finished hard copy. */
export function SendDialog({ c, commission: { act, setModal } }: { c: CommissionDetail; commission: CommissionState }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [ship, setShip] = useState({ carrier: '', trackingNumber: '' });
  return (
    <Modal open onClose={() => setModal(null)} title="Is it finished and sent?">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (photo) act.mutate({ path: 'preview', file: photo, fields: ship, done: 'The buyer knows it is on its way.' });
        }}
      >
        <p className="text-sm text-ink-2">Add a photo of the finished piece, so the buyer sees what is coming. It also helps you if there is ever a case.</p>
        <ImageField label="Photo of the finished piece" file={photo} onPick={setPhoto} disabled={act.isPending} />
        {c.shipTo && (
          <div className="rounded-2xl bg-surface-2 p-4 text-sm">
            <p className="text-xs text-muted">Send it to</p>
            <Address to={c.shipTo} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Sent with" htmlFor="carrier">
            <input id="carrier" className="field" required maxLength={60} value={ship.carrier} onChange={(e) => setShip({ ...ship, carrier: e.target.value })} placeholder="Sundarban, DHL…" />
          </Field>
          <Field label="Tracking number" htmlFor="tracking">
            <input id="tracking" className="field" maxLength={100} value={ship.trackingNumber} onChange={(e) => setShip({ ...ship, trackingNumber: e.target.value })} placeholder="If there is one" />
          </Field>
        </div>
        <ErrorBox error={act.error} />
        <button className="btn btn-primary w-full" disabled={!photo || act.isPending}>
          <Busy on={act.isPending}>I sent it</Busy>
        </button>
      </form>
    </Modal>
  );
}
