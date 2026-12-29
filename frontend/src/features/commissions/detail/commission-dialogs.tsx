'use client';
import { useState } from 'react';
import { Busy, ErrorBox, Modal, RatingPicker } from '@/components/ui';
import type { CommissionDetail } from '@/lib/types';
import { DisputeForm } from '@/features/disputes/dispute-form';
import { ConfirmDialog } from '@/features/protect/confirm-dialog';
import { OffPlatformWarning } from '@/features/protect/off-platform-warning';
import { money } from '@/lib/format';
import { HandInDialog } from './hand-in-dialog';
import { MoreTimeDialog } from './more-time-dialog';
import { PayDialog } from './pay-dialog';
import { QuoteForm } from './quote-form';
import { SendDialog } from './send-dialog';
import type { CommissionState } from './use-commission';

export function CommissionDialogs({ c, commission }: { c: CommissionDetail; commission: CommissionState }) {
  const { act, modal, setModal, text, setText } = commission;
  const [rating, setRating] = useState(5);
  const busy = act.isPending;
  return (
    <>
      <Modal open={modal === 'quote'} onClose={() => setModal(null)} title="Send a quote">
        <QuoteForm c={c} act={act} />
      </Modal>

      <Modal open={modal === 'decline' || modal === 'changes' || modal === 'cancel'} onClose={() => setModal(null)} title={
        modal === 'decline' ? 'Decline this request?' : modal === 'changes' ? 'What should change?' : 'Cancel this commission?'
      }>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (modal === 'changes') act.mutate({ path: 'request-changes', body: { note: text } });
            else act.mutate({ path: modal!, body: { reason: text || undefined } });
          }}
        >
          {modal === 'cancel' && c.cancelOutcome && <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">{c.cancelOutcome}</p>}
          <textarea
            className="field"
            rows={4}
            required={modal === 'changes'}
            minLength={modal === 'changes' ? 3 : undefined}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={modal === 'changes' ? 'e.g. Make the background warmer and the ears a bit bigger' : 'Reason (optional)'}
          />
          <OffPlatformWarning text={text} />
          <ErrorBox error={act.error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
              Back
            </button>
            <button className={`btn ${modal === 'cancel' || modal === 'decline' ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>
              <Busy on={busy}>
                {modal === 'decline' ? 'Decline' : modal === 'changes' ? 'Send' : 'Cancel commission'}
              </Busy>
            </button>
          </div>
        </form>
      </Modal>

      {modal === 'pay' && <PayDialog c={c} commission={commission} />}
      {modal === 'send' && <SendDialog c={c} commission={commission} />}
      {modal === 'hand-in' && <HandInDialog c={c} commission={commission} />}
      {modal === 'more-time' && <MoreTimeDialog c={c} commission={commission} />}

      <DisputeForm open={modal === 'dispute'} onClose={() => setModal(null)} side={c.role === 'buyer' ? 'buyer' : 'seller'} about={{ commissionId: c.id }} />
      <ConfirmDialog
        open={modal === 'confirm'}
        onClose={() => setModal(null)}
        busy={busy}
        error={act.error}
        onConfirm={() => act.mutate({ path: 'confirm' })}
        extra={c.owedCents > 0 ? `You also pay the remaining ${money(c.owedCents)} now.` : c.form === 'HARD_COPY' ? 'Only confirm when you have the piece in your hands.' : c.form ? undefined : 'You then get the full-resolution file.'}
      />

      <Modal open={modal === 'review'} onClose={() => setModal(null)} title="How did it go?">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.mutate({ path: 'review', body: { rating, body: text } });
          }}
        >
          <RatingPicker value={rating} onChange={setRating} />
          <textarea className="field" rows={4} required minLength={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="What was it like working with this artist?" />
          <button className="btn btn-primary w-full" disabled={busy}>
            <Busy on={busy}>
              Post review
            </Busy>
          </button>
        </form>
      </Modal>
    </>
  );
}
