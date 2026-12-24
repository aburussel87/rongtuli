import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { ExploreView } from '@/features/explore/explore-view';

export default function ExplorePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ExploreView />
    </Suspense>
  );
}
