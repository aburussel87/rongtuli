import type { ArtistSummary } from '@/lib/types';

export type ArtistRow = ArtistSummary & { bio: string | null; followerCount: number; isFollowing: boolean };
