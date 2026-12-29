'use client';
import Link from 'next/link';
import { Picture } from '@/components/picture';
import { Busy } from '@/components/ui';
import { artState, canPromote } from '@/features/artworks/art-state';
import { date, money } from '@/lib/format';
import type { ArtworkCard } from '@/lib/types';

interface Props {
  art: ArtworkCard;
  /** Something in the list is being saved. */
  busy: boolean;
  /** This work is the one being saved. */
  acting: boolean;
  onAct: (action: 'publish' | 'unpublish') => void;
  onDelete: () => void;
}

/** One of my works in the studio: its state and what I can do with it. */
export function ArtworkRow({ art: a, busy, acting, onAct, onDelete }: Props) {
  const hidden = a.status === 'PUBLISHED' && !!a.hiddenByPlan;
  const s = artState(a);
  return (
    <li className="card flex min-w-0 gap-3 p-3">
      <Link href={`/art/${a.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-surface-2">
        {a.image && <Picture src={a.image.url} alt="" className="h-full w-full object-cover" />}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/art/${a.slug}`} className="truncate font-bold hover:underline">
            {a.title}
          </Link>
          <span className={`pill shrink-0 ${s.tone}`}>{s.label}</span>
        </div>
        <p className="truncate text-xs text-muted">
          {a.priceFromCents !== null ? `From ${money(a.priceFromCents)}` : 'Not for sale'} · ♥ {a.likeCount}
          {a.publishedAt ? ` · ${date(a.publishedAt)}` : ''}
        </p>
        {a.reviewNote && <p className="break-words text-xs text-bad">{a.reviewNote}</p>}
        {hidden && (
          <Link href="/studio/plan" className="text-xs font-semibold text-bad hover:underline">
            Not in your free plan. Pay to show it.
          </Link>
        )}
        <div className="mt-auto flex flex-wrap gap-1 pt-2">
          {a.status !== 'REMOVED' && (
            <Link href={`/upload?edit=${a.id}`} className="btn btn-soft btn-sm">
              Edit
            </Link>
          )}
          {a.status === 'DRAFT' && (
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => onAct('publish')}>
              <Busy on={acting}>Publish</Busy>
            </button>
          )}
          {(a.status === 'PUBLISHED' || a.status === 'PENDING') && (
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onAct('unpublish')}>
              <Busy on={acting}>{a.status === 'PENDING' ? 'Take back' : 'Unpublish'}</Busy>
            </button>
          )}
          {canPromote(a) && (
            <Link href={`/studio/promote?artwork=${a.id}`} className="btn btn-primary btn-sm">
              Promote
            </Link>
          )}
          <button className="btn btn-ghost btn-sm text-bad" onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>
    </li>
  );
}
