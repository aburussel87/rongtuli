import type { Application, Job } from './types';

export function jobStatus(j: Job): { label: string; tone: string } {
  if (j.status === 'REMOVED') return { label: 'Removed', tone: 'bg-bad-soft text-bad' };
  if (j.status === 'FILLED') return { label: 'Artist chosen', tone: 'bg-primary-soft text-primary' };
  if (j.status === 'CLOSED' || !j.acceptsApplications) return { label: j.status === 'OPEN' && j.openSpots === 0 ? 'Spots taken' : 'Closed', tone: 'bg-surface-2 text-muted' };
  return { label: 'Open', tone: 'bg-good-soft text-good' };
}

export const APPLICATION_STATUS: Record<Application['status'], { label: string; tone: string }> = {
  SENT: { label: 'Applied', tone: 'bg-primary-soft text-primary' },
  CHOSEN: { label: 'You were chosen', tone: 'bg-good-soft text-good' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'bg-surface-2 text-muted' },
};

/** Whole days until the last day to apply, counting today as 0. */
export const daysLeft = (deadline: string) => Math.round((Date.parse(deadline.slice(0, 10)) - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000);
