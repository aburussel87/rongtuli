'use client';
import { useState } from 'react';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { AddressFields } from '@/features/checkout/shipping-fields';
import { ProtectNote } from '@/features/protect/protect-note';
import { money } from '@/lib/format';
import type { CommissionDetail } from '@/lib/types';
import type { CommissionState } from './use-commission';

/** Paying for a hard copy: where should it go? */
export function PayDialog({ c, commission: { act, setModal } }: { c: CommissionDetail; commission: CommissionState }) {
  const [ship, setShip] = useState({ name: c.buyer?.displayName ?? '', street: '', city: '', postcode: '', country: 'Bangladesh' });
  return (
    <Modal open onClose={() => setModal(null)} title="Where should it go?">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate({ path: 'accept', body: { shipping: ship } });
        }}
      >
        <AddressFields ship={ship} setShip={setShip} />
        <ProtectNote>We hold your payment until it has arrived and you confirm it. Only the artist sees your address.</ProtectNote>
        <ErrorBox error={act.error} />
        <button className="btn btn-primary w-full" disabled={act.isPending}>
          <Busy on={act.isPending}>Accept and pay {money(c.owedCents + (c.buyerFeeCents ?? 0))}</Busy>
        </button>
      </form>
    </Modal>
  );
}
