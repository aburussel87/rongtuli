'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Picture } from '@/components/picture';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { NoteDialog, PageHeader, StatusPill } from '@/components/admin';
import { Avatar, BackLink, ErrorBox, Field } from '@/components/ui';
import { GrantDialog } from '@/features/plans/grant-dialog';
import { giftAfter, planLabel, planUntil, type PlanState } from '@/features/plans/plan';
import { get, post } from '@/lib/api';
import { can, useStaff } from '@/lib/auth';
import { date, dateTime, humanize, memberState, SITE_URL } from '@/lib/format';
import { useToast } from '@/lib/toast';

interface Member {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: string;
  isActive: boolean;
  suspendedUntil: string | null;
  bio: string | null;
  location: string | null;
  avatarUrl: string | null;
  adultConfirmedAt: string | null;
  commissionsOpen: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  _count: { artworks: number; sales: number; purchases: number; commissionsAsArtist: number; commissionsAsBuyer: number; followers: number };
  history: { id: string; type: string; reason: string; until: string | null; createdAt: string; actor: { username: string } | null }[];
  reportsAgainst: number;
  /** Null for staff. */
  plan?: PlanState | null;
  recentArtworks: { id: string; slug: string; title: string; status: string; images: { url: string }[] }[];
}

type Act = 'WARNING' | 'SUSPENSION' | 'BAN' | 'RESTORE';
const LABEL: Record<Act, string> = { WARNING: 'Send a warning', SUSPENSION: 'Suspend', BAN: 'Ban permanently', RESTORE: 'Restore account' };

export default function MemberPage() {
  const { id } = useParams<{ id: string }>();
  const { me } = useStaff();
  const qc = useQueryClient();
  const toast = useToast();
  const [act, setAct] = useState<Act | null>(null);
  const [giving, setGiving] = useState(false);
  const [days, setDays] = useState('7');
  const q = useQuery({ queryKey: ['user', id], queryFn: () => get<Member>(`/admin/users/${id}`) });
  const moderate = useMutation({
    mutationFn: (reason: string) => post(`/admin/users/${id}/moderate`, { type: act, reason, ...(act === 'SUSPENSION' ? { days: Number(days) } : {}) }),
    onSuccess: () => {
      toast(act === 'BAN' ? 'Account closed. They get an email.' : act === 'RESTORE' ? 'Account restored.' : 'Done. The member has been told.', { tone: 'good' });
      setAct(null);
      void qc.invalidateQueries({ queryKey: ['user', id] });
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
  });

  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const u = q.data;
  const state = memberState(u);
  const isStaffAccount = u.role !== 'USER';
  const canAct = !isStaffAccount && u.id !== me?.id;

  return (
    <div>
      <BackLink href="/users">Members</BackLink>
      <PageHeader
        title={u.displayName}
        note={
          <>
            @{u.username} · {u.email}
          </>
        }
        action={<StatusPill status={state} />}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <section className="card p-5">
            <div className="flex items-center gap-4">
              <Avatar name={u.displayName} username={u.username} url={u.avatarUrl} size={56} />
              <div className="min-w-0 text-sm">
                <p className="text-muted">
                  {humanize(u.role)} · joined {date(u.createdAt)} · last login {u.lastLoginAt ? dateTime(u.lastLoginAt) : 'never'}
                </p>
                {u.location && <p className="text-muted">{u.location}</p>}
                <a href={`${SITE_URL}/@${u.username}`} target="_blank" rel="noreferrer" className="link">
                  Public profile ↗
                </a>
              </div>
            </div>
            {u.bio && <p className="mt-4 whitespace-pre-wrap break-words text-sm text-ink-2">{u.bio}</p>}
            {state === 'SUSPENDED' && <p className="mt-4 rounded-2xl bg-warn-soft px-4 py-2 text-sm text-warn">Suspended until {dateTime(u.suspendedUntil)}</p>}
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              {[
                ['Artworks', u._count.artworks],
                ['Sales', u._count.sales],
                ['Purchases', u._count.purchases],
                ['Commissions made', u._count.commissionsAsArtist],
                ['Commissions bought', u._count.commissionsAsBuyer],
                ['Followers', u._count.followers],
                ['Reports against', u.reportsAgainst],
                ['18+ confirmed', u.adultConfirmedAt ? date(u.adultConfirmedAt) : 'No'],
                ['Commissions', u.commissionsOpen ? 'Open' : 'Closed'],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-xl bg-surface-2/70 p-3">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
              {u.plan && (
                <div className="col-span-full rounded-xl bg-surface-2/70 p-3">
                  <dt className="text-xs text-muted">Artist plan</dt>
                  <dd>
                    <b>{planLabel(u.plan)}</b> · until: {planUntil(u.plan)}
                    {giftAfter(u.plan) && <span className="block text-xs text-ink-2">{giftAfter(u.plan)}</span>}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {u.recentArtworks.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-3 text-sm font-bold">Recent artworks</h2>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {u.recentArtworks.map((a) => (
                  <li key={a.id} className="min-w-0">
                    <a href={`${SITE_URL}/art/${a.slug}`} target="_blank" rel="noreferrer" className="block">
                      <div className="aspect-square overflow-hidden rounded-xl bg-surface-2">
                        {a.images[0] && <Picture src={a.images[0].url} alt="" className="h-full w-full object-cover" />}
                      </div>
                      <p className="mt-1 truncate text-xs font-semibold">{a.title}</p>
                    </a>
                    <StatusPill status={a.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 text-sm font-bold">Actions</h2>
            {canAct ? (
              <div className="grid gap-2">
                {state !== 'CLOSED' && (
                  <>
                    <button className="btn btn-soft" onClick={() => setAct('WARNING')}>
                      Send a warning
                    </button>
                    <button className="btn btn-soft text-warn" onClick={() => setAct('SUSPENSION')}>
                      Suspend
                    </button>
                    {can(me, 'members.ban') && (
                      <button className="btn btn-danger" onClick={() => setAct('BAN')}>
                        Ban permanently
                      </button>
                    )}
                  </>
                )}
                {can(me, 'pricing') && state !== 'CLOSED' && (
                  <button className="btn btn-soft" onClick={() => setGiving(true)}>
                    Give plan days or credits
                  </button>
                )}
                {state !== 'ACTIVE' && (state !== 'CLOSED' || can(me, 'members.ban')) && (
                  <button className="btn btn-good" onClick={() => setAct('RESTORE')}>
                    Restore account
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted">{isStaffAccount ? 'Staff accounts are managed on the Staff page.' : "You can't act on your own account."}</p>
            )}
          </section>
          <section className="card p-5 text-sm">
            <h2 className="mb-2 font-bold">Moderation history</h2>
            {u.history.length === 0 ? (
              <p className="text-muted">Nothing on record.</p>
            ) : (
              <ul className="space-y-2">
                {u.history.map((h) => (
                  <li key={h.id} className="rounded-xl bg-surface-2 p-2">
                    <p className="font-semibold">
                      {humanize(h.type)}
                      {h.until && <span className="font-normal text-muted"> until {date(h.until)}</span>}
                    </p>
                    <p className="break-words text-xs text-ink-2">{h.reason}</p>
                    <p className="text-[11px] text-muted">
                      {dateTime(h.createdAt)} · @{h.actor?.username ?? '—'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {giving && <GrantDialog artist={u} onClose={() => setGiving(false)} />}
      <NoteDialog
        open={!!act}
        title={act ? LABEL[act] : ''}
        body={act === 'BAN' ? 'The account is closed and signed out everywhere. Their published work is hidden. They get an email with your note and how to contact Tulio, and no other notice.' : act === 'RESTORE' ? 'Lifts any suspension or ban.' : 'The member is notified with your note.'}
        confirm={act ? LABEL[act] : 'Confirm'}
        danger={act === 'BAN' || act === 'SUSPENSION'}
        pending={moderate.isPending}
        error={moderate.error}
        onClose={() => setAct(null)}
        onConfirm={(note) => moderate.mutate(note)}
        extra={
          act === 'SUSPENSION' ? (
            <Field label="Days">
              <input className="field" type="number" min={1} max={365} required value={days} onChange={(e) => setDays(e.target.value)} />
            </Field>
          ) : undefined
        }
      />
    </div>
  );
}
