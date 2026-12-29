import { PageSkeleton } from '@/components/layout/page-skeleton';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { JobsView } from '@/features/jobs/jobs-view';

export const metadata: Metadata = {
  title: 'Jobs for artists',
  description: 'Commissions looking for an artist: illustrations, paintings, covers and more, with the budget and the time left. Posting a job is free.',
  alternates: { canonical: '/jobs' },
};

export default function JobsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <JobsView />
    </Suspense>
  );
}
