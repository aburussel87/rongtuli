import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Suspense } from 'react';
import { ExploreView } from '@/features/explore/explore-view';

export default function ExplorePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExploreView />
    </Suspense>
  );
}
