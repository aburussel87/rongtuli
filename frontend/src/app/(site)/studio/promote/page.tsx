import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Suspense } from 'react';
import { StudioPromote } from '@/features/promotions/studio-promote';

export default function StudioPromotePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StudioPromote />
    </Suspense>
  );
}
