'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { get, post } from '@/lib/api';
import { BUYER_ORDER_STATUS, date, money, ORDER_STATUS_LABEL } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Order } from '@/lib/types';
import { Download } from './icons';
import { Avatar, BackLink, ErrorBox, Field, Modal, PageLoader, RatingPicker, Stars } from './ui';

export const ORDER_TONE: Record<string, string> = {
  PAID: 'bg-warn-soft text-warn',
  SHIPPED: 'bg-primary-soft text-primary',
  DELIVERED: 'bg-good-soft text-good',
  COMPLETED: 'bg-good-soft text-good',
  CANCELLED: 'bg-surface-2 text-muted',
  REFUNDED: 'bg-surface-2 text-muted',
};

const STEPS = ['PAID', 'SHIPPED', 'DELIVERED'] as const;

/** One order, seen by the buyer (/orders/:id) or the seller (/studio/orders/:id). */
export function OrderView({ id, as }: { id: string; as: 'buyer' | 'seller' }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [modal, setModal] = useState<null | 'ship' | 'cancel' | 'review' | 'dispute'>(null);
  const [text, setText] = useState('');
  const [rating, setRating] = useState(5);
  const [ship, setShip] = useState({ carrier: '', trackingNumber: '' });
  const q = useQuery({ queryKey: ['order', id], queryFn: () => get<Order>(`/orders/${id}`) });
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => (path === 'dispute' ? post('/disputes', body) : post(`/orders/${id}/${path}`, body)),
    onSuccess: (_d, v) => {
      const msgs: Record<string, string> = {
        ship: 'Marked as shipped. The buyer has been told.',
        received: 'Thanks! The artist will be paid.',
        cancel: 'Order cancelled and refunded',
        review: 'Thanks for your review!',
        dispute: 'Case opened. Support will be in touch.',
      };
      toast(msgs[v.path] ?? 'Done', { tone: 'good' });
      setModal(null);
      setText('');
      void qc.invalidateQueries({ queryKey: ['order', id] });
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['studio'] });
    },
  });

  if (q.isLoading) return <PageLoader />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const o = q.data;
  const physical = o.items.some((i) => i.type !== 'DIGITAL');
  const other = as === 'buyer' ? o.seller : o.buyer;
  const label = as === 'buyer' ? BUYER_ORDER_STATUS[o.status] : ORDER_STATUS_LABEL[o.status];
  const hasActions = (as === 'seller' && o.status === 'PAID') || (as === 'buyer' && o.status === 'SHIPPED') || o.canReview || o.canDispute;
  const stepIndex = o.status === 'COMPLETED' ? 2 : STEPS.indexOf(o.status as (typeof STEPS)[number]);

  return (
    <div>
      <BackLink href={as === 'buyer' ? '/orders' : '/studio/orders'}>{as === 'buyer' ? 'My orders' : 'Orders'}</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="h1">Order #{o.number}</h1>
          <p className="mt-1 text-sm text-muted">Placed {date(o.createdAt)}</p>
        </div>
        <span className={`pill ${ORDER_TONE[o.status]}`}>{label}</span>
      </div>

      {physical && stepIndex >= 0 && (
        <ol className="mt-5 flex gap-2">
          {['Paid', 'Shipped', 'Delivered'].map((s, i) => (
            <li key={s} className="min-w-0 flex-1">
              <div className={`h-1.5 rounded-full ${i <= stepIndex ? 'bg-primary' : 'bg-surface-2'}`} />
              <p className={`mt-1.5 text-xs ${i === stepIndex ? 'font-bold' : 'text-muted'}`}>{s}</p>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section className="card p-4 sm:p-5">
            <ul className="divide-y divide-line">
              {o.items.map((i) => (
                <li key={i.id} className="flex min-w-0 gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    {i.artworkSlug ? (
                      <Link href={`/art/${i.artworkSlug}`} className="block truncate font-bold hover:underline">
                        {i.artworkTitle}
                      </Link>
                    ) : (
                      <p className="truncate font-bold">{i.artworkTitle}</p>
                    )}
                    <p className="truncate text-sm text-muted">
                      {i.listingName}
                      {i.quantity > 1 ? ` × ${i.quantity}` : ''}
                    </p>
                    <p className="text-sm font-semibold">{money(i.unitPriceCents * i.quantity)}</p>
                    {as === 'buyer' && i.type === 'DIGITAL' && i.artworkId && !['CANCELLED', 'REFUNDED'].includes(o.status) && (
                      <a href={`/api/artworks/${i.artworkId}/download`} className="btn btn-primary btn-sm mt-2">
                        <Download size={15} /> Download full-size file
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {hasActions && (
          <div className="flex flex-wrap gap-2">
            {as === 'seller' && o.status === 'PAID' && physical && (
              <button className="btn btn-primary" onClick={() => setModal('ship')}>
                Mark as shipped
              </button>
            )}
            {as === 'buyer' && o.status === 'SHIPPED' && (
              <button className="btn btn-primary" disabled={act.isPending} onClick={() => act.mutate({ path: 'received' })}>
                I've received it
              </button>
            )}
            {o.canReview && (
              <button className="btn btn-soft" onClick={() => setModal('review')}>
                Leave a review
              </button>
            )}
            {as === 'seller' && o.status === 'PAID' && (
              <button className="btn btn-ghost text-bad" onClick={() => setModal('cancel')}>
                Cancel and refund
              </button>
            )}
            {o.canDispute && (
              <button className="btn btn-ghost" onClick={() => setModal('dispute')}>
                Problem with this order?
              </button>
            )}
          </div>
          )}
          <ErrorBox error={act.error} />

          {o.reviews[0] && (
            <section className="card p-5">
              <h2 className="mb-2 text-sm font-bold">Review</h2>
              <Stars rating={o.reviews[0].rating} />
              <p className="mt-1 text-sm text-ink-2">{o.reviews[0].body}</p>
            </section>
          )}
          {o.disputes.length > 0 && (
            <section className="card p-5 text-sm">
              <h2 className="mb-2 font-bold">Support case</h2>
              {o.disputes.map((d) => (
                <Link key={d.id} href={`/disputes/${d.id}`} className="link block">
                  Case opened {date(d.createdAt)} · {d.status.toLowerCase().replace('_', ' ')}
                </Link>
              ))}
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          {other && (
            <section className="card flex items-center gap-3 p-5">
              <Avatar name={other.displayName} username={other.username} url={other.avatarUrl} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{other.displayName}</p>
                <p className="text-sm text-muted">{as === 'buyer' ? 'Artist' : 'Buyer'}</p>
              </div>
              <Link href={`/@${other.username}`} className="btn btn-soft btn-sm">
                Profile
              </Link>
            </section>
          )}
          <section className="card p-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Items</dt>
                <dd className="font-semibold">{money(o.subtotalCents)}</dd>
              </div>
              {o.discountCents > 0 && as === 'buyer' && (
                <div className="flex justify-between text-good">
                  <dt>Discount</dt>
                  <dd>−{money(o.discountCents)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">Shipping</dt>
                <dd className="font-semibold">{money(o.shippingCents)}</dd>
              </div>
              {as === 'buyer' ? (
                <div className="flex justify-between border-t border-line pt-2 text-base">
                  <dt className="font-bold">Total paid</dt>
                  <dd className="font-extrabold">{money(o.totalCents)}</dd>
                </div>
              ) : (
                <>
                  <div className="flex justify-between">
                    <dt className="text-muted">Rongtuli fee</dt>
                    <dd className="font-semibold">−{money(o.platformFeeCents ?? 0)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-line pt-2 text-base">
                    <dt className="font-bold">You earn</dt>
                    <dd className="font-extrabold">{money(o.payoutCents ?? 0)}</dd>
                  </div>
                </>
              )}
              {o.refundCents ? (
                <div className="flex justify-between text-bad">
                  <dt>Refunded</dt>
                  <dd>{money(o.refundCents)}</dd>
                </div>
              ) : null}
            </dl>
          </section>
          {o.shipName && (
            <section className="card p-5 text-sm">
              <h2 className="mb-2 font-bold">Shipping to</h2>
              <p>{o.shipName}</p>
              <p className="text-ink-2">{o.shipStreet}</p>
              <p className="text-ink-2">
                {o.shipCity} {o.shipPostcode}
              </p>
              <p className="text-ink-2">{o.shipCountry}</p>
              {o.trackingNumber && (
                <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2">
                  {o.carrier} · <span className="font-mono">{o.trackingNumber}</span>
                  {o.shippedAt && <span className="block text-xs text-muted">Shipped {date(o.shippedAt)}</span>}
                </p>
              )}
            </section>
          )}
          {as === 'seller' && (
            <p className="px-1 text-xs text-muted">
              Contact email: {o.contactEmail}. Use it only for this order.
            </p>
          )}
        </aside>
      </div>

      <Modal open={modal === 'ship'} onClose={() => setModal(null)} title="Mark as shipped">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.mutate({ path: 'ship', body: ship });
          }}
        >
          <Field label="Carrier">
            <input className="field" required maxLength={60} value={ship.carrier} onChange={(e) => setShip({ ...ship, carrier: e.target.value })} placeholder="DHL, UPS, Royal Mail…" />
          </Field>
          <Field label="Tracking number">
            <input className="field" required maxLength={80} value={ship.trackingNumber} onChange={(e) => setShip({ ...ship, trackingNumber: e.target.value })} />
          </Field>
          <ErrorBox error={act.error} />
          <button className="btn btn-primary w-full" disabled={act.isPending}>
            Save and tell the buyer
          </button>
        </form>
      </Modal>
      <Modal open={modal === 'cancel' || modal === 'dispute'} onClose={() => setModal(null)} title={modal === 'cancel' ? 'Cancel this order?' : 'Open a case with support'}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (modal === 'cancel') act.mutate({ path: 'cancel', body: { reason: text || undefined } });
            else act.mutate({ path: 'dispute', body: { orderId: o.id, reason: text } });
          }}
        >
          <p className="text-sm text-ink-2">
            {modal === 'cancel'
              ? 'The buyer gets a full refund and the item goes back on sale.'
              : "Tell us what's wrong (not arrived, damaged, not as described). Message the artist first if you can. Payouts are paused while the case is open."}
          </p>
          <textarea
            className="field"
            rows={4}
            required={modal === 'dispute'}
            minLength={modal === 'dispute' ? 10 : undefined}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={modal === 'cancel' ? 'Reason (shared with the buyer)' : 'What happened?'}
          />
          <ErrorBox error={act.error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
              Back
            </button>
            <button className={`btn ${modal === 'cancel' ? 'btn-danger' : 'btn-primary'}`} disabled={act.isPending}>
              {modal === 'cancel' ? 'Cancel order' : 'Open case'}
            </button>
          </div>
        </form>
      </Modal>
      <Modal open={modal === 'review'} onClose={() => setModal(null)} title="Rate your purchase">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.mutate({ path: 'review', body: { rating, body: text } });
          }}
        >
          <RatingPicker value={rating} onChange={setRating} />
          <textarea className="field" rows={4} required minLength={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="How was the piece, packaging and delivery?" />
          <ErrorBox error={act.error} />
          <button className="btn btn-primary w-full" disabled={act.isPending}>
            Post review
          </button>
        </form>
      </Modal>
    </div>
  );
}
