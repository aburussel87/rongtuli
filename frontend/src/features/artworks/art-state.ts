import type { ArtworkCard } from '@/lib/types';

const STATES = {
  PUBLISHED: { label: 'Published', tone: 'bg-good-soft text-good', who: '' },
  PENDING: { label: 'Being checked', tone: 'bg-warn-soft text-warn', who: 'Being checked (only you can see it)' },
  DECLINED: { label: 'Not approved', tone: 'bg-bad-soft text-bad', who: 'Not approved (only you can see it)' },
  DRAFT: { label: 'Draft', tone: 'bg-surface-2 text-muted', who: 'Draft (only you can see it)' },
  HIDDEN: { label: 'Hidden', tone: 'bg-bad-soft text-bad', who: '' },
  REMOVED: { label: 'Removed', tone: 'bg-bad-soft text-bad', who: 'Removed by moderators' },
};

/** The state of my own work, in words. */
export function artState(a: Pick<ArtworkCard, 'status' | 'hiddenByPlan' | 'reviewNote'>) {
  if (a.status === 'PUBLISHED' && a.hiddenByPlan) return STATES.HIDDEN;
  if (a.status === 'DRAFT' && a.reviewNote) return STATES.DECLINED;
  return STATES[a.status];
}

/** AI-generated work and work marked mature can't be promoted. */
export const canPromote = (a: Pick<ArtworkCard, 'status' | 'hiddenByPlan' | 'isMature' | 'aiGenerated'>) =>
  a.status === 'PUBLISHED' && !a.hiddenByPlan && !a.isMature && !a.aiGenerated;

/** After asking to publish: it is public, or it is checked first. */
export const publishedText = (status: string) =>
  status === 'PENDING' ? 'Sent for a check. We’ll tell you when it’s public.' : 'Published! Your followers can see it now.';
