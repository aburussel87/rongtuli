import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Suspense } from 'react';
import { UploadForm } from '@/features/upload/upload-form';

export default function UploadPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <UploadForm />
    </Suspense>
  );
}
