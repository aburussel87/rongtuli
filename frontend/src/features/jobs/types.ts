import type { Person } from '@/lib/types';

export type JobStatus = 'OPEN' | 'CLOSED' | 'FILLED' | 'REMOVED';

export interface Job {
  id: string;
  title: string;
  description: string;
  category: string;
  budgetMinCents: number;
  budgetMaxCents: number;
  /** Last day to apply. */
  deadline: string;
  maxApplications: number;
  status: JobStatus;
  createdAt: string;
  poster: Person;
  applicationCount: number;
  openSpots: number;
  acceptsApplications: boolean;
}

export interface Application {
  id: string;
  message: string;
  priceCents: number;
  dueDate: string;
  status: 'SENT' | 'CHOSEN' | 'WITHDRAWN';
  commissionId: string | null;
  createdAt: string;
}

export interface JobDetail extends Job {
  isPoster: boolean;
  removedNote: string | null;
  creditsPerApplication: number;
  myApplication: Application | null;
  myCredits: number;
  /** Only for the poster. */
  applications: (Application & { artist: Person; rating: number | null; reviewCount: number })[];
  canReopen: boolean;
}

export interface MyJobs {
  posted: Job[];
  applied: (Application & { job: Job })[];
}
