'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { NoteDialog } from '@/components/admin';
import { Field } from '@/components/ui';
import { post } from '@/lib/api';
import { dollarsToCents, money } from '@/lib/format';
import { useToast } from '@/lib/toast';

type Outcome = 'RELEASED' | 'PARTIAL_REFUND' | 'REFUNDED';
const OUTCOMES: { value: Outcome; label: string; help: string }[] = [
  { value: 'RELEASED', label: 'Release to the artist', help: 'The work was done as agreed. The artist gets the payment.' },
  { value: 'PARTIAL_REFUND', label: 'Split it', help: 'Part goes back to the buyer, the rest to the artist.' },
  { value: 'REFUNDED', label: 'Refund the buyer', help: 'The buyer gets everything back, fees included.' },
];

/** The three ways a case can end. It can't be undone: the money moves straight away. */
export function DecidePanel({ id, paidCents }: { id: string; paidCents: number }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [amount, setAmount] = useState('');
  const decide = useMutation({
    mutationFn: (note: string) => post(`/admin/disputes/${id}/decide`, { outcome, note, ...(outcome === 'PARTIAL_REFUND' ? { refundCents: dollarsToCents(amount) } : {}) }),
    onSuccess: () => {
      toast('Decided. Both sides were told.', { tone: 'good' });
      setOutcome(null);
      for (const key of ['dispute', 'disputes', 'dashboard']) void qc.invalidateQueries({ queryKey: [key] });
    },
  });
  const chosen = OUTCOMES.find((o) => o.value === outcome);
  const back = dollarsToCents(amount);
  return (
    <section className="card p-5">
      <h2 className="text-sm font-bold">Decide</h2>
      <p className="mb-3 mt-0.5 text-sm text-muted">Tulio holds {money(paidCents)}.</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {OUTCOMES.map((o) => (
          <button
            key={o.value}
            className="rounded-2xl bg-surface p-4 text-left text-sm ring-1 ring-line transition hover:-translate-y-0.5 hover:ring-primary"
            onClick={() => {
              decide.reset();
              setOutcome(o.value);
            }}
          >
            <span className="block font-bold">{o.label}</span>
            <span className="text-xs text-muted">{o.help}</span>
          </button>
        ))}
      </div>
      <NoteDialog
        open={!!outcome}
        title={`${chosen?.label ?? ''}?`}
        body={`${chosen?.help ?? ''} Both sides see your note. This can’t be undone.`}
        confirm={chosen?.label ?? ''}
        danger={outcome === 'REFUNDED'}
        pending={decide.isPending}
        error={decide.error}
        onClose={() => setOutcome(null)}
        onConfirm={(note) => decide.mutate(note)}
        extra={
          outcome === 'PARTIAL_REFUND' ? (
            <Field label="Back to the buyer ($)" htmlFor="split" hint={back && back < paidCents ? `${money(paidCents - back)} is left for the artist, before fees.` : `Less than ${money(paidCents)}`}>
              <input id="split" className="field" inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
          ) : undefined
        }
      />
    </section>
  );
}
