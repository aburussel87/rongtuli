'use client';
import { useParams } from 'next/navigation';
import { RequireLogin } from '@/features/auth/require-login';
import { DisputeView } from '@/features/disputes/dispute-view';

export default function DisputePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireLogin>
      <DisputeView id={id} />
    </RequireLogin>
  );
}
