import Link from 'next/link';
import { Facts, PersonLink } from '@/components/admin';
import { can, useStaff } from '@/lib/auth';
import { date, humanize, money } from '@/lib/format';
import type { StaffCase } from './case-types';

/** The order or commission a case is about. */
export function CaseAbout({ c }: { c: StaffCase }) {
  const { me } = useStaff();
  const { order: o, commission: k } = c;
  return (
    <section className="card space-y-4 p-5 text-sm">
      <h2 className="font-bold">{o ? `Order #${o.number}` : k ? k.title : 'Deleted'}</h2>
      <Facts
        rows={[
          ['Buyer', <PersonLink key="b" person={(o ?? k)?.buyer ?? null} />],
          ['Artist', <PersonLink key="a" person={o?.seller ?? k?.artist ?? null} />],
          ['Paid', money(c.paidCents)],
          ...(o?.items.map((i): [string, string] => [i.quantity > 1 ? `${i.listingName} × ${i.quantity}` : i.listingName, i.artworkTitle]) ?? []),
          ['Order', o && humanize(o.status)],
          ['Tracking', o?.trackingNumber && `${o.carrier} ${o.trackingNumber}`],
          ['Delivered', o?.deliveredAt && date(o.deliveredAt)],
          ['Paid on', k?.paidAt && date(k.paidAt)],
          ['Due', k?.dueDate && date(k.dueDate)],
          ['Final piece sent', k?.previewDeliveredAt && date(k.previewDeliveredAt)],
        ]}
      />
      {k && (
        <div className="border-t border-line pt-3">
          <h3 className="mb-1 font-bold">What was agreed</h3>
          <p className="whitespace-pre-wrap break-words text-ink-2">{k.brief}</p>
          {k.quoteNote && <p className="mt-2 whitespace-pre-wrap break-words text-ink-2">Artist: {k.quoteNote}</p>}
        </div>
      )}
      {o && can(me, 'orders') && (
        <Link href={`/orders/${o.id}`} className="link inline-block">
          Full order →
        </Link>
      )}
    </section>
  );
}
