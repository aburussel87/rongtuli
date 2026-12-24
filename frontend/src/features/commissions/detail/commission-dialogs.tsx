'use client';
import { useState } from 'react';
import { Busy, ErrorBox, Modal, RatingPicker } from '@/components/ui';
import type { CommissionDetail } from '@/lib/types';
import { QuoteForm } from './quote-form';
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

      <Modal open={modal === 'decline' || modal === 'changes' || modal === 'cancel' || modal === 'dispute'} onClose={() => setModal(null)} title={
        modal === 'decline' ? 'Decline this request?' : modal === 'changes' ? 'What should change?' : modal === 'cancel' ? 'Cancel this commission?' : 'Open a case with support'
      }>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (modal === 'changes') act.mutate({ path: 'request-changes', body: { note: text } });
            else if (modal === 'dispute') act.mutate({ path: 'dispute', body: { commissionId: c.id, reason: text } });
            else act.mutate({ path: modal!, body: { reason: text || undefined } });
          }}
        >
          {modal === 'cancel' && c.cancelOutcome && <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">{c.cancelOutcome}</p>}
          {modal === 'dispute' && (
            <p className="text-sm text-ink-2">
              Try sorting it out in messages first. If you can't agree, support reviews both sides. Payouts are paused while the case is open.
            </p>
          )}
          <textarea
            className="field"
            rows={4}
            required={modal === 'changes' || modal === 'dispute'}
            minLength={modal === 'dispute' ? 10 : modal === 'changes' ? 3 : undefined}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={modal === 'changes' ? 'e.g. Make the background warmer and the ears a bit bigger' : modal === 'dispute' ? 'What went wrong?' : 'Reason (optional)'}
          />
          <ErrorBox error={act.error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
              Back
            </button>
            <button className={`btn ${modal === 'cancel' || modal === 'decline' ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>
              <Busy on={busy}>
                {modal === 'decline' ? 'Decline' : modal === 'changes' ? 'Send' : modal === 'cancel' ? 'Cancel commission' : 'Open case'}
              </Busy>
            </button>
          </div>
        </form>
      </Modal>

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
