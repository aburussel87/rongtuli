'use client';
import { PersonLink, StatusPill } from '@/components/admin';
import { date, money, SITE_URL, timeAgo } from '@/lib/format';
import { count } from '@/lib/pricing';
import { isOver, KIND_LABEL, subjectOf, type PromotionRow } from './types';

const STATUS = { REVIEW: 'To review', ACTIVE: 'Running', REJECTED: 'Not approved', REMOVED: 'Taken down' };

export function PromotionCard({ promotion: p, onApprove, onStop }: { promotion: PromotionRow; onApprove: () => void; onStop: () => void }) {
  const { title, path } = subjectOf(p);
  const over = isOver(p);
  return (
    <li className="card flex min-w-0 flex-col p-4 text-sm">
      {/* The ad exactly as members would see it, so staff judge the picture too. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" className="mb-3 aspect-[16/9] w-full rounded-2xl bg-surface-2 object-cover" />}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted">{p.company ? `${KIND_LABEL[p.kind]} · ${p.company}` : KIND_LABEL[p.kind]}</p>
          <p className="break-words text-base font-bold">{title}</p>
        </div>
        <StatusPill status={over ? 'CLOSED' : p.status} label={over ? 'Ended' : STATUS[p.status]} />
      </div>
      {p.body && <p className="mt-1 break-words text-ink-2">{p.body}</p>}
      {(p.linkUrl || path) && (
        <a href={p.linkUrl ?? `${SITE_URL}${path}`} target="_blank" rel="noreferrer noopener" className="link mt-1.5 break-all text-xs">
          {p.linkUrl ?? 'Open on the site'} ↗
        </a>
      )}
      <p className="mt-3 text-xs text-muted">
        <PersonLink person={p.owner} /> · {count(p.days, 'day')} · {p.totalCents ? money(p.totalCents) : 'free'} ·{' '}
        {p.status === 'REVIEW' ? `sent ${timeAgo(p.createdAt)}` : p.startsAt ? `${date(p.startsAt)} to ${date(p.endsAt)}` : date(p.createdAt)}
        {p.startsAt && ` · ${count(p.views, 'view')}, ${count(p.clicks, 'click')}`}
      </p>
      {p.staffNote && (
        <p className="mt-2 break-words rounded-xl bg-surface-2 px-3 py-2 text-xs">
          {p.staffNote}
          {p.refundCents > 0 && ` · ${money(p.refundCents)} given back`}
        </p>
      )}
      {(p.status === 'REVIEW' || (p.status === 'ACTIVE' && !over)) && (
        <div className="mt-auto flex gap-2 pt-4">
          {p.status === 'REVIEW' && (
            <button className="btn btn-primary btn-sm" onClick={onApprove}>
              Approve
            </button>
          )}
          <button className="btn btn-ghost btn-sm text-bad" onClick={onStop}>
            {p.status === 'REVIEW' ? 'Don’t approve' : 'Take down'}
          </button>
        </div>
      )}
    </li>
  );
}
