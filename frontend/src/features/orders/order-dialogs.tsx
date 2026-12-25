'use client';
import { useState } from 'react';
import { Busy, ErrorBox, Field, Modal, RatingPicker } from '@/components/ui';
import { DisputeForm } from '@/features/disputes/dispute-form';
import { ConfirmDialog } from '@/features/protect/confirm-dialog';
import type { OrderSide, OrderState } from './use-order';

export function OrderDialogs({ orderId, as, order }: { orderId: string; as: OrderSide; order: OrderState }) {
  const { act, modal, setModal, text, setText } = order;
  const [rating, setRating] = useState(5);
  const [ship, setShip] = useState({ carrier: '', trackingNumber: '' });
  return (
    <>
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
            <Busy on={act.isPending}>
              Save and tell the buyer
            </Busy>
          </button>
        </form>
      </Modal>
      <Modal open={modal === 'cancel'} onClose={() => setModal(null)} title="Cancel this order?">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.mutate({ path: 'cancel', body: { reason: text || undefined } });
          }}
        >
          <p className="text-sm text-ink-2">The buyer gets a full refund and the item goes back on sale.</p>
          <textarea className="field" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Reason (shared with the buyer)" />
          <ErrorBox error={act.error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
              Back
            </button>
            <button className="btn btn-danger" disabled={act.isPending}>
              <Busy on={act.isPending}>
                Cancel order
              </Busy>
            </button>
          </div>
        </form>
      </Modal>
      <DisputeForm open={modal === 'dispute'} onClose={() => setModal(null)} side={as} about={{ orderId }} />
      <ConfirmDialog open={modal === 'confirm'} onClose={() => setModal(null)} busy={act.isPending} error={act.error} onConfirm={() => act.mutate({ path: 'confirm' })} />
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
            <Busy on={act.isPending}>
              Post review
            </Busy>
          </button>
        </form>
      </Modal>
    </>
  );
}
