'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, StatusPill } from '@/components/admin';
import { Bubble } from '@/components/icons';
import { BackLink, ErrorBox } from '@/components/ui';
import { get } from '@/lib/api';
import { can, useStaff } from '@/lib/auth';
import { dateTime, money } from '@/lib/format';
import { CaseAbout } from './case-about';
import type { StaffCase } from './case-types';
import { ChatDialog } from './chat-dialog';
import { Deadlines } from './deadlines';
import { DecidePanel } from './decide-panel';
import { EvidenceList } from './evidence-list';
import { CASE_LABEL } from './reasons';

export function CaseView({ id }: { id: string }) {
  const { me } = useStaff();
  const [chat, setChat] = useState(false);
  const q = useQuery({ queryKey: ['dispute', id], queryFn: () => get<StaffCase>(`/disputes/${id}`) });
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const c = q.data;
  const open = c.status === 'OPEN';
  return (
    <div>
      <BackLink href="/disputes">Cases</BackLink>
      <PageHeader title={CASE_LABEL[c.kind]} note={`Opened ${dateTime(c.createdAt)} by @${c.openedBy?.username ?? 'deleted account'}`} action={<StatusPill status={c.status} label={c.status === 'PARTIAL_REFUND' ? 'Split' : undefined} />} />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {open && <Deadlines evidenceDueAt={c.evidenceDueAt} decisionDueAt={c.decisionDueAt} />}
          <section className="card p-5">
            <h2 className="mb-2 text-sm font-bold">What {c.openedBy?.displayName ?? 'they'} wrote</h2>
            <p className="whitespace-pre-wrap break-words text-sm">{c.reason}</p>
            {c.conversationId && (
              <button className="btn btn-soft btn-sm mt-4" onClick={() => setChat(true)}>
                <Bubble size={16} /> Read their chat
              </button>
            )}
          </section>
          <section className="card p-5">
            <h2 className="mb-4 text-sm font-bold">Evidence</h2>
            <EvidenceList evidence={c.evidence} />
          </section>
          {open ? (
            can(me, 'disputes.decide') ? (
              <DecidePanel id={c.id} paidCents={c.paidCents} />
            ) : (
              <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">Someone with permission to decide cases makes the decision.</p>
            )
          ) : (
            <section className="card p-5 text-sm">
              <h2 className="mb-2 font-bold">Decision</h2>
              <p className="font-semibold">{c.refundCents ? `${money(c.refundCents)} went back to the buyer` : 'The payment went to the artist'}</p>
              {c.decisionNote && <p className="mt-1 whitespace-pre-wrap break-words">{c.decisionNote}</p>}
              <p className="mt-2 text-xs text-muted">
                @{c.decidedBy?.username ?? 'deleted account'} · {dateTime(c.decidedAt)}
              </p>
            </section>
          )}
        </div>
        <CaseAbout c={c} />
      </div>
      {chat && c.conversationId && <ChatDialog conversationId={c.conversationId} onClose={() => setChat(false)} />}
    </div>
  );
}
