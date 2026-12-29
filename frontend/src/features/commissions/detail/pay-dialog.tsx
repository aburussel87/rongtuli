'use client';
import { useEffect, useState } from 'react';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { useMyPlaces } from '@/features/address/use-places';
import { AddressFields } from '@/features/checkout/shipping-fields';
import type { ShippingAddress } from '@/features/checkout/types';
import { ProtectNote } from '@/features/protect/protect-note';
import { money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { CommissionDetail } from '@/lib/types';
import type { CommissionState } from './use-commission';

/** Paying for a hard copy: where should it go? */
export function PayDialog({ c, commission: { act, setModal } }: { c: CommissionDetail; commission: CommissionState }) {
  const [ship, setShip] = useState<ShippingAddress>({ name: c.buyer?.displayName ?? '', place: null });
  const toast = useToast();
  // Starts with the address of the last order.
  const mine = useMyPlaces(true);
  useEffect(() => {
    if (mine.data?.to) setShip((s) => (s.place ? s : { name: mine.data.to!.name, place: mine.data.to!.place }));
  }, [mine.data]);
  return (
    <Modal open onClose={() => setModal(null)} title="Where should it go?">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ship.place) return toast('Add your delivery address', { tone: 'bad' });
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
