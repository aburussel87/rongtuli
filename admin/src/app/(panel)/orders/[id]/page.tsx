'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Picture } from '@/components/picture';
import { can, useStaff } from '@/lib/auth';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Facts, NoteDialog, PageHeader, PersonLink, StatusPill } from '@/components/admin';
import { Shield } from '@/components/icons';
import { BackLink, Busy, ErrorBox, Modal } from '@/components/ui';
import { TransferCard, type OrderTransfer } from '@/features/orders/transfer-card';
import { get, post } from '@/lib/api';
import { date, dateTime, money, humanize, orderStatus } from '@/lib/format';
import { useToast } from '@/lib/toast';

interface Person {
  id: string;
  username: string;
  displayName: string;
}
interface Order {
  id: string;
  code: string;
  status: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  /** Fees added to what the buyer paid. */
  buyerFeeCents: number;
  totalCents: number;
  refundCents: number | null;
  platformFeeCents?: number;
  payoutCents?: number;
  contactEmail: string;
  shipName: string | null;
  shipStreet: string | null;
  shipCity: string | null;
  shipPostcode: string | null;
  shipCountry: string | null;
  shipPlace: { lat?: number; lng?: number } | null;
  carrier: string | null;
  trackingNumber: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  confirmedAt: string | null;
  autoConfirmAt: string | null;
  createdAt: string;
  buyer: Person | null;
  seller: Person | null;
  items: { id: string; artworkTitle: string; listingName: string; type: string; unitPriceCents: number; quantity: number; imageUrl: string | null; downloadedAt: string | null }[];
  transfer: OrderTransfer | null;
  disputes: { id: string; status: string; createdAt: string }[];
}

export default function AdminOrderPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const toast = useToast();
  const { me } = useStaff();
  const [modal, setModal] = useState<null | 'refund' | 'deliver'>(null);
  const q = useQuery({ queryKey: ['order', id], queryFn: () => get<Order>(`/admin/orders/${id}`) });
  const done = (msg: string) => {
    toast(msg, { tone: 'good' });
    setModal(null);
    void qc.invalidateQueries({ queryKey: ['order', id] });
    void qc.invalidateQueries({ queryKey: ['orders'] });
  };
  const refund = useMutation({ mutationFn: (note: string) => post(`/admin/orders/${id}/refund`, { note }), onSuccess: () => done('Order refunded') });
  const deliver = useMutation({ mutationFn: () => post(`/admin/orders/${id}/mark-delivered`), onSuccess: () => done('Marked as delivered. The buyer was asked to confirm.') });

  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const o = q.data;
  const held = ['PAID', 'SHIPPED', 'DELIVERED'].includes(o.status);
  const caseOpen = o.disputes.some((d) => d.status === 'OPEN');

  return (
    <div>
      <BackLink href="/orders">Orders</BackLink>
      <PageHeader title={`Order ${o.code}`} note={`Placed ${dateTime(o.createdAt)}`} action={<StatusPill status={o.status} label={orderStatus(o)} />} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <section className="card p-5">
            <ul className="divide-y divide-line">
              {o.items.map((i) => (
                <li key={i.id} className="flex min-w-0 gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                    {i.imageUrl && <Picture src={i.imageUrl} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate font-bold">{i.artworkTitle}</p>
                    <p className="truncate text-muted">
                      {i.listingName} × {i.quantity}
                    </p>
                    {i.type === 'DIGITAL' && !o.transfer && <p className="text-xs text-muted">{i.downloadedAt ? `Downloaded ${dateTime(i.downloadedAt)}` : 'Not downloaded yet'}</p>}
                  </div>
                  <p className="shrink-0 text-sm font-semibold">{money(i.unitPriceCents * i.quantity)}</p>
                </li>
              ))}
            </ul>
          </section>
          {o.transfer && <TransferCard transfer={o.transfer} />}
          {held && (
            <p className="flex items-start gap-3 rounded-2xl bg-primary-soft/60 px-4 py-3 text-sm">
              <Shield className="mt-0.5 shrink-0 text-primary" />
              {caseOpen
                ? 'Tulio holds this payment until the case is decided.'
                : o.autoConfirmAt
                  ? `Tulio holds this payment. It goes to the artist when the buyer confirms, or on ${date(o.autoConfirmAt)} if they stay silent.`
                  : 'Tulio holds this payment until the buyer confirms.'}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {o.status === 'SHIPPED' && !o.transfer && (
              <button className="btn btn-soft" onClick={() => setModal('deliver')}>
                Mark as delivered
              </button>
            )}
            {can(me, 'orders.refund') && held && !caseOpen && (
              <button className="btn btn-ghost text-bad" onClick={() => setModal('refund')}>
                Refund in full
              </button>
            )}
          </div>
          {o.disputes.length > 0 && (
            <section className="card p-5 text-sm">
              <h2 className="mb-2 font-bold">Cases</h2>
              {o.disputes.map((d) => (
                <Link key={d.id} href={`/disputes/${d.id}`} className="link block">
                  Opened {date(d.createdAt)} · {humanize(d.status)}
                </Link>
              ))}
            </section>
          )}
        </div>
        <aside className="min-w-0 space-y-6">
          <section className="card space-y-2 p-5 text-sm">
            <p>
              <span className="text-muted">Buyer:</span> <PersonLink person={o.buyer} />
            </p>
            <p>
              <span className="text-muted">Seller:</span> <PersonLink person={o.seller} />
            </p>
            <p className="break-all">
              <span className="text-muted">Contact:</span> {o.contactEmail}
            </p>
          </section>
          <section className="card p-5">
            <Facts
              rows={[
                ['Items', money(o.subtotalCents)],
                ['Discount', o.discountCents > 0 && `−${money(o.discountCents)}`],
                ['Shipping', money(o.shippingCents)],
                ['Fees paid by the buyer', o.buyerFeeCents > 0 && money(o.buyerFeeCents)],
                ['Total paid', money(o.totalCents)],
                ['Fees taken from the artist', !!o.platformFeeCents && money(o.platformFeeCents)],
                [o.status === 'COMPLETED' ? 'Released to the artist' : 'For the artist', !['CANCELLED', 'REFUNDED'].includes(o.status) && money(o.payoutCents)],
                ['Refunded', !!o.refundCents && money(o.refundCents)],
                ['Confirmed', o.confirmedAt && date(o.confirmedAt)],
              ]}
            />
            <a href={`/api/receipts/order/${o.id}/pdf`} className="link mt-3 inline-block text-sm">
              Receipt (PDF)
            </a>
          </section>
          {o.shipName && (
            <section className="card p-5 text-sm">
              <h2 className="mb-1 font-bold">Shipping</h2>
              <p>{o.shipName}</p>
              <p className="text-ink-2">
                {o.shipStreet}, {o.shipCity} {o.shipPostcode}, {o.shipCountry}
              </p>
              {o.shipPlace?.lat != null && (
                <a className="link text-sm" href={`https://www.google.com/maps/search/?api=1&query=${o.shipPlace.lat},${o.shipPlace.lng}`} target="_blank" rel="noopener noreferrer">
                  Open the pin in Maps
                </a>
              )}
              {o.trackingNumber && (
                <p className="mt-2">
                  {o.carrier} · <span className="font-mono">{o.trackingNumber}</span> · shipped {date(o.shippedAt)}
                </p>
              )}
              {o.deliveredAt && <p className="mt-1 text-good">Delivered {date(o.deliveredAt)}</p>}
            </section>
          )}
        </aside>
      </div>

      <NoteDialog
        open={modal === 'refund'}
        title="Refund this order in full?"
        body={`The buyer is refunded through the payment provider, and the work goes back on sale.${o.transfer ? ' The seller owns the original again and their key works again.' : ''}`}
        confirm="Refund"
        danger
        pending={refund.isPending}
        error={refund.error}
        onClose={() => setModal(null)}
        onConfirm={(note) => refund.mutate(note)}
      />
      <Modal open={modal === 'deliver'} onClose={() => setModal(null)} title="Mark as delivered?">
        <p className="text-sm text-ink-2">Use this when tracking shows delivery. The buyer is asked to confirm; if they stay silent, the payment goes to the artist after the days set under Prices.</p>
        <ErrorBox error={deliver.error} />
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setModal(null)}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={deliver.isPending} onClick={() => deliver.mutate()}>
            <Busy on={deliver.isPending}>
              Mark delivered
            </Busy>
          </button>
        </div>
      </Modal>
    </div>
  );
}
