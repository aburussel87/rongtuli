'use client';
import { Field } from '@/components/ui';
import { AddressButton } from '@/features/address/address-button';
import type { ShippingAddress } from './types';

type Props = { ship: ShippingAddress; setShip: (ship: ShippingAddress) => void };

export const ShippingFields = (props: Props) => (
  <section className="card space-y-4 p-5">
    <h2 className="h2">Shipping address</h2>
    <AddressFields {...props} />
  </section>
);

export function AddressFields({ ship, setShip }: Props) {
  return (
    <>
      <Field label="Full name" htmlFor="name">
        <input id="name" required maxLength={100} className="field" autoComplete="name" value={ship.name} onChange={(e) => setShip({ ...ship, name: e.target.value })} />
      </Field>
      <Field label="Address" htmlFor="address">
        <AddressButton id="address" title="Delivery address" note="Only the seller and the carrier of this order see it." empty="Add your address" place={ship.place} onSave={(place) => setShip({ ...ship, place })} />
      </Field>
    </>
  );
}
