import Link from 'next/link';
import { Facts, PersonLink } from '@/components/admin';
import { can, useStaff } from '@/lib/auth';
import { date, humanize, money } from '@/lib/format';
import { formLabel } from '@/features/commissions/words';
import { TimeAsked } from './time-asked';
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
          ['Kind', k && formLabel(k.form)],
          ['Time to work until', k?.workDueDate && date(k.workDueDate)],
          ['Days for delivery', k?.deliveryDays ? String(k.deliveryDays) : null],
          [k?.form === 'DIGITAL' ? 'Finished by' : 'With the buyer by', k?.dueDate && date(k.dueDate)],
          ['Time ran out', k?.incompleteAt && date(k.incompleteAt)],
          ['Handed in', k?.handedInAt && date(k.handedInAt)],
          ['Tracking', k?.trackingNumber && `${k.carrier ?? ''} ${k.trackingNumber}`.trim()],
          [k?.form === 'DIGITAL' ? 'Changed owner' : k?.form ? 'Arrived' : 'Final piece sent', k?.previewDeliveredAt && date(k.previewDeliveredAt)],
        ]}
      />
      {!!k?.extensions.length && <TimeAsked list={k.extensions} />}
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
