'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { post } from '@/lib/api';
import { count } from '@/lib/pricing';
import { usePricing } from '@/lib/use-pricing';
import { CASE_REASONS } from './reasons';

/** Opens a case on an order or commission whose payment is still held, then goes to it to add evidence. */
export function DisputeForm({ open, onClose, side, about }: { open: boolean; onClose: () => void; side: 'buyer' | 'seller'; about: { orderId: string } | { commissionId: string } }) {
  const qc = useQueryClient();
  const router = useRouter();
  const pricing = usePricing();
  const reasons = CASE_REASONS[side];
  const [kind, setKind] = useState(reasons[0].kind);
  const [reason, setReason] = useState('');
  const send = useMutation({
    mutationFn: () => post<{ id: string }>('/disputes', { ...about, kind, reason }),
    onSuccess: ({ id }) => {
      for (const key of ['order', 'orders', 'commission', 'commissions', 'studio']) void qc.invalidateQueries({ queryKey: [key] });
      onClose();
      router.push(`/disputes/${id}`);
    },
  });
  return (
    <Modal open={open} onClose={onClose} title="Open a case">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          send.mutate();
        }}
      >
        <p className="text-sm text-ink-2">
          Try to agree in messages first. If you can’t, Tulio looks at both sides and decides. The payment stays held until then.
        </p>
        <fieldset className="space-y-1">
          <legend className="label">What went wrong?</legend>
          {reasons.map((r) => (
            <label key={r.kind} className="flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2 hover:bg-surface-2">
              <input type="radio" name="kind" className="mt-1 accent-primary" checked={kind === r.kind} onChange={() => setKind(r.kind)} />
              <span className="text-sm">
                <span className="block font-semibold">{r.label}</span>
                <span className="block text-xs text-muted">{r.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div>
          <label className="label" htmlFor="case-reason">
            What happened?
          </label>
          <textarea id="case-reason" className="field" rows={4} required minLength={10} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What was agreed, and what you got instead" />
          <p className="hint">
            {side === 'buyer' && 'Not liking the style, or changing your mind, is not a reason for a refund. '}
            {pricing && `Next you can add photos and files. Both sides have ${count(pricing.evidenceDays, 'day')} for that.`}
          </p>
        </div>
        <ErrorBox error={send.error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Back
          </button>
          <button className="btn btn-primary" disabled={send.isPending}>
            <Busy on={send.isPending}>Open case</Busy>
          </button>
        </div>
      </form>
    </Modal>
  );
}
