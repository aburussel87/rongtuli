'use client';
import { RequireLogin } from '@/components/require-login';
import { Conversations } from '@/components/conversations';

export default function MessagesPage() {
  return (
    <RequireLogin>
      <Conversations />
    </RequireLogin>
  );
}
