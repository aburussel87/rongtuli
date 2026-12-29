'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from '@/components/ui';
import { FollowButton } from '@/features/artists/follow-button';
import { compact } from '@/lib/format';
import type { ArtworkDetail } from '@/lib/types';

/** Who made it: name, location, live follower count and a follow button. */
export function ArtistLine({ artist, preview = false }: { artist: ArtworkDetail['artist']; preview?: boolean }) {
  const [followers, setFollowers] = useState<number | null>(null);
  return (
    <div className="mt-4 flex items-center gap-3">
      <Link href={`/@${artist.username}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={artist.displayName} username={artist.username} url={artist.avatarUrl} size={44} />
        <span className="min-w-0">
          <span className="block truncate font-bold">{artist.displayName}</span>
          <span className="block truncate text-xs text-muted">
            {artist.location && `${artist.location} · `}
            {compact(followers ?? artist.followerCount)} followers
          </span>
        </span>
      </Link>
      {/* Nobody can follow themselves, but visitors see the button. */}
      {preview ? <span className="btn btn-soft btn-sm">Follow</span> : <FollowButton username={artist.username} following={artist.isFollowing} onChange={(_f, n) => setFollowers(n)} />}
    </div>
  );
}
