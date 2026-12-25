import type { Job } from '@/features/jobs/types';
import type { ArtworkCard } from '@/lib/types';

export type PromotionKind = 'ARTWORK' | 'PROFILE' | 'JOB' | 'AD';

/** One paid placement on a page. Exactly one of artwork, job, profile and ad is set. */
export interface Placement {
  id: string;
  kind: PromotionKind;
  artwork: ArtworkCard | null;
  job: Job | null;
  profile: { id: string; username: string; displayName: string; avatarUrl: string | null; bio: string | null; location: string | null; commissionsOpen: boolean } | null;
  ad: { company: string; headline: string; body: string | null; linkUrl: string; imageUrl: string } | null;
}

/** One of my own promotions. */
export interface Promotion {
  id: string;
  kind: PromotionKind;
  status: 'REVIEW' | 'ACTIVE' | 'REJECTED' | 'REMOVED';
  days: number;
  totalCents: number;
  refundCents: number;
  startsAt: string | null;
  endsAt: string | null;
  views: number;
  clicks: number;
  staffNote: string | null;
  company: string | null;
  headline: string | null;
  createdAt: string;
  artwork: { id: string; slug: string; title: string } | null;
  job: { id: string; title: string } | null;
}
