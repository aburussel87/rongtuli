'use client';
import { useState } from 'react';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { OffPlatformWarning } from '@/features/protect/off-platform-warning';
import { daysTo, inDays } from '@/features/posting/days';
import { date } from '@/lib/format';
import { count } from '@/lib/pricing';
import type { CommissionDetail } from '@/lib/types';
import type { CommissionState } from './use-commission';

const CHOICES = [2, 3, 5, 7, 14];

/** The artist asks for more days, or the buyer simply gives them. */
export function MoreTimeDialog({ c, commission: { act, setModal } }: { c: CommissionDetail; commission: CommissionState }) {
  const [days, setDays] = useState(3);
  const [reason, setReason] = useState('');
  const asks = c.role === 'artist';
  const due = c.workDueDate!;
  // What is already over doesn't count: the new days start today.
  const until = inDays(days, daysTo(due) < 0 ? undefined : due);
  return (
    <Modal open onClose={() => setModal(null)} title={asks ? 'Ask for more time' : 'Give more time'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate({ path: 'more-time', body: { days, reason: reason.trim() || undefined }, done: asks ? 'Asked. The buyer decides.' : 'The artist has more time now.' });
        }}
      >
        <Field label="How many more days?" htmlFor="more-days">
          <div className="flex flex-wrap items-center gap-2">
            {CHOICES.map((n) => (
              <button key={n} type="button" aria-pressed={days === n} className={`chip ${days === n ? 'chip-on' : ''}`} onClick={() => setDays(n)}>
                {n}
              </button>
            ))}
            <input id="more-days" className="field w-20" type="number" inputMode="numeric" min={1} max={60} required value={days || ''} onChange={(e) => setDays(Number(e.target.value))} />
          </div>
        </Field>
        {days > 0 && days <= 60 && (
          <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm">
            {c.form === 'HARD_COPY' ? 'Sent' : 'Finished'} by <b>{date(until)}</b>
            {c.deliveryDays > 0 && (
              <>
                , there by <b>{date(inDays(c.deliveryDays, until))}</b>
              </>
            )}
            .
          </p>
        )}
        {asks && (
          <>
            <Field label="Why?" htmlFor="more-why">
              <textarea id="more-why" className="field" rows={3} required minLength={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The paint needs longer to dry than I expected" />
              <OffPlatformWarning text={reason} className="mt-2" />
            </Field>
            <p className="hint">
              The buyer can say no. Then the date stays, and if you are not finished by then the buyer can get the money back. You can ask up to 3 times.
            </p>
          </>
        )}
        <ErrorBox error={act.error} />
        <button className="btn btn-primary w-full" disabled={act.isPending}>
          <Busy on={act.isPending}>{asks ? 'Ask the buyer' : `Give ${count(days || 0, 'more day')}`}</Busy>
        </button>
      </form>
    </Modal>
  );
}
