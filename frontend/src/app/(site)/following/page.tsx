import { FollowingList } from '@/features/artists/following-list';
import { RequireLogin } from '@/features/auth/require-login';

export default function FollowingPage() {
  return (
    <RequireLogin>
      <FollowingList />
    </RequireLogin>
  );
}
