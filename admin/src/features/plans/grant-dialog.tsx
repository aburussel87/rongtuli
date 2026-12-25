'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Briefcase, Calendar } from '@/components/icons';
import { Busy, ErrorBox, Field, Modal, Tabs } from '@/components/ui';
import type { AdminPricing } from '@/features/prices/types';
import { get, post } from '@/lib/api';
import { date } from '@/lib/format';
import { useToast } from '@/lib/toast';

const GIFTS = [
  { value: 'days', label: 'Free plan days', icon: Calendar },
  { value: 'credits', label: 'Job credits', icon: Briefcase },
] as const;
type Gift = (typeof GIFTS)[number]['value'];

/** Free plan days or job credits for one artist, for example to make up for a problem. */
export function GrantDialog({ artist, onClose }: { artist: { id: string; displayName: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [gift, setGift] = useState<Gift>('days');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const prices = useQuery({ queryKey: ['pricing'], queryFn: () => get<AdminPricing>('/admin/pricing') }).data;
  const pointless = gift === 'days' && !!prices && (prices.monthlyCents === 0 || prices.free.monthlyCents);
  const give = useMutation({
    mutationFn: () =>
      gift === 'days'
        ? post(`/admin/plans/${artist.id}/grant`, { days: Number(amount) })
        : post(`/admin/users/${artist.id}/credits`, { credits: Number(amount), note: note.trim() || undefined }),
    onSuccess: () => {
      toast(`Given to ${artist.displayName}. They were told.`, { tone: 'good' });
      void qc.invalidateQueries({ queryKey: ['plans'] });
      void qc.invalidateQueries({ queryKey: ['user', artist.id] });
      onClose();
    },
  });
  return (
    <Modal open onClose={onClose} title={`Give to ${artist.displayName}`}>
      <Tabs tabs={[...GIFTS]} value={gift} onChange={setGift} />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          give.mutate();
        }}
      >
        {pointless && (
          <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">The artist plan costs nothing right now, so free days would be used up for nothing. Set its price first, under Prices.</p>
        )}
        <Field
          label={gift === 'days' ? 'Days' : 'Credits'}
          htmlFor="gift"
          hint={gift === 'credits' ? undefined : prices?.isFree ? `They start after the free period (${date(prices.freeUntil)}) and after the days they already have.` : 'Added after the days they already have.'}
        >
          <input id="gift" className="field" type="number" min={1} max={gift === 'days' ? 366 : 1000} required disabled={pointless} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        {gift === 'credits' && (
          <Field label="Note (optional, the artist sees it)" htmlFor="gift-note">
            <input id="gift-note" className="field" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        )}
        <ErrorBox error={give.error} />
        <button className="btn btn-primary w-full" disabled={give.isPending || pointless}>
          <Busy on={give.isPending}>Give</Busy>
        </button>
      </form>
    </Modal>
  );
}
