'use client';
import { useParams } from 'next/navigation';
import { Conversations } from '@/components/conversations';
import { RequireLogin } from '@/components/require-login';

export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireLogin>
      <Conversations activeId={id} />
    </RequireLogin>
  );
}
