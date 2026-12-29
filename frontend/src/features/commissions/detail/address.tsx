import type { CommissionDetail } from '@/lib/types';

export const Address = ({ to }: { to: NonNullable<CommissionDetail['shipTo']> }) => (
  <address className="mt-1 break-words not-italic">
    <b>{to.name}</b>
    <br />
    {to.street}
    <br />
    {to.city} {to.postcode}
    <br />
    {to.country}
  </address>
);
