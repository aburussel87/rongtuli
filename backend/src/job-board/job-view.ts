import type { Prisma } from '@prisma/client';

export const personSelect = { select: { id: true, username: true, displayName: true, avatarUrl: true } } as const;

export const jobInclude = {
  poster: personSelect,
  _count: { select: { applications: { where: { status: { not: 'WITHDRAWN' } } } } },
} satisfies Prisma.JobPostInclude;

type JobRow = Prisma.JobPostGetPayload<{ include: typeof jobInclude }>;

export const startOfToday = () => new Date(new Date().toISOString().slice(0, 10));

/** Jobs artists can apply to right now. */
export const openJobs = (): Prisma.JobPostWhereInput => ({ status: 'OPEN', deadline: { gte: startOfToday() }, poster: { isActive: true } });

/** A job with the figures an artist sees before applying. */
export function toJob({ _count, removedNote: _note, ...job }: JobRow) {
  return {
    ...job,
    applicationCount: _count.applications,
    openSpots: Math.max(0, job.maxApplications - _count.applications),
    /** False once the last day to apply has passed. */
    acceptsApplications: job.status === 'OPEN' && job.deadline >= startOfToday() && _count.applications < job.maxApplications,
  };
}

export type JobView = ReturnType<typeof toJob>;
