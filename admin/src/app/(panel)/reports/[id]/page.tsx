'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { can, useStaff } from '@/lib/auth';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { NoteDialog, PageHeader, StatusPill } from '@/components/admin';
import { BackLink, ErrorBox, Field } from '@/components/ui';
import { get, post } from '@/lib/api';
import { dateTime, humanize, REASON_LABEL, SITE_URL } from '@/lib/format';
import { useToast } from '@/lib/toast';

interface ReportDetail {
  id: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  reason: string;
  details: string | null;
  status: string;
  resolution: string | null;
  resolvedAt: string | null;
  createdAt: string;
  reporter: { id: string; username: string; displayName: string } | null;
  resolvedBy: { username: string } | null;
  target: { ownerId: string | null; label: string; link?: string } | null;
  owner: { id: string; username: string; displayName: string; isActive: boolean; suspendedUntil: string | null } | null;
  ownerHistory: { id: string; type: string; reason: string; until: string | null; createdAt: string; actor: { username: string } | null }[];
  otherReports: number;
}

type Action = 'dismiss' | 'remove' | 'warn' | 'suspend' | 'ban';
const ACTIONS: { value: Action; label: string; help: string; danger?: boolean }[] = [
  { value: 'dismiss', label: 'Dismiss', help: 'No breach. Nothing changes and the reporter is told.' },
  { value: 'remove', label: 'Remove content', help: 'Removes the reported content and records a content removal.' },
  { value: 'warn', label: 'Remove and warn', help: 'Removes the content and sends the owner a formal warning.' },
  { value: 'suspend', label: 'Remove and suspend', help: 'Removes the content and suspends the owner for a number of days.', danger: true },
  { value: 'ban', label: 'Remove and ban', help: 'Removes the content and permanently bans the owner. For severe or repeated breaches.', danger: true },
];

export default function ReportPage() {
  const { me } = useStaff();
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const toast = useToast();
  const [action, setAction] = useState<Action | null>(null);
  const [days, setDays] = useState('7');
  const q = useQuery({ queryKey: ['report', id], queryFn: () => get<ReportDetail>(`/admin/reports/${id}`) });
  const resolve = useMutation({
    mutationFn: (note: string) => post(`/admin/reports/${id}/resolve`, { action, note, ...(action === 'suspend' ? { days: Number(days) } : {}) }),
    onSuccess: () => {
      toast('Report handled', { tone: 'good' });
      setAction(null);
      void qc.invalidateQueries({ queryKey: ['report'] });
      void qc.invalidateQueries({ queryKey: ['reports'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const r = q.data;
  const chosen = ACTIONS.find((a) => a.value === action);

  return (
    <div>
      <BackLink href="/reports">Reports</BackLink>
      <PageHeader title={REASON_LABEL[r.reason] ?? r.reason} note={`${humanize(r.targetType)} reported ${dateTime(r.createdAt)}`} action={<StatusPill status={r.status} />} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          <section className="card p-5">
            <h2 className="mb-2 text-sm font-bold">What was reported</h2>
            <p className="break-words rounded-2xl bg-surface-2 p-4 text-sm">{r.target?.label ?? r.targetLabel}</p>
            {!r.target && <p className="mt-2 text-xs text-muted">This content no longer exists. The text above is the snapshot taken when it was reported.</p>}
            {r.target?.link && (
              <a href={`${SITE_URL}${r.target.link}`} target="_blank" rel="noreferrer" className="link mt-3 inline-block text-sm">
                Open on the site ↗
              </a>
            )}
            {r.details && (
              <>
                <h3 className="mb-1 mt-5 text-sm font-bold">Reporter's note</h3>
                <p className="whitespace-pre-wrap break-words text-sm text-ink-2">{r.details}</p>
              </>
            )}
            <p className="mt-4 text-xs text-muted">
              Reported by {r.reporter ? `@${r.reporter.username}` : 'a deleted account'}
              {r.otherReports > 0 && ` · ${r.otherReports} other report${r.otherReports > 1 ? 's' : ''} about the same thing`}
            </p>
          </section>

          {r.status === 'OPEN' ? (
            <section className="card p-5">
              <h2 className="mb-3 text-sm font-bold">Decide</h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ACTIONS.filter((a) => (a.value === 'ban' ? can(me, 'members.ban') : a.value === 'warn' || a.value === 'suspend' ? can(me, 'members') : true)).map((a) => (
                  <button
                    key={a.value}
                    className={`rounded-2xl p-3 text-left text-sm transition hover:-translate-y-0.5 ${a.danger ? 'bg-bad-soft/70' : 'bg-surface-2'}`}
                    onClick={() => setAction(a.value)}
                    disabled={!r.owner && a.value !== 'dismiss' && a.value !== 'remove'}
                  >
                    <span className={`block font-bold ${a.danger ? 'text-bad' : ''}`}>{a.label}</span>
                    <span className="text-xs text-muted">{a.help}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <section className="card p-5 text-sm">
              <h2 className="mb-2 font-bold">Outcome</h2>
              <p className="break-words">{r.resolution}</p>
              <p className="mt-2 text-xs text-muted">
                By @{r.resolvedBy?.username ?? '—'} · {dateTime(r.resolvedAt)}
              </p>
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          {r.owner && (
            <section className="card p-5 text-sm">
              <h2 className="mb-2 font-bold">Owner</h2>
              <Link href={`/users/${r.owner.id}`} className="link font-semibold">
                {r.owner.displayName} (@{r.owner.username})
              </Link>
              <p className="mt-1 text-xs text-muted">
                {!r.owner.isActive ? 'Closed or banned' : r.owner.suspendedUntil && new Date(r.owner.suspendedUntil) > new Date() ? `Suspended until ${dateTime(r.owner.suspendedUntil)}` : 'Active'}
              </p>
              <h3 className="mb-1 mt-4 font-bold">History</h3>
              {r.ownerHistory.length === 0 ? (
                <p className="text-muted">No previous actions.</p>
              ) : (
                <ul className="space-y-2">
                  {r.ownerHistory.map((h) => (
                    <li key={h.id} className="rounded-xl bg-surface-2 p-2">
                      <p className="font-semibold">{humanize(h.type)}</p>
                      <p className="break-words text-xs text-ink-2">{h.reason}</p>
                      <p className="text-[11px] text-muted">
                        {dateTime(h.createdAt)} · @{h.actor?.username ?? '—'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </aside>
      </div>

      <NoteDialog
        open={!!action}
        title={chosen?.label ?? ''}
        body={chosen?.help}
        confirm={chosen?.label ?? 'Confirm'}
        danger={chosen?.danger}
        pending={resolve.isPending}
        error={resolve.error}
        onClose={() => setAction(null)}
        onConfirm={(note) => resolve.mutate(note)}
        extra={
          action === 'suspend' ? (
            <Field label="Suspend for (days)">
              <input className="field" type="number" min={1} max={365} required value={days} onChange={(e) => setDays(e.target.value)} />
            </Field>
          ) : undefined
        }
      />
    </div>
  );
}
