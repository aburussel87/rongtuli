import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { StudioPromote } from '@/features/promotions/studio-promote';

export default function StudioPromotePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StudioPromote />
    </Suspense>
  );
}
