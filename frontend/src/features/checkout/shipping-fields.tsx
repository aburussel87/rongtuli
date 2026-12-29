'use client';
import { Field } from '@/components/ui';
import type { ShippingAddress } from './types';

const COUNTRIES = ['United States', 'United Kingdom', 'Canada', 'Australia', 'Germany', 'France', 'Netherlands', 'Spain', 'Italy', 'Ireland', 'Nigeria', 'India', 'Bangladesh', 'Japan', 'South Korea', 'Mexico', 'Brazil', 'Other'];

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
      <Field label="Street address" htmlFor="street">
        <input id="street" required maxLength={200} className="field" autoComplete="street-address" value={ship.street} onChange={(e) => setShip({ ...ship, street: e.target.value })} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="City" htmlFor="city">
          <input id="city" required maxLength={100} className="field" autoComplete="address-level2" value={ship.city} onChange={(e) => setShip({ ...ship, city: e.target.value })} />
        </Field>
        <Field label="Postcode" htmlFor="postcode">
          <input id="postcode" required maxLength={20} className="field" autoComplete="postal-code" value={ship.postcode} onChange={(e) => setShip({ ...ship, postcode: e.target.value })} />
        </Field>
        <Field label="Country" htmlFor="country">
          <select id="country" className="field" autoComplete="country-name" value={ship.country} onChange={(e) => setShip({ ...ship, country: e.target.value })}>
            {COUNTRIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
    </>
  );
}
