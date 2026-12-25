'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Busy, Empty, ErrorBox, Modal } from '@/components/ui';
import { post } from '@/lib/api';
import { compact, date, money } from '@/lib/format';
import type { Promotion } from './types';

const isRunning = (p: Promotion) => p.status === 'ACTIVE' && !!p.endsAt && new Date(p.endsAt) > new Date();

function stateOf(p: Promotion): { label: string; tone: string } {
  if (p.status === 'REVIEW') return { label: 'In review', tone: 'bg-warn-soft text-warn' };
  if (p.status === 'REJECTED') return { label: 'Not approved', tone: 'bg-bad-soft text-bad' };
  if (p.status === 'REMOVED') return { label: 'Removed', tone: 'bg-bad-soft text-bad' };
  return isRunning(p) ? { label: 'Running', tone: 'bg-good-soft text-good' } : { label: 'Finished', tone: 'bg-surface-2 text-muted' };
}

const nameOf = (p: Promotion) => p.artwork?.title ?? p.job?.title ?? p.headline ?? 'Your profile';

export function PromotionList({ items }: { items: Promotion[] }) {
  const qc = useQueryClient();
  const [stopping, setStopping] = useState<Promotion | null>(null);
  const stop = useMutation({
    mutationFn: (id: string) => post<Promotion[]>(`/promotions/${id}/stop`),
    onSuccess: (list) => {
      qc.setQueryData(['promotions', 'mine'], list);
      setStopping(null);
    },
  });
  if (!items.length) return <Empty title="Nothing promoted yet" body="Choose something above. It shows up in the feed, in Explore or on the jobs board within a minute." />;
  return (
    <>
      <ul className="space-y-3">
        {items.map((p) => {
          const s = stateOf(p);
          return (
            <li key={p.id} className="card p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-bold">{nameOf(p)}</p>
                  <p className="text-xs text-muted">
                    {p.endsAt ? `${date(p.startsAt)} to ${date(p.endsAt)}` : `${p.days} days, starting when approved`} · {p.totalCents ? money(p.totalCents) : 'Free'}
                  </p>
                </div>
                <span className={`pill shrink-0 ${s.tone}`}>{s.label}</span>
              </div>
              {p.staffNote && (
                <p className="mt-3 rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">
                  {p.staffNote}
                  {p.refundCents > 0 && ` You got ${money(p.refundCents)} back.`}
                </p>
              )}
              {p.startsAt && (
                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                  <span>
                    <b>{compact(p.views)}</b> <span className="text-muted">views</span>
                  </span>
                  <span>
                    <b>{compact(p.clicks)}</b> <span className="text-muted">clicks</span>
                  </span>
                  {isRunning(p) && (
                    <button className="link ml-auto text-bad" onClick={() => setStopping(p)}>
                      Stop
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Modal open={!!stopping} onClose={() => setStopping(null)} title="Stop this promotion?">
        <p className="text-sm text-ink-2">“{stopping && nameOf(stopping)}” goes back to being shown normally.{stopping?.totalCents ? ' The days that are left are not refunded.' : ''}</p>
        <div className="mt-4 empty:hidden">
          <ErrorBox error={stop.error} />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setStopping(null)}>
            Keep it running
          </button>
          <button className="btn btn-danger" disabled={stop.isPending} onClick={() => stopping && stop.mutate(stopping.id)}>
            <Busy on={stop.isPending}>Stop</Busy>
          </button>
        </div>
      </Modal>
    </>
  );
}
