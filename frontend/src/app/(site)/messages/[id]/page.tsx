'use client';
import { useParams } from 'next/navigation';
import { RequireLogin } from '@/features/auth/require-login';
import { Conversations } from '@/features/messages/conversations';

export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireLogin>
      <Conversations activeId={id} />
    </RequireLogin>
  );
}
