'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ListView, NoteDialog, NothingHere, PageHeader, useList } from '@/components/admin';
import { Check, Clock, Close, Menu, Trash } from '@/components/icons';
import { Tabs } from '@/components/ui';
import { post } from '@/lib/api';
import { money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { PromotionCard } from './promotion-card';
import { subjectOf, type PromotionRow } from './types';

const TABS = [
  { value: 'REVIEW', label: 'To review', icon: Clock },
  { value: 'ACTIVE', label: 'Approved', icon: Check },
  { value: 'REJECTED', label: 'Not approved', icon: Close },
  { value: 'REMOVED', label: 'Taken down', icon: Trash },
  { value: '', label: 'All', icon: Menu },
];

export function PromotionsView() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState('REVIEW');
  const [stopping, setStopping] = useState<PromotionRow | null>(null);
  const [refund, setRefund] = useState(true);
  const q = useList<PromotionRow>('promotions', '/admin/promotions', { status });
  const done = (text: string) => () => {
    toast(text, { tone: 'good' });
    setStopping(null);
    void qc.invalidateQueries({ queryKey: ['promotions'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const approve = useMutation({
    mutationFn: (id: string) => post(`/admin/promotions/${id}/approve`),
    onSuccess: done('The ad is running'),
    onError: (e) => toast(e.message, { tone: 'bad' }),
  });
  const stop = useMutation({ mutationFn: (note: string) => post(`/admin/promotions/${stopping!.id}/take-down`, { note, refund }), onSuccess: done('Done. The owner was told.') });
  const waiting = stopping?.status === 'REVIEW';
  return (
    <div>
      <PageHeader title="Promotions" note="Company ads wait here for approval. AI-generated art can’t be promoted." />
      <Tabs tabs={TABS} value={status} onChange={setStatus} />
      <ListView shape="rows" query={q}>
        {(rows) =>
          rows.length ? (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((p) => (
                <PromotionCard
                  key={p.id}
                  promotion={p}
                  onApprove={() => !approve.isPending && approve.mutate(p.id)}
                  onStop={() => {
                    stop.reset();
                    setRefund(true);
                    setStopping(p);
                  }}
                />
              ))}
            </ul>
          ) : (
            <NothingHere />
          )
        }
      </ListView>
      <NoteDialog
        open={!!stopping}
        title={stopping ? `${waiting ? 'Don’t approve' : 'Take down'} “${subjectOf(stopping).title}”?` : ''}
        body="The owner is told and sees your note."
        confirm={waiting ? 'Don’t approve' : 'Take down'}
        danger
        pending={stop.isPending}
        error={stop.error}
        onClose={() => setStopping(null)}
        onConfirm={(note) => stop.mutate(note)}
        extra={
          stopping && stopping.totalCents > 0 ? (
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={refund} onChange={(e) => setRefund(e.target.checked)} />
              {waiting ? `Give the ${money(stopping.totalCents)} back` : 'Give back the money for the days that are left'}
            </label>
          ) : undefined
        }
      />
    </div>
  );
}
