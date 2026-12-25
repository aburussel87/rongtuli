import type { Person } from '@/lib/types';

export interface PromotionRow {
  id: string;
  kind: 'ARTWORK' | 'PROFILE' | 'JOB' | 'AD';
  status: 'REVIEW' | 'ACTIVE' | 'REJECTED' | 'REMOVED';
  owner: Person;
  artwork: { slug: string; title: string } | null;
  job: { id: string; title: string } | null;
  /** Company ads only. */
  company: string | null;
  headline: string | null;
  body: string | null;
  linkUrl: string | null;
  imageUrl: string | null;
  days: number;
  totalCents: number;
  refundCents: number;
  startsAt: string | null;
  endsAt: string | null;
  staffNote: string | null;
  views: number;
  clicks: number;
  createdAt: string;
}

export const KIND_LABEL = { ARTWORK: 'Artwork', PROFILE: 'Artist profile', JOB: 'Job post', AD: 'Company ad' };

/** What is promoted, and its page on the site. An ad's own link is shown on its card. */
export const subjectOf = (p: PromotionRow): { title: string; path?: string } =>
  p.artwork
    ? { title: p.artwork.title, path: `/art/${p.artwork.slug}` }
    : p.job
      ? { title: p.job.title, path: `/jobs/${p.job.id}` }
      : p.kind === 'PROFILE'
        ? { title: p.owner.displayName, path: `/@${p.owner.username}` }
        : { title: p.headline ?? 'Ad' };

export const isOver = (p: PromotionRow) => p.status === 'ACTIVE' && !!p.endsAt && new Date(p.endsAt) <= new Date();
