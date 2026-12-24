import { RequireLogin } from '@/features/auth/require-login';
import { Conversations } from '@/features/messages/conversations';

export default function MessagesPage() {
  return (
    <RequireLogin>
      <Conversations />
    </RequireLogin>
  );
}
