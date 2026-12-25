'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Briefcase, Calendar } from '@/components/icons';
import { Busy, ErrorBox, Field, Modal, Tabs } from '@/components/ui';
import { post } from '@/lib/api';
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
  const give = useMutation({
    mutationFn: () =>
      gift === 'days'
        ? post(`/admin/plans/${artist.id}/grant`, { days: Number(amount) })
        : post(`/admin/users/${artist.id}/credits`, { credits: Number(amount), note: note.trim() || undefined }),
    onSuccess: () => {
      toast(`Given to ${artist.displayName}. They were told.`, { tone: 'good' });
      void qc.invalidateQueries({ queryKey: ['plans'] });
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
        <Field label={gift === 'days' ? 'Days' : 'Credits'} htmlFor="gift" hint={gift === 'days' ? 'Added after the days they already have.' : undefined}>
          <input id="gift" className="field" type="number" min={1} max={gift === 'days' ? 366 : 1000} required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        {gift === 'credits' && (
          <Field label="Note (optional, the artist sees it)" htmlFor="gift-note">
            <input id="gift-note" className="field" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        )}
        <ErrorBox error={give.error} />
        <button className="btn btn-primary w-full" disabled={give.isPending}>
          <Busy on={give.isPending}>Give</Busy>
        </button>
      </form>
    </Modal>
  );
}
