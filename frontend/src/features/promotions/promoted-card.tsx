'use client';
import Link from 'next/link';
import { Picture } from '@/components/picture';
import { Avatar, Pill } from '@/components/ui';
import { ArtCard } from '@/features/artworks/art-card';
import { JobCard } from '@/features/jobs/job-card';
import { PromotedTag } from './promoted-tag';
import type { Placement } from './types';
import { countClick } from './use-placements';

/** A paid placement with its tag. `wide` for lists, otherwise a tile for grids. */
export function PromotedCard({ p, wide = false }: { p: Placement; wide?: boolean }) {
  const open = () => countClick(p.id);
  return (
    <div className="min-w-0" data-promoted={p.kind}>
      <div className="mb-1.5 px-0.5">
        <PromotedTag by={p.ad?.company} />
      </div>
      {p.artwork && (
        <div onClickCapture={open}>
          <ArtCard art={p.artwork} />
        </div>
      )}
      {p.job && <JobCard job={p.job} onOpen={open} />}
      {p.profile && (
        <Link href={`/@${p.profile.username}`} onClick={open} className={`card group flex min-w-0 gap-3 p-4 transition duration-300 hover:-translate-y-0.5 ${wide ? 'items-center' : 'flex-col items-center text-center'}`}>
          <Avatar name={p.profile.displayName} username={p.profile.username} url={p.profile.avatarUrl} size={wide ? 56 : 72} />
          <span className="min-w-0 max-w-full flex-1">
            <span className="block truncate font-bold group-hover:text-primary">{p.profile.displayName}</span>
            <span className="block truncate text-xs text-muted">{p.profile.location ?? `@${p.profile.username}`}</span>
            {p.profile.bio && <span className="mt-1 line-clamp-2 break-words text-sm text-ink-2">{p.profile.bio}</span>}
          </span>
          {p.profile.commissionsOpen && <Pill tone="good">Commissions open</Pill>}
        </Link>
      )}
      {p.ad && (
        <a href={p.ad.linkUrl} target="_blank" rel="sponsored nofollow noopener noreferrer" onClick={open} className={`card group block min-w-0 overflow-hidden transition duration-300 hover:-translate-y-0.5 ${wide ? 'sm:flex' : ''}`}>
          <div className={`overflow-hidden bg-surface-2 ${wide ? 'aspect-[2/1] sm:aspect-[4/3] sm:w-56 sm:shrink-0' : 'aspect-[4/3]'}`}>
            <Picture src={p.ad.imageUrl} alt="" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
          </div>
          <span className="block min-w-0 p-4">
            <span className="block break-words font-bold group-hover:text-primary">{p.ad.headline}</span>
            {p.ad.body && <span className="mt-1 line-clamp-3 break-words text-sm text-ink-2">{p.ad.body}</span>}
            <span className="mt-2 block truncate text-xs text-muted">{new URL(p.ad.linkUrl).hostname.replace(/^www\./, '')}</span>
          </span>
        </a>
      )}
    </div>
  );
}
