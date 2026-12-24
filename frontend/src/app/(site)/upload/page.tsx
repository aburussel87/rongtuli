import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { UploadForm } from '@/features/upload/upload-form';

export default function UploadPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <UploadForm />
    </Suspense>
  );
}
