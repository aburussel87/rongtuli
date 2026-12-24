import type { ArtistSummary, ArtworkCard } from '@/lib/types';

export type ArtistRow = ArtistSummary & { bio: string | null; followerCount: number; isFollowing: boolean };

/** A post in the feed. Suggested: from an artist the member doesn't follow. */
export type FeedArt = ArtworkCard & { suggested: boolean };
