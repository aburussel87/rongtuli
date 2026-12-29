'use client';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Avatar, Busy } from '@/components/ui';
import { post } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import { compact } from '@/lib/format';
import type { Profile } from '@/lib/types';
import { ExperienceBadge } from './experience-badge';
import { EditProfileButton } from './edit-profile';
import { FollowButton } from './follow-button';

/** Banner, photo, name, actions and the stats row. */
export function ArtistHeader({ p }: { p: Profile }) {
  const router = useRouter();
  const requireLogin = useRequireLogin();
  const [followers, setFollowers] = useState<number | null>(null);
  const message = useMutation({
    mutationFn: () => post<{ id: string }>(`/conversations/with/${p.username}`),
    onSuccess: (c) => router.push(`/messages/${c.id}`),
  });

  return (
    <>
      <div className="-mx-4 h-40 overflow-hidden paint-pan sm:-mx-6 sm:h-56 sm:rounded-t-[var(--radius-card)]">
        {p.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.bannerUrl} alt="" className="h-full w-full object-cover" />
        )}
      </div>
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="-mt-12 shrink-0 sm:-mt-16">
          <span className="block w-fit rounded-full ring-4 ring-surface">
            <Avatar name={p.displayName} username={p.username} url={p.avatarUrl} size={112} />
          </span>
        </div>
        <div className="min-w-0 flex-1 sm:pb-1">
          <h1 className="break-words font-display text-2xl font-bold leading-tight tracking-tight sm:text-4xl">{p.displayName}</h1>
          <p className="text-sm text-muted">
            @{p.username}
            {p.location && ` · ${p.location}`} · Joined {new Date(p.joinedAt).getFullYear()}
          </p>
          {p.bio && <p className="mt-2 max-w-xl whitespace-pre-line text-sm text-ink-2">{p.bio}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {p.isMe ? (
            <>
              <EditProfileButton p={p} />
              <Link href="/upload" className="btn btn-primary">
                Upload
              </Link>
            </>
          ) : (
            <>
              <FollowButton username={p.username} following={p.isFollowing} className="btn btn-dark" onChange={(_f, n) => setFollowers(n)} />
              <button className="btn btn-soft" onClick={() => requireLogin(() => message.mutate())} disabled={message.isPending}>
                <Busy on={message.isPending}>
                  Message
                </Busy>
              </button>
              {p.commissions.open && (
                <Link href={`/commission/${p.username}`} className="btn btn-primary">
                  Commission me
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
        <span>
          <b className="text-base text-ink">{compact(p.stats.works)}</b> works
        </span>
        <span>
          <b className="text-base text-ink">{compact(followers ?? p.stats.followers)}</b> followers
        </span>
        <span>
          <b className="text-base text-ink">{compact(p.stats.following)}</b> following
        </span>
        <span>
          <b className="text-base text-ink">{compact(p.stats.sales)}</b> sales
        </span>
        {p.stats.rating !== null && (
          <span>
            <b className="text-base text-ink">{p.stats.rating}</b> from {p.stats.reviewCount} reviews
          </span>
        )}
        {p.experience && <ExperienceBadge of={p.experience} detailed />}
      </div>
    </>
  );
}
